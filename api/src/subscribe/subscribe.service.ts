import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { AuthService } from '../auth/auth.service';
import { cleanSource, normalizeEmail } from '../content/format';
import { DatabaseService, QueryFn } from '../db/database.service';
import { MailService } from '../mail/mail.service';

@Injectable()
export class SubscribeService {
  constructor(private readonly db: DatabaseService, private readonly auth: AuthService, private readonly mail: MailService) {}

  async newsletter(emailRaw: string, sourceRaw: string): Promise<{ ok: true; pending: boolean }> {
    const email = normalizeEmail(emailRaw);
    const source = cleanSource(sourceRaw);
    await this.db.query(
      `INSERT INTO subscribers (email, source) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET source = EXCLUDED.source`,
      [email, source],
    );
    if (!this.mail.enabled()) return { ok: true, pending: false };
    const link = this.mail.link('/confirm', this.auth.signAction({ purpose: 'newsletter', email, key: '' }));
    await this.mail.send(email, 'Confirm your email for The Tape', `Confirm that you want The Tape by email:\n\n${link}\n\nIf you did not ask for this, ignore this message.`);
    return { ok: true, pending: true };
  }

  async confirmNewsletter(token: string): Promise<{ ok: true }> {
    const action = this.auth.verifyAction(token);
    if (action?.purpose !== 'newsletter') throw new BadRequestException('This link is not valid any more.');
    await this.db.query(`UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, now()) WHERE email = $1`, [action.email]);
    return { ok: true };
  }

  async forgotPassword(emailRaw: string): Promise<{ ok: true }> {
    if (!this.mail.enabled()) throw new BadRequestException('Password reset by email is not set up yet.');
    const email = normalizeEmail(emailRaw);
    const rows = await this.db.query<{ password_hash: string }>(
      `SELECT c.password_hash FROM subscribers s JOIN subscriber_credentials c ON c.subscriber_id = s.id WHERE s.email = $1`,
      [email],
    );
    // The answer is the same either way, so this can't be used to find out who has an account.
    if (rows[0]) {
      const link = this.mail.link('/reset-password', this.auth.signAction({ purpose: 'reset', email, key: fingerprint(rows[0].password_hash) }));
      await this.mail.send(email, 'Reset your password', `Choose a new password. This link works once, for one hour:\n\n${link}\n\nIf you did not ask for this, ignore this message.`).catch(() => undefined);
    }
    return { ok: true };
  }

  /** Finishes a trial sign-up or a password reset. Only the owner of the inbox has the link. */
  async setPassword(token: string, password: string) {
    const action = this.auth.verifyAction(token);
    if (!action || action.purpose === 'newsletter') throw new BadRequestException('This link is not valid any more.');
    return this.db.tx(async (query) => {
      const rows = await query<{ id: string; password_hash: string | null }>(
        `SELECT s.id, c.password_hash FROM subscribers s
         LEFT JOIN subscriber_credentials c ON c.subscriber_id = s.id WHERE s.email = $1 FOR UPDATE OF s`,
        [action.email],
      );
      // The key stops matching once the password changes, so each link works once.
      if (!rows[0] || fingerprint(rows[0].password_hash) !== action.key) throw new BadRequestException('This link is not valid any more.');
      const id = rows[0].id;
      await query(
        `INSERT INTO subscriber_credentials (subscriber_id, password_hash) VALUES ($1, $2)
         ON CONFLICT (subscriber_id) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [id, await bcrypt.hash(password, 10)],
      );
      await query(`UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, now()) WHERE id = $1`, [id]);
      if (action.purpose === 'trial' && !(await this.entitled(query, id))) await this.beginTrial(query, id);
      return { token: this.auth.sign({ id, role: 'subscriber', email: action.email }), email: action.email, entitled: await this.entitled(query, id) };
    });
  }

  private async emailTrialLink(email: string, source: string): Promise<{ pending: true }> {
    await this.db.query(`INSERT INTO subscribers (email, source) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING`, [email, source]);
    const rows = await this.db.query<{ password_hash: string | null }>(
      `SELECT c.password_hash FROM subscribers s LEFT JOIN subscriber_credentials c ON c.subscriber_id = s.id WHERE s.email = $1`,
      [email],
    );
    const link = this.mail.link('/welcome', this.auth.signAction({ purpose: 'trial', email, key: fingerprint(rows[0]?.password_hash) }));
    await this.mail.send(email, 'Start your free trial of The Tape', `Choose a password to start your 30-day trial:\n\n${link}\n\nIf you did not ask for this, ignore this message.`);
    return { pending: true };
  }

  private async beginTrial(query: QueryFn, id: string): Promise<void> {
    const prior = await query<{ plan: string; status: string }>(`SELECT plan, status FROM subscriptions WHERE subscriber_id = $1`, [id]);
    if (prior.some((row) => row.plan === 'trial' || row.status === 'trialing')) {
      throw new ForbiddenException('This trial has ended.');
    }
    await query(
      `INSERT INTO subscriptions (subscriber_id, plan, status, trial_ends_at) VALUES ($1, 'trial', 'trialing', now() + interval '30 days')`,
      [id],
    );
  }

  async startTrial(emailRaw: string, password: string | undefined, sourceRaw: string) {
    const email = normalizeEmail(emailRaw);
    const source = cleanSource(sourceRaw);
    // With email on, the password is chosen after the link is clicked; anything typed now is ignored.
    if (this.mail.enabled()) return this.emailTrialLink(email, source);
    if (!password || password.length < 8) throw new BadRequestException('Use at least 8 characters for the password.');
    return this.db.tx(async (query) => {
      const existing = await query<{ id: string }>(`SELECT id FROM subscribers WHERE email = $1`, [email]);
      let id = existing[0]?.id;
      if (!id) {
        const inserted = await query<{ id: string }>(
          `INSERT INTO subscribers (email, confirmed_at, source) VALUES ($1, now(), $2) RETURNING id`,
          [email, source],
        );
        id = inserted[0].id;
        await query(`INSERT INTO subscriber_credentials (subscriber_id, password_hash) VALUES ($1, $2)`, [id, await bcrypt.hash(password, 10)]);
      } else {
        await this.checkOrSetPassword(query, id, password);
        await query(`UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, now()), source = $2 WHERE id = $1`, [id, source]);
      }
      if (!(await this.entitled(query, id))) await this.beginTrial(query, id);
      return { token: this.auth.sign({ id, role: 'subscriber', email }), email, entitled: true };
    });
  }

  async login(emailRaw: string, password: string) {
    const email = normalizeEmail(emailRaw);
    const rows = await this.db.query<{ id: string; password_hash: string }>(
      `SELECT s.id, c.password_hash FROM subscribers s
       JOIN subscriber_credentials c ON c.subscriber_id = s.id WHERE s.email = $1`,
      [email],
    );
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
      throw new UnauthorizedException('Email or password is wrong.');
    }
    const entitled = await this.auth.entitled(rows[0].id);
    return { token: this.auth.sign({ id: rows[0].id, role: 'subscriber', email }), email, entitled };
  }

  private async checkOrSetPassword(query: QueryFn, id: string, password: string): Promise<void> {
    const creds = await query<{ password_hash: string }>(`SELECT password_hash FROM subscriber_credentials WHERE subscriber_id = $1`, [id]);
    if (!creds[0]) {
      await query(`INSERT INTO subscriber_credentials (subscriber_id, password_hash) VALUES ($1, $2)`, [id, await bcrypt.hash(password, 10)]);
      return;
    }
    if (!(await bcrypt.compare(password, creds[0].password_hash))) throw new UnauthorizedException('Email or password is wrong.');
  }

  private async entitled(query: QueryFn, id: string): Promise<boolean> {
    const rows = await query<{ entitled: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM subscriptions WHERE subscriber_id = $1
           AND (status = 'active' OR (status = 'trialing' AND trial_ends_at > now()))
       ) AS entitled`,
      [id],
    );
    return rows[0]?.entitled === true;
  }
}

function fingerprint(hash: string | null | undefined): string {
  return hash ? createHash('sha256').update(hash).digest('hex').slice(0, 16) : 'none';
}

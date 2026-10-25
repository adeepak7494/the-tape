import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { AuthService } from '../auth/auth.service';
import { cleanSource, normalizeEmail } from '../content/format';
import { DatabaseService, QueryFn } from '../db/database.service';

@Injectable()
export class SubscribeService {
  constructor(private readonly db: DatabaseService, private readonly auth: AuthService) {}

  async newsletter(emailRaw: string, sourceRaw: string): Promise<{ ok: true }> {
    const email = normalizeEmail(emailRaw);
    const source = cleanSource(sourceRaw);
    await this.db.query(
      `INSERT INTO subscribers (email, source) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET source = EXCLUDED.source`,
      [email, source],
    );
    return { ok: true };
  }

  async startTrial(emailRaw: string, password: string, sourceRaw: string) {
    if (password.length < 8) throw new BadRequestException('Use at least 8 characters for the password.');
    const email = normalizeEmail(emailRaw);
    const source = cleanSource(sourceRaw);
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
      if (!(await this.entitled(query, id))) {
        const prior = await query<{ plan: string; status: string }>(`SELECT plan, status FROM subscriptions WHERE subscriber_id = $1`, [id]);
        if (prior.some((row) => row.plan === 'trial' || row.status === 'trialing')) {
          throw new ForbiddenException('This trial has ended.');
        }
        await query(
          `INSERT INTO subscriptions (subscriber_id, plan, status, trial_ends_at) VALUES ($1, 'trial', 'trialing', now() + interval '30 days')`,
          [id],
        );
      }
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

import { Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { DatabaseService } from '../db/database.service';
import { normalizeEmail } from '../content/format';

export type AuthUser = { id: string; role: 'writer' | 'subscriber'; email: string };

@Injectable()
export class AuthService {
  constructor(private readonly db: DatabaseService) {}

  sign(user: AuthUser): string {
    return jwt.sign({ sub: user.id, role: user.role, email: user.email }, this.secret(), { expiresIn: '14d' });
  }

  verify(token: string): AuthUser | null {
    try {
      const payload = jwt.verify(token, this.secret()) as { sub?: string; role?: string; email?: string };
      if ((payload.role !== 'writer' && payload.role !== 'subscriber') || !payload.sub || !payload.email) return null;
      return { id: payload.sub, role: payload.role, email: payload.email };
    } catch {
      return null;
    }
  }

  userFromHeader(header?: string): AuthUser | null {
    if (!header?.startsWith('Bearer ')) return null;
    return this.verify(header.slice(7).trim());
  }

  async entitled(subscriberId: string): Promise<boolean> {
    const rows = await this.db.query<{ entitled: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM subscriptions
         WHERE subscriber_id = $1
           AND (status = 'active' OR (status = 'trialing' AND trial_ends_at > now()))
       ) AS entitled`,
      [subscriberId],
    );
    return rows[0]?.entitled === true;
  }

  async loginWriter(emailRaw: string, password: string): Promise<{ token: string; email: string }> {
    const email = normalizeEmail(emailRaw);
    const rows = await this.db.query<{ id: string; email: string; password_hash: string }>(
      `SELECT id, email, password_hash FROM writer_users WHERE email = $1`,
      [email],
    );
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
      throw new UnauthorizedException('Email or password is wrong.');
    }
    return { token: this.sign({ id: rows[0].id, role: 'writer', email: rows[0].email }), email: rows[0].email };
  }

  private secret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not set');
    return secret;
  }
}

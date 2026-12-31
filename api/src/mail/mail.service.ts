import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/** Sends account email through Resend. Off until RESEND_API_KEY and MAIL_FROM are set. */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly lastSent = new Map<string, number>();

  enabled(): boolean {
    if (process.env.RESEND_API_KEY && process.env.MAIL_FROM) return true;
    // Local development only: print the message instead of sending it.
    return process.env.MAIL_LOG === '1' && process.env.NODE_ENV !== 'production';
  }

  link(path: string, token: string): string {
    const site = (process.env.WEB_ORIGIN ?? 'http://localhost:4200').split(',')[0].trim().replace(/\/+$/, '');
    return `${site}${path}?token=${encodeURIComponent(token)}`;
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    // One message per address and subject each minute, so the forms can't flood an inbox.
    const key = `${to}|${subject}`;
    if (Date.now() - (this.lastSent.get(key) ?? 0) < 60_000) return;
    this.lastSent.set(key, Date.now());

    if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
      this.logger.log(`To: ${to}\nSubject: ${subject}\n\n${text}`);
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
    }).catch(() => null);
    if (!res?.ok) {
      this.lastSent.delete(key);
      this.logger.error(`Email was not accepted (${res?.status ?? 'no response'}).`);
      throw new ServiceUnavailableException('We could not send the email. Try again shortly.');
    }
  }
}

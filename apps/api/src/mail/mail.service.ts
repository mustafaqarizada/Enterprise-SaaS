import { Injectable, Logger } from '@nestjs/common';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/**
 * Placeholder mailer: prints each email to the server log. Swap the body of send() for a real
 * provider (SES, Resend, Postmark...) when one is chosen; callers do not change.
 * Outside production the last emails are also kept in memory so tests can read the links.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  readonly outbox: Mail[] = [];

  send(mail: Mail): Promise<void> {
    this.logger.log(`To: ${mail.to} | ${mail.subject}\n${mail.text}`);
    if (process.env.NODE_ENV !== 'production') {
      this.outbox.push(mail);
      if (this.outbox.length > 50) this.outbox.shift();
    }
    return Promise.resolve();
  }
}

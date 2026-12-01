import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.from =
      config.get<string>('MAIL_FROM') ?? 'Stem Line <no-reply@stemline.app>';
    this.transporter = host
      ? createTransport({
          host,
          port: config.get<number>('SMTP_PORT') ?? 587,
          secure: config.get<number>('SMTP_PORT') === 465,
          auth: config.get<string>('SMTP_USER')
            ? {
                user: config.get<string>('SMTP_USER'),
                pass: config.get<string>('SMTP_PASS'),
              }
            : undefined,
        })
      : null;

    if (!this.transporter) {
      this.logger.warn(
        'SMTP_HOST is not set — emails will be printed to the console.',
      );
    }
  }

  async sendPasswordReset(to: string, link: string) {
    const subject = 'Reset your Stem Line password';
    const text = `We received a request to reset your password.\n\nOpen this link to choose a new one (valid for 1 hour):\n${link}\n\nIf you didn't ask for this, just ignore this email.`;
    const html = `
      <p>We received a request to reset your password.</p>
      <p><a href="${link}">Choose a new password</a> (the link is valid for 1 hour).</p>
      <p style="color:#6b6f76">If you didn't ask for this, just ignore this email.</p>`;

    if (!this.transporter) {
      this.logger.log(
        `[dev mail] to=${to} subject="${subject}"\n  reset link: ${link}`,
      );
      return;
    }
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      html,
    });
  }
}

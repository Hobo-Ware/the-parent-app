import { type EmailMessage, type EmailSender } from './EmailSender';

/** The `send_email` Worker binding of Cloudflare Email Service. */
export interface EmailBinding {
  send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown>;
}

export function createCloudflareEmailSender({
  binding,
  from,
}: {
  binding: EmailBinding;
  from: string;
}): EmailSender {
  return {
    async send({ to, subject, text }: EmailMessage) {
      await binding.send({ to, from, subject, text });
    },
  };
}

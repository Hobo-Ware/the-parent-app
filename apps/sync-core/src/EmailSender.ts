export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

/** Sends one message, or throws. Absent on self-host, which turns every email route that sends off. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

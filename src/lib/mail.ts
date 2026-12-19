type Message = { to: string; subject: string; text: string; replyTo?: string };

export async function sendTransactionalEmail(message: Message): Promise<"sent" | "unconfigured"> {
  const host = process.env.SMTP_HOST;
  if (!host) return "unconfigured";

  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "newscoot <no-reply@localhost>",
    to: message.to,
    replyTo: message.replyTo,
    subject: message.subject,
    text: message.text,
  });
  return "sent";
}

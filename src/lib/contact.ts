import { z } from "zod";

export const CONTACT_LIMITS = { subject: 150, message: 5000 } as const;

export const contactSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address.").max(254),
    subject: z
      .string()
      .trim()
      .min(3, "Enter a subject.")
      .max(CONTACT_LIMITS.subject, `Keep the subject under ${CONTACT_LIMITS.subject} characters.`)
      .regex(/^[^\r\n]+$/, "The subject must be a single line."),
    message: z
      .string()
      .trim()
      .min(10, "Write a little more so we can help.")
      .max(CONTACT_LIMITS.message, `Keep the message under ${CONTACT_LIMITS.message} characters.`),
    // Honeypot: real visitors never see or fill this field.
    website: z.string().max(200).optional(),
  })
  .strict();

export type ContactInput = z.infer<typeof contactSchema>;

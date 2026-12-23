import { z } from 'zod';

/** What the server takes (app/api/contact/route.ts): a longer letter would come back as a failure. */
export const LETTER_MAX = { name: 100, email: 200, message: 5000 } as const;
export const MESSAGE_MIN = 20;

export const letterSchema = z.object({
  name: z.string().trim().min(2).max(LETTER_MAX.name),
  email: z.string().trim().email().max(LETTER_MAX.email),
  message: z.string().trim().min(MESSAGE_MIN).max(LETTER_MAX.message)
});
export type LetterText = z.infer<typeof letterSchema>;

/** How many characters a message still needs before it can leave. */
export const stillShort = (message: string) => Math.max(0, MESSAGE_MIN - message.trim().length);

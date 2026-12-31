import { z } from 'zod';
import { institutionNameSchema } from './institution.schemas.js';
import { loginBodySchema } from '../../auth/schemas/auth.schemas.js';

const currencies = new Set(Intl.supportedValuesOf('currency'));
const safeDisplayName = institutionNameSchema.refine((name) =>
  [...name].every(
    (char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127,
  ),
);

export const schoolSetupSchema = z
  .strictObject({
    name: safeDisplayName,
    timezone: z
      .string()
      .trim()
      .max(100)
      .transform((value, ctx) => {
        try {
          if (!value || /^[+-]/.test(value)) throw new RangeError();
          return new Intl.DateTimeFormat('en', {
            timeZone: value,
          }).resolvedOptions().timeZone;
        } catch {
          ctx.addIssue({
            code: 'custom',
            message: 'Choose a named IANA time zone',
          });
          return z.NEVER;
        }
      }),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => currencies.has(value)),
    directorEmail: loginBodySchema.shape.email.max(255),
    // An omitted identity leaves email unconfigured. The worker supplies From.
    senderName: safeDisplayName
      .refine((value) => !/[<>"\\,;]/.test(value))
      .nullable()
      .default(null),
    replyToEmail: z.string().trim().email().max(255).nullable().default(null),
  })
  .refine((value) => !value.replyToEmail || !!value.senderName, {
    message: 'A reply-to address requires a sender display name',
  });

export type SchoolSetup = z.infer<typeof schoolSetupSchema>;

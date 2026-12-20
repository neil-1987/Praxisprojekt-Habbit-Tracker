import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
// Supabase stores passwords with bcrypt, which only accepts up to 72 bytes (qa-report BUG-5).
export const PASSWORD_MAX_BYTES = 72

// Trim and lower-case before anything else checks the address (EC-4).
const email = z
  .string()
  .transform((value) => value.trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(1, 'Bitte gib deine E-Mail-Adresse ein.')
      .email('Bitte gib eine gültige E-Mail-Adresse ein.'),
  )

export const signupSchema = z
  .object({
    email,
    password: z
      .string()
      .min(1, 'Bitte gib ein Passwort ein.')
      .min(PASSWORD_MIN_LENGTH, `Das Passwort muss mindestens ${PASSWORD_MIN_LENGTH} Zeichen lang sein.`)
      .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES, {
        message: `Das Passwort darf höchstens ${PASSWORD_MAX_BYTES} Zeichen lang sein.`,
      }),
    passwordRepeat: z.string().min(1, 'Bitte wiederhole dein Passwort.'),
  })
  .refine((data) => data.passwordRepeat === '' || data.password === data.passwordRepeat, {
    path: ['passwordRepeat'],
    message: 'Die Passwörter stimmen nicht überein.',
  })

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Bitte gib dein Passwort ein.'),
})

export type SignupInput = z.input<typeof signupSchema>
export type LoginInput = z.input<typeof loginSchema>

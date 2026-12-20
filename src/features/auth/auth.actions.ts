'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { loginSchema, signupSchema } from './auth.schema'
import {
  AUTH_MESSAGES,
  loginAccountKey,
  loginErrorCode,
  loginSourceKey,
  signupErrorCode,
  sourceFromForwardedFor,
  type AuthResultCode,
} from './auth.rules'
import {
  checkThrottle,
  deleteOwnAccount,
  getCurrentUser,
  recordFailedAttempt,
  resetOwnThrottle,
  signInWithPassword,
  signOut,
  signUpWithPassword,
} from './auth.data'

export type AuthField = 'email' | 'password' | 'passwordRepeat'

export type AuthFormState = {
  code?: AuthResultCode
  message?: string
  fieldErrors?: Partial<Record<AuthField, string>>
  /** Written back into the form so the user does not retype it (EC-2). Never the password. */
  email?: string
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

function failure(code: AuthResultCode, email: string): AuthFormState {
  return { code, message: AUTH_MESSAGES[code], email }
}

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]): Partial<Record<AuthField, string>> {
  const errors: Partial<Record<AuthField, string>> = {}
  for (const issue of issues) {
    const field = String(issue.path[0]) as AuthField
    errors[field] ??= issue.message
  }
  return errors
}

/** Sign-up (AC-1 … AC-5, AC-10, EC-1, EC-2). The server validates independently of the browser. */
export async function registrieren(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { email: text(formData, 'email'), password: text(formData, 'password'), passwordRepeat: text(formData, 'passwordRepeat') }
  const parsed = signupSchema.safeParse(raw)
  if (!parsed.success) {
    return { code: 'ungueltige_eingabe', fieldErrors: fieldErrorsOf(parsed.error.issues), email: raw.email.trim() }
  }

  const { email, password } = parsed.data
  const { user, error } = await signUpWithPassword(email, password)
  if (error) return failure(signupErrorCode(error), email)
  // With e-mail confirmation on, Supabase hides an existing address behind a user without identities.
  if (!user || user.identities?.length === 0) return failure('email_vergeben', email)

  redirect('/')
}

/** Sign-in (AC-7, AC-8, AC-9, EC-2). The throttle is checked before the password is. */
export async function anmelden(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { email: text(formData, 'email'), password: text(formData, 'password') }
  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) {
    return { code: 'ungueltige_eingabe', fieldErrors: fieldErrorsOf(parsed.error.issues), email: raw.email.trim() }
  }

  const { email, password } = parsed.data
  const source = sourceFromForwardedFor((await headers()).get('x-forwarded-for'))
  const keys = [loginAccountKey(email), loginSourceKey(source)]

  const throttle = await checkThrottle(keys)
  if (throttle === 'gesperrt') return failure('zu_viele_versuche', email)
  if (throttle === 'nicht_erreichbar') return failure('dienst_nicht_erreichbar', email)

  const { error } = await signInWithPassword(email, password)
  if (error) {
    const code = loginErrorCode(error)
    if (code === 'falsche_zugangsdaten') await recordFailedAttempt(keys)
    return failure(code, email)
  }

  await resetOwnThrottle()
  redirect('/')
}

/** Sign-out (AC-14). */
export async function abmelden(): Promise<void> {
  await signOut()
  redirect('/anmelden')
}

/** Delete the own account with all its data (AC-18, EC-5). */
export async function kontoLoeschen(): Promise<{ message?: string }> {
  const user = await getCurrentUser()
  if (!user) redirect('/anmelden?grund=abgelaufen')

  const result = await deleteOwnAccount()
  if (result === 'nicht_angemeldet') redirect('/anmelden?grund=abgelaufen')
  if (result !== 'ok') return { message: AUTH_MESSAGES.loeschen_fehlgeschlagen }

  await signOut()
  redirect('/anmelden?grund=geloescht')
}

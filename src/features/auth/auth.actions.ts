'use server'

import { redirect } from 'next/navigation'
import { loginSchema, signupSchema } from './auth.schema'
import { AUTH_MESSAGES, loginErrorCode, signupErrorCode, type AuthResultCode } from './auth.rules'
import {
  consumeLoginAttempt,
  deleteOwnAccount,
  getSessionState,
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

/** Sign-in (AC-7, AC-8, AC-9, EC-2). Every attempt is counted before the password is checked. */
export async function anmelden(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { email: text(formData, 'email'), password: text(formData, 'password') }
  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) {
    return { code: 'ungueltige_eingabe', fieldErrors: fieldErrorsOf(parsed.error.issues), email: raw.email.trim() }
  }

  const { email, password } = parsed.data
  // The source is the machine the app runs on, decided in the database — never a
  // client-supplied header (qa-report BUG-2).
  const throttle = await consumeLoginAttempt(email)
  if (throttle === 'gesperrt') return failure('zu_viele_versuche', email)
  if (throttle === 'nicht_erreichbar') return failure('dienst_nicht_erreichbar', email)

  const { error } = await signInWithPassword(email, password)
  if (error) return failure(loginErrorCode(error), email)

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
  const session = await getSessionState()
  // Auth server unreachable: nothing deleted, the user stays signed in (EC-5, PROJ-3 BUG-2).
  if (session.status === 'nicht_erreichbar') return { message: AUTH_MESSAGES.loeschen_fehlgeschlagen }
  if (session.status === 'abgemeldet') redirect('/anmelden?grund=abgelaufen')

  const result = await deleteOwnAccount()
  if (result === 'nicht_angemeldet') redirect('/anmelden?grund=abgelaufen')
  if (result !== 'ok') return { message: AUTH_MESSAGES.loeschen_fehlgeschlagen }

  await signOut()
  redirect('/anmelden?grund=geloescht')
}

// Pure rules: result codes, the messages shown for them, and the throttle keys.

export type AuthResultCode =
  | 'ungueltige_eingabe'
  | 'falsche_zugangsdaten'
  | 'email_vergeben'
  | 'zu_viele_versuche'
  | 'zu_viele_registrierungen'
  | 'dienst_nicht_erreichbar'
  | 'nicht_angemeldet'
  | 'loeschen_fehlgeschlagen'

export const AUTH_MESSAGES: Record<AuthResultCode, string> = {
  ungueltige_eingabe: 'Diese Eingabe wurde nicht angenommen. Bitte prüfe E-Mail-Adresse und Passwort.',
  // AC-8: identical for unknown address and wrong password.
  falsche_zugangsdaten: 'E-Mail oder Passwort ist falsch.',
  email_vergeben: 'Die Registrierung ist mit dieser E-Mail-Adresse nicht möglich. Hast du schon ein Konto?',
  zu_viele_versuche: 'Zu viele Versuche. Bitte versuche es in 15 Minuten erneut.',
  zu_viele_registrierungen: 'Zu viele Registrierungen, bitte später erneut versuchen.',
  dienst_nicht_erreichbar: 'Dienst gerade nicht erreichbar, bitte versuche es gleich noch einmal.',
  nicht_angemeldet: 'Bitte melde dich erneut an.',
  loeschen_fehlgeschlagen: 'Dein Konto konnte nicht gelöscht werden. Es wurde nichts gelöscht, bitte versuche es erneut.',
}

/**
 * The message shown above a form. Invalid input is normally explained at the fields; only when
 * no field explains it (e.g. Supabase refused the input) does the form show the general message,
 * so a refusal is never silent (qa-report BUG-5).
 */
export function formErrorMessage(state: {
  code?: AuthResultCode
  message?: string
  fieldErrors?: Partial<Record<string, string>>
}): string | undefined {
  if (!state.code) return undefined
  const explainedAtFields = Object.values(state.fieldErrors ?? {}).some(Boolean)
  if (state.code === 'ungueltige_eingabe' && explainedAtFields) return undefined
  return state.message ?? AUTH_MESSAGES[state.code]
}

/** Minimal shape of an error coming back from Supabase Auth. */
export type AuthErrorLike = { name?: string; code?: string; status?: number; message?: string } | null | undefined

/**
 * The Auth server could not be asked (network failure or a 5xx): supabase-js reports this as
 * AuthRetryableFetchError instead of throwing. Not the same as "signed out" (PROJ-3 BUG-2).
 */
export function isAuthServerUnreachable(error: AuthErrorLike): boolean {
  return error?.name === 'AuthRetryableFetchError'
}

/** Map a Supabase sign-up error to a result code. */
export function signupErrorCode(error: AuthErrorLike): AuthResultCode {
  if (!error) return 'dienst_nicht_erreichbar'
  if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'email_vergeben'
  // The before-user-created hook answers 429; Supabase's own per-IP limit does too.
  if (error.status === 429 || error.code === 'over_request_rate_limit') return 'zu_viele_registrierungen'
  if (error.code === 'weak_password' || error.code === 'validation_failed') return 'ungueltige_eingabe'
  return 'dienst_nicht_erreichbar'
}

/** Map a Supabase sign-in error to a result code. */
export function loginErrorCode(error: AuthErrorLike): AuthResultCode {
  if (!error) return 'dienst_nicht_erreichbar'
  if (error.status === 429 || error.code === 'over_request_rate_limit') return 'zu_viele_versuche'
  if (error.status !== undefined && error.status >= 500) return 'dienst_nicht_erreichbar'
  if (error.status === undefined || error.status === 0) return 'dienst_nicht_erreichbar'
  // invalid_credentials, email_not_confirmed, user_not_found … all look the same (AC-8).
  return 'falsche_zugangsdaten'
}

/** Reasons the login page can show in its notice box, from ?grund=… */
export type NoticeReason = 'geloescht' | 'abgelaufen'

export const NOTICE_MESSAGES: Record<NoticeReason, string> = {
  geloescht: 'Dein Konto wurde gelöscht.',
  abgelaufen: 'Bitte melde dich erneut an.',
}

export function noticeReason(value: string | string[] | undefined): NoticeReason | null {
  return value === 'geloescht' || value === 'abgelaufen' ? value : null
}

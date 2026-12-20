import 'server-only'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAuthServerUnreachable, type AuthErrorLike } from './auth.rules'

export type SessionState =
  | { status: 'angemeldet'; user: User }
  | { status: 'abgemeldet' }
  | { status: 'nicht_erreichbar' }

/**
 * Who is signed in, verified with the Auth server (not just the cookie). An unreachable Auth
 * server is reported as such instead of looking like "signed out" (PROJ-3 BUG-2) — it still
 * carries no user, so every caller keeps failing closed.
 */
export async function getSessionState(): Promise<SessionState> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (data.user && !error) return { status: 'angemeldet', user: data.user }
    return isAuthServerUnreachable(error) ? { status: 'nicht_erreichbar' } : { status: 'abgemeldet' }
  } catch {
    return { status: 'nicht_erreichbar' }
  }
}

export type ThrottleState = 'frei' | 'gesperrt' | 'nicht_erreichbar'

/**
 * Count this sign-in attempt for the account and the source, in one database step, BEFORE
 * the password is checked (AC-9, qa-report BUG-1). Parallel attempts cannot slip past the
 * limit because the counting itself decides. Unreachable counters fail closed (design.md).
 */
export async function consumeLoginAttempt(normalizedEmail: string): Promise<ThrottleState> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('throttle_login_attempt', { p_email: normalizedEmail })
    if (error) return 'nicht_erreichbar'
    const row = Array.isArray(data) ? data[0] : data
    return row?.blocked ? 'gesperrt' : 'frei'
  } catch {
    return 'nicht_erreichbar'
  }
}

/** After a successful sign-in: clear the own account counter and give the attempt back to the source counter. */
export async function resetOwnThrottle(): Promise<void> {
  try {
    const supabase = await createClient()
    await supabase.rpc('throttle_reset_own')
  } catch {
    // Best effort: the counter expires with its window anyway.
  }
}

/** Errors from Supabase Auth, or a thrown network failure, as a plain error shape. */
function toAuthError(error: unknown): AuthErrorLike {
  if (error && typeof error === 'object') {
    const { code, status, message } = error as { code?: string; status?: number; message?: string }
    return { code, status, message }
  }
  return { message: String(error) }
}

export async function signUpWithPassword(email: string, password: string): Promise<{ user: User | null; error: AuthErrorLike }> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signUp({ email, password })
    return { user: data.user, error: error ? toAuthError(error) : null }
  } catch (error) {
    return { user: null, error: toAuthError(error) }
  }
}

export async function signInWithPassword(email: string, password: string): Promise<{ error: AuthErrorLike }> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error ? toAuthError(error) : null }
  } catch (error) {
    return { error: toAuthError(error) }
  }
}

export async function signOut(): Promise<void> {
  try {
    const supabase = await createClient()
    await supabase.auth.signOut()
  } catch {
    // Cookies are cleared by the client; an unreachable server cannot keep the user signed in here.
  }
}

export type DeleteResult = 'ok' | 'nicht_angemeldet' | 'loeschen_fehlgeschlagen'

/** Delete the caller's own account and everything hanging off it, in one statement (EC-5). */
export async function deleteOwnAccount(): Promise<DeleteResult> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.rpc('delete_own_account')
    if (!error) return 'ok'
    return error.code === '28000' ? 'nicht_angemeldet' : 'loeschen_fehlgeschlagen'
  } catch {
    return 'loeschen_fehlgeschlagen'
  }
}

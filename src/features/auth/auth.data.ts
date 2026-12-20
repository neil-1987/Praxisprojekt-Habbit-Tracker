import 'server-only'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import type { AuthErrorLike, ThrottleKey } from './auth.rules'

/**
 * The signed-in user, verified with the Auth server (not just the cookie), or null.
 * A network failure counts as "not signed in" — protected pages then fail closed.
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    return error ? null : data.user
  } catch {
    return null
  }
}

export type ThrottleState = 'frei' | 'gesperrt' | 'nicht_erreichbar'

/** Blocked if any of the keys is blocked. Unreachable counters fail closed (design.md). */
export async function checkThrottle(keys: ThrottleKey[]): Promise<ThrottleState> {
  try {
    const supabase = await createClient()
    const results = await Promise.all(keys.map((key) => supabase.rpc('throttle_check', { p_key: key })))
    for (const { data, error } of results) {
      if (error) return 'nicht_erreichbar'
      const row = Array.isArray(data) ? data[0] : data
      if (row?.blocked) return 'gesperrt'
    }
    return 'frei'
  } catch {
    return 'nicht_erreichbar'
  }
}

/** Count one failed sign-in on every key. Failures here must not hide the sign-in result. */
export async function recordFailedAttempt(keys: ThrottleKey[]): Promise<void> {
  try {
    const supabase = await createClient()
    await Promise.all(keys.map((key) => supabase.rpc('throttle_record_failure', { p_key: key })))
  } catch {
    // The attempt was already refused; a missing count only weakens the next check.
  }
}

/** After a successful sign-in: clear the caller's own per-account counter. */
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

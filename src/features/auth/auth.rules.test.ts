import { AUTH_MESSAGES, formErrorMessage, loginErrorCode, noticeReason, signupErrorCode } from './auth.rules'

describe('loginErrorCode', () => {
  it('answers unknown address and wrong password identically (AC-8)', () => {
    const unknown = loginErrorCode({ code: 'invalid_credentials', status: 400 })
    const wrong = loginErrorCode({ code: 'user_not_found', status: 400 })
    expect(unknown).toBe('falsche_zugangsdaten')
    expect(wrong).toBe('falsche_zugangsdaten')
    expect(AUTH_MESSAGES[unknown]).toBe('E-Mail oder Passwort ist falsch.')
  })

  it('maps a provider rate limit to "zu viele Versuche"', () => {
    expect(loginErrorCode({ status: 429, code: 'over_request_rate_limit' })).toBe('zu_viele_versuche')
  })

  it('maps network and server failures to "Dienst nicht erreichbar" (EC-2)', () => {
    expect(loginErrorCode({ status: 0, message: 'fetch failed' })).toBe('dienst_nicht_erreichbar')
    expect(loginErrorCode({ status: 503 })).toBe('dienst_nicht_erreichbar')
    expect(loginErrorCode({ message: 'fetch failed' })).toBe('dienst_nicht_erreichbar')
  })
})

describe('signupErrorCode', () => {
  it('recognises an e-mail that is already registered (AC-5)', () => {
    expect(signupErrorCode({ code: 'user_already_exists', status: 422 })).toBe('email_vergeben')
    expect(signupErrorCode({ code: 'email_exists', status: 422 })).toBe('email_vergeben')
  })

  it('recognises the sign-up throttle (AC-10)', () => {
    expect(signupErrorCode({ status: 429, message: 'Zu viele Registrierungen' })).toBe('zu_viele_registrierungen')
    expect(AUTH_MESSAGES.zu_viele_registrierungen).toMatch(/Zu viele Registrierungen/)
  })

  it('treats anything else as a service failure (EC-2)', () => {
    expect(signupErrorCode({ status: 500 })).toBe('dienst_nicht_erreichbar')
  })
})

describe('formErrorMessage (qa-report BUG-5)', () => {
  it('shows a Supabase refusal that no field explains', () => {
    const state = { code: signupErrorCode({ code: 'weak_password', status: 422 }), message: AUTH_MESSAGES.ungueltige_eingabe }
    expect(state.code).toBe('ungueltige_eingabe')
    expect(formErrorMessage(state)).toBe(AUTH_MESSAGES.ungueltige_eingabe)
    expect(formErrorMessage({ code: 'ungueltige_eingabe', fieldErrors: {} })).toBe(AUTH_MESSAGES.ungueltige_eingabe)
  })

  it('leaves invalid input to the field messages when a field explains it (AC-2, AC-4)', () => {
    expect(formErrorMessage({ code: 'ungueltige_eingabe', fieldErrors: { password: 'zu kurz' } })).toBeUndefined()
  })

  it('shows every other result and nothing before the first submit', () => {
    expect(formErrorMessage({ code: 'falsche_zugangsdaten', message: 'E-Mail oder Passwort ist falsch.' })).toBe(
      'E-Mail oder Passwort ist falsch.',
    )
    expect(formErrorMessage({})).toBeUndefined()
  })
})

describe('noticeReason', () => {
  it('accepts only the two known reasons', () => {
    expect(noticeReason('geloescht')).toBe('geloescht')
    expect(noticeReason('abgelaufen')).toBe('abgelaufen')
    expect(noticeReason('<script>')).toBeNull()
    expect(noticeReason(undefined)).toBeNull()
  })
})

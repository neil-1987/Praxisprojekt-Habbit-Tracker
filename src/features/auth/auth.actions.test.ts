import { beforeEach, vi } from 'vitest'

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`)
  }
}

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Redirect(url)
  },
}))
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.7' }),
}))

const data = {
  consumeLoginAttempt: vi.fn(),
  deleteOwnAccount: vi.fn(),
  getSessionState: vi.fn(),
  resetOwnThrottle: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  signUpWithPassword: vi.fn(),
}
vi.mock('./auth.data', () => data)

const { abmelden, anmelden, kontoLoeschen, registrieren } = await import('./auth.actions')

function form(values: Record<string, string>) {
  const fd = new FormData()
  Object.entries(values).forEach(([k, v]) => fd.set(k, v))
  return fd
}

async function redirectOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (error instanceof Redirect) return error.url
    throw error
  }
  return null
}

beforeEach(() => {
  Object.values(data).forEach((fn) => fn.mockReset())
})

describe('registrieren', () => {
  const valid = { email: ' Neu@Example.de ', password: 'geheim123', passwordRepeat: 'geheim123' }

  it('signs up with the normalised e-mail and goes to the start page (AC-1, EC-4)', async () => {
    data.signUpWithPassword.mockResolvedValue({ user: { id: 'u1', identities: [{}] }, error: null })
    expect(await redirectOf(registrieren({}, form(valid)))).toBe('/')
    expect(data.signUpWithPassword).toHaveBeenCalledWith('neu@example.de', 'geheim123')
  })

  it('rejects invalid input on the server without calling Supabase (AC-2, AC-3, AC-4)', async () => {
    const state = await registrieren({}, form({ email: 'x', password: 'kurz', passwordRepeat: 'anders' }))
    expect(state.code).toBe('ungueltige_eingabe')
    expect(state.fieldErrors?.email).toBeDefined()
    expect(state.fieldErrors?.password).toBeDefined()
    expect(data.signUpWithPassword).not.toHaveBeenCalled()
  })

  it('reports an e-mail that is taken, keeping the e-mail (AC-5)', async () => {
    data.signUpWithPassword.mockResolvedValue({ user: null, error: { code: 'user_already_exists', status: 422 } })
    const state = await registrieren({}, form(valid))
    expect(state.code).toBe('email_vergeben')
    expect(state.email).toBe('neu@example.de')
  })

  it('reports the sign-up throttle (AC-10)', async () => {
    data.signUpWithPassword.mockResolvedValue({ user: null, error: { status: 429 } })
    expect((await registrieren({}, form(valid))).code).toBe('zu_viele_registrierungen')
  })

  it('reports an unreachable service and never returns the password (EC-2)', async () => {
    data.signUpWithPassword.mockResolvedValue({ user: null, error: { message: 'fetch failed' } })
    const state = await registrieren({}, form(valid))
    expect(state.code).toBe('dienst_nicht_erreichbar')
    expect(JSON.stringify(state)).not.toContain('geheim123')
  })
})

describe('anmelden', () => {
  const valid = { email: 'Max@Example.de', password: 'geheim123' }

  it('counts the attempt before the password is checked and refuses when blocked (AC-9)', async () => {
    data.consumeLoginAttempt.mockResolvedValue('gesperrt')
    const state = await anmelden({}, form(valid))
    expect(state.code).toBe('zu_viele_versuche')
    expect(data.signInWithPassword).not.toHaveBeenCalled()
  })

  it('never lets a client header choose the source (qa-report BUG-2)', async () => {
    data.consumeLoginAttempt.mockResolvedValue('frei')
    data.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', status: 400 } })
    await anmelden({}, form(valid))
    // The request carries x-forwarded-for: 203.0.113.7 (see the next/headers mock).
    expect(data.consumeLoginAttempt).toHaveBeenCalledWith('max@example.de')
    expect(JSON.stringify(data.consumeLoginAttempt.mock.calls)).not.toContain('203.0.113.7')
  })

  it('fails closed when the throttle cannot be reached', async () => {
    data.consumeLoginAttempt.mockResolvedValue('nicht_erreichbar')
    expect((await anmelden({}, form(valid))).code).toBe('dienst_nicht_erreichbar')
    expect(data.signInWithPassword).not.toHaveBeenCalled()
  })

  it('answers a wrong password with the neutral message (AC-8)', async () => {
    data.consumeLoginAttempt.mockResolvedValue('frei')
    data.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', status: 400 } })
    const state = await anmelden({}, form(valid))
    expect(state.message).toBe('E-Mail oder Passwort ist falsch.')
    expect(data.resetOwnThrottle).not.toHaveBeenCalled()
  })

  it('signs in, clears the own counter and goes to the start page (AC-7)', async () => {
    data.consumeLoginAttempt.mockResolvedValue('frei')
    data.signInWithPassword.mockResolvedValue({ error: null })
    expect(await redirectOf(anmelden({}, form(valid)))).toBe('/')
    expect(data.resetOwnThrottle).toHaveBeenCalled()
  })
})

describe('abmelden', () => {
  it('signs out and goes to the login page (AC-14)', async () => {
    expect(await redirectOf(abmelden())).toBe('/anmelden')
    expect(data.signOut).toHaveBeenCalled()
  })
})

describe('kontoLoeschen', () => {
  it('refuses without a signed-in user and deletes nothing (EC-3)', async () => {
    data.getSessionState.mockResolvedValue({ status: 'abgemeldet' })
    expect(await redirectOf(kontoLoeschen())).toBe('/anmelden?grund=abgelaufen')
    expect(data.deleteOwnAccount).not.toHaveBeenCalled()
  })

  it('keeps the user signed in with an error when the Auth server is unreachable (EC-5, PROJ-3 BUG-2)', async () => {
    data.getSessionState.mockResolvedValue({ status: 'nicht_erreichbar' })
    expect(await redirectOf(kontoLoeschen())).toBeNull()
    expect(await kontoLoeschen()).toEqual({ message: 'Dein Konto konnte nicht gelöscht werden. Es wurde nichts gelöscht, bitte versuche es erneut.' })
    expect(data.deleteOwnAccount).not.toHaveBeenCalled()
  })

  it('deletes, signs out and shows the notice (AC-18)', async () => {
    data.getSessionState.mockResolvedValue({ status: 'angemeldet', user: { id: 'u1' } })
    data.deleteOwnAccount.mockResolvedValue('ok')
    expect(await redirectOf(kontoLoeschen())).toBe('/anmelden?grund=geloescht')
    expect(data.signOut).toHaveBeenCalled()
  })

  it('keeps the user signed in and reports a failed deletion (EC-5)', async () => {
    data.getSessionState.mockResolvedValue({ status: 'angemeldet', user: { id: 'u1' } })
    data.deleteOwnAccount.mockResolvedValue('loeschen_fehlgeschlagen')
    const result = await kontoLoeschen()
    expect(result.message).toMatch(/nicht gelöscht/)
    expect(data.signOut).not.toHaveBeenCalled()
  })
})

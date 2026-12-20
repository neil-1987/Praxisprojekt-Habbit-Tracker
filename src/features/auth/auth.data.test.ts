import { beforeEach, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const rpc = vi.fn()
const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc, auth: { getUser } }),
}))

const { checkThrottle, deleteOwnAccount, getCurrentUser, recordFailedAttempt } = await import('./auth.data')

beforeEach(() => {
  rpc.mockReset()
  getUser.mockReset()
})

describe('checkThrottle (AC-9)', () => {
  it('is free when no key is blocked', async () => {
    rpc.mockResolvedValue({ data: [{ blocked: false, retry_after_seconds: 0 }], error: null })
    expect(await checkThrottle(['login-konto:a@b.de', 'login-quelle:lokal'])).toBe('frei')
    expect(rpc).toHaveBeenCalledWith('throttle_check', { p_key: 'login-konto:a@b.de' })
    expect(rpc).toHaveBeenCalledWith('throttle_check', { p_key: 'login-quelle:lokal' })
  })

  it('is blocked when one key is blocked', async () => {
    rpc
      .mockResolvedValueOnce({ data: [{ blocked: true, retry_after_seconds: 600 }], error: null })
      .mockResolvedValueOnce({ data: [{ blocked: false, retry_after_seconds: 0 }], error: null })
    expect(await checkThrottle(['login-konto:a@b.de', 'login-quelle:lokal'])).toBe('gesperrt')
  })

  it('fails closed when the counter cannot be read (EC-2)', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'fetch failed' } })
    expect(await checkThrottle(['login-konto:a@b.de'])).toBe('nicht_erreichbar')
    rpc.mockRejectedValue(new TypeError('fetch failed'))
    expect(await checkThrottle(['login-konto:a@b.de'])).toBe('nicht_erreichbar')
  })
})

describe('recordFailedAttempt', () => {
  it('counts on every key', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    await recordFailedAttempt(['login-konto:a@b.de', 'login-quelle:lokal'])
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(rpc).toHaveBeenCalledWith('throttle_record_failure', { p_key: 'login-konto:a@b.de' })
  })
})

describe('deleteOwnAccount (AC-18, EC-5)', () => {
  it('reports success', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await deleteOwnAccount()).toBe('ok')
    expect(rpc).toHaveBeenCalledWith('delete_own_account')
  })

  it('reports a missing session', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '28000', message: 'not authenticated' } })
    expect(await deleteOwnAccount()).toBe('nicht_angemeldet')
  })

  it('reports any other failure as "nothing deleted"', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '23503', message: 'boom' } })
    expect(await deleteOwnAccount()).toBe('loeschen_fehlgeschlagen')
    rpc.mockRejectedValue(new TypeError('fetch failed'))
    expect(await deleteOwnAccount()).toBe('loeschen_fehlgeschlagen')
  })
})

describe('getCurrentUser (EC-3)', () => {
  it('returns the verified user', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    expect(await getCurrentUser()).toEqual({ id: 'u1' })
  })

  it('returns null for an invalid session or a network failure', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { message: 'User not found' } })
    expect(await getCurrentUser()).toBeNull()
    getUser.mockRejectedValue(new TypeError('fetch failed'))
    expect(await getCurrentUser()).toBeNull()
  })
})

import { beforeEach, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const rpc = vi.fn()
const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc, auth: { getUser } }),
}))

const { consumeLoginAttempt, deleteOwnAccount, getCurrentUser } = await import('./auth.data')

beforeEach(() => {
  rpc.mockReset()
  getUser.mockReset()
})

describe('consumeLoginAttempt (AC-9, qa-report BUG-1/BUG-2)', () => {
  it('counts the attempt in one database call that only takes the e-mail', async () => {
    rpc.mockResolvedValue({ data: [{ blocked: false, retry_after_seconds: 0 }], error: null })
    expect(await consumeLoginAttempt('a@b.de')).toBe('frei')
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('throttle_login_attempt', { p_email: 'a@b.de' })
  })

  it('is blocked when the counting step says so', async () => {
    rpc.mockResolvedValue({ data: [{ blocked: true, retry_after_seconds: 600 }], error: null })
    expect(await consumeLoginAttempt('a@b.de')).toBe('gesperrt')
  })

  it('fails closed when the counter cannot be reached (EC-2)', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'fetch failed' } })
    expect(await consumeLoginAttempt('a@b.de')).toBe('nicht_erreichbar')
    rpc.mockRejectedValue(new TypeError('fetch failed'))
    expect(await consumeLoginAttempt('a@b.de')).toBe('nicht_erreichbar')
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

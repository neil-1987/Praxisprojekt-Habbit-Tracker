// @vitest-environment node
// How the request boundary classifies the Auth server's answer (PROJ-3 BUG-2). Written by /qa.
// Outage and sign-out must stay distinguishable — and neither may ever carry a user.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js'

const getUser = vi.fn()
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: () => getUser() } }),
}))

const { updateSession } = await import('./proxy')

const request = () => new NextRequest(new URL('/', 'http://localhost:3000'))

beforeEach(() => getUser.mockReset())

describe('updateSession – classification of the Auth answer', () => {
  it('returns the verified user, not unreachable', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    const { user, unreachable } = await updateSession(request())
    expect(user).toEqual({ id: 'u1' })
    expect(unreachable).toBe(false)
  })

  it('treats a missing session and a rejected token as signed out, not as an outage', async () => {
    for (const error of [new AuthSessionMissingError(), new AuthApiError('invalid JWT', 403, 'bad_jwt')]) {
      getUser.mockResolvedValue({ data: { user: null }, error })
      const { user, unreachable } = await updateSession(request())
      expect(user).toBeNull()
      expect(unreachable).toBe(false)
    }
  })

  it('reports network failure and 5xx as unreachable — still without a user', async () => {
    for (const error of [new AuthRetryableFetchError('fetch failed', 0), new AuthRetryableFetchError('Bad Gateway', 502)]) {
      getUser.mockResolvedValue({ data: { user: null }, error })
      const { user, unreachable } = await updateSession(request())
      expect(user).toBeNull()
      expect(unreachable).toBe(true)
    }
  })

  it('never hands out a user that came with an error', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: new AuthRetryableFetchError('fetch failed', 0) })
    const { user } = await updateSession(request())
    expect(user).toBeNull()
  })
})

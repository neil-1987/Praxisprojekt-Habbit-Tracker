// @vitest-environment node
// Route guard at the request boundary (AC-11, AC-12, AC-20, EC-3, EC-6). Written by /qa.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

const updateSession = vi.fn()
vi.mock('@/lib/supabase/proxy', () => ({ updateSession: (req: NextRequest) => updateSession(req) }))

import { proxy } from './proxy'

const signedIn = { id: 'user-1', email: 'a@b.de' }

function request(path: string, cookies: Record<string, string> = {}) {
  const req = new NextRequest(new URL(path, 'http://localhost:3000'))
  Object.entries(cookies).forEach(([name, value]) => req.cookies.set(name, value))
  return req
}

function session(user: typeof signedIn | null, refreshed: Record<string, string> = {}, unreachable = false) {
  updateSession.mockImplementation(async (req: NextRequest) => {
    const response = NextResponse.next({ request: req })
    Object.entries(refreshed).forEach(([name, value]) => response.cookies.set(name, value))
    return { response, user, unreachable }
  })
}

function location(res: Response) {
  const header = res.headers.get('location')
  if (!header) return null
  const url = new URL(header)
  return url.pathname + url.search
}

describe('proxy – route guard', () => {
  beforeEach(() => updateSession.mockReset())

  it('sends a signed-out visitor of a protected page to /anmelden without a notice (AC-11)', async () => {
    session(null)
    for (const path of ['/', '/einstellungen', '/irgendwas/tief']) {
      const res = await proxy(request(path))
      expect(res.status).toBe(307)
      expect(location(res)).toBe('/anmelden')
    }
  })

  it('adds ?grund=abgelaufen when the request still carried an sb- cookie (EC-3, EC-6)', async () => {
    session(null)
    const res = await proxy(request('/einstellungen', { 'sb-abc-auth-token': 'stale' }))
    expect(location(res)).toBe('/anmelden?grund=abgelaufen')
  })

  it('does not send anyone to sign-in when the Auth server is unreachable — the layout shows the outage (PROJ-3 BUG-2)', async () => {
    session(null, {}, true)
    const res = await proxy(request('/', { 'sb-abc-auth-token': 'valid' }))
    expect(location(res)).toBeNull()
    expect(res.status).toBe(200)
  })

  it('ignores unrelated cookies when deciding about the notice', async () => {
    session(null)
    const res = await proxy(request('/', { theme: 'dark' }))
    expect(location(res)).toBe('/anmelden')
  })

  it('lets a signed-in user through to protected pages', async () => {
    session(signedIn)
    const res = await proxy(request('/einstellungen'))
    expect(location(res)).toBeNull()
  })

  it('sends a signed-in user away from /anmelden and /registrieren to / (AC-12)', async () => {
    session(signedIn)
    for (const path of ['/anmelden', '/registrieren']) {
      const res = await proxy(request(path))
      expect(res.status).toBe(307)
      expect(location(res)).toBe('/')
    }
  })

  it('shows the auth pages to signed-out visitors', async () => {
    session(null)
    for (const path of ['/anmelden', '/registrieren']) {
      expect(location(await proxy(request(path)))).toBeNull()
    }
  })

  it('keeps /datenschutz reachable in both states (AC-20)', async () => {
    for (const user of [null, signedIn]) {
      session(user)
      expect(location(await proxy(request('/datenschutz')))).toBeNull()
    }
  })

  it('does not treat look-alike paths as public or auth pages', async () => {
    session(null)
    expect(location(await proxy(request('/datenschutzX')))).toBe('/anmelden')
    session(signedIn)
    expect(location(await proxy(request('/anmeldenX')))).toBeNull()
  })

  it('carries refreshed session cookies onto the redirect', async () => {
    session(signedIn, { 'sb-abc-auth-token': 'fresh' })
    const res = await proxy(request('/anmelden'))
    expect(location(res)).toBe('/')
    expect(res.headers.get('set-cookie')).toContain('sb-abc-auth-token=fresh')
  })
})

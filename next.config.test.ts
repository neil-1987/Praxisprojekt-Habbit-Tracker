// @vitest-environment node
// Security headers on every response (SEC-06, qa-report BUG-4).
import nextConfig from './next.config'

describe('next.config security headers', () => {
  it('serves anti-framing and the standard headers on every path, without X-Powered-By', async () => {
    const rules = await nextConfig.headers!()
    const all = rules.find((rule) => rule.source === '/:path*')
    const headers = Object.fromEntries((all?.headers ?? []).map(({ key, value }) => [key, value]))
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBeTruthy()
    expect(nextConfig.poweredByHeader).toBe(false)
  })
})

import { loginSchema, signupSchema } from './auth.schema'

function fieldErrors(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  const map: Record<string, string> = {}
  for (const issue of result.error?.issues ?? []) {
    const key = String(issue.path[0])
    map[key] ??= issue.message
  }
  return map
}

describe('signupSchema', () => {
  it('accepts a valid sign-up and normalises the e-mail (AC-1, EC-4)', () => {
    const result = signupSchema.safeParse({
      email: '  Max@Example.DE ',
      password: 'geheim123',
      passwordRepeat: 'geheim123',
    })
    expect(result.success).toBe(true)
    expect(result.data?.email).toBe('max@example.de')
  })

  it('rejects a password shorter than 8 characters on the password field (AC-2)', () => {
    const result = signupSchema.safeParse({ email: 'a@b.de', password: 'kurz123', passwordRepeat: 'kurz123' })
    expect(result.success).toBe(false)
    expect(fieldErrors(result).password).toMatch(/mindestens 8 Zeichen/)
  })

  it('accepts exactly 8 characters', () => {
    const result = signupSchema.safeParse({ email: 'a@b.de', password: '12345678', passwordRepeat: '12345678' })
    expect(result.success).toBe(true)
  })

  it('rejects a password longer than 72 bytes, which Supabase would refuse (qa-report BUG-5)', () => {
    const long = 'a'.repeat(73)
    const result = signupSchema.safeParse({ email: 'a@b.de', password: long, passwordRepeat: long })
    expect(result.success).toBe(false)
    expect(fieldErrors(result).password).toMatch(/höchstens 72 Zeichen/)
    const umlauts = 'ä'.repeat(37) // 74 bytes
    expect(signupSchema.safeParse({ email: 'a@b.de', password: umlauts, passwordRepeat: umlauts }).success).toBe(false)
    const max = 'a'.repeat(72)
    expect(signupSchema.safeParse({ email: 'a@b.de', password: max, passwordRepeat: max }).success).toBe(true)
  })

  it('rejects a mismatching repeat on the repeat field (AC-3)', () => {
    const result = signupSchema.safeParse({ email: 'a@b.de', password: 'geheim123', passwordRepeat: 'geheim124' })
    expect(result.success).toBe(false)
    expect(fieldErrors(result).passwordRepeat).toMatch(/stimmen nicht überein/)
  })

  it('gives every empty field its own message (AC-4)', () => {
    const errors = fieldErrors(signupSchema.safeParse({ email: '', password: '', passwordRepeat: '' }))
    expect(errors.email).toMatch(/E-Mail-Adresse ein/)
    expect(errors.password).toMatch(/Passwort ein/)
    expect(errors.passwordRepeat).toMatch(/wiederhole/)
  })

  it('rejects an invalid e-mail format (AC-4)', () => {
    const errors = fieldErrors(signupSchema.safeParse({ email: 'kein-at-zeichen', password: 'geheim123', passwordRepeat: 'geheim123' }))
    expect(errors.email).toMatch(/gültige E-Mail-Adresse/)
  })
})

describe('loginSchema', () => {
  it('normalises the e-mail (EC-4)', () => {
    const result = loginSchema.safeParse({ email: ' Max@Example.de', password: 'x' })
    expect(result.data?.email).toBe('max@example.de')
  })

  it('requires both fields', () => {
    const errors = fieldErrors(loginSchema.safeParse({ email: '', password: '' }))
    expect(errors.email).toBeDefined()
    expect(errors.password).toBeDefined()
  })
})

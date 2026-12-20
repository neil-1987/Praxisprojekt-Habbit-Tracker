// QA check for PROJ-1: does the database itself keep profiles private? (AC-6, AC-16, AC-17, AC-18, AC-22)
//
// Run it yourself from the project folder — it reads your keys from .env.local and never prints them:
//   node --env-file=.env.local scripts/qa-rls-check.mjs
//
// It creates two throw-away accounts (qa-rls-…@example.com), attacks one with the other and
// anonymously, deletes both again, and prints one line per check. It uses 3 sign-ups of the
// hourly sign-up limit (AC-10). It talks to Supabase directly, exactly like an attacker holding
// the public key would — the app is not involved.
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing — start with: node --env-file=.env.local scripts/qa-rls-check.mjs')
  process.exit(2)
}

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const stamp = Date.now()
const password = `Qa-${stamp}-${Math.random().toString(36).slice(2)}`
const results = []
const check = (id, label, ok, detail = '') => results.push({ id, label, ok, detail })

async function signUp(email) {
  const c = client()
  const { data, error } = await c.auth.signUp({ email, password })
  if (error || !data.session) throw new Error(`sign-up ${email} failed: ${error?.message ?? 'no session'}`)
  return { c, id: data.user.id }
}

const emailA = `qa-rls-a-${stamp}@example.com`
const emailB = `qa-rls-b-${stamp}@example.com`
let a
let b
try {
  a = await signUp(emailA)
  b = await signUp(emailB)

  // AC-6: a profile exists right after sign-up.
  const own = await a.c.from('profiles').select('id').eq('id', a.id)
  check('AC-6', 'Profil wird bei der Registrierung angelegt', !own.error && own.data.length === 1, own.error?.message ?? `${own.data.length} Zeile`)

  // AC-16: A cannot read or change B's profile.
  const readB = await a.c.from('profiles').select('id').eq('id', b.id)
  check('AC-16', 'A liest Profil von B → keine Zeile', !readB.error && readB.data.length === 0, readB.error?.message ?? `${readB.data.length} Zeilen`)
  const readAll = await a.c.from('profiles').select('id')
  check('AC-16', 'A liest alle Profile → nur das eigene', !readAll.error && readAll.data.length === 1 && readAll.data[0].id === a.id, readAll.error?.message ?? `${readAll.data.length} Zeilen`)
  const updB = await a.c.from('profiles').update({ updated_at: new Date().toISOString() }).eq('id', b.id).select('id')
  check('AC-16', 'A ändert Profil von B → nichts geändert', !updB.error && updB.data.length === 0, updB.error?.message ?? `${updB.data.length} Zeilen geändert`)
  const delB = await a.c.from('profiles').delete().eq('id', b.id).select('id')
  check('AC-16', 'A löscht Profil von B → nichts gelöscht', (delB.data ?? []).length === 0, delB.error?.message ?? `${(delB.data ?? []).length} Zeilen gelöscht`)
  const insB = await a.c.from('profiles').insert({ id: b.id })
  check('AC-16', 'A legt ein Profil für B an → abgelehnt', Boolean(insB.error), insB.error?.code ?? 'angenommen!')

  // AC-17: anonymous gets nothing; the throttle counters are not reachable either.
  const anon = client()
  const anonRead = await anon.from('profiles').select('id')
  check('AC-17', 'Anonym liest Profile → keine Daten', (anonRead.data ?? []).length === 0, anonRead.error?.code ?? `${(anonRead.data ?? []).length} Zeilen`)
  const anonThrottle = await anon.from('auth_throttle').select('key')
  check('AC-17', 'Anonym liest Bremsen-Zähler → keine Daten', (anonThrottle.data ?? []).length === 0, anonThrottle.error?.code ?? `${(anonThrottle.data ?? []).length} Zeilen`)
  const anonHit = await anon.rpc('throttle_hit', { p_key: 'signup-quelle:203.0.113.1' })
  check('BUG-3', 'Anonym ruft interne Zählfunktion auf → abgelehnt', Boolean(anonHit.error), anonHit.error?.code ?? 'angenommen!')
  const anonBad = await anon.rpc('throttle_login_attempt', { p_email: 'kein-format' })
  check('BUG-3', 'Anonym zählt ungültige Adresse → abgelehnt', Boolean(anonBad.error), anonBad.error?.code ?? 'angenommen!')

  // AC-18: deleting the account removes the profile too (checked with A's still-signed token).
  const del = await a.c.rpc('delete_own_account')
  const afterDel = await a.c.from('profiles').select('id').eq('id', a.id)
  check('AC-18', 'Konto löschen entfernt auch das Profil', !del.error && (afterDel.data ?? []).length === 0, del.error?.message ?? `${(afterDel.data ?? []).length} Zeilen übrig`)
  const stillB = await b.c.from('profiles').select('id').eq('id', b.id)
  check('AC-18', 'Das Löschen von A lässt B unberührt', !stillB.error && stillB.data.length === 1, stillB.error?.message ?? `${stillB.data.length} Zeile`)

  // AC-22: old credentials fail, the address can register again.
  const oldLogin = await client().auth.signInWithPassword({ email: emailA, password })
  check('AC-22', 'Login mit alten Daten nach Löschung schlägt fehl', Boolean(oldLogin.error), oldLogin.error?.code ?? 'Login klappte!')
  try {
    const again = await signUp(emailA)
    check('AC-22', 'Neuregistrierung mit derselben Adresse möglich', true)
    await again.c.rpc('delete_own_account')
  } catch (error) {
    check('AC-22', 'Neuregistrierung mit derselben Adresse möglich', false, error.message)
  }
} catch (error) {
  check('SETUP', 'Testkonten anlegen', false, error.message)
} finally {
  if (b) await b.c.rpc('delete_own_account')
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(6)} ${r.label}${r.detail ? `  (${r.detail})` : ''}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed} von ${results.length} bestanden · ${new Date().toISOString()}`)
process.exit(failed ? 1 : 0)

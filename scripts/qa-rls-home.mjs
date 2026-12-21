// QA check for PROJ-2: does the database itself keep the home location private and consistent?
// (AC-13, EC-5 and the guarantees in features/PROJ-2-wetter-integration/design.md)
//
// Run it yourself from the project folder — it reads your keys from .env.local and never prints them:
//   node --env-file=.env.local scripts/qa-rls-home.mjs
//
// It creates two throw-away accounts (qa-rls-w-…@example.com), gives both a home location, attacks
// B's with A's session and anonymously, checks the database constraints, deletes both accounts again
// and prints one line per check (PASS/FAIL + an error code or a row count — never a key, token or
// password). It uses 2 sign-ups of the hourly sign-up limit (5 per source IP, PROJ-1 AC-10): if the
// SETUP line fails at sign-up, wait an hour and run it again. It talks to Supabase directly, exactly
// like an attacker holding the public key would — the app is not involved.
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing — start with: node --env-file=.env.local scripts/qa-rls-home.mjs')
  process.exit(2)
}

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const stamp = Date.now()
const password = `Qa-${stamp}-${Math.random().toString(36).slice(2)}`
const results = []
const check = (id, label, ok, detail = '') => results.push({ id, label, ok: Boolean(ok), detail })
const rows = (r) => (r.data ?? []).length
const code = (r) => r.error?.code ?? (r.error ? 'error' : 'kein Fehler')

const HOME_A = { home_label: 'Frankfurt am Main, Hessen, Deutschland', home_latitude: 50.11552, home_longitude: 8.68417 }
const HOME_B = { home_label: 'Hamburg, Deutschland', home_latitude: 53.55073, home_longitude: 9.99302 }
const EMPTY = { home_label: null, home_latitude: null, home_longitude: null }
const COLS = 'id, home_label, home_latitude, home_longitude'

async function signUp(email) {
  const c = client()
  const { data, error } = await c.auth.signUp({ email, password })
  if (error || !data.session) throw new Error(`sign-up failed: ${error?.code ?? error?.message ?? 'no session'}`)
  return { c, id: data.user.id }
}

const ownHome = async (user) => (await user.c.from('profiles').select(COLS).eq('id', user.id).single()).data
const sameHome = (row, home) =>
  row?.home_label === home.home_label && row?.home_latitude === home.home_latitude && row?.home_longitude === home.home_longitude

let a
let b
try {
  a = await signUp(`qa-rls-w-a-${stamp}@example.com`)
  b = await signUp(`qa-rls-w-b-${stamp}@example.com`)

  // Setup: both set their own home location, the same way the app does (one update of all three fields).
  const setA = await a.c.from('profiles').update(HOME_A).eq('id', a.id).select('id')
  const setB = await b.c.from('profiles').update(HOME_B).eq('id', b.id).select('id')
  check('SETUP', 'A und B setzen ihren eigenen Wohnort', rows(setA) === 1 && rows(setB) === 1, `${code(setA)} / ${code(setB)}`)

  // ---- AC-13: A against B ---------------------------------------------------------------------
  const readB = await a.c.from('profiles').select(COLS).eq('id', b.id)
  check('AC-13', 'home_read_foreign: A liest Wohnort von B → keine Zeile', !readB.error && rows(readB) === 0, readB.error?.code ?? `${rows(readB)} Zeilen`)
  const readAll = await a.c.from('profiles').select(COLS)
  check('AC-13', 'home_read_all: A liest alle Profile → nur das eigene',
    !readAll.error && rows(readAll) === 1 && readAll.data[0].id === a.id, readAll.error?.code ?? `${rows(readAll)} Zeilen`)
  const filterB = await a.c.from('profiles').select('id').eq('home_label', HOME_B.home_label)
  check('AC-13', 'home_search_foreign: A sucht nach Bs Ortsnamen → keine Zeile', !filterB.error && rows(filterB) === 0, filterB.error?.code ?? `${rows(filterB)} Zeilen`)

  const setForeign = await a.c.from('profiles').update(HOME_A).eq('id', b.id).select('id')
  check('AC-13', 'home_update_foreign: A setzt/ändert Wohnort von B → nichts geändert',
    rows(setForeign) === 0 && sameHome(await ownHome(b), HOME_B), setForeign.error?.code ?? `${rows(setForeign)} Zeilen geändert`)
  const clearForeign = await a.c.from('profiles').update(EMPTY).eq('id', b.id).select('id')
  check('AC-13', 'home_remove_foreign: A entfernt Wohnort von B → nichts geändert',
    rows(clearForeign) === 0 && sameHome(await ownHome(b), HOME_B), clearForeign.error?.code ?? `${rows(clearForeign)} Zeilen geändert`)
  const updAll = await a.c.from('profiles').update({ home_label: 'Überall' }).neq('id', a.id).select('id')
  check('AC-13', 'home_update_all_others: A ändert alle fremden Profile → nichts geändert',
    rows(updAll) === 0 && sameHome(await ownHome(b), HOME_B), updAll.error?.code ?? `${rows(updAll)} Zeilen geändert`)
  const delB = await a.c.from('profiles').delete().eq('id', b.id).select('id')
  check('AC-13', 'profile_delete_foreign: A löscht Profil von B → nichts gelöscht',
    rows(delB) === 0 && sameHome(await ownHome(b), HOME_B), delB.error?.code ?? `${rows(delB)} Zeilen gelöscht`)
  const insForB = await a.c.from('profiles').insert({ id: b.id, ...HOME_A })
  check('AC-13', 'profile_insert_foreign: A legt Profil mit id = B an → abgelehnt', Boolean(insForB.error), code(insForB))
  const moveId = await a.c.from('profiles').update({ id: b.id }).eq('id', a.id).select('id')
  check('AC-13', 'profile_move_id: A ändert eigene id auf B → abgelehnt',
    (Boolean(moveId.error) || rows(moveId) === 0) && sameHome(await ownHome(b), HOME_B) && sameHome(await ownHome(a), HOME_A), code(moveId))

  // ---- AC-13: anonymous ------------------------------------------------------------------------
  const anon = client()
  const anonRead = await anon.from('profiles').select(COLS)
  check('AC-13', 'anon_read: anonym liest Wohnorte → keine Daten', rows(anonRead) === 0, anonRead.error?.code ?? `${rows(anonRead)} Zeilen`)
  const anonUpd = await anon.from('profiles').update(HOME_A).eq('id', b.id).select('id')
  const anonClear = await anon.from('profiles').update(EMPTY).eq('id', b.id).select('id')
  check('AC-13', 'anon_update: anonym setzt/entfernt Wohnort von B → nichts geändert',
    rows(anonUpd) === 0 && rows(anonClear) === 0 && sameHome(await ownHome(b), HOME_B), `${rows(anonUpd)}/${rows(anonClear)} Zeilen`)
  const anonIns = await anon.from('profiles').insert({ id: b.id, ...HOME_A })
  check('AC-13', 'anon_insert: anonym legt Profil an → abgelehnt', Boolean(anonIns.error), code(anonIns))

  // ---- EC-5: the database refuses half or invalid locations -------------------------------------
  const invalid = [
    ['nur Name, Koordinaten leer', { home_label: 'Nur Name', home_latitude: null, home_longitude: null }],
    ['Breitengrad leer', { home_latitude: null }],
    ['Längengrad leer', { home_longitude: null }],
    ['Name leer, Koordinaten gesetzt', { home_label: null }],
    ['Breitengrad 91', { home_latitude: 91 }],
    ['Breitengrad -90.0001', { home_latitude: -90.0001 }],
    ['Längengrad 181', { home_longitude: 181 }],
    ['leerer Name', { home_label: '' }],
    ['Name mit Rand-Leerzeichen', { home_label: ' Frankfurt ' }],
    ['Name mit 201 Zeichen', { home_label: 'x'.repeat(201) }],
  ]
  for (const [label, values] of invalid) {
    const r = await a.c.from('profiles').update(values).eq('id', a.id).select('id')
    check('EC-5', `home_check: ${label} → 23514, nichts geändert`, r.error?.code === '23514' && sameHome(await ownHome(a), HOME_A), code(r))
  }
  const clearA = await a.c.from('profiles').update(EMPTY).eq('id', a.id).select('id')
  const halfFromEmpty = await a.c.from('profiles').update({ home_latitude: 10 }).eq('id', a.id).select('id')
  check('EC-5', 'home_check: leerer Wohnort, nur Breitengrad gesetzt → 23514',
    rows(clearA) === 1 && halfFromEmpty.error?.code === '23514' && sameHome(await ownHome(a), EMPTY), `${code(clearA)} / ${code(halfFromEmpty)}`)
  const edge = await a.c.from('profiles').update({ home_label: 'x'.repeat(200), home_latitude: -90, home_longitude: 180 }).eq('id', a.id).select('id')
  check('EC-5', 'home_check_edges: 200 Zeichen, -90 und 180 → angenommen', !edge.error && rows(edge) === 1, code(edge))

  // ---- EC-5: concurrent saves leave one complete place -----------------------------------------
  const places = [HOME_A, HOME_B, { home_label: 'Jakutsk, Sacha, Russland', home_latitude: 62.03389, home_longitude: 129.73306 },
    { home_label: 'Kairo, Ägypten', home_latitude: 30.06263, home_longitude: 31.24967 }]
  await Promise.all([...places, ...places].map((p) => a.c.from('profiles').update(p).eq('id', a.id)))
  const final = await ownHome(a)
  check('EC-5', 'home_concurrent: 8 gleichzeitige Speicherungen → ein vollständiger, zusammengehöriger Ort',
    places.some((p) => sameHome(final, p)), final?.home_label ?? 'kein Ort')

  // ---- Account deletion removes the location ---------------------------------------------------
  const delAcc = await a.c.rpc('delete_own_account')
  const left = await a.c.from('profiles').select('id')
  check('AC-13', 'account_delete_cascade: Konto löschen entfernt Profil samt Wohnort', !delAcc.error && rows(left) === 0,
    delAcc.error?.code ?? `${rows(left)} Zeilen übrig`)
  if (!delAcc.error) a = null
  check('AC-13', 'account_delete_isolated: Löschen von A lässt Bs Wohnort unberührt', sameHome(await ownHome(b), HOME_B))
} catch (error) {
  check('SETUP', 'Testkonten und Testdaten anlegen', false, error.message)
} finally {
  if (a) await a.c.rpc('delete_own_account')
  if (b) await b.c.rpc('delete_own_account')
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(6)} ${r.label}${r.detail ? `  (${r.detail})` : ''}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed} von ${results.length} bestanden · ${new Date().toISOString()}`)
process.exit(failed ? 1 : 0)

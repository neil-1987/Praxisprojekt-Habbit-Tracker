// QA check for PROJ-3: does the database itself keep habits and completions private and correct?
// (AC-11, EC-1, EC-4, EC-5, EC-6 and the guarantees in features/PROJ-3-gewohnheiten/design.md)
//
// Run it yourself from the project folder — it reads your keys from .env.local and never prints them:
//   node --env-file=.env.local scripts/qa-rls-habits.mjs
//
// It creates two throw-away accounts (qa-rls-h-…@example.com), attacks one with the other and
// anonymously, deletes both again, and prints one line per check (PASS/FAIL + an error code or a
// row count — never a key, token or password). It uses 2 sign-ups of the hourly sign-up limit
// (5 per source IP, PROJ-1 AC-10): run it when that budget is free. It talks to Supabase directly,
// exactly like an attacker holding the public key would — the app is not involved.
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing — start with: node --env-file=.env.local scripts/qa-rls-habits.mjs')
  process.exit(2)
}

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const stamp = Date.now()
const password = `Qa-${stamp}-${Math.random().toString(36).slice(2)}`
const results = []
const check = (id, label, ok, detail = '') => results.push({ id, label, ok: Boolean(ok), detail })
const rows = (r) => (r.data ?? []).length
const code = (r) => r.error?.code ?? (r.error ? 'error' : 'kein Fehler')

/** "Today" and neighbours in Europe/Berlin, the same rule the migration uses. */
function berlinDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}
const today = berlinDay(0)
const yesterday = berlinDay(-1)
const tomorrow = berlinDay(1)

async function signUp(email) {
  const c = client()
  const { data, error } = await c.auth.signUp({ email, password })
  if (error || !data.session) throw new Error(`sign-up failed: ${error?.code ?? error?.message ?? 'no session'}`)
  return { c, id: data.user.id }
}

async function newHabit(user, name, isOutdoor = false) {
  const r = await user.c.from('habits').insert({ name, is_outdoor: isOutdoor }).select('id').single()
  if (r.error) throw new Error(`habit insert failed: ${r.error.code}`)
  return r.data.id
}

async function countHabits(user) {
  const r = await user.c.from('habits').select('id')
  return r.error ? -1 : r.data.length
}

const emailA = `qa-rls-h-a-${stamp}@example.com`
const emailB = `qa-rls-h-b-${stamp}@example.com`
let a
let b
try {
  a = await signUp(emailA)
  b = await signUp(emailB)

  // Setup: B has a habit completed today (hB1) and one still open (hB2). A has one habit (hA1).
  const hB1 = await newHabit(b, 'B erledigt')
  const hB2 = await newHabit(b, 'B offen')
  const doneB = await b.c.from('habit_completions').insert({ habit_id: hB1 }).select('habit_id, user_id, completed_on').single()
  check('SETUP', 'B hakt eigene Gewohnheit heute ab (Tag und Besitzer per Standardwert)',
    !doneB.error && doneB.data.completed_on === today && doneB.data.user_id === b.id, code(doneB))
  const hA1 = await newHabit(a, 'A eins')

  // ---- habits_owner_default: owner comes from the database, not the client --------------------
  const ownRow = await a.c.from('habits').select('user_id').eq('id', hA1).single()
  check('AC-11', 'habits_owner_default: Besitzer wird von der DB gesetzt', !ownRow.error && ownRow.data.user_id === a.id, code(ownRow))

  // ---- AC-11 habits: A against B ---------------------------------------------------------------
  const readB = await a.c.from('habits').select('id').eq('id', hB1)
  check('AC-11', 'habits_read_foreign: A liest Gewohnheit von B → keine Zeile', !readB.error && rows(readB) === 0, readB.error?.code ?? `${rows(readB)} Zeilen`)
  const readAll = await a.c.from('habits').select('id, user_id')
  check('AC-11', 'habits_read_all: A liest alle Gewohnheiten → nur eigene',
    !readAll.error && readAll.data.length === 1 && readAll.data.every((r) => r.user_id === a.id), readAll.error?.code ?? `${rows(readAll)} Zeilen`)
  const updB = await a.c.from('habits').update({ name: 'gehackt' }).eq('id', hB1).select('id')
  const afterUpd = await b.c.from('habits').select('name').eq('id', hB1).single()
  check('AC-11', 'habits_update_foreign: A benennt Gewohnheit von B um → nichts geändert',
    rows(updB) === 0 && afterUpd.data?.name === 'B erledigt', updB.error?.code ?? `${rows(updB)} Zeilen geändert`)
  const delB = await a.c.from('habits').delete().eq('id', hB2).select('id')
  const afterDel = await b.c.from('habits').select('id').eq('id', hB2)
  check('AC-11', 'habits_delete_foreign: A löscht Gewohnheit von B → nichts gelöscht',
    rows(delB) === 0 && rows(afterDel) === 1, delB.error?.code ?? `${rows(delB)} Zeilen gelöscht`)
  const insForB = await a.c.from('habits').insert({ name: 'untergeschoben', user_id: b.id }).select('id')
  check('AC-11', 'habits_insert_forged_owner: A legt Gewohnheit mit user_id = B an → abgelehnt', Boolean(insForB.error), code(insForB))
  const moveToB = await a.c.from('habits').update({ user_id: b.id }).eq('id', hA1).select('id')
  const stillA = await a.c.from('habits').select('user_id').eq('id', hA1).single()
  check('AC-11', 'habits_update_owner: A schiebt eigene Gewohnheit B zu → abgelehnt',
    (Boolean(moveToB.error) || rows(moveToB) === 0) && stillA.data?.user_id === a.id, code(moveToB))

  // ---- AC-11 habit_completions: A against B ----------------------------------------------------
  const readCB = await a.c.from('habit_completions').select('habit_id').eq('habit_id', hB1)
  check('AC-11', 'completions_read_foreign: A liest Erledigungen von B → keine Zeile', !readCB.error && rows(readCB) === 0, readCB.error?.code ?? `${rows(readCB)} Zeilen`)
  const readCAll = await a.c.from('habit_completions').select('habit_id, user_id')
  check('AC-11', 'completions_read_all: A liest alle Erledigungen → nur eigene (keine)',
    !readCAll.error && readCAll.data.every((r) => r.user_id === a.id), readCAll.error?.code ?? `${rows(readCAll)} Zeilen`)
  const embed = await a.c.from('habits').select('id, habit_completions(habit_id, user_id)')
  check('AC-11', 'completions_embed: eingebettete Erledigungen in As Liste → nur eigene',
    !embed.error && embed.data.every((h) => (h.habit_completions ?? []).every((c) => c.user_id === a.id)), code(embed))
  const insOpenB = await a.c.from('habit_completions').insert({ habit_id: hB2 })
  const openBAfter = await b.c.from('habit_completions').select('habit_id').eq('habit_id', hB2)
  check('AC-11', 'completions_insert_foreign_habit: A hakt offene Gewohnheit von B ab → abgelehnt',
    Boolean(insOpenB.error) && rows(openBAfter) === 0, code(insOpenB))
  const insForged = await a.c.from('habit_completions').insert({ habit_id: hB2, user_id: b.id })
  const forgedAfter = await b.c.from('habit_completions').select('habit_id').eq('habit_id', hB2)
  check('AC-11', 'completions_insert_forged_user: A hakt mit user_id = B ab → abgelehnt',
    Boolean(insForged.error) && rows(forgedAfter) === 0, code(insForged))
  // Same request against B's habit that B already completed today: the answer must not differ from
  // the open habit above, otherwise A learns B's completion state from a foreign ID (design.md,
  // "Fremde und gelöschte IDs sehen gleich aus"). 23505 here = oracle; 23503/42501 = fine.
  const insDoneB = await a.c.from('habit_completions').insert({ habit_id: hB1 })
  check('AC-11', 'completions_no_state_oracle: A hakt erledigte Gewohnheit von B ab → gleiche Ablehnung wie bei offener',
    Boolean(insDoneB.error) && insDoneB.error.code === insOpenB.error?.code, `offen: ${code(insOpenB)}, erledigt: ${code(insDoneB)}`)
  const delCB = await a.c.from('habit_completions').delete().eq('habit_id', hB1).select('habit_id')
  const cbAfterDel = await b.c.from('habit_completions').select('habit_id').eq('habit_id', hB1)
  check('AC-11', 'completions_delete_foreign: A nimmt Erledigung von B zurück → nichts gelöscht',
    rows(delCB) === 0 && rows(cbAfterDel) === 1, delCB.error?.code ?? `${rows(delCB)} Zeilen gelöscht`)
  const updCB = await a.c.from('habit_completions').update({ completed_on: yesterday }).eq('habit_id', hB1).select('habit_id')
  const cbAfterUpd = await b.c.from('habit_completions').select('completed_on').eq('habit_id', hB1)
  check('AC-11', 'completions_update_foreign: A ändert Erledigung von B → nichts geändert',
    rows(updCB) === 0 && cbAfterUpd.data?.[0]?.completed_on === today, updCB.error?.code ?? `${rows(updCB)} Zeilen geändert`)

  // ---- EC-6 / no back-filling: only "today" in Europe/Berlin ------------------------------------
  const past = await a.c.from('habit_completions').insert({ habit_id: hA1, completed_on: yesterday })
  check('EC-6', 'completions_backfill_past: A trägt gestern nach → abgelehnt', Boolean(past.error), code(past))
  const future = await a.c.from('habit_completions').insert({ habit_id: hA1, completed_on: tomorrow })
  check('EC-6', 'completions_future: A hakt morgen ab → abgelehnt', Boolean(future.error), code(future))
  const own = await a.c.from('habit_completions').insert({ habit_id: hA1 }).select('completed_on, user_id').single()
  check('EC-6', 'completions_today_default: A hakt heute ab → Tag = heute (Berlin), Besitzer = A',
    !own.error && own.data.completed_on === today && own.data.user_id === a.id, code(own))
  const updOwn = await a.c.from('habit_completions').update({ completed_on: yesterday }).eq('habit_id', hA1).select('habit_id')
  const ownAfterUpd = await a.c.from('habit_completions').select('completed_on').eq('habit_id', hA1)
  check('EC-6', 'completions_update_own: A verschiebt eigene Erledigung auf gestern → nichts geändert',
    rows(updOwn) === 0 && ownAfterUpd.data?.length === 1 && ownAfterUpd.data[0].completed_on === today, updOwn.error?.code ?? `${rows(updOwn)} Zeilen geändert`)

  // ---- EC-1: at most one completion per habit and day -------------------------------------------
  const dup = await a.c.from('habit_completions').insert({ habit_id: hA1 })
  check('EC-1', 'completions_duplicate: zweiter Haken am selben Tag → 23505', dup.error?.code === '23505', code(dup))
  const hA2 = await newHabit(a, 'A parallel')
  await Promise.all(Array.from({ length: 6 }, () => a.c.from('habit_completions').insert({ habit_id: hA2 })))
  const parallel = await a.c.from('habit_completions').select('habit_id').eq('habit_id', hA2)
  check('EC-1', 'completions_duplicate_concurrent: 6 gleichzeitige Haken → genau 1 Zeile', rows(parallel) === 1, `${rows(parallel)} Zeilen`)

  // ---- DB name check (second line behind the Zod schema) ----------------------------------------
  for (const [label, name] of [['leer', ''], ['Rand-Leerzeichen', ' Lesen '], ['51 Zeichen', 'x'.repeat(51)]]) {
    const r = await a.c.from('habits').insert({ name })
    check('AC-4', `habits_name_check: Name ${label} direkt eingefügt → 23514`, r.error?.code === '23514', code(r))
  }

  // ---- AC-7 / cascade: deleting a habit removes its completions --------------------------------
  const delOwn = await a.c.from('habits').delete().eq('id', hA2).select('id')
  const orphan = await a.c.from('habit_completions').select('habit_id').eq('habit_id', hA2)
  check('AC-7', 'habits_delete_cascade: Gewohnheit löschen entfernt ihre Erledigungen',
    rows(delOwn) === 1 && !orphan.error && rows(orphan) === 0, orphan.error?.code ?? `${rows(orphan)} Erledigungen übrig`)

  // ---- Anonymous -----------------------------------------------------------------------------
  const anon = client()
  const anonH = await anon.from('habits').select('id')
  check('AC-11', 'anon_read_habits: anonym liest Gewohnheiten → keine Daten', rows(anonH) === 0, anonH.error?.code ?? `${rows(anonH)} Zeilen`)
  const anonC = await anon.from('habit_completions').select('habit_id')
  check('AC-11', 'anon_read_completions: anonym liest Erledigungen → keine Daten', rows(anonC) === 0, anonC.error?.code ?? `${rows(anonC)} Zeilen`)
  const anonIns = await anon.from('habits').insert({ name: 'anonym', user_id: b.id })
  check('AC-11', 'anon_insert_habit: anonym legt Gewohnheit für B an → abgelehnt', Boolean(anonIns.error), code(anonIns))
  const anonInsC = await anon.from('habit_completions').insert({ habit_id: hB2, user_id: b.id })
  check('AC-11', 'anon_insert_completion: anonym hakt Gewohnheit von B ab → abgelehnt', Boolean(anonInsC.error), code(anonInsC))
  const anonUpd = await anon.from('habits').update({ name: 'anonym' }).eq('id', hB1).select('id')
  const anonDel = await anon.from('habits').delete().eq('id', hB1).select('id')
  const anonDelC = await anon.from('habit_completions').delete().eq('habit_id', hB1).select('habit_id')
  const bIntact = await b.c.from('habits').select('name, habit_completions(completed_on)').eq('id', hB1).single()
  check('AC-11', 'anon_update_delete: anonym ändert/löscht Gewohnheit und Erledigung von B → nichts passiert',
    rows(anonUpd) === 0 && rows(anonDel) === 0 && rows(anonDelC) === 0 && bIntact.data?.name === 'B erledigt' && bIntact.data?.habit_completions?.length === 1,
    `${rows(anonUpd)}/${rows(anonDel)}/${rows(anonDelC)} Zeilen`)
  const anonFn = await anon.rpc('enforce_habit_limit')
  check('EC-4', 'limit_fn_not_callable: Trigger-Funktion ist nicht direkt aufrufbar', Boolean(anonFn.error), code(anonFn))

  // ---- EC-4: at most 20 habits, also concurrently -----------------------------------------------
  // B: fill to 20, then the 21st is refused.
  while ((await countHabits(b)) < 20) await newHabit(b, `B fuell ${await countHabits(b)}`)
  const b21 = await b.c.from('habits').insert({ name: 'B 21' })
  check('EC-4', 'limit_21st: 21. Gewohnheit direkt eingefügt → HT001', b21.error?.code === 'HT001', code(b21))
  check('EC-4', 'limit_count_b: B hat genau 20 Gewohnheiten', (await countHabits(b)) === 20, `${await countHabits(b)}`)
  // Oracle: A forges user_id = B while B is at 20. The answer must be the RLS refusal (42501), not
  // the limit code HT001 — the SECURITY DEFINER trigger runs before the RLS check and would otherwise
  // tell A that B's account is full (and lock B's profile row for A's transaction).
  const forgedFull = await a.c.from('habits').insert({ name: 'orakel', user_id: b.id })
  check('AC-11', 'limit_no_foreign_oracle: A mit user_id = B (B voll) → 42501, nicht HT001', forgedFull.error?.code === '42501', code(forgedFull))
  // A: three rounds of two concurrent inserts at 19.
  while ((await countHabits(a)) < 19) await newHabit(a, `A fuell ${await countHabits(a)}`)
  let raceOk = true
  const raceDetail = []
  for (let round = 1; round <= 3; round++) {
    const [r1, r2] = await Promise.all([
      a.c.from('habits').insert({ name: `Race ${round}a` }).select('id'),
      a.c.from('habits').insert({ name: `Race ${round}b` }).select('id'),
    ])
    const n = await countHabits(a)
    const okCount = [r1, r2].filter((r) => !r.error).length
    const limitCount = [r1, r2].filter((r) => r.error?.code === 'HT001').length
    raceDetail.push(`R${round}: ${okCount} ok/${limitCount} HT001/${n} gesamt`)
    if (!(okCount === 1 && limitCount === 1 && n === 20)) raceOk = false
    const created = [r1, r2].find((r) => !r.error)?.data?.[0]?.id
    if (created) await a.c.from('habits').delete().eq('id', created) // back to 19
  }
  check('EC-4', 'limit_concurrent_at_19: zwei gleichzeitige Anlagen bei 19 → genau eine, nie 21', raceOk, raceDetail.join('; '))

  // ---- Account deletion cascades to habits and completions (checked with A's still-signed token)
  const delAcc = await a.c.rpc('delete_own_account')
  const leftH = await a.c.from('habits').select('id')
  const leftC = await a.c.from('habit_completions').select('habit_id')
  check('AC-11', 'account_delete_cascade: Konto löschen entfernt Gewohnheiten und Erledigungen',
    !delAcc.error && rows(leftH) === 0 && rows(leftC) === 0, delAcc.error?.code ?? `${rows(leftH)} Gewohnheiten, ${rows(leftC)} Erledigungen übrig`)
  if (!delAcc.error) a = null
  const bStill = await b.c.from('habits').select('id')
  check('AC-11', 'account_delete_isolated: Löschen von A lässt Bs Gewohnheiten unberührt', rows(bStill) === 20, `${rows(bStill)} Zeilen`)
} catch (error) {
  check('SETUP', 'Testkonten und Testdaten anlegen', false, error.message)
} finally {
  if (a) await a.c.rpc('delete_own_account')
  if (b) await b.c.rpc('delete_own_account')
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(6)} ${r.label}${r.detail ? `  (${r.detail})` : ''}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed} von ${results.length} bestanden · heute (Berlin) ${today} · ${new Date().toISOString()}`)
process.exit(failed ? 1 : 0)

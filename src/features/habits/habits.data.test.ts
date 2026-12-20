import { beforeEach, vi } from 'vitest'

vi.mock('server-only', () => ({}))

type Result = { data?: unknown; error?: { code?: string; message?: string } | null }

/** A chainable stand-in for the Supabase query builder: records every call, resolves with the queued result. */
const calls: { table: string; chain: [string, unknown[]][] }[] = []
let results: (Result | Error)[] = []

function builder(table: string) {
  const entry = { table, chain: [] as [string, unknown[]][] }
  calls.push(entry)
  const settle = () => {
    const next = results.shift() ?? { data: null, error: null }
    return next instanceof Error ? Promise.reject(next) : Promise.resolve({ data: null, error: null, ...next })
  }
  const proxy: Record<string, unknown> = {}
  for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'order']) {
    proxy[method] = (...args: unknown[]) => {
      entry.chain.push([method, args])
      return proxy
    }
  }
  proxy.maybeSingle = () => {
    entry.chain.push(['maybeSingle', []])
    return settle()
  }
  proxy.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => settle().then(resolve, reject)
  return proxy
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ from: (table: string) => builder(table) }),
}))

const { createHabit, deleteHabit, listHabitsWithCompletions, setCompletion, updateHabit } = await import('./habits.data')

const ID = '3f1c2b9e-6d4a-4c1e-9b7a-2e5f8d0c1a34'
const called = (method: string, index = 0) => calls[index].chain.find(([m]) => m === method)?.[1]

beforeEach(() => {
  calls.length = 0
  results = []
})

describe('listHabitsWithCompletions (AC-1, EC-3, EC-7)', () => {
  it('maps rows in creation order with their completion days and the Berlin creation day', async () => {
    results = [
      {
        data: [
          { id: 'a', name: 'Lesen', is_outdoor: false, created_at: '2026-12-15T23:30:00Z', habit_completions: [{ completed_on: '2026-12-17' }] },
          { id: 'b', name: 'Laufen', is_outdoor: true, created_at: '2026-12-16T08:00:00Z', habit_completions: null },
        ],
      },
    ]
    const result = await listHabitsWithCompletions()
    expect(result).toEqual({
      ok: true,
      habits: [
        { id: 'a', name: 'Lesen', isOutdoor: false, createdOn: '2026-12-16', completedDays: ['2026-12-17'] },
        { id: 'b', name: 'Laufen', isOutdoor: true, createdOn: '2026-12-16', completedDays: [] },
      ],
    })
    expect(calls[0].table).toBe('habits')
    expect(called('order')).toEqual(['created_at', { ascending: true }])
  })

  it('reports a load failure instead of an empty list (EC-3)', async () => {
    results = [{ data: null, error: { message: 'fetch failed' } }]
    expect(await listHabitsWithCompletions()).toEqual({ ok: false })
    results = [new TypeError('fetch failed')]
    expect(await listHabitsWithCompletions()).toEqual({ ok: false })
  })
})

describe('createHabit (AC-3, AC-5, EC-4)', () => {
  it('inserts name and outdoor flag only — never an owner', async () => {
    expect(await createHabit({ name: 'Lesen', isOutdoor: true })).toBe('ok')
    expect(called('insert')).toEqual([{ name: 'Lesen', is_outdoor: true }])
  })

  it('translates the limit trigger into obergrenze_erreicht', async () => {
    results = [{ error: { code: 'HT001', message: 'habit limit reached' } }]
    expect(await createHabit({ name: 'Lesen', isOutdoor: false })).toBe('obergrenze_erreicht')
  })

  it('translates a failed name check and an unreachable service', async () => {
    results = [{ error: { code: '23514' } }]
    expect(await createHabit({ name: 'Lesen', isOutdoor: false })).toBe('ungueltige_eingabe')
    results = [new TypeError('fetch failed')]
    expect(await createHabit({ name: 'Lesen', isOutdoor: false })).toBe('dienst_nicht_erreichbar')
  })
})

describe('updateHabit and deleteHabit (AC-6, AC-7, EC-5)', () => {
  it('updates only name and outdoor flag of the given habit', async () => {
    results = [{ data: [{ id: ID }] }]
    expect(await updateHabit({ id: ID, name: 'Lesen', isOutdoor: false })).toBe('ok')
    expect(called('update')).toEqual([{ name: 'Lesen', is_outdoor: false }])
    expect(called('eq')).toEqual(['id', ID])
  })

  it('reports a habit that is gone (or foreign) as nicht_gefunden', async () => {
    results = [{ data: [] }]
    expect(await updateHabit({ id: ID, name: 'Lesen', isOutdoor: false })).toBe('nicht_gefunden')
    results = [{ data: [] }]
    expect(await deleteHabit(ID)).toBe('nicht_gefunden')
  })

  it('deletes the given habit', async () => {
    results = [{ data: [{ id: ID }] }]
    expect(await deleteHabit(ID)).toBe('ok')
    expect(called('delete')).toEqual([])
    expect(called('eq')).toEqual(['id', ID])
  })
})

describe('setCompletion (AC-8, EC-1, EC-5, EC-6)', () => {
  it('completes with the habit id only — the day comes from the database', async () => {
    expect(await setCompletion(ID, true)).toBe('ok')
    expect(calls[0].table).toBe('habit_completions')
    expect(called('insert')).toEqual([{ habit_id: ID }])
  })

  it('treats completing twice as success (EC-1)', async () => {
    results = [{ error: { code: '23505' } }]
    expect(await setCompletion(ID, true)).toBe('ok')
  })

  it('reports a deleted habit when completing (EC-5)', async () => {
    results = [{ error: { code: '23503' } }]
    expect(await setCompletion(ID, true)).toBe('nicht_gefunden')
  })

  it("undoes only today's completion in Berlin time", async () => {
    results = [{ data: [{ habit_id: ID }] }]
    // 23:30 UTC on the 20th is already the 21st in Berlin
    expect(await setCompletion(ID, false, new Date('2026-12-20T23:30:00Z'))).toBe('ok')
    const eqs = calls[0].chain.filter(([m]) => m === 'eq').map(([, args]) => args)
    expect(eqs).toEqual([
      ['habit_id', ID],
      ['completed_on', '2026-12-21'],
    ])
  })

  it('treats undoing twice as success while the habit exists, nicht_gefunden once it is gone', async () => {
    results = [{ data: [] }, { data: { id: ID } }]
    expect(await setCompletion(ID, false)).toBe('ok')
    results = [{ data: [] }, { data: null }]
    expect(await setCompletion(ID, false)).toBe('nicht_gefunden')
  })

  it('reports an unreachable service (EC-2)', async () => {
    results = [new TypeError('fetch failed')]
    expect(await setCompletion(ID, true)).toBe('dienst_nicht_erreichbar')
    results = [{ error: { code: '08006', message: 'connection failure' } }]
    expect(await setCompletion(ID, false)).toBe('dienst_nicht_erreichbar')
  })
})

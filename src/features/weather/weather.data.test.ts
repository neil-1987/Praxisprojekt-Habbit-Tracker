import { afterEach, beforeEach, vi } from 'vitest'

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
  for (const method of ['select', 'update', 'eq']) {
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

const wetterHolen = vi.fn()
vi.mock('./weather.integration', () => ({ wetterHolen: (...args: unknown[]) => wetterHolen(...args) }))

const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

const { dashboardWetterLaden, wohnortEntfernen, wohnortLesen, wohnortSetzen, DEADLINE_MS } = await import('./weather.data')

const USER = 'user-a'
const HOME = { home_label: 'Frankfurt am Main, Hessen, Deutschland', home_latitude: 50.11, home_longitude: 8.68 }
const called = (method: string, index = 0) => calls[index].chain.find(([m]) => m === method)?.[1]
const werte = { zeit: '2026-12-20T14:15', temperatur: 7.2, code: 61, hoch: 9.1, tief: 2.4, regenwahrscheinlichkeit: 70 }

beforeEach(() => {
  calls.length = 0
  results = []
  wetterHolen.mockReset()
  warn.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('wohnortLesen (AC-1, AC-13)', () => {
  it('reads the own profile and returns the home location', async () => {
    results = [{ data: HOME }]
    expect(await wohnortLesen()).toEqual({
      status: 'ok',
      wohnort: { label: HOME.home_label, latitude: 50.11, longitude: 8.68 },
    })
    expect(calls[0].table).toBe('profiles')
    expect(called('select')).toEqual(['home_label, home_latitude, home_longitude'])
  })

  it('returns no home location when the fields are empty or no row is visible', async () => {
    results = [{ data: { home_label: null, home_latitude: null, home_longitude: null } }, { data: null }]
    expect(await wohnortLesen()).toEqual({ status: 'ok', wohnort: null })
    expect(await wohnortLesen()).toEqual({ status: 'ok', wohnort: null })
  })

  it('reports an unreachable database instead of throwing (EC-4)', async () => {
    results = [{ error: { message: 'boom' } }, new Error('fetch failed')]
    expect(await wohnortLesen()).toEqual({ status: 'dienst_nicht_erreichbar' })
    expect(await wohnortLesen()).toEqual({ status: 'dienst_nicht_erreichbar' })
  })
})

describe('wohnortSetzen / wohnortEntfernen (AC-3, AC-4, AC-5, EC-4, EC-5)', () => {
  it('sets all three fields in one change of the own row', async () => {
    results = [{ data: [{ id: USER }] }]
    expect(await wohnortSetzen(USER, { label: HOME.home_label, latitude: 50.11, longitude: 8.68 })).toBe('ok')
    expect(calls).toHaveLength(1)
    expect(called('update')).toEqual([HOME])
    expect(called('eq')).toEqual(['id', USER])
  })

  it('clears all three fields in one change', async () => {
    results = [{ data: [{ id: USER }] }]
    expect(await wohnortEntfernen(USER)).toBe('ok')
    expect(called('update')).toEqual([{ home_label: null, home_latitude: null, home_longitude: null }])
    expect(called('eq')).toEqual(['id', USER])
  })

  it('treats 0 changed rows, a database error and a thrown error as a failed save', async () => {
    results = [{ data: [] }, { error: { code: '23514' } }, new Error('fetch failed')]
    expect(await wohnortEntfernen(USER)).toBe('dienst_nicht_erreichbar')
    expect(await wohnortEntfernen(USER)).toBe('dienst_nicht_erreichbar')
    expect(await wohnortSetzen(USER, { label: 'Ulm', latitude: 48.4, longitude: 10 })).toBe('dienst_nicht_erreichbar')
  })
})

describe('dashboardWetterLaden (AC-6, AC-7, AC-8, EC-10)', () => {
  it('without a home location: no request to Open-Meteo', async () => {
    results = [{ data: { home_label: null, home_latitude: null, home_longitude: null } }]
    expect(await dashboardWetterLaden()).toEqual({ status: 'kein_wohnort' })
    expect(wetterHolen).not.toHaveBeenCalled()
  })

  it('with a home location: weather for the stored coordinates, with hint', async () => {
    results = [{ data: HOME }]
    wetterHolen.mockResolvedValue({ ok: true, werte })
    expect(await dashboardWetterLaden()).toMatchObject({ status: 'ok', ort: 'Frankfurt am Main', stand: '14:15', hinweis: 'regen' })
    expect(wetterHolen).toHaveBeenCalledWith(50.11, 8.68, expect.any(AbortSignal))
  })

  it('is not available when Open-Meteo fails or the database is unreachable', async () => {
    results = [{ data: HOME }, { error: { message: 'down' } }]
    wetterHolen.mockResolvedValue({ ok: false })
    expect(await dashboardWetterLaden()).toEqual({ status: 'nicht_verfuegbar' })
    expect(await dashboardWetterLaden()).toEqual({ status: 'nicht_verfuegbar' })
  })

  it('resolves as not available after 5 seconds and aborts the request', async () => {
    vi.useFakeTimers()
    results = [{ data: HOME }]
    let signal: AbortSignal | undefined
    wetterHolen.mockImplementation((_lat: number, _lon: number, s: AbortSignal) => {
      signal = s
      return new Promise(() => {})
    })
    const pending = dashboardWetterLaden()
    let settled = false
    void pending.then(() => (settled = true))
    await vi.advanceTimersByTimeAsync(DEADLINE_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await pending).toEqual({ status: 'nicht_verfuegbar' })
    expect(signal?.aborted).toBe(true)
  })

  it('never rejects, even on an unexpected error', async () => {
    results = [{ data: HOME }]
    wetterHolen.mockRejectedValue(new Error('bug'))
    await expect(dashboardWetterLaden()).resolves.toEqual({ status: 'nicht_verfuegbar' })
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Frankfurt')
  })
})

import { afterEach, beforeEach, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { orteSuchen, wetterHolen, TIMEOUT_MS } = await import('./weather.integration')

const fetchMock = vi.fn()
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

const json = (body: unknown, status = 200) =>
  ({ status, json: async () => body }) as unknown as Response

/** A fetch that never answers on its own, but rejects like the real one when its signal aborts. */
function hangingFetch(_url: URL, init: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  })
}

const requestedUrl = () => fetchMock.mock.calls[0][0] as URL
const requestInit = () => fetchMock.mock.calls[0][1] as RequestInit

beforeEach(() => {
  fetchMock.mockReset()
  warn.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('orteSuchen (AC-2, AC-12, EC-1, EC-3)', () => {
  it('asks the place search with exactly the allowed parameters', async () => {
    fetchMock.mockResolvedValue(json({}))
    await orteSuchen('Frankfurt')
    const url = requestedUrl()
    expect(url.origin + url.pathname).toBe('https://geocoding-api.open-meteo.com/v1/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({ name: 'Frankfurt', count: '5', language: 'de', format: 'json' })
    expect(requestInit()).toMatchObject({ cache: 'no-store', credentials: 'omit' })
    expect(requestInit().headers).toEqual({ Accept: 'application/json' })
  })

  it('returns up to 5 checked hits with German labels and drops entries that do not fit', async () => {
    fetchMock.mockResolvedValue(
      json({
        results: [
          { name: 'Frankfurt am Main', admin1: 'Hessen', country: 'Deutschland', latitude: 50.11, longitude: 8.68 },
          { name: 'Kaputt', latitude: 'x', longitude: 1 },
          { name: 'Frankfurt (Oder)', admin1: 'Brandenburg', country: 'Deutschland', latitude: 52.34, longitude: 14.55 },
          ...Array.from({ length: 6 }, (_, i) => ({ name: `Ort ${i}`, latitude: 1, longitude: 1 })),
        ],
      })
    )
    const result = await orteSuchen('Frankfurt')
    expect(result.code).toBe('ok')
    if (result.code !== 'ok') return
    expect(result.treffer).toHaveLength(5)
    expect(result.treffer[0]).toEqual({
      name: 'Frankfurt am Main',
      zusatz: 'Hessen, Deutschland',
      label: 'Frankfurt am Main, Hessen, Deutschland',
      latitude: 50.11,
      longitude: 8.68,
    })
    expect(result.treffer[1].label).toBe('Frankfurt (Oder), Brandenburg, Deutschland')
  })

  it('reports no hits when the answer has no results (EC-1)', async () => {
    fetchMock.mockResolvedValue(json({ generationtime_ms: 0.3 }))
    expect(await orteSuchen('Xyzabc')).toEqual({ code: 'keine_treffer' })
  })

  it.each([
    ['network error', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    ['HTTP 400', () => fetchMock.mockResolvedValue(json({ error: true }, 400))],
    ['broken JSON', () => fetchMock.mockResolvedValue({ status: 200, json: async () => JSON.parse('{') } as unknown as Response)],
    ['unexpected shape', () => fetchMock.mockResolvedValue(json('nope'))],
  ])('turns a %s into "dienst_nicht_erreichbar" without throwing (EC-3)', async (_case, arrange) => {
    arrange()
    expect(await orteSuchen('Ulm')).toEqual({ code: 'dienst_nicht_erreichbar' })
  })

  it('gives up after 5 seconds (EC-3)', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(hangingFetch)
    const pending = orteSuchen('Ulm')
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1)
    let settled = false
    void pending.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await pending).toEqual({ code: 'dienst_nicht_erreichbar' })
  })

  it('never logs the search term', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))
    await orteSuchen('Geheimstadt')
    expect(warn).toHaveBeenCalled()
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Geheimstadt')
  })
})

describe('wetterHolen (AC-6, AC-8, AC-12, EC-7, EC-8)', () => {
  const forecast = {
    current: { time: '2026-12-20T14:15', temperature_2m: 7.2, weather_code: 61 },
    daily: { temperature_2m_max: [9.1], temperature_2m_min: [2.4], precipitation_probability_max: [70] },
  }

  it('asks the forecast with exactly the allowed parameters — coordinates, no user data', async () => {
    fetchMock.mockResolvedValue(json(forecast))
    await wetterHolen(50.11, 8.68)
    const url = requestedUrl()
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: '50.11',
      longitude: '8.68',
      current: 'temperature_2m,weather_code',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: '1',
    })
    expect(requestInit()).toMatchObject({ cache: 'no-store', credentials: 'omit' })
  })

  it("returns current values and today's daily values in local time", async () => {
    fetchMock.mockResolvedValue(json(forecast))
    expect(await wetterHolen(50.11, 8.68)).toEqual({
      ok: true,
      werte: { zeit: '2026-12-20T14:15', temperatur: 7.2, code: 61, hoch: 9.1, tief: 2.4, regenwahrscheinlichkeit: 70 },
    })
  })

  it('keeps missing daily values as null (EC-8)', async () => {
    fetchMock.mockResolvedValue(json({ current: forecast.current }))
    expect(await wetterHolen(1, 1)).toEqual({
      ok: true,
      werte: { zeit: '2026-12-20T14:15', temperatur: 7.2, code: 61, hoch: null, tief: null, regenwahrscheinlichkeit: null },
    })
  })

  it.each([
    ['network error', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    ['HTTP 500', () => fetchMock.mockResolvedValue(json({}, 500))],
    ['answer without current block', () => fetchMock.mockResolvedValue(json({ daily: {} }))],
  ])('turns a %s into a failure without throwing', async (_case, arrange) => {
    arrange()
    expect(await wetterHolen(1, 1)).toEqual({ ok: false })
  })

  it('stops when the caller aborts', async () => {
    fetchMock.mockImplementation(hangingFetch)
    const controller = new AbortController()
    const pending = wetterHolen(1, 1, controller.signal)
    controller.abort()
    expect(await pending).toEqual({ ok: false })
  })

  it('gives up after 5 seconds on its own (AC-8)', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(hangingFetch)
    const pending = wetterHolen(1, 1)
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS)
    expect(await pending).toEqual({ ok: false })
  })
})

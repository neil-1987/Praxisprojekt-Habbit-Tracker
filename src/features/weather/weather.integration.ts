import 'server-only'
import { forecastResponseSchema, geocodingResponseSchema, geocodingResultSchema } from './weather.schema'
import { trefferAus, type Treffer, type WetterWerte } from './weather.rules'

/**
 * Open-Meteo, called only from the app server (AC-12): the user's browser never talks to it,
 * so Open-Meteo learns neither the user's IP address nor who they are. Only the search term or
 * the coordinates leave the app — fixed hosts, a fixed list of parameters, no cookies, no cache.
 * Every failure (network, timeout, HTTP status, broken JSON, unexpected shape) becomes
 * "dienst_nicht_erreichbar"; nothing is thrown to the caller.
 */

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'

/** Give up on Open-Meteo after 5 seconds (AC-8, EC-3). */
export const TIMEOUT_MS = 5000
export const MAX_HITS = 5

export type SearchResult = { code: 'ok'; treffer: Treffer[] } | { code: 'keine_treffer' } | { code: 'dienst_nicht_erreichbar' }

export type ForecastResult = { ok: true; werte: WetterWerte } | { ok: false }

type Failure = 'abbruch' | 'netz' | 'http' | 'json' | 'schema'

/** One log line with the kind of failure only — never the search term, coordinates or place (design.md). */
function logFailure(call: 'ortssuche' | 'vorhersage', kind: Failure, status?: number) {
  console.warn(`[weather] ${call} fehlgeschlagen: ${kind}${status ? ` ${status}` : ''}`)
}

/** GET a JSON document; aborts after TIMEOUT_MS or when the caller's signal fires. */
async function getJson(url: URL, call: 'ortssuche' | 'vorhersage', signal?: AbortSignal): Promise<unknown | Failure> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const onAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  signal?.addEventListener('abort', onAbort)

  try {
    let response: Response
    try {
      response = await fetch(url, {
        cache: 'no-store',
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
    } catch {
      const kind: Failure = controller.signal.aborted ? 'abbruch' : 'netz'
      logFailure(call, kind)
      return kind
    }
    if (response.status !== 200) {
      logFailure(call, 'http', response.status)
      return 'http'
    }
    try {
      return await response.json()
    } catch {
      const kind: Failure = controller.signal.aborted ? 'abbruch' : 'json'
      logFailure(call, kind)
      return kind
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

const FAILURES = new Set<unknown>(['abbruch', 'netz', 'http', 'json', 'schema'])

/** Place search: up to 5 checked hits in German (AC-2, EC-1, EC-3). The term is already validated. */
export async function orteSuchen(suchbegriff: string): Promise<SearchResult> {
  const url = new URL(GEOCODING_URL)
  url.searchParams.set('name', suchbegriff)
  url.searchParams.set('count', String(MAX_HITS))
  url.searchParams.set('language', 'de')
  url.searchParams.set('format', 'json')

  const body = await getJson(url, 'ortssuche')
  if (FAILURES.has(body)) return { code: 'dienst_nicht_erreichbar' }

  const parsed = geocodingResponseSchema.safeParse(body)
  if (!parsed.success) {
    logFailure('ortssuche', 'schema')
    return { code: 'dienst_nicht_erreichbar' }
  }

  const treffer = (parsed.data.results ?? [])
    .map((entry) => geocodingResultSchema.safeParse(entry))
    .filter((result) => result.success)
    .map((result) => trefferAus(result.data))
    .slice(0, MAX_HITS)

  return treffer.length > 0 ? { code: 'ok', treffer } : { code: 'keine_treffer' }
}

/** Current weather and today's values in the place's local time (AC-6, EC-7, EC-8). */
export async function wetterHolen(latitude: number, longitude: number, signal?: AbortSignal): Promise<ForecastResult> {
  const url = new URL(FORECAST_URL)
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('current', 'temperature_2m,weather_code')
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,precipitation_probability_max')
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('forecast_days', '1')

  const body = await getJson(url, 'vorhersage', signal)
  if (FAILURES.has(body)) return { ok: false }

  const parsed = forecastResponseSchema.safeParse(body)
  if (!parsed.success) {
    logFailure('vorhersage', 'schema')
    return { ok: false }
  }

  const { current, daily } = parsed.data
  const today = (series: (number | null | undefined)[] | undefined) => series?.[0] ?? null
  return {
    ok: true,
    werte: {
      zeit: current.time,
      temperatur: current.temperature_2m ?? null,
      code: current.weather_code ?? null,
      hoch: today(daily?.temperature_2m_max),
      tief: today(daily?.temperature_2m_min),
      regenwahrscheinlichkeit: today(daily?.precipitation_probability_max),
    },
  }
}

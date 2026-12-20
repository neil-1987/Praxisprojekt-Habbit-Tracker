import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { wetterHolen } from './weather.integration'
import { wetterErgebnis, type WetterErgebnis, type Wohnort } from './weather.rules'

/**
 * Server-only data access for PROJ-2. Every call runs with the signed-in user's session, so the
 * owner-only Row Level Security of profiles decides what is visible and changeable (AC-13).
 * Database errors become result codes here; nothing raw leaves this module.
 */

type ProfileRow = { home_label: string | null; home_latitude: number | null; home_longitude: number | null }

export type ReadResult = { status: 'ok'; wohnort: Wohnort | null } | { status: 'dienst_nicht_erreichbar' }
export type WriteResult = 'ok' | 'dienst_nicht_erreichbar'

/** The own home location, or none. RLS returns at most the caller's own profile. */
export async function wohnortLesen(): Promise<ReadResult> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('profiles').select('home_label, home_latitude, home_longitude').maybeSingle()
    if (error) return { status: 'dienst_nicht_erreichbar' }
    const row = data as ProfileRow | null
    if (!row || row.home_label === null || row.home_latitude === null || row.home_longitude === null) {
      return { status: 'ok', wohnort: null }
    }
    return { status: 'ok', wohnort: { label: row.home_label, latitude: row.home_latitude, longitude: row.home_longitude } }
  } catch {
    return { status: 'dienst_nicht_erreichbar' }
  }
}

/** All three fields in ONE change of the caller's own profile row — never half a location (EC-5). */
async function writeHome(userId: string, values: ProfileRow): Promise<WriteResult> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('profiles').update(values).eq('id', userId).select('id')
    if (error) return 'dienst_nicht_erreichbar'
    return data && data.length > 0 ? 'ok' : 'dienst_nicht_erreichbar'
  } catch {
    return 'dienst_nicht_erreichbar'
  }
}

/** Store the chosen place as home location (AC-3, AC-4). The user id comes from the session. */
export function wohnortSetzen(userId: string, wohnort: Wohnort): Promise<WriteResult> {
  return writeHome(userId, { home_label: wohnort.label, home_latitude: wohnort.latitude, home_longitude: wohnort.longitude })
}

/** Remove the home location; removing an already empty one is fine too (AC-5). */
export function wohnortEntfernen(userId: string): Promise<WriteResult> {
  return writeHome(userId, { home_label: null, home_latitude: null, home_longitude: null })
}

/** One deadline for the whole weather load, counted from the call (AC-8). */
export const DEADLINE_MS = 5000

const NICHT_VERFUEGBAR: WetterErgebnis = { status: 'nicht_verfuegbar' }

async function load(signal: AbortSignal): Promise<WetterErgebnis> {
  const read = await wohnortLesen()
  if (read.status !== 'ok') return NICHT_VERFUEGBAR
  if (!read.wohnort) return { status: 'kein_wohnort' }
  if (signal.aborted) return NICHT_VERFUEGBAR
  const forecast = await wetterHolen(read.wohnort.latitude, read.wohnort.longitude, signal)
  return forecast.ok ? wetterErgebnis(read.wohnort, forecast.werte) : NICHT_VERFUEGBAR
}

/**
 * The dashboard's weather: no home location → no request to Open-Meteo; otherwise fetch fresh.
 * Resolves within DEADLINE_MS and NEVER rejects — the dashboard streams it in and must not
 * break because of the weather (AC-7, AC-8, EC-10).
 */
export async function dashboardWetterLaden(): Promise<WetterErgebnis> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<WetterErgebnis>((resolve) => {
    timer = setTimeout(() => {
      controller.abort()
      resolve(NICHT_VERFUEGBAR)
    }, DEADLINE_MS)
  })
  try {
    return await Promise.race([load(controller.signal), deadline])
  } catch {
    console.warn('[weather] dashboard: unerwarteter Fehler beim Laden des Wetters')
    return NICHT_VERFUEGBAR
  } finally {
    clearTimeout(timer)
  }
}

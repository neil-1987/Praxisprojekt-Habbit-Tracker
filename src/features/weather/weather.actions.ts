'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionState } from '@/features/auth/auth.data'
import { homeLocationSchema, searchTermSchema } from './weather.schema'
import { SAVE_FAILED, WEATHER_MESSAGES, type Treffer } from './weather.rules'
import { orteSuchen } from './weather.integration'
import { wohnortEntfernen as clearHome, wohnortSetzen as storeHome } from './weather.data'

export type SearchActionResult =
  | { code: 'ok'; treffer: Treffer[] }
  | { code: 'ungueltige_eingabe'; message: string }
  | { code: 'keine_treffer' | 'dienst_nicht_erreichbar'; message: string }

export type SaveActionResult = { code: 'ok' } | { code: 'ungueltige_eingabe' | 'dienst_nicht_erreichbar'; message: string }

/**
 * No valid session → nothing happens, back to sign-in (as in PROJ-1/PROJ-3). Auth server
 * unreachable → nothing happens either and the outage is reported. Nothing is sent to
 * Open-Meteo in both cases — the place search is no open relay.
 */
async function currentUserId(): Promise<string | null> {
  const session = await getSessionState()
  if (session.status === 'abgemeldet') redirect('/anmelden?grund=abgelaufen')
  return session.status === 'angemeldet' ? session.user.id : null
}

/** Search places for the home location (AC-2, EC-1, EC-2, EC-3). Stores nothing. */
export async function ortSuchen(suchbegriff: unknown): Promise<SearchActionResult> {
  const userId = await currentUserId()
  if (!userId) return { code: 'dienst_nicht_erreichbar', message: WEATHER_MESSAGES.dienst_nicht_erreichbar }

  const parsed = searchTermSchema.safeParse(suchbegriff)
  if (!parsed.success) return { code: 'ungueltige_eingabe', message: parsed.error.issues[0].message }

  const result = await orteSuchen(parsed.data)
  return result.code === 'ok' ? result : { code: result.code, message: WEATHER_MESSAGES[result.code] }
}

function saved(result: 'ok' | 'dienst_nicht_erreichbar'): SaveActionResult {
  if (result !== 'ok') return { code: 'dienst_nicht_erreichbar', message: SAVE_FAILED }
  revalidatePath('/einstellungen')
  revalidatePath('/')
  return { code: 'ok' }
}

/** Store a chosen hit as home location (AC-3, AC-4, EC-4, EC-5). Validated again on the server. */
export async function wohnortSpeichern(wohnort: unknown): Promise<SaveActionResult> {
  const userId = await currentUserId()
  if (!userId) return { code: 'dienst_nicht_erreichbar', message: SAVE_FAILED }

  const parsed = homeLocationSchema.safeParse(wohnort)
  if (!parsed.success) return { code: 'ungueltige_eingabe', message: SAVE_FAILED }

  return saved(await storeHome(userId, parsed.data))
}

/** Remove the home location, without asking (AC-5, EC-4). */
export async function wohnortEntfernen(): Promise<SaveActionResult> {
  const userId = await currentUserId()
  if (!userId) return { code: 'dienst_nicht_erreichbar', message: SAVE_FAILED }
  return saved(await clearHome(userId))
}

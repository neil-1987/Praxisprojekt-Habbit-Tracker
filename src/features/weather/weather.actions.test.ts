import { beforeEach, vi } from 'vitest'

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`)
  }
}

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Redirect(url)
  },
}))

const revalidatePath = vi.fn()
vi.mock('next/cache', () => ({ revalidatePath }))

const getSessionState = vi.fn()
vi.mock('@/features/auth/auth.data', () => ({ getSessionState }))

const orteSuchen = vi.fn()
vi.mock('./weather.integration', () => ({ orteSuchen }))

const data = { wohnortSetzen: vi.fn(), wohnortEntfernen: vi.fn() }
vi.mock('./weather.data', () => data)

const { ortSuchen, wohnortEntfernen, wohnortSpeichern } = await import('./weather.actions')

const HOME = { label: 'Frankfurt am Main, Hessen, Deutschland', latitude: 50.11, longitude: 8.68 }
const HIT = { ...HOME, name: 'Frankfurt am Main', zusatz: 'Hessen, Deutschland' }
const SAVE_FAILED = 'Konnte nicht gespeichert werden, bitte erneut versuchen.'

async function redirectOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (error instanceof Redirect) return error.url
    throw error
  }
  return null
}

beforeEach(() => {
  revalidatePath.mockReset()
  getSessionState.mockReset().mockResolvedValue({ status: 'angemeldet', user: { id: 'user-a' } })
  orteSuchen.mockReset().mockResolvedValue({ code: 'ok', treffer: [HIT] })
  Object.values(data).forEach((fn) => fn.mockReset().mockResolvedValue('ok'))
})

describe('without a session', () => {
  it('changes nothing, asks Open-Meteo nothing and goes back to sign-in, for every action', async () => {
    getSessionState.mockResolvedValue({ status: 'abgemeldet' })
    expect(await redirectOf(ortSuchen('Ulm'))).toBe('/anmelden?grund=abgelaufen')
    expect(await redirectOf(wohnortSpeichern(HOME))).toBe('/anmelden?grund=abgelaufen')
    expect(await redirectOf(wohnortEntfernen())).toBe('/anmelden?grund=abgelaufen')
    expect(orteSuchen).not.toHaveBeenCalled()
    expect(data.wohnortSetzen).not.toHaveBeenCalled()
    expect(data.wohnortEntfernen).not.toHaveBeenCalled()
  })

  it('with the auth server unreachable: reports it, changes nothing, does not redirect', async () => {
    getSessionState.mockResolvedValue({ status: 'nicht_erreichbar' })
    expect(await ortSuchen('Ulm')).toEqual({ code: 'dienst_nicht_erreichbar', message: 'Ortssuche gerade nicht verfügbar, bitte erneut versuchen.' })
    expect(await wohnortSpeichern(HOME)).toEqual({ code: 'dienst_nicht_erreichbar', message: SAVE_FAILED })
    expect(await wohnortEntfernen()).toEqual({ code: 'dienst_nicht_erreichbar', message: SAVE_FAILED })
    expect(orteSuchen).not.toHaveBeenCalled()
    expect(data.wohnortSetzen).not.toHaveBeenCalled()
    expect(data.wohnortEntfernen).not.toHaveBeenCalled()
  })
})

describe('ortSuchen (AC-2, EC-1, EC-2, EC-3)', () => {
  it('searches with the trimmed term and returns the hits', async () => {
    expect(await ortSuchen('  Frankfurt ')).toEqual({ code: 'ok', treffer: [HIT] })
    expect(orteSuchen).toHaveBeenCalledWith('Frankfurt')
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('rejects a too short or too long term without asking Open-Meteo (EC-2)', async () => {
    expect(await ortSuchen(' a ')).toEqual({ code: 'ungueltige_eingabe', message: 'Bitte gib mindestens 2 Zeichen ein' })
    expect(await ortSuchen('x'.repeat(101))).toEqual({ code: 'ungueltige_eingabe', message: 'Höchstens 100 Zeichen' })
    expect(await ortSuchen(42)).toMatchObject({ code: 'ungueltige_eingabe' })
    expect(orteSuchen).not.toHaveBeenCalled()
  })

  it('translates no hits and an unreachable search into the messages of the spec', async () => {
    orteSuchen.mockResolvedValueOnce({ code: 'keine_treffer' }).mockResolvedValueOnce({ code: 'dienst_nicht_erreichbar' })
    expect(await ortSuchen('Xyzabc')).toEqual({ code: 'keine_treffer', message: 'Kein Ort gefunden. Prüfe die Schreibweise.' })
    expect(await ortSuchen('Ulm')).toEqual({ code: 'dienst_nicht_erreichbar', message: 'Ortssuche gerade nicht verfügbar, bitte erneut versuchen.' })
  })
})

describe('wohnortSpeichern (AC-3, AC-4, EC-4, EC-5)', () => {
  it('stores the place for the session user and rebuilds settings and dashboard', async () => {
    expect(await wohnortSpeichern({ ...HIT, label: ` ${HOME.label} ` })).toEqual({ code: 'ok' })
    expect(data.wohnortSetzen).toHaveBeenCalledWith('user-a', HOME)
    expect(revalidatePath).toHaveBeenCalledWith('/einstellungen')
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('rejects manipulated values on the server', async () => {
    expect(await wohnortSpeichern({ ...HOME, latitude: 95 })).toEqual({ code: 'ungueltige_eingabe', message: SAVE_FAILED })
    expect(await wohnortSpeichern({ label: 'Ulm' })).toEqual({ code: 'ungueltige_eingabe', message: SAVE_FAILED })
    expect(data.wohnortSetzen).not.toHaveBeenCalled()
  })

  it('reports a failed save and rebuilds nothing (EC-4)', async () => {
    data.wohnortSetzen.mockResolvedValue('dienst_nicht_erreichbar')
    expect(await wohnortSpeichern(HOME)).toEqual({ code: 'dienst_nicht_erreichbar', message: SAVE_FAILED })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('wohnortEntfernen (AC-5, EC-4)', () => {
  it('removes the home location of the session user and rebuilds settings and dashboard', async () => {
    expect(await wohnortEntfernen()).toEqual({ code: 'ok' })
    expect(data.wohnortEntfernen).toHaveBeenCalledWith('user-a')
    expect(revalidatePath).toHaveBeenCalledWith('/einstellungen')
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('reports a failed removal (EC-4)', async () => {
    data.wohnortEntfernen.mockResolvedValue('dienst_nicht_erreichbar')
    expect(await wohnortEntfernen()).toEqual({ code: 'dienst_nicht_erreichbar', message: SAVE_FAILED })
  })
})

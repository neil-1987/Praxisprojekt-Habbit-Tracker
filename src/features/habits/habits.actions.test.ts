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

const data = {
  createHabit: vi.fn(),
  updateHabit: vi.fn(),
  deleteHabit: vi.fn(),
  setCompletion: vi.fn(),
}
vi.mock('./habits.data', () => data)

const { erledigungSetzen, gewohnheitAnlegen, gewohnheitBearbeiten, gewohnheitLoeschen } = await import('./habits.actions')

const ID = '3f1c2b9e-6d4a-4c1e-9b7a-2e5f8d0c1a34'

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
  Object.values(data).forEach((fn) => fn.mockReset().mockResolvedValue('ok'))
})

describe('without a session', () => {
  it('changes nothing and goes back to sign-in, for every action', async () => {
    getSessionState.mockResolvedValue({ status: 'abgemeldet' })
    for (const call of [
      () => gewohnheitAnlegen({ name: 'Lesen', isOutdoor: false }),
      () => gewohnheitBearbeiten({ id: ID, name: 'Lesen', isOutdoor: false }),
      () => gewohnheitLoeschen(ID),
      () => erledigungSetzen({ habitId: ID, erledigt: true }),
    ]) {
      expect(await redirectOf(call())).toBe('/anmelden?grund=abgelaufen')
    }
    Object.values(data).forEach((fn) => expect(fn).not.toHaveBeenCalled())
  })
})

describe('Auth server unreachable (EC-2, PROJ-3 BUG-2)', () => {
  it('changes nothing and reports the outage instead of sending the user to sign-in', async () => {
    getSessionState.mockResolvedValue({ status: 'nicht_erreichbar' })
    for (const call of [
      () => gewohnheitAnlegen({ name: 'Lesen', isOutdoor: false }),
      () => gewohnheitBearbeiten({ id: ID, name: 'Lesen', isOutdoor: false }),
      () => gewohnheitLoeschen(ID),
      () => erledigungSetzen({ habitId: ID, erledigt: true }),
    ]) {
      expect(await redirectOf(call())).toBeNull()
      expect(await call()).toEqual({
        code: 'dienst_nicht_erreichbar',
        message: 'Konnte nicht gespeichert werden, bitte erneut versuchen',
      })
    }
    Object.values(data).forEach((fn) => expect(fn).not.toHaveBeenCalled())
  })
})

describe('gewohnheitAnlegen (AC-3, AC-4, AC-5, EC-4, EC-8)', () => {
  it('creates with the trimmed name and rebuilds the dashboard', async () => {
    expect(await gewohnheitAnlegen({ name: '  Lesen ', isOutdoor: true })).toEqual({ code: 'ok' })
    expect(data.createHabit).toHaveBeenCalledWith({ name: 'Lesen', isOutdoor: true })
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('rejects an invalid name on the server with a field message, without saving', async () => {
    const state = await gewohnheitAnlegen({ name: '   ', isOutdoor: false })
    expect(state.code).toBe('ungueltige_eingabe')
    expect(state.fieldErrors?.name).toBe('Bitte gib einen Namen ein')
    expect(data.createHabit).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('ignores an owner sent along by the client', async () => {
    await gewohnheitAnlegen({ name: 'Lesen', isOutdoor: false, user_id: 'user-b' })
    expect(data.createHabit).toHaveBeenCalledWith({ name: 'Lesen', isOutdoor: false })
  })

  it('reports the limit of 20 and refreshes the list', async () => {
    data.createHabit.mockResolvedValue('obergrenze_erreicht')
    expect(await gewohnheitAnlegen({ name: 'Lesen', isOutdoor: false })).toEqual({
      code: 'obergrenze_erreicht',
      message: 'Maximal 20 Gewohnheiten',
    })
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })
})

describe('gewohnheitBearbeiten and gewohnheitLoeschen (AC-6, AC-7, EC-5)', () => {
  it('passes id, name and flag through', async () => {
    expect((await gewohnheitBearbeiten({ id: ID, name: 'Lesen', isOutdoor: true })).code).toBe('ok')
    expect(data.updateHabit).toHaveBeenCalledWith({ id: ID, name: 'Lesen', isOutdoor: true })
  })

  it('reports a habit that is gone', async () => {
    data.deleteHabit.mockResolvedValue('nicht_gefunden')
    expect(await gewohnheitLoeschen(ID)).toEqual({ code: 'nicht_gefunden', message: 'Diese Gewohnheit gibt es nicht mehr' })
  })

  it('rejects ids that are not UUIDs', async () => {
    expect((await gewohnheitLoeschen('1 or 1=1')).code).toBe('ungueltige_eingabe')
    expect((await gewohnheitBearbeiten({ id: 'x', name: 'Lesen', isOutdoor: false })).code).toBe('ungueltige_eingabe')
    expect(data.deleteHabit).not.toHaveBeenCalled()
    expect(data.updateHabit).not.toHaveBeenCalled()
  })
})

describe('erledigungSetzen (AC-8, EC-1, EC-2, EC-6)', () => {
  it('passes the target state, never a day from the client', async () => {
    expect((await erledigungSetzen({ habitId: ID, erledigt: true, day: '2026-01-01' })).code).toBe('ok')
    expect(data.setCompletion).toHaveBeenCalledWith(ID, true)
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('reports an unreachable service so the box can jump back (EC-2)', async () => {
    data.setCompletion.mockResolvedValue('dienst_nicht_erreichbar')
    expect(await erledigungSetzen({ habitId: ID, erledigt: false })).toEqual({
      code: 'dienst_nicht_erreichbar',
      message: 'Konnte nicht gespeichert werden, bitte erneut versuchen',
    })
  })

  it('rejects a missing target state', async () => {
    expect((await erledigungSetzen({ habitId: ID })).code).toBe('ungueltige_eingabe')
    expect(data.setCompletion).not.toHaveBeenCalled()
  })
})

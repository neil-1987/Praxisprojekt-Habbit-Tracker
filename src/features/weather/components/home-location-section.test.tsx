// QA (PROJ-2): the "Wohnort" section's own browser logic — search, hits, messages, change/cancel,
// remove, and failed calls (AC-1–AC-5, EC-1–EC-4). The Server Actions are replaced by fakes.
import { beforeEach, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const ortSuchen = vi.fn()
const wohnortSpeichern = vi.fn()
const wohnortEntfernen = vi.fn()
vi.mock('../weather.actions', () => ({
  ortSuchen: (...args: unknown[]) => ortSuchen(...args),
  wohnortSpeichern: (...args: unknown[]) => wohnortSpeichern(...args),
  wohnortEntfernen: (...args: unknown[]) => wohnortEntfernen(...args),
}))

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}))

const { HomeLocationSection } = await import('./home-location-section')

const HOME = { label: 'Frankfurt am Main, Hessen, Deutschland', latitude: 50.11, longitude: 8.68 }
const HITS = [
  { ...HOME, name: 'Frankfurt am Main', zusatz: 'Hessen, Deutschland' },
  { label: 'Frankfurt (Oder), Brandenburg, Deutschland', latitude: 52.34, longitude: 14.55, name: 'Frankfurt (Oder)', zusatz: 'Brandenburg, Deutschland' },
]
const SAVE_FAILED = 'Konnte nicht gespeichert werden, bitte erneut versuchen.'

async function search(term: string) {
  fireEvent.change(screen.getByLabelText('Ort suchen'), { target: { value: term } })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Suchen/ }))
  })
}

beforeEach(() => {
  ortSuchen.mockReset().mockResolvedValue({ code: 'ok', treffer: HITS })
  wohnortSpeichern.mockReset().mockResolvedValue({ code: 'ok' })
  wohnortEntfernen.mockReset().mockResolvedValue({ code: 'ok' })
  toastSuccess.mockReset()
  toastError.mockReset()
})

describe('without a home location (AC-1, AC-2, AC-3)', () => {
  it('shows the search field and no change/remove buttons', () => {
    render(<HomeLocationSection wohnort={null} />)
    expect(screen.getByLabelText('Ort suchen')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ändern' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abbrechen' })).toBeNull()
  })

  it('lists the hits with name and region/country, and saves the clicked one', async () => {
    render(<HomeLocationSection wohnort={null} />)
    await search('  Frankfurt ')

    expect(ortSuchen).toHaveBeenCalledWith('Frankfurt')
    const list = await screen.findByRole('list', { name: 'Gefundene Orte' })
    expect(list.querySelectorAll('li')).toHaveLength(2)
    expect(screen.getByText('Brandenburg, Deutschland')).toBeTruthy()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Frankfurt \(Oder\)/ }))
    })
    expect(wohnortSpeichern).toHaveBeenCalledWith({ label: HITS[1].label, latitude: 52.34, longitude: 14.55 })
    expect(toastSuccess).toHaveBeenCalledWith('Wohnort gespeichert')
  })

  it('shows the field message and does not search for a too short term (EC-2)', async () => {
    render(<HomeLocationSection wohnort={null} />)
    await search(' a ')
    expect(await screen.findByText('Bitte gib mindestens 2 Zeichen ein')).toBeTruthy()
    expect(ortSuchen).not.toHaveBeenCalled()
  })

  it('shows "no place found" (EC-1) and the unavailable message (EC-3)', async () => {
    ortSuchen
      .mockResolvedValueOnce({ code: 'keine_treffer', message: 'Kein Ort gefunden. Prüfe die Schreibweise.' })
      .mockResolvedValueOnce({ code: 'dienst_nicht_erreichbar', message: 'Ortssuche gerade nicht verfügbar, bitte erneut versuchen.' })
    render(<HomeLocationSection wohnort={null} />)

    await search('Xyzabc')
    expect(await screen.findByText('Kein Ort gefunden. Prüfe die Schreibweise.')).toBeTruthy()

    await search('Ulm')
    expect(await screen.findByText('Ortssuche gerade nicht verfügbar, bitte erneut versuchen.')).toBeTruthy()
    expect(screen.queryByText('Kein Ort gefunden. Prüfe die Schreibweise.')).toBeNull()
  })

  it('a failed search call (connection lost) shows the unavailable message, nothing hangs (EC-3)', async () => {
    ortSuchen.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<HomeLocationSection wohnort={null} />)
    await search('Ulm')
    expect(await screen.findByText('Ortssuche gerade nicht verfügbar, bitte erneut versuchen.')).toBeTruthy()
    expect((screen.getByRole('button', { name: /Suchen/ }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('a failed save shows the save error and keeps the hits (EC-4)', async () => {
    wohnortSpeichern.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<HomeLocationSection wohnort={null} />)
    await search('Frankfurt')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Frankfurt am Main/ }))
    })
    expect(toastError).toHaveBeenCalledWith(SAVE_FAILED)
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(screen.getByRole('list', { name: 'Gefundene Orte' })).toBeTruthy()
  })
})

describe('with a home location (AC-1, AC-4, AC-5)', () => {
  it('shows the stored place with "Ändern" and "Entfernen"', () => {
    render(<HomeLocationSection wohnort={HOME} />)
    expect(screen.getByText(HOME.label)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ändern' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Entfernen/ })).toBeTruthy()
    expect(screen.queryByLabelText('Ort suchen')).toBeNull()
  })

  it('"Ändern" opens the search with "Abbrechen"; "Abbrechen" keeps the place', () => {
    render(<HomeLocationSection wohnort={HOME} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ändern' }))
    expect(screen.getByLabelText('Ort suchen')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.getByText(HOME.label)).toBeTruthy()
    expect(wohnortSpeichern).not.toHaveBeenCalled()
    expect(wohnortEntfernen).not.toHaveBeenCalled()
  })

  it('"Entfernen" removes without asking and confirms', async () => {
    render(<HomeLocationSection wohnort={HOME} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Entfernen/ }))
    })
    expect(wohnortEntfernen).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalledWith('Wohnort entfernt')
  })

  it('a failed removal shows the save error and keeps showing the place (EC-4)', async () => {
    wohnortEntfernen.mockResolvedValue({ code: 'dienst_nicht_erreichbar', message: SAVE_FAILED })
    render(<HomeLocationSection wohnort={HOME} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Entfernen/ }))
    })
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(SAVE_FAILED))
    expect(screen.getByText(HOME.label)).toBeTruthy()
  })
})

// Check-off when the connection drops (EC-2, qa-report BUG-1): the Server Action call itself
// rejects — no result object comes back. The user must still see the message.
import { beforeEach, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const erledigungSetzen = vi.fn()
vi.mock('../habits.actions', () => ({
  erledigungSetzen: (...args: unknown[]) => erledigungSetzen(...args),
  gewohnheitAnlegen: vi.fn(),
  gewohnheitBearbeiten: vi.fn(),
  gewohnheitLoeschen: vi.fn(),
}))

const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }))

const { HabitList } = await import('./habit-list')

const habit = { id: '3f1c2b9e-6d4a-4c1e-9b7a-2e5f8d0c1a34', name: 'Lesen', isOutdoor: false, createdOn: '2026-12-14', completedDays: [] }

beforeEach(() => {
  erledigungSetzen.mockReset()
  toastError.mockReset()
})

describe('HabitList check-off (AC-8, EC-2)', () => {
  it('shows the save error when the connection drops', async () => {
    erledigungSetzen.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<HabitList habits={[habit]} today="2026-12-20" />)

    fireEvent.click(screen.getByRole('checkbox', { name: /Lesen/ }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Konnte nicht gespeichert werden, bitte erneut versuchen'))
    expect(erledigungSetzen).toHaveBeenCalledWith({ habitId: habit.id, erledigt: true })
  })

  it('shows the message the server returned', async () => {
    erledigungSetzen.mockResolvedValue({ code: 'nicht_gefunden', message: 'Diese Gewohnheit gibt es nicht mehr' })
    render(<HabitList habits={[habit]} today="2026-12-20" />)

    fireEvent.click(screen.getByRole('checkbox', { name: /Lesen/ }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Diese Gewohnheit gibt es nicht mehr'))
  })
})

// PROJ-2 attach points: the weather slot and the hint for open outdoor habits (AC-9–AC-11, EC-9).
describe('HabitList weather attach points (PROJ-2)', () => {
  const outdoor = { ...habit, id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', name: 'Laufen', isOutdoor: true }
  const hint = 'Heute ist Regen angesagt – plane ein Zeitfenster oder eine Alternative.'

  it('shows the weather slot between the page head and the habit list', () => {
    render(<HabitList habits={[habit]} today="2026-12-20" weather={<section aria-label="Wetter">Wetterkarte</section>} />)
    const weather = screen.getByRole('region', { name: 'Wetter' })
    const heading = screen.getByRole('heading', { name: 'Heute' })
    const list = screen.getByRole('list', { name: 'Deine Gewohnheiten' })
    expect(heading.compareDocumentPosition(weather) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(weather.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  // React 19 resolves a suspended promise only inside act() in tests, hence the async act around render.
  it('shows the hint only under open outdoor habits', async () => {
    await act(async () => {
      render(<HabitList habits={[habit, outdoor]} today="2026-12-20" outdoorNotice={Promise.resolve(hint)} />)
    })
    const notes = await screen.findAllByRole('note')
    expect(notes).toHaveLength(1)
    expect(notes[0]).toHaveTextContent(hint)
  })

  it('hides the hint at once on check-off', async () => {
    erledigungSetzen.mockImplementation(() => new Promise(() => {}))
    await act(async () => {
      render(<HabitList habits={[outdoor]} today="2026-12-20" outdoorNotice={Promise.resolve(hint)} />)
    })
    await screen.findByRole('note')

    fireEvent.click(screen.getByRole('checkbox', { name: /Laufen/ }))
    await waitFor(() => expect(screen.queryByRole('note')).toBeNull())
  })

  it('shows the hint again when today is undone', async () => {
    render(<HabitList habits={[{ ...outdoor, completedDays: ['2026-12-20'] }]} today="2026-12-20" outdoorNotice={Promise.resolve(hint)} />)
    expect(screen.queryByRole('note')).toBeNull()
    erledigungSetzen.mockImplementation(() => new Promise(() => {}))

    fireEvent.click(screen.getByRole('checkbox', { name: /Laufen/ }))
    expect(await screen.findByRole('note')).toHaveTextContent(hint)
  })

  it('shows nothing when there is no hint, and nothing without the attach point', async () => {
    let unmount = () => {}
    await act(async () => {
      unmount = render(<HabitList habits={[outdoor]} today="2026-12-20" outdoorNotice={Promise.resolve(null)} />).unmount
    })
    expect(screen.queryByRole('note')).toBeNull()
    unmount()

    render(<HabitList habits={[outdoor]} today="2026-12-20" />)
    expect(screen.queryByRole('note')).toBeNull()
  })
})

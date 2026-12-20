// Check-off when the connection drops (EC-2, qa-report BUG-1): the Server Action call itself
// rejects — no result object comes back. The user must still see the message.
import { beforeEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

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

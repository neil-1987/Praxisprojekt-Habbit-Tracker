import type { Metadata } from 'next'
import { listHabitsWithCompletions } from '@/features/habits/habits.data'
import { dayInBerlin } from '@/features/habits/habits.rules'
import { DashboardHeader } from '@/features/habits/components/dashboard-header'
import { HabitList } from '@/features/habits/components/habit-list'
import { HabitsError } from '@/features/habits/components/habits-error'

export const metadata: Metadata = { title: 'Heute · Habit-Tracker' }

/** Dashboard (PROJ-3): today's habits, check-off, streak and week (AC-1, AC-2, EC-3). */
export default async function DashboardPage() {
  // "Today" is decided once per request, in Europe/Berlin (AC-9, EC-6).
  const today = dayInBerlin(new Date())
  const result = await listHabitsWithCompletions()

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <DashboardHeader today={today} />
        <HabitsError />
      </div>
    )
  }

  return <HabitList habits={result.habits} today={today} />
}

import { Suspense } from 'react'
import type { Metadata } from 'next'
import { listHabitsWithCompletions } from '@/features/habits/habits.data'
import { dayInBerlin } from '@/features/habits/habits.rules'
import { DashboardHeader } from '@/features/habits/components/dashboard-header'
import { HabitList } from '@/features/habits/components/habit-list'
import { HabitsError } from '@/features/habits/components/habits-error'
import { dashboardWetterLaden } from '@/features/weather/weather.data'
import { hinweisTextFuer } from '@/features/weather/weather.rules'
import { WeatherCard } from '@/features/weather/components/weather-card'
import { WeatherCardSkeleton } from '@/features/weather/components/weather-card-skeleton'

export const metadata: Metadata = { title: 'Heute · Habit-Tracker' }

/**
 * Dashboard (PROJ-3): today's habits, check-off, streak and week (AC-1, AC-2, EC-3) — with the
 * weather card and the hint for open outdoor habits from PROJ-2 (AC-6–AC-11, EC-9, EC-10).
 */
export default async function DashboardPage() {
  // The weather starts first and is NOT awaited: the habits never wait for it (PROJ-2 AC-8).
  // dashboardWetterLaden() resolves within 5 s and never rejects.
  const weatherResult = dashboardWetterLaden()
  const outdoorNotice = weatherResult.then(hinweisTextFuer)
  const weather = (
    <Suspense fallback={<WeatherCardSkeleton />}>
      <WeatherCard result={weatherResult} />
    </Suspense>
  )

  // "Today" is decided once per request, in Europe/Berlin (AC-9, EC-6).
  const today = dayInBerlin(new Date())
  const result = await listHabitsWithCompletions()

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <DashboardHeader today={today} />
        {weather}
        <HabitsError />
      </div>
    )
  }

  return <HabitList habits={result.habits} today={today} weather={weather} outdoorNotice={outdoorNotice} />
}

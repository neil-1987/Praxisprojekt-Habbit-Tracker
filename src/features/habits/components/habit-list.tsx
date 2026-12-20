'use client'

import { startTransition, useOptimistic, useState, type ReactNode } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { erledigungSetzen } from '../habits.actions'
import { HABIT_MESSAGES, openCount, type Habit, type IsoDay } from '../habits.rules'
import { DashboardHeader } from './dashboard-header'
import { DeleteHabitDialog } from './delete-habit-dialog'
import { HabitFormDialog } from './habit-form-dialog'
import { HabitRow } from './habit-row'
import { HabitsEmpty } from './habits-empty'

type Toggle = { habitId: string; erledigt: boolean }

/**
 * The dashboard's habit list with its page head. A check-off shows at once — box, streak,
 * week dot and the open counter — before the server answers (AC-8). If saving fails, the
 * optimistic state falls back to the server's and the box jumps back (EC-2). Rows keep their
 * place: the order is always the order of creation (AC-1).
 * `weather` sits between the page head and the habit card, `outdoorNotice` is the hint for open
 * outdoor habits — both optional attach points for PROJ-2, wired in by the dashboard page.
 */
export function HabitList({
  habits,
  today,
  weather,
  outdoorNotice,
}: {
  habits: Habit[]
  today: IsoDay
  weather?: ReactNode
  outdoorNotice?: Promise<string | null>
}) {
  const [shown, applyToggle] = useOptimistic(habits, (current: Habit[], { habitId, erledigt }: Toggle) =>
    current.map((habit) => {
      if (habit.id !== habitId) return habit
      const others = habit.completedDays.filter((day) => day !== today)
      return { ...habit, completedDays: erledigt ? [...others, today] : others }
    })
  )
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Habit | undefined>(undefined)
  const [deleting, setDeleting] = useState<Habit | null>(null)

  function toggle(habitId: string, erledigt: boolean) {
    // Server Actions run one after another per tab, so the last click decides (EC-1).
    startTransition(async () => {
      applyToggle({ habitId, erledigt })
      try {
        const result = await erledigungSetzen({ habitId, erledigt })
        if (result.code !== 'ok') toast.error(result.message)
      } catch (error) {
        // The call itself failed (connection lost): the box jumps back with the message (EC-2, BUG-1).
        unstable_rethrow(error)
        toast.error(HABIT_MESSAGES.dienst_nicht_erreichbar)
      }
    })
  }

  const openCreate = () => setCreating(true)

  return (
    <div className="space-y-6">
      <DashboardHeader today={today} counts={openCount(shown, today)} onCreate={shown.length > 0 ? openCreate : undefined} />

      {weather}

      <Card>
        <CardContent>
          {shown.length === 0 ? (
            <HabitsEmpty onCreate={openCreate} />
          ) : (
            <ul className="divide-y" aria-label="Deine Gewohnheiten">
              {shown.map((habit) => (
                <HabitRow
                  key={habit.id}
                  habit={habit}
                  today={today}
                  onToggle={(erledigt) => toggle(habit.id, erledigt)}
                  onEdit={() => setEditing(habit)}
                  onDelete={() => setDeleting(habit)}
                  outdoorNotice={outdoorNotice}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <HabitFormDialog open={creating} onOpenChange={setCreating} />
      <HabitFormDialog open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)} habit={editing} />
      <DeleteHabitDialog habit={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  )
}

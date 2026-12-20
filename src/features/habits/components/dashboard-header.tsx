import { PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDay, HABIT_LIMIT, openSummary, type IsoDay } from '../habits.rules'

type Props = {
  today: IsoDay
  /** Missing while the list could not be loaded (EC-3) — then there is no counter. */
  counts?: { open: number; total: number }
  /** Missing when there is nothing to create from here (empty state carries the button, error state has none). */
  onCreate?: () => void
}

/** Page head "Heute": date, "x von y noch offen", main action with the limit of 20 (AC-1, AC-5). */
export function DashboardHeader({ today, counts, onCreate }: Props) {
  const atLimit = (counts?.total ?? 0) >= HABIT_LIMIT

  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Heute</h1>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {formatDay(today)}
          {counts && counts.total > 0 && <> · {openSummary(counts)}</>}
        </p>
      </div>
      {onCreate && (
        <div className="flex flex-col items-end gap-1">
          <Button className="h-10" onClick={onCreate} disabled={atLimit} aria-describedby={atLimit ? 'habit-limit-hint' : undefined}>
            <PlusIcon aria-hidden />
            Neue Gewohnheit
          </Button>
          {atLimit && (
            <p id="habit-limit-hint" className="text-sm text-muted-foreground">
              Maximal {HABIT_LIMIT} Gewohnheiten
            </p>
          )}
        </div>
      )}
    </header>
  )
}

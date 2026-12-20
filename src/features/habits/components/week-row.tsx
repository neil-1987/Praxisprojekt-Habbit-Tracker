import { cn } from '@/lib/utils'
import { weekRow, type IsoDay, type WeekCellState } from '../habits.rules'

const STATE_TEXT: Record<WeekCellState, string> = {
  erledigt: 'erledigt',
  verpasst: 'verpasst',
  heute_offen: 'heute, noch offen',
  heute_erledigt: 'heute, erledigt',
  ohne_wertung: 'ohne Wertung',
}

const DOT: Record<WeekCellState, string> = {
  erledigt: 'bg-primary border-primary',
  verpasst: 'border-primary/60',
  heute_offen: 'border-primary ring-2 ring-ring ring-offset-2 ring-offset-card',
  heute_erledigt: 'bg-primary border-primary ring-2 ring-ring ring-offset-2 ring-offset-card',
  ohne_wertung: 'border-primary opacity-30',
}

/**
 * The current calendar week Mon–Sun for one habit (AC-10, EC-7). Display only — past days
 * cannot be clicked, there is no back-filling.
 */
export function WeekRow({ completedDays, createdOn, today }: { completedDays: IsoDay[]; createdOn: IsoDay; today: IsoDay }) {
  const { cells, doneCount } = weekRow(completedDays, createdOn, today)

  return (
    <div className="flex items-center gap-3">
      <ol className="flex items-center gap-1.5" aria-label="Diese Woche">
        {cells.map((cell) => (
          <li key={cell.day} className="flex flex-col items-center gap-1">
            <span
              className={cn('block size-3 rounded-full border-2', DOT[cell.state])}
              role="img"
              aria-label={`${cell.long}: ${STATE_TEXT[cell.state]}`}
              title={`${cell.long}: ${STATE_TEXT[cell.state]}`}
            />
            <span className="text-[10px] leading-none text-muted-foreground" aria-hidden>
              {cell.short}
            </span>
          </li>
        ))}
      </ol>
      <span className="text-sm text-muted-foreground tabular-nums">{doneCount}/7 diese Woche</span>
    </div>
  )
}

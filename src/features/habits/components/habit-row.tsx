import { FlameIcon, MoreHorizontalIcon, PencilIcon, SunIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { streak, type Habit, type IsoDay } from '../habits.rules'
import { OutdoorNotice } from './outdoor-notice'
import { WeekRow } from './week-row'

type Props = {
  habit: Habit
  today: IsoDay
  onToggle: (erledigt: boolean) => void
  onEdit: () => void
  onDelete: () => void
  /** Hint text for open outdoor habits, e.g. the weather hint (PROJ-2). */
  outdoorNotice?: Promise<string | null>
}

/** One habit: check-off for today, name, outdoor chip, streak, week row, menu (AC-1, AC-8). */
export function HabitRow({ habit, today, onToggle, onEdit, onDelete, outdoorNotice }: Props) {
  const done = habit.completedDays.includes(today)
  const days = streak(habit.completedDays, today)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <Checkbox
        checked={done}
        onCheckedChange={(checked) => onToggle(checked)}
        aria-label={done ? `Abhaken von „${habit.name}“ zurücknehmen` : `„${habit.name}“ für heute abhaken`}
        className="size-8 rounded-full border-2 border-primary data-checked:border-success data-checked:bg-success data-checked:text-success-foreground dark:data-checked:bg-success [&_svg]:!size-5"
      />

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className={cn('truncate text-base', done && 'text-muted-foreground line-through')}>{habit.name}</span>
        {habit.isOutdoor && (
          <Badge variant="secondary" className="shrink-0">
            <SunIcon aria-hidden />
            Draußen
          </Badge>
        )}
      </div>

      <span className="flex items-center gap-1 text-sm font-medium tabular-nums" aria-label={`Streak: ${days} ${days === 1 ? 'Tag' : 'Tage'}`}>
        <FlameIcon className={cn('size-4', days > 0 ? 'text-accent' : 'text-muted-foreground')} aria-hidden />
        <span aria-hidden>{days}</span>
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10" aria-label={`Aktionen für „${habit.name}“`} />}>
          <MoreHorizontalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <PencilIcon aria-hidden />
            Bearbeiten
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2Icon aria-hidden />
            Löschen
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {outdoorNotice && habit.isOutdoor && !done && (
        <div className="w-full pl-12">
          <OutdoorNotice notice={outdoorNotice} />
        </div>
      )}

      <div className="w-full pl-12">
        <WeekRow completedDays={habit.completedDays} createdOn={habit.createdOn} today={today} />
      </div>
    </li>
  )
}

import { PlusIcon, SproutIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Empty state before the first habit (AC-2). Carries the page's only primary button. */
export function HabitsEmpty({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <SproutIcon className="size-10 text-primary" aria-hidden />
      <p className="text-base">Du hast noch keine Gewohnheiten. Leg deine erste an!</p>
      <Button className="h-10" onClick={onCreate}>
        <PlusIcon aria-hidden />
        Erste Gewohnheit anlegen
      </Button>
    </div>
  )
}

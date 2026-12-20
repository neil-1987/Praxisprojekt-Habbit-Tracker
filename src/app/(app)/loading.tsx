import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Loading state of the signed-in pages: page head and a card of placeholder rows (docs/app-shell.md). */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Wird geladen">
      <div className="space-y-2">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>
      <Card>
        <CardContent className="space-y-6 py-2">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-4">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-5 flex-1" />
              <Skeleton className="h-5 w-10" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

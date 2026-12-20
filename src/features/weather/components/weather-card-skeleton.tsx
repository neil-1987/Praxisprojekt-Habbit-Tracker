import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** The weather card while the weather streams in (AC-8). The habits are already usable. */
export function WeatherCardSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Wetter wird geladen">
      <CardContent className="space-y-4">
        <Skeleton className="h-4 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="h-11 w-20" />
          <Skeleton className="h-5 w-32" />
        </div>
        <Skeleton className="h-4 w-48" />
      </CardContent>
    </Card>
  )
}

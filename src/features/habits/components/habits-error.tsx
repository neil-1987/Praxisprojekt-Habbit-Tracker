'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, RotateCwIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/** The habit list could not be loaded (EC-3). Header and page head stay usable. */
export function HabitsError() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <Alert variant="destructive">
      <AlertCircleIcon aria-hidden />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>Deine Gewohnheiten konnten nicht geladen werden.</span>
        <Button variant="outline" className="h-10" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
          <RotateCwIcon className={pending ? 'animate-spin' : undefined} aria-hidden />
          Erneut versuchen
        </Button>
      </AlertDescription>
    </Alert>
  )
}

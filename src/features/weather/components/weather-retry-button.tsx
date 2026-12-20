'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * "Erneut versuchen" in the weather card (AC-8, EC-11): rebuilds the page on the server without a
 * full reload. The current card stays until the new answer is there; the button is disabled meanwhile.
 */
export function WeatherRetryButton() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <Button variant="outline" className="h-10" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      <RotateCwIcon className={pending ? 'animate-spin' : undefined} aria-hidden />
      Erneut versuchen
    </Button>
  )
}

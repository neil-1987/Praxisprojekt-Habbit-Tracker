'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, RotateCwIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/**
 * The sign-in check could not reach the Auth server (PROJ-3 BUG-2). Shown instead of the page:
 * no protected content, but no false "please sign in again" either.
 */
export function ServiceUnavailable() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <Alert variant="destructive">
      <AlertCircleIcon aria-hidden />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>Der Dienst ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.</span>
        <Button variant="outline" className="h-10" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
          <RotateCwIcon className={pending ? 'animate-spin' : undefined} aria-hidden />
          Erneut versuchen
        </Button>
      </AlertDescription>
    </Alert>
  )
}

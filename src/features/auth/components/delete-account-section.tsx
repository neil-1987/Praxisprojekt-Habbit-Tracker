'use client'

import { useState, useTransition } from 'react'
import { AlertCircleIcon, Loader2Icon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { unstable_rethrow } from 'next/navigation'
import { kontoLoeschen } from '../auth.actions'
import { AUTH_MESSAGES } from '../auth.rules'

/** "Konto löschen" with a confirmation dialog (AC-18, AC-19, EC-5). */
export function DeleteAccountSection() {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function confirmDelete() {
    setError(null)
    startTransition(async () => {
      // On success the action redirects to /anmelden; it only returns on failure.
      try {
        const result = await kontoLoeschen()
        if (result?.message) setError(result.message)
      } catch (error) {
        // Let the success redirect through; a lost connection becomes the error message (EC-5, PROJ-3 BUG-1).
        unstable_rethrow(error)
        setError(AUTH_MESSAGES.loeschen_fehlgeschlagen)
      }
    })
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Löscht dein Konto mit allen Gewohnheiten und Erledigungen. Das lässt sich nicht rückgängig machen.
      </p>

      <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialogTrigger render={<Button variant="outline" className="h-10 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" />}>
          Konto löschen
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konto endgültig löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Dein Konto, alle Gewohnheiten und Erledigungen werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <Alert variant="destructive" role="alert">
              <AlertCircleIcon aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
            <Button className="bg-destructive text-white hover:bg-destructive/90" onClick={confirmDelete} disabled={pending}>
              {pending && <Loader2Icon className="animate-spin" aria-hidden />}
              Endgültig löschen
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

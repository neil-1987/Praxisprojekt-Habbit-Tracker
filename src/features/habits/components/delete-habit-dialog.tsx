'use client'

import { useState, useTransition } from 'react'
import { Loader2Icon } from 'lucide-react'
import { unstable_rethrow } from 'next/navigation'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { gewohnheitLoeschen } from '../habits.actions'
import { HABIT_MESSAGES } from '../habits.rules'

type Props = {
  habit: { id: string; name: string } | null
  onOpenChange: (open: boolean) => void
}

/** Confirm before a habit and all its completions are deleted for good (AC-7, EC-5). */
export function DeleteHabitDialog({ habit, onOpenChange }: Props) {
  const [pending, startTransition] = useTransition()
  // Keep the name while the dialog animates out.
  const [shown, setShown] = useState(habit)
  if (habit && habit !== shown) setShown(habit)

  function confirmDelete() {
    if (!habit) return
    startTransition(async () => {
      try {
        const result = await gewohnheitLoeschen(habit.id)
        if (result.code === 'ok') toast.success('Gewohnheit gelöscht')
        else toast.error(result.message)
      } catch (error) {
        // The call itself failed (connection lost): nothing is known to be deleted (EC-2, BUG-1).
        unstable_rethrow(error)
        toast.error(HABIT_MESSAGES.dienst_nicht_erreichbar)
      }
      onOpenChange(false)
    })
  }

  return (
    <AlertDialog open={habit !== null} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Gewohnheit löschen?</AlertDialogTitle>
          <AlertDialogDescription>„{shown?.name}“ und alle Erledigungen werden endgültig gelöscht.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
          <Button className="bg-destructive text-white hover:bg-destructive/90" onClick={confirmDelete} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            Löschen
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

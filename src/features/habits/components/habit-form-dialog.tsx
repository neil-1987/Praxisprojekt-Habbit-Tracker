'use client'

import { useState, useTransition } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { AlertCircleIcon, Loader2Icon } from 'lucide-react'
import { unstable_rethrow } from 'next/navigation'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { gewohnheitAnlegen, gewohnheitBearbeiten } from '../habits.actions'
import { HABIT_MESSAGES } from '../habits.rules'
import { HABIT_NAME_MAX, habitInputSchema } from '../habits.schema'

type Values = z.input<typeof habitInputSchema>
type EditedHabit = { id: string; name: string; isOutdoor: boolean }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Set → edit this habit; missing → create a new one. */
  habit?: EditedHabit
}

/** Create or edit a habit: name 1–50 characters and the outdoor switch (AC-3, AC-4, AC-6, EC-4, EC-5, EC-8). */
export function HabitFormDialog({ open, onOpenChange, habit }: Props) {
  const [pending, setPending] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        {/* The popup mounts on every opening, so the form always starts fresh. */}
        <HabitForm habit={habit} onDone={() => onOpenChange(false)} onPendingChange={setPending} />
      </DialogContent>
    </Dialog>
  )
}

function HabitForm({
  habit: habitProp,
  onDone,
  onPendingChange,
}: {
  habit?: EditedHabit
  onDone: () => void
  onPendingChange: (pending: boolean) => void
}) {
  // Held from the moment of opening, so the title does not flip while the dialog animates out.
  const [habit] = useState(habitProp)
  const [pending, startTransition] = useTransition()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof habitInputSchema>>({
    resolver: zodResolver(habitInputSchema),
    defaultValues: { name: habit?.name ?? '', isOutdoor: habit?.isOutdoor ?? false },
    mode: 'onTouched',
  })

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    onPendingChange(true)
    startTransition(async () => {
      let result
      try {
        result = habit ? await gewohnheitBearbeiten({ id: habit.id, ...values }) : await gewohnheitAnlegen(values)
      } catch (error) {
        unstable_rethrow(error)
        // The call itself failed (connection lost): the dialog stays open and usable (EC-2, BUG-1).
        result = { code: 'dienst_nicht_erreichbar', message: HABIT_MESSAGES.dienst_nicht_erreichbar } as const
      } finally {
        onPendingChange(false)
      }
      if (result.code === 'ok') {
        toast.success(habit ? 'Gewohnheit gespeichert' : 'Gewohnheit angelegt')
        onDone()
      } else if (result.code === 'nicht_gefunden') {
        toast.error(result.message)
        onDone()
      } else if (result.fieldErrors?.name) {
        form.setError('name', { message: result.fieldErrors.name })
      } else {
        // Limit reached or service unreachable: the dialog stays open (EC-4, EC-2).
        setFormError(result.message ?? null)
      }
    })
  })

  const name = useWatch({ control: form.control, name: 'name' }) ?? ''
  const nameError = form.formState.errors.name?.message

  return (
    <form onSubmit={onSubmit} method="post" noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle>{habit ? 'Gewohnheit bearbeiten' : 'Neue Gewohnheit'}</DialogTitle>
        <DialogDescription>Eine tägliche Gewohnheit, die du abhaken möchtest.</DialogDescription>
      </DialogHeader>

      {formError && (
        <Alert variant="destructive">
          <AlertCircleIcon aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!nameError}>
          <div className="flex items-baseline justify-between">
            <FieldLabel htmlFor="habit-name">Name</FieldLabel>
            <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
              {name.trim().length}/{HABIT_NAME_MAX}
            </span>
          </div>
          <Input id="habit-name" className="h-10" autoComplete="off" aria-invalid={!!nameError} {...form.register('name')} />
          {nameError && <FieldError>{nameError}</FieldError>}
        </Field>

        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="habit-outdoor">Draußen</FieldLabel>
            <FieldDescription>Für den Wetterhinweis</FieldDescription>
          </FieldContent>
          <Controller
            control={form.control}
            name="isOutdoor"
            render={({ field }) => <Switch id="habit-outdoor" checked={field.value} onCheckedChange={(checked) => field.onChange(checked)} />}
          />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" className="h-10" disabled={pending} />}>Abbrechen</DialogClose>
        <Button type="submit" className="h-10" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden />}
          Speichern
        </Button>
      </DialogFooter>
    </form>
  )
}

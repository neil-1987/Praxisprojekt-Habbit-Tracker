'use client'

import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Loader2Icon, MapPinIcon, SearchIcon } from 'lucide-react'
import { unstable_rethrow } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ortSuchen, wohnortEntfernen, wohnortSpeichern, type SaveActionResult } from '../weather.actions'
import { SAVE_FAILED, WEATHER_MESSAGES, type Treffer, type Wohnort } from '../weather.rules'
import { searchFormSchema } from '../weather.schema'

type Values = z.input<typeof searchFormSchema>
type Outcome = { kind: 'treffer'; treffer: Treffer[] } | { kind: 'hinweis'; text: string; fehler: boolean } | null

/**
 * The "Wohnort" section in the settings (AC-1–AC-5, EC-1–EC-4): search a place, pick one of up to
 * five hits, change or remove the stored one. Every call of a Server Action catches a failure of the
 * call itself, so no loading state ever hangs (as after PROJ-3 BUG-1).
 */
export function HomeLocationSection({ wohnort }: { wohnort: Wohnort | null }) {
  const [changing, setChanging] = useState(false)
  const [pending, startTransition] = useTransition()

  function remove() {
    startTransition(async () => {
      const result = await callSave(() => wohnortEntfernen())
      if (result.code === 'ok') toast.success('Wohnort entfernt')
      else toast.error(result.message)
    })
  }

  if (wohnort && !changing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2">
          <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{wohnort.label}</span>
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" className="h-10" disabled={pending} onClick={() => setChanging(true)}>
            Ändern
          </Button>
          <Button variant="ghost" className="h-10" disabled={pending} onClick={remove}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            Entfernen
          </Button>
        </div>
      </div>
    )
  }

  return <PlaceSearch onCancel={wohnort ? () => setChanging(false) : undefined} onSaved={() => setChanging(false)} />
}

/** Runs a save/remove action; a failed call (connection lost) becomes the save error (EC-4). */
async function callSave(action: () => Promise<SaveActionResult>): Promise<SaveActionResult> {
  try {
    return await action()
  } catch (error) {
    unstable_rethrow(error)
    return { code: 'dienst_nicht_erreichbar', message: SAVE_FAILED }
  }
}

function PlaceSearch({ onCancel, onSaved }: { onCancel?: () => void; onSaved: () => void }) {
  const [searching, startSearch] = useTransition()
  const [saving, startSave] = useTransition()
  const [outcome, setOutcome] = useState<Outcome>(null)
  const form = useForm<Values, unknown, z.output<typeof searchFormSchema>>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: { suchbegriff: '' },
  })

  const onSubmit = form.handleSubmit(({ suchbegriff }) => {
    setOutcome(null)
    startSearch(async () => {
      let result
      try {
        result = await ortSuchen(suchbegriff)
      } catch (error) {
        unstable_rethrow(error)
        result = { code: 'dienst_nicht_erreichbar', message: WEATHER_MESSAGES.dienst_nicht_erreichbar } as const
      }
      if (result.code === 'ok') setOutcome({ kind: 'treffer', treffer: result.treffer })
      else if (result.code === 'ungueltige_eingabe') form.setError('suchbegriff', { message: result.message })
      else setOutcome({ kind: 'hinweis', text: result.message, fehler: result.code === 'dienst_nicht_erreichbar' })
    })
  })

  function choose(treffer: Treffer) {
    startSave(async () => {
      const result = await callSave(() =>
        wohnortSpeichern({ label: treffer.label, latitude: treffer.latitude, longitude: treffer.longitude })
      )
      if (result.code === 'ok') {
        toast.success('Wohnort gespeichert')
        onSaved()
      } else {
        toast.error(result.message)
      }
    })
  }

  const error = form.formState.errors.suchbegriff?.message
  const busy = searching || saving

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} method="post" noValidate>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="place-search">Ort suchen</FieldLabel>
          <div className="flex flex-wrap gap-2">
            <Input
              id="place-search"
              className="h-10 min-w-0 flex-1"
              autoComplete="off"
              placeholder="z. B. Frankfurt"
              aria-invalid={!!error}
              {...form.register('suchbegriff')}
            />
            <Button type="submit" variant="secondary" className="h-10" disabled={busy}>
              {searching ? <Loader2Icon className="animate-spin" aria-hidden /> : <SearchIcon aria-hidden />}
              Suchen
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" className="h-10" disabled={saving} onClick={onCancel}>
                Abbrechen
              </Button>
            )}
          </div>
          {error && <FieldError>{error}</FieldError>}
        </Field>
      </form>

      <div aria-live="polite">
        {outcome?.kind === 'hinweis' && (
          <p className={outcome.fehler ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>{outcome.text}</p>
        )}
        {outcome?.kind === 'treffer' && (
          <ul className="space-y-1" aria-label="Gefundene Orte">
            {outcome.treffer.map((treffer) => (
              <li key={`${treffer.label}|${treffer.latitude}|${treffer.longitude}`}>
                <Button
                  variant="ghost"
                  className="h-auto w-full flex-col items-start gap-0 px-3 py-2 text-left whitespace-normal"
                  disabled={saving}
                  onClick={() => choose(treffer)}
                >
                  <span className="font-medium">{treffer.name}</span>
                  {treffer.zusatz && <span className="text-sm font-normal text-muted-foreground">{treffer.zusatz}</span>}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

'use client'

import { startTransition, useActionState, useEffect } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { registrieren, type AuthFormState } from '../auth.actions'
import { PASSWORD_MIN_LENGTH, signupSchema } from '../auth.schema'

type Values = z.input<typeof signupSchema>

/** Sign-up form. Submits through a Server Action (POST); the button is disabled while sending (EC-1). */
export function SignupForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(registrieren, {})
  const form = useForm<Values, unknown, z.output<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: '', password: '', passwordRepeat: '' },
    mode: 'onTouched',
  })

  useEffect(() => {
    if (state.code) {
      form.setValue('password', '')
      form.setValue('passwordRepeat', '')
    }
  }, [state, form])

  const onSubmit = form.handleSubmit((values) => {
    const data = new FormData()
    data.set('email', values.email)
    data.set('password', values.password)
    data.set('passwordRepeat', values.passwordRepeat)
    startTransition(() => formAction(data))
  })

  const errors = form.formState.errors
  const emailError = errors.email?.message ?? state.fieldErrors?.email
  const passwordError = errors.password?.message ?? state.fieldErrors?.password
  const repeatError = errors.passwordRepeat?.message ?? state.fieldErrors?.passwordRepeat
  const formError = state.code && state.code !== 'ungueltige_eingabe' ? state.message : undefined

  return (
    <form onSubmit={onSubmit} method="post" noValidate className="space-y-5">
      {formError && (
        <Alert variant="destructive" role="alert">
          <AlertCircleIcon aria-hidden />
          <AlertDescription>
            {formError}
            {state.code === 'email_vergeben' && (
              <>
                {' '}
                <Link href="/anmelden" className="font-medium text-primary underline underline-offset-4">
                  Zur Anmeldung
                </Link>
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!emailError}>
          <FieldLabel htmlFor="email">E-Mail</FieldLabel>
          <Input id="email" type="email" autoComplete="email" className="h-10" aria-invalid={!!emailError} {...form.register('email')} />
          {emailError && <FieldError>{emailError}</FieldError>}
        </Field>

        <Field data-invalid={!!passwordError}>
          <FieldLabel htmlFor="password">Passwort</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-10"
            aria-invalid={!!passwordError}
            aria-describedby="password-hint"
            {...form.register('password')}
          />
          {passwordError ? (
            <FieldError>{passwordError}</FieldError>
          ) : (
            <FieldDescription id="password-hint">Mindestens {PASSWORD_MIN_LENGTH} Zeichen.</FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!repeatError}>
          <FieldLabel htmlFor="passwordRepeat">Passwort wiederholen</FieldLabel>
          <Input
            id="passwordRepeat"
            type="password"
            autoComplete="new-password"
            className="h-10"
            aria-invalid={!!repeatError}
            {...form.register('passwordRepeat', { deps: ['password'] })}
          />
          {repeatError && <FieldError>{repeatError}</FieldError>}
        </Field>
      </FieldGroup>

      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending ? 'Konto wird angelegt …' : 'Registrieren'}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Schon ein Konto?{' '}
        <Link href="/anmelden" className="font-medium text-primary underline-offset-4 hover:underline">
          Anmelden
        </Link>
      </p>
    </form>
  )
}

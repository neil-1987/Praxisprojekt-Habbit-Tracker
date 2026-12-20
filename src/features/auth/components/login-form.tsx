'use client'

import { startTransition, useActionState, useEffect } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { anmelden, type AuthFormState } from '../auth.actions'
import { loginSchema } from '../auth.schema'

type Values = z.input<typeof loginSchema>

/**
 * Sign-in form. Submits through a Server Action (POST), never natively,
 * so the password can never end up in the URL.
 */
export function LoginForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(anmelden, {})
  const form = useForm<Values, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  })

  // After a refused attempt: keep the e-mail, clear the password.
  useEffect(() => {
    if (state.code) form.setValue('password', '')
  }, [state, form])

  const onSubmit = form.handleSubmit((values) => {
    const data = new FormData()
    data.set('email', values.email)
    data.set('password', values.password)
    startTransition(() => formAction(data))
  })

  const emailError = form.formState.errors.email?.message ?? state.fieldErrors?.email
  const passwordError = form.formState.errors.password?.message ?? state.fieldErrors?.password
  const formError = state.code && state.code !== 'ungueltige_eingabe' ? state.message : undefined

  return (
    <form onSubmit={onSubmit} method="post" noValidate className="space-y-5">
      {formError && (
        <Alert variant="destructive" role="alert">
          <AlertCircleIcon aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!emailError}>
          <FieldLabel htmlFor="email">E-Mail</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-10"
            aria-invalid={!!emailError}
            {...form.register('email')}
          />
          {emailError && <FieldError>{emailError}</FieldError>}
        </Field>

        <Field data-invalid={!!passwordError}>
          <FieldLabel htmlFor="password">Passwort</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="h-10"
            aria-invalid={!!passwordError}
            {...form.register('password')}
          />
          {passwordError && <FieldError>{passwordError}</FieldError>}
        </Field>
      </FieldGroup>

      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending ? 'Wird angemeldet …' : 'Anmelden'}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Noch kein Konto?{' '}
        <Link href="/registrieren" className="font-medium text-primary underline-offset-4 hover:underline">
          Registrieren
        </Link>
      </p>
    </form>
  )
}

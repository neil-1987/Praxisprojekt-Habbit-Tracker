import type { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SignupForm } from '@/features/auth/components/signup-form'

export const metadata: Metadata = { title: 'Registrieren · Habit-Tracker' }

export default function RegistrierenPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Konto anlegen</CardTitle>
        <CardDescription>Mit E-Mail und Passwort – danach bist du sofort angemeldet.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignupForm />
      </CardContent>
    </Card>
  )
}

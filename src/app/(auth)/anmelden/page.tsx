import type { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthNotice } from '@/features/auth/components/auth-notice'
import { LoginForm } from '@/features/auth/components/login-form'

export const metadata: Metadata = { title: 'Anmelden · Habit-Tracker' }

export default async function AnmeldenPage({ searchParams }: { searchParams: Promise<{ grund?: string | string[] }> }) {
  const { grund } = await searchParams
  return (
    <div className="space-y-4">
      <AuthNotice grund={grund} />
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Anmelden</CardTitle>
          <CardDescription>Melde dich an, um deine Gewohnheiten abzuhaken.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </div>
  )
}

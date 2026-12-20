import type { Metadata } from 'next'
import Link from 'next/link'
import { SettingsIcon } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getCurrentUser } from '@/features/auth/auth.data'
import { LogoutButton } from '@/features/auth/components/logout-button'

export const metadata: Metadata = { title: 'Start · Habit-Tracker' }

/** Placeholder start page (PROJ-1). PROJ-3 turns this into the dashboard. */
export default async function StartPage() {
  const user = await getCurrentUser()

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Willkommen</h1>
          <p className="text-sm text-muted-foreground">Angemeldet als {user?.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/einstellungen" className={buttonVariants({ variant: 'secondary', className: 'h-10' })}>
            <SettingsIcon aria-hidden />
            Einstellungen
          </Link>
          <LogoutButton />
        </div>
      </header>

      <Card>
        <CardContent className="py-6 text-muted-foreground">
          Hier erscheinen bald deine Gewohnheiten, deine Streak und das Wetter.
        </CardContent>
      </Card>
    </div>
  )
}

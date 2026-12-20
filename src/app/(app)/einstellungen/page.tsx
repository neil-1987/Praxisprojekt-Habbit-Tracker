import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeftIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DeleteAccountSection } from '@/features/auth/components/delete-account-section'

export const metadata: Metadata = { title: 'Einstellungen · Habit-Tracker' }

export default function EinstellungenPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          Zurück
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Einstellungen</h1>
      </header>

      {/* PROJ-2 adds the "Wohnort" section here. */}

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Konto</CardTitle>
        </CardHeader>
        <CardContent>
          <DeleteAccountSection />
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        <Link href="/datenschutz" className="underline-offset-4 hover:text-foreground hover:underline">
          Datenschutz
        </Link>
      </p>
    </div>
  )
}

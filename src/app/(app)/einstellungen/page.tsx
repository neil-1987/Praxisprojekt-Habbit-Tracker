import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DeleteAccountSection } from '@/features/auth/components/delete-account-section'
import { HomeLocationSection } from '@/features/weather/components/home-location-section'
import { WeatherRetryButton } from '@/features/weather/components/weather-retry-button'
import { wohnortLesen } from '@/features/weather/weather.data'

export const metadata: Metadata = { title: 'Einstellungen · Habit-Tracker' }

export default async function EinstellungenPage() {
  const home = await wohnortLesen()

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          Zurück
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Einstellungen</h1>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Wohnort</CardTitle>
        </CardHeader>
        <CardContent>
          {home.status === 'ok' ? (
            <HomeLocationSection key={home.wohnort?.label ?? 'kein-wohnort'} wohnort={home.wohnort} />
          ) : (
            <Alert variant="destructive">
              <AlertCircleIcon aria-hidden />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>Dein Wohnort konnte nicht geladen werden.</span>
                <WeatherRetryButton />
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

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

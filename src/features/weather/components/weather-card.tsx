import Link from 'next/link'
import {
  CloudDrizzleIcon,
  CloudFogIcon,
  CloudIcon,
  CloudLightningIcon,
  CloudRainIcon,
  CloudSnowIcon,
  CloudSunIcon,
  CloudOffIcon,
  MapPinIcon,
  SunIcon,
  UmbrellaIcon,
  type LucideIcon,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatProzent, formatTemperatur, type Symbol, type WetterErgebnis } from '../weather.rules'
import { WeatherRetryButton } from './weather-retry-button'

const SYMBOLS: Record<Symbol, LucideIcon> = {
  sonne: SunIcon,
  sonne_wolke: CloudSunIcon,
  wolke: CloudIcon,
  nebel: CloudFogIcon,
  niesel: CloudDrizzleIcon,
  regen: CloudRainIcon,
  schnee: CloudSnowIcon,
  gewitter: CloudLightningIcon,
}

/**
 * The dashboard's weather card (AC-6, AC-7, AC-8, EC-8). A Server Component that waits for the
 * weather result — the page streams it in, so the habits never wait for it.
 */
export async function WeatherCard({ result }: { result: Promise<WetterErgebnis> }) {
  const weather = await result

  if (weather.status === 'kein_wohnort') {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPinIcon className="size-4 shrink-0" aria-hidden />
            Leg deinen Wohnort fest, um das Wetter zu sehen.
          </p>
          <Link href="/einstellungen" className={buttonVariants({ variant: 'secondary', className: 'h-10' })}>
            Wohnort festlegen
          </Link>
        </CardContent>
      </Card>
    )
  }

  if (weather.status === 'nicht_verfuegbar') {
    return (
      <Alert>
        <CloudOffIcon aria-hidden />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>Wetter gerade nicht verfügbar</span>
          <WeatherRetryButton />
        </AlertDescription>
      </Alert>
    )
  }

  const Icon = SYMBOLS[weather.symbol]
  return (
    <Card role="region" className="bg-linear-to-br from-accent/30 to-card" aria-label={`Wetter in ${weather.ort}`}>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="truncate text-base font-medium">{weather.ort}</h2>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Stand {weather.stand}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[44px] leading-none font-semibold tabular-nums">{formatTemperatur(weather.temperatur)}</span>
          <span className="flex items-center gap-2">
            <Icon className="size-7 text-accent-foreground" aria-hidden />
            <span>{weather.zustand}</span>
          </span>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground tabular-nums">
          <span>
            H: {formatTemperatur(weather.hoch)} · T: {formatTemperatur(weather.tief)}
          </span>
          <span className="flex items-center gap-1">
            <UmbrellaIcon className="size-4" aria-hidden />
            Regen {formatProzent(weather.regenwahrscheinlichkeit)}
          </span>
        </p>
      </CardContent>
    </Card>
  )
}

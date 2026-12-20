/**
 * Pure weather rules for PROJ-2: place names, weather codes, the rain/frost hint and display
 * values. Inputs in, result out — no IO, no clock. These types are the feature's own; the
 * integration translates checked Open-Meteo answers into them.
 */

export type WeatherResultCode = 'ok' | 'ungueltige_eingabe' | 'keine_treffer' | 'dienst_nicht_erreichbar'

export const WEATHER_MESSAGES: Record<Exclude<WeatherResultCode, 'ok'>, string> = {
  ungueltige_eingabe: 'Bitte prüfe deine Eingabe',
  keine_treffer: 'Kein Ort gefunden. Prüfe die Schreibweise.',
  dienst_nicht_erreichbar: 'Ortssuche gerade nicht verfügbar, bitte erneut versuchen.',
}

/** Saving or removing the home location failed (EC-4). */
export const SAVE_FAILED = 'Konnte nicht gespeichert werden, bitte erneut versuchen.'

/** A stored home location (AC-3). */
export type Wohnort = { label: string; latitude: number; longitude: number }

/** One hit of the place search, ready to show and to store (AC-2). */
export type Treffer = Wohnort & { name: string; zusatz: string }

/** Raw place as the integration hands it over. */
export type Ort = { name: string; admin1?: string; country?: string; latitude: number; longitude: number }

/** Current and today's values as the integration hands them over (local time of the place). */
export type WetterWerte = {
  zeit: string
  temperatur: number | null
  code: number | null
  hoch: number | null
  tief: number | null
  regenwahrscheinlichkeit: number | null
}

export type Symbol = 'sonne' | 'sonne_wolke' | 'wolke' | 'nebel' | 'niesel' | 'regen' | 'schnee' | 'gewitter'

export type HinweisArt = 'regen' | 'frost' | 'regen_und_frost'

export type WetterErgebnis =
  | { status: 'kein_wohnort' }
  | { status: 'nicht_verfuegbar' }
  | {
      status: 'ok'
      ort: string
      temperatur: number
      zustand: string
      symbol: Symbol
      hoch: number | null
      tief: number | null
      regenwahrscheinlichkeit: number | null
      stand: string
      hinweis: HinweisArt | null
    }

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/** "Frankfurt am Main, Hessen, Deutschland" — empty and repeated parts are left out (AC-2). */
export function trefferAus(ort: Ort): Treffer {
  const name = ort.name.trim()
  const parts: string[] = [name]
  for (const part of [ort.admin1, ort.country]) {
    const text = part?.trim()
    if (text && !parts.includes(text)) parts.push(text)
  }
  return {
    name,
    zusatz: parts.slice(1).join(', '),
    label: parts.join(', '),
    latitude: ort.latitude,
    longitude: ort.longitude,
  }
}

/** The place name for the weather card: the stored label up to the first comma. */
export function ortsname(label: string): string {
  return label.split(',')[0].trim()
}

// ---------------------------------------------------------------------------
// Weather codes (WMO, as Open-Meteo returns them)
// ---------------------------------------------------------------------------

type Zustand = { zustand: string; symbol: Symbol; niederschlag: boolean }

const CODES: Record<number, Zustand> = {
  0: { zustand: 'Klar', symbol: 'sonne', niederschlag: false },
  1: { zustand: 'Überwiegend klar', symbol: 'sonne', niederschlag: false },
  2: { zustand: 'Teilweise bewölkt', symbol: 'sonne_wolke', niederschlag: false },
  3: { zustand: 'Bedeckt', symbol: 'wolke', niederschlag: false },
  45: { zustand: 'Nebel', symbol: 'nebel', niederschlag: false },
  48: { zustand: 'Nebel mit Reif', symbol: 'nebel', niederschlag: false },
  51: { zustand: 'Leichter Nieselregen', symbol: 'niesel', niederschlag: true },
  53: { zustand: 'Mäßiger Nieselregen', symbol: 'niesel', niederschlag: true },
  55: { zustand: 'Starker Nieselregen', symbol: 'niesel', niederschlag: true },
  56: { zustand: 'Leichter gefrierender Nieselregen', symbol: 'niesel', niederschlag: true },
  57: { zustand: 'Starker gefrierender Nieselregen', symbol: 'niesel', niederschlag: true },
  61: { zustand: 'Leichter Regen', symbol: 'regen', niederschlag: true },
  63: { zustand: 'Mäßiger Regen', symbol: 'regen', niederschlag: true },
  65: { zustand: 'Starker Regen', symbol: 'regen', niederschlag: true },
  66: { zustand: 'Leichter gefrierender Regen', symbol: 'regen', niederschlag: true },
  67: { zustand: 'Starker gefrierender Regen', symbol: 'regen', niederschlag: true },
  71: { zustand: 'Leichter Schneefall', symbol: 'schnee', niederschlag: true },
  73: { zustand: 'Mäßiger Schneefall', symbol: 'schnee', niederschlag: true },
  75: { zustand: 'Starker Schneefall', symbol: 'schnee', niederschlag: true },
  77: { zustand: 'Schneegriesel', symbol: 'schnee', niederschlag: true },
  80: { zustand: 'Leichte Regenschauer', symbol: 'regen', niederschlag: true },
  81: { zustand: 'Mäßige Regenschauer', symbol: 'regen', niederschlag: true },
  82: { zustand: 'Heftige Regenschauer', symbol: 'regen', niederschlag: true },
  85: { zustand: 'Leichte Schneeschauer', symbol: 'schnee', niederschlag: true },
  86: { zustand: 'Starke Schneeschauer', symbol: 'schnee', niederschlag: true },
  95: { zustand: 'Gewitter', symbol: 'gewitter', niederschlag: true },
  96: { zustand: 'Gewitter mit leichtem Hagel', symbol: 'gewitter', niederschlag: true },
  99: { zustand: 'Gewitter mit starkem Hagel', symbol: 'gewitter', niederschlag: true },
}

const UNBEKANNT: Zustand = { zustand: 'Unbekannt', symbol: 'wolke', niederschlag: false }

/** German condition, symbol and "is it raining/snowing now" for a weather code (EC-6). */
export function zustandFuer(code: number): Zustand {
  return CODES[code] ?? UNBEKANNT
}

// ---------------------------------------------------------------------------
// The hint for open outdoor habits (AC-9, AC-10, EC-6, EC-8)
// ---------------------------------------------------------------------------

export const RAIN_THRESHOLD = 50
export const FROST_THRESHOLD = 0

/**
 * Rain: precipitation now, or today's rain probability of at least 50 %.
 * Frost: current temperature or today's low at 0 °C or below — the unrounded value counts.
 * Missing values simply do not contribute (EC-8).
 */
export function hinweisArt(werte: Pick<WetterWerte, 'temperatur' | 'code' | 'tief' | 'regenwahrscheinlichkeit'>): HinweisArt | null {
  const regen =
    (werte.code !== null && zustandFuer(werte.code).niederschlag) ||
    (werte.regenwahrscheinlichkeit !== null && werte.regenwahrscheinlichkeit >= RAIN_THRESHOLD)
  const frost =
    (werte.temperatur !== null && werte.temperatur <= FROST_THRESHOLD) ||
    (werte.tief !== null && werte.tief <= FROST_THRESHOLD)
  if (regen && frost) return 'regen_und_frost'
  if (regen) return 'regen'
  if (frost) return 'frost'
  return null
}

export const HINWEIS_TEXTE: Record<HinweisArt, string> = {
  regen: 'Heute ist Regen angesagt – plane ein Zeitfenster oder eine Alternative.',
  frost: 'Heute wird es frostig – zieh dich warm an.',
  regen_und_frost: 'Heute sind Regen und Frost angesagt – plane ein Zeitfenster oder eine Alternative und zieh dich warm an.',
}

/** The hint text for open outdoor habits, or null — never one without weather data (AC-7, AC-8). */
export function hinweisTextFuer(ergebnis: WetterErgebnis): string | null {
  if (ergebnis.status !== 'ok' || ergebnis.hinweis === null) return null
  return HINWEIS_TEXTE[ergebnis.hinweis]
}

// ---------------------------------------------------------------------------
// The weather card's result and display values (AC-6, EC-7, EC-8)
// ---------------------------------------------------------------------------

/** Combine the stored location and the fetched values. Without current values: not available (EC-8). */
export function wetterErgebnis(wohnort: Wohnort, werte: WetterWerte): WetterErgebnis {
  if (werte.temperatur === null || werte.code === null) return { status: 'nicht_verfuegbar' }
  const { zustand, symbol } = zustandFuer(werte.code)
  return {
    status: 'ok',
    ort: ortsname(wohnort.label),
    temperatur: werte.temperatur,
    zustand,
    symbol,
    hoch: werte.hoch,
    tief: werte.tief,
    regenwahrscheinlichkeit: werte.regenwahrscheinlichkeit,
    stand: standAus(werte.zeit),
    hinweis: hinweisArt(werte),
  }
}

/** "HH:MM" from Open-Meteo's local time "YYYY-MM-DDTHH:MM" — the place's own clock (EC-7). */
export function standAus(zeit: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(zeit)
  return match ? `${match[1]}:${match[2]}` : '–'
}

/** Whole degrees, "−0" shows as "0", missing as "–". */
export function formatTemperatur(wert: number | null): string {
  if (wert === null) return '–'
  // A template literal prints -0 as "0", so "−0°" cannot appear.
  return `${Math.round(wert)}°`
}

/** "70 %", missing as "–". */
export function formatProzent(wert: number | null): string {
  return wert === null ? '–' : `${Math.round(wert)} %`
}

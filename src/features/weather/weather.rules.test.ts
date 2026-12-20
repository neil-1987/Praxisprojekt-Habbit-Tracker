import {
  formatProzent,
  formatTemperatur,
  hinweisArt,
  hinweisTextFuer,
  ortsname,
  standAus,
  trefferAus,
  wetterErgebnis,
  zustandFuer,
  type WetterWerte,
} from './weather.rules'

const values = (overrides: Partial<WetterWerte> = {}): WetterWerte => ({
  zeit: '2026-12-20T14:15',
  temperatur: 7.2,
  code: 3,
  hoch: 9.1,
  tief: 2.4,
  regenwahrscheinlichkeit: 10,
  ...overrides,
})

describe('trefferAus (AC-2)', () => {
  it('builds "name, region, country"', () => {
    expect(trefferAus({ name: 'Frankfurt am Main', admin1: 'Hessen', country: 'Deutschland', latitude: 50.1, longitude: 8.7 })).toEqual({
      name: 'Frankfurt am Main',
      zusatz: 'Hessen, Deutschland',
      label: 'Frankfurt am Main, Hessen, Deutschland',
      latitude: 50.1,
      longitude: 8.7,
    })
  })

  it('leaves out empty and repeated parts', () => {
    expect(trefferAus({ name: 'Berlin', admin1: 'Berlin', country: 'Deutschland', latitude: 52.5, longitude: 13.4 }).label).toBe('Berlin, Deutschland')
    expect(trefferAus({ name: 'Monaco', admin1: ' ', latitude: 43.7, longitude: 7.4 })).toMatchObject({ label: 'Monaco', zusatz: '' })
  })
})

describe('ortsname', () => {
  it('is the label up to the first comma', () => {
    expect(ortsname('Frankfurt (Oder), Brandenburg, Deutschland')).toBe('Frankfurt (Oder)')
    expect(ortsname('Monaco')).toBe('Monaco')
  })
})

describe('zustandFuer (EC-6)', () => {
  it.each([51, 56, 61, 66, 71, 77, 80, 85, 95, 99])('counts code %i as precipitation now', (code) => {
    expect(zustandFuer(code).niederschlag).toBe(true)
  })

  it.each([0, 1, 2, 3, 45, 48])('does not count code %i as precipitation', (code) => {
    expect(zustandFuer(code).niederschlag).toBe(false)
  })

  it('names the condition in German with a symbol', () => {
    expect(zustandFuer(61)).toEqual({ zustand: 'Leichter Regen', symbol: 'regen', niederschlag: true })
    expect(zustandFuer(73)).toEqual({ zustand: 'Mäßiger Schneefall', symbol: 'schnee', niederschlag: true })
  })

  it('falls back to "Unbekannt" without precipitation for an unknown code', () => {
    expect(zustandFuer(42)).toEqual({ zustand: 'Unbekannt', symbol: 'wolke', niederschlag: false })
  })
})

describe('hinweisArt (AC-9, AC-10, EC-6, EC-8)', () => {
  it('rain from a probability of exactly 50 %, not from 49 %', () => {
    expect(hinweisArt(values({ regenwahrscheinlichkeit: 50 }))).toBe('regen')
    expect(hinweisArt(values({ regenwahrscheinlichkeit: 49 }))).toBeNull()
  })

  it('rain from precipitation now, also snow without a probability', () => {
    expect(hinweisArt(values({ code: 71, regenwahrscheinlichkeit: null }))).toBe('regen')
    expect(hinweisArt(values({ code: 95, regenwahrscheinlichkeit: 0 }))).toBe('regen')
  })

  it('fog is no rain', () => {
    expect(hinweisArt(values({ code: 45, regenwahrscheinlichkeit: null }))).toBeNull()
  })

  it('frost at 0.0 °C or below on the unrounded value, now or as today\'s low', () => {
    expect(hinweisArt(values({ temperatur: 0, tief: 3 }))).toBe('frost')
    expect(hinweisArt(values({ temperatur: 5, tief: -0.4 }))).toBe('frost')
    expect(hinweisArt(values({ temperatur: 0.4, tief: 0.4 }))).toBeNull()
  })

  it('missing low: only the current temperature decides', () => {
    expect(hinweisArt(values({ temperatur: 1, tief: null }))).toBeNull()
    expect(hinweisArt(values({ temperatur: -1, tief: null }))).toBe('frost')
  })

  it('rain and frost together give the combined hint', () => {
    expect(hinweisArt(values({ code: 73, temperatur: -2 }))).toBe('regen_und_frost')
  })
})

describe('hinweisTextFuer (AC-9, AC-10, AC-7, AC-8)', () => {
  const ok = (overrides: Partial<WetterWerte>) => wetterErgebnis({ label: 'Ulm', latitude: 48.4, longitude: 10 }, values(overrides))

  it('gives the literal texts of the spec', () => {
    expect(hinweisTextFuer(ok({ regenwahrscheinlichkeit: 80 }))).toBe('Heute ist Regen angesagt – plane ein Zeitfenster oder eine Alternative.')
    expect(hinweisTextFuer(ok({ tief: -3 }))).toBe('Heute wird es frostig – zieh dich warm an.')
    expect(hinweisTextFuer(ok({ code: 71, tief: -3 }))).toBe(
      'Heute sind Regen und Frost angesagt – plane ein Zeitfenster oder eine Alternative und zieh dich warm an.'
    )
  })

  it('gives nothing without a hint, without a home location and without weather data', () => {
    expect(hinweisTextFuer(ok({}))).toBeNull()
    expect(hinweisTextFuer({ status: 'kein_wohnort' })).toBeNull()
    expect(hinweisTextFuer({ status: 'nicht_verfuegbar' })).toBeNull()
  })
})

describe('wetterErgebnis (AC-6, EC-7, EC-8)', () => {
  const home = { label: 'Frankfurt am Main, Hessen, Deutschland', latitude: 50.1, longitude: 8.7 }

  it('combines place name, condition, daily values, local time and hint', () => {
    expect(wetterErgebnis(home, values({ code: 61, regenwahrscheinlichkeit: 70 }))).toEqual({
      status: 'ok',
      ort: 'Frankfurt am Main',
      temperatur: 7.2,
      zustand: 'Leichter Regen',
      symbol: 'regen',
      hoch: 9.1,
      tief: 2.4,
      regenwahrscheinlichkeit: 70,
      stand: '14:15',
      hinweis: 'regen',
    })
  })

  it('keeps missing daily values as missing', () => {
    expect(wetterErgebnis(home, values({ hoch: null, tief: null, regenwahrscheinlichkeit: null }))).toMatchObject({
      status: 'ok',
      hoch: null,
      tief: null,
      regenwahrscheinlichkeit: null,
    })
  })

  it('is not available without the current temperature or code', () => {
    expect(wetterErgebnis(home, values({ temperatur: null }))).toEqual({ status: 'nicht_verfuegbar' })
    expect(wetterErgebnis(home, values({ code: null }))).toEqual({ status: 'nicht_verfuegbar' })
  })
})

describe('display values', () => {
  it('"Stand" is the local clock of the answer, not the server clock (EC-7)', () => {
    expect(standAus('2026-12-20T08:45')).toBe('08:45')
    expect(standAus('kaputt')).toBe('–')
  })

  it('temperatures in whole degrees, "−0" as "0", missing as "–"', () => {
    expect(formatTemperatur(7.5)).toBe('8°')
    expect(formatTemperatur(-0.4)).toBe('0°')
    expect(formatTemperatur(-2.6)).toBe('-3°')
    expect(formatTemperatur(null)).toBe('–')
  })

  it('percent rounded, missing as "–"', () => {
    expect(formatProzent(70)).toBe('70 %')
    expect(formatProzent(null)).toBe('–')
  })
})

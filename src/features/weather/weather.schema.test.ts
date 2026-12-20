import {
  forecastResponseSchema,
  geocodingResponseSchema,
  geocodingResultSchema,
  homeLocationSchema,
  searchTermSchema,
} from './weather.schema'

describe('searchTermSchema (AC-2, EC-2)', () => {
  it('trims and accepts 2 to 100 characters', () => {
    expect(searchTermSchema.parse('  Ulm  ')).toBe('Ulm')
    expect(searchTermSchema.safeParse('Ab').success).toBe(true)
    expect(searchTermSchema.safeParse('x'.repeat(100)).success).toBe(true)
  })

  it('rejects fewer than 2 characters after trimming, with a German message', () => {
    const result = searchTermSchema.safeParse('  a  ')
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Bitte gib mindestens 2 Zeichen ein')
  })

  it('rejects more than 100 characters, with a German message', () => {
    const result = searchTermSchema.safeParse('x'.repeat(101))
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Höchstens 100 Zeichen')
  })
})

describe('homeLocationSchema (AC-3, EC-5)', () => {
  const valid = { label: 'Frankfurt am Main, Hessen, Deutschland', latitude: 50.11, longitude: 8.68 }

  it('accepts a complete location and trims the label', () => {
    expect(homeLocationSchema.parse({ ...valid, label: ' Ulm ' }).label).toBe('Ulm')
    expect(homeLocationSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['empty label', { ...valid, label: '   ' }],
    ['label over 200', { ...valid, label: 'x'.repeat(201) }],
    ['latitude above 90', { ...valid, latitude: 90.1 }],
    ['latitude below -90', { ...valid, latitude: -90.1 }],
    ['longitude above 180', { ...valid, longitude: 180.1 }],
    ['longitude below -180', { ...valid, longitude: -180.1 }],
    ['missing coordinates', { label: 'Ulm' }],
    ['coordinates as text', { ...valid, latitude: '50.1' }],
  ])('rejects %s', (_case, input) => {
    expect(homeLocationSchema.safeParse(input).success).toBe(false)
  })
})

describe('geocoding answers (SEC-02, EC-1)', () => {
  it('accepts an answer without results (no hits)', () => {
    expect(geocodingResponseSchema.parse({ generationtime_ms: 0.4 })).toEqual({})
  })

  it('rejects an answer that is not an object', () => {
    expect(geocodingResponseSchema.safeParse('nope').success).toBe(false)
  })

  it('reads a place and tolerates missing region and country', () => {
    expect(geocodingResultSchema.parse({ id: 1, name: 'Ulm', latitude: 48.4, longitude: 9.99 })).toEqual({
      name: 'Ulm',
      latitude: 48.4,
      longitude: 9.99,
      admin1: undefined,
      country: undefined,
    })
  })

  it('rejects a place without name or with coordinates out of range', () => {
    expect(geocodingResultSchema.safeParse({ name: '', latitude: 1, longitude: 1 }).success).toBe(false)
    expect(geocodingResultSchema.safeParse({ name: 'X', latitude: 91, longitude: 1 }).success).toBe(false)
  })
})

describe('forecast answers (SEC-02, EC-8)', () => {
  it('reads current and daily values', () => {
    const parsed = forecastResponseSchema.parse({
      current: { time: '2026-12-20T14:15', temperature_2m: 7.2, weather_code: 61 },
      daily: { temperature_2m_max: [9.1], temperature_2m_min: [2.4], precipitation_probability_max: [70] },
    })
    expect(parsed.current.temperature_2m).toBe(7.2)
    expect(parsed.daily?.precipitation_probability_max).toEqual([70])
  })

  it('turns missing or broken single values into null instead of failing', () => {
    const parsed = forecastResponseSchema.parse({
      current: { time: '2026-12-20T14:15', temperature_2m: 'warm', weather_code: null },
      daily: { temperature_2m_max: [null], precipitation_probability_max: 'x' },
    })
    expect(parsed.current.temperature_2m).toBeNull()
    expect(parsed.current.weather_code).toBeNull()
    expect(parsed.daily?.temperature_2m_max).toEqual([null])
    expect(parsed.daily?.precipitation_probability_max).toBeUndefined()
  })

  it('rejects an answer without current block', () => {
    expect(forecastResponseSchema.safeParse({ daily: {} }).success).toBe(false)
  })
})

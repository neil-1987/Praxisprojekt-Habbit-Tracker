import { z } from 'zod'

export const SEARCH_MIN = 2
export const SEARCH_MAX = 100
export const LABEL_MAX = 200

/** The place search term (AC-2, EC-2). Trimmed before it is checked. */
export const searchTermSchema = z
  .string()
  .trim()
  .min(SEARCH_MIN, `Bitte gib mindestens ${SEARCH_MIN} Zeichen ein`)
  .max(SEARCH_MAX, `Höchstens ${SEARCH_MAX} Zeichen`)

export const searchFormSchema = z.object({ suchbegriff: searchTermSchema })

const latitude = z.number().finite().min(-90).max(90)
const longitude = z.number().finite().min(-180).max(180)

/** A chosen place to store as home location (AC-3, AC-4). Mirrors the database checks. */
export const homeLocationSchema = z.object({
  label: z.string().trim().min(1).max(LABEL_MAX),
  latitude,
  longitude,
})

// ---------------------------------------------------------------------------
// Answers from Open-Meteo — untrusted input (SEC-02).
// ---------------------------------------------------------------------------

const optionalText = z.string().optional().catch(undefined)

/** One place of the place search. Entries that do not fit are dropped, not fatal. */
export const geocodingResultSchema = z.object({
  name: z.string().min(1),
  latitude,
  longitude,
  admin1: optionalText,
  country: optionalText,
})

/** The place search answer. Without hits, Open-Meteo leaves out `results`. */
export const geocodingResponseSchema = z.object({
  results: z.array(z.unknown()).optional(),
})

const numberOrNull = z.number().finite().nullable().optional().catch(null)
const dailySeries = z.array(numberOrNull).optional().catch(undefined)

/** The forecast answer: current values plus today's daily values (forecast_days=1). */
export const forecastResponseSchema = z.object({
  current: z.object({
    time: z.string().min(1),
    temperature_2m: numberOrNull,
    weather_code: z.number().int().nullable().optional().catch(null),
  }),
  daily: z
    .object({
      temperature_2m_max: dailySeries,
      temperature_2m_min: dailySeries,
      precipitation_probability_max: dailySeries,
    })
    .optional()
    .catch(undefined),
})

export type SearchForm = z.input<typeof searchFormSchema>
export type HomeLocationInput = z.output<typeof homeLocationSchema>
export type GeocodingResult = z.output<typeof geocodingResultSchema>
export type ForecastResponse = z.output<typeof forecastResponseSchema>

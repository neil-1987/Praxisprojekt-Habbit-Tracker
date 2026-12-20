/**
 * Pure rules for PROJ-3: what "today" is, streak, week row, open counter, result messages.
 * Time always comes in as an argument. Days are ISO dates ("2026-12-20") in Europe/Berlin;
 * day arithmetic runs on UTC midnights, so daylight-saving changes cannot shift a day.
 * Used on the server (dashboard) and in the browser (instant check-off, AC-8).
 */

export const TIME_ZONE = 'Europe/Berlin'
export const HABIT_LIMIT = 20

export type IsoDay = string

/** A habit as the dashboard shows it. */
export type Habit = {
  id: string
  name: string
  isOutdoor: boolean
  /** Day of creation in Europe/Berlin — days before it count for nothing (EC-7). */
  createdOn: IsoDay
  completedDays: IsoDay[]
}

const berlinDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The calendar day in Europe/Berlin at the given moment (AC-9, EC-6). */
export function dayInBerlin(moment: Date | string): IsoDay {
  return berlinDay.format(typeof moment === 'string' ? new Date(moment) : moment)
}

function toUtc(day: IsoDay): Date {
  return new Date(`${day}T00:00:00Z`)
}

export function addDays(day: IsoDay, days: number): IsoDay {
  const date = toUtc(day)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Consecutive completed days up to today (AC-9). If today is still open the count runs up
 * to yesterday — the streak only breaks once a whole day has passed without completion.
 */
export function streak(completedDays: Iterable<IsoDay>, today: IsoDay): number {
  const done = new Set(completedDays)
  let day = done.has(today) ? today : addDays(today, -1)
  let count = 0
  while (done.has(day)) {
    count += 1
    day = addDays(day, -1)
  }
  return count
}

export type WeekCellState = 'erledigt' | 'verpasst' | 'heute_offen' | 'heute_erledigt' | 'ohne_wertung'

export type WeekCell = {
  day: IsoDay
  /** "Mo" … "So" */
  short: string
  /** "Montag" … "Sonntag" */
  long: string
  state: WeekCellState
}

const SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

/** Monday of the week that contains the day. */
export function mondayOf(day: IsoDay): IsoDay {
  const weekday = (toUtc(day).getUTCDay() + 6) % 7 // Monday = 0
  return addDays(day, -weekday)
}

/**
 * The current calendar week Mon–Sun (AC-10, EC-7). Future days and days before the habit
 * was created count for nothing; past days without completion are "verpasst".
 */
export function weekRow(
  completedDays: Iterable<IsoDay>,
  createdOn: IsoDay,
  today: IsoDay
): { cells: WeekCell[]; doneCount: number } {
  const done = new Set(completedDays)
  const monday = mondayOf(today)
  const cells = SHORT.map((short, index): WeekCell => {
    const day = addDays(monday, index)
    let state: WeekCellState
    if (day === today) state = done.has(day) ? 'heute_erledigt' : 'heute_offen'
    else if (day > today || day < createdOn) state = 'ohne_wertung'
    else state = done.has(day) ? 'erledigt' : 'verpasst'
    return { day, short, long: LONG[index], state }
  })
  const doneCount = cells.filter((c) => c.state === 'erledigt' || c.state === 'heute_erledigt').length
  return { cells, doneCount }
}

/** "x von y noch offen" for the page header (AC-1, AC-8). */
export function openCount(habits: { completedDays: Iterable<IsoDay> }[], today: IsoDay): { open: number; total: number } {
  const open = habits.filter((h) => !new Set(h.completedDays).has(today)).length
  return { open, total: habits.length }
}

export function openSummary({ open, total }: { open: number; total: number }): string {
  return open === 0 ? 'Alles erledigt' : `${open} von ${total} noch offen`
}

const longDate = new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })

/** "Sonntag, 20. Dezember" */
export function formatDay(day: IsoDay): string {
  return longDate.format(toUtc(day))
}

export type HabitResultCode = 'ok' | 'ungueltige_eingabe' | 'obergrenze_erreicht' | 'nicht_gefunden' | 'dienst_nicht_erreichbar'

export const HABIT_MESSAGES: Record<Exclude<HabitResultCode, 'ok'>, string> = {
  ungueltige_eingabe: 'Bitte prüfe deine Eingabe.',
  obergrenze_erreicht: `Maximal ${HABIT_LIMIT} Gewohnheiten`,
  nicht_gefunden: 'Diese Gewohnheit gibt es nicht mehr',
  dienst_nicht_erreichbar: 'Konnte nicht gespeichert werden, bitte erneut versuchen',
}

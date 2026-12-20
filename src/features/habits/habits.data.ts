import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { HabitInput, HabitUpdate } from './habits.schema'
import { dayInBerlin, type HabitResultCode, type IsoDay } from './habits.rules'

/**
 * Server-only data access for PROJ-3. Every call runs with the signed-in user's session,
 * so Row Level Security decides what is visible and changeable (AC-11). Database errors
 * become result codes here; nothing raw leaves this module.
 */

export type Habit = {
  id: string
  name: string
  isOutdoor: boolean
  /** Day of creation in Europe/Berlin — days before it count for nothing (EC-7). */
  createdOn: IsoDay
  completedDays: IsoDay[]
}

type HabitRow = {
  id: string
  name: string
  is_outdoor: boolean
  created_at: string
  habit_completions: { completed_on: string }[] | null
}

type DbError = { code?: string; message?: string } | null

/** Raised by the limit trigger (migration 20261221000001_habits.sql). */
const LIMIT_REACHED = 'HT001'
const CHECK_VIOLATION = '23514'
const FOREIGN_KEY_VIOLATION = '23503'
const UNIQUE_VIOLATION = '23505'
const RLS_VIOLATION = '42501'

export type ListResult = { ok: true; habits: Habit[] } | { ok: false }

/** All own habits in order of creation, each with all its completion days (AC-1). */
export async function listHabitsWithCompletions(): Promise<ListResult> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('habits')
      .select('id, name, is_outdoor, created_at, habit_completions(completed_on)')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
    if (error || !data) return { ok: false }
    return {
      ok: true,
      habits: (data as HabitRow[]).map((row) => ({
        id: row.id,
        name: row.name,
        isOutdoor: row.is_outdoor,
        createdOn: dayInBerlin(row.created_at),
        completedDays: (row.habit_completions ?? []).map((c) => c.completed_on),
      })),
    }
  } catch {
    return { ok: false }
  }
}

function writeError(error: DbError): HabitResultCode {
  switch (error?.code) {
    case LIMIT_REACHED:
      return 'obergrenze_erreicht'
    case CHECK_VIOLATION:
      return 'ungueltige_eingabe'
    case FOREIGN_KEY_VIOLATION:
    case RLS_VIOLATION:
      return 'nicht_gefunden'
    default:
      return 'dienst_nicht_erreichbar'
  }
}

/** Create a habit; the owner is set by the database (AC-3, AC-5, EC-4). */
export async function createHabit(input: HabitInput): Promise<HabitResultCode> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.from('habits').insert({ name: input.name, is_outdoor: input.isOutdoor })
    return error ? writeError(error) : 'ok'
  } catch {
    return 'dienst_nicht_erreichbar'
  }
}

/** Change name and outdoor flag only; completions stay untouched (AC-6, EC-5). */
export async function updateHabit(input: HabitUpdate): Promise<HabitResultCode> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('habits')
      .update({ name: input.name, is_outdoor: input.isOutdoor })
      .eq('id', input.id)
      .select('id')
    if (error) return writeError(error)
    return data && data.length > 0 ? 'ok' : 'nicht_gefunden'
  } catch {
    return 'dienst_nicht_erreichbar'
  }
}

/** Delete a habit; its completions go with it in the same statement (AC-7, EC-5). */
export async function deleteHabit(id: string): Promise<HabitResultCode> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('habits').delete().eq('id', id).select('id')
    if (error) return writeError(error)
    return data && data.length > 0 ? 'ok' : 'nicht_gefunden'
  } catch {
    return 'dienst_nicht_erreichbar'
  }
}

/**
 * Set today's completion to the target state (AC-8, EC-1, EC-5, EC-6). Idempotent: completing
 * twice or undoing twice is not an error. The day of a new completion is set by the database
 * (today in Europe/Berlin), never by the browser.
 */
export async function setCompletion(habitId: string, erledigt: boolean, now: Date = new Date()): Promise<HabitResultCode> {
  try {
    const supabase = await createClient()

    if (erledigt) {
      const { error } = await supabase.from('habit_completions').insert({ habit_id: habitId })
      if (!error || error.code === UNIQUE_VIOLATION) return 'ok'
      return writeError(error)
    }

    const { data, error } = await supabase
      .from('habit_completions')
      .delete()
      .eq('habit_id', habitId)
      .eq('completed_on', dayInBerlin(now))
      .select('habit_id')
    if (error) return writeError(error)
    if (data && data.length > 0) return 'ok'

    // Nothing to undo: fine if the habit still exists, otherwise it was deleted elsewhere.
    const { data: habit, error: lookupError } = await supabase.from('habits').select('id').eq('id', habitId).maybeSingle()
    if (lookupError) return 'dienst_nicht_erreichbar'
    return habit ? 'ok' : 'nicht_gefunden'
  } catch {
    return 'dienst_nicht_erreichbar'
  }
}

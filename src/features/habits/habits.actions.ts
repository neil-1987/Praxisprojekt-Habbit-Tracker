'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/features/auth/auth.data'
import { completionSchema, habitIdSchema, habitInputSchema, habitUpdateSchema } from './habits.schema'
import { HABIT_MESSAGES, type HabitResultCode } from './habits.rules'
import { createHabit, deleteHabit, setCompletion, updateHabit } from './habits.data'

export type HabitActionResult = {
  code: HabitResultCode
  message?: string
  fieldErrors?: { name?: string }
}

/** No valid session → nothing is changed, back to sign-in (PROJ-1 EC-3). */
async function requireUser(): Promise<void> {
  const user = await getCurrentUser()
  if (!user) redirect('/anmelden?grund=abgelaufen')
}

function result(code: HabitResultCode): HabitActionResult {
  // Every outcome except bad input can change what the list should show — rebuild "/".
  if (code !== 'ungueltige_eingabe') revalidatePath('/')
  return code === 'ok' ? { code } : { code, message: HABIT_MESSAGES[code] }
}

function invalid(issues: { path: PropertyKey[]; message: string }[]): HabitActionResult {
  const nameIssue = issues.find((issue) => issue.path[0] === 'name')
  return {
    code: 'ungueltige_eingabe',
    message: HABIT_MESSAGES.ungueltige_eingabe,
    fieldErrors: nameIssue ? { name: nameIssue.message } : undefined,
  }
}

/** Create a habit (AC-3, AC-4, AC-5, EC-4, EC-8). The server validates independently of the browser. */
export async function gewohnheitAnlegen(input: unknown): Promise<HabitActionResult> {
  await requireUser()
  const parsed = habitInputSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error.issues)
  return result(await createHabit(parsed.data))
}

/** Rename / change the outdoor flag (AC-4, AC-6, EC-5). */
export async function gewohnheitBearbeiten(input: unknown): Promise<HabitActionResult> {
  await requireUser()
  const parsed = habitUpdateSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error.issues)
  return result(await updateHabit(parsed.data))
}

/** Delete a habit with all its completions (AC-7, EC-5). */
export async function gewohnheitLoeschen(id: unknown): Promise<HabitActionResult> {
  await requireUser()
  const parsed = habitIdSchema.safeParse(id)
  if (!parsed.success) return invalid(parsed.error.issues)
  return result(await deleteHabit(parsed.data))
}

/** Set today's completion to the target state (AC-8, EC-1, EC-2, EC-5, EC-6). */
export async function erledigungSetzen(input: unknown): Promise<HabitActionResult> {
  await requireUser()
  const parsed = completionSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error.issues)
  return result(await setCompletion(parsed.data.habitId, parsed.data.erledigt))
}

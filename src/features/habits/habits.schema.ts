import { z } from 'zod'

export const HABIT_NAME_MAX = 50

/** Create and edit a habit (AC-3, AC-4, AC-6, EC-8). The name is trimmed before it is checked. */
export const habitInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Bitte gib einen Namen ein')
    .max(HABIT_NAME_MAX, `Höchstens ${HABIT_NAME_MAX} Zeichen`),
  isOutdoor: z.boolean(),
})

export const habitIdSchema = z.uuid()

export const habitUpdateSchema = habitInputSchema.extend({ id: habitIdSchema })

/** Check-off sends the target state, never "toggle" — repeats are harmless (EC-1). */
export const completionSchema = z.object({
  habitId: habitIdSchema,
  erledigt: z.boolean(),
})

export type HabitInput = z.output<typeof habitInputSchema>
export type HabitUpdate = z.output<typeof habitUpdateSchema>
export type CompletionInput = z.output<typeof completionSchema>

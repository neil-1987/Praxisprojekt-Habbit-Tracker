import { completionSchema, habitIdSchema, habitInputSchema, habitUpdateSchema } from './habits.schema'

const ID = '3f1c2b9e-6d4a-4c1e-9b7a-2e5f8d0c1a34'

describe('habitInputSchema (AC-3, AC-4, EC-8)', () => {
  it('accepts a name of 1 to 50 characters and trims the edges', () => {
    expect(habitInputSchema.parse({ name: ' Lesen ', isOutdoor: false })).toEqual({ name: 'Lesen', isOutdoor: false })
    expect(habitInputSchema.parse({ name: 'L', isOutdoor: true }).name).toBe('L')
    expect(habitInputSchema.parse({ name: 'x'.repeat(50), isOutdoor: false }).name).toHaveLength(50)
  })

  it('rejects an empty or whitespace-only name with a German message', () => {
    for (const name of ['', '   ']) {
      const result = habitInputSchema.safeParse({ name, isOutdoor: false })
      expect(result.success).toBe(false)
      expect(result.error?.issues[0].message).toBe('Bitte gib einen Namen ein')
    }
  })

  it('rejects more than 50 characters, counted after trimming', () => {
    const result = habitInputSchema.safeParse({ name: 'x'.repeat(51), isOutdoor: false })
    expect(result.error?.issues[0].message).toBe('Höchstens 50 Zeichen')
    expect(habitInputSchema.safeParse({ name: `  ${'x'.repeat(50)}  `, isOutdoor: false }).success).toBe(true)
  })

  it('requires the outdoor flag as a boolean', () => {
    expect(habitInputSchema.safeParse({ name: 'Lesen' }).success).toBe(false)
    expect(habitInputSchema.safeParse({ name: 'Lesen', isOutdoor: 'ja' }).success).toBe(false)
  })
})

describe('ids and completion', () => {
  it('accepts only UUIDs as habit id', () => {
    expect(habitIdSchema.safeParse(ID).success).toBe(true)
    expect(habitIdSchema.safeParse('1').success).toBe(false)
    expect(habitUpdateSchema.safeParse({ id: 'x', name: 'Lesen', isOutdoor: false }).success).toBe(false)
  })

  it('takes the target state, not a toggle (EC-1)', () => {
    expect(completionSchema.parse({ habitId: ID, erledigt: true })).toEqual({ habitId: ID, erledigt: true })
    expect(completionSchema.safeParse({ habitId: ID }).success).toBe(false)
  })
})

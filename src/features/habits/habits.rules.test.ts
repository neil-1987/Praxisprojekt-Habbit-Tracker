import { addDays, dayInBerlin, formatDay, mondayOf, openCount, openSummary, streak, weekRow } from './habits.rules'

// 2026-12-14 is a Monday.
const MO = '2026-12-14'
const DI = '2026-12-15'
const MI = '2026-12-16'
const DO = '2026-12-17'
const FR = '2026-12-18'

describe('dayInBerlin (AC-9, EC-6)', () => {
  it('switches the day at midnight in Berlin, not UTC', () => {
    // 23:59 Berlin (winter, UTC+1) = 22:59 UTC
    expect(dayInBerlin(new Date('2026-12-20T22:59:00Z'))).toBe('2026-12-20')
    // 00:01 Berlin = 23:01 UTC of the previous UTC day
    expect(dayInBerlin(new Date('2026-12-20T23:01:00Z'))).toBe('2026-12-21')
  })

  it('handles summer time (UTC+2)', () => {
    expect(dayInBerlin('2026-07-01T21:59:00Z')).toBe('2026-07-01')
    expect(dayInBerlin('2026-07-01T22:01:00Z')).toBe('2026-07-02')
  })
})

describe('addDays across daylight-saving changes', () => {
  it('moves exactly one calendar day in the nights of the clock change', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('streak (AC-9)', () => {
  it('Mo–Mi done, Do open → 3 on Thursday', () => {
    expect(streak([MO, DI, MI], DO)).toBe(3)
  })

  it('after checking Thursday → 4', () => {
    expect(streak([MO, DI, MI, DO], DO)).toBe(4)
  })

  it('Thursday left open → 0 on Friday', () => {
    expect(streak([MO, DI, MI], FR)).toBe(0)
  })

  it('a new habit starts at 0', () => {
    expect(streak([], DO)).toBe(0)
  })

  it('counts across the week boundary (EC-7)', () => {
    expect(streak(['2026-12-12', '2026-12-13', MO], MO)).toBe(3)
  })

  it('counts across the clock change', () => {
    expect(streak(['2026-03-28', '2026-03-29', '2026-03-30'], '2026-03-30')).toBe(3)
  })
})

describe('weekRow (AC-10, EC-7)', () => {
  it('shows Mon–Sun of the current week with done, missed, today and future', () => {
    const { cells, doneCount } = weekRow([MO, MI], '2026-12-01', DO)
    expect(cells.map((c) => c.short)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
    expect(cells.map((c) => c.state)).toEqual([
      'erledigt',
      'verpasst',
      'erledigt',
      'heute_offen',
      'ohne_wertung',
      'ohne_wertung',
      'ohne_wertung',
    ])
    expect(doneCount).toBe(2)
    expect(cells[3].long).toBe('Donnerstag')
  })

  it('counts today when it is done', () => {
    const { cells, doneCount } = weekRow([DO], MO, DO)
    expect(cells[3].state).toBe('heute_erledigt')
    expect(doneCount).toBe(1)
  })

  it('days before the habit was created count for nothing, not as missed', () => {
    const { cells } = weekRow([], MI, DO)
    expect(cells.slice(0, 3).map((c) => c.state)).toEqual(['ohne_wertung', 'ohne_wertung', 'verpasst'])
  })

  it('on a Sunday, Monday is six days back', () => {
    expect(mondayOf('2026-12-20')).toBe(MO)
    expect(mondayOf(MO)).toBe(MO)
  })
})

describe('open counter (AC-1, AC-8)', () => {
  it('counts habits not yet done today', () => {
    const counts = openCount([{ completedDays: [DO] }, { completedDays: [MI] }, { completedDays: [] }], DO)
    expect(counts).toEqual({ open: 2, total: 3 })
    expect(openSummary(counts)).toBe('2 von 3 noch offen')
  })

  it('says "Alles erledigt" when nothing is open', () => {
    expect(openSummary(openCount([{ completedDays: [DO] }], DO))).toBe('Alles erledigt')
  })
})

describe('formatDay', () => {
  it('writes the German long date', () => {
    expect(formatDay('2026-12-20')).toBe('Sonntag, 20. Dezember')
  })
})

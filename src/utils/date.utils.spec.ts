import { brDateToNumber, expandShortYear, isBrDate, todayBr } from './date.utils'

describe('date utils', () => {
  it('validates dd/mm/yyyy', () => {
    expect(isBrDate('05/11/2026')).toBe(true)
    expect(isBrDate('5/11/26')).toBe(false)
  })

  it('turns a date into a sortable number', () => {
    expect(brDateToNumber('05/11/2026')).toBe(20261105)
  })

  it('expands a two digit year', () => {
    expect(expandShortYear('05/11/26')).toBe('05/11/2026')
  })

  it('formats today', () => {
    expect(todayBr(new Date(2026, 0, 7))).toBe('07/01/2026')
  })
})

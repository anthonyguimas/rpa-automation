import { formatBrl, parseBrl, priceRoundness, toCents } from './money.utils'

describe('money utils', () => {
  it('converts to cents without floating point drift', () => {
    expect(toCents(0.1 + 0.2)).toBe(30)
    expect(toCents(23.45)).toBe(2345)
  })

  it('formats with decimal comma', () => {
    expect(formatBrl(1234.5)).toBe('1234,50')
  })

  it.each([
    ['R$ 1.234,56', 1234.56],
    ['12,34', 12.34],
    ['- R$ 0,21', 0.21],
    ['', 0],
  ])('parses %s', (text, expected) => {
    expect(parseBrl(text)).toBe(expected)
  })

  it.each([
    [23, 3],
    [23.5, 2],
    [23.9, 2],
    [23.4, 1],
    [23.47, 0],
  ])('rates roundness of %s', (value, expected) => {
    expect(priceRoundness(value)).toBe(expected)
  })
})

export function toCents(value: number): number {
  return Math.round(value * 100)
}

export function fromCents(cents: number): number {
  return cents / 100
}

export function formatBrl(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

export function parseBrl(text: string): number {
  const digits = text.replace(/[^\d,]/g, '').replace(',', '.')
  const value = Number.parseFloat(digits)

  return Number.isNaN(value) ? 0 : value
}

export function priceRoundness(value: number): number {
  const centsPart = toCents(value) % 100

  if (centsPart === 0) return 3
  if (centsPart === 50 || centsPart === 90) return 2
  if (centsPart % 10 === 0) return 1

  return 0
}

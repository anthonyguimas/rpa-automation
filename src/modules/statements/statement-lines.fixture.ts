import type { TextLine } from './statements.types'

export function line(page: number, y: number, cells: [number, string][]): TextLine {
  const sorted = cells.map(([x, text]) => ({ x, text }))

  return { page, y, cells: sorted, text: sorted.map((cell) => cell.text).join(' ') }
}

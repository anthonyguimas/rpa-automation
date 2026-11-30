export type CsvCell = string | number

export function toCsvLine(cells: CsvCell[]): string {
  return cells.map(escapeCell).join(';')
}

export function toCsvDocument(lines: string[]): string {
  return `﻿${lines.join('\n')}\n`
}

function escapeCell(cell: CsvCell): string {
  const text = String(cell)

  const needsQuotes = ['"', ';', '\n'].some((character) => text.includes(character))

  return needsQuotes ? `"${text.replaceAll('"', '""')}"` : text
}

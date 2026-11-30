import { expandShortYear } from '../../utils/date.utils'
import { parseBrl } from '../../utils/money.utils'
import type { RawEntry, TextLine } from './statements.types'

export function parseStoneStatement(lines: TextLine[]): RawEntry[] {
  const anchors = lines.filter(isAnchor)
  const descriptions = collectDescriptions(lines, anchors)

  return anchors.flatMap((anchor) => {
    const movement = cellBetween(anchor, 70, 110)
    const amount = cellBetween(anchor, 290, 355) ?? ''

    if (movement !== 'Entrada' || amount.startsWith('-')) return []

    const parts = descriptions.get(anchor) ?? []
    const typeIndex = parts.findIndex(isTransactionType)
    const payerParts = typeIndex > 0 ? parts.slice(0, typeIndex) : parts.slice(0, 1)
    const typeParts = typeIndex >= 0 ? parts.slice(typeIndex) : []

    return [
      {
        bank: 'stone' as const,
        date: expandShortYear(anchor.cells[0].text),
        amount: parseBrl(amount),
        description: typeParts.join(' '),
        payer: payerParts.join(' '),
      },
    ]
  })
}

function isAnchor(line: TextLine): boolean {
  const first = line.cells[0]

  return !!first && first.x < 70 && first.text.match(/^\d{2}\/\d{2}\/\d{2}$/) !== null
}

function isTransactionType(part: string): boolean {
  return (
    part.includes('|') ||
    ['Antecipa', 'Valor referente', 'Maestro'].some((prefix) => part.startsWith(prefix))
  )
}

function cellBetween(line: TextLine, minX: number, maxX: number): string | undefined {
  return line.cells.find((cell) => cell.x >= minX && cell.x < maxX)?.text
}

function collectDescriptions(lines: TextLine[], anchors: TextLine[]): Map<TextLine, string[]> {
  const descriptions = new Map<TextLine, string[]>()

  for (const line of lines) {
    const anchor = anchors
      .filter((candidate) => candidate.page === line.page && Math.abs(candidate.y - line.y) <= 22)
      .sort((a, b) => Math.abs(a.y - line.y) - Math.abs(b.y - line.y))[0]

    if (!anchor) continue

    const parts = line.cells
      .filter((cell) => cell.x >= 110 && cell.x < 290)
      .map((cell) => cell.text)

    if (parts.length) descriptions.set(anchor, [...(descriptions.get(anchor) ?? []), ...parts])
  }

  return descriptions
}

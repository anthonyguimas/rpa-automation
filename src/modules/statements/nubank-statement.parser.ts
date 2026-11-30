import type { RawEntry, TextLine } from './statements.types'

export function parseNubankStatement(lines: TextLine[]): RawEntry[] {
  const entries: (RawEntry & { extraPayerLines: string[] })[] = []
  let date = ''
  let inInflows = false
  let current: (typeof entries)[number] | undefined

  for (const line of lines) {
    const dayHeader = line.cells[0]?.text.match(/^(\d{2}) ([A-Z]{3}) (\d{4})$/)

    if (dayHeader) date = `${dayHeader[1]}/${monthNumber(dayHeader[2])}/${dayHeader[3]}`

    if (line.text.includes('Total de entradas') && date) {
      inInflows = true
      current = undefined
      continue
    }

    if (['Total de saídas', 'Saldo do dia'].some((label) => line.text.includes(label))) {
      inInflows = false
      current = undefined
      continue
    }

    if (!inInflows) continue

    const type = line.cells.find((cell) => cell.x >= 110 && cell.x < 250)
    const amount = line.cells.find(
      (cell) => cell.x >= 480 && cell.text.match(/^[\d.]+,\d{2}$/) !== null,
    )
    const counterparty = line.cells
      .filter((cell) => cell.x >= 250 && cell.x < 480)
      .map((cell) => cell.text)
      .join(' ')

    if (type && amount) {
      current = {
        bank: 'nubank',
        date,
        amount: Number(amount.text.replace(/\./g, '').replace(',', '.')),
        description: type.text,
        payer: counterparty,
        extraPayerLines: [],
      }
      entries.push(current)
    } else if (current && counterparty) {
      current.extraPayerLines.push(counterparty)
    }
  }

  return entries.map(({ extraPayerLines, ...entry }) => ({
    ...entry,
    payer: [entry.payer, ...extraPayerLines].join(' ').trim(),
  }))
}

function monthNumber(abbreviation: string): string {
  const months = [
    'JAN',
    'FEV',
    'MAR',
    'ABR',
    'MAI',
    'JUN',
    'JUL',
    'AGO',
    'SET',
    'OUT',
    'NOV',
    'DEZ',
  ]

  return String(months.indexOf(abbreviation) + 1).padStart(2, '0')
}

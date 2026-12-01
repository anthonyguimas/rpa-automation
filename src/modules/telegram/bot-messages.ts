import { formatBrl } from '../../utils/money.utils'
import { describeItems } from '../planning/plan-report'
import type { PlannedSale } from '../planning/planning.types'
import type { StatementReading } from '../statements/statements.types'

export type BotAction =
  | { name: 'plan'; overwrite: boolean }
  | { name: 'approve' | 'discard' | 'not-duplicate'; saleId: string }
  | { name: 'launch-preview' }
  | { name: 'launch'; count: number }
  | { name: 'nfce-preview' }
  | { name: 'nfce'; count: number; sendEmail: boolean }

export function encodeAction(action: BotAction): string {
  switch (action.name) {
    case 'plan':
      return action.overwrite ? 'plan:overwrite' : 'plan'
    case 'approve':
    case 'discard':
    case 'not-duplicate':
      return `${action.name}:${action.saleId}`
    case 'launch':
      return `launch:${action.count}`
    case 'nfce':
      return `nfce:${action.count}:${action.sendEmail ? 'email' : 'no-email'}`
    default:
      return action.name
  }
}

export function parseAction(data: string): BotAction | undefined {
  const [name, argument = '', extra] = data.split(':')

  switch (name) {
    case 'plan':
      return { name, overwrite: argument === 'overwrite' }
    case 'approve':
    case 'discard':
    case 'not-duplicate':
      return argument ? { name, saleId: argument } : undefined
    case 'launch-preview':
    case 'nfce-preview':
      return { name }
    case 'launch':
      return isCount(argument) ? { name, count: Number(argument) } : undefined
    case 'nfce':
      return isCount(argument)
        ? { name, count: Number(argument), sendEmail: extra === 'email' }
        : undefined
    default:
      return undefined
  }
}

export function button(text: string, action: BotAction) {
  return { text, callback_data: encodeAction(action) }
}

export function parseAmountInput(text: string): number | undefined {
  const cleaned = text.replace(/r\$/i, '').trim()

  if (cleaned.match(/^\d+(\.\d{3})*,\d{1,2}$|^\d+$/) !== null) {
    return Number(cleaned.replaceAll('.', '').replace(',', '.'))
  }

  if (cleaned.match(/^\d+\.\d{1,2}$/) !== null) return Number(cleaned)

  return undefined
}

export function saleIdFromReview(text: string | undefined): string | undefined {
  return text?.match(/^id: (\S+)$/m)?.[1]
}

export function describeSale(sale: PlannedSale): string {
  const status = { ok: 'OK', check: 'CONFERIR', review: 'REVISAR' }[sale.status]

  return [
    `${status} · ${sale.date} · ${sale.origin}`,
    sale.payer ? `Pagador: ${sale.payer}` : '',
    `Recebido R$ ${formatBrl(sale.receivedAmount)} → venda R$ ${formatBrl(sale.saleAmount)} · ${sale.paymentMethod}`,
    `Produtos: ${describeItems(sale.items)}`,
    sale.notes ? `Obs.: ${sale.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export function reviewMessage(sale: PlannedSale, problem?: string): string {
  const lines = [describeSale(sale)]

  if (problem) lines.push(problem)

  lines.push(
    '',
    'Para mudar o valor da venda, responda esta mensagem com o valor certo (ex.: 52,90).',
    `id: ${sale.id}`,
  )

  return lines.join('\n')
}

export function describeInbox(readings: StatementReading[]): string {
  const bankName = { stone: 'Stone', nubank: 'Nubank' }

  return [
    'Extratos recebidos:',
    ...readings.map(
      (reading) =>
        `• ${reading.name}: ${bankName[reading.bank]}, ${reading.entries.length} entradas`,
    ),
    '',
    'Mande os outros extratos ou gere o plano.',
  ].join('\n')
}

export function describePlan(sales: PlannedSale[], ignoredCount?: number): string {
  const countByStatus = (status: PlannedSale['status']) =>
    sales.filter((sale) => sale.status === status).length

  return [
    `Plano: ${sales.length} vendas · R$ ${formatBrl(totalOf(sales))}`,
    `OK: ${countByStatus('ok')} · Conferir: ${countByStatus('check')} · Revisar: ${countByStatus('review')}`,
    ignoredCount === undefined ? '' : `Fora do plano (não é venda): ${ignoredCount} entradas`,
  ]
    .filter(Boolean)
    .join('\n')
}

export function totalOf(sales: { saleAmount: number }[]): number {
  return sales.reduce((sum, sale) => sum + sale.saleAmount, 0)
}

export function splitMessage(text: string, limit = 4000): string[] {
  const chunks: string[] = []
  let current = ''

  for (const line of text.split('\n')) {
    const candidate = current ? `${current}\n${line}` : line

    if (candidate.length <= limit) {
      current = candidate
      continue
    }

    if (current) chunks.push(current)

    current = line.slice(0, limit)
  }

  if (current) chunks.push(current)

  return chunks
}

function isCount(text: string): boolean {
  return text.match(/^\d+$/) !== null
}

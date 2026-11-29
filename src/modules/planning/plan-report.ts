import { toCsvDocument, toCsvLine } from '../../utils/csv.utils'
import { formatBrl } from '../../utils/money.utils'
import type { StatementEntry } from '../statements/statements.types'
import type { PlannedItem, PlannedSale, PlannedSaleStatus } from './planning.types'

export function renderPlanReport(sales: PlannedSale[], ignoredEntries: StatementEntry[]): string {
  return toCsvDocument([
    toCsvLine([
      '#',
      'Status',
      'Data',
      'Origem',
      'Recebido',
      'Valor da venda',
      'Forma',
      'Produtos',
      'Observação',
      'Id',
    ]),
    ...sales.map((sale, index) =>
      toCsvLine([
        index + 1,
        statusLabel(sale.status),
        sale.date,
        sale.origin,
        formatBrl(sale.receivedAmount),
        formatBrl(sale.saleAmount),
        sale.paymentMethod,
        describeItems(sale.items),
        sale.notes,
        sale.id,
      ]),
    ),
    '',
    'Fora do plano (não é venda)',
    toCsvLine(['Data', 'Banco', 'Pagador', 'Valor', 'Motivo']),
    ...ignoredEntries.map((entry) =>
      toCsvLine([entry.date, entry.bank, entry.payer, formatBrl(entry.amount), entry.reason]),
    ),
  ])
}

export function describeItems(items: PlannedItem[]): string {
  if (!items.length) return '—'

  return items
    .map((item) => `${item.quantity}× ${item.product} a ${formatBrl(item.unitPrice)}`)
    .join(' + ')
}

function statusLabel(status: PlannedSaleStatus): string {
  return { ok: 'OK', check: 'CONFERIR', review: 'REVISAR' }[status]
}

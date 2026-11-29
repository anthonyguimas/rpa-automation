import { createHash } from 'node:crypto'
import { brDateToNumber } from '../../utils/date.utils'
import { formatBrl } from '../../utils/money.utils'
import type { StatementEntry } from '../statements/statements.types'
import type { FeeSettings } from './fee-settings.repository'
import { estimateGrossAmount, type FeeTier } from './gross-amount'
import type { PlannedSale, PlannedSaleStatus } from './planning.types'
import type { SaleComposer } from './sale-composer'

export interface SalePlan {
  sales: PlannedSale[]
  ignoredEntries: StatementEntry[]
}

export class SalePlannerService {
  constructor(
    private readonly composer: SaleComposer,
    private readonly fees: FeeSettings,
  ) {}

  plan(entries: StatementEntry[]): SalePlan {
    const sorted = [...entries].sort((a, b) => brDateToNumber(a.date) - brDateToNumber(b.date))
    const occurrencesById = new Map<string, number>()
    const sales: PlannedSale[] = []
    const ignoredEntries: StatementEntry[] = []

    for (const entry of sorted) {
      if (entry.decision === 'ignore') {
        ignoredEntries.push(entry)
        continue
      }

      const baseId = `${entry.bank}-${brDateToNumber(entry.date)}-${this.fingerprint(entry)}`
      const occurrence = (occurrencesById.get(baseId) ?? 0) + 1

      occurrencesById.set(baseId, occurrence)
      sales.push(this.planEntry(entry, `${baseId}-${occurrence}`))
    }

    return { sales, ignoredEntries }
  }

  private planEntry(entry: StatementEntry, id: string): PlannedSale {
    const notes: string[] = []
    let status: PlannedSaleStatus = entry.decision === 'review' ? 'review' : 'ok'
    let saleAmount = entry.amount
    let paymentMethod = entry.paymentMethod

    if (entry.decision === 'review') notes.push(entry.reason)

    const feeTiers = this.feeTiersFor(entry)

    if (feeTiers) {
      const estimate = estimateGrossAmount(entry.amount, feeTiers, this.composer)

      if (!estimate) {
        status = 'review'
        notes.push('não achei o valor cheio pelas taxas conhecidas')
      } else {
        saleAmount = estimate.best.grossAmount
        paymentMethod = estimate.best.tier.paymentMethod
        notes.push(
          `valor cheio pela taxa de ${estimate.best.tier.label} (recebido ${formatBrl(entry.amount)})`,
        )

        if (!estimate.isConfirmed) {
          if (status === 'ok') status = 'check'

          const alternatives = estimate.alternatives
            .map(
              (alternative) => `${formatBrl(alternative.grossAmount)} (${alternative.tier.label})`,
            )
            .join(' ou ')

          notes.push(
            `valor cheio estimado${alternatives ? `; também pode ser ${alternatives}` : ''}`,
          )
        }
      }
    }

    const composition = this.composer.compose(saleAmount)

    if (!composition) {
      status = 'review'
      notes.push('nenhum padrão de venda fecha o valor dentro das regras')
    } else if (composition.priceAdjustment > 0) {
      notes.push(`preço da linha ajustado em R$ ${formatBrl(composition.priceAdjustment)} no total`)
    }

    return {
      id,
      date: entry.date,
      origin: this.originLabel(entry),
      payer: entry.payer,
      receivedAmount: entry.amount,
      saleAmount,
      paymentMethod,
      items: composition?.items ?? [],
      priceAdjustment: composition?.priceAdjustment ?? 0,
      status,
      notes: notes.join('; '),
    }
  }

  private fingerprint(entry: StatementEntry): string {
    return createHash('sha256')
      .update(`${entry.amount}|${entry.payer}|${entry.description}`)
      .digest('hex')
      .slice(0, 8)
  }

  private originLabel(entry: StatementEntry): string {
    switch (entry.kind) {
      case 'card':
        return 'Stone: cartão'
      case 'meal-voucher':
        return 'Stone: vale-refeição'
      case 'pix-terminal':
        return 'Stone: Pix na maquininha'
      case 'pix-transfer':
        return 'Stone: Pix direto'
      case 'ifood':
        return 'iFood'
      case 'account-credit':
        return 'Nubank: Crédito em conta'
      default:
        return `${entry.bank}: ${entry.description}`
    }
  }

  private feeTiersFor(entry: StatementEntry): FeeTier[] | undefined {
    if (entry.kind === 'meal-voucher') return this.fees.mealVoucherFeeTiers
    if (entry.kind !== 'card') return undefined

    return entry.paymentMethod === 'Débito'
      ? this.fees.cardFeeTiers.filter((tier) => tier.paymentMethod === 'Débito')
      : this.fees.cardFeeTiers
  }
}

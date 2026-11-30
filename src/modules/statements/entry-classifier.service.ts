import { normalizeText } from '../../utils/text.utils'
import type {
  EntryDecision,
  EntryKind,
  PaymentMethod,
  RawEntry,
  StatementEntry,
} from './statements.types'

interface Classification {
  kind: EntryKind
  decision: EntryDecision
  paymentMethod: PaymentMethod
  reason: string
}

export class EntryClassifierService {
  private readonly ownPayers: string[]

  constructor(ownPayers: string[]) {
    this.ownPayers = ownPayers.map(normalizeText)
  }

  classify(entry: RawEntry): StatementEntry {
    const classification =
      entry.bank === 'stone' ? this.classifyStone(entry) : this.classifyNubank(entry)

    return { ...entry, ...classification }
  }

  private classifyStone(entry: RawEntry): Classification {
    const payer = normalizeText(entry.payer)
    const description = normalizeText(entry.description)

    if (['recebimento vendas', 'recebimento de vendas'].some((label) => payer.startsWith(label))) {
      return {
        kind: 'card',
        decision: 'sale',
        paymentMethod: description.includes('debito') ? 'Débito' : 'Crédito',
        reason: 'cartão na maquininha (valor já sem a taxa da Stone)',
      }
    }

    if (description.includes('pix | maquininha')) {
      return {
        kind: 'pix-terminal',
        decision: 'sale',
        paymentMethod: 'Pix',
        reason: 'Pix na maquininha',
      }
    }

    if (description.includes('transferencia | pix')) {
      return this.isOwnPayer(entry.payer)
        ? this.ownTransfer()
        : {
            kind: 'pix-transfer',
            decision: 'sale',
            paymentMethod: 'Pix',
            reason: 'Pix direto para a conta',
          }
    }

    if (
      ['pluxee', 'sodexo', 'alelo', 'ticket', 'vr benef'].some((issuer) => payer.includes(issuer))
    ) {
      return entry.amount < 1
        ? {
            kind: 'validation-deposit',
            decision: 'ignore',
            paymentMethod: 'Crédito',
            reason: 'depósito de validação da operadora do vale',
          }
        : {
            kind: 'meal-voucher',
            decision: 'sale',
            paymentMethod: 'Crédito',
            reason: 'vale-refeição (valor já sem a taxa da operadora)',
          }
    }

    return this.unknown()
  }

  private classifyNubank(entry: RawEntry): Classification {
    const description = normalizeText(entry.description)

    if (normalizeText(entry.payer).includes('ifood')) {
      return {
        kind: 'ifood',
        decision: 'sale',
        paymentMethod: 'Crédito',
        reason: 'repasse do iFood',
      }
    }

    if (description.includes('credito em conta')) {
      return {
        kind: 'account-credit',
        decision: 'sale',
        paymentMethod: 'Pix',
        reason: 'crédito em conta',
      }
    }

    if (this.isOwnPayer(entry.payer)) return this.ownTransfer()

    if (['emprestimo', 'rendimento', 'resgate'].some((word) => description.includes(word))) {
      return { kind: 'not-a-sale', decision: 'ignore', paymentMethod: 'Pix', reason: 'não é venda' }
    }

    return this.unknown()
  }

  private isOwnPayer(payer: string): boolean {
    const normalized = normalizeText(payer)

    return this.ownPayers.some((ownPayer) => normalized.includes(ownPayer))
  }

  private ownTransfer(): Classification {
    return {
      kind: 'own-transfer',
      decision: 'ignore',
      paymentMethod: 'Pix',
      reason: 'transferência da própria dona',
    }
  }

  private unknown(): Classification {
    return {
      kind: 'unknown',
      decision: 'review',
      paymentMethod: 'Pix',
      reason: 'tipo de entrada desconhecido',
    }
  }
}

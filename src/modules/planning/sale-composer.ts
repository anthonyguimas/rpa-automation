import { DEFAULT_COMPOSITION_RULES } from '../../consts'
import { fromCents, toCents } from '../../utils/money.utils'
import type { Product, ProductCategory } from '../catalog/catalog.types'
import type { Composition, PlannedItem } from './planning.types'

export interface CompositionRules {
  maxPriceAdjustment: number
  maxQuantity: Record<ProductCategory, number>
  allowedPairs: [ProductCategory, ProductCategory][]
  maxComboComplementQuantity: number
  comboThreshold?: number
}

interface Candidate {
  items: PlannedItem[]
  adjustmentCents: number
  totalQuantity: number
}

export class SaleComposer {
  constructor(
    private readonly catalog: Product[],
    private readonly rules: CompositionRules = DEFAULT_COMPOSITION_RULES,
  ) {}

  compose(amount: number): Composition | undefined {
    const targetCents = toCents(amount)

    if (targetCents <= 0) return undefined

    const isComboSale = targetCents >= toCents(this.comboThreshold())
    const products = isComboSale
      ? this.catalog
      : this.catalog.filter((product) => product.category !== 'combo')
    const canLead = (category: ProductCategory) => !isComboSale || category === 'combo'

    const bestSingle = pickBest(this.singleLineCandidates(products, targetCents, canLead))

    if (bestSingle && bestSingle.adjustmentCents === 0) return toComposition(bestSingle)

    const best = bestSingle ?? pickBest(this.twoLineCandidates(products, targetCents, canLead))

    return best ? toComposition(best) : undefined
  }

  private comboThreshold(): number {
    if (this.rules.comboThreshold !== undefined) return this.rules.comboThreshold

    const comboPrices = this.catalog.filter((p) => p.category === 'combo').map((p) => p.price)

    return comboPrices.length ? Math.min(...comboPrices) : Number.POSITIVE_INFINITY
  }

  private singleLineCandidates(
    products: Product[],
    targetCents: number,
    canLead: (category: ProductCategory) => boolean,
  ): Candidate[] {
    const candidates: Candidate[] = []

    for (const product of products.filter((p) => canLead(p.category))) {
      for (let quantity = 1; quantity <= this.rules.maxQuantity[product.category]; quantity++) {
        const item = this.lineFor(product, quantity, targetCents)

        if (item) candidates.push(toCandidate([item]))
      }
    }

    return candidates
  }

  private twoLineCandidates(
    products: Product[],
    targetCents: number,
    canLead: (category: ProductCategory) => boolean,
  ): Candidate[] {
    const candidates: Candidate[] = []

    for (const [leadCategory, complementCategory] of this.rules.allowedPairs) {
      if (!canLead(leadCategory)) continue

      const maxComplement =
        leadCategory === 'combo'
          ? this.rules.maxComboComplementQuantity
          : this.rules.maxQuantity[complementCategory]

      for (const lead of products.filter((p) => p.category === leadCategory)) {
        for (
          let leadQuantity = 1;
          leadQuantity <= this.rules.maxQuantity[leadCategory];
          leadQuantity++
        ) {
          const remainingCents = targetCents - toCents(lead.price) * leadQuantity

          if (remainingCents <= 0) break

          const complements = products.filter(
            (p) => p.category === complementCategory && p.id !== lead.id,
          )

          for (const complement of complements) {
            for (let quantity = 1; quantity <= maxComplement; quantity++) {
              const complementItem = this.lineFor(complement, quantity, remainingCents)

              if (complementItem) {
                candidates.push(toCandidate([listPriceItem(lead, leadQuantity), complementItem]))
              }
            }
          }
        }
      }
    }

    return candidates
  }

  private lineFor(product: Product, quantity: number, lineCents: number): PlannedItem | undefined {
    if (lineCents % quantity !== 0) return undefined

    const unitCents = lineCents / quantity
    const adjustmentCents = Math.abs(unitCents - toCents(product.price)) * quantity

    if (adjustmentCents > toCents(this.rules.maxPriceAdjustment)) return undefined

    return { ...listPriceItem(product, quantity), unitPrice: fromCents(unitCents) }
  }
}

function listPriceItem(product: Product, quantity: number): PlannedItem {
  return {
    productId: product.id,
    product: product.name,
    quantity,
    unitPrice: product.price,
    listPrice: product.price,
  }
}

function toCandidate(items: PlannedItem[]): Candidate {
  return {
    items,
    adjustmentCents: items.reduce(
      (sum, item) =>
        sum + Math.abs(toCents(item.unitPrice) - toCents(item.listPrice)) * item.quantity,
      0,
    ),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
  }
}

function pickBest(candidates: Candidate[]): Candidate | undefined {
  const needsAdjustment = (candidate: Candidate) => (candidate.adjustmentCents === 0 ? 0 : 1)

  return [...candidates].sort(
    (a, b) =>
      needsAdjustment(a) - needsAdjustment(b) ||
      (needsAdjustment(a) ? a.totalQuantity - b.totalQuantity : 0) ||
      a.adjustmentCents - b.adjustmentCents ||
      a.totalQuantity - b.totalQuantity,
  )[0]
}

function toComposition(candidate: Candidate): Composition {
  return { items: candidate.items, priceAdjustment: fromCents(candidate.adjustmentCents) }
}

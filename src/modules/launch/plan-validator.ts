import { isBrDate } from '../../utils/date.utils'
import { formatBrl, toCents } from '../../utils/money.utils'
import type { Product } from '../catalog/catalog.types'
import type { PlannedSale } from '../planning/planning.types'
import type { PaymentMethod } from '../statements/statements.types'

export class PlanValidator {
  private readonly productsById: Map<string, Product>

  constructor(catalog: Product[]) {
    this.productsById = new Map(catalog.map((product) => [product.id, product]))
  }

  validate(sale: PlannedSale): string[] {
    return [...this.validateHeader(sale), ...this.validateItems(sale), ...this.validateTotal(sale)]
  }

  private validateHeader(sale: PlannedSale): string[] {
    const errors: string[] = []

    if (!isBrDate(sale.date)) errors.push(`data inválida "${sale.date}"`)

    if (!(['Pix', 'Crédito', 'Débito'] satisfies PaymentMethod[]).includes(sale.paymentMethod)) {
      errors.push(`forma de pagamento inválida "${sale.paymentMethod}"`)
    }

    if (!(sale.saleAmount > 0)) errors.push('valor da venda inválido')
    if (!sale.items.length) errors.push('sem itens')

    return errors
  }

  private validateItems(sale: PlannedSale): string[] {
    return sale.items.flatMap((item) => {
      const errors: string[] = []
      const product = this.productsById.get(item.productId)

      if (!product)
        errors.push(`produto id ${item.productId} (${item.product}) não está no catálogo`)
      else if (product.name !== item.product) {
        errors.push(`id ${item.productId} é "${product.name}", não "${item.product}"`)
      }

      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        errors.push(`quantidade inválida em ${item.product}`)
      }

      if (!(item.unitPrice > 0)) errors.push(`preço inválido em ${item.product}`)

      return errors
    })
  }

  private validateTotal(sale: PlannedSale): string[] {
    if (!sale.items.length) return []

    const itemsCents = sale.items.reduce(
      (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
      0,
    )

    return itemsCents === toCents(sale.saleAmount)
      ? []
      : [
          `itens somam ${formatBrl(itemsCents / 100)}, valor da venda é ${formatBrl(sale.saleAmount)}`,
        ]
  }
}

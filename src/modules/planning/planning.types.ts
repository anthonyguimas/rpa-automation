import type { PaymentMethod } from '../statements/statements.types'

export interface PlannedItem {
  productId: string
  product: string
  quantity: number
  unitPrice: number
  listPrice: number
}

export interface Composition {
  items: PlannedItem[]
  priceAdjustment: number
}

export type PlannedSaleStatus = 'ok' | 'check' | 'review'

export interface PlannedSale {
  id: string
  date: string
  origin: string
  payer: string
  receivedAmount: number
  saleAmount: number
  paymentMethod: PaymentMethod
  items: PlannedItem[]
  priceAdjustment: number
  status: PlannedSaleStatus
  notes: string
  duplicateChecked?: boolean
}

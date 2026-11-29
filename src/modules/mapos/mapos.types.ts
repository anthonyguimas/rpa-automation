import type { PaymentMethod } from '../statements/statements.types'

export interface MaposCredentials {
  email: string
  password: string
}

export interface MaposParty {
  id: string
  name: string
}

export interface MaposSession {
  seller: MaposParty
  customer: MaposParty
}

export interface SaleItemInput {
  productId: string
  product: string
  quantity: number
  unitPrice: number
}

export interface SaleInput {
  date: string
  amount: number
  paymentMethod: PaymentMethod
  items: SaleItemInput[]
}

export interface RegisteredSale {
  saleId: string
  saleNumber: string
  total: number
}

export interface SaleListingRow {
  saleId: string
  saleNumber: number
  hasNfce: boolean
}

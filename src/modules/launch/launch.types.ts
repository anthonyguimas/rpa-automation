export interface NfceRecord {
  danfeUrl: string
  issuedAt: string
  emailedTo?: string
}

export interface LaunchedSale {
  saleId: string
  saleNumber: string
  date: string
  amount: number
  paymentMethod: string
  launchedAt: string
  nfce?: NfceRecord
}

export type LaunchRegistry = Record<string, LaunchedSale>

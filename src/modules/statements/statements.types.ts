export type PaymentMethod = 'Pix' | 'Crédito' | 'Débito'

export type Bank = 'stone' | 'nubank'

export interface TextLine {
  page: number
  y: number
  cells: { x: number; text: string }[]
  text: string
}

export interface RawEntry {
  bank: Bank
  date: string
  amount: number
  description: string
  payer: string
}

export type EntryKind =
  | 'card'
  | 'meal-voucher'
  | 'pix-terminal'
  | 'pix-transfer'
  | 'ifood'
  | 'account-credit'
  | 'own-transfer'
  | 'validation-deposit'
  | 'not-a-sale'
  | 'unknown'

export type EntryDecision = 'sale' | 'review' | 'ignore'

export interface StatementEntry extends RawEntry {
  kind: EntryKind
  decision: EntryDecision
  paymentMethod: PaymentMethod
  reason: string
}

export interface StatementFile {
  name: string
  data: Uint8Array
}

export interface StatementReading {
  name: string
  bank: Bank
  entries: StatementEntry[]
}

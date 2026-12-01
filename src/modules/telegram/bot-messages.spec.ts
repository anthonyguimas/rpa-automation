import type { PlannedSale } from '../planning/planning.types'
import {
  type BotAction,
  encodeAction,
  parseAction,
  parseAmountInput,
  reviewMessage,
  saleIdFromReview,
  splitMessage,
} from './bot-messages'

describe('bot messages', () => {
  it('round-trips every button action within the Telegram 64-byte limit', () => {
    const actions: BotAction[] = [
      { name: 'plan', overwrite: false },
      { name: 'plan', overwrite: true },
      { name: 'approve', saleId: 'nubank-20261130-abcdef12-12' },
      { name: 'discard', saleId: 'stone-20261101-0123abcd-1' },
      { name: 'not-duplicate', saleId: 'stone-20261101-0123abcd-1' },
      { name: 'launch-preview' },
      { name: 'launch', count: 42 },
      { name: 'nfce-preview' },
      { name: 'nfce', count: 7, sendEmail: true },
      { name: 'nfce', count: 7, sendEmail: false },
    ]

    for (const action of actions) {
      const data = encodeAction(action)

      expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64)
      expect(parseAction(data)).toEqual(action)
    }
  })

  it('rejects unknown or malformed buttons', () => {
    expect(parseAction('delete-everything')).toBeUndefined()
    expect(parseAction('launch:abc')).toBeUndefined()
    expect(parseAction('approve:')).toBeUndefined()
  })

  it('reads typed amounts in Brazilian and plain formats', () => {
    expect(parseAmountInput('52,90')).toBe(52.9)
    expect(parseAmountInput('R$ 1.234,50')).toBe(1234.5)
    expect(parseAmountInput('52.90')).toBe(52.9)
    expect(parseAmountInput('100')).toBe(100)
    expect(parseAmountInput('cinquenta')).toBeUndefined()
    expect(parseAmountInput('1.234')).toBeUndefined()
  })

  it('finds the sale id in a review message being replied to', () => {
    const sale: PlannedSale = {
      id: 'stone-20261101-0123abcd-1',
      date: '01/11/2026',
      origin: 'Stone: cartão',
      payer: '',
      receivedAmount: 48.3,
      saleAmount: 50,
      paymentMethod: 'Crédito',
      items: [],
      priceAdjustment: 0,
      status: 'review',
      notes: '',
    }

    expect(saleIdFromReview(reviewMessage(sale, 'Com erro: sem itens'))).toBe(sale.id)
    expect(saleIdFromReview('Plano: 3 vendas')).toBeUndefined()
  })

  it('splits long text on line breaks', () => {
    const chunks = splitMessage(['a'.repeat(6), 'b'.repeat(6), 'c'.repeat(6)].join('\n'), 13)

    expect(chunks).toEqual(['aaaaaa\nbbbbbb', 'cccccc'])
  })
})

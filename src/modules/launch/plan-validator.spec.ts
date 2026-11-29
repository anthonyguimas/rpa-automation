import type { PlannedSale } from '../planning/planning.types'
import { PlanValidator } from './plan-validator'

describe('PlanValidator', () => {
  const validator = new PlanValidator([{ id: '10', name: 'Lunch', price: 23, category: 'dish' }])

  const sale = (overrides: Partial<PlannedSale> = {}): PlannedSale => ({
    id: 'stone-20261101-001',
    date: '01/11/2026',
    origin: 'Stone: Pix direto',
    payer: 'John',
    receivedAmount: 23,
    saleAmount: 23,
    paymentMethod: 'Pix',
    items: [{ productId: '10', product: 'Lunch', quantity: 1, unitPrice: 23, listPrice: 23 }],
    priceAdjustment: 0,
    status: 'ok',
    notes: '',
    ...overrides,
  })

  it('accepts a consistent sale', () => {
    expect(validator.validate(sale())).toEqual([])
  })

  it('rejects items that do not add up to the sale amount', () => {
    expect(validator.validate(sale({ saleAmount: 23.5 }))).toEqual([
      'itens somam 23,00, valor da venda é 23,50',
    ])
  })

  it('rejects a product id that belongs to another product', () => {
    const items = [{ productId: '10', product: 'Cake', quantity: 1, unitPrice: 23, listPrice: 23 }]

    expect(validator.validate(sale({ items }))).toEqual(['id 10 é "Lunch", não "Cake"'])
  })

  it('rejects unknown products, invalid dates and payment methods', () => {
    const items = [{ productId: '99', product: 'Ghost', quantity: 0, unitPrice: 23, listPrice: 23 }]
    const errors = validator.validate(
      sale({ date: '1/11/26', paymentMethod: 'Cartão' as PlannedSale['paymentMethod'], items }),
    )

    expect(errors).toEqual([
      'data inválida "1/11/26"',
      'forma de pagamento inválida "Cartão"',
      'produto id 99 (Ghost) não está no catálogo',
      'quantidade inválida em Ghost',
      'itens somam 0,00, valor da venda é 23,00',
    ])
  })
})

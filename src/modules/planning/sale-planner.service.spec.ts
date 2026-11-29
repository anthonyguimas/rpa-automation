import type { StatementEntry } from '../statements/statements.types'
import { SaleComposer } from './sale-composer'
import { SalePlannerService } from './sale-planner.service'

describe('SalePlannerService', () => {
  const planner = new SalePlannerService(
    new SaleComposer([
      { id: 'water', name: 'Water', price: 3.5, category: 'drink' },
      { id: 'lunch', name: 'Lunch', price: 23, category: 'dish' },
    ]),
    {
      cardFeeTiers: [{ label: 'credit', rate: 0.04, paymentMethod: 'Crédito' }],
      mealVoucherFeeTiers: [],
    },
  )

  const pix = (amount: number, payer: string): StatementEntry => ({
    bank: 'stone',
    date: '10/11/2026',
    amount,
    payer,
    description: 'Pix | Maquininha',
    kind: 'pix-terminal',
    decision: 'sale',
    paymentMethod: 'Pix',
    reason: 'Pix na maquininha',
  })

  it('keeps sale ids stable when another entry appears on the same day', () => {
    const before = planner.plan([pix(23, 'John'), pix(46, 'Mary')]).sales
    const after = planner.plan([pix(3.5, 'Ann'), pix(23, 'John'), pix(46, 'Mary')]).sales

    const idOf = (sales: typeof before, amount: number) =>
      sales.find((sale) => sale.saleAmount === amount)?.id

    expect(idOf(after, 23)).toBe(idOf(before, 23))
    expect(idOf(after, 46)).toBe(idOf(before, 46))
  })

  it('numbers identical entries of the same day', () => {
    const ids = planner.plan([pix(23, 'John'), pix(23, 'John')]).sales.map((sale) => sale.id)

    expect(ids[0]).toMatch(/^stone-20261110-[0-9a-f]{8}-1$/)
    expect(ids[1]).toBe(ids[0].replace(/-1$/, '-2'))
  })

  it('rebuilds the gross amount of card receipts and composes the sale', () => {
    const card: StatementEntry = {
      ...pix(22.08, 'Recebimento vendas'),
      description: 'Antecipação',
      kind: 'card',
      paymentMethod: 'Crédito',
    }
    const [sale] = planner.plan([card]).sales

    expect(sale.saleAmount).toBe(23)
    expect(sale.items).toEqual([
      { productId: 'lunch', product: 'Lunch', quantity: 1, unitPrice: 23, listPrice: 23 },
    ])
    expect(sale.status).toBe('ok')
  })
})

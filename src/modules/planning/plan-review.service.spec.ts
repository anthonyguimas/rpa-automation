import { AppError } from '../../common/errors'
import { LaunchRegistryRepository } from '../launch/launch-registry.repository'
import { MemoryDocumentStore } from '../storage/memory-document.store'
import { PlanRepository } from './plan.repository'
import { PlanReviewService } from './plan-review.service'
import type { PlannedSale } from './planning.types'
import { SaleComposer } from './sale-composer'

describe('PlanReviewService', () => {
  const catalog = [{ id: '10', name: 'Lunch', price: 23, category: 'dish' as const }]

  const plannedSale = (id: string, overrides: Partial<PlannedSale> = {}): PlannedSale => ({
    id,
    date: '01/11/2026',
    origin: 'Stone: cartão',
    payer: '',
    receivedAmount: 44.5,
    saleAmount: 46,
    paymentMethod: 'Crédito',
    items: [],
    priceAdjustment: 0,
    status: 'check',
    notes: 'valor cheio estimado',
    ...overrides,
  })

  const setup = async (plan: PlannedSale[]) => {
    const store = new MemoryDocumentStore()
    const plans = new PlanRepository(store)
    const registry = new LaunchRegistryRepository(store)

    await plans.save(plan)

    return {
      plans,
      registry,
      review: new PlanReviewService(plans, registry, new SaleComposer(catalog)),
    }
  }

  it('approves a sale and composes its items when missing', async () => {
    const { plans, review } = await setup([plannedSale('a')])

    await review.approve('a')

    const [sale] = await plans.load()

    expect(sale.status).toBe('ok')
    expect(sale.items).toEqual([
      { productId: '10', product: 'Lunch', quantity: 2, unitPrice: 23, listPrice: 23 },
    ])
  })

  it('changes the amount, recomposes and approves', async () => {
    const { plans, review } = await setup([plannedSale('a')])

    await review.changeAmount('a', 23)

    const [sale] = await plans.load()

    expect(sale.saleAmount).toBe(23)
    expect(sale.status).toBe('ok')
    expect(sale.items[0].quantity).toBe(1)
    expect(sale.notes).toContain('valor alterado de 46,00')
  })

  it('refuses an amount no product combination reaches', async () => {
    const { review } = await setup([plannedSale('a')])

    await expect(review.changeAmount('a', 0.37)).rejects.toThrow(AppError)
  })

  it('discards a sale and lists only unlaunched sales awaiting review', async () => {
    const { plans, registry, review } = await setup([
      plannedSale('a'),
      plannedSale('b'),
      plannedSale('c', { status: 'ok' }),
      plannedSale('d', { status: 'review' }),
    ])

    await registry.save({
      d: {
        saleId: '1',
        saleNumber: '1',
        date: '01/11/2026',
        amount: 46,
        paymentMethod: 'Crédito',
        launchedAt: '',
      },
    })
    await review.discard('a')

    expect((await plans.load()).map((sale) => sale.id)).toEqual(['b', 'c', 'd'])
    expect((await review.awaitingReview()).map((sale) => sale.id)).toEqual(['b'])
  })

  it('never changes a launched sale', async () => {
    const { registry, review } = await setup([plannedSale('a')])

    await registry.save({
      a: {
        saleId: '1',
        saleNumber: '1',
        date: '01/11/2026',
        amount: 46,
        paymentMethod: 'Crédito',
        launchedAt: '',
      },
    })

    await expect(review.discard('a')).rejects.toThrow('já foi lançada')
    await expect(review.confirmNotDuplicate('a')).rejects.toThrow('já foi lançada')
  })
})

import type { ExistingSale, MaposSession } from '../mapos/mapos.types'
import type { MaposSalesService } from '../mapos/mapos-sales.service'
import type { PlannedSale } from '../planning/planning.types'
import { SaleComposer } from '../planning/sale-composer'
import { LaunchService } from './launch.service'
import type { LaunchRegistry } from './launch.types'
import type { LaunchRegistryRepository } from './launch-registry.repository'
import { PlanValidator } from './plan-validator'

describe('LaunchService', () => {
  const catalog = [{ id: '10', name: 'Lunch', price: 23, category: 'dish' as const }]
  const session: MaposSession = {
    seller: { id: '1', name: 'Seller' },
    customer: { id: '2', name: 'Customer' },
  }

  const plannedSale = (id: string, overrides: Partial<PlannedSale> = {}): PlannedSale => ({
    id,
    date: '01/11/2026',
    origin: 'Stone: Pix direto',
    payer: 'John',
    receivedAmount: 46,
    saleAmount: 46,
    paymentMethod: 'Pix',
    items: [{ productId: '10', product: 'Lunch', quantity: 2, unitPrice: 23, listPrice: 23 }],
    priceAdjustment: 0,
    status: 'ok',
    notes: '',
    ...overrides,
  })

  const setup = (registry: LaunchRegistry = {}, existingSales: ExistingSale[] = []) => {
    const stored: LaunchRegistry = { ...registry }
    const registryRepository = {
      load: jest.fn(async () => ({ ...stored })),
      save: jest.fn(async (next: LaunchRegistry) => Object.assign(stored, next)),
    } as unknown as LaunchRegistryRepository
    const sales = {
      registerSale: jest.fn(async () => ({ saleId: '900', saleNumber: '540', total: 46 })),
      findSalesOn: jest.fn(async () => existingSales),
    } as unknown as MaposSalesService
    const service = new LaunchService(
      new PlanValidator(catalog),
      new SaleComposer(catalog),
      registryRepository,
      sales,
    )

    return { service, sales, stored }
  }

  it('skips launched, unapproved and invalid sales in the preview', async () => {
    const { service } = setup({
      done: {
        saleId: '1',
        saleNumber: '1',
        date: '01/11/2026',
        amount: 46,
        paymentMethod: 'Pix',
        launchedAt: '',
      },
    })
    const preview = await service.preview([
      plannedSale('done'),
      plannedSale('pending'),
      plannedSale('to-check', { status: 'check' }),
      plannedSale('to-review', { status: 'review' }),
      plannedSale('broken', { saleAmount: 50 }),
    ])

    expect(preview.alreadyLaunched).toBe(1)
    expect(preview.notApproved).toEqual({ check: 1, review: 1 })
    expect(preview.pending.map((sale) => sale.id)).toEqual(['pending'])
    expect(preview.invalid.map(({ sale }) => sale.id)).toEqual(['broken'])
  })

  it('recomposes the items of an approved sale that had them cleared', async () => {
    const { service } = setup()
    const preview = await service.preview([plannedSale('edited', { saleAmount: 69, items: [] })])

    expect(preview.recomposed).toHaveLength(1)
    expect(preview.pending[0].items).toEqual([
      { productId: '10', product: 'Lunch', quantity: 3, unitPrice: 23, listPrice: 23 },
    ])
  })

  it('registers each launched sale so it is never launched twice', async () => {
    const { service, sales, stored } = setup()
    const launched: string[] = []

    await service.launch(session, [plannedSale('pending')], (sale) => launched.push(sale.id))

    expect(sales.registerSale).toHaveBeenCalledTimes(1)
    expect(launched).toEqual(['pending'])
    expect(stored.pending).toMatchObject({ saleId: '900', saleNumber: '540', amount: 46 })
  })

  it('holds a sale that matches one typed in by hand on the same day, one for one', async () => {
    const manual: ExistingSale = { saleId: '50', saleNumber: 180, date: '01/11/2026', total: 46 }
    const { service } = setup({}, [manual])
    const preview = await service.preview([plannedSale('first'), plannedSale('second')])

    expect(
      preview.possibleDuplicates.map(({ sale, existing }) => [sale.id, existing.saleNumber]),
    ).toEqual([['first', 180]])
    expect(preview.pending.map((sale) => sale.id)).toEqual(['second'])
  })

  it('launches a sale marked as checked even when the amount matches', async () => {
    const manual: ExistingSale = { saleId: '50', saleNumber: 180, date: '01/11/2026', total: 46 }
    const { service } = setup({}, [manual])
    const preview = await service.preview([plannedSale('checked', { duplicateChecked: true })])

    expect(preview.possibleDuplicates).toEqual([])
    expect(preview.pending.map((sale) => sale.id)).toEqual(['checked'])
  })

  it('ignores sales that this tool launched itself', async () => {
    const ours: ExistingSale = { saleId: '900', saleNumber: 540, date: '01/11/2026', total: 46 }
    const { service } = setup(
      {
        earlier: {
          saleId: '900',
          saleNumber: '540',
          date: '01/11/2026',
          amount: 46,
          paymentMethod: 'Pix',
          launchedAt: '',
        },
      },
      [ours],
    )
    const preview = await service.preview([plannedSale('new')])

    expect(preview.possibleDuplicates).toEqual([])
    expect(preview.pending.map((sale) => sale.id)).toEqual(['new'])
  })
})

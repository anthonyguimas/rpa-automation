import type { MaposSession, RegisteredSale } from '../mapos/mapos.types'
import type { MaposSalesService } from '../mapos/mapos-sales.service'
import type { PlannedSale } from '../planning/planning.types'
import type { SaleComposer } from '../planning/sale-composer'
import type { LaunchRegistryRepository } from './launch-registry.repository'
import type { PlanValidator } from './plan-validator'

export interface LaunchPreview {
  pending: PlannedSale[]
  invalid: { sale: PlannedSale; errors: string[] }[]
  recomposed: PlannedSale[]
  alreadyLaunched: number
  notApproved: { check: number; review: number }
}

export class LaunchService {
  constructor(
    private readonly validator: PlanValidator,
    private readonly composer: SaleComposer,
    private readonly registry: LaunchRegistryRepository,
    private readonly sales: MaposSalesService,
  ) {}

  async preview(plan: PlannedSale[]): Promise<LaunchPreview> {
    const launched = await this.registry.load()
    const preview: LaunchPreview = {
      pending: [],
      invalid: [],
      recomposed: [],
      alreadyLaunched: 0,
      notApproved: { check: 0, review: 0 },
    }

    for (const plannedSale of plan) {
      if (launched[plannedSale.id]) {
        preview.alreadyLaunched++
        continue
      }

      if (plannedSale.status !== 'ok') {
        preview.notApproved[plannedSale.status]++
        continue
      }

      const sale = this.withItems(plannedSale)

      if (sale !== plannedSale) preview.recomposed.push(sale)

      const errors = this.validator.validate(sale)

      if (errors.length) preview.invalid.push({ sale, errors })
      else preview.pending.push(sale)
    }

    return preview
  }

  async launch(
    session: MaposSession,
    pending: PlannedSale[],
    onLaunched: (sale: PlannedSale, result: RegisteredSale) => void,
  ): Promise<void> {
    const registry = await this.registry.load()

    for (const sale of pending) {
      const result = await this.sales.registerSale(session, {
        date: sale.date,
        amount: sale.saleAmount,
        paymentMethod: sale.paymentMethod,
        items: sale.items,
      })

      registry[sale.id] = {
        saleId: result.saleId,
        saleNumber: result.saleNumber,
        date: sale.date,
        amount: result.total,
        paymentMethod: sale.paymentMethod,
        launchedAt: new Date().toISOString(),
      }
      await this.registry.save(registry)
      onLaunched(sale, result)
    }
  }

  private withItems(sale: PlannedSale): PlannedSale {
    if (sale.items.length) return sale

    const composition = this.composer.compose(sale.saleAmount)

    return composition
      ? { ...sale, items: composition.items, priceAdjustment: composition.priceAdjustment }
      : sale
  }
}

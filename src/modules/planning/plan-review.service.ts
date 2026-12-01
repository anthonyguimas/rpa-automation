import { AppError } from '../../common/errors'
import { formatBrl } from '../../utils/money.utils'
import type { LaunchRegistryRepository } from '../launch/launch-registry.repository'
import type { PlanRepository } from './plan.repository'
import type { PlannedSale } from './planning.types'
import type { SaleComposer } from './sale-composer'

export class PlanReviewService {
  constructor(
    private readonly plans: PlanRepository,
    private readonly registry: LaunchRegistryRepository,
    private readonly composer: SaleComposer,
  ) {}

  async awaitingReview(): Promise<PlannedSale[]> {
    const plan = await this.plans.load()
    const launched = await this.registry.load()

    return plan.filter((sale) => sale.status !== 'ok' && !launched[sale.id])
  }

  async approve(saleId: string): Promise<PlannedSale> {
    return this.update(saleId, (sale) => {
      if (sale.items.length) return { ...sale, status: 'ok' }

      const composition = this.composer.compose(sale.saleAmount)

      if (!composition) {
        throw new AppError(
          `Nenhuma combinação de produtos fecha R$ ${formatBrl(sale.saleAmount)}: mande outro valor`,
        )
      }

      return { ...sale, ...composition, status: 'ok' }
    })
  }

  async changeAmount(saleId: string, amount: number): Promise<PlannedSale> {
    if (!(amount > 0)) throw new AppError('Valor inválido: mande algo como 52,90')

    return this.update(saleId, (sale) => {
      const composition = this.composer.compose(amount)

      if (!composition) {
        throw new AppError(`Nenhuma combinação de produtos fecha R$ ${formatBrl(amount)}`)
      }

      return {
        ...sale,
        ...composition,
        saleAmount: amount,
        status: 'ok',
        notes: [sale.notes, `valor alterado de ${formatBrl(sale.saleAmount)} pelo Telegram`]
          .filter(Boolean)
          .join('; '),
      }
    })
  }

  async confirmNotDuplicate(saleId: string): Promise<PlannedSale> {
    return this.update(saleId, (sale) => ({ ...sale, duplicateChecked: true }))
  }

  async discard(saleId: string): Promise<PlannedSale> {
    const { plan, index } = await this.findPending(saleId)
    const [removed] = plan.splice(index, 1)

    await this.plans.save(plan)

    return removed
  }

  private async update(
    saleId: string,
    change: (sale: PlannedSale) => PlannedSale,
  ): Promise<PlannedSale> {
    const { plan, index } = await this.findPending(saleId)
    const updated = change(plan[index])

    plan[index] = updated
    await this.plans.save(plan)

    return updated
  }

  private async findPending(saleId: string): Promise<{ plan: PlannedSale[]; index: number }> {
    const plan = await this.plans.load()
    const index = plan.findIndex((sale) => sale.id === saleId)

    if (index === -1) throw new AppError(`A venda ${saleId} não está mais no plano`)

    if ((await this.registry.load())[saleId]) {
      throw new AppError(`A venda ${saleId} já foi lançada no MapOS e não pode mais mudar`)
    }

    return { plan, index }
  }
}

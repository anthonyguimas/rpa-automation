import { logger } from '../common/logger'
import type { LaunchService } from '../modules/launch/launch.service'
import type { MaposSessionService } from '../modules/mapos/mapos-session.service'
import type { PlanRepository } from '../modules/planning/plan.repository'
import { describeItems } from '../modules/planning/plan-report'
import { formatBrl } from '../utils/money.utils'
import { type Command, hasFlag } from './command'

export class LaunchCommand implements Command {
  constructor(
    private readonly plans: PlanRepository,
    private readonly launcher: LaunchService,
    private readonly session: MaposSessionService,
    private readonly registryFile: string,
  ) {}

  async run(args: string[]): Promise<void> {
    const plan = await this.plans.load()
    const session = await this.session.login()
    const preview = await this.launcher.preview(plan)

    for (const sale of preview.recomposed) {
      logger.info(
        `${sale.id}: itens refeitos para R$ ${formatBrl(sale.saleAmount)} → ${describeItems(sale.items)}`,
      )
    }

    for (const { sale, existing } of preview.possibleDuplicates) {
      logger.warn(
        `${sale.id} (${sale.date}, R$ ${formatBrl(sale.saleAmount)}): já existe a venda #${existing.saleNumber} com a mesma data e valor. Não será lançada; se for outra venda, marque "duplicateChecked": true no plano.`,
      )
    }

    logger.info(
      {
        jaLancadas: preview.alreadyLaunched,
        possiveisDuplicadas: preview.possibleDuplicates.length,
        conferir: preview.notApproved.check,
        revisar: preview.notApproved.review,
        aLancar: preview.pending.length,
        total: `R$ ${formatBrl(preview.pending.reduce((sum, sale) => sum + sale.saleAmount, 0))}`,
      },
      'Resumo do lançamento',
    )

    if (preview.invalid.length) {
      for (const { sale, errors } of preview.invalid) {
        logger.error(
          `${sale.id} (${sale.date}, R$ ${formatBrl(sale.saleAmount)}): ${errors.join('; ')}`,
        )
      }

      logger.error('Nada foi lançado: corrija as vendas acima no plano.')
      process.exitCode = 1

      return
    }

    if (!hasFlag(args, '--confirm')) {
      logger.info('Simulação: nada foi lançado. Para lançar: npm run launch -- --confirm')

      return
    }

    await this.launcher.launch(session, preview.pending, (sale, result) =>
      logger.info(
        `${sale.id} → venda #${result.saleNumber} ${sale.date} R$ ${formatBrl(result.total)} ${sale.paymentMethod}`,
      ),
    )
    logger.info(`Vendas lançadas e faturadas. Registro em ${this.registryFile}`)
  }
}

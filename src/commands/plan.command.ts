import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { AppError } from '../common/errors'
import { logger } from '../common/logger'
import type { PlanRepository } from '../modules/planning/plan.repository'
import type { SalePlannerService } from '../modules/planning/sale-planner.service'
import type { StatementsService } from '../modules/statements/statements.service'
import { formatBrl } from '../utils/money.utils'
import { type Command, hasFlag, positionalArgs } from './command'

export class PlanCommand implements Command {
  constructor(
    private readonly statements: StatementsService,
    private readonly planner: SalePlannerService,
    private readonly plans: PlanRepository,
    private readonly statementsDir: string,
    private readonly csvFile: string,
  ) {}

  async run(args: string[]): Promise<void> {
    if (this.plans.exists() && !hasFlag(args, '--overwrite')) {
      throw new AppError(
        'Já existe um plano, que pode ter ajustes feitos à mão. Use --overwrite para gerar de novo.',
      )
    }

    const files = positionalArgs(args)
    const entries = await this.statements.readEntries(
      files.length ? files : await this.statementFiles(),
    )
    const { sales, ignoredEntries } = this.planner.plan(entries)

    await this.plans.save(sales, ignoredEntries)

    const countByStatus = (status: string) => sales.filter((sale) => sale.status === status).length

    logger.info(
      {
        entradas: entries.length,
        foraDoPlano: ignoredEntries.length,
        vendas: sales.length,
        total: `R$ ${formatBrl(sales.reduce((sum, sale) => sum + sale.saleAmount, 0))}`,
        ok: countByStatus('ok'),
        conferir: countByStatus('check'),
        revisar: countByStatus('review'),
        linhasDeProduto: sales.reduce((sum, sale) => sum + sale.items.length, 0),
      },
      `Plano gerado. Lista para conferir: ${this.csvFile}`,
    )
  }

  private async statementFiles(): Promise<string[]> {
    const files = (await readdir(this.statementsDir).catch(() => []))
      .filter((file) => file.toLowerCase().endsWith('.pdf'))
      .map((file) => join(this.statementsDir, file))

    if (!files.length)
      throw new AppError(`Nenhum extrato em PDF encontrado em ${this.statementsDir}`)

    return files
  }
}

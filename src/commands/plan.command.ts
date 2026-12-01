import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { AppModule } from '../app.module'
import { AppError } from '../common/errors'
import { logger } from '../common/logger'
import { renderPlanReport } from '../modules/planning/plan-report'
import type { StatementFile } from '../modules/statements/statements.types'
import { formatBrl } from '../utils/money.utils'
import { type Command, hasFlag, positionalArgs } from './command'

export class PlanCommand implements Command {
  constructor(
    private readonly app: AppModule,
    private readonly statementsDir: string,
    private readonly csvFile: string,
  ) {}

  async run(args: string[]): Promise<void> {
    const plans = this.app.plans()

    if ((await plans.find()) && !hasFlag(args, '--overwrite')) {
      throw new AppError(
        'Já existe um plano, que pode ter ajustes feitos à mão. Use --overwrite para gerar de novo.',
      )
    }

    const paths = positionalArgs(args)
    const files = await this.readFiles(paths.length ? paths : await this.statementPaths())
    const entries = await this.app.statements().readEntries(files)
    const { sales, ignoredEntries } = (await this.app.planner()).plan(entries)

    await plans.save(sales)
    await mkdir(dirname(this.csvFile), { recursive: true })
    await writeFile(this.csvFile, renderPlanReport(sales, ignoredEntries))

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

  private async readFiles(paths: string[]): Promise<StatementFile[]> {
    return Promise.all(
      paths.map(async (path) => ({
        name: basename(path),
        data: new Uint8Array(await readFile(path)),
      })),
    )
  }

  private async statementPaths(): Promise<string[]> {
    const paths = (await readdir(this.statementsDir).catch(() => []))
      .filter((file) => file.toLowerCase().endsWith('.pdf'))
      .map((file) => join(this.statementsDir, file))

    if (!paths.length)
      throw new AppError(`Nenhum extrato em PDF encontrado em ${this.statementsDir}`)

    return paths
  }
}

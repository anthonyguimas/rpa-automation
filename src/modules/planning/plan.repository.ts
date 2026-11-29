import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { AppError } from '../../common/errors'
import type { StatementEntry } from '../statements/statements.types'
import { renderPlanReport } from './plan-report'
import type { PlannedSale } from './planning.types'

export class PlanRepository {
  constructor(
    private readonly jsonFile: string,
    private readonly csvFile: string,
  ) {}

  exists(): boolean {
    return existsSync(this.jsonFile)
  }

  async load(): Promise<PlannedSale[]> {
    if (!this.exists())
      throw new AppError(`Plano não encontrado em ${this.jsonFile}: rode npm run plan antes`)

    return JSON.parse(await readFile(this.jsonFile, 'utf-8')) as PlannedSale[]
  }

  async save(sales: PlannedSale[], ignoredEntries: StatementEntry[]): Promise<void> {
    await mkdir(dirname(this.jsonFile), { recursive: true })
    await writeFile(this.jsonFile, JSON.stringify(sales, null, 2))
    await writeFile(this.csvFile, renderPlanReport(sales, ignoredEntries))
  }
}

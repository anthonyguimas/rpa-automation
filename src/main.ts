import type { Command } from './commands/command'
import { LaunchCommand } from './commands/launch.command'
import { NfceCommand } from './commands/nfce.command'
import { PlanCommand } from './commands/plan.command'
import { AppError } from './common/errors'
import { logger } from './common/logger'
import { loadMaposConfig, loadPlanningConfig } from './config/env.config'
import {
  CATALOG_FILE,
  LAUNCH_REGISTRY_FILE,
  PLAN_CSV_FILE,
  PLAN_JSON_FILE,
  SETTINGS_FILE,
  STATEMENTS_DIR,
} from './consts'
import { CatalogRepository } from './modules/catalog/catalog.repository'
import { LaunchService } from './modules/launch/launch.service'
import { LaunchRegistryRepository } from './modules/launch/launch-registry.repository'
import { PlanValidator } from './modules/launch/plan-validator'
import { MaposHttpClient } from './modules/mapos/mapos-http.client'
import { MaposNfceService } from './modules/mapos/mapos-nfce.service'
import { MaposSalesService } from './modules/mapos/mapos-sales.service'
import { MaposSessionService } from './modules/mapos/mapos-session.service'
import { NfceService } from './modules/nfce/nfce.service'
import { FeeSettingsRepository } from './modules/planning/fee-settings.repository'
import { PlanRepository } from './modules/planning/plan.repository'
import { SaleComposer } from './modules/planning/sale-composer'
import { SalePlannerService } from './modules/planning/sale-planner.service'
import { EntryClassifierService } from './modules/statements/entry-classifier.service'
import { PdfReaderService } from './modules/statements/pdf-reader.service'
import { StatementsService } from './modules/statements/statements.service'

async function buildCommand(name: string | undefined): Promise<Command> {
  if (name !== 'plan' && name !== 'launch' && name !== 'nfce') {
    throw new AppError(`Comando inválido "${name ?? ''}". Use: npm run plan | launch | nfce`)
  }

  const catalog = await new CatalogRepository(CATALOG_FILE).findAll()
  const composer = new SaleComposer(catalog)
  const plans = new PlanRepository(PLAN_JSON_FILE, PLAN_CSV_FILE)
  const registry = new LaunchRegistryRepository(LAUNCH_REGISTRY_FILE)

  if (name === 'plan') {
    const { ownPayers } = loadPlanningConfig()
    const statements = new StatementsService(
      new PdfReaderService(),
      new EntryClassifierService(ownPayers),
    )

    return new PlanCommand(
      statements,
      new SalePlannerService(composer, await new FeeSettingsRepository(SETTINGS_FILE).load()),
      plans,
      STATEMENTS_DIR,
      PLAN_CSV_FILE,
    )
  }

  const env = loadMaposConfig()
  const http = new MaposHttpClient(env.baseUrl)
  const session = new MaposSessionService(http, { email: env.email, password: env.password })

  if (name === 'launch') {
    const launcher = new LaunchService(
      new PlanValidator(catalog),
      composer,
      registry,
      new MaposSalesService(http),
    )

    return new LaunchCommand(plans, launcher, session, LAUNCH_REGISTRY_FILE)
  }

  return new NfceCommand(
    new NfceService(new MaposNfceService(http), registry),
    session,
    env.nfceEmail,
  )
}

async function main(): Promise<void> {
  const [name, ...args] = process.argv.slice(2)
  const command = await buildCommand(name)

  await command.run(args)
}

main().catch((error: unknown) => {
  if (error instanceof AppError) logger.error(error.message)
  else logger.error(error)
  process.exitCode = 1
})

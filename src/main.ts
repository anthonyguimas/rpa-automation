import { AppModule } from './app.module'
import { BotCommand } from './commands/bot.command'
import type { Command } from './commands/command'
import { LaunchCommand } from './commands/launch.command'
import { NfceCommand } from './commands/nfce.command'
import { PlanCommand } from './commands/plan.command'
import { PushDataCommand } from './commands/push-data.command'
import { AppError } from './common/errors'
import { logger } from './common/logger'
import { DATA_DIR, DOCUMENT_KEYS, PLAN_CSV_FILE, STATEMENTS_DIR } from './consts'
import { FileDocumentStore } from './modules/storage/file-document.store'

async function buildCommand(name: string | undefined, app: AppModule): Promise<Command> {
  switch (name) {
    case 'plan':
      return new PlanCommand(app, STATEMENTS_DIR, PLAN_CSV_FILE)
    case 'launch':
      return new LaunchCommand(app.plans(), await app.launcher(), app.maposSession())
    case 'nfce':
      return new NfceCommand(app.nfce(), app.maposSession(), app.nfceEmail())
    case 'push-data':
      return new PushDataCommand(new FileDocumentStore(DATA_DIR), app.store, [
        DOCUMENT_KEYS.catalog,
        DOCUMENT_KEYS.settings,
        DOCUMENT_KEYS.plan,
        DOCUMENT_KEYS.launchRegistry,
      ])
    case 'bot':
      return new BotCommand(app)
    default:
      throw new AppError(
        `Comando inválido "${name ?? ''}". Use: npm run plan | launch | nfce | push-data | bot`,
      )
  }
}

async function main(): Promise<void> {
  const [name, ...args] = process.argv.slice(2)
  const app = AppModule.create()

  try {
    await (await buildCommand(name, app)).run(args)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  if (error instanceof AppError) logger.error(error.message)
  else logger.error(error)
  process.exitCode = 1
})

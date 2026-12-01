import type { AppModule } from '../app.module'
import { loadPlanningConfig, loadTelegramConfig } from '../config/env.config'
import { LaunchFlow } from '../modules/telegram/launch.flow'
import { PlanFlow } from '../modules/telegram/plan.flow'
import { TelegramClient } from '../modules/telegram/telegram.client'
import { TelegramRunner } from '../modules/telegram/telegram.runner'
import { TelegramBotService } from '../modules/telegram/telegram-bot.service'
import type { Command } from './command'

export class BotCommand implements Command {
  constructor(private readonly app: AppModule) {}

  async run(): Promise<void> {
    const config = loadTelegramConfig()

    loadPlanningConfig()

    const client = new TelegramClient(config.token)
    const bot = new TelegramBotService(
      client,
      this.app,
      new PlanFlow(this.app),
      new LaunchFlow(this.app),
      config.allowedChatIds,
    )

    await new TelegramRunner(client, bot, config).start()
  }
}

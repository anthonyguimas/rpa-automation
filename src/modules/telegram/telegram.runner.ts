import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import { logger } from '../../common/logger'
import type { TelegramConfig } from '../../config/env.config'
import type { TelegramClient } from './telegram.client'
import type { TelegramUpdate } from './telegram.types'
import type { TelegramBotService } from './telegram-bot.service'

export class TelegramRunner {
  private queue = Promise.resolve()
  private lastUpdateId = 0

  constructor(
    private readonly client: TelegramClient,
    private readonly bot: TelegramBotService,
    private readonly config: TelegramConfig,
  ) {}

  async start(): Promise<void> {
    if (this.config.webhook) await this.listenToWebhook(this.config.webhook)
    else await this.poll()
  }

  private enqueue(update: TelegramUpdate): void {
    if (update.update_id <= this.lastUpdateId) return

    this.lastUpdateId = update.update_id
    this.queue = this.queue
      .then(() => this.bot.handle(update))
      .catch((error: unknown) => logger.error(error))
  }

  private async poll(): Promise<never> {
    await this.client.deleteWebhook()
    logger.info('Bot no ar, buscando mensagens no Telegram (sem webhook)')

    for (let offset = 0; ; ) {
      try {
        const updates = await this.client.getUpdates(offset, 30)

        for (const update of updates) {
          this.enqueue(update)
          offset = update.update_id + 1
        }
      } catch (error) {
        logger.error(error)
        await sleep(5000)
      }
    }
  }

  private async listenToWebhook(webhook: { url: string; secret: string }): Promise<void> {
    const server = createServer((request, response) =>
      this.handleRequest(request, response, webhook.secret).catch((error: unknown) => {
        logger.error(error)
        response.writeHead(500).end()
      }),
    )

    await new Promise<void>((resolve) => server.listen(this.config.port, resolve))
    await this.client.setWebhook(`${webhook.url}/telegram`, webhook.secret)
    logger.info({ port: this.config.port }, 'Bot no ar, recebendo mensagens pelo webhook')
    await new Promise((resolve) => server.on('close', resolve))
  }

  private async handleRequest(
    request: IncomingMessage,
    response: ServerResponse,
    secret: string,
  ): Promise<void> {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200).end('ok')

      return
    }

    if (request.method !== 'POST' || request.url !== '/telegram') {
      response.writeHead(404).end()

      return
    }

    if (request.headers['x-telegram-bot-api-secret-token'] !== secret) {
      response.writeHead(401).end()

      return
    }

    const chunks: Buffer[] = []

    for await (const chunk of request) chunks.push(chunk as Buffer)

    response.writeHead(200).end()
    this.enqueue(JSON.parse(Buffer.concat(chunks).toString('utf-8')) as TelegramUpdate)
  }
}

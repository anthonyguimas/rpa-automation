import type { AppModule } from '../../app.module'
import { AppError } from '../../common/errors'
import { logger } from '../../common/logger'
import { DOCUMENT_KEYS } from '../../consts'
import { parseAction, saleIdFromReview } from './bot-messages'
import type { LaunchFlow } from './launch.flow'
import type { PlanFlow } from './plan.flow'
import type { TelegramClient } from './telegram.client'
import type { TelegramCallbackQuery, TelegramMessage, TelegramUpdate } from './telegram.types'
import { TelegramChat } from './telegram-chat'

export class TelegramBotService {
  constructor(
    private readonly client: TelegramClient,
    private readonly app: AppModule,
    private readonly planFlow: PlanFlow,
    private readonly launchFlow: LaunchFlow,
    private readonly allowedChatIds: number[],
  ) {}

  async handle(update: TelegramUpdate): Promise<void> {
    const message = update.message ?? update.callback_query?.message

    if (!message) return

    const chat = new TelegramChat(this.client, message.chat.id)

    try {
      if (update.callback_query) {
        await this.client
          .answerCallback(update.callback_query.id)
          .catch((error: unknown) => logger.warn({ error }, 'Clique antigo demais para responder'))
      }

      if (!(await this.isAllowed(chat))) return

      if (update.callback_query) await this.handleCallback(chat, update.callback_query)
      else if (update.message) await this.handleMessage(chat, update.message)
    } catch (error) {
      await this.reportError(chat, error)
    }
  }

  private async isAllowed(chat: TelegramChat): Promise<boolean> {
    if (this.allowedChatIds.includes(chat.id)) return true

    logger.warn({ chatId: chat.id }, 'Mensagem de chat não liberado')

    if (!this.allowedChatIds.length) {
      await chat.say(
        `Este bot ainda não tem chats liberados. O id deste chat é ${chat.id}: coloque em TELEGRAM_ALLOWED_CHAT_IDS.`,
      )
    }

    return false
  }

  private async handleMessage(chat: TelegramChat, message: TelegramMessage): Promise<void> {
    if (message.document) return this.planFlow.receiveStatement(chat, message.document)

    const text = message.text?.trim() ?? ''
    const repliedSaleId = saleIdFromReview(message.reply_to_message?.text)

    if (repliedSaleId && !text.startsWith('/')) {
      return this.planFlow.changeAmount(chat, repliedSaleId, text)
    }

    switch (text.split(/[\s@]/)[0]) {
      case '/plano':
        return this.planFlow.showPlan(chat)
      case '/pendentes':
        return this.planFlow.sendPending(chat)
      case '/lancar':
        return this.launchFlow.previewLaunch(chat)
      case '/nfce':
        return this.launchFlow.previewNfce(chat)
      case '/limpar':
        return this.planFlow.clearInbox(chat)
      case '/backup':
        return this.sendBackup(chat)
      default:
        return chat.say(
          [
            'Mande os extratos da Stone e do Nubank em PDF para gerar o plano de vendas.',
            '',
            '/plano: plano atual em CSV',
            '/pendentes: vendas esperando revisão',
            '/lancar: simular e lançar as vendas no MapOS',
            '/nfce: simular e emitir as NFCe',
            '/limpar: descartar os extratos recebidos',
            '/backup: baixar todos os dados em JSON',
          ].join('\n'),
        )
    }
  }

  private async handleCallback(chat: TelegramChat, query: TelegramCallbackQuery): Promise<void> {
    const action = parseAction(query.data ?? '')
    const messageId = query.message?.message_id ?? 0

    if (!action) throw new AppError('Botão desconhecido: mande /ajuda')

    switch (action.name) {
      case 'plan':
        return this.planFlow.createPlan(chat, action.overwrite)
      case 'approve':
        return this.planFlow.approve(chat, action.saleId, messageId)
      case 'discard':
        return this.planFlow.discard(chat, action.saleId, messageId)
      case 'not-duplicate':
        return this.planFlow.confirmNotDuplicate(chat, action.saleId, messageId)
      case 'launch-preview':
        return this.launchFlow.previewLaunch(chat)
      case 'launch':
        await chat.edit(messageId, `${query.message?.text ?? ''}\n\n→ Lançamento confirmado`)

        return this.launchFlow.launch(chat, action.count)
      case 'nfce-preview':
        return this.launchFlow.previewNfce(chat)
      case 'nfce':
        await chat.edit(messageId, `${query.message?.text ?? ''}\n\n→ Emissão confirmada`)

        return this.launchFlow.issueNfce(chat, action.count, action.sendEmail)
    }
  }

  private async sendBackup(chat: TelegramChat): Promise<void> {
    const backup: Record<string, unknown> = {}

    for (const key of Object.values(DOCUMENT_KEYS)) backup[key] = await this.app.store.read(key)

    await chat.sendFile(
      `backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(backup, null, 2),
    )
  }

  private async reportError(chat: TelegramChat, error: unknown): Promise<void> {
    if (!(error instanceof AppError)) logger.error(error)

    await chat
      .say(error instanceof AppError ? error.message : 'Erro inesperado: veja os logs do servidor')
      .catch((sendError: unknown) => logger.error(sendError))
  }
}

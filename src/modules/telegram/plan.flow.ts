import type { AppModule } from '../../app.module'
import { AppError } from '../../common/errors'
import { renderPlanReport } from '../planning/plan-report'
import {
  button,
  describeInbox,
  describePlan,
  describeSale,
  parseAmountInput,
  reviewMessage,
} from './bot-messages'
import type { TelegramDocument } from './telegram.types'
import type { TelegramChat } from './telegram-chat'

export class PlanFlow {
  constructor(private readonly app: AppModule) {}

  async receiveStatement(chat: TelegramChat, document: TelegramDocument): Promise<void> {
    const name = document.file_name ?? 'extrato.pdf'

    if (document.mime_type !== 'application/pdf' && !name.toLowerCase().endsWith('.pdf')) {
      throw new AppError(`${name} não é PDF: mande o extrato da Stone ou do Nubank em PDF`)
    }

    const data = await chat.downloadFile(document.file_id)
    const reading = await this.app.statements().read({ name, data })
    const inbox = await this.app.statementInbox().add(document.file_unique_id, reading)

    await chat.say(describeInbox(inbox), [
      [button('Gerar plano', { name: 'plan', overwrite: false })],
    ])
  }

  async clearInbox(chat: TelegramChat): Promise<void> {
    await this.app.statementInbox().clear()
    await chat.say('Extratos recebidos descartados. Mande os PDFs de novo.')
  }

  async createPlan(chat: TelegramChat, overwrite: boolean): Promise<void> {
    const readings = await this.app.statementInbox().list()

    if (!readings.length) throw new AppError('Mande os extratos em PDF antes de gerar o plano')

    const launched = await this.app.launchRegistry().load()
    const unlaunched = ((await this.app.plans().find()) ?? []).filter((sale) => !launched[sale.id])

    if (unlaunched.length && !overwrite) {
      await chat.say(
        [
          `O plano atual tem ${unlaunched.length} vendas que ainda não foram lançadas.`,
          'O novo plano substitui o atual e os ajustes feitos nessas vendas se perdem. Vendas já lançadas não são lançadas de novo.',
        ].join('\n'),
        [[button('Substituir plano', { name: 'plan', overwrite: true })]],
      )

      return
    }

    const entries = readings.flatMap((reading) => reading.entries)
    const { sales, ignoredEntries } = (await this.app.planner()).plan(entries)

    await this.app.plans().save(sales)
    await this.app.statementInbox().clear()
    await chat.sendFile(
      'plano.csv',
      renderPlanReport(sales, ignoredEntries),
      describePlan(sales, ignoredEntries.length),
    )
    await this.sendPending(chat)
  }

  async showPlan(chat: TelegramChat): Promise<void> {
    const sales = await this.app.plans().load()

    await chat.sendFile('plano.csv', renderPlanReport(sales, []), describePlan(sales))
  }

  async sendPending(chat: TelegramChat): Promise<void> {
    const pending = await (await this.app.planReview()).awaitingReview()

    for (const sale of pending) {
      await chat.say(reviewMessage(sale), [
        [
          button('Aprovar', { name: 'approve', saleId: sale.id }),
          button('Descartar', { name: 'discard', saleId: sale.id }),
        ],
      ])
    }

    await chat.say(
      pending.length
        ? `${pending.length} vendas esperando revisão (acima). As aprovadas entram no lançamento.`
        : 'Nenhuma venda esperando revisão.',
      [[button('Simular lançamento', { name: 'launch-preview' })]],
    )
  }

  async approve(chat: TelegramChat, saleId: string, messageId: number): Promise<void> {
    const sale = await (await this.app.planReview()).approve(saleId)

    await chat.edit(messageId, `${describeSale(sale)}\n\n→ Aprovada`)
  }

  async discard(chat: TelegramChat, saleId: string, messageId: number): Promise<void> {
    const sale = await (await this.app.planReview()).discard(saleId)

    await chat.edit(messageId, `${describeSale(sale)}\n\n→ Descartada: não será lançada`)
  }

  async confirmNotDuplicate(chat: TelegramChat, saleId: string, messageId: number): Promise<void> {
    const sale = await (await this.app.planReview()).confirmNotDuplicate(saleId)

    await chat.edit(
      messageId,
      `${describeSale(sale)}\n\n→ Marcada como outra venda: entra no próximo lançamento`,
    )
  }

  async changeAmount(chat: TelegramChat, saleId: string, text: string): Promise<void> {
    const amount = parseAmountInput(text)

    if (amount === undefined) throw new AppError(`"${text}" não é um valor. Mande algo como 52,90`)

    const sale = await (await this.app.planReview()).changeAmount(saleId, amount)

    await chat.say(`${describeSale(sale)}\n\n→ Valor alterado e venda aprovada`)
  }
}

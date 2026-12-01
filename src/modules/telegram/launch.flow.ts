import type { AppModule } from '../../app.module'
import { AppError } from '../../common/errors'
import { formatBrl } from '../../utils/money.utils'
import { button, reviewMessage, totalOf } from './bot-messages'
import type { TelegramChat } from './telegram-chat'

export class LaunchFlow {
  constructor(private readonly app: AppModule) {}

  async previewLaunch(chat: TelegramChat): Promise<void> {
    const plan = await this.app.plans().load()

    await this.app.maposSession().login()

    const preview = await (await this.app.launcher()).preview(plan)
    const total = totalOf(preview.pending)

    for (const { sale, errors } of preview.invalid) {
      await chat.say(reviewMessage(sale, `Com erro: ${errors.join('; ')}`), [
        [button('Descartar', { name: 'discard', saleId: sale.id })],
      ])
    }

    for (const { sale, existing } of preview.possibleDuplicates) {
      await chat.say(
        reviewMessage(
          sale,
          `Já existe a venda #${existing.saleNumber} no MapOS com a mesma data e valor. Ela fica de fora, a não ser que seja outra venda.`,
        ),
        [
          [
            button('É outra venda', { name: 'not-duplicate', saleId: sale.id }),
            button('Descartar', { name: 'discard', saleId: sale.id }),
          ],
        ],
      )
    }

    const summary = [
      'Simulação do lançamento (nada foi lançado):',
      `Já lançadas: ${preview.alreadyLaunched}`,
      `Esperando revisão: ${preview.notApproved.check + preview.notApproved.review} (use /pendentes)`,
      `Possíveis duplicadas: ${preview.possibleDuplicates.length}`,
      `Com erro: ${preview.invalid.length}`,
      `A lançar: ${preview.pending.length} vendas · R$ ${formatBrl(total)}`,
    ]

    if (preview.invalid.length) {
      summary.push(
        '',
        'Nada será lançado enquanto houver vendas com erro: descarte ou mude o valor delas.',
      )
      await chat.say(summary.join('\n'))

      return
    }

    if (!preview.pending.length) {
      await chat.say(summary.join('\n'), [[button('Simular NFCe', { name: 'nfce-preview' })]])

      return
    }

    await chat.say(summary.join('\n'), [
      [
        button(`Lançar ${preview.pending.length} vendas · R$ ${formatBrl(total)}`, {
          name: 'launch',
          count: preview.pending.length,
        }),
      ],
    ])
  }

  async launch(chat: TelegramChat, expectedCount: number): Promise<void> {
    const plan = await this.app.plans().load()
    const session = await this.app.maposSession().login()
    const launcher = await this.app.launcher()
    const preview = await launcher.preview(plan)

    if (preview.invalid.length || preview.pending.length !== expectedCount) {
      throw new AppError('O plano mudou desde a simulação: simule o lançamento de novo')
    }

    await chat.say(`Lançando ${expectedCount} vendas no MapOS…`)

    const lines: string[] = []

    try {
      await launcher.launch(session, preview.pending, (sale, result) => {
        lines.push(
          `#${result.saleNumber} ${sale.date} R$ ${formatBrl(result.total)} ${sale.paymentMethod}`,
        )
      })
    } catch (error) {
      await chat.say([`Lançadas antes do erro (${lines.length}):`, ...lines].join('\n'))
      throw error
    }

    await chat.say(
      [
        `${lines.length} vendas lançadas e faturadas:`,
        ...lines,
        '',
        'Confira o relatório financeiro no MapOS antes de emitir as NFCe.',
      ].join('\n'),
      [[button('Simular NFCe', { name: 'nfce-preview' })]],
    )
  }

  async previewNfce(chat: TelegramChat): Promise<void> {
    await this.app.maposSession().login()

    const preview = await this.app.nfce().preview()
    const total = preview.toIssue.reduce((sum, [, sale]) => sum + sale.amount, 0)
    const count = preview.toIssue.length
    const summary = [
      'Simulação das NFCe (nenhuma nota foi emitida):',
      ...preview.skipped.map(({ planId, reason }) => `Pulada ${planId}: ${reason}`),
      `Vendas lançadas: ${preview.launchedCount}`,
      `A emitir: ${count} NFCe · R$ ${formatBrl(total)}`,
    ]

    if (!count) {
      await chat.say(summary.join('\n'))

      return
    }

    summary.push('', 'Só emita depois de conferir o relatório financeiro no MapOS.')
    await chat.say(summary.join('\n'), [
      [
        button(`Emitir ${count} NFCe e enviar por e-mail`, {
          name: 'nfce',
          count,
          sendEmail: true,
        }),
      ],
      [button(`Emitir ${count} NFCe sem e-mail`, { name: 'nfce', count, sendEmail: false })],
    ])
  }

  async issueNfce(chat: TelegramChat, expectedCount: number, sendEmail: boolean): Promise<void> {
    await this.app.maposSession().login()

    const nfce = this.app.nfce()
    const preview = await nfce.preview()

    if (preview.toIssue.length !== expectedCount) {
      throw new AppError('As vendas mudaram desde a simulação: simule as NFCe de novo')
    }

    await chat.say(`Emitindo ${expectedCount} NFCe…`)

    const lines: string[] = []

    try {
      await nfce.issue(preview.toIssue, sendEmail ? this.app.nfceEmail() : undefined, (_, sale) => {
        lines.push(`Venda #${sale.saleNumber} R$ ${formatBrl(sale.amount)}`)
      })
    } catch (error) {
      await chat.say([`NFCe emitidas antes do erro (${lines.length}):`, ...lines].join('\n'))
      throw error
    }

    await chat.say(
      [`${lines.length} NFCe emitidas${sendEmail ? ' e enviadas por e-mail' : ''}:`, ...lines].join(
        '\n',
      ),
    )
  }
}

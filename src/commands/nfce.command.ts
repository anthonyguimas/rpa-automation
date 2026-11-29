import { logger } from '../common/logger'
import type { MaposSessionService } from '../modules/mapos/mapos-session.service'
import type { NfceService } from '../modules/nfce/nfce.service'
import { formatBrl } from '../utils/money.utils'
import { type Command, hasFlag } from './command'

export class NfceCommand implements Command {
  constructor(
    private readonly nfce: NfceService,
    private readonly session: MaposSessionService,
    private readonly emailTo: string,
  ) {}

  async run(args: string[]): Promise<void> {
    await this.session.login()

    const preview = await this.nfce.preview()

    for (const { planId, reason } of preview.skipped) logger.warn(`${planId}: ${reason}`)

    const sendEmail = !hasFlag(args, '--no-email')

    logger.info(
      {
        vendasLancadas: preview.launchedCount,
        aEmitir: preview.toIssue.length,
        total: `R$ ${formatBrl(preview.toIssue.reduce((sum, [, sale]) => sum + sale.amount, 0))}`,
        enviarPorEmail: sendEmail,
      },
      'Resumo das NFCe',
    )
    if (!preview.toIssue.length) return

    if (!hasFlag(args, '--confirm')) {
      logger.info('Simulação: nenhuma nota foi emitida. Para emitir: npm run nfce -- --confirm')

      return
    }

    await this.nfce.issue(preview.toIssue, sendEmail ? this.emailTo : undefined, (planId, sale) =>
      logger.info(`${planId} → NFCe da venda #${sale.saleNumber} R$ ${formatBrl(sale.amount)}`),
    )
  }
}

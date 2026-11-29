import type { LaunchedSale, LaunchRegistry } from '../launch/launch.types'
import type { LaunchRegistryRepository } from '../launch/launch-registry.repository'
import type { MaposNfceService } from '../mapos/mapos-nfce.service'

export interface NfcePreview {
  launchedCount: number
  toIssue: [string, LaunchedSale][]
  skipped: { planId: string; reason: string }[]
}

export class NfceService {
  constructor(
    private readonly nfce: MaposNfceService,
    private readonly registry: LaunchRegistryRepository,
  ) {}

  async preview(): Promise<NfcePreview> {
    const registry = await this.registry.load()
    const withoutNfce = Object.entries(registry).filter(([, sale]) => !sale.nfce)
    const preview: NfcePreview = {
      launchedCount: Object.keys(registry).length,
      toIssue: [],
      skipped: [],
    }

    if (!withoutNfce.length) return preview

    const oldest = Math.min(...withoutNfce.map(([, sale]) => Number(sale.saleNumber)))
    const listing = await this.nfce.listSalesSince(oldest)

    for (const [planId, sale] of withoutNfce) {
      const row = listing.get(sale.saleId)

      if (!row)
        preview.skipped.push({
          planId,
          reason: `venda ${sale.saleId} não está na listagem do MapOS`,
        })
      else if (row.hasNfce)
        preview.skipped.push({ planId, reason: `venda #${sale.saleNumber} já tem NFCe` })
      else preview.toIssue.push([planId, sale])
    }

    return preview
  }

  async issue(
    toIssue: [string, LaunchedSale][],
    emailTo: string | undefined,
    onIssued: (planId: string, sale: LaunchedSale) => void,
  ): Promise<void> {
    const registry: LaunchRegistry = await this.registry.load()

    for (const [planId, sale] of toIssue) {
      const danfeUrl = await this.nfce.emit(sale.saleId)
      const record = { danfeUrl, issuedAt: new Date().toISOString() }

      registry[planId] = { ...registry[planId], nfce: record }
      await this.registry.save(registry)

      if (emailTo) {
        await this.nfce.sendByEmail(sale.saleId, emailTo)
        registry[planId] = { ...registry[planId], nfce: { ...record, emailedTo: emailTo } }
        await this.registry.save(registry)
      }

      onIssued(planId, registry[planId])
    }
  }
}

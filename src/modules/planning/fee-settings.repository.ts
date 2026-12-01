import { AppError } from '../../common/errors'
import { DOCUMENT_KEYS } from '../../consts'
import type { DocumentStore } from '../storage/document-store'
import type { FeeTier } from './gross-amount'

export interface FeeSettings {
  cardFeeTiers: FeeTier[]
  mealVoucherFeeTiers: FeeTier[]
}

export class FeeSettingsRepository {
  constructor(private readonly store: DocumentStore) {}

  async load(): Promise<FeeSettings> {
    const settings = await this.store.read<FeeSettings>(DOCUMENT_KEYS.settings)

    if (!settings) {
      throw new AppError(
        'Taxas não encontradas (use data/settings.example.json como modelo em data/settings.json)',
      )
    }

    for (const tier of [...settings.cardFeeTiers, ...settings.mealVoucherFeeTiers]) {
      this.assertValid(tier)
    }

    return settings
  }

  private assertValid(tier: FeeTier): void {
    const isValid =
      typeof tier.label === 'string' &&
      tier.rate > 0 &&
      tier.rate < 1 &&
      ['Pix', 'Crédito', 'Débito'].includes(tier.paymentMethod)

    if (!isValid) throw new AppError(`Taxa inválida nas configurações: ${JSON.stringify(tier)}`)
  }
}

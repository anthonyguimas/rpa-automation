import { readFile } from 'node:fs/promises'
import { AppError } from '../../common/errors'
import type { FeeTier } from './gross-amount'

export interface FeeSettings {
  cardFeeTiers: FeeTier[]
  mealVoucherFeeTiers: FeeTier[]
}

export class FeeSettingsRepository {
  constructor(private readonly file: string) {}

  async load(): Promise<FeeSettings> {
    const content = await readFile(this.file, 'utf-8').catch(() => {
      throw new AppError(
        `Taxas não encontradas em ${this.file} (use data/settings.example.json como modelo)`,
      )
    })
    const settings = JSON.parse(content) as FeeSettings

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

    if (!isValid) throw new AppError(`Taxa inválida em ${this.file}: ${JSON.stringify(tier)}`)
  }
}

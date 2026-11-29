import { fromCents, priceRoundness, toCents } from '../../utils/money.utils'
import type { PaymentMethod } from '../statements/statements.types'
import type { SaleComposer } from './sale-composer'

export interface FeeTier {
  label: string
  rate: number
  paymentMethod: PaymentMethod
}

export interface GrossCandidate {
  grossAmount: number
  tier: FeeTier
}

export interface GrossEstimate {
  best: GrossCandidate
  isConfirmed: boolean
  alternatives: GrossCandidate[]
}

export function grossCandidates(netAmount: number, tiers: FeeTier[]): GrossCandidate[] {
  const netCents = toCents(netAmount)
  const candidates: GrossCandidate[] = []

  for (const tier of tiers) {
    const center = Math.round(netCents / (1 - tier.rate))

    for (let grossCents = center - 3; grossCents <= center + 3; grossCents++) {
      if (grossCents - Math.round(grossCents * tier.rate) === netCents) {
        candidates.push({ grossAmount: fromCents(grossCents), tier })
      }
    }
  }

  return candidates
}

export function estimateGrossAmount(
  netAmount: number,
  tiers: FeeTier[],
  composer: SaleComposer,
): GrossEstimate | undefined {
  const ranked = grossCandidates(netAmount, tiers)
    .map((candidate) => ({ candidate, score: scoreCandidate(candidate, composer) }))
    .sort((a, b) => b.score - a.score || a.candidate.tier.rate - b.candidate.tier.rate)

  if (!ranked.length) return undefined

  const [first, ...others] = ranked
  const withDifferentAmount = others.filter(
    (other) => other.candidate.grossAmount !== first.candidate.grossAmount,
  )
  const hasEquallyGoodAlternative = withDifferentAmount.some(
    (other) => other.score === first.score && isExactAndRound(other.score),
  )

  return {
    best: first.candidate,
    isConfirmed: closesExactly(first.score) && !hasEquallyGoodAlternative,
    alternatives: withDifferentAmount.map((other) => other.candidate),
  }
}

function scoreCandidate(candidate: GrossCandidate, composer: SaleComposer): number {
  const composition = composer.compose(candidate.grossAmount)
  const compositionScore = !composition ? 0 : composition.priceAdjustment === 0 ? 10 : 5

  return compositionScore + priceRoundness(candidate.grossAmount)
}

function closesExactly(score: number): boolean {
  return score >= 10
}

function isExactAndRound(score: number): boolean {
  return score >= 12
}

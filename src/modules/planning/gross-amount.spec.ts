import type { FeeTier } from './gross-amount'
import { estimateGrossAmount, grossCandidates } from './gross-amount'
import { SaleComposer } from './sale-composer'

describe('gross amount', () => {
  const tiers: FeeTier[] = [
    { label: 'debit', rate: 0.02, paymentMethod: 'Débito' },
    { label: 'credit', rate: 0.04, paymentMethod: 'Crédito' },
  ]

  const composer = new SaleComposer([
    { id: 'cake', name: 'Cake', price: 30, category: 'snack' },
    { id: 'lunch', name: 'Lunch', price: 23, category: 'dish' },
  ])

  it('finds every gross amount that nets the deposited value in some fee tier', () => {
    const amounts = grossCandidates(28.8, tiers).map((candidate) => candidate.grossAmount)

    expect(amounts).toContain(30)
  })

  it('confirms the gross amount when the catalog closes it exactly', () => {
    const estimate = estimateGrossAmount(28.8, tiers, composer)

    expect(estimate?.best.grossAmount).toBe(30)
    expect(estimate?.best.tier.paymentMethod).toBe('Crédito')
    expect(estimate?.isConfirmed).toBe(true)
  })

  it('marks the estimate as unconfirmed when no candidate closes exactly', () => {
    const estimate = estimateGrossAmount(40, tiers, composer)

    expect(estimate?.isConfirmed).toBe(false)
    expect(estimate?.alternatives.length).toBeGreaterThan(0)
  })
})

import type { Product } from '../catalog/catalog.types'
import { SaleComposer } from './sale-composer'

describe('SaleComposer', () => {
  const catalog: Product[] = [
    { id: 'water', name: 'Water', price: 3, category: 'drink' },
    { id: 'soda', name: 'Soda', price: 7, category: 'drink' },
    { id: 'lunch', name: 'Lunch', price: 23, category: 'dish' },
    { id: 'quiche', name: 'Quiche', price: 19.9, category: 'snack' },
    { id: 'cake', name: 'Cake', price: 30, category: 'snack' },
    { id: 'combo-10', name: 'Combo 10', price: 260, category: 'combo' },
    { id: 'combo-15', name: 'Combo 15', price: 370, category: 'combo' },
  ]

  const summary = (amount: number) =>
    new SaleComposer(catalog)
      .compose(amount)
      ?.items.map((item) => `${item.quantity}x ${item.productId} @${item.unitPrice}`)

  it('prefers a single product with quantity when the amount is exact', () => {
    expect(summary(92)).toEqual(['4x lunch @23'])
  })

  it('adjusts the line price by at most the allowed amount instead of giving a discount', () => {
    expect(summary(3.5)).toEqual(['1x water @3.5'])
  })

  it('uses one line whenever it closes the amount', () => {
    expect(summary(30)).toEqual(['1x cake @30'])
  })

  it('combines two products when one line is not enough', () => {
    expect(summary(26)).toEqual(['1x lunch @23', '1x water @3'])
    expect(summary(33)).toEqual(['1x cake @30', '1x water @3'])
  })

  it('requires a combo from the cheapest combo price on', () => {
    expect(summary(430)).toEqual(['1x combo-15 @370', '2x cake @30'])
  })

  it('never uses a combo below the cheapest combo price', () => {
    const items = summary(150) ?? []

    expect(items.some((item) => item.includes('combo'))).toBe(false)
  })

  it('returns nothing when no allowed pattern reaches the amount', () => {
    expect(summary(800)).toBeUndefined()
  })

  it('keeps the total price adjustment within the limit for the whole sale', () => {
    const composition = new SaleComposer(catalog).compose(41)
    const total = composition?.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

    expect(total).toBeCloseTo(41)
    expect(composition?.priceAdjustment ?? 0).toBeLessThanOrEqual(1)
  })
})

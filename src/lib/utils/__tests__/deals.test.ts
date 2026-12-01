import { applyBundleDeals, Deal } from '../deals'
import { CartItem } from '@/types/cart'

const makeDeal = (overrides: Partial<Deal> = {}): Deal => ({
  id: 'deal-1',
  categoryId: 'cat-keychains',
  categoryName: 'Keychains',
  quantity: 2,
  bundlePrice: '1.00',
  active: true,
  ...overrides,
})

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  productId: 'prod-1',
  categoryId: 'cat-keychains',
  name: 'Keychain',
  price: 8,
  description: '',
  imageUrl: null,
  ...overrides,
})

describe('applyBundleDeals', () => {
  it('returns full item total with no savings when no deals are active', () => {
    const items = [makeItem(), makeItem({ productId: 'prod-2' })]
    const result = applyBundleDeals(items, [makeDeal({ active: false })])
    expect(result.dealLines).toHaveLength(0)
    expect(result.dealSavings).toBe(0)
    expect(result.grandTotal).toBe(16)
  })

  it('applies deal when item count exactly equals bundle quantity', () => {
    const items = [makeItem(), makeItem({ productId: 'prod-2' })]
    const result = applyBundleDeals(items, [makeDeal()])
    expect(result.dealLines).toHaveLength(1)
    expect(result.dealLines[0].bundleCount).toBe(1)
    expect(result.grandTotal).toBe(1)
    expect(result.dealSavings).toBe(15)
  })

  it('handles partial bundle — remainder items charged at regular price', () => {
    // 3 keychains at $8 each, deal is 2 for $1: 1 bundle ($1) + 1 remainder ($8) = $9
    const items = [
      makeItem({ productId: 'p1' }),
      makeItem({ productId: 'p2' }),
      makeItem({ productId: 'p3' }),
    ]
    const result = applyBundleDeals(items, [makeDeal()])
    expect(result.dealLines[0].bundleCount).toBe(1)
    expect(result.grandTotal).toBe(9)
    expect(result.dealSavings).toBe(15)
  })

  it('applies multiple bundles when count is a multiple of quantity', () => {
    // 4 keychains at $8: 2 bundles at $1 each = $2
    const items = [
      makeItem({ productId: 'p1' }),
      makeItem({ productId: 'p2' }),
      makeItem({ productId: 'p3' }),
      makeItem({ productId: 'p4' }),
    ]
    const result = applyBundleDeals(items, [makeDeal()])
    expect(result.dealLines[0].bundleCount).toBe(2)
    expect(result.grandTotal).toBe(2)
    expect(result.dealSavings).toBe(30)
  })

  it('applies deals across multiple categories independently', () => {
    const keychain1 = makeItem({ productId: 'k1', categoryId: 'cat-keychains' })
    const keychain2 = makeItem({ productId: 'k2', categoryId: 'cat-keychains' })
    const magnet1 = makeItem({ productId: 'm1', categoryId: 'cat-magnets', price: 4 })
    const magnet2 = makeItem({ productId: 'm2', categoryId: 'cat-magnets', price: 4 })
    const magnet3 = makeItem({ productId: 'm3', categoryId: 'cat-magnets', price: 4 })

    const keychainDeal = makeDeal({ id: 'd1', categoryId: 'cat-keychains', quantity: 2, bundlePrice: '1.00' })
    const magnetDeal = makeDeal({ id: 'd2', categoryId: 'cat-magnets', categoryName: 'Magnets', quantity: 3, bundlePrice: '1.00' })

    const result = applyBundleDeals([keychain1, keychain2, magnet1, magnet2, magnet3], [keychainDeal, magnetDeal])
    expect(result.dealLines).toHaveLength(2)
    expect(result.grandTotal).toBe(2) // $1 keychains + $1 magnets
    expect(result.dealSavings).toBe(26) // saved $15 on keychains + $11 on magnets
  })

  it('skips deal when no eligible items in cart', () => {
    const item = makeItem({ categoryId: 'cat-other' })
    const result = applyBundleDeals([item], [makeDeal()])
    expect(result.dealLines).toHaveLength(0)
    expect(result.grandTotal).toBe(8)
  })

  it('skips deal when eligible count is below bundle quantity', () => {
    const result = applyBundleDeals([makeItem()], [makeDeal({ quantity: 2 })])
    expect(result.dealLines).toHaveLength(0)
    expect(result.dealSavings).toBe(0)
  })
})

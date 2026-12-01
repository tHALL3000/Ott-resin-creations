import { CartItem } from '@/types/cart'

export interface Deal {
  id: string
  categoryId: string
  categoryName: string | null
  quantity: number
  bundlePrice: string
  active: boolean
}

export interface DealLine {
  categoryName: string
  bundleCount: number
  quantity: number
  bundlePrice: number
  total: number
}

export interface CartSummary {
  dealLines: DealLine[]
  dealSavings: number
  grandTotal: number
}

export function applyBundleDeals(items: CartItem[], deals: Deal[]): CartSummary {
  const activeDeals = deals.filter((d) => d.active)
  const dealLines: DealLine[] = []
  let dealSavings = 0
  let grandTotal = items.reduce((sum, item) => sum + item.price, 0)

  for (const deal of activeDeals) {
    const eligible = items.filter((item) => item.categoryId === deal.categoryId)
    if (eligible.length === 0) continue

    const bundlePrice = parseFloat(deal.bundlePrice)
    const bundleCount = Math.floor(eligible.length / deal.quantity)
    const remainder = eligible.length % deal.quantity

    if (bundleCount === 0) continue

    const eligibleTotal = eligible.reduce((sum, item) => sum + item.price, 0)
    const bundleSubtotal = bundleCount * bundlePrice
    const remainderItems = eligible.slice(eligible.length - remainder)
    const remainderSubtotal = remainderItems.reduce((sum, item) => sum + item.price, 0)
    const dealTotal = bundleSubtotal + remainderSubtotal
    const savings = eligibleTotal - dealTotal

    dealLines.push({
      categoryName: deal.categoryName ?? deal.categoryId,
      bundleCount,
      quantity: deal.quantity,
      bundlePrice,
      total: dealTotal,
    })

    dealSavings += savings
    grandTotal -= savings
  }

  return { dealLines, dealSavings, grandTotal }
}

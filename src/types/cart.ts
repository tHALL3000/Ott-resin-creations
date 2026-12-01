export interface CartItem {
  productId: string
  categoryId: string
  name: string
  price: number
  description: string
  imageUrl: string | null
}

export interface CartState {
  items: CartItem[]
  itemCount: number
  total: number
}

export interface CustomerInfo {
  name: string
  email: string
  phone: string
}

export interface DealLineInfo {
  categoryName: string
  bundleCount: number
  quantity: number
  bundlePrice: number
  total: number
}

export interface CartInquiry {
  customer: CustomerInfo
  items: CartItem[]
  total: number
  dealLines?: DealLineInfo[]
  dealSavings?: number
  timestamp: string
}
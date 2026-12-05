'use client'

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { CartItem, CartState } from '@/types/cart'

interface CartContextType {
  cart: CartState
  addToCart: (item: CartItem) => void
  removeFromCart: (productId: string) => void
  clearCart: () => void
  isInCart: (productId: string) => boolean
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = 'ott-resin-cart'

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>({ items: [], itemCount: 0, total: 0 })
  const hasLoaded = useRef(false)

  // Declared first so it runs before hasLoaded is set on initial mount, preventing
  // the empty default state from overwriting stored cart data.
  useEffect(() => {
    if (!hasLoaded.current) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // private mode or storage quota exceeded — ignore
    }
  }, [cart])

  // Load cart once after hydration. hasLoaded is set last so the save effect above
  // correctly guards on the initial run. The cleanup resets it so React Strict Mode's
  // simulated remount re-enters the guard rather than skipping it with stale state.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage after hydration
        setCart(parsed)
      }
    } catch {
      // corrupted JSON or private mode — keep empty cart
    }
    hasLoaded.current = true
    return () => { hasLoaded.current = false }
  }, [])

  const calculateCartTotals = (items: CartItem[]) => {
    const itemCount = items.length
    const total = items.reduce((sum, item) => sum + item.price, 0)
    return { itemCount, total }
  }

  const addToCart = (item: CartItem) => {
    setCart(prevCart => {
      // Check if item already exists (shouldn't happen for unique pieces, but safety check)
      const existingItem = prevCart.items.find(cartItem => cartItem.productId === item.productId)
      if (existingItem) {
        return prevCart // Don't add duplicates
      }

      const newItems = [...prevCart.items, item]
      const { itemCount, total } = calculateCartTotals(newItems)

      return {
        items: newItems,
        itemCount,
        total
      }
    })
  }

  const removeFromCart = (productId: string) => {
    setCart(prevCart => {
      const newItems = prevCart.items.filter(item => item.productId !== productId)
      const { itemCount, total } = calculateCartTotals(newItems)

      return {
        items: newItems,
        itemCount,
        total
      }
    })
  }

  const clearCart = () => {
    setCart({
      items: [],
      itemCount: 0,
      total: 0
    })
  }

  const isInCart = (productId: string) => {
    return cart.items.some(item => item.productId === productId)
  }

  return (
    <CartContext.Provider value={{
      cart,
      addToCart,
      removeFromCart,
      clearCart,
      isInCart
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}

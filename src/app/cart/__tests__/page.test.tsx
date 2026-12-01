import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom'
import CartPage from '../page'
import { CartProvider } from '@/contexts/CartContext'
import { CartItem } from '@/types/cart'

// Mock the Header and Footer components
jest.mock('@/components/layout/Header', () => {
  return function MockHeader() {
    return <div data-testid="header">Header</div>
  }
})

jest.mock('@/components/layout/Footer', () => {
  return function MockFooter() {
    return <div data-testid="footer">Footer</div>
  }
})

// Mock fetch
global.fetch = jest.fn()

// Mock window.location by deleting the non-configurable property first, then replacing it
const locationMock = { href: '' }
Reflect.deleteProperty(window, 'location')
// @ts-ignore
window.location = locationMock

const mockCartItem: CartItem = {
  productId: 'test-product-1',
  categoryId: 'cat-coasters',
  name: 'Test Resin Coaster',
  price: 25.99,
  description: 'A beautiful handcrafted resin coaster',
  imageUrl: 'https://example.com/coaster.jpg'
}

// Helper to render component with cart context
// Pass initialCartItems to pre-populate the cart via localStorage
const renderWithCart = (initialCartItems: CartItem[] = []) => {
  if (initialCartItems.length > 0) {
    localStorage.setItem('ott-resin-cart', JSON.stringify({
      items: initialCartItems,
      itemCount: initialCartItems.length,
      total: initialCartItems.reduce((sum, item) => sum + item.price, 0)
    }))
  }

  const TestWrapper = ({ children }: { children: React.ReactNode }) => {
    return <CartProvider>{children}</CartProvider>
  }

  return render(<CartPage />, { wrapper: TestWrapper })
}

describe('CartPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    locationMock.href = ''
    // Default: deals endpoint returns empty list so the fetch doesn't throw
    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ deals: [] }),
    })
  })

  describe('Empty Cart', () => {
    it('renders empty cart state correctly', () => {
      renderWithCart()

      expect(screen.getByText('Your Cart')).toBeInTheDocument()
      expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
      expect(screen.getByText('Browse our beautiful resin art pieces and add some to your cart!')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /browse shop/i })).toBeInTheDocument()
    })

    it('shows empty cart icon', () => {
      renderWithCart()

      const cartIcon = screen.getByRole('img', { name: /smart cart icons/i })
      expect(cartIcon).toBeInTheDocument()
    })

    it('browse shop button is clickable', () => {
      renderWithCart()

      const browseButton = screen.getByRole('button', { name: /browse shop/i })
      expect(() => fireEvent.click(browseButton)).not.toThrow()
    })
  })

  describe('Customer Form', () => {
    it('renders all required form fields when cart has items', async () => {
      renderWithCart([mockCartItem])

      await waitFor(() => {
        expect(screen.getByLabelText(/full name/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /submit inquiry/i })).toBeInTheDocument()
      })
    })

    it('shows validation messages for required fields', async () => {
      renderWithCart([mockCartItem])
      const user = userEvent.setup()

      await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument())

      // HTML5 validation should prevent submission
      const nameInput = screen.getByLabelText(/full name/i)
      expect(nameInput).toBeRequired()
    })

    it('submit button is not disabled when cart has items', async () => {
      renderWithCart([mockCartItem])

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /submit inquiry/i })
        expect(submitButton).not.toBeDisabled()
      })
    })

    it('shows helpful text about payment', async () => {
      renderWithCart([mockCartItem])

      await waitFor(() => {
        expect(screen.getByText('No payment required now.')).toBeInTheDocument()
        expect(screen.getByText('Janet will contact you to arrange payment.')).toBeInTheDocument()
      })
    })
  })

  describe('Form Submission', () => {
    it('shows submit button is disabled while submitting', async () => {
      // First Once: deals fetch; Second Once: submit (slow so button stays disabled briefly)
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ deals: [] }) })
        .mockImplementationOnce(() => new Promise(resolve =>
          setTimeout(() => resolve({ ok: true, json: async () => ({ success: true }) }), 500)
        ))

      renderWithCart([mockCartItem])
      const user = userEvent.setup()

      await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument())

      await user.type(screen.getByLabelText(/full name/i), 'John Doe')
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com')
      await user.type(screen.getByLabelText(/phone number/i), '555-1234')

      const submitButton = screen.getByRole('button', { name: /submit inquiry/i })
      await user.click(submitButton)

      // Button should be disabled while submitting
      expect(submitButton).toBeDisabled()
    })

    it('handles API errors gracefully', async () => {
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ deals: [] }) })
        .mockRejectedValueOnce(new Error('API Error'))

      window.alert = jest.fn()

      renderWithCart([mockCartItem])
      const user = userEvent.setup()

      await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument())

      await user.type(screen.getByLabelText(/full name/i), 'John Doe')
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com')
      await user.type(screen.getByLabelText(/phone number/i), '555-1234')

      await user.click(screen.getByRole('button', { name: /submit inquiry/i }))

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('There was an error submitting your inquiry. Please try again.')
      })
    })
  })

  describe('Success State', () => {
    it('shows success message after successful submission', async () => {
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ deals: [] }) })
        .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) })

      renderWithCart([mockCartItem])
      const user = userEvent.setup()

      await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument())

      await user.type(screen.getByLabelText(/full name/i), 'John Doe')
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com')
      await user.type(screen.getByLabelText(/phone number/i), '555-1234')

      await user.click(screen.getByRole('button', { name: /submit inquiry/i }))

      await waitFor(() => {
        expect(screen.getByText('Inquiry Submitted!')).toBeInTheDocument()
        expect(screen.getByText(/Thank you for your purchase inquiry/)).toBeInTheDocument()
        expect(screen.getByText(/Janet will be reaching out to you within 24 hours/)).toBeInTheDocument()
      })
    })

    it('shows continue shopping button in success state', async () => {
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ deals: [] }) })
        .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) })

      renderWithCart([mockCartItem])
      const user = userEvent.setup()

      await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument())

      await user.type(screen.getByLabelText(/full name/i), 'John Doe')
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com')
      await user.type(screen.getByLabelText(/phone number/i), '555-1234')

      await user.click(screen.getByRole('button', { name: /submit inquiry/i }))

      await waitFor(() => {
        const continueButton = screen.getByRole('button', { name: /continue shopping/i })
        expect(continueButton).toBeInTheDocument()
      })
    })
  })

  describe('Page Structure', () => {
    it('renders the page title', () => {
      renderWithCart()

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your Cart')
    })
  })

  describe('Accessibility', () => {
    it('has proper heading structure', () => {
      renderWithCart()

      const mainHeading = screen.getByRole('heading', { level: 1 })
      expect(mainHeading).toHaveTextContent('Your Cart')
    })

    it('has proper labels for form inputs when cart has items', async () => {
      renderWithCart([mockCartItem])

      await waitFor(() => {
        expect(screen.getByLabelText(/full name/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument()
      })
    })

    it('shows browse shop button when cart is empty', () => {
      renderWithCart()

      expect(screen.getByRole('button', { name: /browse shop/i })).toBeInTheDocument()
    })

    it('shows submit inquiry button when cart has items', async () => {
      renderWithCart([mockCartItem])

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /submit inquiry/i })).toBeInTheDocument()
      })
    })
  })
})

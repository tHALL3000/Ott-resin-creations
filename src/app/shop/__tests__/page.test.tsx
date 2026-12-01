import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import ShopPage from '../page'

// Mock Next.js components
jest.mock('next/link', () => {
  return function MockLink({ children, href }: { children: React.ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  }
})

// Mock Header and Footer components
jest.mock('@/components/layout/Header', () => {
  return function MockHeader() {
    return <header data-testid="header">Header</header>
  }
})

jest.mock('@/components/layout/Footer', () => {
  return function MockFooter() {
    return <footer data-testid="footer">Footer</footer>
  }
})

// Mock ScrollToTop (uses IntersectionObserver which is not available in jsdom)
jest.mock('@/components/ui/ScrollToTop', () => {
  return function MockScrollToTop() {
    return null
  }
})

// Mock fetch for API calls
const mockFetch = jest.fn()
global.fetch = mockFetch

// Mock data — categories require productType to appear in sections
const mockCategories = [
  {
    id: '1',
    name: 'Coasters',
    slug: 'coasters',
    description: 'Functional art for your home',
    hero: 'Protect your surfaces in style',
    featured: true,
    productType: 'resin' as const
  },
  {
    id: '2',
    name: 'Seconds Sale',
    slug: 'seconds-sale',
    description: 'Quality pieces with minor imperfections',
    hero: 'Beautiful art at unbeatable prices',
    featured: true,
    productType: 'resin' as const
  },
  {
    id: '3',
    name: 'Trays',
    slug: 'trays',
    description: 'Beautiful serving trays',
    hero: 'Elevate your space',
    featured: false,
    productType: 'resin' as const
  }
]

const mockProducts = [
  {
    id: '1',
    categoryId: '1',
    name: 'Ocean Wave Coaster Set',
    description: 'Set of 4 ocean-inspired coasters',
    price: '$35',
    image: 'Ocean Coasters',
    imageUrl: 'https://drive.google.com/file/d/1mkK3dFLcp_1GifLEQ0mAUlWvWPRs04cO/view',
    inStock: true,
    featured: true,
    inventoryCount: 5,
    categoryName: 'Coasters',
    categorySlug: 'coasters',
    productType: 'resin' as const
  },
  {
    id: '2',
    categoryId: '2',
    name: 'B-Grade Ocean Coasters',
    description: 'Set of 4 with minor imperfections',
    price: '$20',
    image: 'B-Grade Coasters',
    imageUrl: 'https://drive.google.com/file/d/1test123/view',
    inStock: true,
    featured: true,
    inventoryCount: 3,
    categoryName: 'Seconds Sale',
    categorySlug: 'seconds-sale',
    productType: 'resin' as const
  },
  {
    id: '3',
    categoryId: '3',
    name: 'Large Serving Tray',
    description: 'Beautiful rectangular tray',
    price: '$95',
    image: 'Serving Tray',
    imageUrl: null,
    inStock: true,
    featured: false,
    inventoryCount: 2,
    categoryName: 'Trays',
    categorySlug: 'trays',
    productType: 'resin' as const
  }
]

describe('ShopPage', () => {
  beforeEach(() => {
    mockFetch.mockClear()
    // Default: handles settings and deals fetches gracefully
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ deals: [], settings: { springSaleActive: false, salePercentage: 50 } }),
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('renders the page with header and footer', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: [] }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: [] }) })

    render(<ShopPage />)

    expect(screen.getByTestId('header')).toBeInTheDocument()
    expect(screen.getByTestId('footer')).toBeInTheDocument()
  })

  it('fetches products, categories, settings, and deals from API', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/products')
      expect(mockFetch).toHaveBeenCalledWith('/api/categories')
      expect(mockFetch).toHaveBeenCalledWith('/api/deals?active=true')
      expect(mockFetch).toHaveBeenCalledTimes(4) // products, categories, settings, deals
    })
  })

  it('displays resin category section when resin categories exist', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      expect(screen.getByText('Resin Creations')).toBeInTheDocument()
    })

    await waitFor(() => {
      expect(screen.getByText('Coasters')).toBeInTheDocument()
      expect(screen.getByText('Seconds Sale')).toBeInTheDocument()
    })
  })

  it('displays more resin categories section for non-featured categories', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      expect(screen.getByText('More Resin Categories')).toBeInTheDocument()
    })

    await waitFor(() => {
      const moreCategoriesSection = screen.getByText('More Resin Categories').closest('section')
      const traysInMore = screen.getAllByText('Trays').some(el => moreCategoriesSection?.contains(el))
      expect(traysInMore).toBe(true)
    })
  })

  it('shows featured product images for category cards', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      const images = screen.getAllByAltText(/Collection/)
      expect(images.length).toBeGreaterThan(0)
    })

    await waitFor(() => {
      const coasterImage = screen.getByAltText('Coasters Collection')
      expect(coasterImage).toHaveAttribute('src', expect.stringContaining('drive.google.com/thumbnail'))
    })
  })

  it('converts Google Drive URLs to thumbnail format', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      const coasterImage = screen.getByAltText('Coasters Collection')
      expect(coasterImage).toHaveAttribute('src', 'https://drive.google.com/thumbnail?id=1mkK3dFLcp_1GifLEQ0mAUlWvWPRs04cO&sz=w800')
    })
  })

  it('creates proper category links using slugs', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      const coasterLink = screen.getAllByRole('link').find(link =>
        link.getAttribute('href') === '/shop/coasters'
      )
      expect(coasterLink).toBeInTheDocument()

      const secondsLink = screen.getAllByRole('link').find(link =>
        link.getAttribute('href') === '/shop/seconds-sale'
      )
      expect(secondsLink).toBeInTheDocument()
    })
  })

  it('handles API errors gracefully by showing error state', async () => {
    mockFetch
      .mockRejectedValueOnce(new Error('API Error'))
      .mockRejectedValueOnce(new Error('API Error'))

    render(<ShopPage />)

    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument()
    })
  })

  it('shows "Coming Soon" for categories with no matching products', async () => {
    const emptyCategories = [
      {
        id: '4',
        name: 'Empty Category',
        slug: 'empty',
        description: 'No products yet',
        hero: 'Coming soon',
        featured: true,
        productType: 'resin' as const
      }
    ]

    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: [] }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: emptyCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      expect(screen.getByText('Coming Soon')).toBeInTheDocument()
    })
  })

  it('correctly renders all categories after data loads', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(async () => {
      expect(mockFetch).toHaveBeenCalledTimes(4)

      const coastersElements = screen.queryAllByText('Coasters')
      const secondsSaleElements = screen.queryAllByText('Seconds Sale')
      const traysElements = screen.queryAllByText('Trays')

      expect(coastersElements.length).toBeGreaterThan(0)
      expect(secondsSaleElements.length).toBeGreaterThan(0)
      expect(traysElements.length).toBeGreaterThan(0)
    }, { timeout: 3000 })
  })

  it('displays featured products as category card images', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ products: mockProducts }) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ categories: mockCategories }) })

    render(<ShopPage />)

    await waitFor(() => {
      const images = screen.getAllByAltText(/Collection/)
      expect(images.length).toBeGreaterThan(0)

      const coastersImage = screen.queryByAltText('Coasters Collection')
      const secondsSaleImage = screen.queryByAltText('Seconds Sale Collection')

      expect(coastersImage).toBeInTheDocument()
      expect(secondsSaleImage).toBeInTheDocument()
    })
  })
})

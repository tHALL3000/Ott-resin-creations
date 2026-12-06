'use client'

import { notFound } from 'next/navigation'
import { useEffect, useState, use } from 'react'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import CategoryHero from '@/components/shop/CategoryHero'
import ProductsSection from '@/components/shop/ProductsSection'
import CustomOrderCTA from '@/components/shop/CustomOrderCTA'
import CustomOrderForm from '@/components/forms/CustomOrderForm'
import { useCategoryData } from '@/hooks/useCategoryData'
import styles from './category.module.scss'

interface CategoryPageProps {
  params: Promise<{
    category: string
  }>
}

interface SiteSettings {
  springSaleActive: boolean
  holidaySaleActive: boolean
  salePercentage: number
}

function formatDealLabel(quantity: number, bundlePrice: string): string {
  const price = parseFloat(bundlePrice)
  return `${quantity} for $${price % 1 === 0 ? price.toFixed(0) : price.toFixed(2)}`
}

export default function CategoryPage({ params }: CategoryPageProps) {
  const { category: categorySlug } = use(params)
  const {
    category,
    products,
    loading,
    error
  } = useCategoryData(categorySlug)

  const [settings, setSettings] = useState<SiteSettings>({
    springSaleActive: false,
    holidaySaleActive: false,
    salePercentage: 50
  })
  const [dealLabel, setDealLabel] = useState<string | undefined>(undefined)

  useEffect(() => {
    async function fetchSettings() {
      try {
        const response = await fetch('/api/settings')
        if (response.ok) {
          const data = await response.json()
          setSettings(data.settings)
        }
      } catch (error) {
        console.error('Error fetching settings:', error)
      }
    }
    fetchSettings()
  }, [])

  useEffect(() => {
    if (!category) return
    async function fetchDeal() {
      try {
        const response = await fetch('/api/deals?active=true')
        if (response.ok) {
          const data = await response.json()
          const match = data.deals.find((d: { categoryId: string; quantity: number; bundlePrice: string }) => d.categoryId === category!.id)
          if (match) setDealLabel(formatDealLabel(match.quantity, match.bundlePrice))
        }
      } catch {
        // deal badge is non-critical, fail silently
      }
    }
    fetchDeal()
  }, [category])

  // Handle error states
  if (error && error.includes('not found')) {
    notFound()
  }

  if (error) {
    return (
      <div className={styles.pageContainer}>
        <Header />
        <main className={styles.errorMain}>
          <div className={styles.errorContent}>
            <h1 className={styles.errorTitle}>Something went wrong</h1>
            <p className={styles.errorDescription}>We're having trouble loading this category. Please try again later.</p>
            <button 
              onClick={() => window.location.reload()} 
              className={styles.errorButton}
            >
              Try Again
            </button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }


  // Loading state
  if (loading || !category) {
    return (
      <div className={styles.pageContainer}>
        <Header />
        <main className={styles.mainContent}>
          {/* Loading skeleton */}
          <section className={styles.loadingHero}>
            <div className={styles.loadingHeroContainer}>
              <div className={styles.loadingHeroTitle}></div>
              <div className={styles.loadingHeroSubtitle}></div>
            </div>
          </section>
          <div className={styles.loadingProducts}>
            <div className={styles.loadingProductsContainer}>
              <div className={styles.loadingProductsTitle}></div>
              <div className={styles.loadingGrid}>
                {[...Array(6)].map((_, i) => (
                  <div key={i} className={styles.loadingCard}>
                    <div className={styles.loadingCardImage}></div>
                    <div className={styles.loadingCardContent}>
                      <div className={styles.loadingCardTitle}></div>
                      <div className={styles.loadingCardDescription}></div>
                      <div className={styles.loadingCardPrice}></div>
                    </div>
                  </div>
                ))}</div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className={styles.pageContainer}>
      <Header />
      
      <main className={styles.mainContent}>
        <CategoryHero category={category} />
        
        <ProductsSection
          title="All Products"
          products={products}
          loading={loading}
          variant="regular"
          backgroundColor="gray"
          springSaleActive={settings.springSaleActive || settings.holidaySaleActive}
          salePercentage={settings.salePercentage}
          dealLabel={dealLabel}
        />

        {/* Show message if no products */}
        {!loading && products.length === 0 && (
          <section className={styles.emptySection}>
            <div className={styles.emptyContainer}>
              <h2 className={styles.emptyTitle}>Coming Soon!</h2>
              <p className={styles.emptyDescription}>
                We're working on amazing {category.name.toLowerCase()} pieces for you. 
                In the meantime, why not create something custom?
              </p>
            </div>
          </section>
        )}
        
        <CustomOrderCTA categoryName={category.name} />
      </main>

      <Footer />
    </div>
  )
}
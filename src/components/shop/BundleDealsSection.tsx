import styles from './BundleDealsSection.module.scss'
import { Deal } from '@/lib/utils/deals'

interface BundleDealsSectionProps {
  deals: Deal[]
}

function formatDealLabel(deal: Deal): string {
  const price = parseFloat(deal.bundlePrice)
  return `${deal.quantity} for $${price % 1 === 0 ? price.toFixed(0) : price.toFixed(2)}`
}

export default function BundleDealsSection({ deals }: BundleDealsSectionProps) {
  const activeDeals = deals.filter((d) => d.active)
  if (activeDeals.length === 0) return null

  return (
    <section className={styles.section}>
      <div className={styles.container}>
        <h2 className={styles.heading}>Bundle Deals</h2>
        <div className={styles.grid}>
          {activeDeals.map((deal) => (
            <div key={deal.id} className={styles.card}>
              <span className={styles.label}>{formatDealLabel(deal)}</span>
              <span className={styles.category}>{deal.categoryName}</span>
              <span className={styles.hint}>Add {deal.quantity} to your cart</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

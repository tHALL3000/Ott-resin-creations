import { config } from 'dotenv'
config({ path: '.env.local' })

import { drizzle } from 'drizzle-orm/neon-serverless'
import { Pool, neonConfig } from '@neondatabase/serverless'
import { eq } from 'drizzle-orm'
import { categories, deals } from '@/lib/db/schema'

neonConfig.fetchConnectionCache = true
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const db = drizzle(pool)

const launchDeals = [
  { slug: 'magnets',   quantity: 3, bundlePrice: '1.00' },
  { slug: 'keychains', quantity: 2, bundlePrice: '1.00' },
  { slug: 'ornaments', quantity: 2, bundlePrice: '1.00' },
]

async function seedDeals() {
  try {
    console.log('Seeding deals...')

    for (const deal of launchDeals) {
      const [category] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.slug, deal.slug))
        .limit(1)

      if (!category) {
        console.warn(`⚠️  Category not found for slug "${deal.slug}" — skipping`)
        continue
      }

      await db
        .insert(deals)
        .values({ categoryId: category.id, quantity: deal.quantity, bundlePrice: deal.bundlePrice, active: false })
        .onConflictDoNothing()

      console.log(`✓ Deal seeded: ${deal.quantity} for $${deal.bundlePrice} (${deal.slug})`)
    }

    console.log('Deals seeded. Activate them from the admin dashboard when ready.')
    process.exit(0)
  } catch (error) {
    console.error('Error seeding deals:', error)
    process.exit(1)
  }
}

seedDeals()

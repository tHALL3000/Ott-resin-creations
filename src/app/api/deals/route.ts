import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { deals, categories } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { requireAdmin } from '@/lib/auth/adminAuth'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const activeOnly = searchParams.get('active') === 'true'

    const query = db
      .select({
        id: deals.id,
        categoryId: deals.categoryId,
        categoryName: categories.name,
        quantity: deals.quantity,
        bundlePrice: deals.bundlePrice,
        active: deals.active,
      })
      .from(deals)
      .leftJoin(categories, eq(deals.categoryId, categories.id))

    const rows = activeOnly
      ? await query.where(eq(deals.active, true))
      : await query

    return NextResponse.json({ deals: rows })
  } catch (error) {
    console.error('Error fetching deals:', error)
    return NextResponse.json({ error: 'Failed to fetch deals' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const body = await request.json()
    const { categoryId, quantity, bundlePrice, active } = body

    if (!categoryId || !quantity || !bundlePrice) {
      return NextResponse.json({ error: 'categoryId, quantity, and bundlePrice are required' }, { status: 400 })
    }
    if (quantity < 2) {
      return NextResponse.json({ error: 'quantity must be at least 2' }, { status: 400 })
    }
    if (parseFloat(bundlePrice) <= 0) {
      return NextResponse.json({ error: 'bundlePrice must be greater than 0' }, { status: 400 })
    }

    const existing = await db
      .select({ id: deals.id })
      .from(deals)
      .where(eq(deals.categoryId, categoryId))
      .limit(1)

    if (existing.length > 0) {
      return NextResponse.json({ error: 'A deal already exists for this category' }, { status: 400 })
    }

    const [newDeal] = await db
      .insert(deals)
      .values({ categoryId, quantity, bundlePrice: String(bundlePrice), active: active ?? false })
      .returning()

    return NextResponse.json({ deal: newDeal })
  } catch (error) {
    console.error('Error creating deal:', error)
    return NextResponse.json({ error: 'Failed to create deal' }, { status: 500 })
  }
}

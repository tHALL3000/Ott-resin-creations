import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { categories } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/auth/adminAuth'

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const body = await request.json()
    const { name, slug, description, hero, productType, featured } = body

    const [newCategory] = await db
      .insert(categories)
      .values({
        name,
        slug,
        description,
        hero,
        productType: productType ?? 'resin',
        featured: featured ?? false
      })
      .returning()

    return NextResponse.json({
      success: true,
      category: newCategory
    })

  } catch (error) {
    console.error('Error adding category:', error)
    return NextResponse.json(
      { error: 'Failed to add category' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const allCategories = await db.select().from(categories)

    // Sort categories alphabetically by name
    const sortedCategories = allCategories.sort((a, b) =>
      a.name.localeCompare(b.name)
    )

    return NextResponse.json({ categories: sortedCategories })

  } catch (error) {
    console.error('Error fetching categories:', error)
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    )
  }
}
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { deals } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { requireAdmin } from '@/lib/auth/adminAuth'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await params
    const body = await request.json()
    const { quantity, bundlePrice, active } = body

    const updates: Partial<{ quantity: number; bundlePrice: string; active: boolean; updatedAt: Date }> = {
      updatedAt: new Date(),
    }
    if (quantity !== undefined) updates.quantity = quantity
    if (bundlePrice !== undefined) updates.bundlePrice = String(bundlePrice)
    if (active !== undefined) updates.active = active

    const [updated] = await db
      .update(deals)
      .set(updates)
      .where(eq(deals.id, id))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: 'Deal not found' }, { status: 404 })
    }

    return NextResponse.json({ deal: updated })
  } catch (error) {
    console.error('Error updating deal:', error)
    return NextResponse.json({ error: 'Failed to update deal' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await params

    const [deleted] = await db
      .delete(deals)
      .where(eq(deals.id, id))
      .returning({ id: deals.id })

    if (!deleted) {
      return NextResponse.json({ error: 'Deal not found' }, { status: 404 })
    }

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error('Error deleting deal:', error)
    return NextResponse.json({ error: 'Failed to delete deal' }, { status: 500 })
  }
}

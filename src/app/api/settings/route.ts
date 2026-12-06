import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { siteSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { requireAdmin } from '@/lib/auth/adminAuth'

// GET - Fetch site settings
export async function GET() {
  try {
    // Get the first (and should be only) settings record
    const settings = await db.select().from(siteSettings).limit(1)

    // If no settings exist, create default settings
    if (settings.length === 0) {
      const newSettings = await db.insert(siteSettings).values({
        springSaleActive: false,
        holidaySaleActive: false,
        salePercentage: '50.00'
      }).returning()

      return NextResponse.json({
        success: true,
        settings: {
          springSaleActive: newSettings[0].springSaleActive,
          holidaySaleActive: newSettings[0].holidaySaleActive,
          salePercentage: parseFloat(newSettings[0].salePercentage)
        }
      })
    }

    return NextResponse.json({
      success: true,
      settings: {
        springSaleActive: settings[0].springSaleActive,
        holidaySaleActive: settings[0].holidaySaleActive,
        salePercentage: parseFloat(settings[0].salePercentage)
      }
    })
  } catch (error) {
    console.error('Error fetching settings:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch settings' },
      { status: 500 }
    )
  }
}

// PUT - Update site settings
export async function PUT(request: NextRequest) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const body = await request.json()
    const { springSaleActive, holidaySaleActive, salePercentage } = body

    // Validate input — each flag is optional; validate only what was sent
    if (springSaleActive !== undefined && typeof springSaleActive !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'springSaleActive must be a boolean' },
        { status: 400 }
      )
    }

    if (holidaySaleActive !== undefined && typeof holidaySaleActive !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'holidaySaleActive must be a boolean' },
        { status: 400 }
      )
    }

    if (salePercentage !== undefined) {
      const percentage = parseFloat(salePercentage)
      if (isNaN(percentage) || percentage < 0 || percentage > 100) {
        return NextResponse.json(
          { success: false, error: 'salePercentage must be between 0 and 100' },
          { status: 400 }
        )
      }
    }

    // Get existing settings
    const existing = await db.select().from(siteSettings).limit(1)

    let updatedSettings

    if (existing.length === 0) {
      updatedSettings = await db.insert(siteSettings).values({
        springSaleActive: springSaleActive ?? false,
        holidaySaleActive: holidaySaleActive ?? false,
        salePercentage: salePercentage?.toString() || '50.00'
      }).returning()
    } else {
      updatedSettings = await db.update(siteSettings)
        .set({
          ...(springSaleActive !== undefined && { springSaleActive }),
          ...(holidaySaleActive !== undefined && { holidaySaleActive }),
          salePercentage: salePercentage?.toString() || existing[0].salePercentage,
          updatedAt: new Date()
        })
        .where(eq(siteSettings.id, existing[0].id))
        .returning()
    }

    return NextResponse.json({
      success: true,
      settings: {
        springSaleActive: updatedSettings[0].springSaleActive,
        holidaySaleActive: updatedSettings[0].holidaySaleActive,
        salePercentage: parseFloat(updatedSettings[0].salePercentage)
      }
    })
  } catch (error) {
    console.error('Error updating settings:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update settings' },
      { status: 500 }
    )
  }
}

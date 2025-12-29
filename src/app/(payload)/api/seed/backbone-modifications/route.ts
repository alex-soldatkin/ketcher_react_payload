import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { backboneModificationsData } from '@/data/backboneModifications'

/**
 * API endpoint to seed backbone modifications from Ketcher data
 * POST /api/seed/backbone-modifications
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config })

    // Check if already seeded
    const existing = await payload.count({
      collection: 'backbone-modifications',
    })

    if (existing.totalDocs > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Backbone modifications already seeded (${existing.totalDocs} existing)`,
          count: existing.totalDocs,
        },
        { status: 400 }
      )
    }

    // Seed the modifications
    const created = []
    for (const mod of backboneModificationsData) {
      const doc = await payload.create({
        collection: 'backbone-modifications',
        data: mod,
      })
      created.push(doc)
    }

    return NextResponse.json({
      success: true,
      message: `Successfully seeded ${created.length} backbone modifications`,
      count: created.length,
      modifications: created.map(m => ({
        name: m.name,
        ketcherSymbol: m.ketcherSymbol,
        designator: m.designator,
      })),
    })
  } catch (error) {
    console.error('Error seeding backbone modifications:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to seed backbone modifications',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

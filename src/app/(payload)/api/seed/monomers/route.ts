import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import fs from 'fs'
import path from 'path'

/**
 * API endpoint to seed monomers from processed. json
 * POST /api/seed/monomers
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config })

    // Check if already seeded
    const existing = await payload.count({
      collection: 'monomers',
    })

    if (existing.totalDocs > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Monomers already seeded (${existing.totalDocs} existing)`,
          count: existing.totalDocs,
        },
       { status: 400 }
      )
    }

    // Read processed.json
    const processedPath = path.join(process.cwd(), 'processed_data', 'processed.json')
    
    if (!fs.existsSync(processedPath)) {
      return NextResponse.json(
        {
          success: false,
          message: 'processed.json not found. Please run the monomer extraction script first.',
        },
        { status: 404 }
      )
    }

    const processedData = JSON.parse(fs.readFileSync(processedPath, 'utf-8'))
    
    // processed.json is an object, not an array
    // Keys are like "monomerTemplate-{code}___{name}"
    // Values have: code, name, weight, extinction, description, types
    const monomerEntries = Object.entries(processedData);
    
    if (monomerEntries.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'No monomers found in processed.json',
        },
        { status: 400 }
      )
    }

    // Seed the monomers
    const created = []
    for (const [key, monomer] of monomerEntries) {
      try {
        let name = monomer.fullName || monomer.name;
        let designator = monomer.code || monomer.alias;
        
        // If properties missing, parse from key: monomerTemplate-CODE___NAME
        if (!name || !designator) {
            const match = key.match(/monomerTemplate-([^_]+)___(.*)/);
            if (match) {
                if (!designator) designator = match[1];
                if (!name) name = match[2];
            }
        }
        
        // Fallback if regex failed (e.g. key format different)
        if (!name) name = key;
        if (!designator) designator = '';

        // Cleanup name: Replace underscores with spaces
        if (name) {
            name = name.replace(/_+/g, ' ').trim();
        }

        const data: any = {
          name: name,
          designator: designator,
          formulaWeight: monomer.weight || null,
          extinctionCoefficient: monomer.extinction || null,
          type: monomer.types || ['internal'], // Default to internal if not specified
          ketcherJson: monomer, // Store full definition
        }
        
        const doc = await payload.create({
          collection: 'monomers',
          data,
        })
        created.push(doc)
      } catch (error) {
        console.error(`Failed to create monomer ${monomer.name}:`, error)
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully seeded ${created.length} monomers`,
      count: created.length,
    })
  } catch (error) {
    console.error('Error seeding monomers:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to seed monomers',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

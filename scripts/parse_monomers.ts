/**
 * Script to extract full monomer definitions from Ketcher's native library
 * 
 * This script reads ketcher-core's monomers.ket file and extracts valid KET templates
 * for all monomers (bases, sugars, phosphates, peptides, etc.).
 * These templates include ATOMS and BONDS, which are required for correct rendering.
 * 
 * Usage:
 *   npx tsx scripts/parse_monomers.ts
 * 
 * Output:
 *   processed_data/processed.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to the authoritative Ketcher library
const KETCHER_CORE_MONOMERS_PATH = path.join(
  __dirname, 
  '../../ketcher/packages/ketcher-core/src/application/editor/data/monomers.ket'
);

// Output path
const OUTPUT_PATH = path.join(__dirname, '../processed_data/processed.json');

interface KetMonomerTemplate {
  type: 'monomerTemplate';
  id: string;
  class?: string;
  alias?: string;
  atoms: any[];
  bonds?: any[];
  attachmentPoints?: any[];
  [key: string]: any;
}

interface KetRoot {
  root: {
    templates: { $ref: string }[];
  };
  [key: string]: any;
}

async function main() {
  console.log('Starting Monomer Library Extraction...');
  
  if (!fs.existsSync(KETCHER_CORE_MONOMERS_PATH)) {
    console.error(`Error: Source file not found at ${KETCHER_CORE_MONOMERS_PATH}`);
    process.exit(1);
  }

  try {
    const rawData = fs.readFileSync(KETCHER_CORE_MONOMERS_PATH, 'utf-8');
    const ketData: KetRoot = JSON.parse(rawData);
    
    if (!ketData.root || !ketData.root.templates) {
      console.error('Error: Invalid KET file structure (missing root.templates)');
      process.exit(1);
    }

    const templates: Record<string, KetMonomerTemplate> = {};
    let count = 0;

    // Iterate through all template references
    for (const refObj of ketData.root.templates) {
      const refKey = refObj.$ref;
      if (!refKey) continue;

      const template = ketData[refKey];
      if (!template) {
        console.warn(`Warning: Template reference ${refKey} not found in root object`);
        continue;
      }

      // We want to store the full template object
      // The key in processed.json should match what the converter expects
      // Convert logic expects keys like "monomerTemplate-A___Adenine"
      
      // Clean up the object? 
      // We keep it as is, but ensure type is set
      const cleanTemplate = {
        ...template,
        type: 'monomerTemplate' as const // Ensure explicit type
      };

      templates[refKey] = cleanTemplate;
      count++;
    }

    console.log(`Extracted ${count} monomer templates.`);
    
    // Ensure output dir exists
    const outputDir = path.dirname(OUTPUT_PATH);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(templates, null, 2), 'utf-8');
    console.log(`✓ Successfully wrote valid KET templates to ${OUTPUT_PATH}`);
    
    // Validation check
    const phosphate = Object.values(templates).find(t => t.class === 'Phosphate');
    if (phosphate && phosphate.atoms && phosphate.atoms.length > 0) {
       console.log(`Validation: Phosphate template found with ${phosphate.atoms.length} atoms.`);
    } else {
       console.warn('Validation Warning: Could not find a valid Phosphate template with atoms.');
    }

  } catch (e) {
    console.error('Failed to parse monomers.ket:', e);
    process.exit(1);
  }
}

// Run
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}


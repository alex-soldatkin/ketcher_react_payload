import type { CollectionConfig } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Map file extensions to format values
const extensionToFormat: Record<string, string> = {
  '.ket': 'ket',
  '.mol': 'mol',
  '.fasta': 'fasta',
  '.fa': 'fasta',
  '.smi': 'smiles',
  '.smiles': 'smiles',
  '.cdxml': 'cdxml',
  '.helm': 'helm',
}

export const StructureFiles: CollectionConfig = {
  slug: 'structure-files',
  admin: {
    useAsTitle: 'filename',
    description: 'Chemical structure files (KET, MOL, CDXML) for sequences',
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: anyone,
    update: authenticated,
  },
  hooks: {
    beforeValidate: [
      ({ data, req, operation }) => {
        // Only auto-detect format on create or if filename is being updated
        if (operation === 'update' && !req.file && !data?.filename) {
          // Skip format detection for partial updates that don't include filename
          return data;
        }
        
        // Auto-detect format from filename extension
        const uploadedFilename = req.file?.name || data?.filename || '';
        if (uploadedFilename && !data?.format) {
          const ext = path.extname(uploadedFilename).toLowerCase();
          const detectedFormat = extensionToFormat[ext];
          if (detectedFormat) {
            return { ...data, format: detectedFormat };
          }
        }
        return data;
      },
    ],
  },
  upload: {
    staticDir: path.resolve(dirname, '../../public/structures'),
    mimeTypes: [
      'application/json',
      'chemical/x-mdl-molfile',
      'chemical/x-mol',
      'text/plain',
      'application/octet-stream',  // Many browsers send this for unknown types
      'application/xml',           // CDXML files
      'text/xml',                  // Alternative XML MIME type
    ],
  },
  fields: [
    {
      name: 'version',
      type: 'number',
      defaultValue: 1,
      admin: {
        description: 'Version number of this structure file',
      },
    },
    {
      name: 'format',
      type: 'select',
      options: [
        { label: 'KET (Ketcher JSON)', value: 'ket' },
        { label: 'MOL V3000', value: 'mol' },
        { label: 'FASTA', value: 'fasta' },
        { label: 'SMILES', value: 'smiles' },
        { label: 'CDXML', value: 'cdxml' },
        { label: 'HELM', value: 'helm' },
      ],
      defaultValue: 'ket',
      admin: {
        description: 'Format of the structure file (auto-detected from extension)',
      },
    },
    {
      name: 'extractedSequence',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Sequence extracted from structure at save time',
      },
    },
  ],
}


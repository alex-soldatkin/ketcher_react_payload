import type { CollectionConfig } from 'payload'

export const Sequences: CollectionConfig = {
  slug: 'sequences',
  admin: {
    useAsTitle: 'name',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Sequence Name',
    },
    {
      name: 'sequence',
      type: 'text',
      label: 'Sequence (Text)',
      admin: {
        description: 'Format: ATGAT[FAM](1)',
        hidden: true,
      },
      hooks: {
        beforeChange: [
          ({ value, data }) => {
            // Ensure sequence is preserved if passed, or use existing
            return value || data?.sequence;
          }
        ]
      }
    },
    // Hidden field for sync detection
    {
      name: 'lastSyncedSequence',
      type: 'text',
      admin: {
        hidden: true,
      },
    },
    // Active structure file relationship
    {
      name: 'activeStructure',
      type: 'relationship',
      relationTo: 'structure-files',
      label: 'Active Structure',
      admin: {
        description: 'Currently loaded structure file',
        hidden: true,
      },
    },
    // All associated structure files
    {
      name: 'structureFiles',
      type: 'relationship',
      relationTo: 'structure-files',
      hasMany: true,
      label: 'Structure Files',
      admin: {
        description: 'All structure file versions for this sequence',
      },
    },
    // {
    //   name: 'ketcherTool',
    //   type: 'ui',
    //   label: 'Ketcher Editor (Original)',
    //   admin: {
    //     components: {
    //       Field: '@/components/Ketcher/KetcherField#KetcherField',
    //     }
    //   }
    // },
    // New standalone version with CDXML support - swap with above for testing
    {
      name: 'ketcherStandaloneTool',
      type: 'ui',
      label: 'Ketcher Editor (Standalone w/ CDXML)',
      admin: {
        components: {
          Field: '@/components/Ketcher/KetcherStandaloneField#KetcherStandaloneField',
        },
      }
    }
  ],
}


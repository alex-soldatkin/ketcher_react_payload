import type { CollectionConfig } from 'payload'
import { invalidateMonomersCache } from '@/lib/monomersCache'

export const Monomers: CollectionConfig = {
  slug: 'monomers',
  labels: {
    singular: 'Monomer',
    plural: 'Monomers',
  },
  admin: {
    useAsTitle: 'name',
    description:
      'List of monomers (modified and unmodified) that can be added to sequences, including wobbles.' +
      ' This will be used to calculate sequence properties such as length and formula mass and to generate machine-readable files for synthesisers.',
    group: 'Lab management',
    defaultColumns: ['name', 'designator'],
    components: {
      beforeListTable: ['@/components/Monomers/SeedMonomersOnly'],
    },
  },
  access: {
    read: () => true,
    create: () => true,
    update: () => true,
    delete: () => true,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          unique: true,
          label: 'Monomer name',
          admin: {
            width: '25%',
          },
        },
        {
          name: 'designator',
          type: 'text',
          required: true,
          label: 'Designator in sequence',
          admin: {
            width: '25%',
            description:
              'The string used to represent this modification in sequences (e.g., "Am" for 2\'-O-methyladenosine). Please input without square brackets.',
          },
        },
        {
          name: 'formulaWeight',
          type: 'number',
          required: false,
          label: 'Formula weight',
          admin: {
            description: 'Formula weight of the monomer (Δ molecular weight in sequence).',
            width: '25%',
          },
        },
        {
          name: 'extinctionCoefficient',
          type: 'number',
          required: false,
          label: 'Extinction coefficient (cm⁻¹ M⁻¹)',
          admin: {
            description: 'Extinction coefficient at 260 nm in cm⁻¹ M⁻¹ for this monomer.',
            width: '25%',
          },
        },
      ],
    },

    {
      type: 'row',
      fields: [
        {
          name: 'type',
          type: 'select',
          label: 'Modification type',
          hasMany: true,
          options: [
            {
              label: "5'",
              value: '5prime',
            },
            {
              label: "3'",
              value: '3prime',
            },
            {
              label: 'Internal',
              value: 'internal',
            },
            {
              label: 'Wobble',
              value: 'wobble',
            },
          ],
          required: true,
          admin: {
            description: 'Select the type(s) of modification.',
            width: '50%',
          },
        },
        {
          name: 'changedBy',
          type: 'relationship',
          relationTo: 'users',
          label: 'Changed by',
          required: false,
          admin: {
            readOnly: true,
            width: '50%',
            description: 'Populated automatically on save.',
          },
          hooks: {
            beforeChange: [
              ({ req }) => {
                return req.user?.id
              },
            ],
          },
        },
      ],
    },
    {
      name: 'idtBase',
      type: 'text',
      required: false,
      hidden: true,
      label: 'IDT base',
      admin: {
        description: 'IDT base alias stored without slashes or brackets.',
      },
    },
    {
      name: 'idtEndpoint5',
      type: 'text',
      required: false,
      hidden: true,
      label: "IDT 5' endpoint",
      admin: {
        description: 'IDT endpoint5 alias stored without slashes or brackets.',
      },
    },
    {
      name: 'idtEndpoint3',
      type: 'text',
      required: false,
      hidden: true,
      label: "IDT 3' endpoint",
      admin: {
        description: 'IDT endpoint3 alias stored without slashes or brackets.',
      },
    },
    {
      name: 'idtInternal',
      type: 'text',
      required: false,
      hidden: true,
      label: 'IDT internal',
      admin: {
        description: 'IDT internal alias stored without slashes or brackets.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'countedInLength',
          type: 'checkbox',
          label: 'Counted in sequence length',
          defaultValue: false,
          admin: {
            description:
              'If checked, this modification will be counted towards the total length of the sequence.',
            width: '50%',
          },
        },

        {
          name: 'isNucleotideAnalogue',
          type: 'checkbox',
          label: 'Is nucleotide analogue',
          defaultValue: true,
          admin: {
            description:
              'If checked, this behaves like a nucleotide analogue in the editor (prefix rendered as superscript). Uncheck for dyes/linkers (e.g., 5TAMRA) to keep normal text.',
            width: '50%',
          },
        },
      ],
    },
    {
       name: 'ketcherJson',
       type: 'json',
       required: false,
       label: 'Ketcher JSON',
       admin: {
           description: 'The raw Ketcher monomer template definition.',
       },
    },

    {
      name: 'description',
      type: 'richText',
      label: 'Description',
    },
  ],
  hooks: {
    afterChange: [
      async () => {
        invalidateMonomersCache()
      },
    ],
    afterDelete: [
      async () => {
        invalidateMonomersCache()
      },
    ],
  },
}

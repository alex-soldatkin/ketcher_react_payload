import { CollectionConfig } from 'payload'

export const BackboneModifications: CollectionConfig = {
  slug: 'backbone-modifications',
  // versions: true,
  labels: {
    singular: 'Backbone modification',
    plural: 'Backbone modifications',
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  admin: {
    useAsTitle: 'name',
    group: 'Lab management',
    description: 'Manage backbone modifications used in oligonucleotide synthesis.',
    defaultColumns: ['name', 'designator', 'formulaWeight', 'extinctionCoefficient', 'createdAt'],
    components: {
      beforeListTable: ['@/components/BackboneModifications/SeedButton'],
    },
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Name',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'extinctionCoefficient',
          type: 'number',
          required: false,
          label: 'Extinction coefficient',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'designator',
          type: 'text',
          required: true,
          label: 'Designator in sequence',
          admin: {
            description:
              'The string/number used to represent this backbone modification in sequences (e.g., "S" for phosphorothioate linkage). Please input without round brackets.',
            width: '50%',
          },
          validate: (val?: unknown) => {
            if (!val) return true
            return /^(\+|-)?\d*\.?\d+$|^S$/.test(String(val))
              ? true
              : 'Use a positive or negative number or "S" for phosphorothioate.'
          },
        },
        {
          name: 'formulaWeight',
          type: 'number',
          required: false,
          label: 'Formula weight',
          admin: {
            description:
              'Δ FW between the modified bond and phosphodiester bond (e.g., +16.061 for phosphorothioate modification).',
            width: '50%',
          },
        },
      ],
    },
    {
      name: 'ketcherSymbol',
      type: 'text',
      required: false,
      label: 'Ketcher symbol',
      admin: {
        description: 'The symbol used in Ketcher monomer library for this modification (e.g., "sP" for phosphorothioate).',
      },
    },
    {
      name: 'description',
      type: 'richText',
      label: 'Description',
    },
  ],
}

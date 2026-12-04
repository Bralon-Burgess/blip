import type { Access, CollectionConfig } from 'payload'

const isPayloadAdmin: Access = ({ req }) => req.user?.collection === 'admins'

export const RubricScores: CollectionConfig = {
  slug: 'rubric-scores',
  access: {
    create: isPayloadAdmin,
    delete: isPayloadAdmin,
    read: isPayloadAdmin,
    update: isPayloadAdmin,
  },
  admin: { group: 'Research Data', useAsTitle: 'attempt' },
  fields: [
    {
      name: 'attempt',
      type: 'relationship',
      relationTo: 'study-attempts',
      required: true,
      index: true,
    },
    { name: 'requirementAlignment', type: 'number', min: 0, max: 2, required: true },
    { name: 'componentReasoning', type: 'number', min: 0, max: 2, required: true },
    { name: 'tradeoffReasoning', type: 'number', min: 0, max: 2, required: true },
    { name: 'constraintAdaptation', type: 'number', min: 0, max: 2, required: true },
    { name: 'transferQuality', type: 'number', min: 0, max: 2, required: true },
    { name: 'notes', type: 'textarea' },
  ],
  timestamps: true,
  versions: false,
}

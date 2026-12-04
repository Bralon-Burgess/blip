import type { CollectionConfig } from 'payload'

export const TopicSuggestions: CollectionConfig = {
  slug: 'topic-suggestions',
  admin: {
    useAsTitle: 'topic',
    defaultColumns: ['topic', 'category', 'upvotes', 'status', 'updatedAt'],
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    {
      name: 'topic',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      name: 'category',
      type: 'text',
      required: true,
      maxLength: 40,
    },
    {
      name: 'upvotes',
      type: 'number',
      required: true,
      defaultValue: 1,
      min: 0,
    },
    {
      name: 'upvotedBy',
      type: 'json',
      defaultValue: [],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'under-review',
      options: [
        { label: 'Under Review', value: 'under-review' },
        { label: 'Planned', value: 'planned' },
        { label: 'Added', value: 'added' },
      ],
    },
    {
      name: 'submittedBy',
      type: 'relationship',
      relationTo: 'users',
    },
  ],
}
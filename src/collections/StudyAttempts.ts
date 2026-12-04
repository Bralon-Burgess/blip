import type { Access, CollectionConfig } from 'payload'

const isPayloadAdmin: Access = ({ req }) => req.user?.collection === 'admins'

export const StudyAttempts: CollectionConfig = {
  slug: 'study-attempts',
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    delete: isPayloadAdmin,
    read: ({ req }) =>
      req.user?.collection === 'admins'
        ? true
        : req.user?.collection === 'users'
          ? { user: { equals: req.user.id } }
          : false,
    update: isPayloadAdmin,
  },
  admin: {
    defaultColumns: ['scenarioId', 'condition', 'sessionType', 'completedAt'],
    group: 'Research Data',
    useAsTitle: 'attemptId',
  },
  fields: [
    { name: 'attemptId', type: 'text', required: true, unique: true, index: true },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { create: () => false, update: () => false },
      hooks: {
        beforeChange: [
          ({ req }) => {
            if (req.user?.collection !== 'users') throw new Error('Authentication required')
            return req.user.id
          },
        ],
      },
    },
    {
      name: 'scenarioId',
      type: 'select',
      required: true,
      index: true,
      options: [
        'cache',
        'load-balancing',
        'queues',
        'rate-limiting',
        'cdn',
        'database-replication',
        'database-sharding',
        'api-gateway',
        'circuit-breaker',
        'service-discovery',
        'consistent-hashing',
        'event-driven-architecture',
        'leader-election',
        'backpressure',
        'cache-deep-dive',
        'load-balancing-pro',
        'queues-pro',
        'rate-limiting-pro',
        'cdn-pro',
        'multi-region-lab',
        'database-sharding-pro',
        'api-gateway-pro',
        'circuit-breaker-pro',
        'service-discovery-pro',
        'consistent-hashing-pro',
        'event-driven-architecture-pro',
        'leader-election-pro',
        'backpressure-pro',
      ],
    },
    {
      name: 'condition',
      type: 'select',
      required: true,
      index: true,
      options: ['guided-feedback', 'practice-only'],
    },
    {
      name: 'sessionType',
      type: 'select',
      required: true,
      index: true,
      options: ['immediate', 'follow-up'],
    },
    { name: 'startedAt', type: 'date', required: true },
    { name: 'completedAt', type: 'date', required: true, index: true },
    { name: 'responses', type: 'json', required: true },
    { name: 'interactionEvents', type: 'json', required: true },
    { name: 'metrics', type: 'json', required: true },
  ],
  timestamps: true,
  versions: false,
}

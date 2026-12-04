'use server'

import { appAuth } from '@/lib/app-auth'
import config from '@/payload.config'
import { createHash } from 'crypto'
import { getPayload } from 'payload'

const scenarioIds = [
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
] as const
type ScenarioId = (typeof scenarioIds)[number]
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const conditionFor = (id: string) =>
  Number.parseInt(createHash('sha256').update(id).digest('hex').slice(0, 2), 16) % 2 === 0
    ? ('guided-feedback' as const)
    : ('practice-only' as const)

export async function loadUserProgress() {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to continue.' }
  const payload = await getPayload({ config })
  const [result, followUpAttempts] = await Promise.all([
    payload.find({
      collection: 'study-attempts',
      where: { user: { equals: user.id } },
      limit: 1000,
      overrideAccess: true,
      pagination: false,
      select: { completedAt: true, scenarioId: true },
      user,
    }),
    payload.count({
      collection: 'study-attempts',
      where: {
        and: [{ user: { equals: user.id } }, { sessionType: { equals: 'follow-up' } }],
      },
      overrideAccess: true,
      user,
    }),
  ])
  const completionDays = new Set(
    result.docs.map((doc) => new Date(doc.completedAt).toISOString().slice(0, 10)),
  )
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const cursor = new Date(today)
  if (!completionDays.has(cursor.toISOString().slice(0, 10))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  let currentStreak = 0
  while (completionDays.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return {
    success: true as const,
    completedScenarios: [...new Set(result.docs.map((doc) => doc.scenarioId))],
    condition: conditionFor(String(user.id)),
    currentStreak,
    totalAttemptCount: result.totalDocs,
    followUpRetryCount: followUpAttempts.totalDocs,
  }
}

export async function saveStudyAttempt(input: {
  attemptId: string
  contentVersion: string
  scenarioId: string
  sessionMode?: 'immediate' | 'delayed'
  startedAt: string
  studyOrder: string
  responses: Record<string, string | number | null>
  interactionEvents: { type: string; step: string; at: string; durationMs?: number }[]
}) {
  const user = await appAuth.currentUser()
  const scenarioId = input.scenarioId as ScenarioId
  if (
    !user ||
    !scenarioIds.includes(scenarioId) ||
    !uuidPattern.test(input.attemptId) ||
    !Array.isArray(input.interactionEvents) ||
    typeof input.studyOrder !== 'string' ||
    typeof input.contentVersion !== 'string'
  ) {
    return { success: false as const, error: 'Sign in again before saving this attempt.' }
  }
  const completedAt = new Date().toISOString()
  const responses = Object.fromEntries(
    Object.entries(input.responses).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.slice(0, 2000) : value,
    ]),
  )
  try {
    const payload = await getPayload({ config })
    const existingAttempt = await payload.find({
      collection: 'study-attempts',
      where: {
        and: [{ user: { equals: user.id } }, { attemptId: { equals: input.attemptId } }],
      },
      limit: 1,
      overrideAccess: true,
      user,
    })
    if (existingAttempt.totalDocs > 0) {
      return { success: true as const }
    }

    const previousAttempts = await payload.find({
      collection: 'study-attempts',
      where: {
        and: [{ user: { equals: user.id } }, { scenarioId: { equals: scenarioId } }],
      },
      limit: 1,
      overrideAccess: true,
    })

    const isRetry = previousAttempts.totalDocs > 0
    const sessionMode = input.sessionMode === 'delayed' ? 'delayed' : 'immediate'

    const createdAttempt = await payload.create({
      collection: 'study-attempts',
      data: {
        attemptId: input.attemptId,
        completedAt,
        condition: conditionFor(String(user.id)),
        interactionEvents: input.interactionEvents.slice(-100),
        metrics: {
          answerChangedAfterFeedback: responses.initialReason !== responses.revisedReasoning,
          durationMs: Math.max(0, Date.parse(completedAt) - Date.parse(input.startedAt)),
          eventCount: input.interactionEvents.length,
          sessionMode,
        },
        responses: {
          ...responses,
          contentVersion: input.contentVersion.slice(0, 120),
          sessionVariant: sessionMode,
          studyOrder: input.studyOrder.slice(0, 80),
        },
        scenarioId,
        sessionType: sessionMode === 'delayed' || isRetry ? 'follow-up' : 'immediate',
        startedAt: input.startedAt,
        user: user.id,
      },
      draft: false,
      overrideAccess: true,
      user,
    })

    const checkpointScore = Math.min(2, Math.max(0, Number(responses.checkpointScore ?? 0)))
    const planText = String(responses.planBeforeChoices ?? '').trim()
    const reasonText = String(responses.initialReason ?? '').trim()
    const revisionText = String(responses.revisedReasoning ?? '').trim()
    const independentText = String(responses.independentAnswer ?? '').trim()
    const tradeoffRegex = /(trade-?off|stale|lag|latency|cost|bottleneck|fail|overload|overhead)/i

    await payload.create({
      collection: 'rubric-scores',
      data: {
        attempt: createdAttempt.id,
        requirementAlignment: planText.length >= 40 ? 2 : planText.length >= 20 ? 1 : 0,
        componentReasoning: reasonText.length >= 50 ? 2 : reasonText.length >= 20 ? 1 : 0,
        tradeoffReasoning: tradeoffRegex.test(`${reasonText} ${revisionText}`) ? 2 : 1,
        constraintAdaptation:
          responses.initialReason !== responses.revisedReasoning && revisionText.length >= 40
            ? 2
            : revisionText.length >= 20
              ? 1
              : 0,
        transferQuality:
          independentText.length >= 60 && checkpointScore === 2
            ? 2
            : independentText.length >= 30
              ? 1
              : 0,
        notes: `Auto-scored on completion (checkpoint: ${checkpointScore}/2, adaptiveLevel: ${String(
          responses.adaptiveLevel ?? 'foundation',
        )}). Ready for independent human review.`,
      },
      overrideAccess: true,
    })

    return { success: true as const }
  } catch (err) {
    console.error('Database saving error:', err)
    return { success: false as const, error: 'This attempt could not be synced.' }
  }
}

export async function loadTopicSuggestions() {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to continue.' }

  try {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'topic-suggestions',
      sort: '-upvotes',
      limit: 100,
      overrideAccess: true,
    })

    const currentUserId = String(user.id)
    return {
      success: true as const,
      suggestions: result.docs.map((doc) => {
        const voters = Array.isArray(doc.upvotedBy) ? (doc.upvotedBy as string[]) : []
        return {
          id: String(doc.id),
          category: doc.category,
          topic: doc.topic,
          upvotes: typeof doc.upvotes === 'number' ? doc.upvotes : voters.length,
          status: doc.status ?? 'under-review',
          hasUpvoted: voters.includes(currentUserId),
        }
      }),
    }
  } catch {
    return { success: false as const, error: 'Could not load community topics.' }
  }
}

export async function createTopicSuggestion(input: { category: string; topic: string }) {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to submit a topic.' }

  const topic = input.topic.trim().slice(0, 80)
  const category = input.category.trim().slice(0, 40) || 'Other'
  if (topic.length < 3) {
    return { success: false as const, error: 'Topic must be at least 3 characters.' }
  }

  try {
    const payload = await getPayload({ config })
    const currentUserId = String(user.id)
    const created = await payload.create({
      collection: 'topic-suggestions',
      data: {
        topic,
        category,
        upvotes: 1,
        upvotedBy: [currentUserId],
        status: 'under-review',
        submittedBy: user.id,
      },
      overrideAccess: true,
    })

    return {
      success: true as const,
      suggestion: {
        id: String(created.id),
        category: created.category,
        topic: created.topic,
        upvotes: 1,
        status: created.status ?? 'under-review',
        hasUpvoted: true,
      },
    }
  } catch {
    return { success: false as const, error: 'Could not save your suggestion.' }
  }
}

export async function toggleTopicUpvote(suggestionId: string) {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to vote.' }

  try {
    const payload = await getPayload({ config })
    const existing = await payload.findByID({
      collection: 'topic-suggestions',
      id: suggestionId,
      overrideAccess: true,
    })

    const currentUserId = String(user.id)
    const voters = Array.isArray(existing.upvotedBy)
      ? (existing.upvotedBy as string[]).map(String)
      : []
    const alreadyVoted = voters.includes(currentUserId)
    const nextVoters = alreadyVoted
      ? voters.filter((id) => id !== currentUserId)
      : [...voters, currentUserId]
    const nextUpvotes = nextVoters.length

    await payload.update({
      collection: 'topic-suggestions',
      id: suggestionId,
      data: {
        upvotes: nextUpvotes,
        upvotedBy: nextVoters,
      },
      overrideAccess: true,
    })

    return {
      success: true as const,
      upvotes: nextUpvotes,
      hasUpvoted: !alreadyVoted,
    }
  } catch {
    return { success: false as const, error: 'Could not update vote.' }
  }
}

'use client'

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import {
  getAppSession,
  loginAppUser,
  logoutAppUser,
  signupAppUser,
  unsubscribeAppUserFromPremium,
  upgradeAppUserToPremium,
} from './auth-actions'
import { loadUserProgress, saveStudyAttempt } from './progress-actions'

type Tab = 'Learn' | 'Practice' | 'Explore' | 'Profile'
type Stage =
  | 'home'
  | 'baseline'
  | 'brief'
  | 'choose'
  | 'predict'
  | 'outcome'
  | 'constraint'
  | 'revise'
  | 'checkpoint'
  | 'adaptive'
  | 'independent'
  | 'complete'
type StudyOrder = 'X-G-Y' | 'Y-G-X'
type AdaptiveLevel = 'foundation' | 'stretch'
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
] as const
type FreeScenarioId = (typeof scenarioIds)[number]
const premiumScenarioIds = [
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
type PremiumScenarioId = (typeof premiumScenarioIds)[number]
type ScenarioId = FreeScenarioId | PremiumScenarioId
const allScenarioIds = [...scenarioIds, ...premiumScenarioIds] as const
type AttemptData = {
  attemptId: string
  contentVersion: string
  startedAt: string
  studyOrder: string
  responses: Record<string, string | number | null>
  interactionEvents: { type: string; step: string; at: string; durationMs?: number }[]
}
type SaveResult = { success: true } | { success: false; error: string }
type StoredLessonDraft = {
  adaptiveLevel?: AdaptiveLevel
  attemptId: string
  baselineAnswer: string
  checkpointAnswers?: Record<string, string>
  choice: string
  choicesRevealed?: boolean
  foundationChoice?: string
  independentAnswer: string
  interactionEvents?: AttemptData['interactionEvents']
  plan: string
  reason: string
  revision: string
  savedAt: string
  scenarioId: ScenarioId
  stage: Stage | MiniStage
  startedAt: string
  stretchAnswer?: string
  studyOrder?: StudyOrder
}
type AppUser = { id: string; email: string; username: string; isPremium: boolean }
type MiniStage =
  | 'baseline'
  | 'brief'
  | 'plan'
  | 'choose'
  | 'explain'
  | 'feedback'
  | 'constraint'
  | 'revise'
  | 'checkpoint'
  | 'adaptive'
  | 'independent'
  | 'complete'
type CheckpointAnswers = {
  browsing: string
  checkout: string
}
type IconName =
  | 'arrow'
  | 'back'
  | 'book'
  | 'cache'
  | 'check'
  | 'chevron'
  | 'clock'
  | 'compass'
  | 'database'
  | 'download'
  | 'flame'
  | 'home'
  | 'lock'
  | 'profile'
  | 'queue'
  | 'refresh'
  | 'search'
  | 'server'
  | 'shield'
  | 'spark'
  | 'target'
  | 'warning'
type IconProps = {
  name: IconName
  size?: number
}
type PageHeadingProps = {
  eyebrow: string
  title: string
}
type TopicSuggestion = {
  id: string
  category: string
  topic: string
  upvotes: number
}

function ViewportPortal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? createPortal(children, document.body) : null
}

const draftKey = (userId: string, scenarioId: ScenarioId) =>
  `blip-lesson-draft:${userId}:${scenarioId}`

function latestDraftFor(userId: string) {
  let latest: StoredLessonDraft | null = null
  for (const scenarioId of allScenarioIds) {
    try {
      const value = window.localStorage.getItem(draftKey(userId, scenarioId))
      if (!value) continue
      const draft = JSON.parse(value) as StoredLessonDraft
      if (
        draft.scenarioId !== scenarioId ||
        draft.stage === 'complete' ||
        draft.stage === 'home' ||
        !draft.savedAt
      ) {
        continue
      }
      if (!latest || Date.parse(draft.savedAt) > Date.parse(latest.savedAt)) latest = draft
    } catch {
      window.localStorage.removeItem(draftKey(userId, scenarioId))
    }
  }
  return latest
}

function Icon({ name, size = 20 }: IconProps) {
  const paths: Record<IconName, ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    back: (
      <>
        <path d="M19 12H5" />
        <path d="m11 18-6-6 6-6" />
      </>
    ),
    book: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22.5Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5a2.5 2.5 0 0 1 2.5 2.5Z" />
      </>
    ),
    cache: (
      <>
        <rect x="4" y="5" width="16" height="5" rx="2" />
        <rect x="4" y="14" width="16" height="5" rx="2" />
        <path d="M8 7.5h.01M8 16.5h.01" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    compass: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m15.5 8.5-2 5-5 2 2-5Z" />
      </>
    ),
    database: (
      <>
        <ellipse cx="12" cy="5" rx="7" ry="3" />
        <path d="M5 5v6c0 1.7 3.1 3 7 3s7-1.3 7-3V5M5 11v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5M5 21h14" />
      </>
    ),
    flame: (
      <path d="M13.2 3.2c.5 3.4-1.9 4.5-1.9 7 0 1.2.7 2 1.7 2.4-.2-1.8.9-3.1 2.1-4 1.4 1.8 2.4 3.8 2.4 6.2A5.6 5.6 0 0 1 12 20.5a5.6 5.6 0 0 1-5.5-5.7c0-3.4 2.2-6.4 6.7-11.6Z" />
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    queue: (
      <>
        <path d="M5 6h14M5 12h10M5 18h6" />
        <path d="m16 15 3 3-3 3" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 6v5h-5" />
        <path d="M18.5 16a8 8 0 1 1-.5-9.5L20 11" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    server: (
      <>
        <rect x="4" y="4" width="16" height="7" rx="2" />
        <rect x="4" y="13" width="16" height="7" rx="2" />
        <path d="M8 7.5h.01M8 16.5h.01" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3 5 6v5c0 4.6 2.8 8.2 7 10 4.2-1.8 7-5.4 7-10V6Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    spark: (
      <>
        <path d="m12 2 1.2 4.8L18 8l-4.8 1.2L12 14l-1.2-4.8L6 8l4.8-1.2Z" />
        <path d="m19 15 .6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6Z" />
      </>
    ),
    target: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
        <path d="m15 9 5-5" />
      </>
    ),
    warning: (
      <>
        <path d="M12 3 2.8 20h18.4Z" />
        <path d="M12 9v5M12 17.5h.01" />
      </>
    ),
  }

  return (
    <svg
      aria-hidden="true"
      className="icon"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      {paths[name]}
    </svg>
  )
}

function Button({
  children,
  className = '',
  disabled,
  onClick,
  variant = 'primary',
}: {
  children: ReactNode
  className?: string
  disabled?: boolean
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost'
}) {
  return (
    <button
      className={`button button-${variant} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function Mascot({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-label="Byte, your system design coach"
      className={`mascot ${compact ? 'mascot-compact' : ''}`}
    >
      <svg role="img" viewBox="0 0 96 96">
        <title>Byte, a friendly microchip coach</title>
        <g className="chip-pins">
          <path d="M28 17V7M41 17V5M55 17V5M68 17V7M28 79v10M41 79v12M55 79v12M68 79v10" />
          <path d="M17 28H7M17 41H5M17 55H5M17 68H7M79 28h10M79 41h12M79 55h12M79 68h10" />
        </g>
        <rect className="chip-body" x="17" y="17" width="62" height="62" rx="15" />
        <rect className="chip-die" x="27" y="27" width="42" height="42" rx="11" />
        <path
          className="chip-circuit"
          d="M27 39h-6M27 57h-6M69 39h6M69 57h6M39 27v-6M57 27v-6M39 69v6M57 69v6"
        />
        <rect className="chip-eye-screen" x="32" y="36" width="32" height="22" rx="9" />
        <circle className="chip-eye-glow" cx="40" cy="47" r="3.5" />
        <circle className="chip-eye-glow" cx="56" cy="47" r="3.5" />
        <path className="chip-smile" d="M41 54c2 2 4.3 3 7 3s5-1 7-3" />
        <path
          className="chip-spark"
          d="m72 20 1.5 4.5L78 26l-4.5 1.5L72 32l-1.5-4.5L66 26l4.5-1.5Z"
        />
      </svg>
    </div>
  )
}

function HintDrawer({ hints }: { hints: string[] }) {
  return (
    <details className="hint-drawer">
      <summary>
        <span>
          <Icon name="spark" size={16} />
          Need a nudge?
        </span>
        <Icon name="chevron" size={16} />
      </summary>
      <div>
        <strong>Try thinking about:</strong>
        <ul>
          {hints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      </div>
    </details>
  )
}

async function copyToClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

function PageHeading({
  eyebrow,
  streak,
  title,
}: PageHeadingProps & {
  streak: number
}) {
  return (
    <header className="page-heading">
      <div>
        <div className="brand-line">
          <span className="brand-mark">B</span>
          <strong>Blip</strong>
          <i />
          <span>{eyebrow}</span>
        </div>
        <div className="page-title">{title}</div>
      </div>
      <div className="streak">
        <Icon name="flame" size={17} />
        {streak}
      </div>
    </header>
  )
}

function FlowHeader({
  onBack,
  step,
  stepLabel,
}: {
  onBack?: () => void
  step: number
  stepLabel?: string
}) {
  return (
    <header className="flow-header">
      {onBack ? (
        <Button aria-label="Go back" className="icon-button" onClick={onBack} variant="ghost">
          <Icon name="back" />
        </Button>
      ) : (
        <span aria-label="Earlier screens locked" className="icon-button locked-step">
          <Icon name="lock" size={18} />
        </span>
      )}
      <div
        className="flow-progress"
        aria-label={step === 0 ? 'Baseline before the six-step storyboard' : `Step ${step} of 6`}
      >
        <span style={{ width: `${step * (100 / 6)}%` }} />
      </div>
      <span className="step-count">{stepLabel ?? `${step}/6`}</span>
    </header>
  )
}

function SystemMap({
  active = 'database',
  stressed = false,
}: {
  active?: 'database' | 'cache' | 'replica' | 'queue'
  stressed?: boolean
}) {
  return (
    <div
      className={`system-map ${stressed ? 'stressed' : ''}`}
      aria-label="Catalog request architecture"
    >
      <div className="map-node">
        <Icon name="profile" size={18} />
        <span>Client</span>
      </div>
      <div className="map-link">
        <i />
        <i />
        <i />
      </div>
      <div className="map-node">
        <Icon name="server" size={18} />
        <span>API</span>
      </div>
      <div className="map-link">
        <i />
        <i />
        <i />
      </div>
      {active !== 'database' && (
        <>
          <div className={`map-node active ${active}`}>
            <Icon
              name={active === 'cache' ? 'cache' : active === 'replica' ? 'database' : 'queue'}
              size={18}
            />
            <span>{active === 'cache' ? 'Cache' : active === 'replica' ? 'Replica' : 'Queue'}</span>
          </div>
          <div className="map-link">
            <i />
            <i />
            <i />
          </div>
        </>
      )}
      <div className={`map-node database ${stressed ? 'hot' : ''}`}>
        <Icon name="database" size={18} />
        <span>Catalog DB</span>
        {stressed && <b>92%</b>}
      </div>
    </div>
  )
}

function TwoPathRequestDiagram() {
  return (
    <section className="request-path-card" aria-label="Browsing and checkout request paths">
      <div className="request-path-heading">
        <span>TWO REQUESTS, TWO FRESHNESS RULES</span>
        <strong>Keep browsing fast. Keep checkout authoritative.</strong>
      </div>
      <div className="request-lane browse">
        <div className="lane-label">
          <Icon name="search" size={17} />
          <span>
            <b>BROWSING</b>
            High-volume reads continue
          </span>
        </div>
        <div className="lane-flow">
          <span>Product page</span>
          <Icon name="arrow" size={15} />
          <span className="lane-node cache">Cache</span>
          <Icon name="arrow" size={15} />
          <span>Catalog DB</span>
        </div>
        <p>A briefly stale display is acceptable; cache misses continue to the database.</p>
      </div>
      <div className="request-lane checkout">
        <div className="lane-label">
          <Icon name="shield" size={17} />
          <span>
            <b>CHECKOUT</b>
            Transactional price check
          </span>
        </div>
        <div className="lane-flow">
          <span>Checkout</span>
          <Icon name="arrow" size={15} />
          <span className="lane-node source">Authoritative DB</span>
        </div>
        <p>Immediately before charging, checkout reads the current source-of-truth price.</p>
      </div>
    </section>
  )
}

const choices = [
  {
    id: 'cache',
    title: 'Add a cache',
    description: 'Keep popular catalog responses in fast memory.',
    icon: 'cache' as IconName,
  },
  {
    id: 'replica',
    title: 'Add a read replica',
    description: 'Serve reads from a copy of the primary database.',
    icon: 'database' as IconName,
  },
  {
    id: 'queue',
    title: 'Add a message queue',
    description: 'Move work into asynchronous processing.',
    icon: 'queue' as IconName,
  },
]

type ScenarioOption = {
  id: string
  title: string
  description: string
  icon: IconName
}

type ScenarioTask = {
  title: string
  scenario: string
  task: string
  metrics: string[][]
}

type ScenarioQuestion = {
  id: string
  prompt: string
  options: {
    id: string
    label: string
  }[]
  correct: string
}

type ConceptScenarioConfig = {
  id: Exclude<ScenarioId, 'cache'>
  isPremium?: boolean
  title: string
  category: string
  concept: string
  time: string
  icon: IconName
  scenario: string
  task: string
  metrics: string[][]
  options: ScenarioOption[]
  correctChoice: string
  likelyEffect: string
  primaryRisk: string
  correctFeedback: string
  wrongFeedback: string
  constraintTitle: string
  constraintBody: string
  revisionPrompt: string
  revisionPlaceholder: string
  hints: string[]
  baseline: ScenarioTask
  checkpoint: ScenarioQuestion[]
  foundation: {
    prompt: string
    options: ScenarioOption[]
    correctChoice: string
    feedback: string
  }
  stretch: {
    title: string
    prompt: string
    placeholder: string
  }
  transfer: ScenarioTask
}

type ScenarioSeed = Omit<ConceptScenarioConfig, 'checkpoint' | 'foundation'> & {
  checks: [ScenarioQuestion, ScenarioQuestion]
  foundationPrompt: string
  foundationFeedback: string
}

function expandScenario(seed: ScenarioSeed): ConceptScenarioConfig {
  const { checks, foundationFeedback, foundationPrompt, ...scenario } = seed
  return {
    ...scenario,
    checkpoint: checks,
    foundation: {
      prompt: foundationPrompt,
      options: scenario.options,
      correctChoice: scenario.correctChoice,
      feedback: foundationFeedback,
    },
  }
}

const conceptScenarios: Record<
  Exclude<FreeScenarioId, 'cache'> | 'multi-region-lab' | 'cache-deep-dive',
  ConceptScenarioConfig
> = {
  'load-balancing': {
    id: 'load-balancing',
    title: 'Checkout traffic overwhelms one server',
    category: 'Scalability',
    concept: 'Load balancing',
    time: '10 min',
    icon: 'server',
    scenario:
      'TicketBox runs checkout on one application server. A popular presale sends 4,800 requests per minute to that server, response times climb past six seconds, and CPU is nearly saturated.',
    task: 'Keep checkout responsive as traffic grows. Requests should reach healthy application instances without changing the checkout API.',
    metrics: [
      ['4.8K', 'requests / min'],
      ['6.4s', 'p95 latency'],
      ['96%', 'server CPU'],
    ],
    options: [
      {
        id: 'load-balancer',
        title: 'Add a load balancer',
        description: 'Distribute requests across multiple checkout instances.',
        icon: 'server',
      },
      {
        id: 'bigger-server',
        title: 'Use one larger server',
        description: 'Give the existing instance more CPU and memory.',
        icon: 'database',
      },
      {
        id: 'queue',
        title: 'Queue every checkout request',
        description: 'Process customer checkout requests asynchronously.',
        icon: 'queue',
      },
    ],
    correctChoice: 'load-balancer',
    likelyEffect: 'Traffic spreads across instances',
    primaryRisk: 'Unhealthy instances receive traffic',
    correctFeedback:
      'A load balancer removes the single application-server bottleneck and lets TicketBox add capacity horizontally. It still needs a reliable way to stop routing requests to unhealthy instances.',
    wrongFeedback:
      'This may change capacity, but it does not provide a resilient way to spread live checkout requests across multiple healthy instances. A load balancer directly manages that request distribution.',
    constraintTitle: 'One checkout instance starts returning errors.',
    constraintBody:
      'Traffic must move away from the failed instance automatically. Customers should not need to retry until they happen to reach a healthy server.',
    revisionPrompt:
      'Revise the design so the load balancer can detect failure and route only to healthy checkout instances.',
    revisionPlaceholder:
      'The load balancer would check instance health by… When an instance fails…',
    hints: ['Health checks', 'Removal from rotation'],
    baseline: {
      title: 'Scale a video-processing API',
      scenario:
        'ClipForge sends every upload to one processing server. Event traffic triples, CPU reaches 94%, and uploads begin timing out.',
      task: 'Reduce the single-server bottleneck without changing the upload endpoint. Explain one component choice and its trade-off.',
      metrics: [
        ['3.2K', 'uploads / min'],
        ['9.1s', 'p95 latency'],
        ['94%', 'server CPU'],
      ],
    },
    checkpoint: [
      {
        id: 'distribution',
        prompt: 'What is the load balancer’s main job?',
        options: [
          { id: 'spread', label: 'Spread requests across healthy instances' },
          { id: 'store', label: 'Store checkout records permanently' },
          { id: 'async', label: 'Turn every checkout into background work' },
        ],
        correct: 'spread',
      },
      {
        id: 'failure',
        prompt: 'What should happen after an instance fails its health check?',
        options: [
          { id: 'remove', label: 'Stop sending it new requests' },
          { id: 'restart', label: 'Restart every healthy instance' },
          { id: 'ignore', label: 'Keep routing until users report errors' },
        ],
        correct: 'remove',
      },
    ],
    foundation: {
      prompt:
        'Three web servers are healthy, but all traffic reaches server one. Which component should sit in front of them?',
      options: [
        {
          id: 'load-balancer',
          title: 'Load balancer',
          description: 'Route each request to an available server.',
          icon: 'server',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Store asynchronous jobs for workers.',
          icon: 'queue',
        },
        {
          id: 'cache',
          title: 'Cache',
          description: 'Reuse previously computed responses.',
          icon: 'cache',
        },
      ],
      correctChoice: 'load-balancer',
      feedback:
        'A load balancer spreads live requests and can use health checks to avoid failed instances.',
    },
    stretch: {
      title: 'Preserve checkout sessions',
      prompt:
        'TicketBox stores each cart session in local server memory. Explain what breaks when the next request reaches a different instance, and redesign session storage.',
      placeholder: 'Local sessions fail because… I would move session state to…',
    },
    transfer: {
      title: 'Appointment release traffic',
      scenario:
        'A clinic runs twelve API instances, but DNS sends nearly all booking requests to two of them while the others sit idle.',
      task: 'Design the request-distribution path, explain how failed instances are handled, and name one trade-off.',
      metrics: [
        ['9K', 'requests / min'],
        ['12', 'API instances'],
        ['2', 'overloaded'],
      ],
    },
  },
  queues: {
    id: 'queues',
    title: 'A payment worker fails mid-job',
    category: 'Resilience',
    concept: 'Queues & retries',
    time: '12 min',
    icon: 'queue',
    scenario:
      'MealDash confirms an order, then synchronously asks one worker to create the receipt and notify the restaurant. When that worker crashes, the API times out and the follow-up work is lost.',
    task: 'Let the order API respond quickly while making sure confirmed orders are processed after temporary worker failures.',
    metrics: [
      ['1.2K', 'orders / min'],
      ['18s', 'timeout'],
      ['3.1%', 'jobs lost'],
    ],
    options: [
      {
        id: 'queue',
        title: 'Add a durable queue',
        description: 'Store follow-up jobs until a worker completes them.',
        icon: 'queue',
      },
      {
        id: 'cache',
        title: 'Add a cache',
        description: 'Keep recent order responses in fast memory.',
        icon: 'cache',
      },
      {
        id: 'replica',
        title: 'Add a read replica',
        description: 'Serve order-history reads from a database copy.',
        icon: 'database',
      },
    ],
    correctChoice: 'queue',
    likelyEffect: 'Failed jobs can be retried',
    primaryRisk: 'A job may run more than once',
    correctFeedback:
      'A durable queue separates order confirmation from slower follow-up work. If a worker crashes before acknowledging a job, another worker can retry it—but delivery may occur more than once.',
    wrongFeedback:
      'This does not preserve unfinished follow-up work when a worker crashes. A durable queue holds each job until a worker completes and acknowledges it.',
    constraintTitle: 'A retried job sends two restaurant tickets.',
    constraintBody:
      'The queue provides at-least-once delivery, so a worker may receive the same order job again after a timeout. Duplicate processing must not create duplicate side effects.',
    revisionPrompt: 'Revise the worker so retrying the same queued job is safe.',
    revisionPlaceholder: 'Each job would include… Before creating a ticket, the worker would…',
    hints: ['Idempotency key', 'Processed-job record'],
    baseline: {
      title: 'Move image resizing off the upload path',
      scenario:
        'PhotoBoard resizes five image formats before responding. Large uploads hold connections open for 20 seconds, and a process crash loses the work.',
      task: 'Respond quickly while ensuring image jobs survive worker failures. Explain one component choice and its trade-off.',
      metrics: [
        ['20s', 'upload latency'],
        ['5', 'image sizes'],
        ['2.4%', 'jobs lost'],
      ],
    },
    checkpoint: [
      {
        id: 'ack',
        prompt: 'When should a worker acknowledge a queued job?',
        options: [
          { id: 'after', label: 'After the required work succeeds' },
          { id: 'before', label: 'Before reading the job' },
          { id: 'empty', label: 'Only when the queue is empty' },
        ],
        correct: 'after',
      },
      {
        id: 'duplicate',
        prompt: 'What makes processing a retried job safe?',
        options: [
          {
            id: 'idempotent',
            label: 'An idempotency check before side effects',
          },
          { id: 'cache', label: 'A shorter cache lifetime' },
          { id: 'replica', label: 'A read-only database replica' },
        ],
        correct: 'idempotent',
      },
    ],
    foundation: {
      prompt:
        'An email job must survive a worker restart and can run after the API responds. Where should the API place it?',
      options: [
        {
          id: 'queue',
          title: 'Durable queue',
          description: 'Hold the job until a worker completes it.',
          icon: 'queue',
        },
        {
          id: 'cache',
          title: 'Cache',
          description: 'Temporarily reuse a response.',
          icon: 'cache',
        },
        {
          id: 'replica',
          title: 'Read replica',
          description: 'Serve database reads from a copy.',
          icon: 'database',
        },
      ],
      correctChoice: 'queue',
      feedback:
        'A durable queue preserves asynchronous work and lets another worker retry an unacknowledged job.',
    },
    stretch: {
      title: 'Handle a poisoned job',
      prompt:
        'One malformed order fails every retry. Design retry limits, backoff, and a dead-letter path without silently losing the job.',
      placeholder: 'After each failure… Once the retry limit is reached… Operators would…',
    },
    transfer: {
      title: 'Generate monthly statements',
      scenario:
        'A banking API generates a PDF during the request. Generation takes 40 seconds, and deployments interrupt active jobs.',
      task: 'Design a durable asynchronous workflow, explain acknowledgement and retries, and prevent duplicate statements.',
      metrics: [
        ['40s', 'generation'],
        ['18K', 'statements / day'],
        ['1.8%', 'interrupted'],
      ],
    },
  },
  'rate-limiting': {
    id: 'rate-limiting',
    title: 'One client floods the public API',
    category: 'Security',
    concept: 'Rate limiting',
    time: '9 min',
    icon: 'shield',
    scenario:
      'SkyCast offers a public weather API. One script suddenly sends 8,000 requests per minute, consuming most server capacity and slowing requests from every other customer.',
    task: 'Protect shared capacity while allowing normal clients to keep using the API.',
    metrics: [
      ['8K', 'requests / min'],
      ['1', 'noisy client'],
      ['4.8s', 'p95 latency'],
    ],
    options: [
      {
        id: 'rate-limiter',
        title: 'Add a rate limiter',
        description: 'Enforce a request budget for each client.',
        icon: 'shield',
      },
      {
        id: 'queue',
        title: 'Queue all API requests',
        description: 'Process incoming reads asynchronously.',
        icon: 'queue',
      },
      {
        id: 'replica',
        title: 'Add a database replica',
        description: 'Move database reads onto a copy.',
        icon: 'database',
      },
    ],
    correctChoice: 'rate-limiter',
    likelyEffect: 'One client cannot consume all capacity',
    primaryRisk: 'Legitimate users may share an identity',
    correctFeedback:
      'A rate limiter protects the service before excess requests consume application capacity. The policy still needs a fair client identity and a clear response when a budget is exhausted.',
    wrongFeedback:
      'This may add capacity or delay work, but it does not stop one client from consuming an unfair share of the service. A rate limiter enforces a budget before the request reaches expensive work.',
    constraintTitle: 'A university shares one public IP address.',
    constraintBody:
      'Thousands of legitimate students appear behind the same network address. Limiting only by IP would make one active student block everyone else.',
    revisionPrompt:
      'Revise the policy so it protects SkyCast without treating every student behind the same network as one client.',
    revisionPlaceholder:
      'Authenticated requests would be limited by… Unauthenticated traffic would…',
    hints: ['API key or account', 'IP fallback'],
    baseline: {
      title: 'Protect a login endpoint',
      scenario:
        'A bot sends thousands of password attempts to SignInPro. Authentication CPU is saturated and legitimate users wait several seconds.',
      task: 'Limit abusive attempts before expensive password checks while preserving normal login traffic. Explain one trade-off.',
      metrics: [
        ['11K', 'attempts / min'],
        ['86%', 'auth CPU'],
        ['6.2s', 'p95 latency'],
      ],
    },
    checkpoint: [
      {
        id: 'location',
        prompt: 'Where should an API rate limit be enforced?',
        options: [
          { id: 'before', label: 'Before expensive application work' },
          { id: 'after', label: 'After every database write' },
          { id: 'client', label: 'Only inside the caller’s app' },
        ],
        correct: 'before',
      },
      {
        id: 'response',
        prompt: 'How should the API respond when a client exhausts its budget?',
        options: [
          { id: '429', label: 'Return a limit response with retry guidance' },
          { id: 'hang', label: 'Leave the connection open indefinitely' },
          { id: '500', label: 'Report an internal server error' },
        ],
        correct: '429',
      },
    ],
    foundation: {
      prompt:
        'One API key sends 100 times more traffic than every other key. Which control protects the shared service?',
      options: [
        {
          id: 'rate-limiter',
          title: 'Per-key rate limiter',
          description: 'Give each key a bounded request budget.',
          icon: 'shield',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Delay all reads behind workers.',
          icon: 'queue',
        },
        {
          id: 'replica',
          title: 'Read replica',
          description: 'Add database read capacity.',
          icon: 'database',
        },
      ],
      correctChoice: 'rate-limiter',
      feedback:
        'A per-key rate limiter isolates noisy clients before they consume shared application capacity.',
    },
    stretch: {
      title: 'Coordinate limits across gateways',
      prompt:
        'SkyCast now runs eight API gateways. Explain why a counter on each gateway permits too much traffic and design a coordinated limit.',
      placeholder: 'Separate counters allow… I would coordinate the budget using…',
    },
    transfer: {
      title: 'Protect a partner search API',
      scenario:
        'TravelGrid gives each partner an API key. One integration bug sends 30,000 searches per minute and degrades every other partner.',
      task: 'Design a fair limiting policy, identify where it runs, and explain the response and one trade-off.',
      metrics: [
        ['30K', 'searches / min'],
        ['1', 'buggy partner'],
        ['7.4s', 'p95 latency'],
      ],
    },
  },
  'database-replication': expandScenario({
    id: 'database-replication',
    title: 'Reporting queries slow down checkout',
    category: 'Scalability',
    concept: 'Database replication',
    time: '10 min',
    icon: 'database',
    scenario:
      'LedgerLoop runs customer dashboards and checkout against one primary database. Dashboard reads now consume 70% of its capacity and checkout writes stall.',
    task: 'Separate read traffic from critical writes while defining acceptable replication lag and failure behavior.',
    metrics: [
      ['18K', 'reads / min'],
      ['1.9K', 'writes / min'],
      ['88%', 'primary CPU'],
    ],
    options: [
      {
        id: 'read-replicas',
        title: 'Add read replicas',
        description: 'Copy primary data to replicas and route tolerant reads to them.',
        icon: 'database',
      },
      {
        id: 'bigger-primary',
        title: 'Scale up the primary',
        description: 'Keep every query on one larger database host.',
        icon: 'server',
      },
      {
        id: 'queue-reads',
        title: 'Queue dashboard reads',
        description: 'Turn each interactive dashboard request into a background job.',
        icon: 'queue',
      },
    ],
    correctChoice: 'read-replicas',
    likelyEffect: 'Read load moves off the primary',
    primaryRisk: 'Replicas can return stale data',
    correctFeedback:
      'Read replicas add read capacity without moving the source of truth. Asynchronous replication introduces lag, so write-after-read paths still need the primary or an explicit freshness policy.',
    wrongFeedback:
      'This leaves read and write pressure coupled or makes interactive reads impractical. Replicas isolate tolerant reads while the primary remains authoritative for writes.',
    constraintTitle: 'Customers must see a payment they just submitted.',
    constraintBody:
      'Replication can lag by three seconds, but the payment confirmation page cannot briefly show the payment as missing.',
    revisionPrompt:
      'Revise the routing policy to provide read-your-writes behavior without sending every dashboard query to the primary.',
    revisionPlaceholder: 'After a payment write, I would route… Older dashboard reads would…',
    hints: ['Primary read after write', 'Session freshness window'],
    baseline: {
      title: 'Protect writes from analytics traffic',
      scenario:
        'A marketplace runs seller reports and order writes on one database. Morning reports saturate the host and new orders time out.',
      task: 'Design a read-scaling path and state how stale a report may be and what coordination it costs.',
      metrics: [
        ['26K', 'report reads / min'],
        ['2.4K', 'orders / min'],
        ['6.1s', 'write p95'],
      ],
    },
    checks: [
      {
        id: 'replica-role',
        prompt: 'Which traffic is the best first fit for a read replica?',
        options: [
          { id: 'tolerant', label: 'High-volume reads that tolerate brief lag' },
          { id: 'writes', label: 'All authoritative writes' },
          { id: 'locks', label: 'Transactions requiring the newest locked row' },
        ],
        correct: 'tolerant',
      },
      {
        id: 'lag',
        prompt: 'What causes a just-written record to be absent on a replica?',
        options: [
          { id: 'replication-lag', label: 'The replica has not replayed the write yet' },
          { id: 'load-balancer', label: 'The HTTP load balancer cached the row' },
          { id: 'shard', label: 'The row always moved to another shard' },
        ],
        correct: 'replication-lag',
      },
    ],
    foundationPrompt:
      'A read-heavy reporting screen slows critical writes. Which component adds read capacity while keeping one write authority?',
    foundationFeedback:
      'Read replicas absorb tolerant reads while the primary stays authoritative for writes.',
    stretch: {
      title: 'Fail over without losing acknowledged writes',
      prompt:
        'The primary fails while a replica is behind. Describe promotion, client rerouting, and how you handle potentially missing acknowledged writes.',
      placeholder: 'Before promoting a replica… Clients would discover… To reconcile writes…',
    },
    transfer: {
      title: 'Scale product reviews',
      scenario:
        'ShopWave serves millions of review reads while moderation writes arrive continuously. Review pages may be 10 seconds stale, but moderators must see their own edits.',
      task: 'Design replica routing, freshness behavior, and failover. Name one coordination cost.',
      metrics: [
        ['42K', 'reads / min'],
        ['320', 'writes / min'],
        ['10s', 'staleness budget'],
      ],
    },
  }),
  'database-sharding': expandScenario({
    id: 'database-sharding',
    title: 'One database can no longer hold every tenant',
    category: 'Scalability',
    concept: 'Database sharding',
    time: '11 min',
    icon: 'database',
    scenario:
      'MetricNest stores every tenant in one database. Storage is nearly full, indexes no longer fit in memory, and the largest tenant drives a third of traffic.',
    task: 'Partition tenants across databases while preserving predictable routing and limiting cross-shard coordination.',
    metrics: [
      ['9.4TB', 'active data'],
      ['91%', 'storage used'],
      ['34%', 'largest tenant traffic'],
    ],
    options: [
      {
        id: 'tenant-shards',
        title: 'Shard by tenant ID',
        description: 'Route each tenant to one database partition.',
        icon: 'database',
      },
      {
        id: 'read-replicas',
        title: 'Add read replicas only',
        description: 'Copy the full dataset to more databases.',
        icon: 'server',
      },
      {
        id: 'long-cache',
        title: 'Cache all tenant data for a day',
        description: 'Avoid database reads with long-lived cached responses.',
        icon: 'cache',
      },
    ],
    correctChoice: 'tenant-shards',
    likelyEffect: 'Storage and traffic split across databases',
    primaryRisk: 'Hot tenants and cross-shard queries',
    correctFeedback:
      'A stable tenant key keeps most work inside one shard and lets storage scale horizontally. The design must plan for skew, shard mapping, and operations that span tenants.',
    wrongFeedback:
      'This does not partition the growing source-of-truth dataset. Sharding assigns disjoint records to database partitions and routes requests by a stable key.',
    constraintTitle: 'The largest tenant outgrows its shard.',
    constraintBody:
      'One tenant now consumes 70% of a shard. Moving it must not require every application instance to deploy a new hardcoded map.',
    revisionPrompt:
      'Revise routing and rebalancing so the hot tenant can move safely while reads and writes continue.',
    revisionPlaceholder: 'A shard map would live… During the tenant move, writes would…',
    hints: ['Shard directory', 'Dual-read or controlled cutover'],
    baseline: {
      title: 'Partition a growing message archive',
      scenario:
        'A collaboration app has 12 TB of messages in one database. Most requests stay within one workspace, but exports span all workspaces.',
      task: 'Choose a shard key, explain request routing, and account for skew and cross-shard exports.',
      metrics: [
        ['12TB', 'messages'],
        ['45K', 'requests / min'],
        ['3%', 'cross-workspace'],
      ],
    },
    checks: [
      {
        id: 'key',
        prompt: 'What makes a useful shard key?',
        options: [
          { id: 'local-balanced', label: 'It keeps common work local and distributes load' },
          { id: 'random-every-time', label: 'It changes randomly on every request' },
          { id: 'timestamp-only', label: 'It sends all current writes to one partition' },
        ],
        correct: 'local-balanced',
      },
      {
        id: 'cross-shard',
        prompt: 'Why are cross-shard transactions expensive?',
        options: [
          { id: 'coordination', label: 'Multiple databases must coordinate one outcome' },
          { id: 'compression', label: 'Rows cannot be compressed' },
          { id: 'dns', label: 'DNS cannot resolve database names' },
        ],
        correct: 'coordination',
      },
    ],
    foundationPrompt:
      'A dataset exceeds one database and requests are naturally grouped by tenant. Which design partitions the source of truth?',
    foundationFeedback:
      'Tenant sharding divides both data and load while preserving locality for common operations.',
    stretch: {
      title: 'Reshard without downtime',
      prompt:
        'Design the migration of a tenant between shards, including write ownership, validation, cutover, and rollback.',
      placeholder: 'During copying, the authoritative writer would… Before cutover I would verify…',
    },
    transfer: {
      title: 'Shard a multiplayer world',
      scenario:
        'RealmRun stores player state for 80 million players. Most actions involve one player, while guild operations can touch members in many regions.',
      task: 'Choose a shard key and routing strategy, then handle hot players and one cross-shard guild operation.',
      metrics: [
        ['80M', 'players'],
        ['120K', 'writes / sec'],
        ['4%', 'guild operations'],
      ],
    },
  }),
  'api-gateway': expandScenario({
    id: 'api-gateway',
    title: 'Mobile clients call twelve services directly',
    category: 'Security',
    concept: 'API gateway',
    time: '10 min',
    icon: 'shield',
    scenario:
      'ParcelPath mobile apps call twelve internal services directly. Authentication, request formats, and rate limits differ, and every service is exposed publicly.',
    task: 'Create one controlled API entry point without turning it into an opaque business-logic bottleneck.',
    metrics: [
      ['12', 'public services'],
      ['4', 'auth patterns'],
      ['2.8s', 'screen p95'],
    ],
    options: [
      {
        id: 'gateway',
        title: 'Add an API gateway',
        description: 'Centralize edge authentication, routing, and request policy.',
        icon: 'shield',
      },
      {
        id: 'shared-database',
        title: 'Share one service database',
        description: 'Let clients query a common database endpoint.',
        icon: 'database',
      },
      {
        id: 'queue',
        title: 'Queue every mobile request',
        description: 'Process all interactive calls asynchronously.',
        icon: 'queue',
      },
    ],
    correctChoice: 'gateway',
    likelyEffect: 'Clients use one governed entry point',
    primaryRisk: 'The gateway becomes a bottleneck',
    correctFeedback:
      'A gateway gives clients a stable edge and centralizes cross-cutting policy such as authentication, quotas, and routing. Business rules should remain in services, and the gateway itself must scale and fail safely.',
    wrongFeedback:
      'This does not provide a governed boundary for public service calls. An API gateway standardizes edge policy and routes requests to private services.',
    constraintTitle: 'A gateway release breaks checkout routing.',
    constraintBody:
      'Every mobile request passes through the gateway, so one bad configuration can affect the whole product.',
    revisionPrompt:
      'Revise deployment and availability so gateway changes can be tested, rolled back, and served across failures.',
    revisionPlaceholder:
      'Gateway instances would run… Configuration would roll out… Health checks would…',
    hints: ['Multiple stateless instances', 'Canary configuration'],
    baseline: {
      title: 'Unify a partner API edge',
      scenario:
        'Partners integrate separately with billing, orders, and support services. Each service implements authentication and versioning differently.',
      task: 'Design a common entry point and explain latency, ownership, and failure trade-offs.',
      metrics: [
        ['7', 'partner APIs'],
        ['3', 'auth schemes'],
        ['18', 'client integrations'],
      ],
    },
    checks: [
      {
        id: 'edge-policy',
        prompt: 'Which responsibility belongs naturally at an API gateway?',
        options: [
          { id: 'auth-route', label: 'Authenticate, enforce quotas, and route' },
          { id: 'ledger', label: 'Own the accounting ledger' },
          { id: 'inventory', label: 'Decide inventory business rules' },
        ],
        correct: 'auth-route',
      },
      {
        id: 'risk',
        prompt: 'What is the main architectural risk of one gateway?',
        options: [
          { id: 'blast-radius', label: 'A bottleneck or large failure blast radius' },
          { id: 'no-logs', label: 'Gateways cannot emit logs' },
          { id: 'no-tls', label: 'Gateways cannot terminate TLS' },
        ],
        correct: 'blast-radius',
      },
    ],
    foundationPrompt:
      'Many public services duplicate authentication and routing rules. Which component creates one governed edge?',
    foundationFeedback:
      'An API gateway centralizes cross-cutting edge policy while routing to independently owned services.',
    stretch: {
      title: 'Aggregate without coupling everything',
      prompt:
        'A mobile home screen needs data from five services. Decide what the gateway may aggregate and how deadlines and partial failures work.',
      placeholder: 'The gateway would call… Each call gets a deadline of… On partial failure…',
    },
    transfer: {
      title: 'Protect a smart-home API',
      scenario:
        'Millions of devices call firmware, telemetry, and account services using multiple protocol versions. Internal services should not be internet-addressable.',
      task: 'Design the gateway boundary, version routing, authentication, and degraded behavior.',
      metrics: [
        ['6M', 'devices'],
        ['9', 'services'],
        ['4', 'protocol versions'],
      ],
    },
  }),
  'circuit-breaker': expandScenario({
    id: 'circuit-breaker',
    title: 'A failing tax service exhausts checkout',
    category: 'Resilience',
    concept: 'Circuit breaker',
    time: '9 min',
    icon: 'warning',
    scenario:
      'Checkout calls a tax service with no deadline. When tax slows down, request threads pile up until the entire checkout tier becomes unavailable.',
    task: 'Contain dependency failure with timeouts, a circuit breaker, and an explicit degraded response.',
    metrics: [
      ['19s', 'tax p95'],
      ['97%', 'threads busy'],
      ['41%', 'checkout errors'],
    ],
    options: [
      {
        id: 'breaker',
        title: 'Add a circuit breaker',
        description: 'Fail fast after repeated dependency failures and probe recovery.',
        icon: 'warning',
      },
      {
        id: 'infinite-retry',
        title: 'Retry without a limit',
        description: 'Keep calling tax until one request succeeds.',
        icon: 'refresh',
      },
      {
        id: 'bigger-pool',
        title: 'Double the thread pool',
        description: 'Allow more checkout calls to wait at once.',
        icon: 'server',
      },
    ],
    correctChoice: 'breaker',
    likelyEffect: 'Checkout stops waiting on a failing dependency',
    primaryRisk: 'The breaker opens too aggressively',
    correctFeedback:
      'Timeouts bound each call; a circuit breaker then fails fast when failures cross a threshold and uses limited probes to detect recovery. The product still needs a safe fallback or clear error.',
    wrongFeedback:
      'This increases waiting or retry pressure and can deepen the cascade. A circuit breaker limits calls to a failing dependency and preserves caller capacity.',
    constraintTitle: 'The tax service recovers after 40 seconds.',
    constraintBody:
      'Keeping the circuit open forever blocks valid orders, but sending the full backlog immediately could knock tax over again.',
    revisionPrompt:
      'Revise breaker states, recovery probes, and fallback behavior for safe restoration.',
    revisionPlaceholder:
      'After the open interval… A limited number of probes would… If they succeed…',
    hints: ['Half-open probes', 'Bounded fallback'],
    baseline: {
      title: 'Stop a recommendation cascade',
      scenario:
        'A product page waits on a recommendation service. When recommendations fail, page servers exhaust connections and even core product details disappear.',
      task: 'Contain the failure and define a useful fallback plus one false-positive risk.',
      metrics: [
        ['12s', 'dependency p95'],
        ['89%', 'connections used'],
        ['54%', 'page failures'],
      ],
    },
    checks: [
      {
        id: 'open',
        prompt: 'What should an open circuit do?',
        options: [
          { id: 'fast-fail', label: 'Fail fast without calling the dependency' },
          { id: 'retry-all', label: 'Retry every request immediately' },
          { id: 'wait', label: 'Wait indefinitely for the dependency' },
        ],
        correct: 'fast-fail',
      },
      {
        id: 'half-open',
        prompt: 'Why use a half-open state?',
        options: [
          { id: 'probe', label: 'Probe recovery with limited traffic' },
          { id: 'cache', label: 'Cache every dependency response forever' },
          { id: 'scale', label: 'Double all caller instances' },
        ],
        correct: 'probe',
      },
    ],
    foundationPrompt:
      'One optional dependency is failing and consuming all caller connections. Which control stops the cascade?',
    foundationFeedback:
      'A circuit breaker fails fast during sustained dependency failure and cautiously tests recovery.',
    stretch: {
      title: 'Tune without hiding real incidents',
      prompt:
        'Choose the failure window, threshold, open duration, and observability for a dependency with occasional brief spikes.',
      placeholder: 'I would count failures over… The breaker opens when… Operators would see…',
    },
    transfer: {
      title: 'Isolate a shipping quote provider',
      scenario:
        'An order service calls three shipping providers. One provider intermittently takes 25 seconds and causes order requests to time out.',
      task: 'Design per-provider breakers, deadlines, fallback quotes, and recovery probes.',
      metrics: [
        ['25s', 'slow provider'],
        ['3', 'providers'],
        ['3s', 'order deadline'],
      ],
    },
  }),
  'service-discovery': expandScenario({
    id: 'service-discovery',
    title: 'Autoscaled workers keep changing addresses',
    category: 'Scalability',
    concept: 'Service discovery',
    time: '9 min',
    icon: 'compass',
    scenario:
      'StreamForge workers autoscale every few minutes, but the API uses a static list of worker IPs. New workers receive no traffic and terminated workers keep getting calls.',
    task: 'Let clients find healthy service instances dynamically without hardcoded addresses.',
    metrics: [
      ['240', 'worker instances'],
      ['3 min', 'scale interval'],
      ['17%', 'stale targets'],
    ],
    options: [
      {
        id: 'registry',
        title: 'Add service discovery',
        description: 'Register healthy instances and resolve the current service set.',
        icon: 'compass',
      },
      {
        id: 'config-file',
        title: 'Ship a static IP file',
        description: 'Deploy a new address list with each scaling event.',
        icon: 'download',
      },
      {
        id: 'shared-db',
        title: 'Put jobs in the product database',
        description: 'Use a shared SQL table as the request endpoint.',
        icon: 'database',
      },
    ],
    correctChoice: 'registry',
    likelyEffect: 'Clients resolve the live instance set',
    primaryRisk: 'Stale registry data misroutes traffic',
    correctFeedback:
      'Service discovery decouples a logical service name from changing instance addresses. Health registration, expiry, client caching, and registry availability determine how quickly failures disappear.',
    wrongFeedback:
      'This keeps endpoint knowledge static or mixes it into unrelated storage. Discovery provides a current mapping from service identity to healthy instances.',
    constraintTitle: 'Instances can crash without deregistering.',
    constraintBody:
      'The registry may still list a dead worker, and clients cache discovery results for one minute.',
    revisionPrompt:
      'Revise health leases, cache lifetimes, and client retry behavior to remove dead endpoints quickly.',
    revisionPlaceholder: 'Each instance would renew… Clients cache for… On connection failure…',
    hints: ['Expiring leases', 'Client-side health feedback'],
    baseline: {
      title: 'Find changing transcoder instances',
      scenario:
        'A video API calls transcoders by IP. Autoscaling adds and removes hundreds of transcoders each hour.',
      task: 'Design registration, lookup, health expiry, and behavior when discovery itself is unavailable.',
      metrics: [
        ['600', 'instances / hour'],
        ['45s', 'startup time'],
        ['11%', 'failed calls'],
      ],
    },
    checks: [
      {
        id: 'mapping',
        prompt: 'What does service discovery resolve?',
        options: [
          { id: 'instances', label: 'A logical service name to healthy instances' },
          { id: 'rows', label: 'A database query to cached rows' },
          { id: 'users', label: 'A username to a password' },
        ],
        correct: 'instances',
      },
      {
        id: 'lease',
        prompt: 'Why should registrations expire?',
        options: [
          { id: 'crash', label: 'Crashed instances may never deregister' },
          { id: 'latency', label: 'Expiry makes every call faster' },
          { id: 'storage', label: 'Services cannot have stable names' },
        ],
        correct: 'crash',
      },
    ],
    foundationPrompt:
      'Service instances autoscale and change addresses continuously. Which component maps a stable name to healthy endpoints?',
    foundationFeedback:
      'Service discovery maintains the live endpoint set behind a stable service identity.',
    stretch: {
      title: 'Survive a registry outage',
      prompt:
        'The registry is unreachable for two minutes. Explain cached endpoint use, safety limits, and recovery without dropping all traffic.',
      placeholder: 'Clients would retain… Entries remain usable for… Failed cached targets would…',
    },
    transfer: {
      title: 'Discover regional model servers',
      scenario:
        'An inference gateway sends calls to GPU model servers that join, drain, and fail across three regions.',
      task: 'Design discovery metadata, health, draining, regional preference, and registry-outage behavior.',
      metrics: [
        ['900', 'GPU servers'],
        ['3', 'regions'],
        ['20s', 'drain window'],
      ],
    },
  }),
  'consistent-hashing': expandScenario({
    id: 'consistent-hashing',
    title: 'Adding cache nodes flushes almost every key',
    category: 'Data & Storage',
    concept: 'Consistent hashing',
    time: '10 min',
    icon: 'cache',
    scenario:
      'TuneBox maps cache keys with hash modulo node count. Adding one node remaps nearly every key, causing a cache-miss storm against the database.',
    task: 'Distribute keys so membership changes move only a bounded share while keeping load reasonably even.',
    metrics: [
      ['40', 'cache nodes'],
      ['96%', 'keys remapped'],
      ['8x', 'database spike'],
    ],
    options: [
      {
        id: 'hash-ring',
        title: 'Use consistent hashing',
        description: 'Place keys and virtual nodes on a stable hash ring.',
        icon: 'cache',
      },
      {
        id: 'modulo',
        title: 'Keep modulo hashing',
        description: 'Compute hash(key) modulo the current node count.',
        icon: 'refresh',
      },
      {
        id: 'one-cache',
        title: 'Use one cache node',
        description: 'Store every key on a single larger host.',
        icon: 'server',
      },
    ],
    correctChoice: 'hash-ring',
    likelyEffect: 'Membership changes remap fewer keys',
    primaryRisk: 'Uneven key distribution creates hot nodes',
    correctFeedback:
      'Consistent hashing limits key movement when nodes join or leave. Virtual nodes smooth distribution, but hot keys, replication, and membership agreement still need explicit handling.',
    wrongFeedback:
      'This either remaps most keys or restores a single-node bottleneck. A consistent hash ring preserves most key assignments across membership changes.',
    constraintTitle: 'Two adjacent nodes fail together.',
    constraintBody:
      'A single copy per key would create a large cold region and overload the next node on the ring.',
    revisionPrompt:
      'Revise the ring with virtual nodes and replicas that survive correlated failure without excessive coordination.',
    revisionPlaceholder:
      'Each physical node would own… Each key would be copied to… Membership updates…',
    hints: ['Virtual nodes', 'Distinct failure-domain replicas'],
    baseline: {
      title: 'Stabilize a session cache',
      scenario:
        'A session tier adds nodes each morning and removes them each night. Modulo hashing invalidates almost all sessions on every resize.',
      task: 'Reduce remapping and explain balance, replication, and membership costs.',
      metrics: [
        ['24', 'cache nodes'],
        ['14M', 'sessions'],
        ['92%', 'remapped'],
      ],
    },
    checks: [
      {
        id: 'movement',
        prompt: 'What is the main benefit of consistent hashing?',
        options: [
          { id: 'limited', label: 'Only part of the keyspace moves on membership change' },
          { id: 'none', label: 'Keys never move under any change' },
          { id: 'ordered', label: 'All values become strongly consistent' },
        ],
        correct: 'limited',
      },
      {
        id: 'vnodes',
        prompt: 'Why assign virtual nodes?',
        options: [
          { id: 'balance', label: 'Spread ownership more evenly across hosts' },
          { id: 'encrypt', label: 'Encrypt cache values' },
          { id: 'persist', label: 'Persist every value to SQL' },
        ],
        correct: 'balance',
      },
    ],
    foundationPrompt:
      'A cache cluster frequently changes size and modulo hashing causes mass misses. Which strategy limits remapping?',
    foundationFeedback: 'Consistent hashing preserves most key placement as nodes join or leave.',
    stretch: {
      title: 'Handle one celebrity hot key',
      prompt:
        'One key receives 20% of all traffic. Explain why ring balance is insufficient and add a hot-key strategy.',
      placeholder: 'The ring balances key count, but… For this hot key I would…',
    },
    transfer: {
      title: 'Place image transformations',
      scenario:
        'An image service assigns transformation keys to workers. Workers scale hourly, and recomputing a missing transformation is expensive.',
      task: 'Design stable placement, replication, membership changes, and hot-key mitigation.',
      metrics: [
        ['180', 'workers'],
        ['70M', 'transform keys'],
        ['9s', 'recompute cost'],
      ],
    },
  }),
  'event-driven-architecture': expandScenario({
    id: 'event-driven-architecture',
    title: 'Order creation waits on six downstream systems',
    category: 'Resilience',
    concept: 'Event-driven architecture',
    time: '11 min',
    icon: 'queue',
    scenario:
      'An order request synchronously calls email, analytics, loyalty, inventory, fraud, and shipping. One slow consumer delays confirmation and couples every release.',
    task: 'Publish durable order events so independent consumers react asynchronously with clear delivery semantics.',
    metrics: [
      ['6', 'downstream calls'],
      ['7.2s', 'confirmation p95'],
      ['23%', 'dependency errors'],
    ],
    options: [
      {
        id: 'event-bus',
        title: 'Publish domain events',
        description: 'Commit the order, then let independent consumers process durable events.',
        icon: 'queue',
      },
      {
        id: 'more-sync',
        title: 'Add more synchronous retries',
        description: 'Retry every downstream call before confirming.',
        icon: 'refresh',
      },
      {
        id: 'shared-tables',
        title: 'Let consumers poll order tables',
        description: 'Give every downstream service direct database access.',
        icon: 'database',
      },
    ],
    correctChoice: 'event-bus',
    likelyEffect: 'Order confirmation decouples from consumers',
    primaryRisk: 'Duplicate or out-of-order event handling',
    correctFeedback:
      'Durable events decouple order confirmation from independent reactions and let consumers recover at their own pace. Producers and consumers must handle atomic publication, duplicates, schema evolution, and ordering.',
    wrongFeedback:
      'This keeps services tightly coupled or shares private storage. Domain events provide a durable contract for asynchronous reactions after the order commits.',
    constraintTitle: 'The broker delivers an event twice.',
    constraintBody:
      'Charging loyalty points twice or creating two shipments would be harmful, and exactly-once delivery cannot be assumed.',
    revisionPrompt:
      'Revise consumers for idempotency and explain how the order write and event publication stay consistent.',
    revisionPlaceholder: 'Each event would carry… Consumers would record… The producer would use…',
    hints: ['Idempotency key', 'Transactional outbox'],
    baseline: {
      title: 'Decouple an account signup',
      scenario:
        'Signup waits for CRM, welcome email, analytics, and profile-image setup. CRM outages prevent account creation.',
      task: 'Choose synchronous versus event-driven steps and explain delivery, latency, and consistency trade-offs.',
      metrics: [
        ['4', 'downstream systems'],
        ['5.8s', 'signup p95'],
        ['16%', 'CRM errors'],
      ],
    },
    checks: [
      {
        id: 'producer',
        prompt: 'When should an OrderCreated event become publishable?',
        options: [
          { id: 'commit', label: 'Only with a successfully committed order' },
          { id: 'before', label: 'Before validating or saving the order' },
          { id: 'email', label: 'Only after every email succeeds' },
        ],
        correct: 'commit',
      },
      {
        id: 'duplicate',
        prompt: 'How should a consumer handle redelivery?',
        options: [
          { id: 'idempotent', label: 'Use event identity to make processing idempotent' },
          { id: 'assume', label: 'Assume duplicates never happen' },
          { id: 'delete', label: 'Delete the order' },
        ],
        correct: 'idempotent',
      },
    ],
    foundationPrompt:
      'An optional downstream outage blocks a core transaction. Which design decouples that reaction durably?',
    foundationFeedback:
      'Durable domain events let independent consumers react without extending the core request path.',
    stretch: {
      title: 'Evolve an event contract',
      prompt:
        'Add a field and change an old meaning while three consumer versions run. Design compatible schema evolution and monitoring.',
      placeholder:
        'The producer would add… Older consumers would… Compatibility would be checked by…',
    },
    transfer: {
      title: 'Coordinate a media upload',
      scenario:
        'After upload, a platform must transcode video, scan safety, index search, notify followers, and update analytics.',
      task: 'Design events, consumer idempotency, ordering boundaries, retries, and user-visible progress.',
      metrics: [
        ['5', 'consumer groups'],
        ['80K', 'uploads / hour'],
        ['15 min', 'processing window'],
      ],
    },
  }),
  'leader-election': expandScenario({
    id: 'leader-election',
    title: 'Three schedulers send the same invoice',
    category: 'Resilience',
    concept: 'Leader election',
    time: '10 min',
    icon: 'target',
    scenario:
      'Three scheduler replicas improve availability, but every replica runs the same billing job and customers receive duplicate invoices.',
    task: 'Elect one active scheduler using bounded leases while keeping failover safe and duplicate work controlled.',
    metrics: [
      ['3', 'scheduler replicas'],
      ['2.7%', 'duplicate invoices'],
      ['30s', 'failover target'],
    ],
    options: [
      {
        id: 'lease-election',
        title: 'Use lease-based leader election',
        description: 'Allow one scheduler to hold a renewable, expiring leadership lease.',
        icon: 'target',
      },
      {
        id: 'all-active',
        title: 'Keep every scheduler active',
        description: 'Let each replica run every billing cycle.',
        icon: 'server',
      },
      {
        id: 'one-host',
        title: 'Run one permanent scheduler',
        description: 'Remove replicas and depend on a single host.',
        icon: 'database',
      },
    ],
    correctChoice: 'lease-election',
    likelyEffect: 'One replica coordinates scheduled work',
    primaryRisk: 'A stale leader continues after losing its lease',
    correctFeedback:
      'An expiring lease allows one active coordinator and automatic failover. Fencing and idempotent jobs are still required because pauses or partitions can make an old leader act after a new one is elected.',
    wrongFeedback:
      'This either preserves duplicate execution or creates a permanent availability bottleneck. Leader election coordinates one active scheduler among redundant replicas.',
    constraintTitle: 'The leader pauses for 45 seconds during a network partition.',
    constraintBody:
      'Its lease expires and another replica becomes leader, but the old process resumes believing it still owns the job.',
    revisionPrompt:
      'Revise the design with fencing and idempotency so a stale leader cannot corrupt newer work.',
    revisionPlaceholder:
      'Each leadership term would receive… Storage would reject… Jobs would deduplicate by…',
    hints: ['Monotonic fencing token', 'Idempotent job key'],
    baseline: {
      title: 'Choose one cleanup coordinator',
      scenario:
        'Four replicas scan expired sessions. Running all four duplicates work; running one fixed replica makes cleanup unavailable after a crash.',
      task: 'Design leadership, lease renewal, failover time, and stale-leader protection.',
      metrics: [
        ['4', 'replicas'],
        ['9M', 'sessions'],
        ['60s', 'cleanup interval'],
      ],
    },
    checks: [
      {
        id: 'lease',
        prompt: 'Why should leadership use an expiring lease?',
        options: [
          { id: 'failover', label: 'Another replica can take over after failure' },
          { id: 'forever', label: 'The first leader owns leadership forever' },
          { id: 'speed', label: 'It makes database reads instantaneous' },
        ],
        correct: 'failover',
      },
      {
        id: 'fencing',
        prompt: 'What does a fencing token prevent?',
        options: [
          { id: 'stale', label: 'An old leader writing after a newer term begins' },
          { id: 'cache', label: 'A cache entry expiring' },
          { id: 'dns', label: 'A DNS response changing' },
        ],
        correct: 'stale',
      },
    ],
    foundationPrompt:
      'Several replicas provide availability, but exactly one should coordinate a periodic job. Which design fits?',
    foundationFeedback:
      'Lease-based leader election selects one active coordinator while preserving replica failover.',
    stretch: {
      title: 'Choose lease timing',
      prompt:
        'Set lease duration and renewal cadence for a scheduler with occasional 10-second pauses. Explain the failover-versus-false-election trade-off.',
      placeholder: 'The lease lasts… Renewals happen… This means worst-case failover is…',
    },
    transfer: {
      title: 'Coordinate a partition controller',
      scenario:
        'Five controllers can reassign broker partitions, but concurrent assignments could send one partition to two owners.',
      task: 'Design election, fencing, failover, and an idempotent reassignment workflow.',
      metrics: [
        ['5', 'controllers'],
        ['8K', 'partitions'],
        ['20s', 'recovery target'],
      ],
    },
  }),
  backpressure: expandScenario({
    id: 'backpressure',
    title: 'Producers overwhelm the event pipeline',
    category: 'Resilience',
    concept: 'Backpressure',
    time: '10 min',
    icon: 'queue',
    scenario:
      'Sensor producers emit 90,000 events per second while consumers sustain 55,000. Queue depth and processing delay grow without bound until storage fills.',
    task: 'Bound the system by signaling overload, controlling producers, and defining what may wait, degrade, or drop.',
    metrics: [
      ['90K', 'events / sec'],
      ['55K', 'consumer capacity'],
      ['43 min', 'queue delay'],
    ],
    options: [
      {
        id: 'backpressure',
        title: 'Apply backpressure',
        description: 'Bound buffers and slow, reject, or sample producers under overload.',
        icon: 'queue',
      },
      {
        id: 'unbounded',
        title: 'Use an unbounded queue',
        description: 'Accept every event and let backlog grow indefinitely.',
        icon: 'database',
      },
      {
        id: 'retry-now',
        title: 'Retry rejected events immediately',
        description: 'Have all producers resend at once without delay.',
        icon: 'refresh',
      },
    ],
    correctChoice: 'backpressure',
    likelyEffect: 'Overload becomes bounded and visible',
    primaryRisk: 'Important data is delayed or rejected',
    correctFeedback:
      'Backpressure makes downstream capacity a first-class limit. Bounded buffers, admission control, producer pacing, and priority policies prevent overload from becoming an unbounded outage.',
    wrongFeedback:
      'This hides overload temporarily or amplifies it with synchronized retries. Backpressure bounds queued work and communicates capacity limits upstream.',
    constraintTitle: 'Safety alerts cannot be dropped.',
    constraintBody:
      'Routine telemetry may be sampled during overload, but high-priority safety alerts need reserved capacity and bounded latency.',
    revisionPrompt:
      'Revise admission, priority, and retry policies to protect alerts while shedding routine load.',
    revisionPlaceholder: 'I would reserve… Routine telemetry would… Rejected producers retry with…',
    hints: ['Priority lanes', 'Exponential backoff with jitter'],
    baseline: {
      title: 'Protect an image-processing queue',
      scenario:
        'Uploads arrive twice as fast as image workers can process them. Queue age grows for hours and worker restarts make it worse.',
      task: 'Bound accepted work and explain producer experience, latency, and data-loss choices.',
      metrics: [
        ['12K', 'uploads / min'],
        ['6K', 'worker capacity'],
        ['2.4h', 'oldest job'],
      ],
    },
    checks: [
      {
        id: 'signal',
        prompt: 'What does backpressure communicate?',
        options: [
          { id: 'capacity', label: 'Downstream cannot safely accept more work now' },
          { id: 'success', label: 'All work has completed' },
          { id: 'storage', label: 'Storage is always unlimited' },
        ],
        correct: 'capacity',
      },
      {
        id: 'retry',
        prompt: 'How should rejected producers retry?',
        options: [
          { id: 'jitter', label: 'Use bounded exponential backoff with jitter' },
          { id: 'instant', label: 'All retry immediately in lockstep' },
          { id: 'forever', label: 'Hold every connection open forever' },
        ],
        correct: 'jitter',
      },
    ],
    foundationPrompt:
      'Incoming work persistently exceeds processing capacity. Which control prevents unbounded queue growth?',
    foundationFeedback:
      'Backpressure bounds work and gives producers a deliberate slow-down, retry, or rejection signal.',
    stretch: {
      title: 'Set an admission budget',
      prompt:
        'Choose queue and latency limits, overload signals, and recovery behavior for bursty producers without causing a retry storm.',
      placeholder: 'The queue accepts up to… Above that… Producers retry… Recovery ramps at…',
    },
    transfer: {
      title: 'Bound a live-chat fanout',
      scenario:
        'A celebrity broadcast creates 200,000 messages per second, but fanout workers sustain 120,000. Moderation events must remain timely.',
      task: 'Design bounded queues, priority, producer feedback, shedding, and recovery.',
      metrics: [
        ['200K', 'messages / sec'],
        ['120K', 'worker capacity'],
        ['2s', 'moderation target'],
      ],
    },
  }),
  'multi-region-lab': expandScenario({
    id: 'multi-region-lab',
    isPremium: true,
    title: 'A regional outage takes checkout offline',
    category: 'Resilience',
    concept: 'Multi-region architecture',
    time: '18 min',
    icon: 'compass',
    scenario:
      'OrbitCart serves the world from one US region. A regional network failure makes checkout unreachable, while the business requires recovery within five minutes and at most one minute of order data loss.',
    task: 'Design a multi-region checkout architecture with explicit traffic, data, failover, and recovery trade-offs.',
    metrics: [
      ['5 min', 'recovery target'],
      ['1 min', 'data-loss budget'],
      ['3', 'customer regions'],
    ],
    options: [
      {
        id: 'warm-standby',
        title: 'Warm regional standby',
        description: 'Replicate data continuously and keep tested capacity ready for failover.',
        icon: 'compass',
      },
      {
        id: 'nightly-backup',
        title: 'Restore a nightly backup',
        description: 'Rebuild the failed region from the previous night.',
        icon: 'database',
      },
      {
        id: 'dns-only',
        title: 'Change DNS only',
        description: 'Point traffic to a region with no synchronized checkout state.',
        icon: 'server',
      },
    ],
    correctChoice: 'warm-standby',
    likelyEffect: 'Checkout can recover inside the regional outage target',
    primaryRisk: 'Replication lag or unsafe failover loses orders',
    correctFeedback:
      'A warm standby balances recovery speed and operating cost. Meeting both objectives still requires continuous replication, tested promotion, health-based traffic control, and reconciliation for in-flight orders.',
    wrongFeedback:
      'This cannot meet both the five-minute recovery target and one-minute data-loss budget. A prepared standby with continuous replication creates a credible regional recovery path.',
    constraintTitle: 'The regions lose contact but both remain online.',
    constraintBody:
      'Failing both regions into write mode could accept conflicting payments and duplicate order numbers during the partition.',
    revisionPrompt:
      'Revise write ownership and fencing so only one region accepts authoritative checkout writes during a partition.',
    revisionPlaceholder: 'Write authority would be granted by… A region without the lease would…',
    hints: ['Single write authority', 'Fencing token and idempotency'],
    baseline: {
      title: 'Set recovery objectives for a booking platform',
      scenario:
        'StayFinder runs reservations in one region. Leadership says the service should be “highly available,” but has not defined acceptable downtime or lost bookings.',
      task: 'Propose recovery and data-loss objectives, then choose a regional posture and explain its latency and coordination costs.',
      metrics: [
        ['$48K', 'revenue / outage hour'],
        ['2.1K', 'bookings / min'],
        ['1', 'active region'],
      ],
    },
    checks: [
      {
        id: 'rto',
        prompt: 'What does a five-minute recovery time objective constrain?',
        options: [
          { id: 'downtime', label: 'How long service recovery may take' },
          { id: 'data-loss', label: 'How much committed data may be lost' },
          { id: 'latency', label: 'Every request’s response time' },
        ],
        correct: 'downtime',
      },
      {
        id: 'split-brain',
        prompt: 'What prevents split-brain checkout writes?',
        options: [
          { id: 'fencing', label: 'One fenced write authority per term' },
          { id: 'ttl', label: 'A longer browser cache lifetime' },
          { id: 'round-robin', label: 'Round-robin writes across both regions' },
        ],
        correct: 'fencing',
      },
    ],
    foundationPrompt:
      'Which design can meet a short regional recovery target without paying for two fully active write regions?',
    foundationFeedback:
      'A warm standby keeps replicated state and prepared capacity available for a controlled promotion.',
    stretch: {
      title: 'Run a controlled region evacuation',
      prompt:
        'Plan detection, traffic drain, write fencing, database promotion, validation, and rollback for a real evacuation drill.',
      placeholder:
        'The evacuation begins when… Before traffic moves… We verify… Rollback occurs if…',
    },
    transfer: {
      title: 'Keep a global wallet available',
      scenario:
        'A digital wallet needs regional reads but cannot allow two regions to spend the same balance. A full region may disappear for 20 minutes.',
      task: 'Design regional placement, write authority, failure detection, recovery, and reconciliation. State the user-visible degraded mode.',
      metrics: [
        ['4', 'regions'],
        ['0', 'duplicate spends allowed'],
        ['20 min', 'regional outage'],
      ],
    },
  }),
  'cache-deep-dive': expandScenario({
    id: 'cache-deep-dive',
    isPremium: true,
    title: 'A hot-key expiry melts the database',
    category: 'Performance',
    concept: 'Production cache design',
    time: '18 min',
    icon: 'cache',
    scenario:
      'PulseNews caches its home feed for 60 seconds. When the key expires, thousands of requests miss together, regenerate the same feed, and saturate the primary database.',
    task: 'Design layered caching that preserves freshness while preventing stampedes, hot-key overload, and unsafe invalidation.',
    metrics: [
      ['42K', 'requests / sec'],
      ['60s', 'shared expiry'],
      ['18x', 'database spike'],
    ],
    options: [
      {
        id: 'protected-cache',
        title: 'Add stampede protection',
        description: 'Use request coalescing, jittered expiry, and stale-while-revalidate.',
        icon: 'cache',
      },
      {
        id: 'shorter-ttl',
        title: 'Set a one-second TTL',
        description: 'Expire the hot feed even more frequently.',
        icon: 'clock',
      },
      {
        id: 'retry-misses',
        title: 'Retry every cache miss',
        description: 'Send failed regeneration queries back immediately.',
        icon: 'refresh',
      },
    ],
    correctChoice: 'protected-cache',
    likelyEffect: 'One regeneration serves many concurrent misses',
    primaryRisk: 'Stale content outlives an urgent correction',
    correctFeedback:
      'Request coalescing and jitter prevent synchronized regeneration, while stale-while-revalidate preserves availability. Critical corrections still need versioned keys or targeted invalidation with bounded stale windows.',
    wrongFeedback:
      'This increases regeneration frequency or amplifies database pressure. Production cache protection coordinates misses and spreads expiry work over time.',
    constraintTitle: 'Editors retract a dangerous breaking-news item.',
    constraintBody:
      'The feed may normally be stale for two minutes, but a retracted item must disappear from every cache layer within ten seconds.',
    revisionPrompt:
      'Revise cache identity, invalidation, and fallback so urgent removals beat normal stale-while-revalidate behavior.',
    revisionPlaceholder:
      'Urgent retractions would publish… Each cache layer would… If invalidation fails…',
    hints: ['Versioned feed generation', 'Targeted purge with short safety TTL'],
    baseline: {
      title: 'Diagnose a layered-cache incident',
      scenario:
        'A product page passes through a browser cache, CDN, service cache, and database. Price updates appear at different times and operators cannot tell which layer served a stale value.',
      task: 'Map freshness at every layer and propose observability, invalidation, and latency trade-offs.',
      metrics: [
        ['4', 'cache layers'],
        ['15 min', 'worst staleness'],
        ['7x', 'origin shielding'],
      ],
    },
    checks: [
      {
        id: 'coalescing',
        prompt: 'What does request coalescing do on a hot-key miss?',
        options: [
          { id: 'one-loader', label: 'One loader regenerates while others wait or use stale data' },
          { id: 'all-load', label: 'Every requester regenerates independently' },
          { id: 'delete', label: 'The entire cache cluster is deleted' },
        ],
        correct: 'one-loader',
      },
      {
        id: 'jitter',
        prompt: 'Why add jitter to cache lifetimes?',
        options: [
          { id: 'spread', label: 'Spread expirations and regeneration load over time' },
          { id: 'encrypt', label: 'Encrypt values before storage' },
          { id: 'order', label: 'Make writes strongly ordered' },
        ],
        correct: 'spread',
      },
    ],
    foundationPrompt:
      'Thousands of requests miss one key at the same instant. Which design protects the database while keeping latency low?',
    foundationFeedback:
      'Coalescing, jitter, and stale-while-revalidate turn a synchronized stampede into bounded regeneration.',
    stretch: {
      title: 'Design cache observability',
      prompt:
        'Specify per-layer metrics and tracing that distinguish fresh hits, stale hits, coalesced waits, regeneration failures, and invalidation lag.',
      placeholder: 'For each layer I would record… A trace would show… An alert fires when…',
    },
    transfer: {
      title: 'Protect live-score caches',
      scenario:
        'A championship score is requested 80,000 times per second. Most updates may lag five seconds, but a corrected final score must replace all cached versions immediately.',
      task: 'Design cache layers, key versions, regeneration protection, urgent invalidation, and failure behavior.',
      metrics: [
        ['80K', 'requests / sec'],
        ['5s', 'normal stale budget'],
        ['1', 'urgent correction path'],
      ],
    },
  }),
  cdn: {
    id: 'cdn',
    title: 'Profile photos load slowly worldwide',
    category: 'Performance',
    concept: 'CDN delivery',
    time: '9 min',
    icon: 'compass',
    scenario:
      'Connectly stores every profile photo in one Virginia object-storage region. Users in Singapore and Sydney wait several seconds while the same popular images cross the world for every request.',
    task: 'Reduce global image latency and repeated traffic to the origin without moving the upload service.',
    metrics: [
      ['3.8s', 'global p95'],
      ['22TB', 'origin / month'],
      ['1', 'origin region'],
    ],
    options: [
      {
        id: 'cdn',
        title: 'Add a CDN',
        description: 'Cache profile photos at edge locations near users.',
        icon: 'compass',
      },
      {
        id: 'queue',
        title: 'Add an upload queue',
        description: 'Process image uploads asynchronously.',
        icon: 'queue',
      },
      {
        id: 'read-replica',
        title: 'Add a SQL read replica',
        description: 'Copy profile database rows to another region.',
        icon: 'database',
      },
    ],
    correctChoice: 'cdn',
    likelyEffect: 'Images are served closer to users',
    primaryRisk: 'An old photo remains at the edge',
    correctFeedback:
      'A CDN serves reusable image bytes from nearby edge locations and shields the origin from repeated downloads. Cached objects can outlive a profile-photo update unless their identity or cache entry changes.',
    wrongFeedback:
      'This does not place the image bytes closer to viewers around the world. A CDN is designed to cache static assets at edge locations and reduce repeated origin traffic.',
    constraintTitle: 'A user replaces an embarrassing profile photo.',
    constraintBody:
      'The old photo is cached at edge locations for 24 hours. Refreshing the profile must not keep showing the old image.',
    revisionPrompt:
      'Revise the image URL or cache strategy so a newly uploaded photo appears immediately.',
    revisionPlaceholder: 'Each uploaded image would use… The profile record would then…',
    hints: ['Versioned URL', 'Targeted invalidation'],
    baseline: {
      title: 'Deliver breaking-news images globally',
      scenario:
        'WorldWire serves every image from one London origin. A breaking story sends millions of readers in Asia and North America to the same files.',
      task: 'Reduce global image latency and origin traffic while keeping publishing in London. Explain one trade-off.',
      metrics: [
        ['4.2s', 'global p95'],
        ['6M', 'image requests'],
        ['98%', 'origin egress'],
      ],
    },
    checkpoint: [
      {
        id: 'hit',
        prompt: 'What happens on a CDN cache hit?',
        options: [
          { id: 'edge', label: 'The edge serves the object without origin' },
          { id: 'origin', label: 'The origin regenerates it every time' },
          { id: 'database', label: 'A SQL replica returns the image' },
        ],
        correct: 'edge',
      },
      {
        id: 'update',
        prompt: 'What reliably makes a replaced image appear immediately?',
        options: [
          { id: 'version', label: 'Publish it at a new versioned URL' },
          { id: 'longer', label: 'Increase the old object’s lifetime' },
          { id: 'queue', label: 'Queue every image download' },
        ],
        correct: 'version',
      },
    ],
    foundation: {
      prompt:
        'Millions repeatedly download the same static logo from one origin. Which component serves copies near those users?',
      options: [
        {
          id: 'cdn',
          title: 'CDN',
          description: 'Cache the asset at distributed edges.',
          icon: 'compass',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Store background jobs.',
          icon: 'queue',
        },
        {
          id: 'replica',
          title: 'Database replica',
          description: 'Copy relational data for reads.',
          icon: 'database',
        },
      ],
      correctChoice: 'cdn',
      feedback:
        'A CDN caches reusable static objects near viewers and reduces repeated trips to the origin.',
    },
    stretch: {
      title: 'Protect a private document',
      prompt:
        'Connectly will deliver private account exports through the CDN. Design authorization and short-lived access without making objects public.',
      placeholder: 'Before the CDN serves a private object… The URL or cookie would…',
    },
    transfer: {
      title: 'Distribute a game update',
      scenario:
        'Northstar Games releases a 6 GB patch worldwide. Every download comes from one Oregon bucket and saturates origin bandwidth.',
      task: 'Design the delivery path, explain cache behavior for a new patch version, and name one trade-off.',
      metrics: [
        ['6GB', 'patch size'],
        ['2.1M', 'players'],
        ['99%', 'origin bandwidth'],
      ],
    },
  },
}

const scenarioLibrary = [
  {
    id: 'cache' as FreeScenarioId,
    title: 'A sale is slowing the catalog',
    category: 'Performance',
    concept: 'Caching',
    time: '8 min',
    icon: 'cache' as IconName,
  },
  ...scenarioIds
    .filter((scenarioId): scenarioId is Exclude<FreeScenarioId, 'cache'> => scenarioId !== 'cache')
    .map((scenarioId) => ({ ...conceptScenarios[scenarioId], id: scenarioId })),
]

const conceptSummaries: Record<FreeScenarioId, string> = {
  cache:
    'Caching stores frequently requested data in faster memory so repeated reads avoid slower origin work. You’ll practice balancing quicker catalog responses against stale prices and deliberate invalidation.',
  'load-balancing':
    'Load balancing distributes incoming requests across healthy service instances so no single server carries all traffic. You’ll practice scaling checkout capacity while detecting failures and keeping unhealthy instances out of rotation.',
  queues:
    'Message queues buffer work between producers and consumers so tasks can be processed asynchronously and retried safely. You’ll practice absorbing traffic spikes without losing jobs, duplicating side effects, or hiding excessive delay.',
  'rate-limiting':
    'Rate limiting controls how many requests a client may send during a defined window to protect shared capacity. You’ll practice choosing fair limits that resist abuse without blocking legitimate bursts.',
  cdn: 'A content delivery network caches static assets at edge locations closer to users around the world. You’ll practice reducing global latency while managing cache freshness, private access, and origin load.',
  'database-replication':
    'Database replication maintains copies of data on additional nodes for read scale and recovery. You’ll practice directing reads safely while accounting for replication lag, failover, and authoritative writes.',
  'database-sharding':
    'Database sharding partitions records across multiple database nodes using a stable routing key. You’ll practice spreading storage and traffic without creating hot shards or expensive cross-shard operations.',
  'api-gateway':
    'An API gateway provides a single controlled entry point for routing, authentication, and cross-cutting API policies. You’ll practice centralizing protection without turning the gateway into a bottleneck or single point of failure.',
  'circuit-breaker':
    'A circuit breaker temporarily stops calls to a failing dependency so errors do not cascade through the system. You’ll practice selecting failure thresholds and degraded behavior while allowing safe recovery probes.',
  'service-discovery':
    'Service discovery keeps a current registry of service instances so callers can locate healthy destinations dynamically. You’ll practice handling stale registrations and rapid instance changes without misrouting traffic.',
  'consistent-hashing':
    'Consistent hashing maps keys onto a logical ring so adding or removing nodes moves only a limited share of data. You’ll practice balancing cache ownership while minimizing remapping and uneven hot spots.',
  'event-driven-architecture':
    'Event-driven architecture lets services publish durable facts that independent consumers react to asynchronously. You’ll practice decoupling workflows while handling ordering, duplicate delivery, and eventual consistency.',
  'leader-election':
    'Leader election selects one active coordinator among multiple candidates for work that must have a single owner. You’ll practice preventing split-brain execution while keeping coordination available after failures.',
  backpressure:
    'Backpressure slows, rejects, or sheds incoming work when consumers cannot keep up with producers. You’ll practice bounding queues and recovery rates without triggering retry storms or starving critical traffic.',
}

const categoryLearningOrder = [
  'Performance',
  'Scalability',
  'Resilience',
  'Security',
  'Data & Storage',
] as const

const pairedPremiumScenarioIds: Record<FreeScenarioId, PremiumScenarioId> = {
  cache: 'cache-deep-dive',
  'load-balancing': 'load-balancing-pro',
  queues: 'queues-pro',
  'rate-limiting': 'rate-limiting-pro',
  cdn: 'cdn-pro',
  'database-replication': 'multi-region-lab',
  'database-sharding': 'database-sharding-pro',
  'api-gateway': 'api-gateway-pro',
  'circuit-breaker': 'circuit-breaker-pro',
  'service-discovery': 'service-discovery-pro',
  'consistent-hashing': 'consistent-hashing-pro',
  'event-driven-architecture': 'event-driven-architecture-pro',
  'leader-election': 'leader-election-pro',
  backpressure: 'backpressure-pro',
}

const generatedPremiumScenarios = Object.fromEntries(
  scenarioIds
    .filter(
      (scenarioId): scenarioId is Exclude<FreeScenarioId, 'cache' | 'database-replication'> =>
        scenarioId !== 'cache' && scenarioId !== 'database-replication',
    )
    .map((scenarioId) => {
      const base = conceptScenarios[scenarioId]
      const premiumId = pairedPremiumScenarioIds[scenarioId]
      return [
        premiumId,
        {
          ...base,
          id: premiumId,
          isPremium: true,
          title: `${base.concept}: production lab`,
          time: '18 min',
          scenario: `${base.scenario} A second dependency is now degraded, traffic is uneven across regions, and the team needs a safe rollout with measurable rollback criteria.`,
          task: `${base.task} Add production guardrails, observability, capacity limits, and a failure-safe rollback plan.`,
          constraintTitle: `Production escalation: ${base.constraintTitle}`,
          constraintBody: `${base.constraintBody} The response must also preserve service during a partial regional failure.`,
          revisionPrompt: `${base.revisionPrompt} Include alert thresholds, ownership, and rollback criteria.`,
          baseline: {
            ...base.baseline,
            title: `${base.baseline.title} under production pressure`,
            task: `${base.baseline.task} State an SLO, an overload boundary, and the signal that triggers rollback.`,
          },
          stretch: {
            ...base.stretch,
            title: `${base.stretch.title} at production scale`,
            prompt: `${base.stretch.prompt} Include observability, capacity, staged rollout, and rollback.`,
          },
          transfer: {
            ...base.transfer,
            task: `${base.transfer.task} Include degraded behavior, operational signals, and a tested recovery path.`,
          },
        } satisfies ConceptScenarioConfig,
      ]
    }),
) as Record<
  Exclude<PremiumScenarioId, 'cache-deep-dive' | 'multi-region-lab'>,
  ConceptScenarioConfig
>

const scenarioConfigs: Record<Exclude<ScenarioId, 'cache'>, ConceptScenarioConfig> = {
  ...conceptScenarios,
  ...generatedPremiumScenarios,
}
const isPremiumScenarioId = (scenarioId: ScenarioId): scenarioId is PremiumScenarioId =>
  premiumScenarioIds.includes(scenarioId as PremiumScenarioId)

const matchedTasks = {
  X: {
    id: 'event-ticket-availability',
    title: 'Keep a concert seat map current',
    scenario:
      'ArenaNow is opening ticket sales for a sold-out tour. Thousands of fans refresh the same seat map while short holds and completed purchases update availability.',
    task: 'Design the read path so the primary database handles fewer seat-map requests. A held or sold seat must disappear from the map within 30 seconds.',
    metrics: [
      ['12K', 'reads / min'],
      ['24', 'changes / min'],
      ['91%', 'DB load'],
    ],
  },
  Y: {
    id: 'flash-sale-inventory',
    title: 'Keep flash-sale stock accurate',
    scenario:
      'DropShop is releasing 500 limited-edition keyboards. Thousands of shoppers refresh the product page while purchases rapidly reduce the remaining stock.',
    task: 'Design the read path so the primary database handles fewer inventory requests. A sold-out item must appear unavailable within 30 seconds.',
    metrics: [
      ['14K', 'reads / min'],
      ['31', 'changes / min'],
      ['93%', 'DB load'],
    ],
  },
} as const

function PracticeHome({
  completedScenarios,
  onOpenScenario,
  onStart,
  streak,
}: {
  completedScenarios: ScenarioId[]
  onOpenScenario: (scenarioId: ScenarioId) => void
  onStart: () => void
  streak: number
}) {
  const unfinished = scenarioLibrary.filter((scenario) => !completedScenarios.includes(scenario.id))
  const completed = scenarioLibrary.filter((scenario) => completedScenarios.includes(scenario.id))
  const readyScenario = unfinished[0] ?? scenarioLibrary[0]
  const upNext = unfinished.slice(1, 4)
  const allComplete = unfinished.length === 0
  const startReady = () =>
    readyScenario.id === 'cache' ? onStart() : onOpenScenario(readyScenario.id)

  return (
    <main className="screen">
      <PageHeading eyebrow="YOUR SIMULATOR" streak={streak} title="Practice lab" />
      <section className="resume-card">
        <div className="resume-top">
          <span className="status-dot" />
          <span>{allComplete ? 'ALL COMPLETE' : 'READY TO PLAY'}</span>
          <span className="difficulty">
            {completed.length}/{scenarioLibrary.length} DONE
          </span>
        </div>
        <div className="scenario-art">
          {readyScenario.id === 'cache' ? (
            <SystemMap stressed />
          ) : (
            <div className="scenario-focus-icon">
              <Icon name={readyScenario.icon} size={34} />
            </div>
          )}
        </div>
        <div className="scenario-copy">
          <span className="overline purple">
            {allComplete
              ? 'REPLAY ANY CONCEPT'
              : `${readyScenario.concept.toUpperCase()} · ${readyScenario.category.toUpperCase()}`}
          </span>
          <div className="card-title">{readyScenario.title}</div>
          <p>
            {allComplete
              ? 'You finished the full system design path. Replay any scenario below to sharpen your reasoning.'
              : `Your next unfinished lesson focuses on ${readyScenario.concept.toLowerCase()}.`}
          </p>
        </div>
        <div className="scenario-meta">
          <span>
            <Icon name="clock" size={15} />
            {readyScenario.time}
          </span>
          <span>
            <Icon name="spark" size={15} />
            +40 XP
          </span>
          <span>
            <Icon name="shield" size={15} />
            No AI feedback
          </span>
        </div>
        <Button className="full-button" onClick={startReady}>
          {allComplete ? 'Replay scenario' : 'Start next lesson'} <Icon name="arrow" size={18} />
        </Button>
      </section>
      <section className="coach-note">
        <Mascot compact />
        <div>
          <strong>You make the call.</strong>
          <p>I’ll show the consequences, not hand you the answer.</p>
        </div>
      </section>
      <div className="section-label">
        <span>UP NEXT</span>
        <span>{unfinished.length} UNFINISHED</span>
      </div>
      <div className="up-next-list">
        {upNext.map((scenario) => (
          <button
            className="mini-scenario"
            key={scenario.id}
            onClick={() => (scenario.id === 'cache' ? onStart() : onOpenScenario(scenario.id))}
            type="button"
          >
            <div className="mini-icon">
              <Icon name={scenario.icon} />
            </div>
            <div>
              <strong>{scenario.title}</strong>
              <span>
                {scenario.concept} · {scenario.time}
              </span>
            </div>
            <Icon name="chevron" size={18} />
          </button>
        ))}
        {unfinished.length <= 1 && (
          <section className="progress-empty">
            <Icon name="check" size={20} />
            <div>
              <strong>{allComplete ? 'Path complete' : 'One lesson left'}</strong>
              <span>
                {allComplete
                  ? 'Every scenario is available below to retry anytime.'
                  : 'Finish the featured lesson to complete the path.'}
              </span>
            </div>
          </section>
        )}
      </div>

      {completed.length > 0 && (
        <>
          <div className="section-label">
            <span>COMPLETED · RETRY ANYTIME</span>
            <span>{completed.length} DONE</span>
          </div>
          <div className="up-next-list">
            {completed.map((scenario) => (
              <button
                className="mini-scenario"
                key={scenario.id}
                onClick={() => (scenario.id === 'cache' ? onStart() : onOpenScenario(scenario.id))}
                type="button"
              >
                <div className="mini-icon">
                  <Icon name={scenario.icon} />
                </div>
                <div>
                  <strong>{scenario.title}</strong>
                  <span>{scenario.concept} · Retry lesson</span>
                </div>
                <Icon name="refresh" size={18} />
              </button>
            ))}
          </div>
        </>
      )}
    </main>
  )
}

function BaselineScreen({
  answer,
  form,
  isDelayed,
  onBack,
  onChange,
  onSubmit,
}: {
  answer: string
  form: 'X' | 'Y'
  isDelayed: boolean
  onBack: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}) {
  const task = matchedTasks[form]
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={0} stepLabel="BASELINE" />
      {isDelayed && (
        <section className="session-banner">
          <Icon name="clock" size={18} />
          <div>
            <strong>Delayed retention check</strong>
            <span>Try this scenario again from memory before reviewing earlier reasoning.</span>
          </div>
        </section>
      )}
      <span className="overline purple">QUICK START · NO HINTS</span>
      <div className="flow-title">{task.title}</div>
      <p className="flow-subtitle">{task.scenario}</p>
      <section className="task-card">
        <span>
          <Icon name="target" size={19} />
        </span>
        <div>
          <strong>Sketch your first approach</strong>
          <p>{task.task} Name the main component you would add and one trade-off it creates.</p>
        </div>
      </section>
      <div className="section-label">
        <label className="field-label" htmlFor="baseline-answer">
          HOW WOULD YOU DESIGN IT?
        </label>
      </div>
      <div className="textarea-shell tall">
        <textarea
          id="baseline-answer"
          maxLength={800}
          onChange={(event) => onChange(event.target.value)}
          placeholder="I would add… Requests would flow through… The trade-off is…"
          rows={10}
          value={answer}
        />
        <span>{answer.length}/800</span>
      </div>
      <div className="privacy-note">
        <Icon name="shield" size={17} />
        <span>Your answer is captured before the guided scenario begins.</span>
      </div>
      <Button className="sticky-action" disabled={answer.trim().length < 30} onClick={onSubmit}>
        Submit initial design <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function BriefScreen({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={1} />
      <span className="overline purple">1 · INCIDENT BRIEF</span>
      <div className="flow-title">The weekend sale is live.</div>
      <p className="flow-subtitle">
        NovaCart’s headphone pages fetch the same name, image, and price from the primary database
        on every visit. Sale traffic doubled in ten minutes, and pages are getting slower.
      </p>
      <section className="metric-grid">
        <div>
          <strong>10K</strong>
          <span>reads / min</span>
        </div>
        <div>
          <strong>3</strong>
          <span>updates / day</span>
        </div>
        <div className="danger">
          <strong>92%</strong>
          <span>DB load</span>
        </div>
      </section>
      <SystemMap stressed />
      <section className="task-card">
        <span>
          <Icon name="target" size={19} />
        </span>
        <div>
          <strong>Your goal</strong>
          <p>
            Speed up product-page reads and lower database load. Keep the current product API and
            leave the database as the source of truth.
          </p>
        </div>
      </section>
      <section className="coach-note">
        <Mascot compact />
        <div>
          <strong>Think in trade-offs.</strong>
          <p>There may be several workable choices. You’ll see exactly what yours changes.</p>
        </div>
      </section>
      <Button className="sticky-action" onClick={onNext}>
        Choose a component <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function ChoiceScreen({
  choice,
  choicesRevealed,
  onBack,
  onChoose,
  onPlanChange,
  onReveal,
  onNext,
  plan,
}: {
  choice: string
  choicesRevealed: boolean
  onBack: () => void
  onChoose: (choice: string) => void
  onPlanChange: (value: string) => void
  onReveal: () => void
  onNext: () => void
  plan: string
}) {
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={2} />
      <span className="overline purple">2 · MAKE A PLAN</span>
      <div className="flow-title">
        {choicesRevealed ? 'Which option matches your plan?' : 'How would you reduce the reads?'}
      </div>
      <p className="flow-subtitle">
        {choicesRevealed
          ? 'Select the component closest to the approach you already wrote.'
          : 'Write the first architecture change you would make. The component options stay hidden until you commit.'}
      </p>

      {!choicesRevealed ? (
        <>
          <section className="recall-card">
            <div className="recall-card-top">
              <Icon name="lock" size={17} />
              <span>CHOICES HIDDEN</span>
            </div>
            <label className="field-label" htmlFor="pre-choice-plan">
              YOUR PLAN
            </label>
            <div className="textarea-shell">
              <textarea
                id="pre-choice-plan"
                maxLength={360}
                onChange={(event) => onPlanChange(event.target.value)}
                placeholder="I would route product-page reads through…"
                rows={6}
                value={plan}
              />
              <span>{plan.length}/360</span>
            </div>
            <p>We’ll save this before showing the options.</p>
          </section>
          <HintDrawer
            hints={[
              'Which request is repeated most often?',
              'Which component can answer without recomputing the same read?',
            ]}
          />
          <Button className="sticky-action" disabled={plan.trim().length < 20} onClick={onReveal}>
            Lock plan & reveal choices <Icon name="arrow" size={18} />
          </Button>
        </>
      ) : (
        <>
          <section className="locked-plan">
            <div>
              <Icon name="check" size={16} />
              <span>PLAN LOCKED BEFORE OPTIONS</span>
            </div>
            <p>{plan}</p>
          </section>
          <div className="component-choices">
            {choices.map((item) => (
              <button
                className={`component-choice ${choice === item.id ? 'selected' : ''}`}
                key={item.id}
                onClick={() => onChoose(item.id)}
              >
                <span className="component-icon">
                  <Icon name={item.icon} size={24} />
                </span>
                <span className="component-copy">
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                </span>
                <span className="radio-mark">{choice === item.id && <span />}</span>
              </button>
            ))}
          </div>
          {choice && (
            <div className="selection-preview">
              <span>YOUR DESIGN</span>
              <SystemMap active={choice as 'cache' | 'replica' | 'queue'} />
            </div>
          )}
          <Button className="sticky-action" disabled={!choice} onClick={onNext}>
            Lock in my choice <Icon name="arrow" size={18} />
          </Button>
        </>
      )}
    </main>
  )
}

function PredictionScreen({
  choice,
  onBack,
  onChange,
  onNext,
  prediction,
}: {
  choice: string
  onBack: () => void
  onChange: (value: string) => void
  onNext: () => void
  prediction: string
}) {
  const selected = choices.find((item) => item.id === choice)
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={2} stepLabel="2/6 · EXPLAIN" />
      <span className="overline purple">2 · EXPLAIN YOUR CHOICE</span>
      <div className="flow-title">Why will this help NovaCart?</div>
      <p className="flow-subtitle">
        Explain how your component lowers product-page reads, quantify the freshness window or
        latency impact you expect, and name any coordination cost.
      </p>
      <section className="selected-chip">
        <span className="component-icon">
          <Icon name={selected?.icon ?? 'cache'} />
        </span>
        <div>
          <small>YOU ADDED</small>
          <strong>{selected?.title}</strong>
        </div>
        <Icon name="check" size={18} />
      </section>
      <label className="field-label" htmlFor="prediction">
        YOUR REASON
      </label>
      <div className="textarea-shell">
        <textarea
          id="prediction"
          maxLength={360}
          onChange={(event) => onChange(event.target.value)}
          placeholder="This lowers reads because… Data may be up to… seconds old… Latency changes by… Coordination is needed when…"
          rows={6}
          value={prediction}
        />
        <span>{prediction.length}/360</span>
      </div>
      <div className="privacy-note">
        <Icon name="shield" size={17} />
        <span>Saved only in this session. No account or name attached.</span>
      </div>
      <Button className="sticky-action" disabled={prediction.trim().length < 20} onClick={onNext}>
        Submit choice & reason <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function OutcomeScreen({
  choice,
  condition,
  onBack,
  onNext,
}: {
  choice: string
  condition: 'guided-feedback' | 'practice-only'
  onBack: () => void
  onNext: () => void
}) {
  const isCache = choice === 'cache'
  const isReplica = choice === 'replica'
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={3} />
      <div className="outcome-heading">
        <div className={`outcome-mark ${isCache ? 'success' : ''}`}>
          <Icon name={isCache ? 'check' : 'warning'} size={25} />
        </div>
        <div>
          <span className="overline purple">3 · INSPECT FEEDBACK</span>
          <div className="flow-title">
            {isCache
              ? 'Repeated reads drop.'
              : isReplica
                ? 'Reads spread—at a cost.'
                : 'The queue doesn’t help reads.'}
          </div>
        </div>
      </div>
      <SystemMap active={choice as 'cache' | 'replica' | 'queue'} />
      {condition === 'guided-feedback' ? (
        <>
          <section className="outcome-metrics">
            <div>
              <span>LIKELY EFFECT</span>
              <strong>
                {isCache ? 'Fewer DB reads' : isReplica ? 'Reads distributed' : 'Little change'}
              </strong>
            </div>
            <div>
              <span>PRIMARY RISK</span>
              <strong>
                {isCache ? 'Stale prices' : isReplica ? 'Replica lag' : 'Added complexity'}
              </strong>
            </div>
          </section>
          <section className="coach-feedback">
            <Mascot compact />
            <div>
              <span>BYTE’S AUTHORED FEEDBACK</span>
              <p>
                {isCache
                  ? 'Strong fit for read-heavy, rarely updated data. But cached copies can become stale when catalog data changes.'
                  : isReplica
                    ? 'A replica distributes reads, but costs more to operate and can still lag behind the primary.'
                    : 'Queues smooth asynchronous work. These catalog reads are synchronous, so requests still hit the database.'}
              </p>
            </div>
          </section>
        </>
      ) : (
        <section className="adaptive-note">
          <Icon name="lock" size={19} />
          <div>
            <strong>Feedback withheld for this study path</strong>
            <p>Your choice is recorded. Continue using your own reasoning.</p>
          </div>
        </section>
      )}
      <Button className="sticky-action" onClick={onNext}>
        Continue <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function ConstraintScreen({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={4} />
      <span className="overline purple">4 · NEW INFORMATION</span>
      <div className="flow-title">A price changed mid-sale.</div>
      <p className="flow-subtitle">
        A manager can update a sale price at any time. Product pages may be briefly out of date, but
        charging the wrong amount at checkout is unacceptable.
      </p>
      <section className="constraint-card standalone">
        <div className="constraint-icon">
          <Icon name="warning" size={22} />
        </div>
        <div>
          <span>NON-NEGOTIABLE</span>
          <strong>Checkout must charge the latest price.</strong>
          <p>
            Browsing may use a temporary copy, but checkout must read the{' '}
            <b>current database value</b> before charging.
          </p>
        </div>
      </section>
      <TwoPathRequestDiagram />
      <section className="coach-note">
        <Mascot compact />
        <div>
          <strong>Separate browsing from buying.</strong>
          <p>
            Decide which request can use a temporary copy and which must check the source of truth.
          </p>
        </div>
      </section>
      <Button className="sticky-action" onClick={onNext}>
        Revise design <Icon name="refresh" size={18} />
      </Button>
    </main>
  )
}

function RevisionScreen({
  choice,
  onBack,
  onChange,
  onSubmit,
  revision,
}: {
  choice: string
  onBack: () => void
  onChange: (value: string) => void
  onSubmit: () => void
  revision: string
}) {
  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={5} />
      <span className="overline purple">5 · REVISE REASONING</span>
      <div className="flow-title">Update the request paths.</div>
      <p className="flow-subtitle">
        Describe what the product page reads, what checkout reads, and how your design prevents an
        outdated price from being charged.
      </p>
      <section className="constraint-inline">
        <Icon name="shield" size={20} />
        <div>
          <span>NEW CONSTRAINT</span>
          <strong>Validate price at checkout</strong>
        </div>
      </section>
      <TwoPathRequestDiagram />
      <label className="field-label" htmlFor="revision">
        REVISED REASONING
      </label>
      <div className="textarea-shell tall">
        <textarea
          id="revision"
          maxLength={600}
          onChange={(event) => onChange(event.target.value)}
          placeholder={
            choice === 'cache'
              ? 'Product pages would read from… At checkout, the service would…'
              : 'I would revise the two request paths by…'
          }
          rows={9}
          value={revision}
        />
        <span>{revision.length}/600</span>
      </div>
      <HintDrawer
        hints={[
          'State an acceptable freshness window in seconds or minutes.',
          'Explain the latency impact on browsing and checkout.',
          'Name the coordination cost of invalidation or authoritative reads.',
        ]}
      />
      <Button className="sticky-action" disabled={revision.trim().length < 20} onClick={onSubmit}>
        Save revision <Icon name="check" size={18} />
      </Button>
    </main>
  )
}

function CheckpointScreen({
  answers,
  onAnswer,
  onBack,
  onSubmit,
}: {
  answers: CheckpointAnswers
  onAnswer: (question: keyof CheckpointAnswers, answer: string) => void
  onBack: () => void
  onSubmit: () => void
}) {
  const questions: {
    id: keyof CheckpointAnswers
    prompt: string
    options: {
      id: string
      label: string
    }[]
  }[] = [
    {
      id: 'browsing',
      prompt: 'Which action can safely show a price that is a few seconds old?',
      options: [
        { id: 'browse-cache', label: 'Viewing the product page' },
        { id: 'checkout-cache', label: 'Charging the customer' },
        { id: 'write-cache', label: 'Publishing a new sale price' },
      ],
    },
    {
      id: 'checkout',
      prompt: 'What should checkout do immediately before it charges the customer?',
      options: [
        { id: 'cache-only', label: 'Trust the cached price' },
        {
          id: 'source-of-truth',
          label: 'Read the current price from the source of truth',
        },
        { id: 'queue-read', label: 'Queue the price lookup' },
      ],
    },
  ]

  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={5} stepLabel="CHECKPOINT" />
      <span className="overline purple">ADAPTIVE CHECKPOINT</span>
      <div className="flow-title">Check the two request paths.</div>
      <p className="flow-subtitle">
        Answer both questions about NovaCart. Your result chooses a shorter review or a harder
        follow-up.
      </p>
      <section className="adaptive-note">
        <Icon name="target" size={19} />
        <div>
          <strong>What happens next</strong>
          <p>
            Get both right for a harder failure scenario. Otherwise, you’ll get one guided practice
            question first.
          </p>
        </div>
      </section>
      <div className="checkpoint-list">
        {questions.map((question, questionIndex) => (
          <fieldset className="checkpoint-card" key={question.id}>
            <legend>
              <span>{questionIndex + 1}</span>
              {question.prompt}
            </legend>
            <div>
              {question.options.map((option) => (
                <button
                  aria-pressed={answers[question.id] === option.id}
                  className={answers[question.id] === option.id ? 'selected' : ''}
                  key={option.id}
                  onClick={() => onAnswer(question.id, option.id)}
                  type="button"
                >
                  <span className="radio-mark">
                    {answers[question.id] === option.id && <span />}
                  </span>
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Button
        className="sticky-action"
        disabled={!answers.browsing || !answers.checkout}
        onClick={onSubmit}
      >
        Choose my next challenge <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function AdaptiveScreen({
  foundationChoice,
  level,
  onBack,
  onFoundationChoice,
  onStretchChange,
  onSubmit,
  stretchAnswer,
}: {
  foundationChoice: string
  level: AdaptiveLevel
  onBack: () => void
  onFoundationChoice: (value: string) => void
  onStretchChange: (value: string) => void
  onSubmit: () => void
  stretchAnswer: string
}) {
  const isFoundation = level === 'foundation'
  const foundationOptions = [
    {
      id: 'database',
      label: 'Send every read to the database',
      icon: 'database' as IconName,
    },
    {
      id: 'cache',
      label: 'Serve repeated reads from a cache',
      icon: 'cache' as IconName,
    },
    {
      id: 'queue',
      label: 'Place each read in a message queue',
      icon: 'queue' as IconName,
    },
  ]

  return (
    <main className="screen flow-screen">
      <FlowHeader onBack={onBack} step={5} stepLabel="ADAPTED" />
      <span className="overline purple">
        {isFoundation ? 'FOUNDATION · GUIDED' : 'STRETCH · OPEN ENDED'}
      </span>
      <div className="flow-title">
        {isFoundation ? 'Build the request path.' : 'Design for cache failure.'}
      </div>
      <p className="flow-subtitle">
        {isFoundation
          ? 'Let’s reinforce when a cache belongs in a read-heavy system before the independent challenge.'
          : 'You showed the core distinction. Now account for a harder operational failure without choices.'}
      </p>
      <section className={`route-card ${isFoundation ? 'foundation' : 'stretch'}`}>
        <Icon name={isFoundation ? 'book' : 'spark'} size={21} />
        <div>
          <span>YOUR ADAPTIVE PATH</span>
          <strong>
            {isFoundation
              ? 'More structure, same concept'
              : 'Less structure, added failure constraint'}
          </strong>
        </div>
      </section>

      {isFoundation ? (
        <>
          <section className="foundation-lesson">
            <span className="overline">SIMPLIFIED SCENARIO</span>
            <strong>
              Thousands of users repeatedly read the same profile bio. It changes only twice a day.
            </strong>
            <p>Which component should handle repeated reads first?</p>
          </section>
          <div className="adaptive-options">
            {foundationOptions.map((option) => (
              <button
                aria-pressed={foundationChoice === option.id}
                className={foundationChoice === option.id ? 'selected' : ''}
                key={option.id}
                onClick={() => onFoundationChoice(option.id)}
                type="button"
              >
                <span className="component-icon">
                  <Icon name={option.icon} size={21} />
                </span>
                <strong>{option.label}</strong>
                <span className="radio-mark">{foundationChoice === option.id && <span />}</span>
              </button>
            ))}
          </div>
          {foundationChoice && (
            <section
              className={`adaptive-feedback ${foundationChoice === 'cache' ? 'correct' : ''}`}
            >
              <Icon name={foundationChoice === 'cache' ? 'check' : 'warning'} size={18} />
              <p>
                {foundationChoice === 'cache'
                  ? 'Exactly. Repeated reads of rarely changing data are a strong cache fit; the database remains the source of truth.'
                  : 'That path does not remove repeated synchronous database reads. A cache serves reusable copies while the database remains authoritative. Use this feedback and try again.'}
              </p>
            </section>
          )}
        </>
      ) : (
        <>
          <section className="constraint-card standalone">
            <div className="constraint-icon">
              <Icon name="warning" size={22} />
            </div>
            <div>
              <span>FAILURE INJECTED</span>
              <strong>The cache becomes unavailable.</strong>
              <p>
                Keep product browsing available without allowing checkout to trust a stale price.
              </p>
            </div>
          </section>
          <label className="field-label adaptive-label" htmlFor="stretch-answer">
            YOUR FALLBACK DESIGN
          </label>
          <div className="textarea-shell tall">
            <textarea
              id="stretch-answer"
              maxLength={700}
              onChange={(event) => onStretchChange(event.target.value)}
              placeholder="If the cache fails, browsing requests would… Checkout would…"
              rows={9}
              value={stretchAnswer}
            />
            <span>{stretchAnswer.length}/700</span>
          </div>
        </>
      )}
      <Button
        className="sticky-action"
        disabled={isFoundation ? foundationChoice !== 'cache' : stretchAnswer.trim().length < 30}
        onClick={onSubmit}
      >
        Continue to independent challenge <Icon name="arrow" size={18} />
      </Button>
    </main>
  )
}

function IndependentScreen({
  answer,
  form,
  onChange,
  onSubmit,
  saveStatus,
}: {
  answer: string
  form: 'X' | 'Y'
  onChange: (value: string) => void
  onSubmit: () => void
  saveStatus: 'idle' | 'saving' | 'failed'
}) {
  const task = matchedTasks[form]
  return (
    <main className="screen flow-screen">
      <FlowHeader step={6} />
      <span className="overline purple">6 · INDEPENDENT CHALLENGE</span>
      <div className="flow-title">{task.title}</div>
      <p className="flow-subtitle">{task.scenario}</p>
      <section className="metric-grid">
        {task.metrics.map(([value, label], index) => (
          <div className={index === 2 ? 'danger' : ''} key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </section>
      <section className="task-card">
        <span>
          <Icon name="database" size={19} />
        </span>
        <div>
          <strong>Your task</strong>
          <p>
            {task.task} Explain the request path, the component you would add, and one trade-off.
            There are no hints or choices.
          </p>
        </div>
      </section>
      <div className="section-label">
        <label className="field-label" htmlFor="independent-answer">
          YOUR DESIGN CHOICE
        </label>
      </div>
      <div className="textarea-shell tall">
        <textarea
          id="independent-answer"
          maxLength={800}
          onChange={(event) => onChange(event.target.value)}
          placeholder="A read request would first go to… The database would… The trade-off is…"
          rows={10}
          value={answer}
        />
        <span>{answer.length}/800</span>
      </div>
      <div className="privacy-note">
        <Icon name="lock" size={17} />
        <span>Earlier answers are locked during this independent task.</span>
      </div>
      {saveStatus === 'failed' && (
        <section className="save-error" role="alert">
          <Icon name="warning" size={18} />
          <span>Your draft is safe on this device. Check your connection and retry the save.</span>
        </section>
      )}
      <Button
        className="sticky-action"
        disabled={answer.trim().length < 30 || saveStatus === 'saving'}
        onClick={onSubmit}
      >
        {saveStatus === 'saving'
          ? 'Saving to account…'
          : saveStatus === 'failed'
            ? 'Retry save'
            : 'Complete challenge'}{' '}
        <Icon name={saveStatus === 'failed' ? 'refresh' : 'check'} size={18} />
      </Button>
    </main>
  )
}

function CompletionScreen({
  adaptiveLevel,
  baselineAnswer,
  checkpointScore,
  choice,
  independentAnswer,
  isRetryAttempt,
  onContinueAdvanced,
  onDone,
  onExport,
  onReplay,
  preChoicePlan,
  prediction,
  revision,
}: {
  adaptiveLevel: AdaptiveLevel
  baselineAnswer: string
  checkpointScore: number
  choice: string
  independentAnswer: string
  isRetryAttempt: boolean
  onContinueAdvanced: () => void
  onDone: () => void
  onExport: () => void
  onReplay: () => void
  preChoicePlan: string
  prediction: string
  revision: string
}) {
  const selected = choices.find((item) => item.id === choice)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copySummary = async () => {
    const summary = [
      'Blip decision record — Caching & freshness',
      `Adaptive path: ${adaptiveLevel} (${checkpointScore}/2)`,
      `Initial choice: ${selected?.title ?? choice}`,
      `Plan before choices: ${preChoicePlan}`,
      `Initial reason: ${prediction}`,
      `Revised reasoning: ${revision}`,
      `Independent challenge: ${independentAnswer}`,
    ].join('\n\n')
    setCopyStatus((await copyToClipboard(summary)) ? 'copied' : 'failed')
  }
  return (
    <main className="screen completion-screen">
      <div className="completion-mark">
        <Icon name="check" size={30} />
      </div>
      <span className="overline purple centered">SCENARIO COMPLETE</span>
      <div className="flow-title centered">You adapted the system.</div>
      <p className="flow-subtitle centered">
        The goal isn’t one perfect diagram—it’s reasoning clearly when constraints change.
      </p>
      <section className="summary-card">
        <div className="summary-top">
          <span>DECISION RECORD</span>
          <span>+40 XP</span>
        </div>
        {isRetryAttempt && (
          <div className="retention-badge">
            <Icon name="refresh" size={16} />
            <span>Retention Check Complete</span>
          </div>
        )}
        <div className="saved-badge">
          <Icon name="shield" size={16} />
          <span>Saved to account</span>
        </div>
        <div className="summary-row">
          <span>Adaptive path</span>
          <strong>
            {adaptiveLevel === 'stretch' ? 'Stretch' : 'Foundation'} · {checkpointScore}/2
          </strong>
        </div>
        <details>
          <summary>
            Baseline design <Icon name="chevron" size={17} />
          </summary>
          <p>{baselineAnswer}</p>
        </details>
        <details>
          <summary>
            Plan before choices <Icon name="chevron" size={17} />
          </summary>
          <p>{preChoicePlan}</p>
        </details>
        <div className="summary-row">
          <span>Initial choice</span>
          <strong>{selected?.title}</strong>
        </div>
        <details>
          <summary>
            Initial reason <Icon name="chevron" size={17} />
          </summary>
          <p>{prediction}</p>
        </details>
        <details>
          <summary>
            Revised reasoning <Icon name="chevron" size={17} />
          </summary>
          <p>{revision}</p>
        </details>
        <details>
          <summary>
            Independent challenge <Icon name="chevron" size={17} />
          </summary>
          <p>{independentAnswer}</p>
        </details>
      </section>
      <section className="export-card">
        <div className="export-icon">
          <Icon name="download" />
        </div>
        <div>
          <strong>Take your reasoning with you</strong>
          <p>Download an anonymous JSON record. It contains no name, email, or account ID.</p>
        </div>
        <Button onClick={onExport} variant="secondary">
          Export JSON <Icon name="download" size={17} />
        </Button>
        <Button onClick={copySummary} variant="secondary">
          <Icon name={copyStatus === 'copied' ? 'check' : 'book'} size={17} />
          {copyStatus === 'copied'
            ? 'Summary copied'
            : copyStatus === 'failed'
              ? 'Copy unavailable'
              : 'Copy text summary'}
        </Button>
      </section>
      <section className="advanced-next-card">
        <span className="premium-lock pro">PRO</span>
        <div>
          <span>KEEP YOUR MOMENTUM</span>
          <strong>Take caching into production</strong>
          <p>Continue with the matched advanced lab while this decision pattern is fresh.</p>
        </div>
        <Button onClick={onContinueAdvanced}>
          Continue to advanced practice <Icon name="arrow" size={17} />
        </Button>
      </section>
      <Button className="full-button" onClick={onDone}>
        Back to practice lab <Icon name="arrow" size={18} />
      </Button>
      <Button className="full-button replay-button" onClick={onReplay} variant="ghost">
        <Icon name="refresh" size={17} />
        Replay scenario
      </Button>
    </main>
  )
}

function ConceptScenarioFlow({
  config,
  condition,
  isRetryAttempt,
  onBaselineExit,
  onContinueAdvanced,
  sessionMode,
  onComplete,
  onExit,
  restoreDraft,
  userId,
}: {
  config: ConceptScenarioConfig
  condition: 'guided-feedback' | 'practice-only'
  isRetryAttempt: boolean
  onBaselineExit: () => void
  onContinueAdvanced?: () => void
  sessionMode: 'immediate' | 'delayed'
  onComplete: (scenarioId: ScenarioId, attempt: AttemptData) => Promise<SaveResult>
  onExit: () => void
  restoreDraft: boolean
  userId: string
}) {
  const [stage, setStage] = useState<MiniStage>('baseline')
  const [baselineAnswer, setBaselineAnswer] = useState('')
  const [plan, setPlan] = useState('')
  const [choice, setChoice] = useState('')
  const [reason, setReason] = useState('')
  const [revision, setRevision] = useState('')
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, string>>({})
  const [adaptiveLevel, setAdaptiveLevel] = useState<AdaptiveLevel>('foundation')
  const [foundationChoice, setFoundationChoice] = useState('')
  const [stretchAnswer, setStretchAnswer] = useState('')
  const [independentAnswer, setIndependentAnswer] = useState('')
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [completedAt, setCompletedAt] = useState('')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID())
  const [draftReady, setDraftReady] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'failed'>('idle')
  const interactionEvents = useRef<AttemptData['interactionEvents']>([])
  const stepStartedAt = useRef(Date.now())
  const finalEventRecorded = useRef(false)
  const contentVersion = `${config.id}-adaptive-v1`
  const studyOrder = 'baseline-guided-transfer'
  const selected = config.options.find((option) => option.id === choice)
  const isCorrect = choice === config.correctChoice
  const checkpointScore = config.checkpoint.reduce(
    (score, question) => score + Number(checkpointAnswers[question.id] === question.correct),
    0,
  )

  useEffect(() => {
    if (!restoreDraft) {
      setDraftReady(true)
      return
    }
    try {
      const saved = window.localStorage.getItem(draftKey(userId, config.id))
      if (saved) {
        const draft = JSON.parse(saved) as StoredLessonDraft
        if (draft.scenarioId === config.id && draft.stage !== 'complete') {
          setAttemptId(draft.attemptId)
          setStage(draft.stage as MiniStage)
          setBaselineAnswer(draft.baselineAnswer)
          setPlan(draft.plan)
          setChoice(draft.choice)
          setReason(draft.reason)
          setRevision(draft.revision)
          setIndependentAnswer(draft.independentAnswer)
          setStartedAt(draft.startedAt)
          setCheckpointAnswers(draft.checkpointAnswers ?? {})
          setAdaptiveLevel(draft.adaptiveLevel ?? 'foundation')
          setFoundationChoice(draft.foundationChoice ?? '')
          setStretchAnswer(draft.stretchAnswer ?? '')
          interactionEvents.current = draft.interactionEvents ?? []
          finalEventRecorded.current = interactionEvents.current.some(
            (event) => event.type === 'step_exited' && event.step === 'independent',
          )
          stepStartedAt.current = Date.now()
        }
      }
    } catch {
      window.localStorage.removeItem(draftKey(userId, config.id))
    } finally {
      setDraftReady(true)
    }
  }, [config.id, restoreDraft, userId])

  useEffect(() => {
    if (!draftReady) return
    if (stage === 'complete') {
      window.localStorage.removeItem(draftKey(userId, config.id))
      return
    }
    const draft: StoredLessonDraft = {
      adaptiveLevel,
      attemptId,
      baselineAnswer,
      checkpointAnswers,
      choice,
      foundationChoice,
      independentAnswer,
      interactionEvents: interactionEvents.current,
      plan,
      reason,
      revision,
      savedAt: new Date().toISOString(),
      scenarioId: config.id,
      stage,
      startedAt,
      stretchAnswer,
    }
    window.localStorage.setItem(draftKey(userId, config.id), JSON.stringify(draft))
  }, [
    adaptiveLevel,
    attemptId,
    baselineAnswer,
    checkpointAnswers,
    choice,
    config.id,
    draftReady,
    foundationChoice,
    independentAnswer,
    plan,
    reason,
    revision,
    saveStatus,
    stage,
    startedAt,
    stretchAnswer,
    userId,
  ])

  const moveTo = (nextStage: MiniStage) => {
    const now = Date.now()
    interactionEvents.current.push(
      {
        type: 'step_exited',
        step: stage,
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      },
      { type: 'step_entered', step: nextStage, at: new Date(now).toISOString() },
    )
    stepStartedAt.current = now
    setStage(nextStage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exitBaseline = () => {
    if (!baselineAnswer.trim()) {
      window.localStorage.removeItem(draftKey(userId, config.id))
    }
    onBaselineExit()
  }

  const replay = () => {
    setBaselineAnswer('')
    setPlan('')
    setChoice('')
    setReason('')
    setRevision('')
    setCheckpointAnswers({})
    setAdaptiveLevel('foundation')
    setFoundationChoice('')
    setStretchAnswer('')
    setIndependentAnswer('')
    setStartedAt(new Date().toISOString())
    setCompletedAt('')
    setAttemptId(crypto.randomUUID())
    setSaveStatus('idle')
    interactionEvents.current = []
    finalEventRecorded.current = false
    stepStartedAt.current = Date.now()
    setStage('baseline')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exportRecord = () => {
    const record = {
      schemaVersion: 1,
      attemptId,
      contentVersion,
      scenarioId: config.id,
      concept: config.concept,
      studyOrder,
      startedAt,
      completedAt,
      baselineAnswer,
      planBeforeChoices: plan,
      initialChoice: choice,
      initialReason: reason,
      revisedReasoning: revision,
      checkpointAnswers,
      checkpointScore,
      adaptiveLevel,
      adaptiveAnswer: adaptiveLevel === 'foundation' ? foundationChoice : stretchAnswer,
      independentAnswer,
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `${config.id}-reasoning.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const copySummary = async () => {
    const summary = [
      `Blip decision record — ${config.concept}`,
      `Adaptive path: ${adaptiveLevel} (${checkpointScore}/${config.checkpoint.length})`,
      `Component choice: ${selected?.title ?? choice}`,
      `Plan before choices: ${plan}`,
      `Initial reasoning: ${reason}`,
      `Revised design: ${revision}`,
      `Independent challenge: ${independentAnswer}`,
    ].join('\n\n')
    setCopyStatus((await copyToClipboard(summary)) ? 'copied' : 'failed')
  }

  const completeIndependent = async () => {
    if (saveStatus === 'saving') return
    setSaveStatus('saving')
    const now = Date.now()
    if (!finalEventRecorded.current) {
      interactionEvents.current.push({
        type: 'step_exited',
        step: 'independent',
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      })
      finalEventRecorded.current = true
    }
    const finishedAt = new Date(now).toISOString()
    setCompletedAt(finishedAt)
    const result = await onComplete(config.id, {
      attemptId,
      contentVersion,
      startedAt,
      studyOrder,
      responses: {
        adaptiveAnswer: adaptiveLevel === 'foundation' ? foundationChoice : stretchAnswer,
        adaptiveLevel,
        baselineAnswer,
        checkpointScore,
        independentAnswer,
        initialChoice: choice,
        initialReason: reason,
        planBeforeChoices: plan,
        revisedReasoning: revision,
      },
      interactionEvents: interactionEvents.current,
    })
    if (!result.success) {
      setSaveStatus('failed')
      return
    }
    window.localStorage.removeItem(draftKey(userId, config.id))
    setSaveStatus('idle')
    setStage('complete')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (stage === 'baseline') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={exitBaseline} step={0} stepLabel="BASELINE" />
        {sessionMode === 'delayed' && (
          <section className="session-banner">
            <Icon name="clock" size={18} />
            <div>
              <strong>Delayed retention check</strong>
              <span>Rebuild the design from memory, then compare how your reasoning changed.</span>
            </div>
          </section>
        )}
        <span className="overline purple">QUICK START · NO HINTS</span>
        <div className="flow-title">{config.baseline.title}</div>
        <p className="flow-subtitle">{config.baseline.scenario}</p>
        <section className="metric-grid">
          {config.baseline.metrics.map(([value, label], index) => (
            <div className={index === 2 ? 'danger' : ''} key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </section>
        <section className="task-card">
          <span>
            <Icon name="target" size={19} />
          </span>
          <div>
            <strong>Make an unaided first attempt</strong>
            <p>{config.baseline.task}</p>
          </div>
        </section>
        <div className="section-label">
          <label className="field-label" htmlFor="concept-baseline">
            YOUR INITIAL DESIGN
          </label>
        </div>
        <div className="textarea-shell tall">
          <textarea
            id="concept-baseline"
            maxLength={800}
            onChange={(event) => setBaselineAnswer(event.target.value)}
            placeholder="I would add… Requests would flow through… The trade-off is…"
            rows={10}
            value={baselineAnswer}
          />
          <span>{baselineAnswer.length}/800</span>
        </div>
        <div className="privacy-note">
          <Icon name="shield" size={17} />
          <span>Captured before the guided scenario begins.</span>
        </div>
        <Button
          className="sticky-action"
          disabled={baselineAnswer.trim().length < 30}
          onClick={() => moveTo('brief')}
        >
          Submit initial design <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'brief') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('baseline')} step={1} />
        <span className="overline purple">1 · {config.concept.toUpperCase()}</span>
        <div className="flow-title">{config.title}</div>
        <p className="flow-subtitle">{config.scenario}</p>
        <section className="metric-grid">
          {config.metrics.map(([value, label], index) => (
            <div className={index === 2 ? 'danger' : ''} key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </section>
        <section className="task-card">
          <span>
            <Icon name="target" size={19} />
          </span>
          <div>
            <strong>Your goal</strong>
            <p>{config.task}</p>
          </div>
        </section>
        <section className="coach-note">
          <Mascot compact />
          <div>
            <strong>Start with the request path.</strong>
            <p>Commit to your own idea before comparing components.</p>
          </div>
        </section>
        <Button className="sticky-action" onClick={() => moveTo('plan')}>
          Make a plan <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'plan') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('brief')} step={2} />
        <span className="overline purple">2 · PLAN BEFORE CHOICES</span>
        <div className="flow-title">What would you change first?</div>
        <p className="flow-subtitle">
          Describe the component or request-path change you would make. Options stay hidden until
          you commit.
        </p>
        <section className="recall-card">
          <div className="recall-card-top">
            <Icon name="lock" size={17} />
            <span>CHOICES HIDDEN</span>
          </div>
          <label className="field-label" htmlFor="concept-plan">
            YOUR PLAN
          </label>
          <div className="textarea-shell">
            <textarea
              id="concept-plan"
              maxLength={420}
              onChange={(event) => setPlan(event.target.value)}
              placeholder="I would add… Requests would flow through…"
              rows={6}
              value={plan}
            />
            <span>{plan.length}/420</span>
          </div>
          <p>We’ll lock this response before showing the components.</p>
        </section>
        <HintDrawer
          hints={[
            'Name the bottleneck before naming a component.',
            'Trace one request from the client to its final destination.',
          ]}
        />
        <Button
          className="sticky-action"
          disabled={plan.trim().length < 20}
          onClick={() => moveTo('choose')}
        >
          Lock plan & reveal choices <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'choose') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('plan')} step={2} stepLabel="2/6 · CHOOSE" />
        <span className="overline purple">2 · SELECT A COMPONENT</span>
        <div className="flow-title">Which option best matches your goal?</div>
        <p className="flow-subtitle">
          Compare these components with the plan you already committed.
        </p>
        <section className="locked-plan">
          <div>
            <Icon name="check" size={16} />
            <span>YOUR PLAN</span>
          </div>
          <p>{plan}</p>
        </section>
        <div className="component-choices">
          {config.options.map((option) => (
            <button
              aria-pressed={choice === option.id}
              className={`component-choice ${choice === option.id ? 'selected' : ''}`}
              key={option.id}
              onClick={() => setChoice(option.id)}
              type="button"
            >
              <span className="component-icon">
                <Icon name={option.icon} size={24} />
              </span>
              <span className="component-copy">
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </span>
              <span className="radio-mark">{choice === option.id && <span />}</span>
            </button>
          ))}
        </div>
        <Button className="sticky-action" disabled={!choice} onClick={() => moveTo('explain')}>
          Explain my choice <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'explain') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('choose')} step={3} />
        <span className="overline purple">3 · PREDICT THE EFFECT</span>
        <div className="flow-title">Why does this fit the incident?</div>
        <p className="flow-subtitle">
          Connect your component to the goal, specify its freshness or latency effect, and name the
          coordination cost or failure mode.
        </p>
        <section className="selected-chip">
          <span className="component-icon">
            <Icon name={selected?.icon ?? config.icon} />
          </span>
          <div>
            <small>YOU CHOSE</small>
            <strong>{selected?.title}</strong>
          </div>
          <Icon name="check" size={18} />
        </section>
        <label className="field-label" htmlFor="concept-reason">
          YOUR REASONING
        </label>
        <div className="textarea-shell">
          <textarea
            id="concept-reason"
            maxLength={480}
            onChange={(event) => setReason(event.target.value)}
            placeholder="This helps because… Responses may be up to… old… Latency changes by… Coordination is required when…"
            rows={7}
            value={reason}
          />
          <span>{reason.length}/480</span>
        </div>
        <HintDrawer
          hints={[
            'Give a concrete freshness window when data can be stale.',
            'Describe whether request latency rises or falls.',
            'Identify coordination between instances, workers, regions, or data stores.',
          ]}
        />
        <Button
          className="sticky-action"
          disabled={reason.trim().length < 20}
          onClick={() => moveTo('feedback')}
        >
          Inspect the consequence <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'feedback') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('explain')} step={3} stepLabel="3/6 · RESULT" />
        <div className="outcome-heading">
          <div className={`outcome-mark ${isCorrect ? 'success' : ''}`}>
            <Icon name={isCorrect ? 'check' : 'warning'} size={25} />
          </div>
          <div>
            <span className="overline purple">AUTHORED CONSEQUENCE</span>
            <div className="flow-title">
              {isCorrect ? config.likelyEffect : 'The main bottleneck remains.'}
            </div>
          </div>
        </div>
        <section className="outcome-metrics concept-outcome">
          <div>
            <span>LIKELY EFFECT</span>
            <strong>{isCorrect ? config.likelyEffect : 'Partial or indirect relief'}</strong>
          </div>
          <div>
            <span>KEY RISK</span>
            <strong>{isCorrect ? config.primaryRisk : 'Goal not fully met'}</strong>
          </div>
        </section>
        <section className="coach-feedback">
          <Mascot compact />
          <div>
            <span>BYTE’S FEEDBACK</span>
            <p>
              {condition === 'practice-only'
                ? 'Your choice has been recorded. This study path continues without authored feedback.'
                : isCorrect
                  ? config.correctFeedback
                  : config.wrongFeedback}
            </p>
          </div>
        </section>
        {!isCorrect && (
          <section className="answer-reveal">
            <Icon name="target" size={18} />
            <div>
              <span>STRONGER FIT</span>
              <strong>
                {config.options.find((option) => option.id === config.correctChoice)?.title}
              </strong>
            </div>
          </section>
        )}
        <Button className="sticky-action" onClick={() => moveTo('constraint')}>
          Add a failure constraint <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'constraint') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('feedback')} step={4} />
        <span className="overline purple">4 · THE SYSTEM CHANGED</span>
        <div className="flow-title">{config.constraintTitle}</div>
        <p className="flow-subtitle">Your first design needs one more safeguard.</p>
        <section className="constraint-card standalone">
          <div className="constraint-icon">
            <Icon name="warning" size={22} />
          </div>
          <div>
            <span>NEW CONSTRAINT</span>
            <strong>{config.constraintTitle}</strong>
            <p>{config.constraintBody}</p>
          </div>
        </section>
        <section className="coach-note">
          <Mascot compact />
          <div>
            <strong>Keep the useful part.</strong>
            <p>Add the smallest design change that handles this failure safely.</p>
          </div>
        </section>
        <Button className="sticky-action" onClick={() => moveTo('revise')}>
          Revise the design <Icon name="refresh" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'revise') {
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('constraint')} step={5} />
        <span className="overline purple">5 · REVISE YOUR REASONING</span>
        <div className="flow-title">Handle the new failure mode.</div>
        <p className="flow-subtitle">
          {config.revisionPrompt} Quantify a freshness window or latency effect, and identify any
          coordination cost introduced by the revision.
        </p>
        <label className="field-label" htmlFor="concept-revision">
          REVISED DESIGN
        </label>
        <div className="textarea-shell tall">
          <textarea
            id="concept-revision"
            maxLength={700}
            onChange={(event) => setRevision(event.target.value)}
            placeholder={config.revisionPlaceholder}
            rows={9}
            value={revision}
          />
          <span>{revision.length}/700</span>
        </div>
        <HintDrawer
          hints={[
            ...config.hints,
            'Freshness window or latency impact',
            'Coordination cost between components',
          ]}
        />
        <Button
          className="sticky-action"
          disabled={revision.trim().length < 30}
          onClick={() => moveTo('checkpoint')}
        >
          Save revision <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'checkpoint') {
    const allAnswered = config.checkpoint.every((question) => checkpointAnswers[question.id])
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('revise')} step={5} stepLabel="CHECKPOINT" />
        <span className="overline purple">ADAPTIVE CHECKPOINT</span>
        <div className="flow-title">Two quick decisions.</div>
        <p className="flow-subtitle">
          Your answers choose a guided review or a harder open-ended follow-up.
        </p>
        <section className="adaptive-note">
          <Icon name="target" size={19} />
          <div>
            <strong>How routing works</strong>
            <p>
              Two correct answers unlock the stretch question. Otherwise, you’ll reinforce the
              foundation first.
            </p>
          </div>
        </section>
        <div className="checkpoint-list">
          {config.checkpoint.map((question, index) => (
            <fieldset className="checkpoint-card" key={question.id}>
              <legend>
                <span>{index + 1}</span>
                {question.prompt}
              </legend>
              <div>
                {question.options.map((option) => (
                  <button
                    aria-pressed={checkpointAnswers[question.id] === option.id}
                    className={checkpointAnswers[question.id] === option.id ? 'selected' : ''}
                    key={option.id}
                    onClick={() =>
                      setCheckpointAnswers((current) => ({
                        ...current,
                        [question.id]: option.id,
                      }))
                    }
                    type="button"
                  >
                    <span className="radio-mark">
                      {checkpointAnswers[question.id] === option.id && <span />}
                    </span>
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <Button
          className="sticky-action"
          disabled={!allAnswered}
          onClick={() => {
            setAdaptiveLevel(
              checkpointScore === config.checkpoint.length ? 'stretch' : 'foundation',
            )
            moveTo('adaptive')
          }}
        >
          Choose my next challenge <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'adaptive') {
    const isFoundation = adaptiveLevel === 'foundation'
    const foundationCorrect = foundationChoice === config.foundation.correctChoice
    return (
      <main className="screen flow-screen">
        <FlowHeader onBack={() => moveTo('checkpoint')} step={5} stepLabel="ADAPTED" />
        <span className="overline purple">
          {isFoundation ? 'FOUNDATION · GUIDED' : 'STRETCH · OPEN ENDED'}
        </span>
        <div className="flow-title">
          {isFoundation ? 'Reinforce the core pattern.' : config.stretch.title}
        </div>
        <p className="flow-subtitle">
          {isFoundation ? config.foundation.prompt : config.stretch.prompt}
        </p>
        <section className={`route-card ${isFoundation ? 'foundation' : 'stretch'}`}>
          <Icon name={isFoundation ? 'book' : 'spark'} size={21} />
          <div>
            <span>YOUR ADAPTIVE PATH</span>
            <strong>
              {isFoundation ? 'More structure, same concept' : 'Less structure, harder constraint'}
            </strong>
          </div>
        </section>
        {isFoundation ? (
          <>
            <div className="adaptive-options">
              {config.foundation.options.map((option) => (
                <button
                  aria-pressed={foundationChoice === option.id}
                  className={foundationChoice === option.id ? 'selected' : ''}
                  key={option.id}
                  onClick={() => setFoundationChoice(option.id)}
                  type="button"
                >
                  <span className="component-icon">
                    <Icon name={option.icon} size={21} />
                  </span>
                  <strong>{option.title}</strong>
                  <span className="radio-mark">{foundationChoice === option.id && <span />}</span>
                </button>
              ))}
            </div>
            {foundationChoice && (
              <section className={`adaptive-feedback ${foundationCorrect ? 'correct' : ''}`}>
                <Icon name={foundationCorrect ? 'check' : 'warning'} size={18} />
                <p>
                  {foundationCorrect
                    ? config.foundation.feedback
                    : 'That component does not directly solve this request-path problem. Use the feedback and try again.'}
                </p>
              </section>
            )}
          </>
        ) : (
          <>
            <label className="field-label adaptive-label" htmlFor="concept-stretch">
              YOUR STRETCH DESIGN
            </label>
            <div className="textarea-shell tall">
              <textarea
                id="concept-stretch"
                maxLength={700}
                onChange={(event) => setStretchAnswer(event.target.value)}
                placeholder={config.stretch.placeholder}
                rows={9}
                value={stretchAnswer}
              />
              <span>{stretchAnswer.length}/700</span>
            </div>
          </>
        )}
        <Button
          className="sticky-action"
          disabled={isFoundation ? !foundationCorrect : stretchAnswer.trim().length < 30}
          onClick={() => moveTo('independent')}
        >
          Continue to independent challenge <Icon name="arrow" size={18} />
        </Button>
      </main>
    )
  }

  if (stage === 'independent') {
    return (
      <main className="screen flow-screen">
        <FlowHeader step={6} />
        <span className="overline purple">6 · INDEPENDENT CHALLENGE</span>
        <div className="flow-title">{config.transfer.title}</div>
        <p className="flow-subtitle">{config.transfer.scenario}</p>
        <section className="metric-grid">
          {config.transfer.metrics.map(([value, label], index) => (
            <div className={index === 2 ? 'danger' : ''} key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </section>
        <section className="task-card">
          <span>
            <Icon name={config.icon} size={19} />
          </span>
          <div>
            <strong>Unguided transfer task</strong>
            <p>{config.transfer.task} There are no hints or choices.</p>
          </div>
        </section>
        <div className="section-label">
          <label className="field-label" htmlFor="concept-independent">
            YOUR DESIGN
          </label>
        </div>
        <div className="textarea-shell tall">
          <textarea
            id="concept-independent"
            maxLength={900}
            onChange={(event) => setIndependentAnswer(event.target.value)}
            placeholder="A request would first… The component would… The trade-off is…"
            rows={10}
            value={independentAnswer}
          />
          <span>{independentAnswer.length}/900</span>
        </div>
        <div className="privacy-note">
          <Icon name="lock" size={17} />
          <span>Earlier answers are locked during this task.</span>
        </div>
        {saveStatus === 'failed' && (
          <section className="save-error" role="alert">
            <Icon name="warning" size={18} />
            <span>
              Your draft is safe on this device. Check your connection and retry the save.
            </span>
          </section>
        )}
        <Button
          className="sticky-action"
          disabled={independentAnswer.trim().length < 30 || saveStatus === 'saving'}
          onClick={completeIndependent}
        >
          {saveStatus === 'saving'
            ? 'Saving to account…'
            : saveStatus === 'failed'
              ? 'Retry save'
              : 'Complete challenge'}{' '}
          <Icon name={saveStatus === 'failed' ? 'refresh' : 'check'} size={18} />
        </Button>
      </main>
    )
  }

  return (
    <main className="screen completion-screen">
      <div className="completion-mark">
        <Icon name="check" size={30} />
      </div>
      <span className="overline purple centered">SCENARIO COMPLETE</span>
      <div className="flow-title centered">You strengthened the design.</div>
      <p className="flow-subtitle centered">
        You planned independently, adapted to a failure, and transferred the concept to a new
        system.
      </p>
      <section className="summary-card">
        <div className="summary-top">
          <span>{config.concept.toUpperCase()}</span>
          <span>+40 XP</span>
        </div>
        {isRetryAttempt && (
          <div className="retention-badge">
            <Icon name="refresh" size={16} />
            <span>Retention Check Complete</span>
          </div>
        )}
        <div className="saved-badge">
          <Icon name="shield" size={16} />
          <span>{config.isPremium ? 'Completed in Blip Pro' : 'Saved to account'}</span>
        </div>
        <div className="summary-row">
          <span>Adaptive path</span>
          <strong>
            {adaptiveLevel === 'stretch' ? 'Stretch' : 'Foundation'} · {checkpointScore}/
            {config.checkpoint.length}
          </strong>
        </div>
        <details>
          <summary>
            Baseline design <Icon name="chevron" size={17} />
          </summary>
          <p>{baselineAnswer}</p>
        </details>
        <div className="summary-row">
          <span>Component choice</span>
          <strong>{selected?.title}</strong>
        </div>
        <details>
          <summary>
            Plan before choices <Icon name="chevron" size={17} />
          </summary>
          <p>{plan}</p>
        </details>
        <details>
          <summary>
            Initial reasoning <Icon name="chevron" size={17} />
          </summary>
          <p>{reason}</p>
        </details>
        <details>
          <summary>
            Revised design <Icon name="chevron" size={17} />
          </summary>
          <p>{revision}</p>
        </details>
        <details>
          <summary>
            Adaptive response <Icon name="chevron" size={17} />
          </summary>
          <p>{adaptiveLevel === 'foundation' ? config.foundation.feedback : stretchAnswer}</p>
        </details>
        <details>
          <summary>
            Independent challenge <Icon name="chevron" size={17} />
          </summary>
          <p>{independentAnswer}</p>
        </details>
      </section>
      <section className="export-card">
        <div className="export-icon">
          <Icon name="download" />
        </div>
        <div>
          <strong>Export your decision record</strong>
          <p>
            Download an anonymous JSON record of your responses, checkpoint result, and adaptive
            path.
          </p>
        </div>
        <Button onClick={exportRecord} variant="secondary">
          Export JSON <Icon name="download" size={17} />
        </Button>
        <Button onClick={copySummary} variant="secondary">
          <Icon name={copyStatus === 'copied' ? 'check' : 'book'} size={17} />
          {copyStatus === 'copied'
            ? 'Summary copied'
            : copyStatus === 'failed'
              ? 'Copy unavailable'
              : 'Copy text summary'}
        </Button>
      </section>
      {!config.isPremium && onContinueAdvanced && (
        <section className="advanced-next-card">
          <span className="premium-lock pro">PRO</span>
          <div>
            <span>KEEP YOUR MOMENTUM</span>
            <strong>Apply {config.concept.toLowerCase()} under production pressure</strong>
            <p>The matched Blip Pro lab adds operational limits, failure signals, and rollback.</p>
          </div>
          <Button onClick={onContinueAdvanced}>
            Continue to advanced practice <Icon name="arrow" size={17} />
          </Button>
        </section>
      )}
      <Button className="full-button completion-primary" onClick={onExit}>
        Back to practice lab <Icon name="arrow" size={18} />
      </Button>
      <Button className="full-button replay-button" onClick={replay} variant="ghost">
        <Icon name="refresh" size={17} />
        Replay scenario
      </Button>
    </main>
  )
}

function PracticeScene({
  completedScenarios,
  condition,
  currentStreak,
  onBaselineExit,
  onBeginFromPracticeHome,
  onComplete,
  onContinueAdvanced,
  onExitScenario,
  onSelectScenario,
  restoreDraft,
  scenarioId,
  sessionMode,
  stage,
  setStage,
  userId,
}: {
  completedScenarios: ScenarioId[]
  condition: 'guided-feedback' | 'practice-only'
  currentStreak: number
  onBaselineExit: () => void
  onBeginFromPracticeHome: () => void
  onComplete: (scenarioId: ScenarioId, attempt: AttemptData) => Promise<SaveResult>
  onContinueAdvanced: (scenarioId: FreeScenarioId) => void
  onExitScenario: () => void
  onSelectScenario: (scenarioId: ScenarioId) => void
  restoreDraft: boolean
  scenarioId: ScenarioId
  sessionMode: 'immediate' | 'delayed'
  stage: Stage
  setStage: (stage: Stage) => void
  userId: string
}) {
  const [studyOrder, setStudyOrder] = useState<StudyOrder>('X-G-Y')
  const [baselineAnswer, setBaselineAnswer] = useState('')
  const [preChoicePlan, setPreChoicePlan] = useState('')
  const [choicesRevealed, setChoicesRevealed] = useState(false)
  const [choice, setChoice] = useState('')
  const [prediction, setPrediction] = useState('')
  const [revision, setRevision] = useState('')
  const [checkpointAnswers, setCheckpointAnswers] = useState<CheckpointAnswers>({
    browsing: '',
    checkout: '',
  })
  const [adaptiveLevel, setAdaptiveLevel] = useState<AdaptiveLevel>('foundation')
  const [foundationChoice, setFoundationChoice] = useState('')
  const [foundationFirstChoice, setFoundationFirstChoice] = useState('')
  const [stretchAnswer, setStretchAnswer] = useState('')
  const [independentAnswer, setIndependentAnswer] = useState('')
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [completedAt, setCompletedAt] = useState('')
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID())
  const [draftReady, setDraftReady] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'failed'>('idle')
  const interactionEvents = useRef<AttemptData['interactionEvents']>([])
  const previousStage = useRef<Stage>(stage)
  const stepStartedAt = useRef(Date.now())
  const finalEventRecorded = useRef(false)
  const baselineForm = studyOrder === 'X-G-Y' ? 'X' : 'Y'
  const transferForm = studyOrder === 'X-G-Y' ? 'Y' : 'X'
  const checkpointScore =
    Number(checkpointAnswers.browsing === 'browse-cache') +
    Number(checkpointAnswers.checkout === 'source-of-truth')
  const [isRetryAttempt] = useState(() => completedScenarios.includes(scenarioId))

  useEffect(() => {
    if (scenarioId !== 'cache') {
      setDraftReady(true)
      return
    }
    if (!restoreDraft) {
      setDraftReady(true)
      return
    }
    try {
      const saved = window.localStorage.getItem(draftKey(userId, 'cache'))
      if (saved) {
        const draft = JSON.parse(saved) as StoredLessonDraft
        if (draft.scenarioId === 'cache' && draft.stage !== 'complete' && draft.stage !== 'home') {
          setAttemptId(draft.attemptId)
          setBaselineAnswer(draft.baselineAnswer)
          setPreChoicePlan(draft.plan)
          setChoice(draft.choice)
          setPrediction(draft.reason)
          setRevision(draft.revision)
          setIndependentAnswer(draft.independentAnswer)
          setStartedAt(draft.startedAt)
          setStudyOrder(draft.studyOrder ?? 'X-G-Y')
          setChoicesRevealed(draft.choicesRevealed ?? false)
          setCheckpointAnswers(
            (draft.checkpointAnswers as CheckpointAnswers | undefined) ?? {
              browsing: '',
              checkout: '',
            },
          )
          setAdaptiveLevel(draft.adaptiveLevel ?? 'foundation')
          setFoundationChoice(draft.foundationChoice ?? '')
          setStretchAnswer(draft.stretchAnswer ?? '')
          interactionEvents.current = draft.interactionEvents ?? []
          finalEventRecorded.current = interactionEvents.current.some(
            (event) => event.type === 'step_exited' && event.step === 'independent',
          )
          previousStage.current = draft.stage as Stage
          stepStartedAt.current = Date.now()
          setStage(draft.stage as Stage)
        }
      }
    } catch {
      window.localStorage.removeItem(draftKey(userId, 'cache'))
    } finally {
      setDraftReady(true)
    }
  }, [restoreDraft, scenarioId, setStage, userId])

  useEffect(() => {
    if (!draftReady || scenarioId !== 'cache' || stage === 'home') return
    if (stage === 'complete') {
      window.localStorage.removeItem(draftKey(userId, 'cache'))
      return
    }
    const draft: StoredLessonDraft = {
      adaptiveLevel,
      attemptId,
      baselineAnswer,
      checkpointAnswers,
      choice,
      choicesRevealed,
      foundationChoice,
      independentAnswer,
      interactionEvents: interactionEvents.current,
      plan: preChoicePlan,
      reason: prediction,
      revision,
      savedAt: new Date().toISOString(),
      scenarioId: 'cache',
      stage,
      startedAt,
      stretchAnswer,
      studyOrder,
    }
    window.localStorage.setItem(draftKey(userId, 'cache'), JSON.stringify(draft))
  }, [
    adaptiveLevel,
    attemptId,
    baselineAnswer,
    checkpointAnswers,
    choice,
    choicesRevealed,
    draftReady,
    foundationChoice,
    independentAnswer,
    preChoicePlan,
    prediction,
    revision,
    saveStatus,
    scenarioId,
    stage,
    startedAt,
    stretchAnswer,
    studyOrder,
    userId,
  ])

  useEffect(() => {
    if (previousStage.current === stage) return
    const now = Date.now()
    interactionEvents.current.push(
      {
        type: 'step_exited',
        step: previousStage.current,
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      },
      { type: 'step_entered', step: stage, at: new Date(now).toISOString() },
    )
    previousStage.current = stage
    stepStartedAt.current = now
  }, [stage])

  const reset = () => {
    setStudyOrder(crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0 ? 'X-G-Y' : 'Y-G-X')
    setBaselineAnswer('')
    setPreChoicePlan('')
    setChoicesRevealed(false)
    setChoice('')
    setPrediction('')
    setRevision('')
    setCheckpointAnswers({ browsing: '', checkout: '' })
    setAdaptiveLevel('foundation')
    setFoundationChoice('')
    setFoundationFirstChoice('')
    setStretchAnswer('')
    setIndependentAnswer('')
    setStartedAt(new Date().toISOString())
    setCompletedAt('')
    setAttemptId(crypto.randomUUID())
    setSaveStatus('idle')
    interactionEvents.current = []
    finalEventRecorded.current = false
    previousStage.current = 'baseline'
    stepStartedAt.current = Date.now()
    setStage('baseline')
  }

  const exitBaseline = () => {
    if (!baselineAnswer.trim()) {
      window.localStorage.removeItem(draftKey(userId, 'cache'))
    }
    onBaselineExit()
  }

  const exportRecord = () => {
    const data = {
      schemaVersion: 3,
      attemptId,
      buildVersion: 'sprint-3-adaptive-v1',
      contentVersion: 'cache-freshness-adaptive-v1',
      studyOrder,
      baselineTaskId: matchedTasks[baselineForm].id,
      guidedTaskId: 'novacart-sale-catalog',
      transferTaskId: matchedTasks[transferForm].id,
      startedAt,
      completedAt,
      elapsedMs: startedAt && completedAt ? Date.parse(completedAt) - Date.parse(startedAt) : null,
      baselineAnswer,
      preChoicePlan,
      choicesRevealedAfterPlan: true,
      initialChoice: choice,
      initialReason: prediction,
      changedConstraint:
        'Product pages may show a briefly stale price; checkout must read the current database price before charging',
      revisedReasoning: revision,
      adaptation: {
        checkpointAnswers,
        checkpointScore,
        routeRule: '2 correct = stretch; 0–1 correct = foundation',
        assignedLevel: adaptiveLevel,
        foundationFirstChoice: adaptiveLevel === 'foundation' ? foundationFirstChoice : null,
        foundationChoice: adaptiveLevel === 'foundation' ? foundationChoice : null,
        stretchAnswer: adaptiveLevel === 'stretch' ? stretchAnswer : null,
      },
      independentAnswer,
      responseMetrics: {
        baselineCharacters: baselineAnswer.trim().length,
        preChoicePlanCharacters: preChoicePlan.trim().length,
        predictionCharacters: prediction.trim().length,
        revisionCharacters: revision.trim().length,
        adaptiveResponseCharacters:
          adaptiveLevel === 'stretch' ? stretchAnswer.trim().length : foundationChoice.length,
        independentCharacters: independentAnswer.trim().length,
      },
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'catalog-scenario-reasoning.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const completeTransfer = async () => {
    if (saveStatus === 'saving') return
    setSaveStatus('saving')
    const now = Date.now()
    if (!finalEventRecorded.current) {
      interactionEvents.current.push({
        type: 'step_exited',
        step: 'independent',
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      })
      finalEventRecorded.current = true
    }
    setCompletedAt(new Date(now).toISOString())
    const result = await onComplete('cache', {
      attemptId,
      contentVersion: 'cache-freshness-adaptive-v1',
      startedAt,
      studyOrder,
      responses: {
        adaptiveAnswer: adaptiveLevel === 'foundation' ? foundationChoice : stretchAnswer,
        adaptiveLevel,
        baselineAnswer,
        checkpointScore,
        independentAnswer,
        initialChoice: choice,
        initialReason: prediction,
        planBeforeChoices: preChoicePlan,
        revisedReasoning: revision,
      },
      interactionEvents: interactionEvents.current,
    })
    if (!result.success) {
      setSaveStatus('failed')
      return
    }
    window.localStorage.removeItem(draftKey(userId, 'cache'))
    setSaveStatus('idle')
    previousStage.current = 'complete'
    setStage('complete')
  }

  const routeAdaptiveQuestion = () => {
    setAdaptiveLevel(checkpointScore === 2 ? 'stretch' : 'foundation')
    setStage('adaptive')
  }

  if (scenarioId !== 'cache') {
    return (
      <ConceptScenarioFlow
        config={scenarioConfigs[scenarioId]}
        condition={condition}
        isRetryAttempt={isRetryAttempt}
        onBaselineExit={onBaselineExit}
        onContinueAdvanced={
          isPremiumScenarioId(scenarioId)
            ? undefined
            : () => onContinueAdvanced(scenarioId as FreeScenarioId)
        }
        sessionMode={sessionMode}
        onComplete={onComplete}
        onExit={onExitScenario}
        restoreDraft={restoreDraft}
        userId={userId}
      />
    )
  }

  if (stage === 'baseline')
    return (
      <BaselineScreen
        answer={baselineAnswer}
        form={baselineForm}
        isDelayed={sessionMode === 'delayed'}
        onBack={exitBaseline}
        onChange={setBaselineAnswer}
        onSubmit={() => setStage('brief')}
      />
    )
  if (stage === 'brief')
    return <BriefScreen onBack={() => setStage('baseline')} onNext={() => setStage('choose')} />
  if (stage === 'choose')
    return (
      <ChoiceScreen
        choice={choice}
        choicesRevealed={choicesRevealed}
        onBack={() => setStage('brief')}
        onChoose={setChoice}
        onNext={() => setStage('predict')}
        onPlanChange={setPreChoicePlan}
        onReveal={() => setChoicesRevealed(true)}
        plan={preChoicePlan}
      />
    )
  if (stage === 'predict')
    return (
      <PredictionScreen
        choice={choice}
        onBack={() => setStage('choose')}
        onChange={setPrediction}
        onNext={() => setStage('outcome')}
        prediction={prediction}
      />
    )
  if (stage === 'outcome')
    return (
      <OutcomeScreen
        choice={choice}
        condition={condition}
        onBack={() => setStage('predict')}
        onNext={() => setStage('constraint')}
      />
    )
  if (stage === 'constraint')
    return <ConstraintScreen onBack={() => setStage('outcome')} onNext={() => setStage('revise')} />
  if (stage === 'revise')
    return (
      <RevisionScreen
        choice={choice}
        onBack={() => setStage('constraint')}
        onChange={setRevision}
        onSubmit={() => setStage('checkpoint')}
        revision={revision}
      />
    )
  if (stage === 'checkpoint')
    return (
      <CheckpointScreen
        answers={checkpointAnswers}
        onAnswer={(question, answer) =>
          setCheckpointAnswers((current) => ({
            ...current,
            [question]: answer,
          }))
        }
        onBack={() => setStage('revise')}
        onSubmit={routeAdaptiveQuestion}
      />
    )
  if (stage === 'adaptive')
    return (
      <AdaptiveScreen
        foundationChoice={foundationChoice}
        level={adaptiveLevel}
        onBack={() => setStage('checkpoint')}
        onFoundationChoice={(value) => {
          setFoundationFirstChoice((current) => current || value)
          setFoundationChoice(value)
        }}
        onStretchChange={setStretchAnswer}
        onSubmit={() => setStage('independent')}
        stretchAnswer={stretchAnswer}
      />
    )
  if (stage === 'independent')
    return (
      <IndependentScreen
        answer={independentAnswer}
        form={transferForm}
        onChange={setIndependentAnswer}
        onSubmit={completeTransfer}
        saveStatus={saveStatus}
      />
    )
  if (stage === 'complete')
    return (
      <CompletionScreen
        adaptiveLevel={adaptiveLevel}
        baselineAnswer={baselineAnswer}
        checkpointScore={checkpointScore}
        choice={choice}
        independentAnswer={independentAnswer}
        isRetryAttempt={isRetryAttempt}
        onContinueAdvanced={() => onContinueAdvanced('cache')}
        onDone={() => setStage('home')}
        onExport={exportRecord}
        onReplay={reset}
        preChoicePlan={preChoicePlan}
        prediction={prediction}
        revision={revision}
      />
    )
  return (
    <PracticeHome
      completedScenarios={completedScenarios}
      onOpenScenario={onSelectScenario}
      onStart={() => {
        onBeginFromPracticeHome()
        reset()
      }}
      streak={currentStreak}
    />
  )
}

function LearnScene({
  completedScenarios,
  isUpgrading,
  onUpgrade,
  onPractice,
  streak,
  user,
}: {
  completedScenarios: ScenarioId[]
  isUpgrading: boolean
  onUpgrade: () => Promise<boolean>
  onPractice: (scenarioId: ScenarioId) => void
  streak: number
  user: AppUser
}) {
  const [premiumPreview, setPremiumPreview] = useState<{
    id: PremiumScenarioId
    title: string
    description: string
    cases: string[]
  } | null>(null)
  const [upgradeError, setUpgradeError] = useState('')
  const concepts = scenarioLibrary.map((scenario) => ({
    ...scenario,
    text: conceptSummaries[scenario.id],
    status: scenario.id === 'cache' ? 'PRACTICE' : 'PLAY',
  }))
  const nextConcept =
    concepts.find((concept) => !completedScenarios.includes(concept.id)) ?? concepts[0]
  const completedCoreCount = concepts.filter((concept) =>
    completedScenarios.includes(concept.id),
  ).length
  const premiumModules = [
    ...concepts.map((concept) => {
      const id = pairedPremiumScenarioIds[concept.id]
      const config = scenarioConfigs[id]
      return {
        id,
        title: config.title,
        description: `Advanced ${concept.concept.toLowerCase()} practice with production constraints, operational signals, and recovery trade-offs.`,
        cases: [config.constraintTitle, config.stretch.title, config.transfer.title],
      }
    }),
  ]
  const premiumModuleById = new Map(premiumModules.map((module) => [module.id, module] as const))
  const categories = categoryLearningOrder
  return (
    <main className="screen">
      <PageHeading eyebrow="BUILDING BLOCKS" streak={streak} title="Learn" />
      <section className="learning-hero">
        <div>
          <span className="overline purple">FOCUS FOR TODAY</span>
          <div className="card-title">{nextConcept.title}</div>
          <p>{nextConcept.text}</p>
          <Button onClick={() => onPractice(nextConcept.id)}>
            {completedCoreCount === scenarioLibrary.length
              ? 'Replay the concept'
              : 'Continue learning'}{' '}
            <Icon name="arrow" size={18} />
          </Button>
        </div>
        <Mascot />
      </section>
      <div className="section-label">
        <span>SYSTEM DESIGN PATH</span>
        <span>{scenarioLibrary.length} CONCEPTS</span>
      </div>
      <p className="advanced-path-intro">
        Open a category to see every standard lesson and its matching Blip Pro production lab.
      </p>
      <div className="learn-category-list">
        {categories.map((category) => {
          const categoryConcepts = concepts.filter((concept) => concept.category === category)
          const completedInCategory = categoryConcepts.filter((concept) =>
            completedScenarios.includes(concept.id),
          ).length
          return (
            <details className="learn-category" key={category}>
              <summary>
                <span className="category-summary-icon">
                  <Icon name={categoryConcepts[0]?.icon ?? 'book'} size={19} />
                </span>
                <span>
                  <strong>{category}</strong>
                  <small>
                    {categoryConcepts.length} standard · {categoryConcepts.length} Pro
                  </small>
                </span>
                <span className="category-progress">
                  {completedInCategory}/{categoryConcepts.length}
                </span>
                <Icon name="chevron" size={18} />
              </summary>
              <div className="category-lessons">
                {categoryConcepts.map((concept) => {
                  const module = premiumModuleById.get(pairedPremiumScenarioIds[concept.id])
                  if (!module) return null
                  return (
                    <div className="lesson-pair" key={concept.id}>
                      <button
                        className={`concept-row ${
                          completedScenarios.includes(concept.id) ? 'completed' : ''
                        }`}
                        onClick={() => onPractice(concept.id)}
                        type="button"
                      >
                        <span className="concept-icon">
                          <Icon name={concept.icon} />
                        </span>
                        <span>
                          <small>STANDARD LESSON</small>
                          <strong>{concept.title}</strong>
                          <i>{concept.text}</i>
                        </span>
                        <span className="recommended">
                          {completedScenarios.includes(concept.id) ? 'RETRY' : concept.status}
                        </span>
                      </button>
                      <button
                        className="premium-module paired"
                        onClick={() => {
                          setUpgradeError('')
                          if (user.isPremium) onPractice(module.id)
                          else setPremiumPreview(module)
                        }}
                        type="button"
                      >
                        <span className={`premium-lock ${user.isPremium ? 'pro' : ''}`}>
                          {user.isPremium ? 'PRO' : <Icon name="lock" size={18} />}
                        </span>
                        <span>
                          <small>
                            {user.isPremium ? 'BLIP PRO · READY' : 'BLIP PRO · PREVIEW'}
                          </small>
                          <strong>{module.title}</strong>
                          <i>{module.description}</i>
                        </span>
                        <Icon name="chevron" size={18} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </details>
          )
        })}
      </div>
      <section className="coach-note">
        <Mascot compact />
        <div>
          <strong>Learning sticks through decisions.</strong>
          <p>Each concept connects directly to a simulator scenario.</p>
        </div>
      </section>
      {premiumPreview && (
        <ViewportPortal>
          <div
            className="modal-backdrop"
            onClick={() => setPremiumPreview(null)}
            role="presentation"
          >
            <section
              aria-labelledby="premium-preview-title"
              aria-modal="true"
              className="preview-modal"
              onClick={(event) => event.stopPropagation()}
              role="dialog"
            >
              <span className="premium-lock large">
                <Icon name="lock" size={22} />
              </span>
              <span className="overline purple">PREMIUM PREVIEW</span>
              <div className="flow-title" id="premium-preview-title">
                {premiumPreview.title}
              </div>
              <p>{premiumPreview.description}</p>
              <strong>Extra practice cases</strong>
              <ul>
                {premiumPreview.cases.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <section className="preview-note">
                <Icon name="spark" size={18} />
                <span>
                  Premium modules add longer incidents, more constraint changes, and deeper decision
                  records. Core lessons remain fully playable.
                </span>
              </section>
              {upgradeError && <p className="participant-message">{upgradeError}</p>}
              <Button
                className="full-button"
                disabled={isUpgrading}
                onClick={async () => {
                  setUpgradeError('')
                  if (await onUpgrade()) setPremiumPreview(null)
                  else setUpgradeError('The upgrade could not be completed. Please try again.')
                }}
              >
                {isUpgrading ? 'Unlocking Blip Pro…' : 'Upgrade to Blip Pro (Demo)'}
                <Icon name="arrow" size={18} />
              </Button>
              <Button
                className="full-button replay-button"
                onClick={() => setPremiumPreview(null)}
                variant="secondary"
              >
                Not now
              </Button>
            </section>
          </div>
        </ViewportPortal>
      )}
    </main>
  )
}

function ExploreScene({
  completedScenarios,
  onOpen,
  streak,
}: {
  completedScenarios: ScenarioId[]
  onOpen: (scenarioId: ScenarioId) => void
  streak: number
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [suggestionCategory, setSuggestionCategory] = useState('Performance')
  const [suggestionTopic, setSuggestionTopic] = useState('')
  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>([])
  const [suggestionsReady, setSuggestionsReady] = useState(false)
  const categories = [
    'All',
    'Performance',
    'Scalability',
    'Resilience',
    'Security',
    'Data & Storage',
  ]
  const suggestionCategories = categories.slice(1)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('blip-topic-suggestions')
      if (saved) setSuggestions(JSON.parse(saved) as TopicSuggestion[])
    } catch {
      window.localStorage.removeItem('blip-topic-suggestions')
    } finally {
      setSuggestionsReady(true)
    }
  }, [])

  useEffect(() => {
    if (!suggestionsReady) return
    window.localStorage.setItem('blip-topic-suggestions', JSON.stringify(suggestions))
  }, [suggestions, suggestionsReady])

  const submitSuggestion = () => {
    const topic = suggestionTopic.trim()
    if (topic.length < 3) return
    setSuggestions((current) => [
      {
        id: crypto.randomUUID(),
        category: suggestionCategory,
        topic: topic.slice(0, 80),
        upvotes: 1,
      },
      ...current,
    ])
    setSuggestionTopic('')
  }

  const suggestionCard = (
    <section className="suggestion-card">
      <div className="suggestion-heading">
        <span className="suggestion-icon">
          <Icon name="spark" size={19} />
        </span>
        <div>
          <span>COMMUNITY INPUT</span>
          <strong>Suggest a new topic</strong>
          <p>What system design concept should Blip cover next?</p>
        </div>
      </div>
      <div className="suggestion-categories" aria-label="Suggestion category">
        {suggestionCategories.map((item) => (
          <button
            aria-pressed={suggestionCategory === item}
            className={suggestionCategory === item ? 'active' : ''}
            key={item}
            onClick={() => setSuggestionCategory(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>
      <label className="suggestion-input">
        <span>PROPOSED TOPIC</span>
        <input
          maxLength={80}
          onChange={(event) => setSuggestionTopic(event.target.value)}
          placeholder="Consistent Hashing"
          value={suggestionTopic}
        />
      </label>
      <Button
        className="full-button"
        disabled={suggestionTopic.trim().length < 3}
        onClick={submitSuggestion}
      >
        Submit suggestion <Icon name="arrow" size={17} />
      </Button>
    </section>
  )
  const filtered = scenarioLibrary.filter((scenario) => {
    const matchesQuery = `${scenario.title} ${scenario.category} ${scenario.concept}`
      .toLowerCase()
      .includes(query.toLowerCase())
    const matchesCategory = category === 'All' || scenario.category === category
    return matchesQuery && matchesCategory
  })
  return (
    <main className="screen">
      <PageHeading eyebrow="SCENARIO LIBRARY" streak={streak} title="Explore" />
      <label className="search-box">
        <Icon name="search" />
        <input
          aria-label="Search scenarios"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search systems or skills"
          value={query}
        />
      </label>
      <div aria-label="Filter scenarios by category" className="filter-pills">
        {categories.map((item) => (
          <button
            aria-pressed={category === item}
            className={category === item ? 'active' : ''}
            key={item}
            onClick={() => setCategory(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>
      <div className="section-label">
        <span>GUIDED SCENARIOS</span>
        <span>{filtered.length} RESULTS</span>
      </div>
      <section className="scenario-list">
        {filtered.map((scenario) => (
          <button
            className={`library-card ${completedScenarios.includes(scenario.id) ? 'completed' : ''}`}
            key={scenario.title}
            onClick={() => onOpen(scenario.id)}
          >
            <span className="library-icon">
              <Icon name={scenario.icon} />
            </span>
            <span>
              <small>{scenario.category.toUpperCase()}</small>
              <strong>{scenario.title}</strong>
              <i>
                {scenario.concept} · {scenario.time}
              </i>
            </span>
            <Icon name={completedScenarios.includes(scenario.id) ? 'check' : 'chevron'} size={19} />
          </button>
        ))}
      </section>
      {filtered.length === 0 ? (
        <div className="empty-state">
          <Icon name="search" size={28} />
          <strong>No scenarios found</strong>
          <span>Try a broader system design term.</span>
          {suggestionCard}
        </div>
      ) : (
        suggestionCard
      )}
      {suggestions.length > 0 && (
        <section className="community-topics">
          <div className="section-label">
            <span>COMMUNITY REQUESTED TOPICS</span>
            <span>{suggestions.length} REQUESTED</span>
          </div>
          <div>
            {suggestions.map((suggestion) => (
              <article className="community-topic" key={suggestion.id}>
                <span>
                  <small>{suggestion.category.toUpperCase()}</small>
                  <strong>{suggestion.topic}</strong>
                  <i>UNDER REVIEW</i>
                </span>
                <button
                  aria-label={`Upvote ${suggestion.topic}`}
                  onClick={() =>
                    setSuggestions((current) =>
                      current.map((item) =>
                        item.id === suggestion.id ? { ...item, upvotes: item.upvotes + 1 } : item,
                      ),
                    )
                  }
                  type="button"
                >
                  <Icon name="arrow" size={14} />
                  {suggestion.upvotes}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

function ProfileScene({
  completedScenarios,
  currentStreak,
  followUpRetryCount,
  isUpgrading,
  onLogout,
  onOpen,
  onStartDelayed,
  onUnsubscribe,
  onUpgrade,
  syncMessage,
  totalAttemptCount,
  user,
}: {
  completedScenarios: ScenarioId[]
  currentStreak: number
  followUpRetryCount: number
  isUpgrading: boolean
  onLogout: () => void
  onOpen: (scenarioId: ScenarioId) => void
  onStartDelayed: (scenarioId: ScenarioId) => void
  onUnsubscribe: () => Promise<boolean>
  onUpgrade: () => Promise<boolean>
  syncMessage: string
  totalAttemptCount: number
  user: AppUser
}) {
  const [showSubscription, setShowSubscription] = useState(false)
  const [subscriptionError, setSubscriptionError] = useState('')
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)
  const completed = completedScenarios.flatMap((scenarioId) => {
    const scenario = scenarioLibrary.find((item) => item.id === scenarioId)
    return scenario ? [scenario] : []
  })
  const progressPercent = Math.round((completed.length / scenarioLibrary.length) * 100)
  return (
    <main className="screen">
      <PageHeading eyebrow="YOUR ACTIVITY" streak={currentStreak} title="Progress" />
      <section className="profile-card">
        <div className="avatar">
          <Mascot compact />
        </div>
        <div>
          <span>
            LEARNER PROFILE {user.isPremium && <b className="profile-pro-badge">BLIP PRO</b>}
          </span>
          <strong>@{user.username}</strong>
          <p>{user.email}</p>
        </div>
      </section>
      {!user.isPremium ? (
        <section className="profile-upgrade-card">
          <span className="premium-lock">
            <Icon name="lock" size={18} />
          </span>
          <div>
            <span>BLIP PRO</span>
            <strong>Unlock advanced architecture labs</strong>
            <p>Continue every core concept with its matched production lab.</p>
          </div>
          <Button disabled={isUpgrading} onClick={() => void onUpgrade()}>
            {isUpgrading ? 'Upgrading…' : 'Upgrade to Blip Pro'}
          </Button>
        </section>
      ) : (
        <section className="profile-upgrade-card active-subscription">
          <span className="premium-lock pro">PRO</span>
          <div>
            <span>ACTIVE SUBSCRIPTION</span>
            <strong>All 14 advanced labs are unlocked</strong>
            <p>You can keep access or manage your demo subscription at any time.</p>
          </div>
          <Button onClick={() => setShowSubscription(true)} variant="secondary">
            Manage Blip Pro
          </Button>
        </section>
      )}
      <Button className="full-button profile-logout" onClick={onLogout} variant="secondary">
        Log out
      </Button>
      <section className="stats-grid">
        <div>
          <Icon name="flame" />
          <strong>{completed.length}</strong>
          <span>initial lessons</span>
        </div>
        <div>
          <Icon name="refresh" />
          <strong>{followUpRetryCount}</strong>
          <span>follow-up retries</span>
        </div>
        <div>
          <Icon name="check" />
          <strong>{totalAttemptCount}</strong>
          <span>total attempts</span>
        </div>
      </section>
      {completed.length > 0 && (
        <section className="follow-up-card">
          <div className="follow-up-icon">
            <Icon name="clock" size={21} />
          </div>
          <div>
            <span>DELAYED FOLLOW-UP</span>
            <strong>Check what you retained</strong>
            <p>
              Return to a completed lesson without seeing your previous answers. This attempt is
              recorded as follow-up practice.
            </p>
          </div>
          <Button onClick={() => onStartDelayed(completed[completed.length - 1].id)}>
            Start retention check <Icon name="arrow" size={17} />
          </Button>
        </section>
      )}
      <section className="weekly-card">
        <div className="section-label">
          <span>LEARNING PATH</span>
          <span>
            {completed.length} / {scenarioLibrary.length} LESSONS
          </span>
        </div>
        <div className="category-learning-path">
          {categoryLearningOrder.map((category, index) => {
            const categoryLessons = scenarioLibrary.filter(
              (scenario) => scenario.category === category,
            )
            const completedLessons = categoryLessons.filter((scenario) =>
              completedScenarios.includes(scenario.id),
            )
            const remainingLessons = categoryLessons.filter(
              (scenario) => !completedScenarios.includes(scenario.id),
            )
            const isComplete =
              categoryLessons.length > 0 && completedLessons.length === categoryLessons.length
            const hasProgress = completedLessons.length > 0
            const isExpanded = expandedCategory === category
            const categoryProgress =
              categoryLessons.length > 0
                ? Math.round((completedLessons.length / categoryLessons.length) * 100)
                : 0
            return (
              <div className="category-path-item" key={category}>
                <span
                  className={`category-path-node ${
                    isComplete ? 'complete' : hasProgress ? 'started' : ''
                  }`}
                >
                  {isComplete ? <Icon name="check" size={15} /> : index + 1}
                </span>
                <article className={`category-path-card ${isExpanded ? 'expanded' : ''}`}>
                  <div className="category-card-progress" aria-hidden="true">
                    <span style={{ width: `${categoryProgress}%` }} />
                  </div>
                  <button
                    aria-expanded={isExpanded}
                    className="category-card-toggle"
                    onClick={() =>
                      setExpandedCategory((current) => (current === category ? null : category))
                    }
                    type="button"
                  >
                    <span>
                      <strong>{category}</strong>
                      <small>
                        {completedLessons.length} / {categoryLessons.length} lessons complete
                      </small>
                    </span>
                    <Icon name="chevron" size={18} />
                  </button>
                  {isExpanded && (
                    <div className="category-lesson-drawer">
                      {completedLessons.length === 0 && (
                        <p>Complete a lesson in this category to start this stage.</p>
                      )}
                      {[...completedLessons, ...remainingLessons].map((scenario) => {
                        const lessonComplete = completedScenarios.includes(scenario.id)
                        return (
                          <button
                            className={lessonComplete ? 'completed' : ''}
                            key={scenario.id}
                            onClick={() => onOpen(scenario.id)}
                            type="button"
                          >
                            <span className="category-lesson-status">
                              {lessonComplete ? (
                                <Icon name="check" size={13} />
                              ) : (
                                <Icon name={scenario.icon} size={13} />
                              )}
                            </span>
                            <span>
                              <strong>{scenario.concept}</strong>
                              <small>
                                {lessonComplete ? 'Completed · Tap to replay' : 'Not completed yet'}
                              </small>
                            </span>
                            <Icon name="chevron" size={16} />
                          </button>
                        )
                      })}
                    </div>
                  )}
                </article>
              </div>
            )
          })}
        </div>
      </section>
      <section className="skill-card">
        <div className="skill-top">
          <div>
            <span>STRONGEST SKILL</span>
            <strong>
              {completed.length ? 'Explain system trade-offs' : 'Start your first scenario'}
            </strong>
          </div>
          <b>{progressPercent}%</b>
        </div>
        <div className="skill-bar">
          <span style={{ width: `${progressPercent}%` }} />
        </div>
        <p>
          {syncMessage ||
            (completed.length === scenarioLibrary.length
              ? 'Full learning path complete.'
              : 'Complete scenarios to build your decision record.')}
        </p>
      </section>
      <section className="history">
        <div className="section-label">
          <span>COMPLETED LESSONS</span>
          <span>TAP TO REPLAY</span>
        </div>
        {completed.length ? (
          completed
            .slice()
            .reverse()
            .map((scenario) => (
              <button
                className="history-row"
                key={scenario.id}
                onClick={() => onOpen(scenario.id)}
                type="button"
              >
                <span className="concept-icon">
                  <Icon name={scenario.icon} />
                </span>
                <div>
                  <strong>{scenario.title}</strong>
                  <small>{scenario.concept} · Completed · Replay available</small>
                </div>
                <Icon name="chevron" size={18} />
              </button>
            ))
        ) : (
          <div className="empty-progress">
            <Icon name="target" size={22} />
            <strong>No completed lessons yet</strong>
            <span>Your first finished scenario will appear here.</span>
          </div>
        )}
      </section>
      {showSubscription && (
        <ViewportPortal>
          <div
            className="modal-backdrop"
            onClick={() => setShowSubscription(false)}
            role="presentation"
          >
            <section
              aria-labelledby="subscription-title"
              aria-modal="true"
              className="preview-modal"
              onClick={(event) => event.stopPropagation()}
              role="dialog"
            >
              <span className="premium-lock pro large">PRO</span>
              <span className="overline purple">MANAGE SUBSCRIPTION</span>
              <div className="flow-title" id="subscription-title">
                Leave Blip Pro?
              </div>
              <p>
                Your standard lessons and saved progress stay available. The matched advanced labs
                will lock when you unsubscribe.
              </p>
              {subscriptionError && <p className="participant-message">{subscriptionError}</p>}
              <Button
                className="full-button"
                disabled={isUpgrading}
                onClick={async () => {
                  setSubscriptionError('')
                  if (await onUnsubscribe()) setShowSubscription(false)
                  else
                    setSubscriptionError('The subscription could not be updated. Please try again.')
                }}
                variant="secondary"
              >
                {isUpgrading ? 'Updating…' : 'Unsubscribe from Blip Pro'}
              </Button>
              <Button
                className="full-button replay-button"
                onClick={() => setShowSubscription(false)}
                variant="ghost"
              >
                Keep Blip Pro
              </Button>
            </section>
          </div>
        </ViewportPortal>
      )}
    </main>
  )
}

function BottomNav({ active, onChange }: { active: Tab; onChange: (tab: Tab) => void }) {
  const tabs: {
    name: Tab
    icon: IconName
  }[] = [
    { name: 'Practice', icon: 'target' },
    { name: 'Learn', icon: 'book' },
    { name: 'Explore', icon: 'compass' },
    { name: 'Profile', icon: 'profile' },
  ]
  return (
    <nav aria-label="Main navigation" className="bottom-nav">
      {tabs.map((tab) => (
        <button
          className={active === tab.name ? 'active' : ''}
          key={tab.name}
          onClick={() => onChange(tab.name)}
        >
          <Icon name={tab.icon} size={21} />
          <span>{tab.name}</span>
        </button>
      ))}
    </nav>
  )
}

export default function App() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('Practice')
  const [returnTab, setReturnTab] = useState<Tab>('Practice')
  const [practiceStage, setPracticeStage] = useState<Stage>('home')
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('cache')
  const [completedScenarios, setCompletedScenarios] = useState<ScenarioId[]>([])
  const [currentStreak, setCurrentStreak] = useState(0)
  const [totalAttemptCount, setTotalAttemptCount] = useState(0)
  const [followUpRetryCount, setFollowUpRetryCount] = useState(0)
  const [sessionMode, setSessionMode] = useState<'immediate' | 'delayed'>('immediate')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  const [user, setUser] = useState<AppUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authUsername, setAuthUsername] = useState('')
  const [studyCondition, setStudyCondition] = useState<'guided-feedback' | 'practice-only'>(
    'guided-feedback',
  )
  const [isSyncing, startSync] = useTransition()
  const [attemptKey, setAttemptKey] = useState(0)
  const [restoreDraft, setRestoreDraft] = useState(false)

  useEffect(() => {
    startSync(async () => {
      const session = await getAppSession()
      setUser(session)
      if (session) {
        setShowOnboarding(window.localStorage.getItem('blip-onboarding-seen') !== 'true')
        const progress = await loadUserProgress()
        if (progress.success) {
          setCompletedScenarios(progress.completedScenarios)
          setStudyCondition(progress.condition)
          setCurrentStreak(progress.currentStreak)
          setTotalAttemptCount(progress.totalAttemptCount)
          setFollowUpRetryCount(progress.followUpRetryCount)
        }
        const draft = latestDraftFor(session.id)
        if (draft) {
          setRestoreDraft(true)
          setSelectedScenario(draft.scenarioId)
          setTab('Practice')
          setPracticeStage(draft.scenarioId === 'cache' ? (draft.stage as Stage) : 'home')
          setAttemptKey((current) => current + 1)
        }
      }
      setAuthChecked(true)
    })
  }, [])

  const completeScenario = async (
    scenarioId: ScenarioId,
    attempt: AttemptData,
  ): Promise<SaveResult> => {
    try {
      const studyAttempt = await saveStudyAttempt({ scenarioId, sessionMode, ...attempt })
      if (!studyAttempt.success) {
        setSyncMessage(studyAttempt.error)
        return studyAttempt
      }
      setSyncMessage('Saved to account')
      const progress = await loadUserProgress()
      if (progress.success) {
        setCompletedScenarios(progress.completedScenarios)
        setCurrentStreak(progress.currentStreak)
        setTotalAttemptCount(progress.totalAttemptCount)
        setFollowUpRetryCount(progress.followUpRetryCount)
      } else if (!completedScenarios.includes(scenarioId)) {
        setCompletedScenarios((current) => [...current, scenarioId])
      }
      router.refresh()
      return { success: true }
    } catch {
      const error = 'This attempt could not be synced.'
      setSyncMessage(error)
      return { success: false, error }
    }
  }

  const upgradeToPremium = async () => {
    const result = await upgradeAppUserToPremium()
    if (!result.success) {
      setSyncMessage(result.error)
      return false
    }
    setUser(result.user)
    setSyncMessage('Blip Pro unlocked.')
    router.refresh()
    return true
  }

  const unsubscribeFromPremium = async () => {
    const result = await unsubscribeAppUserFromPremium()
    if (!result.success) {
      setSyncMessage(result.error)
      return false
    }
    setUser(result.user)
    setSyncMessage('Blip Pro subscription ended. Your progress is still saved.')
    router.refresh()
    return true
  }

  const submitAuth = () => {
    startSync(async () => {
      const result =
        authMode === 'signup'
          ? await signupAppUser({
              email: authEmail,
              password: authPassword,
              username: authUsername,
            })
          : await loginAppUser({ email: authEmail, password: authPassword })
      if (!result.success) return setSyncMessage(result.error)
      setUser(result.user)
      setShowOnboarding(window.localStorage.getItem('blip-onboarding-seen') !== 'true')
      router.refresh()
      const progress = await loadUserProgress()
      if (progress.success) {
        setCompletedScenarios(progress.completedScenarios)
        setStudyCondition(progress.condition)
        setCurrentStreak(progress.currentStreak)
        setTotalAttemptCount(progress.totalAttemptCount)
        setFollowUpRetryCount(progress.followUpRetryCount)
      }
      const draft = latestDraftFor(result.user.id)
      if (draft) {
        setRestoreDraft(true)
        setSelectedScenario(draft.scenarioId)
        setTab('Practice')
        setPracticeStage(draft.scenarioId === 'cache' ? (draft.stage as Stage) : 'home')
        setAttemptKey((current) => current + 1)
      }
      setSyncMessage('')
    })
  }

  if (!authChecked || !user) {
    return (
      <div className="app-shell">
        <div className="app-frame">
          <main className="screen participant-screen">
            <Mascot />
            <span className="overline purple">BLIP ACCOUNT</span>
            <div className="flow-title">
              {authMode === 'signup' ? 'Create your learning profile.' : 'Welcome back.'}
            </div>
            <p className="flow-subtitle">
              Your answers, progress, and follow-up sessions stay connected securely across devices.
            </p>
            {authMode === 'signup' && (
              <input
                className="participant-input"
                onChange={(event) => setAuthUsername(event.target.value)}
                placeholder="Username"
                value={authUsername}
              />
            )}
            <input
              className="participant-input"
              onChange={(event) => setAuthEmail(event.target.value)}
              placeholder="Email"
              type="email"
              value={authEmail}
            />
            <input
              className="participant-input"
              onChange={(event) => setAuthPassword(event.target.value)}
              placeholder="Password"
              type="password"
              value={authPassword}
            />
            {syncMessage && <p className="participant-message">{syncMessage}</p>}
            <Button
              className="full-button"
              disabled={isSyncing || !authEmail || !authPassword}
              onClick={submitAuth}
            >
              {authMode === 'signup' ? 'Create account' : 'Log in'} <Icon name="arrow" size={18} />
            </Button>
            <Button
              className="full-button replay-button"
              onClick={() => {
                setAuthMode((current) => (current === 'login' ? 'signup' : 'login'))
                setSyncMessage('')
              }}
              variant="secondary"
            >
              {authMode === 'login' ? 'Create an account' : 'I already have an account'}
            </Button>
          </main>
        </div>
      </div>
    )
  }

  const openPractice = (
    scenarioId: ScenarioId = 'cache',
    nextSessionMode: 'immediate' | 'delayed' = 'immediate',
  ) => {
    setReturnTab(tab)
    setRestoreDraft(false)
    setSelectedScenario(scenarioId)
    setSessionMode(nextSessionMode)
    setTab('Practice')
    setPracticeStage(scenarioId === 'cache' ? 'baseline' : 'home')
    setAttemptKey((current) => current + 1)
  }

  const changeTab = (nextTab: Tab) => {
    setRestoreDraft(false)
    setTab(nextTab)
    setSelectedScenario('cache')
    setPracticeStage('home')
    setSessionMode('immediate')
  }

  const exitScenario = () => {
    setRestoreDraft(false)
    setSelectedScenario('cache')
    setPracticeStage('home')
    setSessionMode('immediate')
  }

  const exitBaselineToReturnTab = () => {
    setRestoreDraft(false)
    setSelectedScenario('cache')
    setPracticeStage('home')
    setSessionMode('immediate')
    setTab(returnTab)
    setAttemptKey((current) => current + 1)
  }

  const inFlow = tab === 'Practice' && (practiceStage !== 'home' || selectedScenario !== 'cache')
  const continueToAdvanced = (scenarioId: FreeScenarioId) => {
    if (user.isPremium) {
      openPractice(pairedPremiumScenarioIds[scenarioId])
      return
    }
    exitScenario()
    setTab('Learn')
    setSyncMessage('Preview the matched Blip Pro lab to continue this concept.')
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
        {showOnboarding && (
          <div className="onboarding-backdrop" role="presentation">
            <section
              aria-labelledby="onboarding-title"
              aria-modal="true"
              className="onboarding-card"
              role="dialog"
            >
              <Mascot />
              <span className="overline purple">WELCOME TO BLIP</span>
              <div className="flow-title" id="onboarding-title">
                Design first. Learn from the consequence.
              </div>
              <p>
                Each lesson asks for your own plan before revealing choices. You’ll adapt when the
                system changes, then prove the idea on a new scenario.
              </p>
              <ul>
                <li>Complete one lesson per day to build your streak.</li>
                <li>Return from Profile for delayed retention checks.</li>
                <li>Your responses and progress sync securely across devices.</li>
              </ul>
              <Button
                className="full-button"
                onClick={() => {
                  window.localStorage.setItem('blip-onboarding-seen', 'true')
                  setShowOnboarding(false)
                }}
              >
                Start learning <Icon name="arrow" size={18} />
              </Button>
            </section>
          </div>
        )}
        {tab === 'Learn' && (
          <LearnScene
            completedScenarios={completedScenarios}
            isUpgrading={isSyncing}
            onPractice={openPractice}
            onUpgrade={() =>
              new Promise((resolve) => {
                startSync(async () => resolve(await upgradeToPremium()))
              })
            }
            streak={currentStreak}
            user={user}
          />
        )}
        {tab === 'Practice' && (
          <PracticeScene
            key={attemptKey}
            completedScenarios={completedScenarios}
            condition={studyCondition}
            currentStreak={currentStreak}
            onBaselineExit={exitBaselineToReturnTab}
            onBeginFromPracticeHome={() => setReturnTab('Practice')}
            onComplete={completeScenario}
            onContinueAdvanced={continueToAdvanced}
            onExitScenario={exitScenario}
            onSelectScenario={(id) => {
              setReturnTab('Practice')
              setRestoreDraft(false)
              setSelectedScenario(id)
              setSessionMode('immediate')
              setAttemptKey((current) => current + 1)
            }}
            scenarioId={selectedScenario}
            restoreDraft={restoreDraft}
            sessionMode={sessionMode}
            setStage={setPracticeStage}
            stage={practiceStage}
            userId={user.id}
          />
        )}
        {tab === 'Explore' && (
          <ExploreScene
            completedScenarios={completedScenarios}
            onOpen={openPractice}
            streak={currentStreak}
          />
        )}
        {tab === 'Profile' && (
          <ProfileScene
            completedScenarios={completedScenarios}
            currentStreak={currentStreak}
            followUpRetryCount={followUpRetryCount}
            isUpgrading={isSyncing}
            onLogout={() => {
              startSync(async () => {
                await logoutAppUser()
                router.refresh()
                setUser(null)
                setCompletedScenarios([])
                setCurrentStreak(0)
                setTotalAttemptCount(0)
                setFollowUpRetryCount(0)
                setTab('Practice')
              })
            }}
            onOpen={openPractice}
            onStartDelayed={(scenarioId) => openPractice(scenarioId, 'delayed')}
            onUnsubscribe={() =>
              new Promise((resolve) => {
                startSync(async () => resolve(await unsubscribeFromPremium()))
              })
            }
            onUpgrade={() =>
              new Promise((resolve) => {
                startSync(async () => resolve(await upgradeToPremium()))
              })
            }
            syncMessage={isSyncing ? 'Syncing progress…' : syncMessage}
            totalAttemptCount={totalAttemptCount}
            user={user}
          />
        )}
        {!inFlow && <BottomNav active={tab} onChange={changeTab} />}
      </div>
    </div>
  )
}

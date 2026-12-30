import { z } from 'zod'

import type { Inputs } from '../recording/contract'
const moment_fromSchema_store = z.object({ clipId: z.string(), offset: z.number() })
const note_fromSchema_store = z.object({
  id: z.string(),
  serverId: z.string().optional(),
  target: z.union([z.number(), z.literal('Report')]),
  text: z.string(),
  source: z.string(),
  created: z.string(),
  edited: z.string(),
  moment: moment_fromSchema_store.nullable(),
})
export const rating_fromSchema_store = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
])
export const labels_fromDomain_store = ['Normal wear', 'Damage', 'Maintenance'] as const
const label_fromSchema_store = z.enum(labels_fromDomain_store)
const answer_fromSchema_store = z.object({
  condition: z.discriminatedUnion('status', [
    z.object({ status: z.literal('pending'), rating: z.null() }),
    z.object({ status: z.literal('unchecked'), rating: z.null(), reason: z.string() }),
    z.object({ status: z.literal('rated'), rating: rating_fromSchema_store }),
  ]),
  recordedDecision: z.string().optional(),
  decision: z
    .object({
      label: label_fromSchema_store,
      rating: rating_fromSchema_store,
      original: z.number(),
      confirmed: z.boolean(),
    })
    .optional(),
})
const media_fromSchema_store = z.object({
  id: z.string(),
  inspectionId: z.string(),
  serverId: z.string().optional(),
  file: z.string(),
  temporary: z.string().nullable(),
  state: z.enum([
    'capturing',
    'saving',
    'saved',
    'failed',
    'missing',
    'incomplete',
    'recovered',
  ]),
  created: z.string(),
})
const photo_fromSchema_store = media_fromSchema_store.extend({
  source: z.enum(['camera', 'library']),
  itemId: z.number(),
  captured: z.string().nullable(),
})
const liveNote_fromSchema_store = z.object({
  id: z.string(),
  timeMs: z.number().int().nonnegative(),
  itemId: z.number().int().positive(),
  content: z.string().min(1),
  rating: rating_fromSchema_store.nullable(),
  unchecked: z.boolean(),
  reason: z.string().optional(),
  provider: z.enum(['Whisper', 'Gemini']).optional(),
  ratingOnly: z.boolean().optional(),
  photoRequested: z.boolean().optional(),
})
export type LiveNote = z.infer<typeof liveNote_fromSchema_store>
const clip_fromSchema_store = media_fromSchema_store.extend({
  activeProposal: z.string().optional(),
  liveNotes: z.array(liveNote_fromSchema_store).optional(),
  protected: z.boolean().optional(),
  sessionId: z.string(),
  audio: z.boolean(),
  video: z.boolean(),
  duration: z.number(),
  bookmarks: z.array(z.object({ itemId: z.number(), offset: z.number() })),
})
const agentEntry_fromSchema_store = z.object({
  content: z.string(),
  itemId: z.number().int().positive().optional(),
  source: z.string().optional(),
  timeMs: z.number().int().nonnegative().optional(),
})
export const transcriptEntry_fromSchema_store = agentEntry_fromSchema_store.extend({
  id: z.string().min(1),
})
export const observation_fromSchema_store = agentEntry_fromSchema_store.extend({
  id: z.string().min(1),
  suggestion: z
    .object({
      rating: rating_fromSchema_store,
      label: label_fromSchema_store,
      reason: z
        .string()
        .trim()
        .min(1)
        .refine(
          (reason_fromInput_store) => Array.from(reason_fromInput_store).length <= 400,
        ),
    })
    .optional(),
  decision: z.enum(['accepted', 'dismissed']).optional(),
  noteId: z.string().optional(),
})
const agentOutputEntry_fromSchema_store = z.discriminatedUnion('kind', [
  transcriptEntry_fromSchema_store.extend({
    clipId: z.string(),
    kind: z.literal('transcript'),
  }),
  observation_fromSchema_store.extend({
    clipId: z.string(),
    kind: z.literal('observation'),
  }),
])
const item_fromSchema_store = z.object({
  id: z.number(),
  name: z.string(),
  room: z.string(),
  rating: rating_fromSchema_store.nullable(),
  uncheckedReason: z.string().optional(),
  ageAtMoveIn: z.string().optional(),
  notes: z.array(z.object({ id: z.string(), content: z.string() })),
})
const baseline_fromSchema_store = z.object({
  id: z.string(),
  tenancyId: z.string(),
  date: z.string(),
  items: z.array(item_fromSchema_store),
})
const unit_fromSchema_store = z.object({
  unitNumber: z.string(),
  occupancy: z.string(),
  inspectionStatus: z.string(),
  outgoingTenancyId: z.string().nullable(),
  incomingTenancyId: z.string().nullable(),
})
export const property_fromSchema_api = z.object({
  id: z.string(),
  name: z.string(),
  units: z.record(z.string(), unit_fromSchema_store),
})
export const unitDetail_fromSchema_api = unit_fromSchema_store.extend({
  tenancies: z.array(
    z.object({
      id: z.string(),
      moveInDate: z.string(),
      moveOutDate: z.string().nullable(),
    }),
  ),
})
const visit_fromSchema_store = z.object({
  revision: z.string().optional(),
  closeoutWarning: z.string().optional(),
  status: z.enum(['draft', 'final']),
  items: z.array(item_fromSchema_store),
  baseline: baseline_fromSchema_store.nullable(),
  id: z.string(),
  propertyId: z.string(),
  unit: z.string(),
  tenancyId: z.string(),
  type: z.enum(['Move-in', 'Move-out']),
  date: z.string(),
  selected: z.number(),
  answers: z.record(z.string(), answer_fromSchema_store),
  notes: z.array(note_fromSchema_store.extend({ status: z.literal('confirmed') })),
  composer: note_fromSchema_store.extend({ status: z.literal('draft') }).nullable(),
  photos: z.array(photo_fromSchema_store),
  clips: z.array(clip_fromSchema_store),
  agentOutput: z.array(agentOutputEntry_fromSchema_store),
})
export const ledger_fromSchema_store = z.object({
  properties: z.array(property_fromSchema_api),
  unit: unitDetail_fromSchema_api.nullable(),
  baseline: visit_fromSchema_store.nullable(),
  closing: z.boolean(),
  pending: z.array(
    z.discriminatedUnion('feature', [
      z.object({ feature: z.literal('rating'), id: z.number() }),
      z.object({
        feature: z.enum(['notes', 'photos', 'clips', 'originals']),
        id: z.string(),
      }),
    ]),
  ),
  selection: z.object({ propertyId: z.string(), unit: z.string() }).nullable(),
  pdf: z
    .object({
      file: z.string().regex(/^pending-[a-z0-9-]+\.pdf$/i),
      fingerprint: z.string().min(1),
      locked: z.boolean(),
    })
    .optional(),
  originals: z.array(photo_fromSchema_store),
  draft: visit_fromSchema_store.nullable(),
  history: z.array(
    z.object({
      confirmed: z.string(),
      visit: visit_fromSchema_store,
      originals: z.array(photo_fromSchema_store),
    }),
  ),
})
export type Ledger = z.infer<typeof ledger_fromSchema_store>
export type Selection = NonNullable<Ledger['selection']>
export type Property = Ledger['properties'][number]
export type UnitDetail = NonNullable<Ledger['unit']>
export type Item = z.infer<typeof item_fromSchema_store>
export type Visit = z.infer<typeof visit_fromSchema_store>
export type Answer = z.infer<typeof answer_fromSchema_store>
export type Rating = z.infer<typeof rating_fromSchema_store>
export type Note = z.infer<typeof note_fromSchema_store>
export type Photo = z.infer<typeof photo_fromSchema_store>
export type Clip = z.infer<typeof clip_fromSchema_store>
export type Moment = z.infer<typeof moment_fromSchema_store>
export type AgentOutput = z.infer<typeof agentOutputEntry_fromSchema_store>
export type AgentObservation = Extract<AgentOutput, { kind: 'observation' }>
export type VisitState = {
  ledger: Ledger
  save:
    | 'Loading'
    | 'Unavailable'
    | 'Saving'
    | 'Saved on device'
    | 'Save failed'
    | 'Synced'
    | 'Syncing'
  error: string
  legacy: boolean
  inputs: Inputs
}
export function createVisitSlice(): VisitState {
  return {
    error: '',
    legacy: false,
    ledger: {
      properties: [],
      unit: null,
      baseline: null,
      closing: false,
      pending: [],
      selection: null,
      originals: [],
      draft: null,
      history: [],
    },
    save: 'Loading',
    inputs: { camera: false, microphone: false },
  }
}

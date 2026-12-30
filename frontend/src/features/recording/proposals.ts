import type { Clip, LiveNote, Visit } from '@/features/visit'

export function activeProposal(clip_fromVisit_component: Clip | undefined) {
  return clip_fromVisit_component?.liveNotes?.find(
    (note_fromClip_component) =>
      note_fromClip_component.id === clip_fromVisit_component.activeProposal,
  )
}

export function resolveProposal(
  visit_fromDraft_component: Visit,
  clip_fromDraft_component: Clip,
  note_fromInput_component: LiveNote,
  accept_fromInput_component: boolean,
  text_fromInput_component?: string,
): boolean {
  if (
    clip_fromDraft_component.state !== 'capturing' ||
    !clip_fromDraft_component.liveNotes?.some(
      (entry_fromList_component) =>
        entry_fromList_component.id === note_fromInput_component.id,
    )
  )
    return false
  const answer_fromDraft_component =
    visit_fromDraft_component.answers[note_fromInput_component.itemId]
  if (!answer_fromDraft_component) return false
  clip_fromDraft_component.liveNotes = clip_fromDraft_component.liveNotes.filter(
    (entry_fromList_component) =>
      entry_fromList_component.id !== note_fromInput_component.id,
  )
  if (clip_fromDraft_component.activeProposal === note_fromInput_component.id)
    delete clip_fromDraft_component.activeProposal
  if (!accept_fromInput_component) return false
  if (note_fromInput_component.rating || note_fromInput_component.unchecked) {
    if (
      answer_fromDraft_component.decision &&
      answer_fromDraft_component.condition.rating !== note_fromInput_component.rating
    )
      answer_fromDraft_component.decision.confirmed = false
    answer_fromDraft_component.condition = note_fromInput_component.rating
      ? { status: 'rated', rating: note_fromInput_component.rating }
      : {
          status: 'unchecked',
          rating: null,
          reason: note_fromInput_component.reason ?? '',
        }
  }
  visit_fromDraft_component.selected = note_fromInput_component.itemId
  if (note_fromInput_component.ratingOnly && !text_fromInput_component)
    return note_fromInput_component.photoRequested === true
  const now_fromClock_component = new Date().toISOString()
  visit_fromDraft_component.notes.push({
    id: note_fromInput_component.id,
    target: note_fromInput_component.itemId,
    source: 'manager',
    status: 'confirmed',
    text: text_fromInput_component ?? note_fromInput_component.content,
    created: now_fromClock_component,
    edited: now_fromClock_component,
    moment: {
      clipId: clip_fromDraft_component.id,
      offset: note_fromInput_component.timeMs / 1000,
    },
  })
  return note_fromInput_component.photoRequested === true
}

import { addNote, deleteNote, editNote } from '../notes/api'
import { addPhoto, deletePhoto, listPhotos } from '../photos/api'
import { saveRating } from '../rating/api'
import { addClip, deleteClip, publishSuggestion } from '../recording/api'
import { checkVisit, visitPath } from './api'
import type { AgentObservation, Ledger } from './visit-slice'

type Pending = Ledger['pending'][number]
export function trackChanges(
  before_fromJournal_store: Ledger,
  after_fromEdit_store: Ledger,
) {
  const pending_fromBook_store = before_fromJournal_store.pending.slice()
  function mark(write_fromEdit_store: Pending) {
    const index_fromPending_store = pending_fromBook_store.findIndex(
      (entry_fromQueue_store) =>
        entry_fromQueue_store.feature === write_fromEdit_store.feature &&
        entry_fromQueue_store.id === write_fromEdit_store.id,
    )
    if (index_fromPending_store >= 0)
      pending_fromBook_store.splice(index_fromPending_store, 1)
    pending_fromBook_store.push(write_fromEdit_store)
  }
  const visit_fromEdit_store = after_fromEdit_store.draft
  if (visit_fromEdit_store)
    for (const item_fromList_store of visit_fromEdit_store.items) {
      if (
        visit_fromEdit_store.answers[item_fromList_store.id]?.condition !==
        before_fromJournal_store.draft?.answers[item_fromList_store.id]?.condition
      )
        mark({ feature: 'rating', id: item_fromList_store.id })
    }
  for (const feature_fromList_store of [
    'originals',
    'notes',
    'photos',
    'clips',
  ] as const) {
    const previous_fromBook_store =
      feature_fromList_store === 'originals'
        ? before_fromJournal_store.originals
        : (before_fromJournal_store.draft?.[feature_fromList_store] ?? [])
    const next_fromBook_store =
      feature_fromList_store === 'originals'
        ? after_fromEdit_store.originals
        : (visit_fromEdit_store?.[feature_fromList_store] ?? [])
    if (previous_fromBook_store === next_fromBook_store) continue
    for (const resource_fromList_store of next_fromBook_store)
      if (
        !previous_fromBook_store.some(
          (previous_fromList_store) =>
            previous_fromList_store === resource_fromList_store,
        )
      )
        mark({ feature: feature_fromList_store, id: resource_fromList_store.id })
    for (const resource_fromList_store of previous_fromBook_store)
      if (
        !next_fromBook_store.some(
          (entry_fromList_store) =>
            entry_fromList_store.id === resource_fromList_store.id,
        )
      )
        mark({ feature: feature_fromList_store, id: resource_fromList_store.id })
  }
  return { ...after_fromEdit_store, pending: pending_fromBook_store }
}

export async function pushChanges(book_fromJournal_store: Ledger) {
  const visit_fromBook_store = book_fromJournal_store.draft
  const observations_fromClips_store: AgentObservation[] = []
  const done_fromWrites_store = new Map<Pending, string | undefined>()
  const capturing_fromVisit_store = new Set(
    visit_fromBook_store?.clips
      .filter(
        (clip_fromList_store) =>
          clip_fromList_store.state === 'capturing' ||
          clip_fromList_store.state === 'saving',
      )
      .map((clip_fromList_store) => clip_fromList_store.id),
  )
  const writes_fromBook_store = book_fromJournal_store.pending.filter(
    (write_fromQueue_store) => {
      if (write_fromQueue_store.feature === 'clips')
        return !capturing_fromVisit_store.has(write_fromQueue_store.id)
      if (write_fromQueue_store.feature === 'notes') {
        const moment_fromNote_store = visit_fromBook_store?.notes.find(
          (note_fromList_store) => note_fromList_store.id === write_fromQueue_store.id,
        )?.moment
        if (
          moment_fromNote_store &&
          capturing_fromVisit_store.has(moment_fromNote_store.clipId)
        )
          return false
      }
      return true
    },
  )
  if (!writes_fromBook_store.length)
    return { writes: done_fromWrites_store, observations: observations_fromClips_store }
  const remote_fromServer_store = visit_fromBook_store
    ? await checkVisit(visit_fromBook_store, book_fromJournal_store.baseline)
    : null
  if (remote_fromServer_store?.status === 'final')
    throw Error('This inspection is locked. Changes remain on this device.')
  for (const write_fromQueue_store of writes_fromBook_store) {
    if (write_fromQueue_store.feature !== 'originals') continue
    const photo_fromBook_store = book_fromJournal_store.originals.find(
      (entry_fromList_store) => entry_fromList_store.id === write_fromQueue_store.id,
    )
    const baseline_fromBook_store = book_fromJournal_store.baseline
    if (!photo_fromBook_store || !baseline_fromBook_store)
      throw Error('Original unavailable')
    if (photo_fromBook_store.state === 'saving') continue
    const path_fromVisit_store = visitPath(baseline_fromBook_store)
    const photos_fromServer_store = await listPhotos(
      path_fromVisit_store,
      photo_fromBook_store.itemId,
    )
    const saved_fromServer_store = photos_fromServer_store.find(
      (entry_fromList_store) => entry_fromList_store.id === photo_fromBook_store.id,
    )
    done_fromWrites_store.set(
      write_fromQueue_store,
      saved_fromServer_store?.serverId ??
        (await addPhoto(path_fromVisit_store, photo_fromBook_store)),
    )
  }
  if (!visit_fromBook_store)
    return { writes: done_fromWrites_store, observations: observations_fromClips_store }
  const path_fromVisit_store = visitPath(visit_fromBook_store)
  const recordings_fromServer_store = new Map(
    remote_fromServer_store?.clips.map((clip_fromList_store) => [
      clip_fromList_store.id,
      clip_fromList_store.serverId,
    ]),
  )
  for (const write_fromQueue_store of writes_fromBook_store) {
    const { feature: feature_fromQueue_store, id: id_fromQueue_store } =
      write_fromQueue_store
    if (feature_fromQueue_store === 'rating') {
      const answer_fromVisit_store = visit_fromBook_store.answers[id_fromQueue_store]
      if (!answer_fromVisit_store) throw Error('Item unavailable')
      await saveRating(
        path_fromVisit_store,
        id_fromQueue_store,
        answer_fromVisit_store.condition,
      )
      done_fromWrites_store.set(write_fromQueue_store, undefined)
    }
    if (feature_fromQueue_store === 'photos') {
      const photo_fromVisit_store = visit_fromBook_store.photos.find(
        (entry_fromList_store) => entry_fromList_store.id === id_fromQueue_store,
      )
      const saved_fromServer_store = remote_fromServer_store?.photos.find(
        (entry_fromList_store) => entry_fromList_store.id === id_fromQueue_store,
      )
      if (photo_fromVisit_store?.state === 'saving') continue
      if (!photo_fromVisit_store && saved_fromServer_store?.serverId)
        await deletePhoto(
          path_fromVisit_store,
          saved_fromServer_store.itemId,
          saved_fromServer_store.serverId,
        )
      done_fromWrites_store.set(
        write_fromQueue_store,
        photo_fromVisit_store
          ? (saved_fromServer_store?.serverId ??
              (await addPhoto(path_fromVisit_store, photo_fromVisit_store)))
          : undefined,
      )
    }
    if (feature_fromQueue_store === 'clips') {
      const clip_fromVisit_store = visit_fromBook_store.clips.find(
        (entry_fromList_store) => entry_fromList_store.id === id_fromQueue_store,
      )
      if (!clip_fromVisit_store) continue
      const recordingId_fromServer_store =
        recordings_fromServer_store.get(id_fromQueue_store) ??
        (await addClip(path_fromVisit_store, clip_fromVisit_store))
      recordings_fromServer_store.set(id_fromQueue_store, recordingId_fromServer_store)
      for (const note_fromClip_store of clip_fromVisit_store.liveNotes ?? []) {
        const saved_fromApi_store = await publishSuggestion(
          path_fromVisit_store,
          recordingId_fromServer_store,
          note_fromClip_store,
        )
        observations_fromClips_store.push({
          ...saved_fromApi_store,
          kind: 'observation',
          clipId: id_fromQueue_store,
        })
      }
      done_fromWrites_store.set(write_fromQueue_store, recordingId_fromServer_store)
    }
  }
  for (const write_fromQueue_store of writes_fromBook_store) {
    if (write_fromQueue_store.feature !== 'notes') continue
    const note_fromVisit_store = visit_fromBook_store.notes.find(
      (entry_fromList_store) => entry_fromList_store.id === write_fromQueue_store.id,
    )
    const saved_fromServer_store = remote_fromServer_store?.notes.find(
      (entry_fromList_store) => entry_fromList_store.id === write_fromQueue_store.id,
    )
    let serverId_fromNote_store = saved_fromServer_store?.serverId
    if (!note_fromVisit_store) {
      if (serverId_fromNote_store)
        await deleteNote(path_fromVisit_store, serverId_fromNote_store)
    } else if (serverId_fromNote_store) {
      if (note_fromVisit_store.text !== saved_fromServer_store?.text)
        await editNote(
          path_fromVisit_store,
          serverId_fromNote_store,
          note_fromVisit_store.text,
        )
    } else {
      const recordingId_fromClip_store = note_fromVisit_store.moment
        ? recordings_fromServer_store.get(note_fromVisit_store.moment.clipId)
        : undefined
      if (note_fromVisit_store.moment && !recordingId_fromClip_store)
        throw Error(
          'This note needs its original recording. Recover the recording or remove the linked note.',
        )
      serverId_fromNote_store = await addNote(
        path_fromVisit_store,
        note_fromVisit_store,
        recordingId_fromClip_store,
      )
    }
    done_fromWrites_store.set(write_fromQueue_store, serverId_fromNote_store)
  }
  for (const write_fromQueue_store of writes_fromBook_store) {
    if (
      write_fromQueue_store.feature !== 'clips' ||
      visit_fromBook_store.clips.some(
        (clip_fromList_store) => clip_fromList_store.id === write_fromQueue_store.id,
      )
    )
      continue
    const serverId_fromClip_store = recordings_fromServer_store.get(
      write_fromQueue_store.id,
    )
    if (serverId_fromClip_store)
      await deleteClip(path_fromVisit_store, serverId_fromClip_store)
    done_fromWrites_store.set(write_fromQueue_store, undefined)
  }
  return { writes: done_fromWrites_store, observations: observations_fromClips_store }
}

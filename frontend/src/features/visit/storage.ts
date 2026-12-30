import AsyncStorage from '@react-native-async-storage/async-storage'
import { produce } from 'immer'
import type { StoreApi } from 'zustand'

import { apiUrl } from '@/shared/api'
import { appStore } from '@/store/app-store'

import { unresolved } from '../comparison/finding'
import { listPhotos } from '../photos/api'
import { reviewObservation as reviewObservationFromApi } from '../recording/api'
import { saveCloseout } from '../report/api'
import { archiveReport, verifyReport } from '../report/archive'
import { keepPdf, removePendingPdf } from '../report/device'
import { reportFingerprint } from '../report/model'
import {
  checkVisit,
  discardVisit,
  finalizeVisit,
  listProperties,
  startVisit,
  visitPath,
} from './api'
import { canRecover, readFile, releaseFile, saveFile } from './files'
import { openUnit } from './history'
import { nextVisit } from './records'
import { pushChanges, trackChanges } from './sync'
import type { Clip, Ledger, Photo, Selection, VisitState } from './visit-slice'
import { createVisitSlice, ledger_fromSchema_store as schema } from './visit-slice'

export function media(ledger_fromInput_store: Ledger) {
  const draft_fromLedger_store = ledger_fromInput_store.draft
  return [
    ...ledger_fromInput_store.originals,
    ...(draft_fromLedger_store?.photos ?? []),
    ...(draft_fromLedger_store?.clips ?? []),
  ]
}
async function restore(entry_fromInput_api: Clip | Photo) {
  if (entry_fromInput_api.serverId) return
  if (entry_fromInput_api.state === 'capturing') {
    entry_fromInput_api.state = 'incomplete'
    return
  }
  const uri_fromStorage_api = await readFile(entry_fromInput_api.file)
  if (uri_fromStorage_api) {
    releaseFile(uri_fromStorage_api)
    if (entry_fromInput_api.state !== 'saved') entry_fromInput_api.state = 'recovered'
    entry_fromInput_api.temporary = null
  } else if (entry_fromInput_api.temporary) {
    if (!canRecover(entry_fromInput_api.temporary)) {
      entry_fromInput_api.state = 'missing'
      entry_fromInput_api.temporary = null
      return
    }
    await transfer(entry_fromInput_api)
    if (!entry_fromInput_api.temporary) entry_fromInput_api.state = 'recovered'
  } else if (entry_fromInput_api.state !== 'incomplete')
    entry_fromInput_api.state = 'missing'
}
async function transfer(entry_fromInput_api: Clip | Photo) {
  if (!entry_fromInput_api.temporary) return
  try {
    await saveFile(entry_fromInput_api.temporary, entry_fromInput_api.file)
    entry_fromInput_api.temporary = null
    entry_fromInput_api.state = 'saved'
  } catch {
    entry_fromInput_api.state = 'failed'
  }
}
export function createJournal(
  store_fromInjection_store: Pick<StoreApi<VisitState>, 'setState' | 'getState'>,
  storage_fromInjection_store: Pick<typeof AsyncStorage, 'getItem' | 'setItem'>,
) {
  const key_fromSettings_store = 'patry-inspections-v2:' + apiUrl('/api/status')
  const { getState: state_fromStore_store, setState: update_fromStore_store } =
    store_fromInjection_store
  let local_fromQueue_store = Promise.resolve()
  let network_fromQueue_store = Promise.resolve()
  let started_fromLoad_store = false
  let busy_fromAction_store = false
  let review_fromRetry_store: { book: Ledger; run: () => Promise<boolean> } | undefined
  function storageKey(selection_fromInput_store: Selection) {
    return (
      key_fromSettings_store +
      ':' +
      encodeURIComponent(selection_fromInput_store.propertyId) +
      '/' +
      encodeURIComponent(selection_fromInput_store.unit)
    )
  }
  function save(book_fromState_store: Ledger) {
    const selection_fromBook_store = book_fromState_store.selection
    if (!selection_fromBook_store) return Promise.resolve()
    local_fromQueue_store = local_fromQueue_store
      .catch(() => {})
      .then(async () => {
        await storage_fromInjection_store.setItem(
          storageKey(selection_fromBook_store),
          JSON.stringify({ ...book_fromState_store, history: [], properties: [] }),
        )
        await storage_fromInjection_store.setItem(
          key_fromSettings_store,
          JSON.stringify(selection_fromBook_store),
        )
      })
    return local_fromQueue_store
  }
  function fail(error_fromWrite_store: unknown) {
    update_fromStore_store({
      save: 'Save failed',
      error:
        error_fromWrite_store instanceof Error
          ? error_fromWrite_store.message
          : 'Could not save changes.',
    })
  }
  function status(book_fromState_store: Ledger) {
    const local_fromBook_store =
      book_fromState_store.pending.length || book_fromState_store.draft?.composer
    update_fromStore_store({
      save: local_fromBook_store ? 'Saved on device' : 'Synced',
      error: '',
    })
  }
  function schedule(book_fromEdit_store: Ledger) {
    network_fromQueue_store = network_fromQueue_store
      .then(async () => {
        if (state_fromStore_store().ledger !== book_fromEdit_store) return
        if (!book_fromEdit_store.pending.length) {
          status(book_fromEdit_store)
          return
        }
        update_fromStore_store({ save: 'Syncing' })
        const {
          writes: done_fromServer_store,
          observations: observations_fromServer_store,
        } = await pushChanges(book_fromEdit_store)
        const latest_fromStore_store = state_fromStore_store().ledger
        if (latest_fromStore_store !== book_fromEdit_store) return
        const next_fromServer_store = produce(
          latest_fromStore_store,
          (book_fromDraft_store) => {
            if (book_fromDraft_store.draft && observations_fromServer_store.length) {
              book_fromDraft_store.draft.agentOutput.push(
                ...observations_fromServer_store,
              )
              for (const clip_fromDraft_store of book_fromDraft_store.draft.clips) {
                if (
                  observations_fromServer_store.some(
                    (entry_fromList_store) =>
                      entry_fromList_store.clipId === clip_fromDraft_store.id,
                  )
                ) {
                  clip_fromDraft_store.protected = true
                  delete clip_fromDraft_store.liveNotes
                }
              }
            }
            book_fromDraft_store.pending = latest_fromStore_store.pending.filter(
              (write_fromQueue_store) =>
                !done_fromServer_store.has(write_fromQueue_store),
            )
            for (const [
              write_fromQueue_store,
              id_fromServer_store,
            ] of done_fromServer_store) {
              if (!id_fromServer_store || write_fromQueue_store.feature === 'rating')
                continue
              const entries_fromBook_store =
                write_fromQueue_store.feature === 'originals'
                  ? book_fromDraft_store.originals
                  : book_fromDraft_store.draft?.[write_fromQueue_store.feature]
              const entry_fromBook_store = entries_fromBook_store?.find(
                (resource_fromList_store) =>
                  resource_fromList_store.id === write_fromQueue_store.id,
              )
              if (entry_fromBook_store)
                entry_fromBook_store.serverId = id_fromServer_store
            }
          },
        )
        update_fromStore_store({ ledger: next_fromServer_store })
        await save(next_fromServer_store)
        if (state_fromStore_store().ledger === next_fromServer_store)
          status(next_fromServer_store)
      })
      .catch(fail)
  }
  async function change(
    edit_fromInjection_store: (ledger_fromDraft_store: Ledger) => void,
  ) {
    const current_fromState_store = state_fromStore_store().ledger
    if (busy_fromAction_store || current_fromState_store.closing) return
    const next_fromEdit_store = trackChanges(
      current_fromState_store,
      produce(current_fromState_store, edit_fromInjection_store),
    )
    update_fromStore_store({ ledger: next_fromEdit_store, save: 'Saving' })
    try {
      await save(next_fromEdit_store)
      if (state_fromStore_store().ledger === next_fromEdit_store)
        schedule(next_fromEdit_store)
    } catch (error_fromWrite_store) {
      fail(error_fromWrite_store)
    }
  }
  async function commit(book_fromServer_store: Ledger) {
    await save(book_fromServer_store)
    update_fromStore_store({ ledger: book_fromServer_store })
    status(book_fromServer_store)
  }
  async function recover(
    selection_fromInput_store: Selection,
    book_fromState_store: Ledger,
  ) {
    const saved_fromStorage_store = await storage_fromInjection_store.getItem(
      storageKey(selection_fromInput_store),
    )
    const local_fromStorage_store = saved_fromStorage_store
      ? schema.parse(JSON.parse(saved_fromStorage_store))
      : { ...createVisitSlice().ledger, selection: selection_fromInput_store }
    if (
      local_fromStorage_store.selection?.propertyId !==
        selection_fromInput_store.propertyId ||
      local_fromStorage_store.selection.unit !== selection_fromInput_store.unit
    )
      throw Error('Saved draft belongs to another unit.')
    local_fromStorage_store.properties = book_fromState_store.properties
    const refreshed_fromServer_store = await openUnit(
      selection_fromInput_store,
      local_fromStorage_store,
    )
    const draft_fromStorage_store = local_fromStorage_store.draft
    const confirming_fromStorage_store =
      local_fromStorage_store.closing && draft_fromStorage_store
    if (
      saved_fromStorage_store &&
      draft_fromStorage_store &&
      !confirming_fromStorage_store &&
      draft_fromStorage_store.id !== refreshed_fromServer_store.draft?.id
    ) {
      await storage_fromInjection_store.setItem(
        storageKey(selection_fromInput_store) +
          ':preserved:' +
          encodeURIComponent(draft_fromStorage_store.id),
        saved_fromStorage_store,
      )
      await storage_fromInjection_store.setItem(
        key_fromSettings_store + ':preserved',
        'true',
      )
      update_fromStore_store({ legacy: true })
      await commit(refreshed_fromServer_store)
      return
    }
    if (local_fromStorage_store.pending.length || confirming_fromStorage_store) {
      await Promise.all(media(local_fromStorage_store).map(restore))
      local_fromStorage_store.history = refreshed_fromServer_store.history
      await commit(local_fromStorage_store)
      if (local_fromStorage_store.closing) fail(Error('Finish saving this report.'))
      else schedule(local_fromStorage_store)
      return
    }
    await commit(refreshed_fromServer_store)
  }
  async function load() {
    if (started_fromLoad_store) return
    started_fromLoad_store = true
    update_fromStore_store({ save: 'Loading' })
    try {
      const legacy_fromStorage_store =
        (await storage_fromInjection_store.getItem('patry-inspections-v1')) ??
        (await storage_fromInjection_store.getItem(key_fromSettings_store + ':preserved'))
      const selection_fromStorage_store =
        await storage_fromInjection_store.getItem(key_fromSettings_store)
      const properties_fromServer_store = await listProperties()
      const book_fromServer_store = {
        ...createVisitSlice().ledger,
        properties: properties_fromServer_store,
      }
      update_fromStore_store({ legacy: !!legacy_fromStorage_store })
      if (selection_fromStorage_store) {
        const selection_fromBook_store = schema.shape.selection
          .unwrap()
          .parse(JSON.parse(selection_fromStorage_store))
        if (
          properties_fromServer_store.some(
            (property_fromList_store) =>
              property_fromList_store.id === selection_fromBook_store.propertyId &&
              property_fromList_store.units[selection_fromBook_store.unit],
          )
        ) {
          await recover(selection_fromBook_store, book_fromServer_store)
          return
        }
      }
      update_fromStore_store({ ledger: book_fromServer_store, save: 'Synced', error: '' })
    } catch (error_fromLoad_store) {
      started_fromLoad_store = false
      update_fromStore_store({
        save: 'Unavailable',
        error:
          error_fromLoad_store instanceof Error
            ? error_fromLoad_store.message
            : 'Check storage and the server connection.',
      })
    }
  }
  async function action(
    run_fromInjection_store: (book_fromState_store: Ledger) => Promise<void>,
  ) {
    if (busy_fromAction_store) return false
    busy_fromAction_store = true
    try {
      await network_fromQueue_store
      const book_fromState_store = state_fromStore_store().ledger
      update_fromStore_store({ save: 'Syncing', error: '' })
      await run_fromInjection_store(book_fromState_store)
      return true
    } catch (error_fromAction_store) {
      fail(error_fromAction_store)
      return false
    } finally {
      busy_fromAction_store = false
    }
  }
  function select(selection_fromInput_store: Selection) {
    return action(async (book_fromState_store) => {
      await save(book_fromState_store)
      await recover(selection_fromInput_store, book_fromState_store)
    })
  }
  function start() {
    return action(async (book_fromState_store) => {
      const selection_fromBook_store = book_fromState_store.selection
      const type_fromUnit_store = nextVisit(book_fromState_store)
      if (
        !selection_fromBook_store ||
        !type_fromUnit_store ||
        book_fromState_store.pending.length
      )
        throw Error('Save pending changes first.')
      const tenancy_fromUnit_store = book_fromState_store.unit?.tenancies.find(
        (entry_fromList_store) =>
          entry_fromList_store.id === book_fromState_store.unit?.outgoingTenancyId,
      )
      const today_fromClock_store = new Date()
      const date_fromClock_store = new Date(
        today_fromClock_store.getTime() -
          today_fromClock_store.getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 10)
      const date_fromVisit_store =
        book_fromState_store.draft ||
        (type_fromUnit_store === 'Move-out' && tenancy_fromUnit_store?.moveOutDate)
          ? undefined
          : date_fromClock_store
      const id_fromServer_store = await startVisit(
        selection_fromBook_store,
        type_fromUnit_store,
        date_fromVisit_store,
      )
      const refreshed_fromServer_store = await openUnit(
        selection_fromBook_store,
        book_fromState_store,
      )
      if (
        refreshed_fromServer_store.draft?.tenancyId !== id_fromServer_store ||
        refreshed_fromServer_store.draft.type !== type_fromUnit_store
      )
        throw Error('Visit changed. Open this unit again.')
      await commit(refreshed_fromServer_store)
    })
  }
  function confirm(preview_fromReport_store?: {
    file: string
    fingerprint: string
    bytes: Uint8Array
  }) {
    return action(async (book_fromState_store) => {
      const draft_fromBook_store = book_fromState_store.draft
      if (
        !draft_fromBook_store ||
        book_fromState_store.pending.length ||
        draft_fromBook_store.composer ||
        unresolved(draft_fromBook_store).length ||
        media(book_fromState_store).some(
          (file_fromList_store) => !file_fromList_store.serverId,
        )
      )
        throw Error('Finish saving all notes and evidence first.')
      const pending_fromBook_store = book_fromState_store.pdf
      const pdf_fromReview_store =
        pending_fromBook_store ??
        (preview_fromReport_store && {
          file: preview_fromReport_store.file,
          fingerprint: preview_fromReport_store.fingerprint,
          locked: false,
        })
      if (!pdf_fromReview_store && !book_fromState_store.closing)
        throw Error('Preview the PDF before confirming.')
      const property_fromBook_store =
        book_fromState_store.properties.find(
          (entry_fromList_store) =>
            entry_fromList_store.id === draft_fromBook_store.propertyId,
        )?.name ?? draft_fromBook_store.propertyId
      if (
        pdf_fromReview_store &&
        (draft_fromBook_store.items.some(
          (item_fromList_store) =>
            (draft_fromBook_store.answers[item_fromList_store.id]?.condition.status ??
              'pending') === 'pending',
        ) ||
          reportFingerprint(
            draft_fromBook_store,
            book_fromState_store.originals,
            property_fromBook_store,
          ) !== pdf_fromReview_store.fingerprint)
      )
        throw Error('The inspection changed. Review it and preview the PDF again.')
      const remote_fromServer_store = pdf_fromReview_store
        ? await verifyReport(
            draft_fromBook_store,
            property_fromBook_store,
            pdf_fromReview_store.fingerprint,
          )
        : await checkVisit(draft_fromBook_store, book_fromState_store.baseline)
      if (remote_fromServer_store.status === 'final' && !book_fromState_store.closing)
        throw Error('This inspection has already been confirmed. Reopen the unit.')
      if (preview_fromReport_store && !pending_fromBook_store) {
        await keepPdf(preview_fromReport_store.bytes, preview_fromReport_store.file)
      } else if (pdf_fromReview_store && remote_fromServer_store.status !== 'final') {
        const file_fromStorage_store = await readFile(pdf_fromReview_store.file)
        if (!file_fromStorage_store)
          throw Error('The preview PDF is unavailable on this device.')
        releaseFile(file_fromStorage_store)
      }
      const closing_fromDraft_store = {
        ...book_fromState_store,
        closing: true,
        pdf: pdf_fromReview_store,
      }
      if (!book_fromState_store.closing) {
        await save(closing_fromDraft_store)
        update_fromStore_store({ ledger: closing_fromDraft_store })
      }
      if (remote_fromServer_store.status !== 'final')
        await finalizeVisit(remote_fromServer_store)
      if (pdf_fromReview_store && !pdf_fromReview_store.locked) {
        const locked_fromServer_store = {
          ...closing_fromDraft_store,
          pdf: { ...pdf_fromReview_store, locked: true },
        }
        update_fromStore_store({ ledger: locked_fromServer_store })
        await save(locked_fromServer_store)
      }
      if (pdf_fromReview_store && remote_fromServer_store.status !== 'final') {
        const final_fromServer_store = await verifyReport(
          draft_fromBook_store,
          property_fromBook_store,
          pdf_fromReview_store.fingerprint,
        )
        if (final_fromServer_store.status !== 'final')
          throw Error('Could not verify the inspection lock.')
      }
      if (draft_fromBook_store.type === 'Move-out')
        await saveCloseout(draft_fromBook_store)
      if (pdf_fromReview_store)
        await archiveReport(draft_fromBook_store, pdf_fromReview_store.file)
      await commit(await openUnit(draft_fromBook_store, closing_fromDraft_store))
      if (pdf_fromReview_store)
        await removePendingPdf(pdf_fromReview_store.file).catch(() => {})
    })
  }
  function reopenDraft() {
    return action(async (book_fromState_store) => {
      const draft_fromBook_store = book_fromState_store.draft
      const pdf_fromBook_store = book_fromState_store.pdf
      if (
        !book_fromState_store.closing ||
        !draft_fromBook_store ||
        !pdf_fromBook_store ||
        pdf_fromBook_store.locked
      )
        throw Error('This inspection cannot return to review.')
      const refreshed_fromServer_store = await openUnit(
        draft_fromBook_store,
        book_fromState_store,
      )
      if (refreshed_fromServer_store.draft?.id !== draft_fromBook_store.id)
        throw Error(
          'The draft is no longer open. Retry confirmation to finish saving the report.',
        )
      await commit(refreshed_fromServer_store)
      await removePendingPdf(pdf_fromBook_store.file).catch(() => {})
    })
  }
  function discard() {
    return action(async (book_fromState_store) => {
      const draft_fromBook_store = book_fromState_store.draft
      if (
        !draft_fromBook_store ||
        book_fromState_store.closing ||
        book_fromState_store.pending.some(
          (entry_fromList_store) => entry_fromList_store.feature === 'originals',
        )
      )
        throw Error('Cannot discard this visit.')
      await checkVisit(draft_fromBook_store, book_fromState_store.baseline)
      await discardVisit(draft_fromBook_store)
      await commit(
        await openUnit(draft_fromBook_store, {
          ...book_fromState_store,
          draft: null,
          pending: [],
        }),
      )
    })
  }
  function reviewObservation(
    visitId_fromInput_store: string,
    recordingId_fromInput_store: string,
    observationId_fromInput_store: string,
    decision_fromInput_store: 'accepted' | 'dismissed',
  ) {
    return action(async (book_fromState_store) => {
      const draft_fromBook_store = book_fromState_store.draft
      if (!draft_fromBook_store || draft_fromBook_store.id !== visitId_fromInput_store)
        throw Error('This draft changed. Reopen review before updating a suggestion.')
      if (
        book_fromState_store.closing ||
        draft_fromBook_store.status !== 'draft' ||
        book_fromState_store.pending.length ||
        draft_fromBook_store.composer
      )
        throw Error(
          'Save or cancel your draft note and sync changes before reviewing suggestions.',
        )
      review_fromRetry_store = {
        book: book_fromState_store,
        run: () =>
          reviewObservation(
            visitId_fromInput_store,
            recordingId_fromInput_store,
            observationId_fromInput_store,
            decision_fromInput_store,
          ),
      }
      const remote_fromServer_store = await checkVisit(
        draft_fromBook_store,
        book_fromState_store.baseline,
      )
      if (remote_fromServer_store.status !== 'draft')
        throw Error('This inspection is locked. Reopen the unit.')
      const clip_fromServer_store = remote_fromServer_store.clips.find(
        (clip_fromList_store) =>
          clip_fromList_store.serverId === recordingId_fromInput_store,
      )
      const existing_fromServer_store = remote_fromServer_store.agentOutput.find(
        (entry_fromList_store) =>
          entry_fromList_store.kind === 'observation' &&
          entry_fromList_store.clipId === clip_fromServer_store?.id &&
          entry_fromList_store.id === observationId_fromInput_store,
      )
      if (
        existing_fromServer_store?.kind === 'observation' &&
        !existing_fromServer_store.decision
      )
        await reviewObservationFromApi(
          visitPath(draft_fromBook_store),
          recordingId_fromInput_store,
          observationId_fromInput_store,
          decision_fromInput_store,
        )
      const refreshed_fromServer_store = await openUnit(
        draft_fromBook_store,
        book_fromState_store,
      )
      if (refreshed_fromServer_store.draft?.id !== visitId_fromInput_store)
        throw Error(
          'This draft changed while reviewing. Reopen review to see the latest record.',
        )
      await commit(refreshed_fromServer_store)
      review_fromRetry_store = undefined
      if (existing_fromServer_store?.kind !== 'observation')
        throw Error(
          'This suggestion was removed. Review now shows the latest inspection.',
        )
      if (
        existing_fromServer_store.decision &&
        existing_fromServer_store.decision !== decision_fromInput_store
      )
        throw Error(
          `Another inspector already ${existing_fromServer_store.decision} this suggestion. The saved decision is unchanged.`,
        )
    })
  }
  function cancelOriginal(photo_fromInput_store: Photo) {
    return action(async (book_fromState_store) => {
      const baseline_fromBook_store = book_fromState_store.baseline
      if (
        !baseline_fromBook_store ||
        photo_fromInput_store.inspectionId !== baseline_fromBook_store.id
      )
        throw Error('Original inspection unavailable.')
      const originals_fromServer_store = await listPhotos(
        visitPath(baseline_fromBook_store),
        photo_fromInput_store.itemId,
      )
      const next_fromServer_store = produce(
        book_fromState_store,
        (book_fromDraft_store) => {
          book_fromDraft_store.originals = [
            ...book_fromDraft_store.originals.filter(
              (item_fromList_store) =>
                item_fromList_store.itemId !== photo_fromInput_store.itemId,
            ),
            ...originals_fromServer_store.map((item_fromList_store) => ({
              ...item_fromList_store,
              inspectionId: baseline_fromBook_store.id,
            })),
          ]
          book_fromDraft_store.pending = book_fromDraft_store.pending.filter(
            (entry_fromList_store) =>
              entry_fromList_store.feature !== 'originals' ||
              entry_fromList_store.id !== photo_fromInput_store.id,
          )
        },
      )
      await commit(next_fromServer_store)
      schedule(next_fromServer_store)
    })
  }
  async function persist(id_fromInput_store: string) {
    const entry_fromStore_store = media(store_fromInjection_store.getState().ledger).find(
      (file_fromList_store) => file_fromList_store.id === id_fromInput_store,
    )
    if (!entry_fromStore_store?.temporary) return false
    const copy_fromEntry_store = { ...entry_fromStore_store }
    await transfer(copy_fromEntry_store)
    await change((book_fromDraft_store) => {
      const item_fromList_store = media(book_fromDraft_store).find(
        (file_fromList_store) => file_fromList_store.id === id_fromInput_store,
      )
      if (item_fromList_store) {
        item_fromList_store.state = copy_fromEntry_store.state
        item_fromList_store.temporary = copy_fromEntry_store.temporary
      }
    })
    return copy_fromEntry_store.state === 'saved'
  }
  async function retry() {
    if (review_fromRetry_store?.book === state_fromStore_store().ledger) {
      await review_fromRetry_store.run()
      return
    }
    if (state_fromStore_store().ledger.closing) {
      await confirm()
      return
    }
    const failed_fromStore_store = media(
      store_fromInjection_store.getState().ledger,
    ).filter((file_fromList_store) => file_fromList_store.state === 'failed')
    await change(() => {})
    for (const file_fromList_store of failed_fromStore_store)
      await persist(file_fromList_store.id)
  }
  return {
    load,
    change,
    persist,
    retry,
    start,
    select,
    confirm,
    reopenDraft,
    discard,
    reviewObservation,
    cancelOriginal,
  }
}
export const journal_fromDevice_store = createJournal(appStore, AsyncStorage)

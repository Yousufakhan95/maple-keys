import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  usePathname,
  useRouter,
} from 'expo-router'
import type { ReactNode } from 'react'
import { useCallback } from 'react'
import { View } from 'react-native'
import { useStore } from 'zustand'

import { Button, Copy, MotionPreference, Screen, ui, useTypography } from '@/shared/ui'
import { appStore } from '@/store/app-store'

import { journal_fromDevice_store as journal, media } from './storage'
import type { Visit } from './visit-slice'
export function uid() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}
export function useBook(
  store_fromInjection_component = appStore,
  writer_fromInjection_component = journal,
) {
  const book_fromStore_component = useStore(
    store_fromInjection_component,
    (state_fromStore_component) => state_fromStore_component.ledger,
  )
  const save_fromStore_component = useStore(
    store_fromInjection_component,
    (state_fromStore_component) => state_fromStore_component.save,
  )
  const inputs_fromStore_component = useStore(
    store_fromInjection_component,
    (state_fromStore_component) => state_fromStore_component.inputs,
  )
  const error_fromStore_component = useStore(
    store_fromInjection_component,
    (state_fromStore_component) => state_fromStore_component.error,
  )
  const legacy_fromStore_component = useStore(
    store_fromInjection_component,
    (state_fromStore_component) => state_fromStore_component.legacy,
  )
  const files_fromBook_component = media(book_fromStore_component)
  const status_calculateSave_component =
    save_fromStore_component === 'Saved on device'
      ? files_fromBook_component.some(
          (file_fromList_component) => file_fromList_component.state === 'failed',
        )
        ? 'Save failed'
        : files_fromBook_component.some(
              (file_fromList_component) => file_fromList_component.state === 'saving',
            )
          ? 'Saving'
          : save_fromStore_component
      : save_fromStore_component
  function edit(
    change_fromInjection_component: (visit_fromDraft_component: Visit) => void,
  ) {
    return writer_fromInjection_component.change((ledger_fromDraft_component) => {
      if (ledger_fromDraft_component.draft)
        change_fromInjection_component(ledger_fromDraft_component.draft)
    })
  }
  return {
    ...writer_fromInjection_component,
    error: error_fromStore_component,
    legacy: legacy_fromStore_component,
    book: book_fromStore_component,
    inputs: inputs_fromStore_component,
    status: status_calculateSave_component,
    edit,
    currentDraft: () => store_fromInjection_component.getState().ledger.draft,
    setInputs: (choice_fromInput_component: typeof inputs_fromStore_component) => {
      store_fromInjection_component.setState({ inputs: choice_fromInput_component })
    },
  }
}
export function useRecord() {
  const { book: book_fromHook_component } = useBook()
  const { history: history_fromRoute_component } = useLocalSearchParams<{
    history?: string
  }>()
  const path_fromRoute_component = usePathname()
  const snapshot_fromBook_component =
    path_fromRoute_component === '/report'
      ? book_fromHook_component.history.find(
          (entry_fromList_component) =>
            entry_fromList_component.visit.id === history_fromRoute_component,
        )
      : undefined
  const visit_fromBook_component =
    path_fromRoute_component === '/unit'
      ? book_fromHook_component.baseline
      : (snapshot_fromBook_component?.visit ?? book_fromHook_component.draft)
  if (!visit_fromBook_component) throw Error('No visit selected')
  return {
    visit: visit_fromBook_component,
    originals:
      snapshot_fromBook_component?.originals ?? book_fromHook_component.originals,
    confirmed: snapshot_fromBook_component?.confirmed,
    compare:
      visit_fromBook_component.type === 'Move-out' &&
      visit_fromBook_component.baseline?.tenancyId === visit_fromBook_component.tenancyId,
  }
}
export function Workspace({
  children: children_fromProps_component,
  page: page_fromProps_component,
}: {
  children: ReactNode
  page: 'directory' | 'unit' | 'draft' | 'report'
}) {
  const ready_fromFonts_component = useTypography()
  const router_fromHook_component = useRouter()
  const {
    book: book_fromHook_component,
    status: status_fromHook_component,
    load: load_fromHook_component,
    error: error_fromHook_component,
    retry: retry_fromHook_component,
    reopenDraft: reopenDraft_fromHook_component,
  } = useBook()
  const { history: history_fromRoute_component, draft: draft_fromRoute_component } =
    useLocalSearchParams<{ history?: string; draft?: string }>()
  useFocusEffect(
    useCallback(() => {
      void load_fromHook_component()
    }, [load_fromHook_component]),
  )
  if (!ready_fromFonts_component || status_fromHook_component === 'Loading')
    return (
      <Screen>
        <Copy>Loading properties…</Copy>
      </Screen>
    )
  if (status_fromHook_component === 'Unavailable')
    return (
      <Screen>
        <Copy>Records unavailable. {error_fromHook_component}</Copy>
        <Button title="Retry" onPress={() => void load_fromHook_component()} />
      </Screen>
    )
  if (
    book_fromHook_component.closing &&
    book_fromHook_component.draft &&
    page_fromProps_component !== 'directory'
  ) {
    return (
      <Screen>
        <Copy kind="title">
          {book_fromHook_component.pdf?.locked
            ? 'Inspection saved · PDF pending'
            : 'Finishing report'}
        </Copy>
        <Copy>
          Tenancy {book_fromHook_component.draft.tenancyId} · Keep this device until the
          report finishes saving.
        </Copy>
        {status_fromHook_component === 'Save failed' ? (
          <>
            <Copy>{error_fromHook_component}</Copy>
            <Button
              title={
                book_fromHook_component.pdf?.locked
                  ? 'Retry PDF upload'
                  : 'Retry confirmation'
              }
              onPress={() => void retry_fromHook_component()}
            />
            {book_fromHook_component.pdf && !book_fromHook_component.pdf.locked && (
              <Button
                title="Return to review"
                onPress={() => {
                  void reopenDraft_fromHook_component().then(
                    (opened_fromServer_component) => {
                      if (opened_fromServer_component)
                        router_fromHook_component.replace('/review')
                    },
                  )
                }}
              />
            )}
          </>
        ) : (
          <Copy>Syncing…</Copy>
        )}
      </Screen>
    )
  }
  if (page_fromProps_component !== 'directory' && !book_fromHook_component.selection)
    return <Redirect href="/" />
  if (
    page_fromProps_component === 'report' &&
    !history_fromRoute_component &&
    !book_fromHook_component.draft &&
    draft_fromRoute_component &&
    book_fromHook_component.history.some(
      (entry_fromList_component) =>
        entry_fromList_component.visit.id === draft_fromRoute_component,
    )
  )
    return (
      <Redirect
        href={{
          pathname: '/report',
          params: { history: draft_fromRoute_component },
        }}
      />
    )
  if (
    (page_fromProps_component === 'draft' && !book_fromHook_component.draft) ||
    (page_fromProps_component === 'report' &&
      !(history_fromRoute_component
        ? book_fromHook_component.history.some(
            (entry_fromList_component) =>
              entry_fromList_component.visit.id === history_fromRoute_component,
          )
        : book_fromHook_component.draft))
  )
    return <Redirect href="/unit" />
  return <MotionPreference>{children_fromProps_component}</MotionPreference>
}
export function SaveStatus({
  inverse: inverse_fromProps_component = false,
  draft: draft_fromProps_component = false,
}: {
  inverse?: boolean
  draft?: boolean
}) {
  const {
    status: status_fromHook_component,
    retry: retry_fromHook_component,
    error: error_fromHook_component,
  } = useBook()
  return status_fromHook_component === 'Save failed' ? (
    <View>
      <Copy inverse={inverse_fromProps_component} kind="caption">
        {error_fromHook_component}
      </Copy>
      <Button
        title="△ Save failed · Retry"
        onPress={() => void retry_fromHook_component()}
      />
    </View>
  ) : (
    <Copy inverse={inverse_fromProps_component} kind="caption">
      {status_fromHook_component === 'Synced'
        ? '✓ Synced'
        : status_fromHook_component === 'Syncing'
          ? 'Syncing…'
          : status_fromHook_component === 'Saving'
            ? '○ Saving'
            : draft_fromProps_component
              ? 'Draft saved on device'
              : '✓ Saved on device'}
    </Copy>
  )
}
export function Header({
  back: back_fromProps_component,
  label: label_fromProps_component,
}: {
  back: '/' | '/unit' | '/review' | '/walkthrough'
  label: string
}) {
  const router_fromHook_component = useRouter()
  return (
    <View style={ui.row}>
      <Button
        link
        title="‹ Back"
        onPress={() => {
          router_fromHook_component.replace(back_fromProps_component)
        }}
      />
      <Copy kind="label">{label_fromProps_component}</Copy>
    </View>
  )
}
export function progress(visit_fromInput_store: Visit) {
  return visit_fromInput_store.items.filter(
    (item_fromList_store) =>
      (visit_fromInput_store.answers[item_fromList_store.id]?.condition.status ??
        'pending') !== 'pending',
  ).length
}

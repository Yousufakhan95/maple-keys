import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { RecordingReview } from '@/features/recording/review'
import { SaveStatus, useBook, useRecord } from '@/features/visit'
import { Button, Copy, ui } from '@/shared/ui'

import { ItemEditor, RoomList } from './checklist'
import { outstanding } from './outstanding'
export function Review() {
  const {
    visit: visit_fromHook_component,
    compare: compare_fromHook_component,
    originals: originals_fromHook_component,
  } = useRecord()
  const { edit: edit_fromHook_component } = useBook()
  const [open_fromState_component, setOpen_fromState_component] = useState(false)
  const [reviewMode_fromState_component, setReviewMode_fromState_component] = useState<
    'attention' | 'all'
  >('attention')
  const work_fromVisit_component = outstanding(
    visit_fromHook_component,
    originals_fromHook_component,
  )
  const reviewItems_calculateList_component = visit_fromHook_component.items.filter(
    (item_fromList_component) =>
      work_fromVisit_component.affected.has(item_fromList_component.id),
  )
  function openItem(id_fromInput_component: number) {
    void edit_fromHook_component((draft_fromStore_component) => {
      draft_fromStore_component.selected = id_fromInput_component
    })
    setOpen_fromState_component(true)
  }
  return (
    <>
      <View style={ui.stack}>
        <Copy kind="label">
          Unit {visit_fromHook_component.unit} · {visit_fromHook_component.type}
        </Copy>
        <Copy kind="title">Review</Copy>
        <Copy>
          {visit_fromHook_component.items.length - work_fromVisit_component.pending} of{' '}
          {visit_fromHook_component.items.length} reviewed ·{' '}
          {work_fromVisit_component.pending} pending
        </Copy>
        {compare_fromHook_component &&
          (work_fromVisit_component.worse > 0 ||
            work_fromVisit_component.decisions > 0) && (
            <Copy kind="caption">
              {work_fromVisit_component.worse} worse ·{' '}
              {work_fromVisit_component.decisions}{' '}
              {work_fromVisit_component.decisions === 1
                ? 'unresolved decision'
                : 'unresolved decisions'}
            </Copy>
          )}
        <SaveStatus />
      </View>
      {reviewItems_calculateList_component.length > 0 && (
        <View style={ui.stack}>
          <Button
            link
            title={
              reviewMode_fromState_component === 'attention'
                ? 'Show all checklist items'
                : 'Show items needing attention'
            }
            onPress={() => {
              setReviewMode_fromState_component(
                reviewMode_fromState_component === 'attention' ? 'all' : 'attention',
              )
            }}
          />
          {reviewMode_fromState_component === 'attention' && (
            <Copy kind="heading">
              Needs attention · {reviewItems_calculateList_component.length}
            </Copy>
          )}
          {reviewMode_fromState_component === 'attention' &&
            reviewItems_calculateList_component.map((item_fromList_component) => (
              <Button
                key={item_fromList_component.id}
                title={[
                  item_fromList_component.room,
                  item_fromList_component.name,
                  ...(work_fromVisit_component.affected.get(item_fromList_component.id) ??
                    []),
                ].join(' · ')}
                onPress={() => {
                  openItem(item_fromList_component.id)
                }}
              />
            ))}
        </View>
      )}
      {work_fromVisit_component.clips > 0 && (
        <Copy kind="caption">
          {work_fromVisit_component.clips}{' '}
          {work_fromVisit_component.clips === 1
            ? 'unsaved recording'
            : 'unsaved recordings'}
          . Check Recordings below.
        </Copy>
      )}
      <RecordingReview />
      {(reviewMode_fromState_component === 'all' ||
        reviewItems_calculateList_component.length === 0) && (
        <RoomList
          onSelect={(item_fromInput_component) => {
            openItem(item_fromInput_component.id)
          }}
        />
      )}
      {open_fromState_component && (
        <ItemEditor
          review
          close={() => {
            setOpen_fromState_component(false)
          }}
        />
      )}
    </>
  )
}
export function PreviewAction() {
  const { visit: visit_fromHook_component } = useRecord()
  const router_fromHook_component = useRouter()
  return (
    <Button
      primary
      title="Preview report"
      onPress={() => {
        router_fromHook_component.replace({
          pathname: '/report',
          params: { draft: visit_fromHook_component.id },
        })
      }}
    />
  )
}

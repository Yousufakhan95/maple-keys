import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useRef, useState } from 'react'
import type { ScrollViewInstance } from 'react-native'
import { ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { ItemEditor, RoomList } from '@/features/checklist'
import { Composer, useNotes } from '@/features/notes'
import { originalItem, progress, SaveStatus, useBook, useRecord } from '@/features/visit'
import { Button, clock, Copy, Sheet, Tap, ui } from '@/shared/ui'

import type { Inputs } from './contract'
import { liveNotes_fromConfig_api } from './listener'
import { LiveNotes } from './live-notes'
import { clipLabel } from './playback'
import { Preview } from './preview'
import { useSession } from './session'
import { live_fromConfig_api } from './stream'
function inputLabel(
  inputs_fromBook_component: Inputs,
  muted_fromFrame_component: boolean,
) {
  if (inputs_fromBook_component.sample)
    return muted_fromFrame_component ? 'Replay · Muted' : 'Replay'
  if (!inputs_fromBook_component.camera)
    return inputs_fromBook_component.microphone ? 'Audio only' : 'Notes only'
  if (!inputs_fromBook_component.microphone) return 'Silent video'
  return muted_fromFrame_component ? 'Muted' : null
}

function Control({
  title: title_fromProps_component,
  onPress: press_fromProps_component,
  disabled: disabled_fromProps_component = false,
  label: label_fromProps_component,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  label?: string
}) {
  return (
    <Tap
      flex
      label={label_fromProps_component}
      onPress={press_fromProps_component}
      disabled={disabled_fromProps_component}
    >
      <Copy kind="status" inverse center>
        {title_fromProps_component}
      </Copy>
    </Tap>
  )
}
function Finish({ close: close_fromProps_component }: { close: () => void }) {
  const { visit: visit_fromHook_component } = useRecord()
  const { edit: edit_fromHook_component } = useBook()
  const router_fromHook_component = useRouter()
  const [showRemaining_fromState_component, setShowRemaining_fromState_component] =
    useState(false)
  const clips_fromVisit_component = visit_fromHook_component.clips
  const remaining_calculateList_component = visit_fromHook_component.items.filter(
    (item_fromList_component) =>
      visit_fromHook_component.answers[item_fromList_component.id]?.condition.status ===
      'pending',
  )
  return (
    <Sheet title="End walkthrough" close={close_fromProps_component}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Copy>
          {remaining_calculateList_component.length} left ·{' '}
          {clips_fromVisit_component.length}{' '}
          {clips_fromVisit_component.length === 1 ? 'clip' : 'clips'}
        </Copy>
        <SaveStatus />
      </View>
      {clips_fromVisit_component.map(
        (clip_fromList_component, index_fromList_component) =>
          clip_fromList_component.state !== 'saved' && (
            <Copy key={clip_fromList_component.id} kind="caption">
              Clip {index_fromList_component + 1} · {clipLabel(clip_fromList_component)}
            </Copy>
          ),
      )}
      {visit_fromHook_component.composer && (
        <Copy>Finish your draft note before confirming.</Copy>
      )}
      <Button
        primary
        title="Continue to review"
        onPress={() => {
          router_fromHook_component.replace('/review')
        }}
      />
      <Button
        link
        title="Back to unit"
        onPress={() => {
          router_fromHook_component.replace('/unit')
        }}
      />
      {remaining_calculateList_component.length > 0 && (
        <Tap
          onPress={() => {
            setShowRemaining_fromState_component(!showRemaining_fromState_component)
          }}
        >
          <View
            style={[
              ui.row,
              {
                justifyContent: 'space-between',
                borderTopWidth: 1,
                borderColor: '#E2E2E2',
                paddingTop: 12,
              },
            ]}
          >
            <Copy kind="strong">Remaining items</Copy>
            <Copy kind="room">{showRemaining_fromState_component ? '−' : '+'}</Copy>
          </View>
        </Tap>
      )}
      {showRemaining_fromState_component &&
        remaining_calculateList_component.map((item_fromList_component) => (
          <Tap
            key={item_fromList_component.id}
            onPress={() => {
              void edit_fromHook_component((visit_fromDraft_component) => {
                visit_fromDraft_component.selected = item_fromList_component.id
              })
              close_fromProps_component()
            }}
          >
            <Copy>
              {item_fromList_component.room} · {item_fromList_component.name}
            </Copy>
          </Tap>
        ))}
    </Sheet>
  )
}
export function Capture() {
  const { visit: visit_fromHook_component } = useRecord()
  const {
    inputs: inputs_fromHook_component,
    edit: edit_fromHook_component,
    status: status_fromHook_component,
  } = useBook()
  const { session: session_fromHook_component, frame: frame_fromHook_component } =
    useSession()
  const notes_fromHook_component = useNotes()
  const checklistScroll_fromRef_component = useRef<ScrollViewInstance>(null)
  const [sheet_fromState_component, setSheet_fromState_component] = useState<
    'rooms' | 'item' | 'end' | null
  >(null)
  const item_fromVisit_component = originalItem(
    visit_fromHook_component,
    visit_fromHook_component.selected,
  )
  const itemIndex_fromVisit_component = visit_fromHook_component.items.findIndex(
    (item_fromList_component) =>
      item_fromList_component.id === visit_fromHook_component.selected,
  )
  const condition_fromVisit_component =
    visit_fromHook_component.answers[visit_fromHook_component.selected]?.condition
  const nextItem_fromVisit_component =
    visit_fromHook_component.items[itemIndex_fromVisit_component + 1]
  const phase_fromFrame_component = frame_fromHook_component.phase
  const recording_calculatePhase_component = ['Recording', 'Starting'].includes(
    phase_fromFrame_component,
  )
  const busy_calculatePhase_component = ['Saving', 'Taking photo', 'Starting'].includes(
    phase_fromFrame_component,
  )
  const enabled_calculateInput_component =
    inputs_fromHook_component.camera || inputs_fromHook_component.microphone
  const mode_calculateInput_component =
    enabled_calculateInput_component && !frame_fromHook_component.ready
      ? 'Not ready'
      : inputLabel(inputs_fromHook_component, frame_fromHook_component.muted)
  const latest_fromVisit_component = visit_fromHook_component.clips.at(-1)
  const recordAction_calculatePhase_component = recording_calculatePhase_component
    ? 'Pause'
    : phase_fromFrame_component === 'Paused'
      ? 'Resume'
      : 'Record'
  const disabled_calculateInput_component =
    busy_calculatePhase_component || !frame_fromHook_component.ready
  const reviewed_fromVisit_component = progress(visit_fromHook_component)
  const panel_fromDesign_component = {
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0,0,0,0.86)',
  }
  const primary_fromDesign_component = {
    ...ui.row,
    minHeight: 56,
    borderRadius: 12,
    justifyContent: 'center' as const,
    gap: 8,
  }
  function closeSheet() {
    setSheet_fromState_component(null)
  }
  async function endVisit() {
    if (await session_fromHook_component.control('end', item_fromVisit_component.id))
      setSheet_fromState_component('end')
  }
  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar style="light" />
      {enabled_calculateInput_component && (
        <Preview
          key={String(frame_fromHook_component.muted)}
          inputs={inputs_fromHook_component}
          muted={frame_fromHook_component.muted}
          ready={session_fromHook_component.ready}
          error={session_fromHook_component.error}
        />
      )}
      <SafeAreaView style={ui.fill}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[panel_fromDesign_component, { paddingTop: 10, paddingBottom: 4 }]}
          >
            <Tap
              onPress={() => {
                setSheet_fromState_component('item')
              }}
            >
              <View
                style={[
                  ui.current,
                  { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14 },
                ]}
              >
                <View style={[ui.row, { gap: 8 }]}>
                  <View style={ui.fill}>
                    <Copy kind="status">
                      Step {itemIndex_fromVisit_component + 1}/
                      {visit_fromHook_component.items.length} ·{' '}
                      {item_fromVisit_component.room}
                    </Copy>
                    <Copy kind="room">{item_fromVisit_component.name}</Copy>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 9,
                      borderRadius: 10,
                      backgroundColor: '#105746',
                    }}
                  >
                    <Copy kind="status" inverse>
                      {condition_fromVisit_component?.status === 'rated'
                        ? '✓ ' + String(condition_fromVisit_component.rating) + '/5'
                        : condition_fromVisit_component?.status === 'unchecked'
                          ? 'Not checked'
                          : 'Rate'}{' '}
                      ›
                    </Copy>
                  </View>
                </View>
              </View>
            </Tap>
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Tap
                onPress={() => {
                  setSheet_fromState_component('rooms')
                }}
              >
                <Copy inverse kind="status">
                  Checklist
                </Copy>
              </Tap>
              {status_fromHook_component === 'Synced' ? (
                <Copy inverse kind="caption">
                  {reviewed_fromVisit_component} reviewed
                </Copy>
              ) : (
                status_fromHook_component !== 'Save failed' && <SaveStatus inverse />
              )}
              {nextItem_fromVisit_component && (
                <Tap
                  label="Next item"
                  disabled={busy_calculatePhase_component}
                  onPress={() => {
                    void edit_fromHook_component((draft_fromStore_component) => {
                      draft_fromStore_component.selected = nextItem_fromVisit_component.id
                    })
                  }}
                >
                  <Copy inverse kind="status">
                    Next ›
                  </Copy>
                </Tap>
              )}
            </View>
            {status_fromHook_component === 'Save failed' && <SaveStatus inverse />}
          </View>
          {liveNotes_fromConfig_api &&
            (!live_fromConfig_api || inputs_fromHook_component.pairingCode) &&
            frame_fromHook_component.moment && (
              <LiveNotes
                key={frame_fromHook_component.moment.clipId}
                clipId={frame_fromHook_component.moment.clipId}
                listening={
                  inputs_fromHook_component.microphone && !frame_fromHook_component.muted
                }
                viewRequest={frame_fromHook_component.viewRequest}
                dismissView={session_fromHook_component.dismissView}
                requestPhoto={(itemId_fromInput_component) => {
                  void session_fromHook_component.control(
                    'photo',
                    itemId_fromInput_component,
                  )
                }}
              />
            )}
          <View
            style={[
              panel_fromDesign_component,
              {
                paddingBottom: 2,
                paddingTop: 10,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
                gap: 4,
              },
            ]}
          >
            {recording_calculatePhase_component &&
              frame_fromHook_component.assistant &&
              !frame_fromHook_component.notesUnavailable && (
                <Copy inverse kind="caption" center>
                  {frame_fromHook_component.assistant}
                </Copy>
              )}
            {frame_fromHook_component.message ||
            (recording_calculatePhase_component &&
              frame_fromHook_component.notesUnavailable) ? (
              <View accessibilityLiveRegion="polite">
                <Copy inverse kind="caption" center>
                  {frame_fromHook_component.message ||
                    'Live notes unavailable. Recording continues.'}
                </Copy>
              </View>
            ) : null}
            {(phase_fromFrame_component !== 'Stopped' ||
              mode_calculateInput_component) && (
              <View style={[ui.row, { justifyContent: 'center', paddingBottom: 4 }]}>
                {phase_fromFrame_component !== 'Stopped' && (
                  <Copy inverse kind="status">
                    {phase_fromFrame_component}
                    {frame_fromHook_component.moment
                      ? ' · ' + clock(frame_fromHook_component.moment.offset)
                      : phase_fromFrame_component === 'Paused'
                        ? ' · ' + clock(latest_fromVisit_component?.duration ?? 0)
                        : ''}
                  </Copy>
                )}
                {mode_calculateInput_component && (
                  <Copy inverse kind="caption">
                    {mode_calculateInput_component}
                  </Copy>
                )}
              </View>
            )}
            {enabled_calculateInput_component && (
              <View style={ui.row}>
                {inputs_fromHook_component.camera && (
                  <Tap
                    label="Take photo"
                    disabled={disabled_calculateInput_component}
                    onPress={() =>
                      void session_fromHook_component.control(
                        'photo',
                        item_fromVisit_component.id,
                      )
                    }
                  >
                    <View
                      style={[
                        primary_fromDesign_component,
                        {
                          minWidth: 92,
                          paddingHorizontal: 10,
                          backgroundColor: 'white',
                          borderColor: '#737373',
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 21,
                          height: 16,
                          borderRadius: 4,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderColor: '#141414',
                          borderWidth: 2,
                        }}
                      >
                        <View
                          style={{
                            position: 'absolute',
                            top: -5,
                            width: 9,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: '#141414',
                          }}
                        />
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: '#141414',
                          }}
                        />
                      </View>
                      <Copy kind="strong">Photo</Copy>
                    </View>
                  </Tap>
                )}
                <Tap
                  flex
                  label={
                    recordAction_calculatePhase_component === 'Record'
                      ? 'Record'
                      : recordAction_calculatePhase_component + ' recording'
                  }
                  disabled={disabled_calculateInput_component}
                  onPress={() => {
                    if (recording_calculatePhase_component)
                      void session_fromHook_component.control(
                        'pause',
                        item_fromVisit_component.id,
                      )
                    else session_fromHook_component.start()
                  }}
                >
                  <View
                    style={[primary_fromDesign_component, { backgroundColor: '#A71919' }]}
                  >
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        ...(recording_calculatePhase_component
                          ? {
                              borderColor: 'white',
                              borderLeftWidth: 4,
                              borderRightWidth: 4,
                            }
                          : { borderRadius: 6, backgroundColor: 'white' }),
                      }}
                    />
                    <Copy kind="strong" inverse>
                      {recordAction_calculatePhase_component}
                    </Copy>
                  </View>
                </Tap>
              </View>
            )}
            <View style={[ui.row, { gap: 4 }]}>
              <Control
                title={notes_fromHook_component.draft ? 'Resume note' : 'Note'}
                onPress={() => {
                  notes_fromHook_component.open(
                    item_fromVisit_component.id,
                    frame_fromHook_component.moment,
                  )
                }}
              />
              {inputs_fromHook_component.microphone &&
                inputs_fromHook_component.camera && (
                  <Control
                    title={frame_fromHook_component.muted ? 'Unmute' : 'Mute'}
                    disabled={disabled_calculateInput_component}
                    onPress={() =>
                      void session_fromHook_component.control(
                        'mute',
                        item_fromVisit_component.id,
                      )
                    }
                  />
                )}
              {recording_calculatePhase_component && (
                <Control
                  title="Bookmark"
                  label="Bookmark this moment"
                  onPress={() => {
                    session_fromHook_component.bookmark(item_fromVisit_component.id)
                  }}
                />
              )}
              <Control
                title="End"
                label="End walkthrough"
                disabled={
                  busy_calculatePhase_component &&
                  phase_fromFrame_component !== 'Starting'
                }
                onPress={() => void endVisit()}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
      {sheet_fromState_component === 'rooms' && (
        <Sheet
          title={
            'Checklist · ' +
            String(reviewed_fromVisit_component) +
            '/' +
            String(visit_fromHook_component.items.length)
          }
          close={closeSheet}
          scrollRef={checklistScroll_fromRef_component}
        >
          <RoomList
            onCurrentRoomLayout={(offset_fromRoom_component) => {
              checklistScroll_fromRef_component.current?.scrollTo({
                y: offset_fromRoom_component,
                animated: false,
              })
            }}
            onSelect={(item_fromInput_component) => {
              void edit_fromHook_component((draft_fromStore_component) => {
                draft_fromStore_component.selected = item_fromInput_component.id
              })
              setSheet_fromState_component('item')
            }}
          />
        </Sheet>
      )}
      {sheet_fromState_component === 'item' && (
        <ItemEditor close={closeSheet} moment={frame_fromHook_component.moment} />
      )}
      {sheet_fromState_component === 'end' && <Finish close={closeSheet} />}
      {notes_fromHook_component.visible && (
        <Composer close={notes_fromHook_component.close} />
      )}
    </View>
  )
}

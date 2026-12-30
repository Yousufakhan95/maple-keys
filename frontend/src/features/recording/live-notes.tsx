import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import type { LiveNote } from '@/features/visit'
import { useBook, useRecord } from '@/features/visit'
import { Button, clock, Copy, Field, Sheet, Tap, ui } from '@/shared/ui'

import { activeProposal, resolveProposal } from './proposals'

function NoteCard({
  note: note_fromProps_component,
  clipId: clipId_fromProps_component,
  editing: editing_fromProps_component,
  requestPhoto: requestPhoto_fromProps_component,
}: {
  note: LiveNote
  clipId: string
  editing?: (active_fromCard_component: boolean) => void
  requestPhoto: (itemId_fromInput_component: LiveNote['itemId']) => void
}) {
  const { visit: visit_fromHook_component } = useRecord()
  const { edit: edit_fromHook_component } = useBook()
  const [text_fromState_component, setText_fromState_component] = useState<string | null>(
    null,
  )
  const item_fromVisit_component = visit_fromHook_component.items.find(
    (item_fromList_component) =>
      item_fromList_component.id === note_fromProps_component.itemId,
  )
  function resolveNote(accept_fromInput_component: boolean) {
    let photoItem_fromDraft_component: LiveNote['itemId'] | undefined
    void edit_fromHook_component((draft_fromBook_component) => {
      const clip_fromDraft_component = draft_fromBook_component.clips.find(
        (entry_fromList_component) =>
          entry_fromList_component.id === clipId_fromProps_component,
      )
      if (clip_fromDraft_component)
        photoItem_fromDraft_component = resolveProposal(
          draft_fromBook_component,
          clip_fromDraft_component,
          note_fromProps_component,
          accept_fromInput_component,
          text_fromState_component?.trim(),
        )
          ? note_fromProps_component.itemId
          : undefined
    }).then(() => {
      if (photoItem_fromDraft_component !== undefined)
        requestPhoto_fromProps_component(photoItem_fromDraft_component)
    })
    editing_fromProps_component?.(false)
  }
  if (!item_fromVisit_component) return null
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: '#F6FBF8',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#C8E6D9',
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 4,
        gap: 4,
      }}
    >
      <View style={ui.row}>
        <Text
          style={{
            fontFamily: 'Strong',
            fontSize: 12,
            letterSpacing: 1,
            color: '#19624F',
          }}
        >
          {note_fromProps_component.provider ?? 'AI'} ·{' '}
          {clock(note_fromProps_component.timeMs / 1000)}
        </Text>
        <View style={ui.fill} />
        <Copy kind="caption">
          {note_fromProps_component.rating
            ? 'Suggested ' + String(note_fromProps_component.rating) + '/5'
            : note_fromProps_component.unchecked
              ? 'Unchecked'
              : 'For review'}
        </Copy>
      </View>
      <Copy kind="strong">
        {item_fromVisit_component.room} · {item_fromVisit_component.name}
      </Copy>
      {text_fromState_component === null ? (
        <Text
          style={{
            fontFamily: 'Figtree',
            fontSize: 16,
            lineHeight: 21,
            color: '#172520',
          }}
        >
          {note_fromProps_component.content}
        </Text>
      ) : (
        <Field
          accessibilityLabel="Edit AI note"
          autoFocus
          multiline
          value={text_fromState_component}
          onChangeText={setText_fromState_component}
        />
      )}
      <View
        style={{ ...ui.row, borderTopWidth: 1, borderColor: '#D6E4DC', marginTop: 5 }}
      >
        <Tap
          disabled={text_fromState_component?.trim() === ''}
          onPress={() => {
            resolveNote(true)
          }}
        >
          <View
            style={{
              backgroundColor: '#105746',
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 10,
            }}
          >
            <Copy kind="status" center inverse>
              Accept
            </Copy>
          </View>
        </Tap>
        <Tap
          flex
          onPress={() => {
            editing_fromProps_component?.(text_fromState_component === null)
            setText_fromState_component(
              text_fromState_component === null ? note_fromProps_component.content : null,
            )
          }}
        >
          <Copy kind="status" center>
            {text_fromState_component === null ? 'Edit' : 'Cancel'}
          </Copy>
        </Tap>
        <Tap
          flex
          onPress={() => {
            resolveNote(false)
          }}
        >
          <Copy kind="status" center>
            Reject
          </Copy>
        </Tap>
      </View>
    </View>
  )
}
export function LiveNotes({
  clipId: clipId_fromProps_component,
  listening: listening_fromProps_component,
  viewRequest: viewRequest_fromProps_component,
  dismissView: dismissView_fromProps_component,
  requestPhoto: requestPhoto_fromProps_component,
}: {
  clipId: string
  listening: boolean
  viewRequest: { subject: string; prompt: string } | null
  dismissView: () => void
  requestPhoto: (itemId_fromInput_component: LiveNote['itemId']) => void
}) {
  const { visit: visit_fromHook_component } = useRecord()
  const [open_fromState_component, setOpen_fromState_component] = useState(false)
  const clip_fromVisit_component = visit_fromHook_component.clips.find(
    (clip_fromList_component) =>
      clip_fromList_component.id === clipId_fromProps_component,
  )
  const notes_fromClip_component = clip_fromVisit_component?.liveNotes ?? []
  const [editing_fromState_component, setEditing_fromState_component] = useState(false)
  const cameraPrompt_fromSession_component =
    editing_fromState_component || open_fromState_component
      ? null
      : viewRequest_fromProps_component
  const next_fromClip_component = activeProposal(clip_fromVisit_component)
  return (
    <View style={{ flexGrow: 1, padding: 12, gap: 10, alignItems: 'center' }}>
      {listening_fromProps_component && (
        <Pressable
          accessibilityRole="button"
          disabled={editing_fromState_component}
          onPress={() => {
            setOpen_fromState_component(true)
          }}
          style={{
            alignSelf: 'flex-end',
            borderRadius: 20,
            paddingVertical: 9,
            paddingHorizontal: 14,
            backgroundColor: 'rgba(12,43,35,0.93)',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <View
            style={{ backgroundColor: '#8FEDBE', width: 8, height: 8, borderRadius: 4 }}
          />
          <Copy inverse kind="status">
            AI notes · {notes_fromClip_component.length}
          </Copy>
        </Pressable>
      )}
      {cameraPrompt_fromSession_component && (
        <View
          accessibilityLiveRegion="polite"
          style={{
            width: '100%',
            maxWidth: 420,
            backgroundColor: '#FFF7E6',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#EBC47B',
            paddingHorizontal: 16,
            paddingVertical: 12,
            gap: 6,
          }}
        >
          <Text
            style={{
              fontFamily: 'Strong',
              fontSize: 12,
              letterSpacing: 1,
              color: '#864A06',
            }}
          >
            AI
          </Text>
          <Copy kind="strong">{cameraPrompt_fromSession_component.subject}</Copy>
          <Copy>{cameraPrompt_fromSession_component.prompt}</Copy>
          <View style={{ ...ui.row, justifyContent: 'space-between' }}>
            <View style={ui.fill} />
            <Tap onPress={dismissView_fromProps_component}>
              <View
                style={{
                  backgroundColor: '#78430C',
                  borderRadius: 10,
                  paddingVertical: 8,
                  paddingHorizontal: 20,
                }}
              >
                <Copy kind="status" inverse>
                  Got it
                </Copy>
              </View>
            </Tap>
          </View>
        </View>
      )}
      {!cameraPrompt_fromSession_component &&
        next_fromClip_component &&
        !open_fromState_component && (
          <View style={{ width: '100%', maxWidth: 420 }}>
            <NoteCard
              key={next_fromClip_component.id}
              note={next_fromClip_component}
              clipId={clipId_fromProps_component}
              editing={setEditing_fromState_component}
              requestPhoto={requestPhoto_fromProps_component}
            />
            {!editing_fromState_component && (
              <View style={{ backgroundColor: '#12372f', borderRadius: 10, padding: 6 }}>
                <Copy kind="caption" center inverse>
                  Say “Accept it”, “Reject it” or correct the item.
                </Copy>
              </View>
            )}
          </View>
        )}
      {open_fromState_component && (
        <Sheet
          title="AI notes"
          close={() => {
            setOpen_fromState_component(false)
          }}
        >
          <Copy>
            {notes_fromClip_component.length
              ? 'Accept to update the checklist.'
              : 'Say the room, item and condition.'}
          </Copy>
          {notes_fromClip_component.map((note_fromList_component) => (
            <NoteCard
              key={note_fromList_component.id}
              note={note_fromList_component}
              clipId={clipId_fromProps_component}
              requestPhoto={requestPhoto_fromProps_component}
            />
          ))}
          <Button
            title="Back to walkthrough"
            onPress={() => {
              setOpen_fromState_component(false)
            }}
          />
        </Sheet>
      )}
    </View>
  )
}

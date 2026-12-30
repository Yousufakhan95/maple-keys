import { useEvent, useEventListener } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useRef, useState } from 'react'
import { View } from 'react-native'

import type { Clip, Moment } from '@/features/visit'
import { useBook, useFile, useRecord } from '@/features/visit'
import { Button, clock, Copy, dateLabel, Sheet, ui } from '@/shared/ui'

function Player({
  uri: uri_fromProps_component,
  offset: offset_fromProps_component,
}: {
  uri: string
  offset: number
}) {
  const player_fromHook_component = useVideoPlayer(uri_fromProps_component)
  const { status: status_fromPlayer_component } = useEvent(
    player_fromHook_component,
    'statusChange',
    { status: player_fromHook_component.status },
  )
  const started_fromRef_component = useRef(false)
  function playMoment() {
    player_fromHook_component.seekBy(
      offset_fromProps_component - player_fromHook_component.currentTime,
    )
    player_fromHook_component.play()
  }
  useEventListener(
    player_fromHook_component,
    'statusChange',
    (event_fromPlayer_component) => {
      if (
        event_fromPlayer_component.status === 'readyToPlay' &&
        !started_fromRef_component.current
      ) {
        started_fromRef_component.current = true
        playMoment()
      }
    },
  )
  return (
    <>
      <VideoView
        player={player_fromHook_component}
        nativeControls
        contentFit="contain"
        style={{ width: '100%', aspectRatio: 3 / 4, backgroundColor: 'black' }}
      />
      {status_fromPlayer_component === 'error' ? (
        <Copy>Could not play this recording.</Copy>
      ) : (
        <Button
          title={'Play from ' + clock(offset_fromProps_component)}
          onPress={playMoment}
        />
      )}
    </>
  )
}
export function Playback({
  clip: clip_fromProps_component,
  offset: offset_fromProps_component,
  close: close_fromProps_component,
}: {
  clip: Clip
  offset: number
  close: () => void
}) {
  const uri_fromHook_component = useFile(clip_fromProps_component.file)
  return (
    <Sheet
      title={clip_fromProps_component.video ? 'Walkthrough' : 'Audio recording'}
      close={close_fromProps_component}
    >
      <Copy>
        {clip_fromProps_component.created
          ? dateLabel(clip_fromProps_component.created) + ' · '
          : 'Capture date unknown · '}
        {clip_fromProps_component.video
          ? clip_fromProps_component.audio
            ? 'With sound'
            : 'Silent video'
          : 'Audio only'}{' '}
        · {clock(offset_fromProps_component)}
      </Copy>
      {uri_fromHook_component ? (
        <Player uri={uri_fromHook_component} offset={offset_fromProps_component} />
      ) : (
        <Copy>
          {uri_fromHook_component === undefined
            ? 'Loading recording…'
            : 'Recording unavailable'}
        </Copy>
      )}
    </Sheet>
  )
}
export function playable(clip_fromInput_component: Clip) {
  return (
    clip_fromInput_component.state === 'saved' ||
    clip_fromInput_component.state === 'recovered'
  )
}
export function clipLabel(clip_fromInput_component: Clip) {
  return (
    (clip_fromInput_component.video
      ? clip_fromInput_component.audio
        ? 'Video and sound'
        : 'Silent video'
      : 'Audio only') +
    ' · ' +
    clock(clip_fromInput_component.duration) +
    ' · ' +
    clip_fromInput_component.state
  )
}
export function Recordings() {
  const { visit: visit_fromHook_component, confirmed: confirmed_fromHook_component } =
    useRecord()
  const { book: book_fromHook_component, edit: edit_fromHook_component } = useBook()
  const [play_fromState_component, setPlay_fromState_component] = useState<Clip>()
  const editable_calculateHistory_component =
    !confirmed_fromHook_component &&
    book_fromHook_component.draft?.id === visit_fromHook_component.id
  if (!visit_fromHook_component.clips.length) return null
  return (
    <View style={ui.stack}>
      <Copy kind="heading">Recordings</Copy>
      {visit_fromHook_component.clips.map(
        (clip_fromList_component, index_fromList_component) => {
          const linked_calculateClip_component =
            visit_fromHook_component.notes.some(
              (note_fromList_component) =>
                note_fromList_component.moment?.clipId === clip_fromList_component.id,
            ) ||
            visit_fromHook_component.composer?.moment?.clipId ===
              clip_fromList_component.id
          const removable_calculateClip_component =
            editable_calculateHistory_component &&
            !clip_fromList_component.protected &&
            !linked_calculateClip_component
          return (
            <View key={clip_fromList_component.id}>
              <Copy kind="caption">
                Clip {index_fromList_component + 1} ·{' '}
                {clip_fromList_component.created
                  ? new Date(clip_fromList_component.created).toLocaleTimeString()
                  : 'Capture date unknown'}
              </Copy>
              <Button
                title={clipLabel(clip_fromList_component)}
                disabled={!playable(clip_fromList_component)}
                onPress={() => {
                  setPlay_fromState_component(clip_fromList_component)
                }}
              />
              {removable_calculateClip_component && (
                <Button
                  link
                  title="Remove recording"
                  onPress={() => {
                    void edit_fromHook_component((visit_fromDraft_component) => {
                      const index_calculateClip_component =
                        visit_fromDraft_component.clips.findIndex(
                          (entry_fromList_component) =>
                            entry_fromList_component.id === clip_fromList_component.id,
                        )
                      if (index_calculateClip_component >= 0)
                        visit_fromDraft_component.clips.splice(
                          index_calculateClip_component,
                          1,
                        )
                    })
                  }}
                />
              )}
              {editable_calculateHistory_component && linked_calculateClip_component && (
                <Copy kind="caption">
                  This recording is linked to a note or note draft and cannot be removed.
                </Copy>
              )}
              {editable_calculateHistory_component &&
                !linked_calculateClip_component &&
                clip_fromList_component.protected && (
                  <Copy kind="caption">
                    This recording is protected and cannot be removed.
                  </Copy>
                )}
            </View>
          )
        },
      )}
      {play_fromState_component && (
        <Playback
          clip={play_fromState_component}
          offset={0}
          close={() => {
            setPlay_fromState_component(undefined)
          }}
        />
      )}
    </View>
  )
}
export function ItemPlayback({
  itemId: id_fromProps_component,
  point: point_fromProps_component,
  close: close_fromProps_component,
}: {
  itemId: number
  point: Moment | undefined
  close: () => void
}) {
  const { visit: visit_fromHook_component } = useRecord()
  const [bookmark_fromState_component, setBookmark_fromState_component] =
    useState<Moment>()
  const moment_calculatePoint_component =
    point_fromProps_component ?? bookmark_fromState_component
  const selected_fromVisit_component = visit_fromHook_component.clips.find(
    (clip_fromList_component) =>
      clip_fromList_component.id === moment_calculatePoint_component?.clipId,
  )
  return (
    <>
      {visit_fromHook_component.clips.flatMap(
        (clip_fromList_component, index_fromList_component) =>
          clip_fromList_component.bookmarks
            .filter(
              (mark_fromList_component) =>
                playable(clip_fromList_component) &&
                mark_fromList_component.itemId === id_fromProps_component,
            )
            .map((mark_fromList_component, position_fromList_component) => (
              <Button
                key={clip_fromList_component.id + String(position_fromList_component)}
                title={
                  'Bookmark · Clip ' +
                  String(index_fromList_component + 1) +
                  ' · ' +
                  clock(mark_fromList_component.offset)
                }
                onPress={() => {
                  setBookmark_fromState_component({
                    clipId: clip_fromList_component.id,
                    offset: mark_fromList_component.offset,
                  })
                }}
              />
            )),
      )}
      {selected_fromVisit_component && moment_calculatePoint_component && (
        <Playback
          clip={selected_fromVisit_component}
          offset={moment_calculatePoint_component.offset}
          close={() => {
            setBookmark_fromState_component(undefined)
            close_fromProps_component()
          }}
        />
      )}
    </>
  )
}

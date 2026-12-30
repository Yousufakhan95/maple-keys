import { useState } from 'react'
import { View } from 'react-native'

import type { AgentOutput } from '@/features/visit'
import { useBook, useRecord } from '@/features/visit'
import { Button, clock, Copy, ui } from '@/shared/ui'

import { playable, Playback } from './playback'

function RecordingEntry({ entry: entry_fromProps_component }: { entry: AgentOutput }) {
  const { visit: visit_fromHook_component } = useRecord()
  const {
    status: status_fromHook_component,
    reviewObservation: review_fromHook_component,
  } = useBook()
  const [playing_fromState_component, setPlaying_fromState_component] = useState(false)
  const clip_fromVisit_component = visit_fromHook_component.clips.find(
    (clip_fromList_component) =>
      clip_fromList_component.id === entry_fromProps_component.clipId,
  )
  const item_fromVisit_component = visit_fromHook_component.items.find(
    (item_fromList_component) =>
      item_fromList_component.id === entry_fromProps_component.itemId,
  )
  const offset_fromEntry_component =
    entry_fromProps_component.timeMs === undefined
      ? null
      : entry_fromProps_component.timeMs / 1000
  const observation_fromEntry_component =
    entry_fromProps_component.kind === 'observation' ? entry_fromProps_component : null
  const recordingId_fromClip_component = clip_fromVisit_component?.serverId
  function decide(decision_fromInput_component: 'accepted' | 'dismissed') {
    if (!observation_fromEntry_component || !recordingId_fromClip_component) return
    void review_fromHook_component(
      visit_fromHook_component.id,
      recordingId_fromClip_component,
      observation_fromEntry_component.id,
      decision_fromInput_component,
    )
  }
  return (
    <View style={ui.wash}>
      {item_fromVisit_component ? (
        <Copy kind="strong">
          {item_fromVisit_component.room} · {item_fromVisit_component.name}
        </Copy>
      ) : (
        observation_fromEntry_component && <Copy kind="strong">Report</Copy>
      )}
      <Copy>{entry_fromProps_component.content}</Copy>
      {observation_fromEntry_component?.suggestion && (
        <View style={ui.stack}>
          <Copy kind="label">AI classification suggestion</Copy>
          <Copy>
            {observation_fromEntry_component.suggestion.label} · Suggested rating{' '}
            {observation_fromEntry_component.suggestion.rating}/5
          </Copy>
          {observation_fromEntry_component.suggestion.reason !==
            entry_fromProps_component.content && (
            <Copy>{observation_fromEntry_component.suggestion.reason}</Copy>
          )}
          <Copy kind="caption">
            Review the rating and choose a manager decision separately.
          </Copy>
        </View>
      )}
      <View style={ui.row}>
        <View style={ui.fill}>
          <Copy kind="caption">
            {entry_fromProps_component.source || 'Recording'}
            {observation_fromEntry_component?.decision === 'accepted' &&
              ' · Added as a note'}
            {observation_fromEntry_component?.decision === 'dismissed' && ' · Dismissed'}
          </Copy>
        </View>
        {clip_fromVisit_component &&
          playable(clip_fromVisit_component) &&
          offset_fromEntry_component !== null && (
            <Button
              link
              title={'Play at ' + clock(offset_fromEntry_component)}
              onPress={() => {
                setPlaying_fromState_component(true)
              }}
            />
          )}
      </View>
      {playing_fromState_component &&
        clip_fromVisit_component &&
        offset_fromEntry_component !== null && (
          <Playback
            clip={clip_fromVisit_component}
            offset={offset_fromEntry_component}
            close={() => {
              setPlaying_fromState_component(false)
            }}
          />
        )}
      {observation_fromEntry_component && !observation_fromEntry_component.decision && (
        <View style={ui.row}>
          <View style={ui.fill}>
            <Button
              title="Add as note"
              disabled={status_fromHook_component !== 'Synced'}
              onPress={() => {
                decide('accepted')
              }}
            />
          </View>
          <Button
            link
            title="Dismiss"
            disabled={status_fromHook_component !== 'Synced'}
            onPress={() => {
              decide('dismissed')
            }}
          />
        </View>
      )}
    </View>
  )
}

function entryRow(entry_fromList_component: AgentOutput) {
  return (
    <RecordingEntry
      key={[
        entry_fromList_component.clipId,
        entry_fromList_component.kind,
        entry_fromList_component.id,
      ].join(':')}
      entry={entry_fromList_component}
    />
  )
}

export function RecordingReview() {
  const { visit: visit_fromHook_component } = useRecord()
  const [transcriptOpen_fromState_component, setTranscriptOpen_fromState_component] =
    useState(false)
  const [reviewedOpen_fromState_component, setReviewedOpen_fromState_component] =
    useState(false)
  const entries_fromVisit_component = visit_fromHook_component.agentOutput
  if (!entries_fromVisit_component.length) return null
  const pending_fromVisit_component = entries_fromVisit_component.filter(
    (entry_fromList_component) =>
      entry_fromList_component.kind === 'observation' &&
      !entry_fromList_component.decision,
  )
  const reviewed_fromVisit_component = entries_fromVisit_component.filter(
    (entry_fromList_component) =>
      entry_fromList_component.kind === 'observation' &&
      entry_fromList_component.decision,
  )
  const transcript_fromVisit_component = entries_fromVisit_component.filter(
    (entry_fromList_component) => entry_fromList_component.kind === 'transcript',
  )
  return (
    <View style={ui.stack}>
      {pending_fromVisit_component.length > 0 && (
        <>
          <Copy kind="heading">Suggestions ({pending_fromVisit_component.length})</Copy>
          <Copy kind="caption">
            {visit_fromHook_component.composer
              ? 'Save or cancel the draft note to review suggestions.'
              : 'Only notes you add appear in the report. Ratings stay unchanged.'}
          </Copy>
          {pending_fromVisit_component.map(entryRow)}
        </>
      )}
      {reviewed_fromVisit_component.length > 0 && (
        <Button
          title={
            (reviewedOpen_fromState_component ? 'Hide' : 'Show') +
            ' reviewed suggestions (' +
            String(reviewed_fromVisit_component.length) +
            ')'
          }
          onPress={() => {
            setReviewedOpen_fromState_component(!reviewedOpen_fromState_component)
          }}
        />
      )}
      {reviewedOpen_fromState_component && reviewed_fromVisit_component.map(entryRow)}
      {transcript_fromVisit_component.length > 0 && (
        <Button
          title={
            transcriptOpen_fromState_component ? 'Hide transcript' : 'Show transcript'
          }
          onPress={() => {
            setTranscriptOpen_fromState_component(!transcriptOpen_fromState_component)
          }}
        />
      )}
      {transcriptOpen_fromState_component && transcript_fromVisit_component.map(entryRow)}
    </View>
  )
}

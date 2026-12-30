import { useState } from 'react'
import { Platform, View } from 'react-native'

import { nextVisit, StartVisit, useBook } from '@/features/visit'
import { Button, Copy, Field, ui } from '@/shared/ui'

import { liveNotes_fromConfig_api } from './listener'
import { requestInputs } from './preview'
import {
  live_fromConfig_api,
  provider_fromConfig_api,
  video_fromConfig_api,
} from './stream'

function recordingNotice() {
  switch (provider_fromConfig_api) {
    case 'local':
      return 'Enter the server code for local dictation. Leave it blank to record without AI.'
    case 'antigravity':
      return video_fromConfig_api
        ? 'Enter the server code to share speech transcripts, checklist labels and recent camera images with Antigravity. Leave it blank to record without AI.'
        : 'Enter the server code to share speech transcripts and checklist labels with Antigravity. Leave it blank to record without AI.'
    case 'gemini':
      return video_fromConfig_api
        ? 'Enter the server code to share live audio, one camera image per second and the checklist with Gemini. Leave it blank to record without AI.'
        : 'Enter the server code to share live audio and the checklist with Gemini. Leave it blank to record without AI.'
    default:
      return video_fromConfig_api
        ? 'Gemini receives camera snapshots, transcripts and checklist labels. You approve changes.'
        : process.env.EXPO_PUBLIC_GEMINI_TURNS === '1'
          ? 'Gemini receives speech transcripts and checklist labels. You approve changes.'
          : 'Speech stays local. You approve changes.'
  }
}

export function RecordingInfo() {
  const {
    book: book_fromHook_component,
    inputs: inputs_fromHook_component,
    setInputs: setInputs_fromHook_component,
  } = useBook()
  const sample_fromConfig_component: unknown =
    Platform.OS === 'web' ? process.env.EXPO_PUBLIC_SAMPLE_INPUT : undefined
  if (!nextVisit(book_fromHook_component)) return null
  return (
    <View style={ui.stack}>
      <Copy kind="caption">
        Say the room, item and rating. Clips upload automatically. Keep people and private
        conversations out.
      </Copy>
      {liveNotes_fromConfig_api && <Copy kind="caption">{recordingNotice()}</Copy>}
      {live_fromConfig_api && (
        <Field
          accessibilityLabel="Live pairing code"
          placeholder="Live pairing code"
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={12}
          value={inputs_fromHook_component.pairingCode ?? ''}
          onChangeText={(code_fromField_component) => {
            setInputs_fromHook_component({
              ...inputs_fromHook_component,
              pairingCode: code_fromField_component
                .trim()
                .toLowerCase()
                .replace(/[^a-f0-9]/g, ''),
            })
          }}
        />
      )}
      {typeof sample_fromConfig_component === 'string' && (
        <Button
          title="Use replay as camera"
          onPress={() => {
            setInputs_fromHook_component({
              ...inputs_fromHook_component,
              camera: true,
              microphone: true,
              sample: sample_fromConfig_component,
            })
          }}
        />
      )}
    </View>
  )
}

export function Access() {
  const {
    inputs: inputs_fromHook_component,
    setInputs: setInputs_fromHook_component,
    book: book_fromHook_component,
  } = useBook()
  const [access_fromState_component, setAccess_fromState_component] = useState<
    'idle' | 'checking' | 'checked'
  >('idle')
  if (!nextVisit(book_fromHook_component)) return null
  const active_fromInputs_component =
    inputs_fromHook_component.camera || inputs_fromHook_component.microphone
  const ready_fromInputs_component =
    inputs_fromHook_component.camera && inputs_fromHook_component.microphone
  async function ask() {
    setAccess_fromState_component('checking')
    try {
      const granted_fromDevice_component = await requestInputs()
      if (inputs_fromHook_component.pairingCode)
        granted_fromDevice_component.pairingCode = inputs_fromHook_component.pairingCode
      setInputs_fromHook_component(granted_fromDevice_component)
    } finally {
      setAccess_fromState_component('checked')
    }
  }
  if (access_fromState_component === 'checking') {
    return (
      <Copy kind="status" center>
        Checking access…
      </Copy>
    )
  }
  if (!active_fromInputs_component) {
    return (
      <>
        {access_fromState_component === 'checked' && (
          <Copy kind="caption" center>
            Camera and mic blocked. Check settings or use notes.
          </Copy>
        )}
        <Button primary title="Allow camera and mic" onPress={() => void ask()} />
        <StartVisit notesOnly />
      </>
    )
  }
  return (
    <>
      <Copy kind="caption" center>
        {inputs_fromHook_component.sample
          ? 'Replay · Camera and mic off'
          : ready_fromInputs_component
            ? 'Camera and mic ready'
            : inputs_fromHook_component.camera
              ? 'Silent video · Mic unavailable'
              : 'Audio only · Camera unavailable'}
      </Copy>
      {live_fromConfig_api &&
      inputs_fromHook_component.pairingCode &&
      inputs_fromHook_component.pairingCode.length !== 12 ? (
        <Copy kind="caption">Enter all 12 characters or clear the code.</Copy>
      ) : (
        <StartVisit />
      )}
      <View style={[ui.row, { justifyContent: 'space-evenly' }]}>
        <Button
          link
          title={inputs_fromHook_component.sample ? 'Use camera' : 'Check access'}
          onPress={() => void ask()}
        />
        <StartVisit notesOnly />
      </View>
    </>
  )
}

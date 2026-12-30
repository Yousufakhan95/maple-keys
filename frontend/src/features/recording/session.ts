import { useFocusEffect } from 'expo-router'
import * as Speech from 'expo-speech'
import { useCallback, useState } from 'react'
import { AppState, Platform } from 'react-native'

import { usePhoto } from '@/features/photos'
import type { Clip, Item, LiveNote, Moment } from '@/features/visit'
import { originalItem, uid, useBook, useRecord } from '@/features/visit'

import type { Device, Inputs } from './contract'
import { liveNotes_fromConfig_api, startListening } from './listener'
import { checkInputs } from './preview'
import { activeProposal, resolveProposal } from './proposals'
import type { AssistantStatus } from './stream'
import { live_fromConfig_api } from './stream'

type Frame = {
  phase: 'Stopped' | 'Starting' | 'Recording' | 'Saving' | 'Paused' | 'Taking photo'
  message: string
  assistant: AssistantStatus | null
  notesUnavailable: boolean
  muted: boolean
  ready: boolean
  moment: Moment | null
  viewRequest: { subject: string; prompt: string; expires: number } | null
}
const initial_fromCamera_component: Frame = {
  phase: 'Stopped',
  message: '',
  assistant: null,
  notesUnavailable: false,
  muted: false,
  ready: false,
  moment: null,
  viewRequest: null,
}
type SessionOptions = {
  items: Item[]
  inputs: Inputs
  inspectionId: string
  update: (frame_fromInput_component: Frame) => void
  photo: ReturnType<typeof usePhoto>
  currentDraft: ReturnType<typeof useBook>['currentDraft']
  edit: ReturnType<typeof useBook>['edit']
  persist: ReturnType<typeof useBook>['persist']
}

function createSession({
  items: items_fromInjection_component,
  inputs: inputs_fromInjection_component,
  inspectionId: inspectionId_fromInjection_component,
  update: update_fromInjection_component,
  photo: photo_fromInjection_component,
  currentDraft: currentDraft_fromInjection_component,
  edit: edit_fromInjection_component,
  persist: persist_fromInjection_component,
}: SessionOptions) {
  let frame_fromSession_component = initial_fromCamera_component
  let device_fromPreview_component: Device | null = null
  let active_fromSession_component: {
    stop: () => void
    finished: Promise<boolean>
  } | null = null
  let prompts_fromSession_component = 0
  let photoPending_fromSession_component = false
  let resume_fromSession_component = false
  let interrupted_fromSession_component = false
  let sessionId_fromSession_component = uid()
  function display(patch_fromInput_component: Partial<Frame>) {
    frame_fromSession_component = {
      ...frame_fromSession_component,
      ...patch_fromInput_component,
    }
    update_fromInjection_component(frame_fromSession_component)
  }
  function patchClip(
    id_fromInput_component: string,
    update_fromInput_component: (clip_fromDraft_component: Clip) => void,
  ) {
    return edit_fromInjection_component((visit_fromDraft_component) => {
      const clip_fromVisit_component = visit_fromDraft_component.clips.find(
        (entry_fromList_component) =>
          entry_fromList_component.id === id_fromInput_component,
      )
      if (clip_fromVisit_component) update_fromInput_component(clip_fromVisit_component)
    })
  }
  async function record(
    device_fromInput_component: Device,
    id_fromInput_component: string,
  ) {
    let speaking_fromDevice_component = false
    function proposedByDictation(note_fromSpeech_component: LiveNote | undefined) {
      return !live_fromConfig_api || note_fromSpeech_component?.provider === 'Whisper'
    }
    function speak(text_fromAssistant_component: string) {
      if (
        !liveNotes_fromConfig_api ||
        speaking_fromDevice_component ||
        frame_fromSession_component.moment?.clipId !== id_fromInput_component
      )
        return
      speaking_fromDevice_component = true
      function finishSpeech() {
        speaking_fromDevice_component = false
      }
      Speech.speak(text_fromAssistant_component, {
        language: 'en-US',
        onDone: finishSpeech,
        onStopped: finishSpeech,
        onError: finishSpeech,
      })
    }
    let seconds_fromClip_component = 0
    let lastCheck_fromClip_component = 0
    let exposure_fromCamera_component: string | null = null
    let repeats_fromCamera_component = 0
    function requestView(
      prompt_fromInput_component: string,
      subject_fromInput_component: string,
    ) {
      if (prompts_fromSession_component >= 2 || !inputs_fromInjection_component.camera)
        return
      askQuestion(prompt_fromInput_component, subject_fromInput_component)
    }
    function askQuestion(
      prompt_fromInput_component: string,
      subject_fromInput_component: string,
    ) {
      if (
        frame_fromSession_component.viewRequest ||
        frame_fromSession_component.moment?.clipId !== id_fromInput_component
      )
        return
      prompts_fromSession_component++
      speak(prompt_fromInput_component)
      display({
        viewRequest: {
          subject: subject_fromInput_component,
          prompt: prompt_fromInput_component,
          expires: seconds_fromClip_component + 6,
        },
      })
    }
    let finish_fromListener_component: (() => Promise<void>) | undefined
    const unavailable_fromListener_component = () => {
      display({ notesUnavailable: true })
    }
    const listen_fromMic_component = device_fromInput_component.listen
    if (
      liveNotes_fromConfig_api &&
      (!live_fromConfig_api ||
        inputs_fromInjection_component.pairingCode?.length === 12) &&
      listen_fromMic_component &&
      inputs_fromInjection_component.microphone &&
      !frame_fromSession_component.muted
    ) {
      try {
        finish_fromListener_component = startListening(
          (listener_fromSession_component) =>
            listen_fromMic_component({
              ...listener_fromSession_component,
              samples(samples_fromMic_component, rate_fromMic_component) {
                listener_fromSession_component.samples(
                  speaking_fromDevice_component && !inputs_fromInjection_component.sample
                    ? new Float32Array(samples_fromMic_component.length)
                    : samples_fromMic_component,
                  rate_fromMic_component,
                )
              },
            }),
          items_fromInjection_component,
          () =>
            activeProposal(
              currentDraft_fromInjection_component()?.clips.find(
                (clip_fromList_component) =>
                  clip_fromList_component.id === id_fromInput_component,
              ),
            ),
          (turn_fromListener_component) => {
            if (frame_fromSession_component.notesUnavailable)
              display({ notesUnavailable: false })
            if (turn_fromListener_component.question) {
              askQuestion(turn_fromListener_component.question, 'Please clarify')
              return
            }
            const {
              action: action_fromTurn_component,
              target: target_fromTurn_component,
              notes: notes_fromTurn_component,
            } = turn_fromListener_component
            let reply_fromTurn_component = ''
            let photoItem_fromTurn_component: Item['id'] | undefined
            void edit_fromInjection_component((draft_fromStore_component) => {
              const clip_fromDraft_component = draft_fromStore_component.clips.find(
                (entry_fromList_component) =>
                  entry_fromList_component.id === id_fromInput_component,
              )
              if (clip_fromDraft_component?.state !== 'capturing') return
              const active_fromClip_component = activeProposal(clip_fromDraft_component)
              if (action_fromTurn_component !== 'propose') {
                if (
                  !active_fromClip_component ||
                  active_fromClip_component.id !== target_fromTurn_component?.id ||
                  frame_fromSession_component.moment?.clipId !== id_fromInput_component
                )
                  return
                if (
                  action_fromTurn_component === 'accept' ||
                  action_fromTurn_component === 'reject'
                ) {
                  const photoRequested_fromProposal_component = resolveProposal(
                    draft_fromStore_component,
                    clip_fromDraft_component,
                    active_fromClip_component,
                    action_fromTurn_component === 'accept',
                  )
                  if (photoRequested_fromProposal_component)
                    photoItem_fromTurn_component = active_fromClip_component.itemId
                  return
                }
                if (
                  action_fromTurn_component !== 'correct' ||
                  notes_fromTurn_component.length !== 1
                )
                  return
                resolveProposal(
                  draft_fromStore_component,
                  clip_fromDraft_component,
                  active_fromClip_component,
                  false,
                )
              }
              const proposed_fromTurn_component = notes_fromTurn_component[0]
              if (!proposed_fromTurn_component) return
              ;(clip_fromDraft_component.liveNotes ??= []).push(
                ...notes_fromTurn_component,
              )
              if (action_fromTurn_component === 'correct' || !active_fromClip_component) {
                clip_fromDraft_component.activeProposal = proposed_fromTurn_component.id
                if (
                  prompts_fromSession_component < 2 ||
                  action_fromTurn_component === 'correct'
                ) {
                  prompts_fromSession_component++
                  reply_fromTurn_component =
                    itemLabel(proposed_fromTurn_component.itemId) +
                    '. ' +
                    (proposed_fromTurn_component.rating
                      ? 'Rating ' + String(proposed_fromTurn_component.rating)
                      : proposed_fromTurn_component.unchecked
                        ? 'Not checked'
                        : proposed_fromTurn_component.content.slice(0, 95)) +
                    '. Correct?'
                }
              }
            }).then(() => {
              if (photoItem_fromTurn_component !== undefined)
                void control('photo', photoItem_fromTurn_component)
            })
            if (
              reply_fromTurn_component &&
              proposedByDictation(notes_fromTurn_component[0])
            )
              speak(reply_fromTurn_component)
          },
          (prompt_fromWorker_component, subject_fromWorker_component) => {
            if (subject_fromWorker_component === 'Antigravity')
              askQuestion(prompt_fromWorker_component, subject_fromWorker_component)
            else requestView(prompt_fromWorker_component, subject_fromWorker_component)
          },
          unavailable_fromListener_component,
          device_fromInput_component,
          inputs_fromInjection_component.pairingCode,
          (itemId_fromList_component) => {
            const answer_fromDraft_component =
              currentDraft_fromInjection_component()?.answers[itemId_fromList_component]
            return (
              !!answer_fromDraft_component &&
              answer_fromDraft_component.condition.status !== 'pending'
            )
          },
          (assistant_fromWorker_component) => {
            if (
              frame_fromSession_component.moment?.clipId === id_fromInput_component &&
              assistant_fromWorker_component !== frame_fromSession_component.assistant
            )
              display({ assistant: assistant_fromWorker_component })
          },
        )
      } catch {
        unavailable_fromListener_component()
      }
    }
    try {
      const uri_fromDevice_component = await device_fromInput_component.start(
        (elapsed_fromDevice_component) => {
          seconds_fromClip_component = elapsed_fromDevice_component
          if (
            liveNotes_fromConfig_api &&
            (!live_fromConfig_api ||
              frame_fromSession_component.assistant === 'Local dictation') &&
            inputs_fromInjection_component.camera &&
            device_fromInput_component.checkExposure &&
            elapsed_fromDevice_component - lastCheck_fromClip_component >= 1
          ) {
            lastCheck_fromClip_component = elapsed_fromDevice_component
            const prompt_fromCamera_component = device_fromInput_component.checkExposure()
            repeats_fromCamera_component =
              prompt_fromCamera_component === exposure_fromCamera_component
                ? repeats_fromCamera_component + 1
                : 1
            exposure_fromCamera_component = prompt_fromCamera_component
            if (prompt_fromCamera_component && repeats_fromCamera_component === 3)
              requestView(prompt_fromCamera_component, 'Camera exposure')
          }
          if (
            frame_fromSession_component.viewRequest &&
            elapsed_fromDevice_component >=
              frame_fromSession_component.viewRequest.expires
          )
            dismissView()
          if (
            frame_fromSession_component.phase === 'Recording' ||
            frame_fromSession_component.phase === 'Starting'
          )
            display({
              phase: 'Recording',
              moment: {
                clipId: id_fromInput_component,
                offset: elapsed_fromDevice_component,
              },
            })
        },
      )
      const ended_fromDevice_component =
        device_fromInput_component.replayEnded?.() === true
      const unexpected_calculateStop_component =
        frame_fromSession_component.phase !== 'Saving' && !ended_fromDevice_component
      display({ phase: 'Saving', moment: null, notesUnavailable: false })
      if (finish_fromListener_component) {
        const pending_fromListener_component = finish_fromListener_component()
        finish_fromListener_component = undefined
        await pending_fromListener_component
      }
      await patchClip(id_fromInput_component, (clip_fromDraft_component) => {
        clip_fromDraft_component.temporary = uri_fromDevice_component
        clip_fromDraft_component.duration = seconds_fromClip_component
        clip_fromDraft_component.state = 'saving'
      })
      const saved_fromStorage_component =
        await persist_fromInjection_component(id_fromInput_component)
      if (
        !saved_fromStorage_component ||
        unexpected_calculateStop_component ||
        interrupted_fromSession_component
      )
        display({
          phase: 'Paused',
          message: !saved_fromStorage_component
            ? 'Save failed. Retry the upload.'
            : 'Recording interrupted. Check the saved clip before resuming.',
        })
      if (
        ended_fromDevice_component &&
        saved_fromStorage_component &&
        !interrupted_fromSession_component
      )
        display({ phase: 'Stopped', message: 'Replay saved.' })
      return saved_fromStorage_component
    } catch {
      await patchClip(id_fromInput_component, (clip_fromDraft_component) => {
        clip_fromDraft_component.state = 'incomplete'
        clip_fromDraft_component.duration = seconds_fromClip_component
      })
      display({
        phase: 'Paused',
        message:
          'Recording incomplete. Check access and storage. Earlier clips are kept.',
        moment: null,
      })
      return false
    } finally {
      if (liveNotes_fromConfig_api) void Speech.stop()
      void finish_fromListener_component?.()
      active_fromSession_component = null
    }
  }
  function start() {
    if (
      !device_fromPreview_component ||
      active_fromSession_component ||
      !['Stopped', 'Paused'].includes(frame_fromSession_component.phase)
    )
      return
    interrupted_fromSession_component = false
    const id_fromNew_component = uid()
    const clip_fromNew_component: Clip = {
      id: id_fromNew_component,
      inspectionId: inspectionId_fromInjection_component,
      sessionId: sessionId_fromSession_component,
      created: new Date().toISOString(),
      audio:
        inputs_fromInjection_component.microphone && !frame_fromSession_component.muted,
      video: inputs_fromInjection_component.camera,
      file:
        id_fromNew_component +
        (device_fromPreview_component.extension
          ? '.' + device_fromPreview_component.extension
          : Platform.OS === 'web'
            ? '.webm'
            : inputs_fromInjection_component.camera
              ? '.mp4'
              : '.m4a'),
      temporary: null,
      state: 'capturing',
      duration: 0,
      bookmarks: [],
    }
    void edit_fromInjection_component((visit_fromDraft_component) => {
      visit_fromDraft_component.clips.push(clip_fromNew_component)
    })
    display({
      phase: 'Starting',
      assistant: null,
      notesUnavailable: false,
      viewRequest: null,
      moment: { clipId: id_fromNew_component, offset: 0 },
      message: '',
    })
    const device_fromClip_component = device_fromPreview_component
    active_fromSession_component = {
      stop: device_fromClip_component.stop,
      finished: record(device_fromClip_component, id_fromNew_component),
    }
  }
  async function stop() {
    if (!active_fromSession_component) return true
    const clip_fromSession_component = active_fromSession_component
    if (frame_fromSession_component.phase !== 'Saving') {
      display({ phase: 'Saving', moment: null, message: '' })
      clip_fromSession_component.stop()
    }
    return clip_fromSession_component.finished
  }
  function wasInterrupted() {
    return interrupted_fromSession_component
  }
  function itemLabel(itemId_fromInput_component: Item['id']) {
    const item_fromVisit_component = originalItem(
      { items: items_fromInjection_component },
      itemId_fromInput_component,
    )
    return item_fromVisit_component.room + ' · ' + item_fromVisit_component.name
  }
  async function control(
    action_fromInput_component: 'pause' | 'end' | 'photo' | 'mute',
    item_fromInput_component: number,
  ) {
    if (['Saving', 'Taking photo'].includes(frame_fromSession_component.phase))
      return false
    if (action_fromInput_component === 'photo' && !device_fromPreview_component) {
      display({ message: 'Camera not ready. Photo not saved.' })
      return false
    }
    const recording_calculatePhase_component = !!active_fromSession_component
    if (
      action_fromInput_component === 'photo' &&
      Platform.OS === 'web' &&
      recording_calculatePhase_component &&
      device_fromPreview_component
    ) {
      if (photoPending_fromSession_component) return false
      photoPending_fromSession_component = true
      try {
        const uri_fromDevice_component = await device_fromPreview_component.photo()
        const saved_fromStorage_component = await photo_fromInjection_component(
          inspectionId_fromInjection_component,
          item_fromInput_component,
          uri_fromDevice_component,
          'camera',
        )
        if (!saved_fromStorage_component) display({ message: 'Photo not saved. Retry.' })
        return saved_fromStorage_component
      } catch {
        display({ message: 'Photo not saved. Retry.' })
        return false
      } finally {
        photoPending_fromSession_component = false
      }
    }
    interrupted_fromSession_component = false
    if (!(await stop()) || wasInterrupted()) return false
    if (action_fromInput_component === 'end') {
      resume_fromSession_component = false
      sessionId_fromSession_component = uid()
      display({ phase: 'Stopped', message: '' })
      return true
    }
    const phase_calculateNext_component =
      recording_calculatePhase_component || frame_fromSession_component.phase === 'Paused'
        ? 'Paused'
        : 'Stopped'
    display({
      phase: phase_calculateNext_component,
      message: recording_calculatePhase_component ? 'Resume starts a new clip.' : '',
    })
    if (action_fromInput_component === 'mute') {
      resume_fromSession_component = recording_calculatePhase_component
      device_fromPreview_component = null
      display({ muted: !frame_fromSession_component.muted, ready: false })
    }
    if (action_fromInput_component === 'photo' && device_fromPreview_component) {
      display({
        phase: 'Taking photo',
        message: recording_calculatePhase_component ? 'Recording paused for photo.' : '',
      })
      try {
        const uri_fromDevice_component = await device_fromPreview_component.photo()
        const saved_fromStorage_component = await photo_fromInjection_component(
          inspectionId_fromInjection_component,
          item_fromInput_component,
          uri_fromDevice_component,
          'camera',
        )
        display({
          phase: phase_calculateNext_component,
          message: saved_fromStorage_component
            ? 'Photo saved to ' + itemLabel(item_fromInput_component)
            : 'Photo save failed. Retry before continuing.',
        })
        if (
          recording_calculatePhase_component &&
          saved_fromStorage_component &&
          !wasInterrupted()
        )
          start()
      } catch {
        display({
          phase: phase_calculateNext_component,
          message: 'Could not take photo. Check the camera and try again.',
        })
      }
    }
    return true
  }
  function ready(device_fromInput_component: Device | null) {
    device_fromPreview_component = device_fromInput_component
    display({ ready: !!device_fromInput_component })
    if (
      resume_fromSession_component &&
      device_fromInput_component &&
      !interrupted_fromSession_component
    ) {
      resume_fromSession_component = false
      start()
    }
  }
  function interrupt() {
    interrupted_fromSession_component = true
    resume_fromSession_component = false
    if (active_fromSession_component) void stop()
  }
  function error(reason_fromInput_component: string) {
    interrupt()
    ready(null)
    display({ message: reason_fromInput_component })
  }
  function bookmark(item_fromInput_component: number) {
    const moment_fromFrame_component = frame_fromSession_component.moment
    if (!moment_fromFrame_component) return
    void patchClip(moment_fromFrame_component.clipId, (clip_fromDraft_component) => {
      clip_fromDraft_component.bookmarks.push({
        itemId: item_fromInput_component,
        offset: moment_fromFrame_component.offset,
      })
    })
    display({ message: 'Bookmark added to ' + itemLabel(item_fromInput_component) })
  }
  function dismissView() {
    display({ viewRequest: null })
  }
  return { ready, error, start, control, interrupt, bookmark, dismissView }
}

export function useSession() {
  const { visit: visit_fromHook_component } = useRecord()
  const {
    currentDraft: currentDraft_fromHook_component,
    edit: edit_fromHook_component,
    inputs: inputs_fromHook_component,
    persist: persist_fromHook_component,
  } = useBook()
  const photo_fromHook_component = usePhoto()
  const [frame_fromState_component, setFrame_fromState_component] = useState(
    initial_fromCamera_component,
  )
  const [session_fromState_component] = useState(() =>
    createSession({
      items: visit_fromHook_component.items,
      inputs: inputs_fromHook_component,
      inspectionId: visit_fromHook_component.id,
      update: setFrame_fromState_component,
      photo: photo_fromHook_component,
      currentDraft: currentDraft_fromHook_component,
      edit: edit_fromHook_component,
      persist: persist_fromHook_component,
    }),
  )
  useFocusEffect(
    useCallback(() => {
      const subscription_fromApp_component = AppState.addEventListener(
        'change',
        (state_fromApp_component) => {
          if (state_fromApp_component !== 'active') {
            session_fromState_component.interrupt()
            return
          }
          if (inputs_fromHook_component.sample) return
          if (inputs_fromHook_component.camera || inputs_fromHook_component.microphone)
            void checkInputs().then((access_fromDevice_component) => {
              if (
                (inputs_fromHook_component.camera &&
                  !access_fromDevice_component.camera) ||
                (inputs_fromHook_component.microphone &&
                  !access_fromDevice_component.microphone)
              )
                session_fromState_component.error(
                  'Permission lost. Return to the unit to check access.',
                )
            })
        },
      )
      return () => {
        subscription_fromApp_component.remove()
        session_fromState_component.interrupt()
      }
    }, [inputs_fromHook_component, session_fromState_component]),
  )
  return { frame: frame_fromState_component, session: session_fromState_component }
}

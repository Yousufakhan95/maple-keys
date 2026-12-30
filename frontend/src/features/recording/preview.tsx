import {
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioStream,
} from 'expo-audio'
import { Camera, CameraView } from 'expo-camera'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { Device, Inputs, Listener, PreviewProps } from './contract'
import { LivePreview } from './live-preview'
import { live_fromConfig_api } from './stream'

function useMicrophone() {
  const listener_fromRef_component = useRef<Listener | null>(null)
  const { stream: stream_fromHook_component } = useAudioStream({
    channels: 1,
    sampleRate: 16000,
    encoding: 'float32',
    onBuffer(buffer_fromMic_component) {
      listener_fromRef_component.current?.samples(
        new Float32Array(buffer_fromMic_component.data),
        buffer_fromMic_component.sampleRate,
      )
    },
  })
  return (listener_fromInput_component: Listener) => {
    listener_fromRef_component.current = listener_fromInput_component
    void stream_fromHook_component
      .start()
      .then(() => {
        if (!listener_fromRef_component.current) stream_fromHook_component.stop()
      })
      .catch(listener_fromInput_component.unavailable)
    return () => {
      listener_fromRef_component.current = null
      if (stream_fromHook_component.isStreaming) stream_fromHook_component.stop()
    }
  }
}
async function permissions(
  camera_fromInjection_api: typeof Camera.getCameraPermissionsAsync,
  mic_fromInjection_api: typeof Camera.getMicrophonePermissionsAsync,
): Promise<Inputs> {
  const camera_fromRequest_api = await camera_fromInjection_api()
    .then((result_fromCamera_api) => result_fromCamera_api.granted)
    .catch(() => false)
  const mic_fromRequest_api = await mic_fromInjection_api()
    .then((result_fromMic_api) => result_fromMic_api.granted)
    .catch(() => false)
  return { camera: camera_fromRequest_api, microphone: mic_fromRequest_api }
}
export function requestInputs() {
  return permissions(
    Camera.requestCameraPermissionsAsync,
    Camera.requestMicrophonePermissionsAsync,
  )
}
export function checkInputs() {
  return permissions(
    Camera.getCameraPermissionsAsync,
    Camera.getMicrophonePermissionsAsync,
  )
}
export function Preview(props_fromCaller_component: PreviewProps) {
  if (
    live_fromConfig_api &&
    props_fromCaller_component.inputs.pairingCode?.length === 12 &&
    props_fromCaller_component.inputs.camera &&
    props_fromCaller_component.inputs.microphone &&
    !props_fromCaller_component.muted
  )
    return <LivePreview {...props_fromCaller_component} />
  return props_fromCaller_component.inputs.camera ? (
    <RearCamera {...props_fromCaller_component} />
  ) : (
    <AudioInput {...props_fromCaller_component} />
  )
}
type Mode = 'video' | 'picture'
function RearCamera({
  ready: ready_fromProps_component,
  inputs: inputs_fromProps_component,
  muted: muted_fromProps_component,
  error: error_fromProps_component,
}: PreviewProps) {
  const camera_fromRef_component = useRef<CameraView>(null)
  const progress_fromRef_component = useRef<Parameters<Device['start']>[0] | null>(null)
  const [mode_fromState_component, setMode_fromState_component] = useState<Mode>('video')
  const pending_fromRef_component = useRef<{
    mode: Mode
    finish: (failure_fromInput_component?: string) => void
  } | null>(null)
  function switchMode(next_fromInput_component: Mode) {
    return new Promise<void>(
      (resolve_fromPromise_component, reject_fromPromise_component) => {
        const timer_fromClock_component = setTimeout(
          () => pending_fromRef_component.current?.finish('Camera unavailable'),
          8000,
        )
        pending_fromRef_component.current = {
          mode: next_fromInput_component,
          finish(failure_fromInput_component) {
            clearTimeout(timer_fromClock_component)
            pending_fromRef_component.current = null
            if (failure_fromInput_component)
              reject_fromPromise_component(Error(failure_fromInput_component))
            else resolve_fromPromise_component()
          },
        }
        setMode_fromState_component(next_fromInput_component)
      },
    )
  }
  const device_fromCamera_component: Device = {
    listen: useMicrophone(),
    async start(progress_fromInjection_component) {
      progress_fromRef_component.current = progress_fromInjection_component
      try {
        const result_fromCamera_component =
          await camera_fromRef_component.current?.recordAsync({
            progressUpdateInterval: 0.25,
          })
        if (!result_fromCamera_component?.uri) throw Error('No clip returned')
        return result_fromCamera_component.uri
      } finally {
        progress_fromRef_component.current = null
      }
    },
    stop() {
      camera_fromRef_component.current?.stopRecording()
    },
    async photo() {
      try {
        await switchMode('picture')
        const result_fromCamera_component =
          await camera_fromRef_component.current?.takePictureAsync({ quality: 0.95 })
        if (!result_fromCamera_component) throw Error('No photo returned')
        return result_fromCamera_component.uri
      } finally {
        await switchMode('video').catch(() => {
          error_fromProps_component('Camera could not restart.')
        })
      }
    },
  }
  return (
    <CameraView
      key={mode_fromState_component}
      ref={camera_fromRef_component}
      facing="back"
      style={StyleSheet.absoluteFill}
      mode={mode_fromState_component}
      mute={muted_fromProps_component || !inputs_fromProps_component.microphone}
      onCameraReady={() => {
        if (pending_fromRef_component.current?.mode === mode_fromState_component)
          pending_fromRef_component.current.finish()
        if (mode_fromState_component === 'video')
          ready_fromProps_component(device_fromCamera_component)
      }}
      onRecordingProgress={(event_fromCamera_component) =>
        progress_fromRef_component.current?.(event_fromCamera_component.duration)
      }
      onMountError={(event_fromCamera_component) => {
        pending_fromRef_component.current?.finish(event_fromCamera_component.message)
        error_fromProps_component(event_fromCamera_component.message)
      }}
    />
  )
}
function AudioInput({ ready: ready_fromProps_component }: PreviewProps) {
  const finish_fromRef_component = useRef<
    ((uri_fromInput_component: string | null) => void) | null
  >(null)
  const stopping_fromRef_component = useRef(false)
  const recorder_fromHook_component = useAudioRecorder(
    RecordingPresets.HIGH_QUALITY,
    (event_fromAudio_component) => {
      if (
        event_fromAudio_component.hasError ||
        event_fromAudio_component.mediaServicesDidReset
      )
        finish_fromRef_component.current?.(null)
      else if (
        event_fromAudio_component.isFinished &&
        !stopping_fromRef_component.current
      )
        finish_fromRef_component.current?.(event_fromAudio_component.url)
    },
  )
  function wasStopped() {
    return stopping_fromRef_component.current
  }
  const device_fromAudio_component: Device = {
    listen: useMicrophone(),
    async start(progress_fromInjection_component) {
      stopping_fromRef_component.current = false
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
        await recorder_fromHook_component.prepareToRecordAsync()
        if (wasStopped()) throw Error('Interrupted')
        recorder_fromHook_component.record()
        return await new Promise<string>(
          (resolve_fromPromise_component, reject_fromPromise_component) => {
            const timer_fromClock_component = setInterval(() => {
              progress_fromInjection_component(
                recorder_fromHook_component.getStatus().durationMillis / 1000,
              )
            }, 250)
            finish_fromRef_component.current = (uri_fromInput_component) => {
              clearInterval(timer_fromClock_component)
              finish_fromRef_component.current = null
              if (uri_fromInput_component)
                resolve_fromPromise_component(uri_fromInput_component)
              else reject_fromPromise_component(Error('Audio incomplete'))
            }
          },
        )
      } finally {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => undefined)
      }
    },
    stop() {
      stopping_fromRef_component.current = true
      if (finish_fromRef_component.current)
        void recorder_fromHook_component
          .stop()
          .then(() => finish_fromRef_component.current?.(recorder_fromHook_component.uri))
          .catch(() => finish_fromRef_component.current?.(null))
    },
    photo() {
      return Promise.reject(Error('Camera unavailable'))
    },
  }
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={() => {
        ready_fromProps_component(device_fromAudio_component)
      }}
    />
  )
}

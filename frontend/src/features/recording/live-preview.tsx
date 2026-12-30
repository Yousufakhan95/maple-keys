import type { FileHandle } from 'expo-file-system'
import { File, Paths } from 'expo-file-system'
import { useCallback, useState } from 'react'
import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { z as schema_fromLibrary_api } from 'zod'

import type { Device, Listener, PreviewProps } from './contract'
import { captureDocument_fromSource_api } from './live-document'

const event_fromBridge_api = schema_fromLibrary_api.discriminatedUnion('type', [
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('ready'),
    extension: schema_fromLibrary_api.enum(['mp4', 'webm']),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('error'),
    reason: schema_fromLibrary_api.string().max(1000),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('frame'),
    jpeg: schema_fromLibrary_api.base64().max(150000),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('photo'),
    jpeg: schema_fromLibrary_api.base64().max(8000000),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('audio'),
    pcm: schema_fromLibrary_api.base64().max(65536),
    rate: schema_fromLibrary_api.number().int().min(8000).max(192000),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('chunk'),
    bytes: schema_fromLibrary_api.base64().max(65536),
  }),
  schema_fromLibrary_api.object({
    type: schema_fromLibrary_api.literal('progress'),
    seconds: schema_fromLibrary_api.number().nonnegative(),
  }),
  schema_fromLibrary_api.object({ type: schema_fromLibrary_api.literal('stopped') }),
])
type Command =
  | { type: 'record'; frames: boolean }
  | { type: 'listen'; enabled: boolean }
  | { type: 'play'; pcm: string }
  | { type: 'stop' | 'photo' | 'clear' | 'close' }
type PendingFile = {
  resolve: (uri_fromCapture_component: string) => void
  reject: (error_fromCapture_component: Error) => void
}
type Recording = PendingFile & {
  phase: 'recording' | 'stopping'
  file: File
  handle: FileHandle
  progress: Parameters<Device['start']>[0]
}
function decodeBytes(encoded_fromBridge_api: string) {
  return Uint8Array.from(atob(encoded_fromBridge_api), (byte_fromBinary_api) =>
    byte_fromBinary_api.charCodeAt(0),
  )
}
function createBridge(
  createFile_fromInjection_component: (extension_fromInput_component: string) => File,
) {
  let view_fromRef_component: WebView<unknown> | null = null
  let phase_fromCapture_component: 'loading' | 'ready' | 'closed' = 'loading'
  let listener_fromDevice_component: Listener | undefined
  let recording_fromCapture_component: Recording | undefined
  let photo_fromCapture_component: PendingFile | undefined
  let frame_fromCamera_component: string | undefined
  let timeout_fromCapture_component: ReturnType<typeof setTimeout> | undefined
  let ready_fromView_component: PreviewProps['ready'] = () => undefined
  let error_fromView_component: PreviewProps['error'] = () => undefined
  function sendCommand(command_fromDevice_component: Command) {
    view_fromRef_component?.injectJavaScript(
      `window.patryCapture && window.patryCapture(${JSON.stringify(command_fromDevice_component)}); true;`,
    )
  }
  function disconnect() {
    if (phase_fromCapture_component === 'closed') return
    phase_fromCapture_component = 'closed'
    clearTimeout(timeout_fromCapture_component)
    sendCommand({ type: 'close' })
    view_fromRef_component = null
    frame_fromCamera_component = undefined
    listener_fromDevice_component = undefined
    const recording_fromPending_component = recording_fromCapture_component
    recording_fromCapture_component = undefined
    if (recording_fromPending_component) {
      try {
        recording_fromPending_component.handle.close()
        recording_fromPending_component.file.delete()
      } catch {
        error_fromView_component('The temporary recording could not be cleared.')
      } finally {
        recording_fromPending_component.reject(Error('Recording interrupted.'))
      }
    }
    photo_fromCapture_component?.reject(Error('Photo interrupted.'))
    photo_fromCapture_component = undefined
    ready_fromView_component(null)
  }
  function failCapture(reason_fromCapture_component: string) {
    if (phase_fromCapture_component === 'closed') return
    listener_fromDevice_component?.unavailable()
    try {
      disconnect()
    } finally {
      error_fromView_component(reason_fromCapture_component)
    }
  }
  function expectResponse(reason_fromTimeout_component: string) {
    clearTimeout(timeout_fromCapture_component)
    timeout_fromCapture_component = setTimeout(() => {
      failCapture(reason_fromTimeout_component)
    }, 15000)
  }
  const device_fromBridge_component: Device = {
    frame() {
      const latest_fromCamera_component = frame_fromCamera_component
      frame_fromCamera_component = undefined
      return latest_fromCamera_component
    },
    listen(listener_fromInput_component) {
      listener_fromDevice_component = listener_fromInput_component
      sendCommand({ type: 'listen', enabled: true })
      return () => {
        if (listener_fromDevice_component !== listener_fromInput_component) return
        listener_fromDevice_component = undefined
        sendCommand({ type: 'listen', enabled: false })
      }
    },
    playback: {
      play(pcm_fromWorker_component) {
        sendCommand({ type: 'play', pcm: pcm_fromWorker_component })
      },
      clear() {
        sendCommand({ type: 'clear' })
      },
    },
    start(progress_fromInjection_component) {
      if (
        phase_fromCapture_component !== 'ready' ||
        recording_fromCapture_component ||
        photo_fromCapture_component
      )
        return Promise.reject(Error('Camera is not ready to record.'))
      return new Promise<string>(
        (resolve_fromPromise_component, reject_fromPromise_component) => {
          const file_fromCache_component = createFile_fromInjection_component(
            device_fromBridge_component.extension ?? 'mp4',
          )
          const handle_fromFile_component = file_fromCache_component.open()
          recording_fromCapture_component = {
            phase: 'recording',
            file: file_fromCache_component,
            handle: handle_fromFile_component,
            resolve: resolve_fromPromise_component,
            reject: reject_fromPromise_component,
            progress: progress_fromInjection_component,
          }
          frame_fromCamera_component = undefined
          sendCommand({
            type: 'record',
            frames: process.env.EXPO_PUBLIC_GEMINI_FRAMES === '1',
          })
        },
      )
    },
    stop() {
      if (recording_fromCapture_component?.phase !== 'recording') return
      recording_fromCapture_component.phase = 'stopping'
      frame_fromCamera_component = undefined
      expectResponse('The recording did not finish. Please try again.')
      sendCommand({ type: 'stop' })
    },
    photo() {
      if (
        phase_fromCapture_component !== 'ready' ||
        photo_fromCapture_component ||
        recording_fromCapture_component
      )
        return Promise.reject(Error('Camera is not ready to take a photo.'))
      return new Promise<string>(
        (resolve_fromPromise_component, reject_fromPromise_component) => {
          photo_fromCapture_component = {
            resolve: resolve_fromPromise_component,
            reject: reject_fromPromise_component,
          }
          expectResponse('The photo did not finish. Please try again.')
          sendCommand({ type: 'photo' })
        },
      )
    },
  }
  return {
    attach(view_fromInput_component: WebView<unknown>) {
      view_fromRef_component = view_fromInput_component
      phase_fromCapture_component = 'loading'
      return disconnect
    },
    loading(props_fromView_component: PreviewProps) {
      ready_fromView_component = props_fromView_component.ready
      error_fromView_component = props_fromView_component.error
      expectResponse('Camera and microphone could not start. Check permissions.')
    },
    fail: failCapture,
    receive(message_fromView_component: string, props_fromView_component: PreviewProps) {
      if (phase_fromCapture_component === 'closed') return
      ready_fromView_component = props_fromView_component.ready
      error_fromView_component = props_fromView_component.error
      try {
        const event_fromView_component = event_fromBridge_api.parse(
          JSON.parse(message_fromView_component),
        )
        switch (event_fromView_component.type) {
          case 'ready':
            clearTimeout(timeout_fromCapture_component)
            phase_fromCapture_component = 'ready'
            device_fromBridge_component.extension = event_fromView_component.extension
            ready_fromView_component(device_fromBridge_component)
            break
          case 'error':
            failCapture(event_fromView_component.reason)
            break
          case 'audio': {
            if (!listener_fromDevice_component) break
            const bytes_fromMic_component = decodeBytes(event_fromView_component.pcm)
            if (bytes_fromMic_component.byteLength % 4)
              throw Error('Invalid microphone samples.')
            listener_fromDevice_component.samples(
              new Float32Array(bytes_fromMic_component.buffer),
              event_fromView_component.rate,
            )
            break
          }
          case 'frame':
            if (recording_fromCapture_component?.phase === 'recording')
              frame_fromCamera_component = event_fromView_component.jpeg
            break
          case 'progress':
            recording_fromCapture_component?.progress(event_fromView_component.seconds)
            break
          case 'chunk':
            recording_fromCapture_component?.handle.writeBytesSync(
              decodeBytes(event_fromView_component.bytes),
            )
            break
          case 'stopped': {
            const recording_fromPending_component = recording_fromCapture_component
            if (!recording_fromPending_component) break
            clearTimeout(timeout_fromCapture_component)
            if (!recording_fromPending_component.handle.size)
              throw Error('The recording is empty.')
            recording_fromPending_component.handle.close()
            recording_fromCapture_component = undefined
            frame_fromCamera_component = undefined
            recording_fromPending_component.resolve(
              recording_fromPending_component.file.uri,
            )
            break
          }
          case 'photo': {
            const photo_fromPending_component = photo_fromCapture_component
            if (!photo_fromPending_component) break
            const file_fromCache_component = createFile_fromInjection_component('jpg')
            file_fromCache_component.writeSync(decodeBytes(event_fromView_component.jpeg))
            clearTimeout(timeout_fromCapture_component)
            photo_fromCapture_component = undefined
            photo_fromPending_component.resolve(file_fromCache_component.uri)
          }
        }
      } catch (error_fromCapture_component) {
        failCapture(
          error_fromCapture_component instanceof Error
            ? error_fromCapture_component.message
            : 'Live capture was interrupted.',
        )
      }
    },
  }
}
const source_fromCapture_component = {
  html: captureDocument_fromSource_api,
  baseUrl: 'https://patry-capture.invalid/',
}
export function LivePreview(props_fromCaller_component: PreviewProps) {
  const [bridge_fromState_component] = useState(() =>
    createBridge((extension_fromInput_component) => {
      const file_fromCache_component = new File(
        Paths.cache,
        `patry-${String(Date.now())}-${Math.random().toString(36).slice(2)}.${extension_fromInput_component}`,
      )
      file_fromCache_component.create()
      return file_fromCache_component
    }),
  )
  const attach_fromHook_component = useCallback(
    (view_fromRef_component: WebView<unknown> | null) => {
      if (view_fromRef_component)
        return bridge_fromState_component.attach(view_fromRef_component)
      return undefined
    },
    [bridge_fromState_component],
  )
  return (
    <WebView<unknown>
      ref={attach_fromHook_component}
      containerStyle={StyleSheet.absoluteFill}
      source={source_fromCapture_component}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(request_fromView_component) =>
        request_fromView_component.url === 'about:blank' ||
        request_fromView_component.url === source_fromCapture_component.baseUrl
      }
      onOpenWindow={() => undefined}
      javaScriptCanOpenWindowsAutomatically={false}
      setSupportMultipleWindows
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
      allowsFullscreenVideo={false}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never"
      domStorageEnabled={false}
      cacheEnabled={false}
      scrollEnabled={false}
      bounces={false}
      onLoadStart={() => {
        bridge_fromState_component.loading(props_fromCaller_component)
      }}
      onMessage={(event_fromView_component) => {
        bridge_fromState_component.receive(
          event_fromView_component.nativeEvent.data,
          props_fromCaller_component,
        )
      }}
      onError={() => {
        bridge_fromState_component.fail('Live camera could not load.')
      }}
      onContentProcessDidTerminate={() => {
        bridge_fromState_component.fail('Live camera was interrupted.')
      }}
      onRenderProcessGone={() => {
        bridge_fromState_component.fail('Live camera was interrupted.')
      }}
    />
  )
}

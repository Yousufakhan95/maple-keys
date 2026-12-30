import { useCallback } from 'react'

import type { Device, Inputs, PreviewProps } from './contract'
import { voicePlayer } from './playback-audio.web'

function stopStream(stream_fromDevice_api: MediaStream) {
  stream_fromDevice_api.getTracks().forEach((track_fromStream_api) => {
    track_fromStream_api.stop()
  })
}
async function requestPermission(kind_fromInput_api: 'audio' | 'video') {
  try {
    const stream_fromDevice_api = await navigator.mediaDevices.getUserMedia({
      [kind_fromInput_api]: true,
    })
    stopStream(stream_fromDevice_api)
    return true
  } catch {
    return false
  }
}
export async function requestInputs(): Promise<Inputs> {
  return {
    camera: await requestPermission('video'),
    microphone: await requestPermission('audio'),
  }
}
export async function checkInputs(): Promise<Inputs> {
  async function granted(name_fromInput_api: PermissionName) {
    try {
      return (
        (await navigator.permissions.query({ name: name_fromInput_api })).state ===
        'granted'
      )
    } catch {
      return false
    }
  }
  return { camera: await granted('camera'), microphone: await granted('microphone') }
}
function supportsReplay(
  video_fromInput_api: HTMLVideoElement,
): video_fromInput_api is HTMLVideoElement & { captureStream: () => MediaStream } {
  return (
    'captureStream' in video_fromInput_api &&
    typeof video_fromInput_api.captureStream === 'function'
  )
}

function exposureCheck(video_fromInput_api: HTMLVideoElement) {
  const canvas_fromDocument_api = document.createElement('canvas')
  canvas_fromDocument_api.width = 32
  canvas_fromDocument_api.height = 24
  const context_fromCanvas_api = canvas_fromDocument_api.getContext('2d', {
    willReadFrequently: true,
  })
  let enabled_fromCamera_api = true
  return () => {
    if (
      !enabled_fromCamera_api ||
      !context_fromCanvas_api ||
      !video_fromInput_api.videoWidth
    )
      return null
    try {
      context_fromCanvas_api.drawImage(video_fromInput_api, 0, 0, 32, 24)
      const pixels_fromFrame_api = context_fromCanvas_api.getImageData(0, 0, 32, 24).data
      let dark_fromFrame_api = 0
      let bright_fromFrame_api = 0
      for (
        let index_fromFrame_api = 0;
        index_fromFrame_api < pixels_fromFrame_api.length;
        index_fromFrame_api += 4
      ) {
        const light_fromFrame_api =
          (pixels_fromFrame_api[index_fromFrame_api] ?? 0) +
          (pixels_fromFrame_api[index_fromFrame_api + 1] ?? 0) +
          (pixels_fromFrame_api[index_fromFrame_api + 2] ?? 0)
        if (light_fromFrame_api < 75) dark_fromFrame_api++
        if (light_fromFrame_api > 735) bright_fromFrame_api++
      }
      const threshold_fromFrame_api = (0.9 * pixels_fromFrame_api.length) / 4
      if (dark_fromFrame_api > threshold_fromFrame_api)
        return 'The view is dark. Can you add more light or change angles?'
      if (bright_fromFrame_api > threshold_fromFrame_api)
        return 'The view is washed out. Can you angle the camera away from the light?'
    } catch {
      enabled_fromCamera_api = false
    }
    return null
  }
}

function device(
  stream_fromInput_api: MediaStream,
  video_fromInput_api: HTMLVideoElement,
  sample_fromInput_api: boolean,
): Device {
  const player_fromDevice_api = voicePlayer()
  let recorder_fromDevice_api: MediaRecorder | undefined
  return {
    playback: player_fromDevice_api,
    replayEnded: () => sample_fromInput_api && video_fromInput_api.ended,
    frame: () => {
      if (
        process.env.EXPO_PUBLIC_GEMINI_FRAMES !== '1' ||
        !video_fromInput_api.videoWidth ||
        !video_fromInput_api.videoHeight
      )
        return
      const canvas_fromDocument_api = document.createElement('canvas')
      const scale_fromVideo_api =
        512 / Math.max(video_fromInput_api.videoWidth, video_fromInput_api.videoHeight)
      canvas_fromDocument_api.width = Math.round(
        video_fromInput_api.videoWidth * scale_fromVideo_api,
      )
      canvas_fromDocument_api.height = Math.round(
        video_fromInput_api.videoHeight * scale_fromVideo_api,
      )
      try {
        const context_fromCanvas_api = canvas_fromDocument_api.getContext('2d')
        if (!context_fromCanvas_api) return
        context_fromCanvas_api.drawImage(
          video_fromInput_api,
          0,
          0,
          canvas_fromDocument_api.width,
          canvas_fromDocument_api.height,
        )
        return canvas_fromDocument_api.toDataURL('image/jpeg', 0.65).split(',')[1]
      } catch {
        return
      }
    },
    checkExposure: exposureCheck(video_fromInput_api),
    listen(listener_fromInput_api) {
      const context_fromMic_api = new AudioContext({ sampleRate: 16000 })
      player_fromDevice_api.attach(context_fromMic_api)
      const source_fromMic_api =
        context_fromMic_api.createMediaStreamSource(stream_fromInput_api)
      const module_fromAudio_api = URL.createObjectURL(
        new Blob(
          [
            `
        class InspectionSamples extends AudioWorkletProcessor {
          process(inputs_fromMic_api) {
            const channel_fromMic_api = inputs_fromMic_api[0]?.[0]
            if (channel_fromMic_api) this.port.postMessage(channel_fromMic_api)
            return true
          }
        }
        registerProcessor('inspection-samples', InspectionSamples)
      `,
          ],
          { type: 'text/javascript' },
        ),
      )
      let processor_fromMic_api: AudioWorkletNode | undefined
      void Promise.all([
        context_fromMic_api.resume(),
        context_fromMic_api.audioWorklet.addModule(module_fromAudio_api),
      ])
        .then(() => {
          if (context_fromMic_api.state === 'closed') return
          processor_fromMic_api = new AudioWorkletNode(
            context_fromMic_api,
            'inspection-samples',
          )
          processor_fromMic_api.port.onmessage = (
            event_fromMic_api: MessageEvent<Float32Array>,
          ) => {
            listener_fromInput_api.samples(
              event_fromMic_api.data,
              context_fromMic_api.sampleRate,
            )
          }
          source_fromMic_api.connect(processor_fromMic_api)
          processor_fromMic_api.connect(context_fromMic_api.destination)
        })
        .catch(listener_fromInput_api.unavailable)
        .finally(() => {
          URL.revokeObjectURL(module_fromAudio_api)
        })
      return () => {
        processor_fromMic_api?.port.close()
        source_fromMic_api.disconnect()
        processor_fromMic_api?.disconnect()
        void context_fromMic_api.close()
      }
    },
    start: (progress_fromInjection_api) =>
      new Promise((resolve_fromPromise_api, reject_fromPromise_api) => {
        const recording_fromDevice_api = new MediaRecorder(stream_fromInput_api, {
          videoBitsPerSecond: 1900000,
          audioBitsPerSecond: 96000,
        })
        recorder_fromDevice_api = recording_fromDevice_api
        const chunks_fromStream_api: Blob[] = []
        const started_fromClock_api = performance.now()
        recording_fromDevice_api.ondataavailable = (event_fromRecorder_api) => {
          if (event_fromRecorder_api.data.size)
            chunks_fromStream_api.push(event_fromRecorder_api.data)
        }
        recording_fromDevice_api.start(500)
        if (sample_fromInput_api)
          void video_fromInput_api.play().catch(() => {
            recording_fromDevice_api.stop()
          })
        const timer_fromClock_api = window.setInterval(() => {
          progress_fromInjection_api((performance.now() - started_fromClock_api) / 1000)
        }, 200)
        recording_fromDevice_api.onerror = () => {
          window.clearInterval(timer_fromClock_api)
          reject_fromPromise_api(Error('Recording interrupted'))
        }
        recording_fromDevice_api.onstop = () => {
          window.clearInterval(timer_fromClock_api)
          if (!chunks_fromStream_api.length) {
            reject_fromPromise_api(Error('Empty recording'))
            return
          }
          resolve_fromPromise_api(
            URL.createObjectURL(
              new Blob(chunks_fromStream_api, {
                type: recording_fromDevice_api.mimeType,
              }),
            ),
          )
        }
      }),
    stop: () => {
      if (sample_fromInput_api) video_fromInput_api.pause()
      if (recorder_fromDevice_api?.state === 'recording') recorder_fromDevice_api.stop()
    },
    photo: () =>
      new Promise((resolve_fromPromise_api, reject_fromPromise_api) => {
        const canvas_fromDocument_api = document.createElement('canvas')
        canvas_fromDocument_api.width = video_fromInput_api.videoWidth
        canvas_fromDocument_api.height = video_fromInput_api.videoHeight
        canvas_fromDocument_api.getContext('2d')?.drawImage(video_fromInput_api, 0, 0)
        canvas_fromDocument_api.toBlob(
          (blob_fromPhoto_api) => {
            if (blob_fromPhoto_api)
              resolve_fromPromise_api(URL.createObjectURL(blob_fromPhoto_api))
            else reject_fromPromise_api(Error('Photo failed'))
          },
          'image/jpeg',
          0.95,
        )
      }),
  }
}
export function Preview({
  inputs: inputs_fromProps_component,
  muted: muted_fromProps_component,
  ready: ready_fromProps_component,
  error: error_fromProps_component,
}: PreviewProps) {
  const attach_fromHook_component = useCallback(
    (video_fromRef_component: HTMLVideoElement | null) => {
      if (!video_fromRef_component) return
      let active_fromView_component = true
      let stream_fromDevice_component: MediaStream | undefined
      async function connect(element_fromInput_component: HTMLVideoElement) {
        try {
          if (inputs_fromProps_component.sample) {
            const video_fromSample_component = element_fromInput_component
            if (!supportsReplay(video_fromSample_component))
              throw Error('Replay requires captureStream')
            video_fromSample_component.crossOrigin = 'anonymous'
            video_fromSample_component.src = inputs_fromProps_component.sample
            await new Promise<void>(
              (resolve_fromLoad_component, reject_fromLoad_component) => {
                video_fromSample_component.onloadeddata = () => {
                  resolve_fromLoad_component()
                }
                video_fromSample_component.onerror = () => {
                  reject_fromLoad_component(Error('Replay unavailable'))
                }
              },
            )
            if (!active_fromView_component) return
            const feed_fromSample_component = video_fromSample_component.captureStream()
            if (muted_fromProps_component)
              feed_fromSample_component
                .getAudioTracks()
                .forEach((track_fromStream_component) => {
                  feed_fromSample_component.removeTrack(track_fromStream_component)
                })
            stream_fromDevice_component = feed_fromSample_component
            const capture_fromSample_component = device(
              feed_fromSample_component,
              video_fromSample_component,
              true,
            )
            video_fromSample_component.onended = capture_fromSample_component.stop
            ready_fromProps_component(capture_fromSample_component)
            return
          }
          const feed_fromDevice_component = await navigator.mediaDevices.getUserMedia({
            video: inputs_fromProps_component.camera
              ? { facingMode: { ideal: 'environment' } }
              : false,
            audio: inputs_fromProps_component.microphone && !muted_fromProps_component,
          })
          if (!active_fromView_component) {
            stopStream(feed_fromDevice_component)
            return
          }
          stream_fromDevice_component = feed_fromDevice_component
          element_fromInput_component.srcObject = feed_fromDevice_component
          await element_fromInput_component.play()
          if (!element_fromInput_component.isConnected) return
          const capture_fromDevice_component = device(
            feed_fromDevice_component,
            element_fromInput_component,
            false,
          )
          feed_fromDevice_component.getTracks().forEach((track_fromStream_component) => {
            track_fromStream_component.onended = () => {
              capture_fromDevice_component.stop()
              error_fromProps_component('Input disconnected. Check permissions.')
            }
          })
          ready_fromProps_component(capture_fromDevice_component)
        } catch {
          if (active_fromView_component)
            error_fromProps_component(
              inputs_fromProps_component.sample
                ? 'Replay unavailable. Try Chrome.'
                : 'Cannot access media. Continue with notes.',
            )
        }
      }
      void connect(video_fromRef_component)
      return () => {
        active_fromView_component = false
        ready_fromProps_component(null)
        if (stream_fromDevice_component) stopStream(stream_fromDevice_component)
      }
    },
    [
      inputs_fromProps_component,
      muted_fromProps_component,
      ready_fromProps_component,
      error_fromProps_component,
    ],
  )
  return (
    <video
      ref={attach_fromHook_component}
      autoPlay={!inputs_fromProps_component.sample}
      playsInline
      muted={!inputs_fromProps_component.sample || muted_fromProps_component}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        visibility: inputs_fromProps_component.camera ? 'visible' : 'hidden',
      }}
    />
  )
}

export type Inputs = {
  camera: boolean
  microphone: boolean
  sample?: string
  pairingCode?: string
}
export type Listener = {
  samples: (pcm_fromMic_api: Float32Array, rate_fromMic_api: number) => void
  unavailable: () => void
}
export type Device = {
  playback?: { play: (pcm_fromWorker_api: string) => void; clear: () => void }
  extension?: 'mp4' | 'webm'
  frame?: () => string | undefined
  replayEnded?: () => boolean
  checkExposure?: () => string | null
  listen?: (listener_fromInput_api: Listener) => () => void
  start: (
    progress_fromInjection_component: (seconds_fromClock_component: number) => void,
  ) => Promise<string>
  stop: () => void
  photo: () => Promise<string>
}
export type PreviewProps = {
  inputs: Inputs
  muted: boolean
  ready: (device_fromPreview_component: Device | null) => void
  error: (reason_fromPreview_component: string) => void
}

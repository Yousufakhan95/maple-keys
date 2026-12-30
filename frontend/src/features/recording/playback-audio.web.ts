export function voicePlayer() {
  let context_fromDevice_api: AudioContext | undefined
  const queue_fromWorker_api = new Set<AudioBufferSourceNode>()
  let next_fromClock_api = 0
  function clear() {
    for (const source_fromQueue_api of queue_fromWorker_api) source_fromQueue_api.stop()
    queue_fromWorker_api.clear()
    next_fromClock_api = 0
  }
  return {
    attach(context_fromMic_api: AudioContext) {
      context_fromDevice_api = context_fromMic_api
    },
    clear,
    play(pcm_fromWorker_api: string) {
      const context_fromMic_api = context_fromDevice_api
      if (!context_fromMic_api || context_fromMic_api.state === 'closed') return
      const raw_fromAudio_api = atob(pcm_fromWorker_api)
      const samples_fromAudio_api = new Int16Array(
        Uint8Array.from(raw_fromAudio_api, (byte_fromAudio_api) =>
          byte_fromAudio_api.charCodeAt(0),
        ).buffer,
      )
      const audio_fromWorker_api = context_fromMic_api.createBuffer(
        1,
        samples_fromAudio_api.length,
        24000,
      )
      const channel_fromAudio_api = audio_fromWorker_api.getChannelData(0)
      samples_fromAudio_api.forEach((sample_fromAudio_api, index_fromAudio_api) => {
        channel_fromAudio_api[index_fromAudio_api] = sample_fromAudio_api / 32768
      })
      const source_fromAudio_api = context_fromMic_api.createBufferSource()
      source_fromAudio_api.buffer = audio_fromWorker_api
      source_fromAudio_api.connect(context_fromMic_api.destination)
      if (next_fromClock_api - context_fromMic_api.currentTime > 12) clear()
      next_fromClock_api = Math.max(next_fromClock_api, context_fromMic_api.currentTime)
      queue_fromWorker_api.add(source_fromAudio_api)
      source_fromAudio_api.onended = () => {
        queue_fromWorker_api.delete(source_fromAudio_api)
      }
      source_fromAudio_api.start(next_fromClock_api)
      next_fromClock_api += audio_fromWorker_api.duration
    },
  }
}

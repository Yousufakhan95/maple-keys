export const captureDocument_fromSource_api = String.raw`<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">
<style>html,body,video{margin:0;width:100%;height:100%;overflow:hidden;background:#111}video{object-fit:cover}</style></head>
<body><video id="preview" autoplay muted playsinline webkit-playsinline></video><script>
(() => {
  const video_fromDocument_api = document.getElementById('preview');
  const canvas_fromDocument_api = document.createElement('canvas');
  const context_fromCanvas_api = canvas_fromDocument_api.getContext('2d');
  const sources_fromPlayback_api = new Set();
  let stream_fromCamera_api;
  let context_fromAudio_api;
  let source_fromMicrophone_api;
  let processor_fromMicrophone_api;
  let recorder_fromCapture_api;
  let pending_fromCapture_api = Promise.resolve();
  let timer_fromCapture_api;
  let listening_fromBridge_api = false;
  let closed_fromBridge_api = false;
  let nextTime_fromPlayback_api = 0;
  let mime_fromCapture_api;
  function sendEvent(event_fromCapture_api) {
    if (!closed_fromBridge_api) window.ReactNativeWebView.postMessage(JSON.stringify(event_fromCapture_api));
  }
  function encodeBytes(bytes_fromInput_api) {
    let binary_fromBytes_api = '';
    for (let index_fromBytes_api = 0; index_fromBytes_api < bytes_fromInput_api.length; index_fromBytes_api += 8192)
      binary_fromBytes_api += String.fromCharCode(...bytes_fromInput_api.subarray(index_fromBytes_api, index_fromBytes_api + 8192));
    return btoa(binary_fromBytes_api);
  }
  function clearPlayback() {
    sources_fromPlayback_api.forEach((source_fromQueue_api) => source_fromQueue_api.stop());
    sources_fromPlayback_api.clear();
    nextTime_fromPlayback_api = 0;
  }
  function closeCapture() {
    if (closed_fromBridge_api) return;
    closed_fromBridge_api = true;
    clearInterval(timer_fromCapture_api);
    clearPlayback();
    if (recorder_fromCapture_api && recorder_fromCapture_api.state !== 'inactive') recorder_fromCapture_api.stop();
    if (stream_fromCamera_api) stream_fromCamera_api.getTracks().forEach((track_fromStream_api) => track_fromStream_api.stop());
    if (processor_fromMicrophone_api) processor_fromMicrophone_api.disconnect();
    if (source_fromMicrophone_api) source_fromMicrophone_api.disconnect();
    if (context_fromAudio_api) void context_fromAudio_api.close().catch(() => {});
    video_fromDocument_api.srcObject = null;
  }
  function failCapture(reason_fromCapture_api) {
    sendEvent({ type: 'error', reason: reason_fromCapture_api });
    closeCapture();
  }
  function captureImage(longest_fromInput_api, quality_fromInput_api) {
    if (!video_fromDocument_api.videoWidth || !video_fromDocument_api.videoHeight || !context_fromCanvas_api) throw Error('Camera image unavailable.');
    const scale_fromVideo_api = Math.min(1, longest_fromInput_api / Math.max(video_fromDocument_api.videoWidth, video_fromDocument_api.videoHeight));
    canvas_fromDocument_api.width = Math.round(video_fromDocument_api.videoWidth * scale_fromVideo_api);
    canvas_fromDocument_api.height = Math.round(video_fromDocument_api.videoHeight * scale_fromVideo_api);
    context_fromCanvas_api.drawImage(video_fromDocument_api, 0, 0, canvas_fromDocument_api.width, canvas_fromDocument_api.height);
    return canvas_fromDocument_api.toDataURL('image/jpeg', quality_fromInput_api).split(',')[1];
  }
  async function sendChunk(blob_fromCapture_api) {
    for (let offset_fromBlob_api = 0; offset_fromBlob_api < blob_fromCapture_api.size; offset_fromBlob_api += 49152) {
      if (closed_fromBridge_api) return;
      const bytes_fromBlob_api = new Uint8Array(await blob_fromCapture_api.slice(offset_fromBlob_api, offset_fromBlob_api + 49152).arrayBuffer());
      sendEvent({ type: 'chunk', bytes: encodeBytes(bytes_fromBlob_api) });
    }
  }
  function startRecording(frames_fromBridge_api) {
    if (recorder_fromCapture_api && recorder_fromCapture_api.state !== 'inactive') throw Error('Recording already active.');
    recorder_fromCapture_api = new MediaRecorder(stream_fromCamera_api, { mimeType: mime_fromCapture_api, videoBitsPerSecond: 1900000, audioBitsPerSecond: 96000 });
    pending_fromCapture_api = Promise.resolve();
    recorder_fromCapture_api.ondataavailable = (event_fromRecorder_api) => {
      pending_fromCapture_api = pending_fromCapture_api.then(() => sendChunk(event_fromRecorder_api.data)).catch(() => failCapture('Could not save the recording.'));
    };
    recorder_fromCapture_api.onerror = () => failCapture('Recording was interrupted.');
    recorder_fromCapture_api.onstop = () => {
      clearInterval(timer_fromCapture_api);
      void pending_fromCapture_api.then(() => sendEvent({ type: 'stopped' }));
    };
    const started_fromClock_api = performance.now();
    let sampled_fromClock_api = 0;
    recorder_fromCapture_api.start(500);
    timer_fromCapture_api = setInterval(() => {
      if (recorder_fromCapture_api.state !== 'recording') return;
      const elapsed_fromClock_api = performance.now() - started_fromClock_api;
      sendEvent({ type: 'progress', seconds: elapsed_fromClock_api / 1000 });
      if (frames_fromBridge_api && elapsed_fromClock_api - sampled_fromClock_api >= 1000) {
        sampled_fromClock_api = elapsed_fromClock_api;
        if (!video_fromDocument_api.videoWidth || !video_fromDocument_api.videoHeight) return;
        try {
          const image_fromCamera_api = captureImage(512, .65);
          if (image_fromCamera_api.length <= 150000) sendEvent({ type: 'frame', jpeg: image_fromCamera_api });
        } catch {
          frames_fromBridge_api = false;
        }
      }
    }, 250);
  }
  function playAudio(pcm_fromBridge_api) {
    const binary_fromBridge_api = atob(pcm_fromBridge_api);
    if (!binary_fromBridge_api.length || binary_fromBridge_api.length % 2) throw Error('Invalid response audio.');
    if (nextTime_fromPlayback_api - context_fromAudio_api.currentTime > 12) clearPlayback();
    const buffer_fromPlayback_api = context_fromAudio_api.createBuffer(1, binary_fromBridge_api.length / 2, 24000);
    const samples_fromBuffer_api = buffer_fromPlayback_api.getChannelData(0);
    for (let index_fromAudio_api = 0; index_fromAudio_api < samples_fromBuffer_api.length; index_fromAudio_api++) {
      const value_fromPcm_api = binary_fromBridge_api.charCodeAt(index_fromAudio_api * 2) | (binary_fromBridge_api.charCodeAt(index_fromAudio_api * 2 + 1) << 8);
      samples_fromBuffer_api[index_fromAudio_api] = (value_fromPcm_api >= 32768 ? value_fromPcm_api - 65536 : value_fromPcm_api) / 32768;
    }
    const source_fromPlayback_api = context_fromAudio_api.createBufferSource();
    source_fromPlayback_api.buffer = buffer_fromPlayback_api;
    source_fromPlayback_api.connect(context_fromAudio_api.destination);
    source_fromPlayback_api.onended = () => {
      sources_fromPlayback_api.delete(source_fromPlayback_api);
      source_fromPlayback_api.disconnect();
    };
    sources_fromPlayback_api.add(source_fromPlayback_api);
    const start_fromPlayback_api = Math.max(context_fromAudio_api.currentTime + .02, nextTime_fromPlayback_api);
    source_fromPlayback_api.start(start_fromPlayback_api);
    nextTime_fromPlayback_api = start_fromPlayback_api + buffer_fromPlayback_api.duration;
    void context_fromAudio_api.resume().catch(clearPlayback);
  }
  window.patryCapture = (command_fromBridge_api) => {
    if (closed_fromBridge_api) return;
    try {
      switch (command_fromBridge_api.type) {
        case 'record': startRecording(command_fromBridge_api.frames); break;
        case 'stop':
          clearInterval(timer_fromCapture_api);
          if (recorder_fromCapture_api && recorder_fromCapture_api.state === 'recording') recorder_fromCapture_api.stop();
          break;
        case 'listen': listening_fromBridge_api = command_fromBridge_api.enabled; break;
        case 'photo': sendEvent({ type: 'photo', jpeg: captureImage(1920, .92) }); break;
        case 'play':
          try { playAudio(command_fromBridge_api.pcm); } catch { clearPlayback(); }
          break;
        case 'clear': clearPlayback(); break;
        case 'close': closeCapture(); break;
      }
    } catch (error_fromCapture_api) {
      failCapture(error_fromCapture_api instanceof Error ? error_fromCapture_api.message : 'Capture unavailable.');
    }
  };
  window.addEventListener('pagehide', closeCapture);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) failCapture('Camera paused while the app is in the background.');
  });
  window.addEventListener('error', () => failCapture('Live capture was interrupted.'));
  async function connectCapture() {
    try {
      mime_fromCapture_api = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((candidate_fromList_api) => MediaRecorder.isTypeSupported(candidate_fromList_api));
      if (!mime_fromCapture_api) throw Error('Video recording is unavailable on this device.');
      const media_fromDevice_api = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (closed_fromBridge_api) {
        media_fromDevice_api.getTracks().forEach((track_fromStream_api) => track_fromStream_api.stop());
        return;
      }
      stream_fromCamera_api = media_fromDevice_api;
      media_fromDevice_api.getTracks().forEach((track_fromStream_api) => {
        track_fromStream_api.onended = () => failCapture('Camera or microphone disconnected. Check permissions.');
      });
      video_fromDocument_api.srcObject = media_fromDevice_api;
      await video_fromDocument_api.play();
      if (closed_fromBridge_api) return;
      context_fromAudio_api = new AudioContext({ latencyHint: 'interactive' });
      source_fromMicrophone_api = context_fromAudio_api.createMediaStreamSource(media_fromDevice_api);
      processor_fromMicrophone_api = context_fromAudio_api.createScriptProcessor(2048, 1, 1);
      processor_fromMicrophone_api.onaudioprocess = (event_fromAudio_api) => {
        if (!listening_fromBridge_api || closed_fromBridge_api) return;
        const samples_fromMicrophone_api = event_fromAudio_api.inputBuffer.getChannelData(0);
        sendEvent({ type: 'audio', pcm: encodeBytes(new Uint8Array(samples_fromMicrophone_api.buffer, samples_fromMicrophone_api.byteOffset, samples_fromMicrophone_api.byteLength)), rate: context_fromAudio_api.sampleRate });
      };
      source_fromMicrophone_api.connect(processor_fromMicrophone_api);
      processor_fromMicrophone_api.connect(context_fromAudio_api.destination);
      await context_fromAudio_api.resume();
      sendEvent({ type: 'ready', extension: mime_fromCapture_api.startsWith('video/mp4') ? 'mp4' : 'webm' });
    } catch (error_fromCapture_api) {
      failCapture(error_fromCapture_api instanceof Error ? error_fromCapture_api.message : 'Cannot access camera and microphone. Check permissions.');
    }
  }
  void connectCapture();
})();
</script></body></html>`

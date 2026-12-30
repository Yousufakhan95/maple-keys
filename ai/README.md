# Inspection assistant

## Run the phone demo

Use a permission-cleared MP4 with audio at `dev-media/move-in/tour.mp4` and the Python environment described below. Install the frontend dependencies with `(cd frontend && bun install --frozen-lockfile)`. Run these commands from the project root.

The LAN demo exposes the inspection draft to other devices on your network. The pairing code protects the assistant endpoints only. Use a trusted network and synthetic data. The demo uses HTTP by default. To encrypt the live API connection, set `PATRY_TLS_CERT` and `PATRY_TLS_KEY` to a certificate chain and private key. Both the host and the phone must trust the certificate for the LAN address.

1. For local speech recognition and spoken suggestions, run `./ai/replay move-in --live --lan`. This mode makes no model requests to Google.
2. Connect the phone to the same network. Open the Expo Go link or scan the QR code with Expo Go for SDK 58.
3. Open **Willow Court (Demo)** and **Unit 210**. Enter the printed 12-character code in **Live pairing code**. Leave it blank to record without assistance.
4. Choose **Allow camera and mic**, **Resume move-in**, then **Record**. Say "Entrance, door and lock. The latch sticks. Rate it three." Pause for the suggestion. Check it before accepting or rejecting it.
5. Tap **Pause** to save the clip. Keep clips short enough for the 64 MiB upload limit. Tap **End** and **Continue to review** to check the evidence.

For a computer demo, omit `--lan`, open the printed web address in Chrome and choose **Use replay as camera** after entering the code. Both voices in that sample are prerecorded. Use your camera and mic to demonstrate live replies.

### Add Antigravity guidance

Select a Gemini model in the signed-in Antigravity CLI. Check access with `agy login --status` and quota with `agy usage`. Use `agy login --no-browser` to sign in on a remote machine. Run `./ai/replay move-in --antigravity --frames --lan` and follow the same pairing steps. This uses your Antigravity account and consumes its quota. It does not use a Gemini Developer API key. Only share footage and speech that you have permission to send.

Whisper runs on the host. The Go API forwards the session to a private worker. Antigravity receives checklist labels, initial completion status and transcribed speech. With `--frames`, the phone also sends up to one JPEG per second to the host. The worker includes up to three recent images with each prompt and requests visual guidance after 20 seconds without a prompt. Omit `--frames` to keep images out of the assistant. The phone reads short replies aloud. Dictation and approval stay local to the app and host. If Antigravity disconnects or times out, dictation continues.

### Use Gemini Live with a separate API key

Only run `./ai/replay move-in --live --gemini --frames --lan` if you want to use a separately billed Gemini API project. This mode streams microphone audio and camera frames to Gemini Live. It plays returned voice audio and shows proposed checklist changes for approval. Omit `--frames` for voice only. Both cloud modes limit each assistant session to ten minutes. Pause and resume to start a fresh session.

## Replay a furnished move-in

Run `./ai/replay move-in` from the repository root. This uses the local walkthrough at `dev-media/move-in/tour.mp4`, the Maple Court checklist in `sample/` and the Python environment below. The video stays in the ignored `dev-media/move-in/` folder. A fresh checkout needs a separate copy of that folder. This scenario does not need the Unit 210 move-out pack.

Wait for **Suggestions ready**. Open the printed web URL and select **Willow Court (Demo)**, then **Unit 210**. Choose **Review draft**. If capture opens, choose **End** and **Continue to review**. Use **Play at** to check a suggestion against the recording. Each run uses a new temporary draft.

For live suggestions, run `./ai/replay move-in --listen` instead. In Chrome, select the same unit, then **Use replay as camera**, **Resume move-in** and **Record**. Stop recording when the clip ends. Both voices are part of the recording. The local service listens to the conversation and proposes notes. It cannot verify defects from the picture or schedule the reminder in the dialogue.

### Talk to Gemini during a replay

With `GEMINI_API_KEY` available to the worker, run `./ai/replay move-in --listen --gemini`. Set `PATRY_MOVE_IN_VIDEO` to use another local MP4 with audio. Use a synthetic or permission-cleared clip. This mode runs on loopback only. Local Whisper transcribes audio. Google receives the transcript, checklist labels, current room and pending suggestion. These calls may incur charges. Add `--frames` only with permission to send small camera snapshots from the web app to Gemini for identifying the item. The default sends no images. When the project runs out of credit, the worker switches to local suggestions for the rest of the session. Restart it after restoring credit.

For a move-out replay, set `PATRY_MOVE_OUT_VIDEO` and run `./ai/replay full --listen` with the private replay pack installed.

Describe one item at a time. Pause until the card appears. Say **Accept it** or **Reject it**, tap a choice, or correct the item aloud. Check the replacement before accepting. Silence leaves the suggestion pending. Check **AI notes** for other suggestions. The manager still reviews and finalizes the report.

## Replay a move-out

Run `./ai/replay quick` from the repository root for a disposable 48-second move-out inspection. Run `./ai/replay` for the full 26-item walkthrough. Both use the existing [replay setup](../README.md) and local English speech recognition.

Wait for "Suggestions ready", then open the printed web URL and choose Maple Court (Replay), Unit 210. Open the draft for review. If the visit opens in capture, choose End and Continue to review. Use Play at to hear the original wording. Add as note creates a manager note. Dismiss leaves it out. Enter ratings and decisions separately. Ctrl+C stops the replay. Use `--lan` only on a trusted network since anyone with access can edit the demo.

## Get notes during recording

From the project root run `./ai/replay quick --listen`. This starts the local Whisper service and the inspection app. It skips the offline analysis step. In Chrome, open the printed web address, choose Maple Court (Replay) and Unit 210, then choose **Use replay as camera**, **Resume move-out** and **Record**. The replay streams the sample through the recorder in real time. Choose **Allow camera and microphone** instead to use your own inputs.

In local mode, say the room and item, describe what you observe, then pause briefly. Whisper transcribes what you say. Local rules match the transcript to the checklist and show two kinds of cards.

- **Suggestion** proposes a note, spoken rating or unchecked reason. Choose **Accept**, **Edit** or **Reject**. Only an accepted change updates the checklist. Spoken approval applies to the active card.
- **Camera request** asks for more light or another angle. The prompt disappears automatically. It does not become an inspection note.

Exposure checks run locally in the browser. They do not establish the condition of the item.

Open **AI notes** during recording to see pending report suggestions in the current clip. Pause or end the recording to send the remaining suggestions to Review after the clip uploads. Revisit them there even if you missed the pop-up. The original recording continues if transcription is unavailable.

For a separate local API and Expo session, run `ai/.venv/bin/python ai/listen.py` and start Expo with `EXPO_PUBLIC_NOTES_PORT=8787`. The app uses the same host as its inspection API. Live notes send short microphone segments and checklist names to that host. In local mode, the worker holds audio in memory and does not send it to Google. Use `--lan` only on a trusted network. The service has no authentication. Web microphone capture needs a secure browser context such as localhost. Native phones also need to support microphone access while the camera records.

## Set up on a new machine

Use Python 3.12 with the existing replay prerequisites. From the repository root run

```sh
python3.12 -m venv ai/.venv
ai/.venv/bin/python -m pip install -r ai/requirements.txt
./ai/replay quick
```

With uv, use `uv venv --python 3.12 ai/.venv` and `uv pip install --python ai/.venv/bin/python -r ai/requirements.txt` instead. The first local run downloads the English Whisper small model into `ai/.cache`. Set `HF_HUB_OFFLINE=1` after download to skip network checks. Local mode transcribes audio on the CPU. Rules match spoken room names, item names and rating phrases. Check numbers, homophones and descriptions against playback.

## Analyze an existing draft

Run `./ai/analyze /path/to/session.json` while the original replay is running. For another visit, pass `--visit "$visitUrl" --recording "$recordingId"` instead of a session file. Use the loopback HTTP address of the Go API, including the port and visit path. Get the server recording ID from the visit response.

By default the command prints findings and saves a private local JSON result under `ai/.cache/analyses/`. This directory contains inspection text. Restrict access and remove it when no longer needed. Add `--publish` to append the transcript and reviewable suggestions to the draft. Reopen the draft to load new entries. Unclear references appear as questions on the transcript. Rating-only lines without classifications stay in the transcript. No command approves suggestions, sets ratings, assigns liability or finalizes a visit.

Gemini classifications appear on review cards with the suggested rating, label, and reason. Enter the rating manually. For a lower move-out rating, the comparison shows the last matching suggestion that you have not dismissed. Choose a manager decision to confirm the label. **Add as note** approves only the observation text. It does not approve the classification. Changing the rating hides suggestions for other ratings.

A repeat run with the same provider, recording and video option reuses the saved result and entry IDs. Retry interrupted writes with the same command. Use separate drafts when comparing providers. The API appends entries, so changing providers on a single draft produces another set of suggestions.

Classification suggestions retain their original rating when you retry after a manual rating change. When republishing an older cached analysis, classified observations get new IDs for the structured format. Transcripts and observations without classifications retain their IDs. The earlier text-only classification remains in the review history.

## Connect Gemini

Create a [Gemini API key](https://aistudio.google.com/apikey) in the intended project. Keep it in the environment of the analysis process or in the ignored `ai/.env` file with permissions 0600. See [.env.example](.env.example) for model overrides. The Antigravity sign-in is separate.

- `./ai/replay quick --gemini` sends the fictional narration and checklist to Google. Gemini Transcribe returns word times. Flash-Lite proposes report notes, spoken ratings, unchecked reasons, clarification questions and classifications for lower ratings. The demo blocks video analysis because its footage depicts unrelated locations.
- `./ai/analyze --visit "$visitUrl" --recording "$recordingId" --gemini --video` also uploads the original video for visual observations. Use only with permission. Omit `--video` for speech alone. Google calls may incur charges even without `--publish`. The client requests deletion of uploaded files after processing.
- `./ai/analyze --visit "$visitUrl" --live` opens a separate Gemini Live conversation using the microphone and speakers of the computer running the command. Use headphones. Google receives the initial checklist and live audio. This voice session cannot change the visit. Ctrl+C ends it.

Use the replay reference files only after analysis, for comparison. The demo can check speech extraction and draft review. It cannot establish real-world damage detection accuracy.

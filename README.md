<img src="assets/icon.svg" width="64" height="64" alt="">

# Maple Keys

Built for a hackathon hosted by Patry. Maple Keys turns a spoken walkthrough into a checklist, compares move-in and move-out evidence, and saves the manager’s decisions in a PDF. See the [submission guide](submission/README.md).

[Open the finished comparison report](submission/inspection-report.pdf) · [See the label classifier](frontend/src/features/comparison/local-classifier.ts)

## Try the inspection

Use Node.js 24, Bun 1.5 and Go 1.27. The example uses the fictional Project 2 move-in and four synthetic photos. It runs on localhost without an API key, a camera or a replay archive.

From the repository root, start the API with a disposable copy of the sample.

```sh
demo=$(mktemp -d)
cp -R sample "$demo/data"
(cd backend && DATA_DIR="$demo/data" go run ./cmd/api)
```

In a second terminal, from the repository root, start the web app.

```sh
cd frontend
bun install --frozen-lockfile
bun start --localhost --web
```

1. Open **Maple Court** and **Unit 210**. Check the move-in record and start a move-out. You can skip recording and continue to review.
2. In **Bedroom**, rate **Door** 2 and add “Fist-sized hole in the door.” Attach [the move-out photo](sample-photos/bedroom-door.jpg). The move-in record has the original photo.
3. In **Living room**, rate **Walls** 4 and enter “Six small nail holes from pictures.” Review the suggested label. Choose **Normal wear** to reproduce the manager’s decision in the PDF.
4. Use the [sample report](submission/inspection-report.pdf) for the remaining ratings and notes, and [these photos](sample-photos/) for the other comparisons. Review all 26 items and approve or change each suggested label before saving the PDF. See [report instructions](frontend/README.md#generate-and-reopen-an-inspection-pdf).

The on-device classifier uses the observation text. The manager decides which label to save. The optional [voice assistant](ai/README.md) can use a local MP4 with speech for a move-in replay. The app is an unauthenticated prototype. Use fictional records and keep it on loopback.

## Check the project

Run `(cd frontend && bun run ci)` and `(cd backend && ./check)`. See the [backend prerequisites](backend/README.md).

## Optional private replay

The following commands are for maintainers with the separate media pack.

Use Node.js 24, Bun 1.5, Go 1.27 and Python 3. Ask the project maintainer for the private `unit-210.zip` replay pack over an approved file channel. The pack includes a Python preparation script. Use only the trusted project copy.

From the repository root, install dependencies and extract the pack once. Replace the example archive path with your local path.

```sh
(cd frontend && bun install --frozen-lockfile)
python3 -m zipfile -e /path/to/unit-210.zip dev-media
./replay quick --local
```

The archive contains its own `unit-210/` folder. Check that `dev-media/unit-210/tools/prepare.py` and `dev-media/unit-210/media/quick.mp4` exist. Keep both the archive and extracted files private. Git ignores the entire `dev-media/` directory. The same pack works with [AI replay](ai/README.md).

The local command prints a web URL and a session file after importing the clip. Press Ctrl+C to stop it before starting a phone replay.

On a trusted network, run `./replay` from the project root. Anyone who can reach the demo API on that network can read and edit the replay. For a shorter walkthrough, run `./replay quick`. If Expo picks the wrong network, set `LAN_IP` to this computer's private IPv4 address on the phone's network.

1. Connect your phone to the same network. Scan the terminal QR code with Expo Go for SDK 58. On iPhone, use the Camera app.
2. Open **Maple Court (Replay)**, then **Unit 210**. Choose **Resume move-out**. You can leave the camera and microphone off.
3. Tap **End**, then **Continue to review**. Under **Recordings**, tap **Video and sound** to play the imported walkthrough.

Each launch copies the original move-in into a fresh temporary folder and uploads one MP4 to a new move-out draft. The full clip lasts 159 seconds. The quick clip lasts 48 seconds. Press Ctrl+C to stop the servers. The run folder stays on disk.

## Use the same draft from an agent

Open the printed web URL on this host or read the printed `session.json` file. To start a separate replay on loopback only, run `./replay quick --local`.

Use `visitUrl` to read the checklist and `recordingUrl` to fetch the original MP4. The same file is available as `input.mp4` beside `session.json`. The upload leaves ratings blank. Callers can [append transcripts and suggested observations](backend/docs/INDEX.md#transcript-and-observations) with offsets in milliseconds. Reuse each entry's `clientId` on retries. Leave confirmation to the inspector.

## Try review with sample text

Start a disposable replay. In another terminal, set `session` to the printed path to `session.json`. These commands add fictional text to the draft. They do not analyze the video.

```sh
recording=$(jq -r .recordingUrl "$session")
curl -fsS -H 'Content-Type: application/json' -d '{"clientId":"sample-line","source":"sample","timeMs":2600,"content":"Check the door latch."}' "$recording/transcript"
curl -fsS -H 'Content-Type: application/json' -d '{"clientId":"sample-latch","source":"sample","timeMs":2600,"itemId":1,"content":"Inspect the latch."}' "$recording/observations"
```

Reopen **Unit 210** and choose **Review draft**. Select **Add as note** to save a manager note for **Door and lock**. You can edit or remove it like any other draft note. Select **Dismiss** to leave the suggestion out of the report. Neither choice changes a rating.

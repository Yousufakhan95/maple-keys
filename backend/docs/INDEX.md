# Inspection API and storage index

The [feature endpoint ledgers](../../docs/endpoint-ledger.md) map each screen action to its caller. See [Expo setup](../../frontend/README.md) for host, emulator, and USB device configuration.

| Business action | Method | Route | Affected files | Details |
| --- | --- | --- | --- | --- |
| Check storage | `GET` | `/api/status` | `DATA_DIR` only | [Storage status](#storage-status) |
| List properties and units | `GET` | `/api/properties` | `properties.json` | [Properties and units](#properties-and-units) |
| Read unit history | `GET` | `/api/properties/{property}/units/{unit}` | `properties.json`, `tenancy.json` per tenancy | [Properties and units](#properties-and-units) |
| Change occupancy | `PATCH` | `/api/properties/{property}/units/{unit}` | `properties.json` | [Properties and units](#properties-and-units) |
| Start or resume a visit | `PUT` | `/api/properties/{property}/units/{unit}/visits/{visit}` | `properties.json`, `tenancy.json`, `inspection.json` | [Start or resume a visit](#start-or-resume-a-visit) |
| Load a visit with evidence | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}` | Visit JSON, media directories, and media metadata sidecars | [Full inspection](#full-inspection) |
| Finalize a visit | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/final` | `properties.json`, `tenancy.json`, `inspection.json` | [Finalize a visit](#finalize-a-visit) |
| Discard a draft | `DELETE` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}` | `properties.json`, draft visit or new tenancy tree | [Discard a draft](#discard-a-draft) |
| Set or clear a rating | `PATCH` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/items/{item}` | `inspection.json` | [Item ratings](#item-ratings) |
| Add a note | `POST` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/notes` | `inspection.json`, `notes.json`, recording if linked | [Draft notes](#draft-notes) |
| Correct a note | `PATCH` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/notes/{note}` | `inspection.json`, `notes.json` | [Draft notes](#draft-notes) |
| Remove a note | `DELETE` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/notes/{note}` | `inspection.json`, `notes.json` | [Draft notes](#draft-notes) |
| Attach item photo | `POST` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/items/{item}/photos` | `inspection.json`, visit `photos/` and photo metadata sidecar | [Item photos](#item-photos) |
| List item photos | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/items/{item}/photos` | `inspection.json`, visit `photos/` and photo metadata sidecar | [Item photos](#item-photos) |
| Download item photo | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/items/{item}/photos/{photo}` | `inspection.json`, visit `photos/` | [Item photos](#item-photos) |
| Remove item photo | `DELETE` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/items/{item}/photos/{photo}` | `inspection.json`, visit `photos/` | [Item photos](#item-photos) |
| Attach turnover photo | `POST` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/photos` | `inspection.json`, turnover `photos/`, `properties.json` | [Turnover photos](#turnover-photos) |
| List turnover photos | `GET` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/photos` | `inspection.json`, turnover `photos/` | [Turnover photos](#turnover-photos) |
| Download turnover photo | `GET` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/photos/{photo}` | `inspection.json`, turnover `photos/` | [Turnover photos](#turnover-photos) |
| Remove turnover photo | `DELETE` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/photos/{photo}` | `inspection.json`, turnover `photos/`, `properties.json` | [Turnover photos](#turnover-photos) |
| Add a recording | `POST` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings` | `inspection.json`, `original.*`, recording metadata sidecar | [Recordings](#recordings) |
| Download a recording | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings/{recording}` | `inspection.json`, `original.*` | [Recordings](#recordings) |
| Remove a recording | `DELETE` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings/{recording}` | `inspection.json`, `notes.json`, recording directory | [Recordings](#recordings) |
| Append a transcript entry | `POST` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings/{recording}/transcript` | `inspection.json`, recording, `transcript.json` | [Transcript and observations](#transcript-and-observations) |
| Append a suggestion | `POST` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings/{recording}/observations` | `inspection.json`, recording, `observations.json` | [Transcript and observations](#transcript-and-observations) |
| Review a suggestion | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/recordings/{recording}/observations/{observation}/review` | `observations.json`, plus `notes.json` and item links on acceptance | [Review an observation](#review-an-observation) |
| Save comparison | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/comparison` | `closeout/comparison.json` | [Comparison](#comparison-and-proposed-labels) |
| Read comparison | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/comparison` | `closeout/comparison.json` | [Comparison](#comparison-and-proposed-labels) |
| Save manager decisions | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/review` | `closeout/review.json` | [Review](#manager-decisions) |
| Read manager decisions | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/review` | `closeout/review.json` | [Review](#manager-decisions) |
| Save final notes | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/notes` | `closeout/notes.json` | [Final notes](#final-notes) |
| Read final notes | `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/closeout/notes` | `closeout/notes.json` | [Final notes](#final-notes) |
| Save repair notes | `PUT` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/work-notes` | `turnovers/after-{tenancy}/work-notes.json` | [Repair notes](#repair-notes) |
| Read repair notes | `GET` | `/api/properties/{property}/units/{unit}/turnovers/after-{tenancy}/work-notes` | `turnovers/after-{tenancy}/work-notes.json` | [Repair notes](#repair-notes) |
| Save a report | `PUT` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/report.pdf` | `inspection.json`, `report.pdf` | [PDF reports](#pdf-reports) |
| Check or download a report | `HEAD`, `GET` | `/api/properties/{property}/units/{unit}/tenancies/{tenancy}/{visit}/report.pdf` | `inspection.json`, `report.pdf` | [PDF reports](#pdf-reports) |

## URLs and examples

From `backend/`, [start with a disposable copy](../README.md#local-files) of the fictional records in `sample/`.

The default base URL is `http://127.0.0.1:8080/api`. The examples use curl, jq, and these shell variables. [Unit 210 walkthrough](#unit-210-walkthrough) runs independently. Use a disposable copy of the data for sample writes. The commands in the reference are independent examples for the indicated state. Finalizing a visit locks evidence. Discarding a draft deletes its files.

```sh
api=http://127.0.0.1:8080/api
unit="$api/properties/maple-court/units/210"
tenancy="$unit/tenancies/T001"
visit="$tenancy/move-out"
closeout="$tenancy/closeout"
turnover="$unit/turnovers/after-T001"
json='Content-Type: application/json'
```

| Path parameter | Source |
| --- | --- |
| `{property}`, `{unit}` | Keys of `properties` and the selected property's `units`. Unit numbers are strings scoped to a property. |
| `{tenancy}` | `outgoingTenancyId`, `incomingTenancyId`, or `tenancies[].id` on the unit. Starting a visit returns `tenancyId`. The turnover segment includes the literal prefix `after-`. |
| `{visit}` | `move-in` or `move-out`. Report routes also accept `closeout`. |
| `{item}` | Positive integer `items[].id` in the inspection. |
| `{note}`, `{photo}`, `{recording}` | `id` from the create response or the inspection's `notes`, `photos`, or `recordings`. For turnover, use the turnover photo list. |

String IDs contain 1 to 100 ASCII letters, digits, underscores, or hyphens. Media `url` values begin with `/api/` and resolve against the server origin. Sample generated IDs stand in for the IDs returned by your server. Supply your own `door.jpg`, `repair.jpg`, `walk.mp4` or `walk.m4a`, and `report.pdf` files where used.

## Request and response conventions

The Expo web client sends an `Origin` header. The server accepts HTTP and HTTPS origins on `localhost`, `127.0.0.1`, and `[::1]` with any local port. A different origin returns `403` with `origin not allowed`. Native clients and curl can omit the header. Browser preflight uses `OPTIONS` on the requested path with no body and a local `Origin`. It returns `204` with that origin, allowed methods `GET, HEAD, POST, PUT, PATCH, DELETE`, and allowed headers `Content-Type, Range`. It reads and writes no inspection files.

```sh
curl -i -X OPTIONS -H 'Origin: http://localhost:8081' -H 'Access-Control-Request-Method: PATCH' -H 'Access-Control-Request-Headers: content-type' "$visit/items/1"
```

The API has no authentication or query parameters. GET and DELETE take no body and require no special headers. An `Accept` header is unnecessary.

- JSON writes require `Content-Type: application/json` and one object of at most 1 MiB. Unknown keys outside free-form documents and duplicate keys return `400`. Fields are required unless marked optional. Required fields cannot be cleared unless stated.
- Uploads require `multipart/form-data` with a boundary and exactly one nonempty part named `file` with a filename. Curl sets the boundary with `-F`. The limit covers the entire multipart body. The server checks the bytes. An optional part named `metadata` carries a JSON object of at most 1 MiB. Only inspection item photos and recordings accept metadata. Report and turnover photo uploads return `400` if they include it.
- Metadata requires `clientId` and an RFC 3339 `created` timestamp. IDs use the standard string ID format. Optional fields are `source`, `captured`, `sessionId`, `durationMs`, `audio`, `video`, and `bookmarks`. `captured` is an RFC 3339 timestamp or `null`. `durationMs` and bookmark `timeMs` values are nonnegative integers. Each bookmark has a positive `itemId` from the visit. Item photo `source`, when supplied, is `camera` or `library`.
- A metadata `clientId` makes an item photo or recording upload idempotent within that visit and resource. A retry with the same metadata and file bytes returns the existing media record. Reusing the ID with different metadata, bytes, or photo item returns `409`. Uploads without metadata keep their existing generated-ID behavior.
- The server checks WebM track types inside the segment. A video track selects `video/webm`, even if the file part claims audio. An audio-only WebM returns `audio/webm`. MP4 recordings are classified from their `moov` track handlers. They need a nonempty `mdat` box and a valid audio or video track. Video MP4 returns `video/mp4`. Audio-only MP4 returns `audio/mp4`. If supplied, `audio` and `video` flags must match the tracks.
- Successful JSON responses use `Content-Type: application/json`. DELETE returns `204` without a body. Downloads return the original bytes with the stored `Content-Type`, `Content-Disposition: inline`, and `X-Content-Type-Options: nosniff`. They support `Accept-Ranges: bytes`. An optional `Range: bytes=0-99` requests a `206` response with `Content-Range`.

| Upload | Accepted media types | Maximum body |
| --- | --- | --- |
| Photo | `image/jpeg`, `image/png`, `image/webp` | 12 MiB |
| Recording | `audio/wav`, `audio/webm`, `video/webm`, `audio/mpeg`, `audio/mp4`, `video/mp4` | 64 MiB |
| Report | `application/pdf` | 20 MiB |

The server allows two minutes for a transfer. It checks file signatures and rejects incomplete image headers and PDFs without a final `%%EOF` marker. It does not validate every frame or page. Check the selected file before uploading a report or a missing original photo. Both uploads are permanent.

### Errors

Each error below has `Content-Type: text/plain; charset=utf-8`. Its body is the exact text shown followed by one newline. These rules apply to every operation unless stated.

| Status | Body | When |
| --- | --- | --- |
| 400 | `invalid request` | Malformed identifier, request body, field, or multipart form. |
| 403 | `origin not allowed` | Browser origin outside the local allowlist. |
| 404 | `not found` | A required directory record, parent, linked item, or requested file is missing. Empty collections return `200` where specified. |
| 409 | `conflict` | A state rule in the operation blocks the request, or a tenancy record disagrees with its path. |
| 413 | `body too large` | A JSON or multipart body exceeds its limit. |
| 415 | `unsupported media type` | Wrong body type or unsupported upload format. |
| 416 | `invalid range` or `invalid range: failed to overlap` | Malformed download range or no requested bytes within the file. |
| 503 | `storage unavailable` | Missing configuration, inaccessible storage, or a failed file operation. The status probe handles unset configuration separately. |

### Files

Paths are relative to `DATA_DIR`. Removing `/api/` from a tenancy or turnover URL gives its directory. The unit record lives in `properties.json`. Each tenancy has `tenancy.json`. Visit files live inside `move-in/` or `move-out/`. Photo metadata lives at `photos/{photo}.metadata.json`. Recording metadata lives at `recordings/{recording}/metadata.json`. The sidecars store metadata and a file digest for retry reconciliation. Only occupancy and visit lifecycle changes update `properties.json`. The store stages writes under `.inspection-{id}/` and completes interrupted changes using `.inspection-pending/changes.json` before the next inspection operation.

Run one API process per directory. After a storage failure, fix the filesystem issue and reload the visit before retrying a POST. A pending write can complete on that read. Reuse the same `clientId` when you retry a note, inspection photo, recording, transcript entry or observation. Repeating a note or media upload without a `clientId` creates another record.

## Storage status

`GET /api/status` opens and closes `DATA_DIR` without reading records or checking write access. An unset directory returns `200` with `{"dataReady":false}`. An open or close failure returns `503`.

```sh
curl -i "$api/status"
```

A configured, accessible directory returns `200` with `{"dataReady":true}`.

## Properties and units

`GET /api/properties` reads `properties.json` for the property and unit pickers.

```sh
curl -i "$api/properties"
```

The preloaded directory returns `200`.

```json
{"properties":{"maple-court":{"id":"maple-court","name":"Maple Court","units":{"210":{"unitNumber":"210","occupancy":"vacant","inspectionStatus":"move_out_pending","outgoingTenancyId":"T001","incomingTenancyId":null}}}}}
```

`GET $unit` reads that unit and each `tenancies/{tenancy}/tenancy.json`. History is ordered by `moveInDate`, earliest first. An open tenancy can have `moveOutDate: null`.

```sh
curl -i "$unit"
```

The preloaded unit returns `200`.

```json
{"unitNumber":"210","occupancy":"vacant","inspectionStatus":"move_out_pending","outgoingTenancyId":"T001","incomingTenancyId":null,"tenancies":[{"id":"T001","propertyId":"maple-court","unitNumber":"210","moveInDate":"2024-09-01","moveOutDate":"2026-12-15"}]}
```

`PATCH $unit` reads and updates only `occupancy` in `properties.json`. Its string value must be `vacant` or `occupied`. Occupancy changes leave the inspection status and tenancy references intact.

```sh
curl -i -X PATCH -H "$json" -d '{"occupancy":"vacant"}' "$unit"
```

The updated unit returns `200`.

```json
{"unitNumber":"210","occupancy":"vacant","inspectionStatus":"move_out_pending","outgoingTenancyId":"T001","incomingTenancyId":null}
```

## Start or resume a visit

`PUT $unit/visits/{visit}` takes a JSON object. The optional `date` is a `YYYY-MM-DD` string. A new visit needs a date unless the outgoing tenancy already specifies its move-out date. A date before the preceding visit returns `400`. A conflicting date returns `409`.

```sh
curl -i -X PUT -H "$json" -d '{}' "$unit/visits/move-out"
```

The first call for T001 returns `200`. This excerpt includes the first item.

```json
{"id":"e68ec7d4805259cafc7376a1","tenancyId":"T001","type":"move-out","date":"2026-12-15","status":"draft","items":[{"id":1,"room":"Entrance","name":"Door and lock","rating":null,"noteIds":[],"photoIds":[]}]}
```

The API reads `properties.json` and the current `inspection.json`. Resuming the same visit with `{}` returns its saved checklist, even if final, without rewriting files. Use the full inspection request for linked evidence. An incompatible visit while a draft is open or a request for move-in while move-out is pending returns `409`.

Starting move-in after a final move-out requires `closeout/comparison.json`, `closeout/review.json`, and `closeout/notes.json`. A missing or [incomplete closeout](#closeout-records) returns `409` before the API creates the incoming tenancy. The closeout PDF is optional. `frontend/src/features/visit` calls this operation.

A new draft requires the previous final inspection. Each new draft receives an opaque inspection `id`. It stays the same on resume and finalization. Recreating a discarded draft gives it a new ID, even for the same tenancy. The app compares the saved ID to `GET $visit` before replaying edits, discarding, or confirming. The API reads `tenancy.json`, copies each item's ID, room, and name into a new `inspection.json`, and updates `properties.json`. It rejects a nonempty target directory with `409`.

- Move-out uses the outgoing tenancy and sets `inspectionStatus` to `move_out_draft`.
- Move-in after final move-out creates a new `tenancy.json` with `moveOutDate: null`, sets `incomingTenancyId`, and sets `move_in_draft`. The outgoing reference remains until finalization.

```sh
curl -i -X PUT -H "$json" -d '{"date":"2027-01-01"}' "$unit/visits/move-in"
```

Example `200` excerpt after turnover, with a generated tenancy ID.

```json
{"tenancyId":"fa81d8c86b112564ede57dec","type":"move-in","date":"2027-01-01","status":"draft"}
```

## Full inspection

`GET $visit` reads `inspection.json`, optional `notes.json`, the `photos/` and `recordings/` directories, and each recording's optional `transcript.json` and `observations.json`. It returns the checklist and linked evidence in one response. Group `items` by `room`. Match `noteIds` and `photoIds` against top-level records by `id`. Recordings include their own transcript and observation arrays. Uploaded item photos and recordings include a nested `metadata` object when the upload supplied one. Older records and uploads without metadata omit that object. The frontend visit, photos, and recording features read this response.

```sh
curl -i "$tenancy/move-in"
curl -i "$visit"
```

The first command returns `200`. This preloaded excerpt shows one of the 26 items across seven rooms. Missing ratings stay `null`. The imported inspection has no status field on disk and reads as `final`.

```json
{"id":"T001-move-in","tenancyId":"T001","type":"move-in","date":"2024-09-01","status":"final","items":[{"id":22,"room":"Bedroom","name":"Walls","ageAtMoveIn":"Painted before move-in","rating":null,"noteIds":["import-22"],"photoIds":[]}],"notes":[{"id":"import-22","itemId":22,"source":"imported_record","content":"Not checked, boxes in the way"}],"photos":[],"recordings":[]}
```

The second command returns `404` before the visit starts. A new draft returns `200` with the start response plus `"notes":[], "photos":[], "recordings":[]`.

## Finalize a visit

`PUT $visit/final` marks the active draft `final`. Every item must have a rating or an explicit `uncheckedReason`. An empty string counts as an explicit **Not checked** choice. A pending item or a different active draft returns `409` and leaves the draft editable. Each inspection GET returns an opaque `revision` for its saved findings, notes and photos. Send the revision you reviewed. For move-out, include the same tenancy's move-in revision as `baselineRevision`. Omit it for move-in. The server checks both inside the transaction that locks the draft. A missing required revision returns `400` for a JSON object. A mismatch returns `409`. Reload and review the changes before confirming again. Repeating the same successful request returns the final inspection unchanged.

```sh
revision=$(curl -fsS "$visit" | jq -r .revision)
baseline=$(curl -fsS "$tenancy/move-in" | jq -r .revision)
curl -i -X PUT -H "$json" -d "$(jq -n --arg revision "$revision" --arg baseline "$baseline" '{revision:$revision,baselineRevision:$baseline}')" "$visit/final"
```

Example `200` excerpt for T001.

```json
{"id":"e68ec7d4805259cafc7376a1","tenancyId":"T001","type":"move-out","date":"2026-12-15","status":"final"}
```

Move-out sets `move_out_final` in `properties.json` and fills a missing `moveOutDate` in `tenancy.json`. Move-in sets `move_in_final`, replaces `outgoingTenancyId` with `incomingTenancyId`, and clears `incomingTenancyId`. Occupancy stays unchanged.

## Discard a draft

`DELETE $visit` reads the inspection, unit, and tenancy. Only the active draft can be removed. A final or mismatched visit returns `409`.

```sh
curl -i -X DELETE "$visit"
```

Success returns `204` with no body. Discarding move-out removes its entire draft directory, including evidence. It restores `move_out_pending` in `properties.json` if a move-out date exists, otherwise `move_in_final`. Discarding move-in removes the new provisional tenancy directory, clears `incomingTenancyId`, and restores `move_out_final`. Earlier tenancies remain accessible.

## Item ratings

`PATCH $visit/items/{item}` reads and updates `inspection.json`. `frontend/src/features/rating` sends `rating` as an integer from 1 through 5, or `null` to clear it. `uncheckedReason` is optional. A supplied string, including `""`, marks the item explicitly unchecked. An absent or `null` reason leaves a cleared rating pending. A numeric rating with a nonnull reason returns `400`. Omission of `rating` returns `400`. A final inspection returns `409`.

```sh
curl -i -X PATCH -H "$json" -d '{"rating":4}' "$visit/items/1"
curl -i -X PATCH -H "$json" -d '{"rating":null,"uncheckedReason":"Boxes blocked the wall"}' "$visit/items/22"
curl -i -X PATCH -H "$json" -d '{"rating":null}' "$visit/items/22"
```

Example `200` before adding notes or photos.

```json
{"id":1,"room":"Entrance","name":"Door and lock","rating":4,"noteIds":[],"photoIds":[]}
```

The first unchecked request returns the item with `"rating":null` and `"uncheckedReason":"Boxes blocked the wall"`. The last request clears the reason, so the item is pending. An old item without `uncheckedReason` remains readable and does not receive a guessed rating.

## Draft notes

Each operation checks `inspection.json` and returns `409` for a final visit. A note is a confirmed record. The API stores unconfirmed suggestions [under a recording](#transcript-and-observations).

`POST $visit/notes` appends to `notes.json`, creating it on first use. `frontend/src/features/notes` sends a nonblank `content` string. Omit `id` because the server assigns it. All other fields are optional. Optional `clientId` is a stable client ID for retry reconciliation. Repeating the same request with the same `clientId` returns the existing note with `201`. Reusing the ID with different note content or links returns `409`.

| Field | Type | Meaning if supplied |
| --- | --- | --- |
| `itemId` | Integer | An existing item. The API adds the note ID to `inspection.json`. Omission or zero makes a visit-wide note. |
| `clientId` | String | A client-generated ID used to reconcile a retry within this visit. |
| `source` | String | Origin of the note. Defaults to `manager` when omitted or blank. |
| `recordingId` | String | ID of an existing recording in this visit. The API checks its directory. |
| `timeMs` | Integer | Nonnegative offset in milliseconds. Zero is a valid timestamp. |

```sh
note=$(curl -fsS -H "$json" -d '{"clientId":"note-local-01","itemId":1,"content":"Check latch","timeMs":0}' "$visit/notes" | jq -r .id)
curl -i -H "$json" -d '{"clientId":"note-local-01","itemId":1,"content":"Check latch","timeMs":0}' "$visit/notes"
```

Example `201`.

```json
{"id":"45c788d46736fbad51ca3751","clientId":"note-local-01","itemId":1,"source":"manager","content":"Check latch","timeMs":0}
```

The first create returns `201`. A retry with the same payload returns the same ID and does not add another note. A malformed ID or blank content returns `400`. A missing item or recording returns `404`. A final visit returns `409` unless the request matches an existing `clientId` and payload.

`PATCH $visit/notes/{note}` replaces only the nonblank `content` string in `notes.json`. It preserves the `clientId`, source, item, timestamp, and recording details. The notes feature uses this operation to correct a saved note.

```sh
curl -i -X PATCH -H "$json" -d '{"content":"Check lower latch"}' "$visit/notes/$note"
```

Example `200`.

```json
{"id":"45c788d46736fbad51ca3751","clientId":"note-local-01","itemId":1,"source":"manager","content":"Check lower latch","timeMs":0}
```

`DELETE $visit/notes/{note}` removes the note and any link in `inspection.json`. It deletes `notes.json` when the last note goes. Success returns `204` with no body.

```sh
curl -i -X DELETE "$visit/notes/$note"
```

## Item photos

Each operation reads `inspection.json` for the specified visit and item. Photos live in that visit's `photos/{photo}.jpg`, `.png`, or `.webp`. The [photo upload rules](#request-and-response-conventions) apply. `frontend/src/features/photos` calls the upload, list, download, and delete operations.

`POST $visit/items/{item}/photos` creates the image and appends its generated ID to the item's `photoIds` in `inspection.json`. An optional multipart `metadata` field stores `clientId`, `created`, `source`, and `captured`. `source` is `camera` or `library`. `captured` is an RFC 3339 timestamp or `null`. The server stores this object under `metadata` in the response and later photo reads. A retry with the same `clientId`, metadata, item, and file bytes returns the existing photo with `201`. A different payload with the same ID returns `409`.

A final visit returns `409` with one exception. A final move-in item with empty `photoIds` accepts a single missing original until the same tenancy's move-out is final. The upload preserves the rating and notes. The original cannot then be removed.

```sh
photo=$(curl -fsS -F 'file=@door.jpg;type=image/jpeg' -F 'metadata={"clientId":"photo-local-01","created":"2026-12-30T00:00:00Z","source":"camera","captured":null}' "$visit/items/1/photos" | jq -r .id)
```

Example `201`.

```json
{"id":"e7a20b482abe42079a396aa4","itemId":1,"url":"/api/properties/maple-court/units/210/tenancies/T001/move-out/items/1/photos/e7a20b482abe42079a396aa4","contentType":"image/jpeg","metadata":{"clientId":"photo-local-01","created":"2026-12-30T00:00:00Z","source":"camera","captured":null}}
```

The upload returns `201`. An invalid metadata object, source, or timestamp returns `400`. A missing item returns `404`. An unsupported image returns `415`. A body over 12 MiB returns `413`.

`GET $visit/items/{item}/photos` lists linked files present in the visit's `photos/` directory in item order. Each entry includes the saved `metadata` object when present. It never substitutes evidence from another visit. The preloaded move-in item returns `200` with `[]`.

```sh
curl -i "$tenancy/move-in/items/1/photos"
```

`GET $visit/items/{item}/photos/{photo}` checks the list and reads the matching file. The sample returns `200` with the JPEG bytes. An unrelated or absent ID returns `404`.

```sh
curl -fsS "$visit/items/1/photos/$photo" -o saved-door.jpg
```

`DELETE $visit/items/{item}/photos/{photo}` removes the file and its ID from `inspection.json`. A draft returns `204` with no body. A final visit returns `409`.

```sh
curl -i -X DELETE "$visit/items/1/photos/$photo"
```

## Recordings

Each operation checks `inspection.json`. A recording lives in `recordings/{recording}/` within the visit. The [recording upload rules](#request-and-response-conventions) apply. `frontend/src/features/recording` uploads clips, reads metadata from the full inspection, downloads originals, and removes permitted drafts.

`POST $visit/recordings` creates `recordings/{recording}/original.{wav,weba,webm,mp3,m4a,mp4}`. An optional multipart `metadata` field stores `clientId`, `created`, `sessionId`, `durationMs`, `audio`, `video`, and `bookmarks`. Each bookmark names an existing item and an offset in milliseconds. The full inspection returns the saved metadata under each recording's `metadata` key.

MP4 classification comes from the actual `moov` track handlers. A video track returns `video/mp4`. An audio-only track returns `audio/mp4`. The server rejects an MP4 without a valid audio or video track and a nonempty `mdat` box. If MP4 metadata supplies `audio` or `video`, the values must match the tracks. The API stores video as `.mp4`, and downloads use `video/mp4` for playback and seeking.

A final visit returns `409`. A retry with the same metadata `clientId` and file bytes returns the existing recording with `201`. Reusing the ID with different metadata or bytes returns `409`.

```sh
recording=$(curl -fsS -F 'file=@walk.mp4;type=video/mp4' -F 'metadata={"clientId":"clip-local-01","created":"2026-12-30T00:00:00Z","sessionId":"session-01","durationMs":0,"audio":true,"video":true,"bookmarks":[{"itemId":1,"timeMs":0}]}' "$visit/recordings" | jq -r .id)
```

Example `201`.

```json
{"id":"a1f388577c111bc883c546dc","url":"/api/properties/maple-court/units/210/tenancies/T001/move-out/recordings/a1f388577c111bc883c546dc","contentType":"video/mp4","metadata":{"clientId":"clip-local-01","created":"2026-12-30T00:00:00Z","sessionId":"session-01","durationMs":0,"audio":true,"video":true,"bookmarks":[{"itemId":1,"timeMs":0}]}}
```

The upload returns `201`. An invalid metadata object, item bookmark, track flag, or media header returns `400`. A final visit returns `409`. A reused client ID with a different payload also returns `409`. An unsupported or malformed recording returns `415`. A body over 64 MiB returns `413`.

`GET $visit/recordings/{recording}` reads the original. The example returns `200` with the MP4 bytes and `Content-Type: video/mp4`.

```sh
curl -fsS "$visit/recordings/$recording" -o saved-walk.mp4
```

`DELETE $visit/recordings/{recording}` reads `notes.json` and checks the directory before removing it. A final visit or a linked note returns `409`. Any file besides the original and optional metadata sidecar also returns `409`, including transcript or observation entries. Success returns `204` with no body. Skip this deletion to append entries below.

```sh
curl -i -X DELETE "$visit/recordings/$recording"
```

## Transcript and observations

Both POSTs check the draft and the original recording. A final visit returns `409`. Read both arrays through [the full inspection](#full-inspection). Adding an entry leaves ratings and confirmed notes unchanged.

Use a distinct `clientId` per entry within each recording and entry type. Retry with the same ID and payload to receive the stored entry. Reusing the ID for different input returns `409`. Without an ID, an exact repeat of an anonymous entry returns the original. Use distinct IDs for two intentional entries with identical content and timing.

An item observation can include `"suggestion":{"rating":2,"label":"Damage","reason":"The door has a new split."}`. Use a rating of 1 through 5 and a label of `Normal wear`, `Damage` or `Maintenance`. Link it to an item and supply a nonblank reason of up to 400 characters. The manager decides the classification separately.

Each entry needs a nonblank `content` string. Optional `itemId` is an existing positive integer item ID. Zero or omission leaves the entry unlinked. Optional `source` is a string. `timeMs` is a nonnegative integer offset in milliseconds.

`POST $visit/recordings/{recording}/transcript` requires `timeMs` and appends to `transcript.json`. An omitted source stays absent.

```sh
curl -i -H "$json" -d '{"timeMs":2600,"content":"Check the latch"}' "$visit/recordings/$recording/transcript"
```

The example returns `201` with a server ID, `timeMs` of 2600 and the text `Check the latch`.

`POST $visit/recordings/{recording}/observations` appends a suggestion to `observations.json`. Here `timeMs` is optional. Missing or blank `source` defaults to `agent`.

```sh
observation=$(curl -fsS -H "$json" -d '{"clientId":"latch-01","timeMs":2600,"itemId":1,"content":"Inspect latch"}' "$visit/recordings/$recording/observations" | jq -r .id)
```

The server returns `201` with the observation and its `id`. The command stores that ID in `observation`.

### Review an observation

On a draft, send `accepted` to create a manager note or `dismissed` to keep the suggestion out of the report. Only the inspector chooses the decision. The note retains the recording, item and timestamp when present. An observation without an item becomes a report note.

```sh
curl -i -X PUT -H "$json" -d '{"decision":"accepted"}' "$visit/recordings/$recording/observations/$observation/review"
```

The server returns the observation with its `decision` and, on acceptance, the new `noteId`. Repeating the decision returns the same result. Changing it or reviewing a final visit returns `409`. Use [draft notes](#draft-notes) to correct or remove an accepted note. A retry never recreates a deleted note.

## Closeout records

Closeout and turnover operations check the referenced `move-out/inspection.json`. A missing inspection gives `404` and a draft gives `409`. Reads remain available by tenancy ID after a new move-in. `frontend/src/features/comparison` calls the comparison and review document routes. `frontend/src/features/report` calls the closing-notes and report routes.

Writes also read `properties.json`. They require `move_out_final` and the matching `outgoingTenancyId`. Starting move-in closes this period. Closeout JSON writes additionally check that `closeout/report.pdf` is absent. A failed state check returns `409`. These writes leave `properties.json` unchanged.

Each document PUT creates or replaces one complete, nonempty JSON object. The caller chooses the keys and JSON value types. Omitting a key on replacement removes it. A `null` value preserves the key. An empty object gives `400`. Each PUT returns the stored object. A GET reads the named file and returns `404` until saved. The next move-in and the permanent closeout PDF require all three documents. Both operations return `409` for missing or incomplete documents. The server checks the following fields before proceeding.

| Document | Required contents |
| --- | --- |
| `comparison.json` | An `items` array covering every move-out item. IDs must be positive and unique. |
| `review.json` | A `decisions` array with positive, unique item IDs. Each entry holds a nonempty saved `decision` string or a confirmed label for a lower rating. The allowed labels are `Normal wear`, `Damage`, and `Maintenance`. |
| `notes.json` | A `notes` array of strings. |

The decisions and notes arrays may be empty. The app reads each existing document first. It completes compatible partial records by item ID and preserves unrelated fields. Conflicting or extra entries stop confirmation before archival. The client reads each written document back to verify it. Incomplete reports show a warning. The server allows a new tenancy without a PDF once these documents are complete. A historical PDF remains uploadable on its own tenancy.

### Comparison and proposed labels

`PUT $closeout/comparison` stores a supplied comparison in `closeout/comparison.json`. `GET $closeout/comparison` reads it. The comparison feature sends and reads this full document. The PUT and GET return `200` with the entire object. A one-item example is `{"items":[{"itemId":1,"previous":5,"current":null,"change":"Cannot compare"}]}`. This example command includes every item from the two inspections. A draft move-out or a move-in already started returns `409` for PUT. A missing file returns `404` for GET.

```sh
comparison=$(curl -fsS "$tenancy/move-in" "$visit" | jq -s '
  (.[0].items | INDEX(.id)) as $original |
  {items: [.[1].items[] | .rating as $current | $original[.id|tostring].rating as $previous |
    {itemId:.id, previous:$previous, current:$current, change:(
      if $current == null or $previous == null then "Cannot compare"
      elif $current < $previous then "Worse"
      elif $current > $previous then "Improved"
      else "Unchanged" end)}]}')
curl -i -X PUT -H "$json" -d "$comparison" "$closeout/comparison"
curl -i "$closeout/comparison"
```

### Manager decisions

`PUT $closeout/review` saves the manager's decisions in `closeout/review.json`. `GET $closeout/review` reads them. The app writes approved decisions such as `{"decisions":[{"itemId":2,"label":"Damage","rating":2,"original":5,"confirmed":true}]}`. It also reads saved free-text decisions like the example below. Both examples return `200` with `{"decisions":[{"itemId":1,"decision":"review"}]}`. A draft move-out or a move-in already started returns `409` for PUT. A missing file returns `404` for GET.

```sh
curl -i -X PUT -H "$json" -d '{"decisions":[{"itemId":1,"decision":"review"}]}' "$closeout/review"
curl -i "$closeout/review"
```

### Final notes

`PUT $closeout/notes` saves final notes in `closeout/notes.json`. `GET $closeout/notes` reads them. The report feature sends and reads this full document. The original inspection notes remain intact. Both examples return `200` with `{"notes":["Check the latch before turnover"]}`. A draft move-out or a move-in already started returns `409` for PUT. A missing file returns `404` for GET.

```sh
curl -i -X PUT -H "$json" -d '{"notes":["Check the latch before turnover"]}' "$closeout/notes"
curl -i "$closeout/notes"
```

## Repair notes

The [document and turnover rules](#closeout-records) apply. A closeout report leaves repair records editable until the next move-in starts. `PUT $turnover/work-notes` creates or replaces `turnovers/after-{tenancy}/work-notes.json`. `GET $turnover/work-notes` reads it. Both examples return `200` with `{"work":["Adjust latch"]}`.

```sh
curl -i -X PUT -H "$json" -d '{"work":["Adjust latch"]}' "$turnover/work-notes"
curl -i "$turnover/work-notes"
```

## Turnover photos

The [turnover timing rules](#closeout-records) and [photo upload rules](#request-and-response-conventions) apply. Each file belongs to `turnovers/after-{tenancy}/photos/`. These photos have no item link. No request here changes an inspection.

`POST $turnover/photos` creates an image with a generated filename.

```sh
repair=$(curl -fsS -F 'file=@repair.jpg;type=image/jpeg' "$turnover/photos" | jq -r .id)
```

Example `201`.

```json
{"id":"618b615b3cd173b220b91255","url":"/api/properties/maple-court/units/210/turnovers/after-T001/photos/618b615b3cd173b220b91255","contentType":"image/jpeg"}
```

`GET $turnover/photos` lists the image files by ID. An empty directory returns `200` with `[]`. After the example upload, the array contains the object above.

```sh
curl -i "$turnover/photos"
```

`GET $turnover/photos/{photo}` reads one file. The example returns `200` with the JPEG bytes.

```sh
curl -fsS "$turnover/photos/$repair" -o saved-repair.jpg
```

`DELETE $turnover/photos/{photo}` removes one file during turnover. Success returns `204` with no body.

```sh
curl -i -X DELETE "$turnover/photos/$repair"
```

## PDF reports

The report directory can be `move-in`, `move-out`, or `closeout`. Both operations check the corresponding `inspection.json`. Closeout uses the move-out inspection. A draft gives `409`.

`PUT $tenancy/{visit}/report.pdf` saves a supplied PDF once under the selected directory. After confirmation the report feature archives the standalone move-in under `move-in` or the combined comparison under `closeout`. The [report upload rules](#request-and-response-conventions) apply. A second upload returns `409`. A closeout PDF also returns `409` until the [closeout documents are complete](#closeout-records). A closeout PDF then locks those documents. Report uploads reject the optional metadata field with `400`.

```sh
curl -i -X PUT -F 'file=@report.pdf;type=application/pdf' "$closeout/report.pdf"
```

Example `201`.

```json
{"id":"report","url":"/api/properties/maple-court/units/210/tenancies/T001/closeout/report.pdf","contentType":"application/pdf"}
```

`HEAD $tenancy/{visit}/report.pdf` checks the same file without returning the body. The report feature uses `200` to offer the stored file and treats only `404` as missing. `GET $tenancy/{visit}/report.pdf` reads the saved file even after another tenancy starts. Success returns `200` with PDF bytes. An absent report returns `404`.

```sh
curl -I "$closeout/report.pdf"
curl -fsS "$closeout/report.pdf" -o saved-report.pdf
```

## Unit 210 walkthrough

Maple Court starts with a vacant unit, a pending move-out for T001 on 2026-12-15, and the original move-in dated 2024-09-01. The note and photograph below are sample inputs. The supplied records contain no move-out evidence. Use a disposable copy and a local `door.jpg`. Repeating the start request resumes the draft. Repeating the POSTs adds more evidence.

```sh
api=http://127.0.0.1:8080/api
json='Content-Type: application/json'
curl -fsS "$api/properties" | jq '.properties["maple-court"].units["210"]'
unit="$api/properties/maple-court/units/210"
outgoing=$(curl -fsS "$unit" | jq -r .outgoingTenancyId)
tenancy="$unit/tenancies/$outgoing"
curl -fsS "$tenancy/move-in" | jq .
curl -fsS -X PUT -H "$json" -d '{}' "$unit/visits/move-out" | jq '{tenancyId,date,status}'
visit="$tenancy/move-out"
curl -fsS -H "$json" -d '{"itemId":1,"content":"Check latch"}' "$visit/notes"
curl -fsS -F 'file=@door.jpg;type=image/jpeg' "$visit/items/1/photos"
curl -fsS "$visit" | jq '{item:(.items[] | select(.id==1)),notes,photos}'
```

The last GET returns `200`. Item 1 has the new note and photo IDs. The matching `notes` and `photos` entries contain the text and the download URL. The rating remains `null` until someone records a value.

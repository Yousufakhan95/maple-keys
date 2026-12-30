# Inspection endpoint ledgers

Use the [API index](../backend/docs/INDEX.md) for request and response examples, limits, errors, and file effects. Each table maps a manager action to the feature that sends the request. The Go [inspection routes](../backend/internal/features/inspection/inspection.go) bind handlers to filesystem operations. The [status feature](../backend/internal/features/status/) owns readiness.

| Symbol | Path |
| --- | --- |
| `U` | `/api/properties/{property}/units/{unit}` |
| `T` | `U/tenancies/{tenancy}` |
| `V` | `T/{visit}`, where the visit is `move-in` or `move-out` |
| `C` | `T/closeout` |

## VS-01. Directory and visits

| Action | Method and path | Caller | Result |
| --- | --- | --- | --- |
| Open Properties | `GET /api/status`, `GET /api/properties` | [listProperties](../frontend/src/features/visit/api.ts) | A storage error offers Retry. An empty directory shows no properties. |
| Select a unit | `GET U` | [loadUnit](../frontend/src/features/visit/api.ts) | Occupancy, inspection status, and tenancy references determine what the unit page shows. |
| Prepare or reopen history | `GET T/move-in`, `GET T/move-out` | [openUnit](../frontend/src/features/visit/history.ts) | The original and outgoing records share a tenancy ID. A visit can be absent before it starts. |
| Start or resume | `PUT U/visits/{visit}`, `GET V` | [startVisit and loadVisit](../frontend/src/features/visit/api.ts) | The client checks the returned tenancy against the active draft. Each draft has its own inspection ID, including a replacement on the same tenancy. |

Occupancy is read-only in the app. Starting a visit never sends `PATCH U`.

## VS-02. Checklist and evidence

| Action | Method and path | Caller | Result |
| --- | --- | --- | --- |
| Rate, clear, or mark unchecked | `PATCH V/items/{item}` | [saveRating](../frontend/src/features/rating/api.ts) | A null rating is pending unless the item has an unchecked reason. An empty reason is valid. |
| Save a note | `POST V/notes` | [addNote](../frontend/src/features/notes/api.ts) | The server assigns a note ID. A timestamped note waits for its recording ID. |
| Edit or remove a note | `PATCH V/notes/{note}`, `DELETE V/notes/{note}` | [editNote and deleteNote](../frontend/src/features/notes/api.ts) | Editing changes only the content. |
| Attach or reconcile photos | `GET V/items/{item}/photos`, `POST V/items/{item}/photos` | [listPhotos and addPhoto](../frontend/src/features/photos/api.ts) | An original on a final move-in requires separate confirmation. |
| View or remove a photo | `GET V/items/{item}/photos/{photo}`, `DELETE V/items/{item}/photos/{photo}` | [Picture](../frontend/src/features/photos/photos.tsx), [deletePhoto](../frontend/src/features/photos/api.ts) | The image uses the returned URL. Only draft photos can be removed. |
| Upload or remove a clip | `POST V/recordings`, `DELETE V/recordings/{recording}` | [addClip and deleteClip](../frontend/src/features/recording/api.ts) | Session metadata and bookmarks travel with the file. Linked recordings remain protected. |
| Reopen evidence | `GET V`, `GET V/recordings/{recording}` | [loadVisit](../frontend/src/features/visit/api.ts), [Playback](../frontend/src/features/recording/playback.tsx) | The player requests the original bytes and can seek by range. |
| Review a recording observation | `PUT V/recordings/{recording}/observations/{observation}/review` | [Device journal](../frontend/src/features/visit/storage.ts) | A suggestion carries the proposed rating, label and reason. Acceptance creates one editable manager note and leaves the classification for the manager. Dismissal leaves the report unchanged. The server stores the decision on the observation. |
| Discard after confirmation | `GET V`, `DELETE V` | [checkVisit and discardVisit](../frontend/src/features/visit/api.ts) | A successful deletion returns 204. The unit reloads. |

The [device journal](../frontend/src/features/visit/storage.ts) saves pending work under the API origin, property, and unit. Each [pending entry](../frontend/src/features/visit/sync.ts) identifies a feature and record. Repeated edits to that record replace the pending value. The writer checks the current inspection ID with `GET V` and reconciles stable client IDs before another POST. Unsent composer text stays local. On reload the journal preserves a superseded draft separately and opens the current server record. Cancelling a failed original upload checks the server photo list first and retains any permanent original.

## VS-03. Comparison and review

| Action | Method and path | Caller | Result |
| --- | --- | --- | --- |
| Compare | `GET T/move-in`, `GET T/move-out` | [openUnit](../frontend/src/features/visit/history.ts) | Items match by ID. A missing rating stays unknown. |
| Save and reopen findings | `PUT C/comparison`, `GET C/comparison` | [comparisonDocuments](../frontend/src/features/comparison/api.ts), [saveCloseout and readCloseout](../frontend/src/features/report/api.ts) | Each item has previous and current ratings and a change label. |
| Save and reopen decisions | `PUT C/review`, `GET C/review` | [applyReview](../frontend/src/features/comparison/api.ts), [saveCloseout](../frontend/src/features/report/api.ts) | A decision records the item ID, both ratings, label, and confirmation. |

## VS-04. Confirmation and reports

| Action | Method and path | Caller | Result |
| --- | --- | --- | --- |
| Preview a PDF | Local only | [generatePdf](../frontend/src/features/report/generate.ts) | Preview leaves the draft editable. |
| Confirm the visit | `GET V`, `PUT V/final` | [confirm](../frontend/src/features/visit/storage.ts), [finalizeVisit](../frontend/src/features/visit/api.ts) | Send the reviewed GET `revision` and, for move-out, the move-in `baselineRevision`. Go rejects pending items or stale revisions before it locks the evidence. Move-in skips the three closeout documents. |
| Save or read closing notes | `PUT C/notes`, `GET C/notes` | [saveCloseout and readCloseout](../frontend/src/features/report/api.ts) | The document holds the move-out closing notes. |
| Archive the confirmed PDF | `PUT T/move-in/report.pdf` or `PUT C/report.pdf` | [archiveReport](../frontend/src/features/report/archive.ts) | Upload the reviewed file once. Go returns 201 and rejects replacement with 409. A combined report belongs only to closeout. |
| Open, save or share a PDF | `HEAD`, then `GET V/report.pdf` or `GET C/report.pdf` | [reportFiles](../frontend/src/features/report/api.ts), [ReportFiles](../frontend/src/features/report/files.tsx) | Only a final inspection can check for a PDF. A 404 means absent. History also checks for previously saved visit-level move-out reports. |

The journal saves the confirmation snapshot before requesting the lock. Move-out then saves comparison, review, and notes in order. Each new document contains the whole collection. Retry reads each document, fills missing entries, and verifies each write. A conflicting or duplicate decision stops the archive and leaves the server record intact. The next move-in requires a comparison covering every item and both review and notes arrays. Keep the confirming device available until the PDF is archived. The server accepts a historical PDF on its original tenancy even after a later move-in.

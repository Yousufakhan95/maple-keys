# Maple Keys frontend

## Run the app with the inspection API

Use Node.js 24 LTS and Bun 1.5.0. Start one Go process per data directory. To try the complete workflow on a disposable copy, run these commands from the repository root.

```sh
cd backend
demo=$(mktemp -d)
cp -R ../sample "$demo/data"
DATA_DIR="$demo/data" go run ./cmd/api
```

In a second terminal, start Expo from the repository root.

```sh
cd frontend
bun install --frozen-lockfile
EXPO_PUBLIC_API_ORIGIN=http://127.0.0.1:8080 bun start --localhost
```

Press `w` for web. The origin defaults to `http://127.0.0.1:8080`. Set it without an `/api` suffix. Restart Expo and reload the app after changing it. The API allows browser requests from loopback origins.

A phone's loopback address points to the phone. For an Android emulator on the development host, use `http://10.0.2.2:8080`. For an Android phone connected by USB, run `adb reverse tcp:8080 tcp:8080` and `adb reverse tcp:8081 tcp:8081` on the development host. Use the default origin and open `exp://127.0.0.1:8081` in a compatible Expo Go client. Keep the unauthenticated Go server on loopback.

Open **Maple Court**, then **Unit 210**. Review the original inspection before you start a move-out. Ending a walkthrough opens review. Confirmation locks the evidence. If closeout fails, retry on the same device before you start the next tenancy.

Go stores committed inspections. The device keeps captured files and a recovery journal for unsent edits. Each API origin has its own journal. Earlier local-only records stay under their original storage key and are never uploaded automatically. Keep local storage intact until edits sync. See the [feature endpoint ledgers](../docs/endpoint-ledger.md) and the [API reference](../backend/docs/INDEX.md).

## Generate and reopen an inspection PDF

1. On **Review**, select **Show outstanding items**. Open an item to rate it or mark it **Not checked**. Confirm a classification for every lower rating. Choose **Preview report**.
2. Save or cancel draft notes. Wait for **Synced**. If a photo fails to load, check the named item and retry.
3. Choose **Preview PDF**. Check the actual pages in the file viewer. On Android without a PDF viewer, use the system print preview. Close the preview to return to the app.
4. To correct a finding, choose **Return to review**. Preview the revised PDF again.
5. **Confirm and save PDF** locks the inspection. You cannot replace the archived file. If the upload stops, reopen the same unit on the same device and retry. Keep the device's app data until the upload succeeds.
6. In the unit's **Reports** list, select the inspection by type, tenancy and date. Choose **Open PDF** or **Save or share PDF**. The web app downloads a file. On a phone, choose a destination in the share sheet.

If another inspector clears a rating during confirmation, choose **Return to review**. The app checks that the same draft is still open before it discards the old preview. Resolve the outstanding items and preview the updated report. After the server locks the visit, use **Retry PDF upload** to finish saving the reviewed file.

A move-out uses the original move-in from the same tenancy. A standalone move-in has one set of findings. Earlier inspections without an archived PDF remain available as inspection records.

## Development

Run `bun check` for formatting, linting, type checking and store tests. Use `bun run lint:fix` and `bun run format` for automatic fixes. Husky checks staged frontend files before commit.

Expo Router routes in `src/app` export screens from `src/pages`. Each page composes features through their public exports. For example, `src/pages/home/home-page.tsx` uses `DarkModeToggleButton` and `useIsDarkModeEnabled` from `src/features/theme`.

Each feature owns its Zustand slice. Feature hooks default to a shared client store and accept a substitute per call. Actions declare their dependencies as typed parameters. For example, `toggleDarkMode(themeUpdate_fromInjection_store)` only needs an updater. Tests can pass an in-memory function or use `createAppStore()` for isolation. After a reload, the app reads the device journal and fetches saved visits from Go.

Application variables follow `businessLogic_developmentTrace_hierarchy`. For example, `darkMode_fromStore_page` is the page's copy of the dark mode setting read from the store. Each name identifies the subject, the data flow or calculation, and the owning layer.

Run `bun run ci` for local CI. It installs dependencies from the frozen lockfile, runs `bun check` and exports Android, iOS and web bundles to `.expo/ci/`. It stops on the first failed step.

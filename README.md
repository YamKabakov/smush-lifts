# Smush Lifts

A gym log for one person, Smush, on her iPhone. It's a web app she installs
from a link (Safari → Share → Add to Home Screen). After that it opens
full-screen from its own icon and works offline. Everything she logs stays
on her phone: there's no account, no server and no sync.

Live at **https://yamkabakov.github.io/smush-lifts/**

The full scope and build phases are in the "Smush Lifts — App Scope" doc.

## Working on it

```bash
npm install          # and build the exercise library once (see below)
npm run dev          # http://localhost:3000, no service worker, no base path
```

To try the real thing (production build, offline mode, updates), serve it the
way GitHub Pages does:

```bash
BASE_PATH=/smush-lifts npm run build
npm run serve        # http://localhost:4000/smush-lifts/
```

## Notes from Yam

The finish screen shows a note from you. They're all in `lib/notes.ts`,
grouped by occasion (first workout, streak milestone, weekly goal, personal
record, any workout). Edit the words freely. Give each new note a new `id`,
and never reuse an old id for different words.

## Importing from Hevy

Settings → Import from Hevy reads Hevy's workout CSV export
(`lib/hevy.ts`). It handles lbs or kg, warm-up/drop/failure sets, supersets
and notes. Each Hevy exercise is matched to the library: known names
exactly, anything else as a best guess she confirms. Unmatched exercises
become her own. Importing the same file again skips workouts already there.

## Changing the database

Tables live in `db/schema/`, one file each. After changing one:

```bash
npm run db:generate  # writes drizzle/NNNN_*.sql and bundles db/migrations.json
```

Commit both. Her phone runs the new migration the next time the app opens
after the deploy.

## Deploying

Push to `main`. `.github/workflows/deploy.yml` lints, builds with
`BASE_PATH=/smush-lifts` and publishes `out/` to Pages. That takes about a
minute.

Her phone checks for a new version whenever the app comes to the front. It
downloads it in the background and reloads once. Her data is in IndexedDB,
which updates never touch.

## How it fits together

- **Pages**: `app/`, static export (`output: "export"`). Everything is
  rendered in the browser, since there is no server.
- **Database**: SQLite compiled to WebAssembly (`sql.js`) with Drizzle. It
  runs in memory, and the whole file goes to IndexedDB after every write
  (`lib/store.ts`). Screens read through `useQuery`, which re-runs after
  every `saved()`.
- **Offline**: `scripts/build-sw.mjs` writes `out/sw.js` after each build.
  It caches every file at install, and the hash of their contents is its
  version.
- **Exercise library**: 708 exercises from RepDB's free tier
  ([repdb.co](https://repdb.co), "Exercise data by RepDB"), drawn in one flat
  style and recolored to the app's pinks. Its license allows use inside the
  app (with the credit, shown in Settings → About) but not republishing the
  data, so it is **not in this repo**. `scripts/prepare_library.py` builds
  `lib/library/exercises.json`, `public/exercises/details.json`, a thumbnail
  per exercise and the start/end drawings. The deploy workflow does this from
  a pinned RepDB commit. To build locally:

  ```bash
  git clone https://github.com/sergei-argutin/exercise-dataset .repdb
  git -C .repdb checkout <REPDB_COMMIT from .github/workflows/deploy.yml>
  pip3 install pillow numpy && python3 scripts/prepare_library.py .repdb
  ```

  Her own exercises live in the `custom_exercises` table. Workouts refer to
  either kind by a text `exercise_id`.
- **Offline drawings**: thumbnails (~1 MB) are saved at install. The full
  drawings (~11 MB) are each saved the first time they're shown, and
  Settings → "Download all drawings" gets the rest.
- **Base path**: Pages serves the repo under `/smush-lifts/`. Hand-built URLs
  go through `withBase()` in `lib/base-path.ts`.

## Her data

It exists only on her phone, so **deleting the app from her home screen
deletes her history**. Settings → "Back up now" zips the database and opens
the share sheet, so she can save it to iCloud Drive or Files. "Restore from a
backup…" reads the file back in. Home shows a reminder when it has been more
than 14 days since the last backup.

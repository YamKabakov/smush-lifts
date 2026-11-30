# Smush Lifts

A gym log for one person, Smush, on her iPhone. It's a web app she installs
from a link (Safari → Share → Add to Home Screen). After that it opens
full-screen from its own icon and works offline. Everything she logs stays
on her phone: there's no account, no server and no sync.

Live at **https://yamkabakov.github.io/smush-lifts/**

The full scope and build phases are in the "Smush Lifts — App Scope" doc.

## Working on it

```bash
npm install
npm run dev          # http://localhost:3000, no service worker, no base path
```

To try the real thing (production build, offline mode, updates), serve it the
way GitHub Pages does:

```bash
BASE_PATH=/smush-lifts npm run build
npm run serve        # http://localhost:4000/smush-lifts/
```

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
- **Exercise library**: about 870 exercises from
  [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is
  public domain. `scripts/prepare_library.py` builds three things from it:
  `lib/library/exercises.json` (bundled with the app),
  `public/exercises/details.json` (instructions, fetched when needed) and
  480 px start/end photos in `public/exercises/<id>/`. Her own exercises live
  in the `custom_exercises` table. Workouts refer to either kind by a text
  `exercise_id`.
- **Photos offline**: the photos (~17 MB) aren't downloaded at install. Each
  one is saved the first time it's shown, and Settings → "Download all
  photos" gets the rest.
- **Base path**: Pages serves the repo under `/smush-lifts/`. Hand-built URLs
  go through `withBase()` in `lib/base-path.ts`.

## Her data

It exists only on her phone, so **deleting the app from her home screen
deletes her history**. Settings → "Back up now" zips the database and opens
the share sheet, so she can save it to iCloud Drive or Files. "Restore from a
backup…" reads the file back in. Home shows a reminder when it has been more
than 14 days since the last backup.

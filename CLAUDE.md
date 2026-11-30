# Smush Lifts — conventions

One user (Smush), one iPhone, installed as a home-screen web app from GitHub
Pages. Read README.md for how the pieces fit together.

## Hard constraints

- **No server, ever.** The app is a static export. Every read and write
  happens in the page against `db` (sql.js + Drizzle). Don't add API routes,
  server actions, middleware or anything that needs a Node runtime.
- **Offline first.** Nothing may need the network after install. No CDN
  fonts, no remote images, no runtime fetches to third parties. Ship assets
  in the repo so `scripts/build-sw.mjs` precaches them.
- **Base path.** Production lives under `/smush-lifts/`. `next/link` handles
  it. Any URL you build by hand (fetch, `<img src>` outside next/image, the
  wasm) goes through `withBase()`.
- **Her data is precious.** Schema changes go through `npm run db:generate`
  as additive migrations. Never edit an existing migration, and never drop a
  column holding her data without a migration that carries it over.
- **iOS Safari is the target.** No Vibration API, no background timers, no
  push. Test at 393×852 (iPhone 16/17).

## Data

- Write, then `await saved()`. That persists the file and refreshes every
  screen. Reads go through `useQuery(() => …, deps)`.
- Derived numbers (PRs, estimated 1RM, volume, streaks) are computed when
  read and never stored, so editing an old set can't leave a stale record.
- Weights are stored in lbs, distances in miles, times in seconds.
- `exercise_id` is a library id (RepDB's own, e.g. `hip-thrust`) or
  `custom-…`. Library ids are stored in her workouts:
  never rename or drop one. `getExercise()` always returns something, even
  for an unknown id.
- What a set records depends on the exercise's `kind` (lib/exercises.ts).
  Columns per kind are defined in `components/workout-editor.tsx`.
- A workout with `ended_at` null is the one in progress. There is at most
  one, and `startWorkout()` resumes it.
- App settings go through `lib/settings.ts` (typed, with defaults), not new
  tables.
- Progress photos are files in IndexedDB (`photos/<uuid>.jpg`, via
  lib/files.ts) referenced from `progress_photos`. Backups (lib/backup.ts)
  must carry every file under `photos/` along with the database.
- Personal records, streaks and chart series live in `lib/progress.ts`. A
  record only counts once she has done the exercise before, and warm-ups never
  count.
- "Previous" pairs warm-ups with warm-ups and working sets with working sets
  (`previousFor`).

## RepDB license (exercise library)

In-app use only, with the visible credit "Exercise data by RepDB (repdb.co)"
(Settings → About, README). Never commit the RepDB data or anything built
from it (it is .gitignored), never publish it as a dataset or API, and never
use the drawings as input to an AI image generator. Recoloring and resizing
are allowed.

## Look and feel

- Colours come from the `@theme` tokens in `app/globals.css`. Text uses `ink`,
  `muted`, `pink` or `red`, which all pass AA on white and blush.
  `pink-bright` and `pink-soft` are for fills only.
- Text she can change looks changeable: titles get the pencil button
  (`EditableTitle`), fields sit in blush boxes. Never a bare input styled
  as plain text.
- Confirmations and name prompts use `useDialogs()` (bottom sheets with
  buttons that name the action), never `window.confirm`/`prompt`.
- Light mode only. Nunito, rounded cards (`rounded-card`), tap targets of at
  least 44px.
- Duchess (their dog) is the mascot. Yam generates the drawings in Gemini.
  The originals go in `assets/art/` (`mascot-<pose>.png`, `icon-head.png`), and
  `python3 scripts/prepare_art.py` cuts them out into `assets/mascot/<pose>.webp`
  and rebuilds the app icons. Import the webp files statically so they get
  precached. Poses: base, sleepy (empty states), pr, party, streak.
- Playfulness goes in celebrations, empty states and copy. Logging screens
  stay plain and fast.
- English copy, addressed to her ("your workouts"). Friendly, short, no
  exclamation-mark spam.

## Checks

`npm run lint` and `BASE_PATH=/smush-lifts npm run build` must pass. CI runs
both.

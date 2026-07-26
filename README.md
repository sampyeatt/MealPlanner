# Meal Planner

A mobile-first meal planning app: a React + TypeScript frontend (Vite) running in
a WebView, [Capacitor](https://capacitorjs.com/) as the native Android shell, and
SQLite as the only data store. There is no server and no network dependency apart
from the optional recipe import.

## Development

```sh
npm install        # install dependencies
npm run dev        # Vite dev server on :1420 (browser, wasm SQLite)
npm run preview    # serve the built dist/
```

In the browser, SQLite runs via the `jeep-sqlite` wasm element (IndexedDB-backed);
on device it uses native SQLite.

## Build (Android APK)

```sh
npm run build                            # tsc + vite build -> dist/
npx cap sync android                     # copy dist/ + plugins into android/
cd android && ./gradlew assembleDebug    # -> android/app/build/outputs/apk/debug/
```

Building the APK requires JDK 17–21 and Android SDK platform 36 / build-tools
36.0.0. CI (`.github/workflows/android-apk.yml`) builds a debug APK on push to
`main`.

## Layout

- `src/` — React frontend (Vite + TypeScript)
  - `db.ts` — the single SQLite connection, schema, and migrations
  - `api.ts` — every SQL statement in the app (plain async functions)
  - `hooks/` — TanStack Query hooks over `api.ts`
  - `store/` — zustand client-UI state (active tab, status toast)
  - `components/` — UI organised by [Atomic Design](https://bradfrost.com/blog/post/atomic-web-design/):
    - `atoms/` — primitives (buttons, inputs, chips, toast, empty state)
    - `molecules/` — small groupings (form field, ingredient row/form, shopping item)
    - `organisms/` — self-contained sections (meal card, day card, nav, meal modals)
    - `templates/` — page scaffolds (app shell, view layout)
    - `pages/` — the three top-level views (meals, planner, shopping)
- `android/` — Capacitor Android project (native shell + build)

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) or a JetBrains IDE, with the built-in
TypeScript support.

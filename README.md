# Lochu's Kitchen (loc-recipe)

A recipe library and weekly meal planner. Add your own recipes (or import them
from a recipe website), browse the shared library, and plan breakfast, lunch and
dinner for each day of the week, and turn a recipe into a short vertical video.
Signed-in people on an allowlist can also have recipes written by AI: from a
chat, a photo of the fridge, an existing recipe, or the gaps in their week.
Installable as a PWA.

Built with Next.js (App Router), React, Tailwind CSS and Firebase
(Auth, Firestore, Storage).

## Getting started

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command         | What it does                                  |
|:----------------|:----------------------------------------------|
| `npm run dev`   | Start the dev server (Turbopack)              |
| `npm run build` | Production build                              |
| `npm start`     | Serve the production build                    |
| `npm run lint`  | ESLint (flat config in `eslint.config.mjs`)   |
| `npm test`      | Unit tests with Vitest                        |
| `npm run import-usda` | Rebuild the USDA food table (`public/usda/foods.json`) |

## Project layout

```
src/app/                 pages, components, Firebase helpers (see data-structure.md)
src/app/api/import-recipe  server route that imports a recipe from a URL
src/lib/importRecipe/    importer parsing helpers and safe fetching
src/app/api/ai             server route that asks Claude for recipes and ideas
src/lib/ai/                AI prompts, checks on what goes in and out, taste facts
src/lib/nutrition/         nutrition check: matches ingredients to USDA foods and compares
src/app/api/recipe-photo   passes the app's own photos through for the reel maker
src/lib/reels/             reel maker: script, drawing styles, video export, local storage
firestore.rules          Firestore security rules
storage.rules            Cloud Storage security rules
```

## AI recipes

AI is off, and its buttons are hidden, until both of these are set where the app
is hosted (and in `.env.local` for development):

| Variable            | Value                                                          |
|:--------------------|:---------------------------------------------------------------|
| `ANTHROPIC_API_KEY` | A key from the [Claude Console](https://platform.claude.com/)  |
| `AI_ALLOWED_EMAILS` | Sign-in emails that may use AI, separated by commas            |

Anyone can register, and every AI request costs the key's owner money, so only
listed people with a confirmed email get in. The limit on requests per person is
kept in each server's memory; set a monthly spend limit in the Console as the
real ceiling. The model is set in `src/lib/ai/run.ts`.

## Firebase

The web config in `src/app/config/firebaseConfig.ts` is public by design; what
protects the data is the security rules. Deploy rule changes with the Firebase
CLI:

```bash
firebase deploy --only firestore:rules,storage
```

## Docs

- `spec.md` – product spec and feature status
- `data-structure.md` – Firestore / Storage data model
- `design.md` – design system

# Product Spec: Meal Planner App

## 1. Purpose

A meal planning and recipe management tool that helps users organize meals across a weekly schedule. Users can create and store recipes, categorize them by meal type, and assign them to specific days and meal slots.

**Primary audience:** Individuals and families planning their own meals.

Each user has a **private** recipe collection and weekly schedule. Users can publish a recipe to a **shared library** that everyone can browse and add to their own plan.

---

## 2. Feature Scope

### Done

| Feature | Notes |
|---|---|
| Sign in / register / sign out | Email + password or Google, via Firebase Auth |
| Forgot password | Password-reset email |
| Protected routes | Planner, add recipe and mock-data pages require sign-in |
| Add recipe | Full form: image, ingredients, steps, nutrition, meal type, age group |
| Import recipe from a URL | Server route reads schema.org JSON-LD or microdata; requires sign-in |
| Import recipe from pasted JSON | Same fields as the form |
| Edit and delete own recipes | Owner only |
| Publish / unpublish a recipe | Copies the recipe into the shared library |
| Browse, search and filter recipes | Home page; filter by meal type or "my recipes" |
| Recipe details | Modal with ingredients, steps, nutrition, image. Two columns on larger screens, a fixed action bar on phones; reel, edit, visibility and delete are in its "…" menu |
| Weekly meal schedule | Per user; current weekday selected by default |
| Assign recipes to a day + meal slot | Picker with search and filters; deselect to remove. Recipes without a meal type always show |
| Add to plan from a recipe | Day + meal picker in the recipe details modal; appends to the slot |
| Make a reel | Turns a recipe into a 9:16 video in one of three styles; made and kept on the device |
| Check nutrition | Compares a recipe's nutrition with what its ingredients add up to in USDA data; in recipe details and both forms |
| Installable PWA | Manifest + service worker |
| Responsive layout | Mobile-first, adapts to desktop |
| AI recipes | Written from a chat or a fridge photo, or by remixing a recipe. Allowlisted people with a confirmed email only; hidden for everyone else |
| AI dinner ideas | Suggests dinners for empty days, using saved recipes, the plan and a never-suggest list |

### Planned

| Feature | Notes |
|---|---|
| Shared `RecipeForm` component | Add and Edit duplicate the same form; mobile and desktop markup is also duplicated |
| Week-specific schedules | Today the plan is a single repeating week |

---

## 3. User Flows

### 3.1 Authentication

1. Visitors can browse the shared library on the home page without signing in.
2. Protected pages redirect signed-out users to `/login`.
3. Users sign in with email + password or Google (popup on desktop, redirect on mobile).
4. New users register at `/register`; a profile (`users/{uid}`) stores the display name.
5. `/forgot-password` sends a reset email.

### 3.2 Recipe Management

**Create**
1. `/add-recipe`: optionally import from a URL or pasted JSON to pre-fill the form.
2. Fill in name, times, servings, meal type (at least one required), age group, ingredients (amount + name), steps, nutrition and an image.
3. On save: the image (if any) is uploaded, then the recipe is written to `users/{uid}/recipe`.
4. A success or error message is shown; on success the form is cleared.

**Browse**
- The home page lists the shared library plus the user's own recipes, with a daily featured pick, search and filters.

**Edit / Delete / Publish** (owner only)
- From the details modal. Edits to a published recipe are also written to its shared-library copy.
- Deleting or unpublishing removes the shared-library copy.

### 3.3 Weekly Schedule

1. `/daily-schedule` loads the user's recipes and their 7 weekday documents.
2. Each day has breakfast, lunch and dinner slots.
3. The "add" button on a slot opens a picker (search, meal and owner filters) with current recipes pre-selected.
4. Saving writes the full list of recipe IDs for that slot; the day refreshes in place.
5. If a save fails, the picker stays open and shows an error.

### 3.4 Reels

1. "Make a reel" in the recipe details modal (in the "…" menu for people who can edit the recipe or use AI) opens `/make-reel?recipe=<id>` (signed-in users, any recipe they can see).
2. Pick a style: Step cards (uses the dish photo), In the pan, or One line.
3. Check the words. Steps are shortened from the recipe automatically; every line can be edited and any step left out. Step cards accept the creator's own photo or clip per step.
4. The video is drawn and encoded in the browser (1080×1920, 30 fps, silent, H.264 where available), then saved to that browser's IndexedDB. It is never uploaded.
5. Share it (on phones, the share sheet also saves to Photos) or download it. `/my-reels` lists the reels on this device for the signed-in user.

Edits aren't kept after leaving the page. Making a video needs WebCodecs: Safari 16.4+, Chrome 94+ or desktop Firefox 130+.

### 3.5 Nutrition Check

1. "Check nutrition" appears in recipe details and in the add and edit forms. The USDA table loads on first use.
2. Each ingredient is matched to a USDA food, turned into grams, and added up per serving. Anything that can't be matched or weighed is listed as not counted.
3. A stated number is flagged when it sits outside the estimate by more than the tolerance (25% for calories, 30% for protein, carbs and fat, 50% for fiber, with a small fixed allowance). With an uncounted ingredient the estimate is a minimum, so only low numbers are flagged.
4. Frying oil is allowed to range from almost none to all of it eaten; optional ingredients may be left out.
5. In the forms, "Use the USDA numbers" fills in the nutrition fields, once every ingredient is counted. Nothing changes until the recipe is saved, and saving is never blocked.
6. Importing a recipe (from a URL or JSON) opens the check by itself.
7. Recipes whose numbers fit show a "verified" icon on their card and in the details. It is worked out from the recipe each time and never stored, so it can't go stale.
8. `/nutrition-check` (in the account menu) checks every recipe the person can see, grouped by result. Owners can apply the USDA numbers to their own recipes there.

### 3.6 AI recipes

Shown only when `GET /api/ai` says the person may use AI. "Create" then opens `/create` instead of `/add-recipe`.

1. **Chat** (`/create/chat`): say what you feel like, get a recipe, ask for changes. The conversation is kept for the browser session.
2. **Fridge** (`/create/fridge`): take a photo or type ingredients, correct the list, and get up to three dishes. A recipe is written only once a dish is picked; saved recipes open as they are.
3. **Remix** (`/remix?recipe=<id>`): choose changes for any recipe you can see. The original is never changed.
4. **Dinner ideas** (`/daily-schedule/ideas`): the planner offers these while a dinner is empty. New dishes are written in full, saved and planned when added.
5. **Taste** (`/daily-schedule/taste`): foods never to suggest, and what the app has counted from your recipes and plan.

Nothing is saved until the person saves it. AI recipes are private, keep a "Written by AI" note, and can be edited in the recipe form before saving.

---

## 4. Access Rules

Enforced by `firestore.rules` and `storage.rules`.

Every account has one role, set by the superadmin on `/admin` and stored in `roles/{uid}`. `firestore.rules` enforces it. The superadmin is fixed in the rules and `src/app/config/roles.ts`, as are the first two admins until their role is set on the page:

| Role | Who | Can do |
|---|---|---|
| Superadmin | `admin@recipe.kshitijstudio.com` | Everything an admin can, plus the `/admin` page: see every account, change roles, control AI |
| Admin | Kshitij and Lochana, with their Google accounts, and anyone made an admin | Edit and delete every recipe, but not change who wrote one, or see other people's profiles or meal plans |
| User | Everyone else, including the library account | Manage their own recipes |

In the table below, "an admin" includes the superadmin.

| Data | Read | Write |
|---|---|---|
| `users/{uid}` profile | Owner | Owner |
| `users/{uid}/recipe` | Owner, or an admin | Owner (`createdBy` must equal owner), or an admin |
| `users/{uid}/dailySchedule` | Owner | Owner |
| AI (`/api/ai`) | Emails allowed on `/admin`, once confirmed, while AI is on | — |
| `roles/{uid}` | That person | Server only, for the superadmin |
| `settings/ai`, `activity/{uid}` | Server only | Server only |
| `/admin` page | Superadmin | Superadmin |
| Shared library recipes | Anyone | The recipe's author (`createdBy`), or an admin |
| Recipe images | Signed-in users (and anyone holding a download URL) | Uploader, in their own folder, images ≤ 10MB |
| Reels | Only in the browser that made them, listed for the user who made them | Same |
| `/mock-data` page | Library account only | — |
| `/data-cleanup` page | Signed-in users; each can apply only the fixes for recipes they own; admins can apply all | Applies reviewed fixes from `libraryRecipes.ts` after a JSON backup |

---

## 5. Non-Functional Requirements

### Performance
- Async actions (recipe fetch, schedule load, image upload) must show a loading state.
- Target: page content visible within a few seconds on a standard connection.

### Error Handling
- Errors must be surfaced to the user via UI feedback (e.g., inline messages, toasts).
- `alert()` and `console.error()`-only error handling is not acceptable in production.

### Image Uploads
- Accepted formats: PNG, JPG, GIF, WebP
- Maximum file size: 10MB (checked in the app and in `storage.rules`)
- Stored at `recipe/{uid}/{uuid}-{filename}` in Firebase Cloud Storage; download URL saved on the recipe
- Imported recipes may instead link to the source site's image URL

### Responsive Design
- Mobile-first. Layouts adapt from single-column (mobile) to multi-column (tablet/desktop).
- Minimum 32px horizontal margin on mobile screens.

### Accessibility
- All form inputs must have associated `<label>` elements.
- Interactive elements must be keyboard-navigable.
- Color contrast must meet WCAG AA as a baseline.
- Decorative icons should use `aria-hidden="true"`.

### Not Required
- Offline support
- Pagination
- Advanced search or filtering
- Real-time collaborative updates

---

## 6. Known Gaps

| Issue | Location | Impact |
|---|---|---|
| Add/Edit forms duplicated, plus separate mobile and desktop markup | `AddRecipe.tsx`, `EditRecipe.tsx`, `DailySchedule.tsx` | Changes must be made in several places |
| Data loading inside effects | `RecipeProvider`, `DailySchedule`, `PWAInstallProvider` | Shown as React Compiler lint warnings |
| Photos linked from other sites | Reel maker | Most sites don't let a video use them, so the creator is asked to add a photo |
| Older amounts stored as text | Ingredient `unit` field | New entries parse fractions; library recipes are fixed via `/data-cleanup`; users' private recipes may still hold text amounts |
| Old images at `recipe/{filename}` | Cloud Storage | Read-only; new uploads use per-user folders |

---

## 7. Out of Scope

- Real-time collaboration
- Offline editing
- Notifications or reminders
- Grocery list generation
- Pantry / inventory tracking (the fridge list is used once and not kept)

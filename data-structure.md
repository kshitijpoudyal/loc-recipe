# Data Structure: LOC Recipe

## 1. Overview

The app uses **Firebase Firestore** for data, **Cloud Storage** for recipe images and **Firebase Auth** for users. All data lives under the owning user's document. A special **library account** (`globalUserId` in `src/app/config/firebase.ts`) holds the shared library: copies of recipes that users have published.

```
Firebase Project: loc-recipe
│
├── Auth                      email/password and Google accounts
├── Firestore
│   └── users/{uid}           profile: { displayName, email }
│       ├── recipe/{id}       the user's recipes
│       └── dailySchedule/{weekday}
│   └── users/{globalUserId}/recipe/{id}   shared library (published copies)
└── Storage
    ├── recipe/{uid}/{uuid}-{filename}     uploads (current)
    └── recipe/{filename}                  older uploads (read-only)
```

Access rules: see `firestore.rules`, `storage.rules`, and section 4 of `spec.md`.

---

## 2. Core Data Models

### 2.1 Recipe

**Collection:** `users/{uid}/recipe` (own) and `users/{globalUserId}/recipe` (shared library)
**Document ID:** auto-generated. A published copy keeps the **same ID** as the original, so the merged list in `fetchAllRecipes` prefers the user's own copy.

```typescript
interface Recipe {
  recipeId?: string;          // Firestore document ID (not stored in the doc)
  name: string;
  prepTime?: number;          // minutes
  cookTime?: number;          // minutes
  servings?: number;
  mealType?: string[];        // "breakfast" | "lunch" | "dinner"; at least one required by the forms
  ingredients?: Ingredients[];
  steps?: string[];           // ordered
  ageGroup?: string[];        // "adult" | "kids"
  nutrition?: {               // per serving
    calories?: number; protein?: number; carbohydrates?: number;
    fats?: number; fiber?: number; sugar?: number;   // grams except calories
  };
  imageUrl?: string;          // Storage download URL, or an imported site's image URL
  isPublic?: boolean;         // true when a copy exists in the shared library
  createdAt?: Date;
  createdBy?: string;         // author uid (required by the rules)
  createdByName?: string;     // author display name, shown on cards
  aiGenerated?: boolean;      // written by AI; the details view says so
}
```

**Ingredients**
```typescript
type Ingredients = {
  name: string;      // "large onion, finely chopped" (size and preparation go here)
  quantity: number;  // the amount as a number (fractions as decimals: ½ -> 0.5), or 0 if none
  unit: string;      // "g", "cup", "tbsp", "cloves"... or "" for a count
}
```
The form has a single free-text amount field. `splitAmount()` in `src/app/utils/ingredientUtils.ts` reads a leading number or fraction ("2", "1.5", "1 1/2", "½", "1½", "200g") into `quantity` and keeps the rest as `unit`; text with no leading amount ("a pinch", "2-3") stays whole in `unit` with quantity 0. `formatQuantity()` / `joinAmount()` show quantities back as fractions ("1½ cups"). Amounts like "to taste" use quantity 0, unit "" and say so in the name.

Older recipes may still hold the whole amount as text in `unit` with quantity 0; the reviewed library data in `src/app/data/libraryRecipes.ts` and the `/data-cleanup` page fix the shared library.

**Example**
```json
{
  "name": "Chicken Curry",
  "prepTime": 15, "cookTime": 30, "servings": 4,
  "mealType": ["lunch", "dinner"],
  "ageGroup": ["adult"],
  "ingredients": [
    { "name": "chicken breast", "quantity": 500, "unit": "g" },
    { "name": "curry paste", "quantity": 2, "unit": "tbsp" },
    { "name": "salt", "quantity": 0, "unit": "a pinch" }
  ],
  "steps": ["Dice the chicken.", "Fry the paste.", "Add chicken and simmer."],
  "nutrition": { "calories": 320, "protein": 38, "carbohydrates": 12, "fats": 14, "fiber": 2 },
  "imageUrl": "https://firebasestorage.googleapis.com/...",
  "isPublic": false,
  "createdAt": "2026-01-15T10:30:00Z",
  "createdBy": "uid_xyz789",
  "createdByName": "Kshitij"
}
```

### 2.2 DailySchedule

**Collection:** `users/{uid}/dailySchedule`
**Document ID:** weekday value (`"monday"` … `"sunday"`)

```typescript
interface DailySchedule {
  scheduleId?: string;   // document ID (mirrors weekday)
  weekday: string;
  breakfast: string[];   // recipe IDs (own or shared library)
  lunch: string[];
  dinner: string[];
}
```
`updateSchedule` writes one slot with `merge: true` and de-duplicates the IDs. IDs that no longer resolve to a recipe (e.g. deleted) are skipped when the schedule is displayed.

---

## 3. Constants (`src/app/data/ConstData.ts`)

- `WEEK_DAYS` – ordered `{ id, name, value }` for Monday–Sunday
- `MEAL_TYPES` – `["breakfast", "lunch", "dinner"]`
- `DEFAULT_RECIPE` – empty recipe used as a placeholder

---

## 4. Derived Structures

**Mapped schedule** – `mapAllRecipesToSchedule(recipes, schedules)` returns
`Record<weekday, Record<MealType, Recipe[]>>`, with every weekday present and duplicate or unknown IDs skipped.

---

## 5. Firebase Helpers

### Recipe (`src/app/utils/firebaseUtils/Recipe.ts`)

| Function | Description |
|---|---|
| `fetchAllRecipes(uid?)` | Shared library merged with the user's own recipes |
| `findRecipeById(recipes, id)` | Find in an already-loaded list |
| `uploadImage(file, uid)` | Validate type/size, upload to `recipe/{uid}/…`, return download URL |
| `addRecipeToFirebase(recipe, uid)` | Create in `users/{uid}/recipe` |
| `updateRecipeInFirebase(id, recipe)` | Update the owner's copy, and the library copy if public |
| `toggleRecipePublic(recipe)` | Publish (copy to library) or unpublish (delete copy) |
| `deleteRecipeFromFirebase(id, ownerUid, isPublic)` | Delete the recipe and any library copy |

### DailySchedule (`src/app/utils/firebaseUtils/DailySchedule.ts`)

| Function | Description |
|---|---|
| `fetchAllDailySchedules(uid)` | All weekday docs for the user |
| `updateSchedule(weekday, mealType, ids, uid)` | Replace one slot; throws on failure |
| `addRecipeToSlot(weekday, mealType, id, uid)` | Append one recipe to a slot (`arrayUnion`), keeping what's there |
| `mapAllRecipesToSchedule(recipes, schedules)` | Build the mapped schedule |

### User (`src/app/utils/firebaseUtils/User.ts`)

| Function | Description |
|---|---|
| `registerWithEmail(name, email, password)` | Create account and profile |
| `authenticateUser(email, password)` | Email sign-in |
| `signInWithGoogle()` / `handleGoogleRedirectResult()` | Google sign-in (popup or redirect) |
| `saveUserProfile(uid, name, email)` / `getUserDisplayName(uid)` | Profile doc |
| `sendPasswordReset(email)` | Reset email |
| `getSignedInUser()` / `logoutUser()` | Session |

---

## 6. Recipe Import

`POST /api/import-recipe` with `{ url }` and an `Authorization: Bearer <Firebase ID token>` header.

1. The token is verified server-side; unsigned requests get 401.
2. The URL must be http(s) and resolve to a public address (private, loopback and link-local ranges are refused, including after redirects); responses are capped at 3MB.
3. The page is parsed for schema.org `Recipe` JSON-LD, falling back to microdata (`src/lib/importRecipe/parse.ts`).
4. The response pre-fills the Add Recipe form; nothing is saved until the user submits.

---

## 7. AI

`src/lib/ai/types.ts` lists the tasks `POST /api/ai` runs (`chat`, `fridge-scan`,
`fridge-dishes`, `remix`, `week`) with their input and output. `GET /api/ai`
returns whether the signed-in person may use AI: `ready`, `verify` or `off`.

Taste settings are stored on the profile document, `users/{uid}.taste`:

```typescript
interface TastePrefs {
  never: string[];      // foods AI must never suggest; sent with every request
  dismissed: string[];  // ids of facts the person removed
  learning: boolean;    // false: ideas ignore the person's recipes and plan
}
```

The facts themselves are not stored. `src/lib/ai/taste.ts` counts them on the
device from the person's recipes and plan each time.

AI recipes are ordinary private recipes once saved. Fridge photos are shrunk on
the device, sent to Claude and not stored by the app.

### Settings

`settings/ai` holds what the superadmin sets on `/admin`; only the server reads or writes it.

```typescript
interface AiSettings {
  enabled: boolean;   // off stops AI for everyone and keeps the list
  model: string;      // an id from src/lib/ai/models.ts
  allowed: string[];  // lower-case emails
}
```

Until it exists, AI is on with the default model for the emails in `AI_ALLOWED_EMAILS`. If it can't be read, AI is off.

### Roles and activity

- `roles/{uid}`: `{role: "admin" | "user"}`. Written by the server for the superadmin; each person can read their own.
- `activity/{uid}`: `{days: string[]}`, the dates (`YYYY-MM-DD`, in the person's time zone) they used the app, for the last 90 days. Server only. `/admin` counts the last 30.

## 8. Reels

Reels aren't in Firebase. `src/lib/reels/reelStore.ts` keeps them in IndexedDB (`lochus-kitchen-reels`, store `reels`, index `uid`):

| Field | Description |
|---|---|
| `id`, `uid`, `recipeId` | Reel, who made it, and which recipe it came from |
| `title`, `style`, `createdAt`, `seconds` | Shown in My reels |
| `video`, `thumb` | MP4 and JPEG blobs |

`GET /api/recipe-photo?url=` streams a photo from this app's own Storage bucket, because Firebase doesn't let a page read its pixels cross-origin. Any other URL gets 400.

---

## 8. USDA Food Table

`public/usda/foods.json` is a static file built by `npm run import-usda` from USDA FoodData Central's SR Legacy dataset (public domain, final release April 2018). Nothing is stored in Firestore and no API key is needed.

Each row is `[fdcId, description, kcal, protein, carbs, fat, fiber, sugar, portions]`, with nutrients per 100 g and `portions` as `[label, grams]`. Baby food, fast food, restaurant food and ready meals are left out.

`src/lib/nutrition/aliases.ts` maps everyday ingredient names to USDA descriptions. Add a line there when an ingredient is matched badly or not at all.

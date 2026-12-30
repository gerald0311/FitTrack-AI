# FitTrack AI

A personal health, nutrition, weight and fitness tracker. It is a mobile-first Progressive Web App (PWA) that you can install on an iPhone from Safari.

- **No account, no login and no server.** All records stay on the device, in IndexedDB.
- **Every phone keeps its own data.** Nothing syncs or uploads.
- **Works offline** once it has loaded and cached itself the first time.
- **Free hosting** on GitHub Pages.

> The interface is in Simplified Chinese (since v0.2). Version 0.1 covers the core tracking features only. The architecture leaves room for AI features later (see *Extending with AI* below).

---

## Features

| Area | What you can do |
| --- | --- |
| **Home** | See current weight, target, change from the previous record, what is left to reach the target, today's calories and macros against your targets (ring and bars), today's workouts, recent weight trend and today's food. Quick actions: Record Weight, Add Food, Add Workout. Everything updates as soon as you add, edit or delete a record. |
| **Weight** | Add, edit and delete records with a date, time and note. Set a target weight. See BMI once your height is set. Charts for 7, 30 and 90 days and all time, plus the full history with the change between records. |
| **Food** | A daily diary split into Breakfast, Lunch, Dinner and Snacks, with a date picker. Each entry has a name, serving, kcal, protein, carbs and fat. Daily totals and progress against targets. A **food library**: save foods you eat often and pick one when adding food, with a serving multiplier. Edit or delete saved foods. |
| **Goal (v0.4)** | Lose / maintain / gain with target weight, weekly pace and daily activity level. Suggests daily calories (Mifflin–St Jeor BMR × activity + planned exercise − deficit, never below BMR or 1500/1200 kcal), protein, carbs, fat and water, plus the planned target date. One tap applies them as your daily targets. |
| **Weekly plan (v0.4)** | Builds a week around your main sport (e.g. basketball) and goal, with strength days and an easy walk for weight loss. Shows estimated calories per session and per week (2024 Adult Compendium MET × body weight × time), checks it against WHO weekly activity guidance, tracks done/missed, and "记录" logs a planned session with one tap. Fully editable. |
| **Calorie-burn estimate** | In the workout form, calories burned are pre-filled with an estimate (MET × weight × duration at the chosen intensity, labelled as an estimate) as soon as a body weight is recorded; you can overwrite it. Activities without a Compendium value (e.g. sepak takraw) are left blank. |
| **Water (v0.4)** | +250 / +500 / +100 ml buttons, undo, daily target, average in Analytics. |
| **Faster logging (v0.4)** | Copy the previous day's meal; repeat your last workout of a type (with exercises and weights); last time and best weight shown under each exercise; exercise progress chart in Analytics. |
| **Weight trend (v0.4)** | 7-day average line on the chart, 4-week trend in kg/week and forecast date to reach the target. |
| **AI photo estimate (v0.7)** | "拍照估算热量" in the add-food screen: the photo is resized on the phone (max 1024 px JPEG) and sent with your own Google Gemini API key to `gemini-3.5-flash-lite` (default), `gemini-helium` or `gemini-4-neon` (most accurate, paid only) via the `generateContent` REST API with a JSON schema. The meal is split into parts (主食 / 蛋白质 / 蔬菜 / 水果 / 饮品 / 油酱 / 其他) with grams and per-100 g nutrition; the app validates the reply, fixes calories that don't match 4/4/9, and lets you edit grams, untick items, save parts to your food list (per 100 g, by category) and optionally save the whole meal as a combo. Saved parts can be reused without another AI call. Prompt: `src/services/aiPrompt.ts`. |
| **Food list by category (v0.7)** | Your own foods (manual or AI) have a category and can be per serving or per 100 g. The add screen filters by category and stays open so you can build a meal from rice + meat + vegetables. |
| **Simple layout (v0.6)** | Home shows only today: calories ring, three big buttons (记饮食 / 记运动 / 记体重), water and exercise, today's plan and weight. Each meal has one "添加" button that opens a single add screen: combos, common foods, search, then the amount. Workout page is one "本周" card plus records; the workout form keeps rarely used fields under "更多选项". |
| **Meal combos (v0.5)** | "套餐" button on each meal: built-in fitness combos (oats + whey + blueberries + soy milk; red rice / noodles with chicken, salmon, shrimp or fish + vegetables) and your own combos saved from any logged meal ("存为套餐"). Adjust grams before adding; each item is saved as its own entry. Per-100 g foods (rice, meat, fish, oats…) are entered by weight. |
| **Built-in lists** | About 70 common Malaysian hawker foods and basics with calories and macros (sources: SingHealth HealthXchange dietitian tables and USDA; see `src/data/foodCatalog.ts`). About 50 common gym exercises grouped by body part, plus quick picks for popular sports such as badminton, futsal and sepak takraw (`src/data/exerciseCatalog.ts`). |
| **Workout** | Gym / Strength, Basketball, Swimming, Running, Walking, Cycling and Other. Record duration, date, notes and calories burned (optional, **never estimated**). Strength sessions can list exercises with sets, reps, kg and notes. Shows a weekly view, the previous 4 weeks and the full history. |
| **Analytics** | Date ranges of 7D, 30D, 90D, this month or custom. Shows weight progress, total and average daily calories, protein, carbs and fat, workout frequency, total duration, a breakdown by workout type, and summaries for the last 12 weeks and 6 months. |
| **Settings** | Current weight, target weight, height, age, and daily calorie, protein, carb and fat targets. Weight unit is kg. |
| **Data** | JSON **export** (uses the share sheet on iPhone, so you can save to Files), JSON **import** with full validation and a confirmation step, and **delete all data**, which requires typing `DELETE`. |

Dates are handled in **Malaysia time (Asia/Kuala_Lumpur, GMT+8)** whatever the phone's time-zone setting.

## Tech stack

React 19, TypeScript, Vite 8, Tailwind CSS 4, Dexie 4 (IndexedDB), Recharts 3, React Router 7 (hash routing), vite-plugin-pwa (Workbox), Zod (import validation), Vitest.

## Project structure

```
FitTrack-AI/
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD
├── public/icons/                  # App icons (generated by scripts/generate-icons.mjs)
├── scripts/generate-icons.mjs     # Rebuilds the PNG icons from SVG: npm run icons
├── src/
│   ├── components/
│   │   ├── ui/                    # Card, Button, Field, Sheet, Progress, Segmented, DateNav …
│   │   ├── feedback/              # Toasts and confirm dialogs (context + provider)
│   │   └── ErrorBoundary.tsx
│   ├── features/                  # Feature UI: forms, charts and rows
│   │   ├── food/  weight/  workout/
│   ├── pages/                     # Dashboard, Food, Weight, Workout, Analytics, Settings
│   ├── layouts/AppLayout.tsx      # Safe-area layout and bottom navigation
│   ├── db/database.ts             # Dexie schema (6 tables)
│   ├── hooks/                     # Live queries (useData), useToday, useSubmit (stops double submits)
│   ├── services/                  # All database writes, backup/restore, storage
│   ├── utils/                     # Dates (MYT), stats, nutrition, validation, formatting
│   ├── types/                     # Shared TypeScript types
│   ├── App.tsx  main.tsx  index.css
├── tests/                         # Vitest: dates, calculations, backup round trip
├── index.html  vite.config.ts  tsconfig.json  package.json
```

**Database tables:** `settings`, `weights`, `foods`, `savedFoods`, `workouts`, `exercises`.

## Local development

You need Node.js 20.19 or newer (22+ recommended).

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (calculations, dates, backup/restore)
npm run typecheck
```

To try it on your phone over home Wi-Fi, run `npm run build` and then `npm run preview`. Open `http://<your-PC-IP>:4173` on the phone. Over plain `http://` on a LAN, iOS will **not** turn on the service worker, so offline mode needs the HTTPS GitHub Pages deployment. Data saved at a LAN address also stays separate from the deployed site's data.

## Production build

```bash
npm run build        # type-check + build into dist/
npm run preview      # serve dist/ at http://localhost:4173
```

The base path comes from the `BASE_PATH` environment variable, which defaults to `/`. To build locally the same way GitHub Pages does:

```bash
BASE_PATH=/FitTrack-AI/ npm run build      # macOS/Linux
$env:BASE_PATH="/FitTrack-AI/"; npm run build   # Windows PowerShell
```

## Deploy to GitHub Pages

Nothing in the code depends on your GitHub username or repository name. The workflow reads the repository name and sets the base path from it.

1. **Create a repository** on GitHub, for example `FitTrack-AI`. Public repositories get Pages for free.
2. **Push this project** to its `main` branch:
   ```bash
   git init
   git add .
   git commit -m "FitTrack AI v0.1"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
4. The **Deploy to GitHub Pages** workflow runs on every push to `main`, and you can also start it from the Actions tab. It installs dependencies, runs the tests, builds and deploys.
5. Your app will be live at:
   ```
   https://YOUR-USERNAME.github.io/YOUR-REPO/
   ```
   If you name the repository `YOUR-USERNAME.github.io`, the site is served at the root (`/`) and the workflow handles that automatically.

**Where to change things:**
- Base path: `vite.config.ts` (`BASE_PATH`) and `.github/workflows/deploy.yml` (the *Work out base path* step).
- App name, colours and icons: the `manifest` block in `vite.config.ts`, `index.html` and `scripts/generate-icons.mjs`.

**Refreshing never breaks routes.** The app uses hash routes (`…/FitTrack-AI/#/food`), so GitHub Pages always serves `index.html` and the router takes it from there.

**Privacy:** the repository holds only source code. Your records live only on your phone. `.gitignore` also excludes `fittrack-backup-*.json` so an exported backup cannot be committed by accident.

## Install on iPhone

1. Open the deployed URL in **Safari** on your iPhone.
2. Tap **Share**.
3. Choose **Add to Home Screen**.
4. Open **FitTrack AI** from your Home Screen.

After the first load, the app shell is cached and every tracking feature works offline.

> ⚠️ On iOS the Home Screen app has **its own storage, separate from Safari**. Do your logging in the installed app. To move data between them, or to a new phone, use **Settings → Export JSON** and then **Import JSON**.

## AI key and privacy

- The Gemini API key is typed into **Settings → AI 拍照识别** on the phone and stored only in that browser's `localStorage`. It is not in the code, the repository, the database or exported backups.
- A photo is sent to Google only when you tap 「开始估算」. The app does not store photos.
- Google's docs advise against exposing API keys in client apps; here the key is the user's own and never leaves their device except to call Google. Restrict the key to the Gemini API and set a budget in Google AI Studio / Cloud.
- On Google's free tier, Google may use the content to improve its products; on the paid tier it does not.

## Backup and restore

- **Export** writes every table and setting to `fittrack-backup-YYYY-MM-DD.json`. On iPhone the share sheet opens, where you can choose *Save to Files*.
- **Import** checks the whole file before changing anything: types, ranges, dates, duplicate IDs, and that every exercise belongs to a workout. It shows what the file contains and asks for confirmation. Then it replaces all local data in a single transaction, so a failed import changes nothing.

## Extending with AI (future)

- All database writes go through `src/services/*`. A future AI module, such as food photo recognition or coaching, can call `addFood()` or `addWorkout()` without touching the UI.
- Calculations are pure functions in `src/utils/stats.ts` and `nutrition.ts`, and could be fed to an AI summariser.
- `FoodRecord.savedFoodId` and the food library form a natural base for AI food suggestions.
- A Python analytics service can be added later as a separate deployment. The PWA would stay usable offline without it.

## Verification status

What has been checked in this version:

- Unit tests (18) pass for Malaysia-time dates, weight, nutrition, workout and summary calculations, and the backup export → validate → restore round trip.
- Production build and type-check are clean.
- In a Chromium browser emulating an iPhone screen (390×844), these flows were tested: settings, adding/picking/scaling/deleting food, a strength workout with exercises, weight charts, analytics, JSON import (both valid and invalid files), the delete-all safeguard, and duplicate-tap protection.
- Offline reload was tested: the app loads from the service worker cache with the server stopped.
- A build for `/FitTrack-AI/` was served from that subpath and checked: page, manifest, service worker, icons and JS all load.

**Still needs checking on a real iPhone:**

- Add to Home Screen, the icon and standalone launch.
- Safe areas around the notch, Dynamic Island and home indicator.
- The Export share sheet and *Save to Files*.
- The native date and time pickers.
- Offline launch from the Home Screen.
- Whether iOS keeps the data over a long period.

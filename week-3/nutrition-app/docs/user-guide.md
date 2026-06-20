---
title: Feature guide
layout: default
---

# Feature guide

Everything NutriTrack can do, explained for both everyday users and the technically curious.
← [Back to overview](./index.html) · New? Start with [Getting started](./getting-started.html).

**Contents**

1. [Adding food (4 ways)](#1-adding-food-4-ways)
2. [The daily dashboard](#2-the-daily-dashboard)
3. [Water tracking](#3-water-tracking)
4. [Recipes](#4-recipes)
5. [Meal-prep planner & grocery list](#5-meal-prep-planner--grocery-list)
6. [History, streaks & insights](#6-history-streaks--insights)
7. [Goals & BMI](#7-goals--bmi)
8. [Personalization & preferences](#8-personalization--preferences)
9. [Reminders](#9-reminders)
10. [Accounts, tiers & guest mode](#10-accounts-tiers--guest-mode)
11. [Your data & privacy](#11-your-data--privacy)

---

## 1. Adding food (4 ways)

NutriTrack gives you four ways to log a food, so you can pick the fastest for the moment.

**How to use it**

- **Quick-add** — search the built-in foods (24 staples) plus any custom foods you've created, and
  tap to add. Create your own foods with their nutrition for things you eat often.
- **Describe (AI)** — type a meal in plain English ("grilled chicken salad with avocado") and AI
  returns each food with estimated calories and macros; confirm to add.
- **Photo (AI)** — snap or upload a photo of your plate; AI identifies the foods and estimates
  nutrition.
- **Barcode** — on mobile, scan a packaged food's barcode with the camera; on the web, type the
  barcode number. The product's nutrition is looked up automatically.

For every method you choose the **meal** (Breakfast/Lunch/Dinner/Snack) and the **amount** (in
servings or grams) before it's logged.

> 🛠️ **How it works:** AI lookups call Google **Gemini** and return structured nutrition JSON;
> barcode lookups use the free **Open Food Facts** database. Both produce the same internal "food"
> shape, so a scanned or AI-found item flows through the exact same "add to log" path as a quick-add.
> The web keeps the Gemini key server-side; mobile calls the services directly.

---

## 2. The daily dashboard

Your home screen is a single-glance summary of the day.

**How to use it**

- **Calorie ring** — shows calories **remaining** toward your goal, color-coded: **green** (on
  track, under ~85%), **amber** (close, ~85–105%), **red** (over). The number flips to "over" when
  you pass your goal.
- **Macro bar** — your protein / carbs / fat split by weight. If you've set macro targets, each
  macro shows a small **progress bar** toward its goal instead.
- **Meals** — entries are grouped into **Breakfast, Lunch, Dinner, Snack** cards, each with its own
  subtotal and a quick "add to this meal" button.
- **Switch amounts** — tap any entry to change servings ↔ grams; totals recalculate instantly.
- **Day strip** — scroll back to review or edit earlier days.

> 🛠️ **How it works:** the ring/macro status thresholds and scaling math live in the shared
> `@calorie/core` package, so the web and mobile apps compute identically. Each log entry stores a
> **snapshot** of the food, so editing or deleting a food later never rewrites your history.

---

## 3. Water tracking

Stay hydrated with a tap.

**How to use it** — the **water card** on the dashboard shows today's total against your daily goal
(default 2 L) with a progress bar. Tap **+250 ml** / **+500 ml** to log a drink; clear the day if
you over-count. Set your goal in Settings.

> 🛠️ **How it works:** water is stored per day in a `water_log` table and summed for the day's
> total; the goal is a profile preference.

---

## 4. Recipes

Log a multi-food meal you eat often in a single tap.

**How to use it** — open **Recipes**, give it a name, add foods with a servings count for each, and
save. You'll see the recipe's combined calories and macros. Later, tap **Log to today** to add every
item to your day at once. Delete recipes you no longer need. *(Available to signed-in members.)*

> 🛠️ **How it works:** recipes and their items live in `recipes` / `recipe_items` tables; "Log to
> today" simply adds each item as a normal log entry, so recipe-logged foods behave like any other.

---

## 5. Meal-prep planner & grocery list

Plan a week of meals and shop for it in one trip.

**How to use it** — open the **Meal Prep** tab, add planned foods to days in the upcoming week, and
NutriTrack builds a **consolidated grocery list** — quantities are rolled up across the week so you
buy the right amount. *(Members feature.)*

> 🛠️ **How it works:** planned entries are stored separately from your daily log; the grocery
> aggregation (merging the same food across days, converting grams ↔ servings) is shared core logic.

---

## 6. History, streaks & insights

See your trends, not just today.

**How to use it**

- **7-day strip** — quick per-day calorie totals right on the dashboard.
- **30-day trends chart** (Health tab) — toggle between **Calories / Protein / Carbs / Fat** to see
  a daily bar trend over the last month, with an average line and avg-per-day / days-logged / total
  stats.
- **Streaks** — your current and longest run of consecutive logged days (with a 🔥), to keep the
  habit going.
- **Weekly insights** — how this week compares to last week for each metric (▲/▼ %).

> 🛠️ **How it works:** all of this is derived from one 30-day data pull (`getMacroSummary`), with
> the streak/insight math in `@calorie/core` — so the chart and insights add no extra data loading.

---

## 7. Goals & BMI

Set a target that fits you.

**How to use it** — set a **daily calorie goal** directly, or use the **BMI helper** in Settings:
enter your height and weight (in your chosen units) and NutriTrack suggests a goal. Your goal drives
the dashboard ring and the default macro targets. *(Members feature.)*

> 🛠️ **How it works:** BMI and the recommended-goal calculation are pure functions in core; default
> macro targets are derived from the calorie goal using a balanced split.

---

## 8. Personalization & preferences

Make the app yours, in **Settings**.

**How to use it**

- **Units** — metric (g, kg, cm) or imperial (oz, lb, in).
- **Macro targets** — set custom daily protein/carbs/fat goals, or leave them to auto-derive from
  your calorie goal. Targets show as progress bars on the dashboard.
- **Default meal** — the meal preselected when you add food (or let the app guess by time of day).
- **Theme** — **Light**, **Dark**, or **System**. The web defaults to the warm "oat" light theme.
- **Energy units** — display calories as **kcal** or **kJ** throughout the app.

> 🛠️ **How it works:** preferences are saved to your profile (the theme is per-device). Units,
> macro-target, energy-unit, and meal-category logic all live in core so both apps behave the same.

---

## 9. Reminders

Gentle nudges so you never forget to log.

**How to use it** — turn on **Reminders** in Settings and choose times for breakfast, lunch, dinner,
a daily recap, water nudges, and a weekly summary. Set **quiet hours** to silence everything
overnight. On mobile these arrive as notifications; on the web you'll see in-app reminders.

> 🛠️ **How it works:** reminder rules (times, quiet-hours, what's "due") are shared core logic;
> mobile schedules local notifications from them, while the web surfaces in-app banners.

---

## 10. Accounts, tiers & guest mode

**How to use it**

- **Sign up** with email/password (confirm via a short code) or **Google / Apple**.
- **Guest mode** lets you use the app with no signup — quick-add and the daily log. Create an
  account anytime to unlock **AI lookup, the meal-prep planner, history, recipes, custom foods, and
  goals**.

> 🛠️ **How it works:** entitlements (what each tier can use) are centralized, so the UI gates
> consistently and shows a friendly upsell instead of a dead end.

---

## 11. Your data & privacy

Your foods, logs, recipes, and water live in a **local SQLite database** — server-side for the
website, **on your device** for the mobile app. Every record is **scoped to your account**, so you
only ever see your own data. AI/barcode lookups send only the text/photo/barcode you provide to the
respective service. Cross-device sync isn't enabled yet, so each device keeps its own log.

> 🛠️ **How it works:** both apps implement one `StorageAdapter` contract over the same SQL schema;
> all queries filter by `user_id`. See the **[Architecture page](./architecture.html)** for details.

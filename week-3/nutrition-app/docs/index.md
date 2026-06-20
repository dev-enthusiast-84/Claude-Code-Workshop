---
title: NutriTrack — User Guide
layout: default
---

<a href="../../">← Workshop home</a>

# NutriTrack

**Track what you eat in seconds — on the web or your phone.** NutriTrack helps you log meals, hit a
daily calorie goal, balance your protein/carbs/fat, stay hydrated, and see your trends over time.
The same app is available as a **website** and a **mobile app**, and your experience is identical on
both.

> New here? Start with **[Getting started](./getting-started.html)** for a 2-minute tour.
> Want the full tour? See the **[Feature guide](./user-guide.html)**.

---

## What you can do

| | Feature | In one line |
|---|---------|-------------|
| 🍽️ | **Add food 4 ways** | Quick-add, describe it in words (AI), snap a photo (AI), or scan a barcode |
| 🎯 | **Daily dashboard** | A calorie-goal ring (green → amber → red) and a protein/carbs/fat bar |
| 🗂️ | **Meals** | Entries grouped into Breakfast, Lunch, Dinner, and Snack |
| 💧 | **Water tracking** | Log hydration toward a daily goal with one tap |
| 📈 | **History & insights** | 30-day trend charts, logging streaks, and week-over-week changes |
| 📦 | **Recipes** | Save a bundle of foods and log the whole meal in one tap |
| 🗓️ | **Meal-prep planner** | Plan a week and get a consolidated grocery list |
| ⚙️ | **Make it yours** | Units, macro targets, default meal, light/dark theme, kcal/kJ, reminders |
| 👤 | **Accounts** | Email/password or Google/Apple sign-in, plus a no-signup guest mode |

---

## Guides

- **[Getting started](./getting-started.html)** — install/open the app, the dashboard tour, your
  first log.
- **[Feature guide](./user-guide.html)** — every feature explained, with *how to use it* and a
  *how it works* note for the curious.
- **[Architecture](./architecture.html)** — for developers: monorepo layout, the shared
  `StorageAdapter` contract, the SQLite schema, and the web API.
- **[Release notes & decision log](./changelog.html)** — dated build history (for contributors).

---

## Two audiences, one guide

Each feature in the guide is written on two levels, so it's useful whether you're a **user** or a
**developer**:

- **How to use it** — plain-language steps for getting things done in the app.
- **🛠️ How it works** — a short technical note (where the logic lives, how data flows) for the
  technically curious.

---

## Is my data private?

Yes. NutriTrack stores your foods, logs, recipes, and water in a **local database** — server-side
for the website, and **on your device** for the mobile app. Accounts are **per-device**, and every
record is scoped to your user, so the app only ever shows you your own data. (Cross-device sync is
on the roadmap; until then each device keeps its own log.)

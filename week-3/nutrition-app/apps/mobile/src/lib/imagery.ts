/**
 * Tasteful food photography (Unsplash) used as remote `<Image>` sources across
 * the app. Centralized so URLs stay consistent and easy to swap. These are
 * stable Unsplash CDN URLs sized for thumbnails / heroes; no SDK or key needed.
 */
import type { MealCategory } from "@calorie/core";

const u = (id: string, w: number) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

/** Square thumbnail per meal category (used in the Health view's top foods etc). */
export const MEAL_PHOTOS: Record<MealCategory, string> = {
  breakfast: u("photo-1525351484163-7529414344d8", 160), // oats & berries
  lunch: u("photo-1512621776951-a57141f2eefd", 160), // fresh salad bowl
  dinner: u("photo-1467003909585-2f8a72700288", 160), // plated salmon
  snack: u("photo-1490474418585-ba9bad8fd0ea", 160), // fruit / nuts
};

/** A wide, cohesive hero photo for the auth / health header areas. */
export const HEALTH_HERO = u("photo-1490645935967-10de6ba17061", 800); // colorful healthy spread

/** A wide hero photo for the auth screens. */
export const AUTH_HERO = u("photo-1498837167922-ddd27525d352", 800); // market vegetables

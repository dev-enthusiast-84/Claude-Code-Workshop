import type { Food } from "./types";

/**
 * 24 common foods used to seed the database on first run.
 * Macros are approximate, per the serving described by `servingSize` / `baseGrams`.
 */
export const SEED_FOODS: Food[] = [
  { id: "chicken-breast", name: "Chicken Breast", servingSize: "100 g", baseGrams: 100, calories: 165, protein: 31, carbs: 0, fat: 3.6, isCustom: false },
  { id: "white-rice", name: "White Rice (cooked)", servingSize: "1 cup (158 g)", baseGrams: 158, calories: 205, protein: 4.3, carbs: 45, fat: 0.4, isCustom: false },
  { id: "brown-rice", name: "Brown Rice (cooked)", servingSize: "1 cup (195 g)", baseGrams: 195, calories: 216, protein: 5, carbs: 45, fat: 1.8, isCustom: false },
  { id: "egg", name: "Egg", servingSize: "1 large (50 g)", baseGrams: 50, calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8, isCustom: false },
  { id: "banana", name: "Banana", servingSize: "1 medium (118 g)", baseGrams: 118, calories: 105, protein: 1.3, carbs: 27, fat: 0.4, isCustom: false },
  { id: "apple", name: "Apple", servingSize: "1 medium (182 g)", baseGrams: 182, calories: 95, protein: 0.5, carbs: 25, fat: 0.3, isCustom: false },
  { id: "oatmeal", name: "Oatmeal (cooked)", servingSize: "1 cup (234 g)", baseGrams: 234, calories: 166, protein: 5.9, carbs: 28, fat: 3.6, isCustom: false },
  { id: "greek-yogurt", name: "Greek Yogurt (plain)", servingSize: "170 g", baseGrams: 170, calories: 100, protein: 17, carbs: 6, fat: 0.7, isCustom: false },
  { id: "almonds", name: "Almonds", servingSize: "1 oz (28 g)", baseGrams: 28, calories: 164, protein: 6, carbs: 6, fat: 14, isCustom: false },
  { id: "peanut-butter", name: "Peanut Butter", servingSize: "2 tbsp (32 g)", baseGrams: 32, calories: 188, protein: 8, carbs: 6, fat: 16, isCustom: false },
  { id: "salmon", name: "Salmon", servingSize: "100 g", baseGrams: 100, calories: 208, protein: 20, carbs: 0, fat: 13, isCustom: false },
  { id: "broccoli", name: "Broccoli", servingSize: "1 cup (91 g)", baseGrams: 91, calories: 31, protein: 2.5, carbs: 6, fat: 0.3, isCustom: false },
  { id: "sweet-potato", name: "Sweet Potato (baked)", servingSize: "1 medium (114 g)", baseGrams: 114, calories: 103, protein: 2.3, carbs: 24, fat: 0.2, isCustom: false },
  { id: "avocado", name: "Avocado", servingSize: "1/2 fruit (100 g)", baseGrams: 100, calories: 160, protein: 2, carbs: 9, fat: 15, isCustom: false },
  { id: "whole-wheat-bread", name: "Whole Wheat Bread", servingSize: "1 slice (43 g)", baseGrams: 43, calories: 110, protein: 4, carbs: 20, fat: 1.5, isCustom: false },
  { id: "milk", name: "Milk (2%)", servingSize: "1 cup (244 g)", baseGrams: 244, calories: 122, protein: 8, carbs: 12, fat: 4.8, isCustom: false },
  { id: "cheddar-cheese", name: "Cheddar Cheese", servingSize: "1 oz (28 g)", baseGrams: 28, calories: 113, protein: 7, carbs: 0.4, fat: 9, isCustom: false },
  { id: "ground-beef", name: "Ground Beef (85% lean)", servingSize: "100 g", baseGrams: 100, calories: 250, protein: 26, carbs: 0, fat: 15, isCustom: false },
  { id: "tofu", name: "Tofu (firm)", servingSize: "100 g", baseGrams: 100, calories: 144, protein: 17, carbs: 3, fat: 9, isCustom: false },
  { id: "black-beans", name: "Black Beans (cooked)", servingSize: "1 cup (172 g)", baseGrams: 172, calories: 227, protein: 15, carbs: 41, fat: 0.9, isCustom: false },
  { id: "pasta", name: "Pasta (cooked)", servingSize: "1 cup (140 g)", baseGrams: 140, calories: 220, protein: 8, carbs: 43, fat: 1.3, isCustom: false },
  { id: "orange", name: "Orange", servingSize: "1 medium (131 g)", baseGrams: 131, calories: 62, protein: 1.2, carbs: 15, fat: 0.2, isCustom: false },
  { id: "spinach", name: "Spinach (raw)", servingSize: "1 cup (30 g)", baseGrams: 30, calories: 7, protein: 0.9, carbs: 1.1, fat: 0.1, isCustom: false },
  { id: "tuna", name: "Tuna (canned in water)", servingSize: "100 g", baseGrams: 100, calories: 116, protein: 26, carbs: 0, fat: 1, isCustom: false },
];

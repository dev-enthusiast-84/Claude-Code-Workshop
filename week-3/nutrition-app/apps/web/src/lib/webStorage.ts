import type {
  AddEntryInput,
  AddMealPlanInput,
  DayMacroTotal,
  DayTotal,
  Food,
  HealthProfile,
  HealthySwap,
  LogEntry,
  MealPlanEntry,
  NewFoodInput,
  NewRecipeInput,
  PublicUser,
  Recipe,
  StorageAdapter,
  UpdateEntryPatch,
} from "@calorie/core";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body?.error
        ? `: ${body.error}`
        : body?.errors
          ? `: ${JSON.stringify(body.errors)}`
          : "";
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new Error(`Request failed (${res.status})${detail}`);
  }
  return (await res.json()) as T;
}

/**
 * StorageAdapter implementation for the web client. It speaks to the Next.js
 * Route Handlers over fetch using relative URLs, so the same UI code can run
 * against this adapter on web and against expo-sqlite on mobile.
 */
export const webStorage: StorageAdapter = {
  async listFoods(): Promise<Food[]> {
    return json<Food[]>(await fetch("/api/foods", { cache: "no-store" }));
  },

  async createFood(input: NewFoodInput): Promise<Food> {
    return json<Food>(
      await fetch("/api/foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
    );
  },

  async deleteFood(id: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/foods/${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
    );
  },

  async getLog(date: string): Promise<LogEntry[]> {
    return json<LogEntry[]>(
      await fetch(`/api/log?date=${encodeURIComponent(date)}`, {
        cache: "no-store",
      })
    );
  },

  async getEntriesInRange(from: string, to: string): Promise<LogEntry[]> {
    // Enumerate each day in the inclusive [from, to] range and read its log.
    // (The /api/log route is per-day; this keeps the adapter correct without a
    // new route. Web's health view reads via /api/health-profile, which uses
    // the single-query server getEntriesInRange.)
    const days: string[] = [];
    for (
      let d = new Date(`${from}T00:00:00Z`);
      d <= new Date(`${to}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1)
    ) {
      days.push(d.toISOString().slice(0, 10));
    }
    const logs = await Promise.all(days.map((date) => this.getLog(date)));
    return logs.flat();
  },

  async getSummary(from: string, to: string): Promise<DayTotal[]> {
    return json<DayTotal[]>(
      await fetch(
        `/api/log/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { cache: "no-store" }
      )
    );
  },

  async getMacroSummary(from: string, to: string): Promise<DayMacroTotal[]> {
    const { summary } = await json<{ summary: DayMacroTotal[] }>(
      await fetch(
        `/api/history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { cache: "no-store" }
      )
    );
    return summary;
  },

  async addEntry(input: AddEntryInput): Promise<LogEntry> {
    return json<LogEntry>(
      await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          food: input.food,
          unit: input.unit,
          amount: input.amount,
          date: input.date,
          category: input.category,
        }),
      })
    );
  },

  async updateEntry(
    entryId: string,
    patch: UpdateEntryPatch
  ): Promise<LogEntry> {
    return json<LogEntry>(
      await fetch(`/api/log/${encodeURIComponent(entryId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unit: patch.unit,
          amount: patch.amount,
          category: patch.category,
        }),
      })
    );
  },

  async removeEntry(entryId: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/log/${encodeURIComponent(entryId)}`, {
        method: "DELETE",
      })
    );
  },

  async clearDay(date: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/log?date=${encodeURIComponent(date)}`, {
        method: "DELETE",
      })
    );
  },

  async getMealPlan(from: string, to: string): Promise<MealPlanEntry[]> {
    return json<MealPlanEntry[]>(
      await fetch(
        `/api/meal-plan?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { cache: "no-store" }
      )
    );
  },

  async addMealPlanEntry(input: AddMealPlanInput): Promise<MealPlanEntry> {
    return json<MealPlanEntry>(
      await fetch("/api/meal-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
    );
  },

  async removeMealPlanEntry(planId: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/meal-plan/${encodeURIComponent(planId)}`, {
        method: "DELETE",
      })
    );
  },

  async clearMealPlan(from: string, to: string): Promise<void> {
    await json<unknown>(
      await fetch(
        `/api/meal-plan?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { method: "DELETE" }
      )
    );
  },

  async getCalorieGoal(): Promise<number> {
    const { goal } = await json<{ goal: number }>(
      await fetch("/api/goal", { cache: "no-store" })
    );
    return goal;
  },

  async setCalorieGoal(goal: number): Promise<number> {
    const res = await json<{ goal: number }>(
      await fetch("/api/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      })
    );
    return res.goal;
  },

  async getProfile(): Promise<PublicUser> {
    const { user } = await json<{ user: PublicUser }>(
      await fetch("/api/auth/me", { cache: "no-store" })
    );
    return user;
  },

  async updateProfile(patch): Promise<PublicUser> {
    const { user } = await json<{ user: PublicUser }>(
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      })
    );
    return user;
  },

  // --- Water (hydration log) --------------------------------------------

  async getWater(date: string): Promise<number> {
    const { total } = await json<{ total: number }>(
      await fetch(`/api/water?date=${encodeURIComponent(date)}`, {
        cache: "no-store",
      })
    );
    return total;
  },

  async addWater(date: string, ml: number): Promise<number> {
    const { total } = await json<{ total: number }>(
      await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, ml }),
      })
    );
    return total;
  },

  async clearWater(date: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/water?date=${encodeURIComponent(date)}`, {
        method: "DELETE",
      })
    );
  },

  // --- Recipes (saved multi-food bundles) -------------------------------

  async listRecipes(): Promise<Recipe[]> {
    return json<Recipe[]>(await fetch("/api/recipes", { cache: "no-store" }));
  },

  async createRecipe(input: NewRecipeInput): Promise<Recipe> {
    return json<Recipe>(
      await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
    );
  },

  async deleteRecipe(id: string): Promise<void> {
    await json<unknown>(
      await fetch(`/api/recipes/${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
    );
  },
};

// ---------------------------------------------------------------------------
// Health insights (web-only extras, not part of StorageAdapter)
// ---------------------------------------------------------------------------

/** Fetch the weekly health profile for the signed-in user. */
export async function getHealthProfile(): Promise<HealthProfile> {
  return json<HealthProfile>(
    await fetch("/api/health-profile", { cache: "no-store" })
  );
}

/** Ask for AI-suggested healthier swaps based on a health profile. Premium-only. */
export async function getHealthyAlternatives(
  profile: HealthProfile
): Promise<HealthySwap[]> {
  const { suggestions } = await json<{ suggestions: HealthySwap[] }>(
    await fetch("/api/health/alternatives", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    })
  );
  return suggestions;
}

import { NextResponse } from "next/server";
import type { Food, NewRecipeInput, RecipeItem } from "@calorie/core";
import { normalizeFood, validateFood, validateRecipe } from "@calorie/core";
import { createRecipe, listRecipes } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Guard against pathologically large recipe payloads.
const MAX_RECIPE_ITEMS = 100;

export function GET() {
  const auth = requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json(listRecipes(auth.userId));
}

export async function POST(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: Partial<NewRecipeInput>;
  try {
    body = (await request.json()) as Partial<NewRecipeInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length > MAX_RECIPE_ITEMS) {
    return NextResponse.json(
      { error: `A recipe can have at most ${MAX_RECIPE_ITEMS} items.` },
      { status: 400 }
    );
  }

  // Validate + normalize each nested food before persisting. The store assigns
  // ids, but recipe items snapshot an existing Food, so preserve id/isCustom.
  const items: RecipeItem[] = [];
  for (const item of rawItems) {
    const food = (item as Partial<RecipeItem>)?.food as Partial<Food> | undefined;
    if (!food) {
      return NextResponse.json(
        { error: "Each recipe item must include a food." },
        { status: 400 }
      );
    }
    const check = validateFood(food);
    if (!check.ok) {
      return NextResponse.json(
        { error: "A recipe item has an invalid food." },
        { status: 400 }
      );
    }
    const normalized = normalizeFood(food);
    items.push({
      food: {
        ...normalized,
        id: String(food.id ?? ""),
        isCustom: Boolean(food.isCustom),
      },
      servings: Number((item as Partial<RecipeItem>)?.servings),
    });
  }

  const input: NewRecipeInput = {
    name: body.name ?? "",
    items,
  };
  const check = validateRecipe(input);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const recipe = createRecipe(auth.userId, input);
  return NextResponse.json(recipe, { status: 201 });
}

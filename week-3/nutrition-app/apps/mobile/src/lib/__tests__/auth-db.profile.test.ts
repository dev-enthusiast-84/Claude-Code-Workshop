/**
 * auth-db profile mapping for the newer columns: macro targets and default meal
 * category. Drives the columns through nativeStorage.updateProfile (which writes
 * them) and asserts mapUser / toPublicUser surface them on read.
 */
jest.mock("../db");

import { toPublicUser } from "../auth-db";
import { nativeStorage } from "../nativeStorage";
import { continueAsGuest, logout } from "../authStore";
import { __resetDb } from "../dbTestUtils";

beforeEach(async () => {
  __resetDb();
  await logout();
  await continueAsGuest();
});

describe("macro targets + default meal mapping", () => {
  it("maps custom macro targets and a default meal category", async () => {
    const updated = await nativeStorage.updateProfile!({
      proteinTargetG: 150,
      carbsTargetG: 200,
      fatTargetG: 60,
      defaultMealCategory: "lunch",
    });
    expect(updated.proteinTargetG).toBe(150);
    expect(updated.carbsTargetG).toBe(200);
    expect(updated.fatTargetG).toBe(60);
    expect(updated.defaultMealCategory).toBe("lunch");

    // Re-read confirms persistence + mapping.
    const reread = await nativeStorage.getProfile!();
    expect(reread.proteinTargetG).toBe(150);
    expect(reread.defaultMealCategory).toBe("lunch");
  });

  it("clears macro targets / default meal when zero / falsy is supplied", async () => {
    await nativeStorage.updateProfile!({
      proteinTargetG: 150,
      defaultMealCategory: "dinner",
    });
    const cleared = await nativeStorage.updateProfile!({
      proteinTargetG: 0,
      defaultMealCategory: null,
    });
    expect(cleared.proteinTargetG).toBeUndefined();
    expect(cleared.defaultMealCategory).toBeUndefined();
  });

  it("maps energy unit + water goal and falls back to defaults", async () => {
    const updated = await nativeStorage.updateProfile!({
      energyUnit: "kJ",
      waterGoalMl: 2500,
    });
    expect(updated.energyUnit).toBe("kJ");
    expect(updated.waterGoalMl).toBe(2500);

    // A fresh guest defaults energyUnit to kcal and leaves water goal unset.
    await logout();
    await continueAsGuest();
    const fresh = await nativeStorage.getProfile!();
    expect(fresh.energyUnit).toBe("kcal");
    expect(fresh.waterGoalMl).toBeUndefined();
  });

  it("toPublicUser carries the new fields through", async () => {
    const user = await nativeStorage.updateProfile!({ proteinTargetG: 120 });
    // Round-trip a full User via toPublicUser on the storage result is already
    // public; assert the explicit projection keeps the new keys.
    const pub = toPublicUser({
      ...user,
      // ensure the optional fields are present on the source object
      proteinTargetG: 120,
    });
    expect(pub.proteinTargetG).toBe(120);
  });
});

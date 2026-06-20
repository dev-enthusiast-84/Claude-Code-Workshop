import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards the unified, green-forward semantic palette. The whole UI derives its
 * colors from these CSS variables (channel-only RGB) and a handful of shared
 * primitives, so asserting the token VALUES + that primary/active states use
 * the `brand` token keeps the system coherent (no stray blue tab / red CTA).
 */

const root = resolve(__dirname, "..", "..");

function read(rel: string) {
  return readFileSync(resolve(root, rel), "utf8");
}

describe("semantic color palette", () => {
  const css = read("src/app/globals.css");

  /** Pulls the `R G B` channels for `--c-<name>` out of the `.light` block. */
  function lightToken(name: string): [number, number, number] {
    const light = css.slice(css.indexOf(".light {"));
    const re = new RegExp(`--c-${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+)`);
    const m = light.match(re);
    if (!m) throw new Error(`token --c-${name} not found in .light`);
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }

  it("defines all key semantic tokens in :root and .light", () => {
    const required = [
      "canvas",
      "surface",
      "surface-2",
      "surface-hover",
      "border",
      "border-strong",
      "fg",
      "fg-muted",
      "fg-subtle",
      "brand",
      "brand-fg",
      "brand-muted",
      "success",
      "success-fg",
      "warning",
      "warning-fg",
      "danger",
      "danger-fg",
      "danger-muted",
      "info",
      "ring",
      "protein",
      "carbs",
      "fat",
    ];
    for (const name of required) {
      // Two declarations expected: dark (`:root, .dark`) + `.light`.
      const count = css.match(new RegExp(`--c-${name}:`, "g"))?.length ?? 0;
      expect(count, `--c-${name} should be defined twice`).toBeGreaterThanOrEqual(2);
    }
  });

  it("uses the brand GREEN as the single primary hue (green-forward)", () => {
    expect(lightToken("brand")).toEqual([21, 102, 60]); // #15663C
    const [r, g, b] = lightToken("brand");
    // Green must dominate the brand color.
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });

  it("ties ring + info to the brand token (no competing accents)", () => {
    expect(lightToken("ring")).toEqual(lightToken("brand"));
    expect(lightToken("info")).toEqual(lightToken("brand"));
  });

  it("reserves red strictly for danger (and the fat macro)", () => {
    const danger = lightToken("danger");
    expect(danger).toEqual([179, 38, 30]); // #B3261E
    const [r, g, b] = danger;
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
    // Macro accents stay distinct: protein=green, carbs=gold, fat=red.
    expect(lightToken("protein")).toEqual(lightToken("brand"));
    expect(lightToken("fat")).toEqual(danger);
    expect(lightToken("carbs")).not.toEqual(lightToken("protein"));
  });
});

describe("primary actions + active states use the brand token", () => {
  it("Button primary variant is bg-brand (not bg-danger)", () => {
    const btn = read("src/components/ui/Button.tsx");
    const primaryLine = btn
      .split("\n")
      .find((l) => l.includes("bg-brand text-white"));
    expect(primaryLine, "primary should be solid brand green").toBeTruthy();
    expect(btn).not.toContain("bg-danger text-white");
  });

  it("Tabs active state is bg-brand", () => {
    const tabs = read("src/components/ui/Tabs.tsx");
    expect(tabs).toContain("bg-brand text-white");
  });

  it("leaves no hardcoded blue/red/sky utility classes in components", () => {
    const files = [
      "src/components/ui/Button.tsx",
      "src/components/ui/Tabs.tsx",
      "src/components/auth/AuthScreen.tsx",
      "src/components/CalorieSummary.tsx",
      "src/components/Header.tsx",
      "src/components/CategorySelector.tsx",
    ];
    const banned = /(bg|text|border|ring)-(blue|sky|red|rose|navy|indigo|cyan)-\d/;
    for (const f of files) {
      expect(banned.test(read(f)), `${f} has a hardcoded accent class`).toBe(false);
    }
  });
});

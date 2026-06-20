import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// next/font/google returns objects with className/variable at build time.
vi.mock("next/font/google", () => ({
  Montserrat: () => ({ variable: "--font-display", className: "display" }),
  Open_Sans: () => ({ variable: "--font-sans", className: "body" }),
}));

// globals.css is a side-effect import with no runtime meaning under vitest.
vi.mock("@/app/globals.css", () => ({}), { virtual: true } as never);

// RootLayout reads the per-request CSP nonce via next/headers; outside a Next
// request scope `headers()` throws, so stub it with a minimal header bag.
vi.mock("next/headers", () => ({
  headers: () => new Headers({ "x-nonce": "test-nonce" }),
}));

import RootLayout, { metadata, viewport } from "@/app/layout";

describe("RootLayout", () => {
  it("exposes metadata and viewport", () => {
    expect(metadata.title).toContain("NutriTrack");
    expect(metadata.applicationName).toBe("NutriTrack");
    expect(viewport.themeColor).toBe("#f4f2ec");
  });

  it("renders html/body with the theme script and children", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>app</p>
      </RootLayout>
    );
    expect(html).toContain("<html");
    expect(html).toContain("nutritrack-theme"); // ThemeScript inline JS
    expect(html).toContain("app");
    expect(html).toContain("--font-sans");
  });
});

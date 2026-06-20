# End-to-end tests (Playwright)

These specs drive the real app in a browser.

## One-time setup

Playwright browsers are **not** bundled — install them once before the first run:

```bash
npx playwright install
```

(Or `npx playwright install chromium` for just the browser these specs use.)

## Running

```bash
yarn e2e
```

`playwright.config.ts` starts the dev server automatically via
`webServer: { command: "yarn dev", url: "http://localhost:3000", reuseExistingServer: true }`,
so a server you already have running on port 3000 will be reused.

## Notes

- `account-flow.spec.ts` reads the on-screen **dev verification code**, which is
  only shown when `NODE_ENV !== "production"` (the default for `yarn dev`).
- Specs use resilient role/text selectors (`getByRole`, `getByText`) rather than
  CSS classes.
- The app writes to `data/calorie.db`. To isolate e2e runs, start the dev server
  with a throwaway DB: `CALORIE_DB_PATH=$(mktemp -d)/e2e.db yarn dev`.

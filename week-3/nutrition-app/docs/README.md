---
title: Publishing this site
layout: default
---

# Publishing the docs site

[← Back to home](./index.html)

This `docs/` folder is a **Jekyll** site (Cayman remote theme) that publishes the project
docs to **GitHub Pages** — a user-facing **[Feature guide](./user-guide.html)** +
**[Getting started](./getting-started.html)**, the **[Architecture](./architecture.html)** page for
developers, and the **[Release notes & decision log](./changelog.html)**. There are two supported
ways to enable it; pick **one**.

## Option 1 — Deploy from a branch (`main` → `/docs`)

The standard "no-workflow" setup: in the repository, go to **Settings → Pages**, set
**Source** to *Deploy from a branch*, then choose branch **`main`** and folder **`/docs`**.
GitHub builds the Jekyll site from this folder automatically on every push.

## Option 2 — GitHub Actions

For the modern flow, go to **Settings → Pages** and set **Source** to *GitHub Actions*.
The workflow at [`.github/workflows/pages.yml`](https://github.com/) builds the Jekyll
site from `./docs` and deploys it on every push to `main` (and on manual
`workflow_dispatch`). It requests the required `pages: write` and `id-token: write`
permissions and uses the official `configure-pages` → `jekyll-build-pages` →
`upload-pages-artifact` → `deploy-pages` action chain.

> Use only one source at a time. If you switch to *GitHub Actions*, the branch-based build
> is disabled, and vice-versa.

## Adding a new decision log

1. Create `docs/YYYY-MM-DD-slug.md`.
2. Add Jekyll front matter at the top:

   ```yaml
   ---
   title: YYYY-MM-DD — Short description
   layout: default
   ---
   ```

3. Add a bullet linking to its generated page under the **Decision log** section in
   [`index.md`](./index.html#decision-log), e.g. `./YYYY-MM-DD-slug.html`.

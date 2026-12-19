# Deployment Specification — GraveKeeper

This document defines the production build, base-path resolution, CI/CD automation, and public hosting specification for **GraveKeeper**.

---

## 1. Overview & Hosting Strategy

GraveKeeper is a 100% static client-side web application (Vite + Phaser 3 + Preact + `vite-plugin-pwa`) with no server-side runtime or database. Running `npm run build` compiles TypeScript and bundles the game into the static `dist/` directory, which can be served from any static HTTPS host.

### 1.1 Primary Hosting Target: GitHub Pages

- **Primary Target:** GitHub Pages deployed via official GitHub Actions.
- **Repository:** `https://github.com/11michi11/GraveKeeper` (default branch: `main`).
- **Default Public URL:** `https://11michi11.github.io/GraveKeeper/`
- **Cost & Tier Limits:**
  - **Public repository:** **$0 / free** (GitHub Pages + unlimited standard GitHub Actions minutes).
  - **Private repository:** GitHub Pages requires a paid GitHub plan (Pro, Team, or Enterprise). Standard GitHub Actions includes 2,000 free minutes/month on the Free plan.
  - **GitHub Pages soft quotas:** 1 GB published site size, 100 GB bandwidth/month, 10 deployments/hour, automatic free HTTPS/TLS (required for PWA service worker registration).
  - **Optional cost:** Custom domain registration (~$10–$15/year) if a root domain is desired instead of `*.github.io/GraveKeeper/`.

### 1.2 Supported Hosting Alternatives

Because the build output is pure static files with a configurable base path, the same codebase can also be deployed without code changes to:

| Platform | Base Path | Free Tier w/ Private Repo | CI/CD Mechanism | Best Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **GitHub Pages** *(primary)* | `/<repo-name>/` (or `/` w/ custom domain) | No (public repos only on Free plan) | `.github/workflows/deploy.yml` | Zero-account-overhead hosting alongside source repo |
| **Cloudflare Pages** | `/` | Yes | Built-in GitHub integration (`npm run build` -> `dist`) | Fast global CDN, free private-repo deploys |
| **Netlify / Vercel** | `/` | Yes | Built-in GitHub integration (`npm run build` -> `dist`) | Preview URLs per PR, root domain by default |
| **itch.io** | `./` or subpath | N/A (zip upload) | Manual zip upload of `dist/` or `butler` CLI | Indie game distribution & discovery |

---

## 2. Base Path & Asset Resolution Architecture

GitHub Pages serves project repositories under a URL subpath (`https://<user>.github.io/<repo-name>/`) rather than the domain root (`/`). Every bundled script, PWA manifest/service worker, and runtime Phaser asset request must respect this base path while continuing to work seamlessly at `/` on `localhost`.

### 2.1 Environment-Driven Vite `base` Configuration

`vite.config.ts` must configure Vite's `base` option dynamically using `loadEnv(mode, '.', 'VITE_')` from Vite (avoiding any `@types/node` / `process.env` requirement during `tsc --noEmit`):

- **Input variable:** `VITE_BASE_PATH` (optional).
- **Normalization (`normalizeBasePath`):**
  - Undefined, empty string, whitespace-only, or `'/'` -> `'/'`.
  - Any non-empty path (e.g. `GraveKeeper`, `/GraveKeeper`, `/GraveKeeper/`, `///GraveKeeper///`) -> normalized to a single leading and trailing slash: `'/GraveKeeper/'`.
- **Behavior Matrix:**

| Environment | `VITE_BASE_PATH` | Resolved `base` | App URL | Resolved Asset URL Example |
| :--- | :--- | :--- | :--- | :--- |
| Local dev (`npm run dev`) | *(unset)* | `'/'` | `http://localhost:5173/` | `/assets/tiles/tile_dirt_0.png` |
| Local preview (`npm run preview`) | *(unset)* | `'/'` | `http://localhost:4173/` | `/assets/tiles/tile_dirt_0.png` |
| GitHub Pages (project site) | `/GraveKeeper` (from `configure-pages`) | `'/GraveKeeper/'` | `https://11michi11.github.io/GraveKeeper/` | `/GraveKeeper/assets/tiles/tile_dirt_0.png` |
| GitHub Pages (custom domain) | `""` (from `configure-pages`) | `'/'` | `https://example.com/` | `/assets/tiles/tile_dirt_0.png` |
| Cloudflare / Netlify / Vercel | *(unset)* | `'/'` | `https://gravekeeper.pages.dev/` | `/assets/tiles/tile_dirt_0.png` |

### 2.2 Centralized Runtime Asset URL Resolution

1. **Vite Client Ambient Types (`src/vite-env.d.ts`):**
   - Must include `/// <reference types="vite/client" />` so `import.meta.env.BASE_URL` is strictly typed under `tsconfig.json`.
2. **URL Helper Module (`src/game/assetUrl.ts`):**
   - Exports `normalizeBasePath(rawBase?: string): string` — shared by `vite.config.ts` and unit tests.
   - Exports `resolveAssetUrl(relativePath: string, baseUrl?: string): string` — strips any leading slashes from `relativePath` and joins it cleanly onto `normalizeBasePath(baseUrl ?? import.meta.env?.BASE_URL)`.
3. **Phaser Preloader Contract (`src/game/scenes/PreloadScene.ts`):**
   - Must **never** pass hardcoded root-absolute `'/assets/...'` strings directly to `this.load.image` or `this.load.spritesheet`.
   - All single tile textures, wall autotile spritesheets, static sprites, and animated character spritesheets must pass relative paths (`assets/tiles/...`, `assets/sprites/...`) through `resolveAssetUrl(...)`.

### 2.3 PWA (`vite-plugin-pwa`) Subpath Behavior

- `vite-plugin-pwa` automatically derives `start_url`, `scope`, `<link rel="manifest">`, and `registerSW.js` paths from Vite's configured `base`.
- Explicitly passing `base` ensures the generated `dist/manifest.webmanifest` and `dist/sw.js` stay scoped to `/GraveKeeper/` on GitHub Pages and `/` on `localhost` or custom domains.
- Service workers require a secure context (`https://` or `localhost`); GitHub Pages provides HTTPS automatically.

---

## 3. CI/CD Pipeline (GitHub Actions)

Deployment is fully automated using GitHub's official first-party Pages actions — no third-party deploy packages (`gh-pages`), no orphan deploy branch, and no personal access tokens are required.

```mermaid
flowchart LR
    Trigger["Push to main\nor workflow_dispatch"] --> Checkout["actions/checkout@v4"]
    Checkout --> SetupNode["actions/setup-node@v4\n(Node 22 + npm cache)"]
    SetupNode --> Install["npm ci"]
    Install --> Test["npm test\n(Vitest)"]
    Test --> ConfigPages["actions/configure-pages@v5\n(outputs base_path)"]
    ConfigPages --> Build["npm run build\n(VITE_BASE_PATH=base_path)"]
    Build --> Upload["actions/upload-pages-artifact@v3\n(path: dist)"]
    Upload --> Deploy["actions/deploy-pages@v4\n(environment: github-pages)"]
```

### 3.1 Workflow File Contract (`.github/workflows/deploy.yml`)

- **Name:** `Deploy to GitHub Pages`
- **Triggers:**
  - `push` on branch `main`
  - `workflow_dispatch` (allows manual deploys from the GitHub Actions UI)
- **Permissions (least privilege):**
  - `contents: read`
  - `pages: write`
  - `id-token: write`
- **Concurrency:**
  - `group: pages`
  - `cancel-in-progress: false` (never interrupt an in-flight deployment)
- **Job 1 — `build` (`ubuntu-latest`):**
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` with `node-version: 22` and `cache: npm`
  3. `npm ci`
  4. `npm test` (blocks broken builds from reaching production)
  5. `actions/configure-pages@v5` (`id: pages`) — automatically resolves `steps.pages.outputs.base_path` (e.g. `/GraveKeeper` for project Pages, or `""` for a custom domain)
  6. `npm run build` with `VITE_BASE_PATH: ${{ steps.pages.outputs.base_path }}` (also runs `tsc --noEmit` before `vite build`)
  7. `actions/upload-pages-artifact@v3` with `path: dist` (artifact upload bypasses Jekyll automatically)
- **Job 2 — `deploy` (`ubuntu-latest`, `needs: build`):**
  - `environment`: `name: github-pages`, `url: ${{ steps.deployment.outputs.page_url }}`
  - Runs `actions/deploy-pages@v4` (`id: deployment`)

---

## 4. Step-by-Step Guide: Making GraveKeeper Public on GitHub Pages

Once the repository code changes in Sections 2 and 3 are pushed, complete these one-time GitHub repository settings to publish the game publicly:

### Step 1 — Ensure Repository Visibility Allows GitHub Pages
1. Open `https://github.com/11michi11/GraveKeeper` in your browser.
2. Check whether the repository is **Public** or **Private** (top-left badge next to the repo name).
3. If it is **Private** and you are on a free GitHub account:
   - Go to **Settings → General → Danger Zone → Change repository visibility → Change to public**.
   - *(If you prefer to keep the source code private at $0 cost, deploy via Cloudflare Pages, Netlify, or Vercel instead — see Section 1.2.)*

### Step 2 — Enable GitHub Pages with GitHub Actions
1. Go to **Settings → Pages** (left sidebar under *Code and automation*).
2. Under **Build and deployment → Source**, change the dropdown from *Deploy from a branch* to **GitHub Actions**.
3. *(Optional)* Verify **Enforce HTTPS** is enabled once the first deployment finishes.

### Step 3 — Confirm GitHub Actions Are Enabled
1. Go to **Settings → Actions → General**.
2. Confirm **Actions permissions** is set to **Allow all actions and reusable workflows** (or allows GitHub-owned actions).

### Step 4 — Commit and Push to `main`
Push the deployment config and workflow file to `origin/main`:
```powershell
git add DEPLOYMENT_SPEC.md vite.config.ts src/vite-env.d.ts src/game/assetUrl.ts src/game/scenes/PreloadScene.ts tests/assetUrl.test.ts .github/workflows/deploy.yml
git commit -m "Add GitHub Pages deployment spec, base-path support, and Actions workflow"
git push origin main
```

### Step 5 — Monitor the First Deployment
1. Open the **Actions** tab in your GitHub repository.
2. Click the **Deploy to GitHub Pages** workflow run triggered by your push.
3. Wait for both the `build` and `deploy` jobs to turn green (~1–2 minutes).
4. The live URL will appear directly under the `deploy` job summary (`https://11michi11.github.io/GraveKeeper/`).

### Step 6 — Verify the Live Game
1. Open `https://11michi11.github.io/GraveKeeper/` in a desktop browser and on mobile.
2. Open Browser DevTools → **Network** tab and reload:
   - Confirm all JS/CSS bundles and all `/GraveKeeper/assets/tiles/*.png` and `/GraveKeeper/assets/sprites/*.png` requests return **HTTP 200** (zero 404s).
3. Open **Console**:
   - Confirm no `[PreloadScene] Failed to load asset` warnings appear.
4. Open **Application → Manifest & Service Workers**:
   - Confirm `manifest.webmanifest` loads and the service worker registers under scope `/GraveKeeper/`.

### Step 7 — Optional: Attach a Custom Domain Later
1. Point your domain's DNS records to GitHub Pages (per GitHub's custom domain docs).
2. Enter the domain in **Settings → Pages → Custom domain** and enable **Enforce HTTPS**.
3. Re-run the **Deploy to GitHub Pages** workflow (via **Actions → Run workflow**). `actions/configure-pages@v5` will automatically emit an empty `base_path`, switching the build back to `'/'` with no code changes needed.

---

## 5. Local Verification & Testing Requirements

Before pushing deployment changes, verify all three modes locally:

1. **Unit tests & TypeScript check:**
   ```powershell
   npm test
   npm run typecheck
   ```
   - `tests/assetUrl.test.ts` must verify `normalizeBasePath` (default `/`, single/multiple slashes, whitespace, nested paths) and `resolveAssetUrl` (root base, subpath base, with/without leading slash).

2. **Default root build (`localhost` / root host):**
   ```powershell
   npm run build
   ```
   - Verify `dist/index.html` references `/assets/...`, `/manifest.webmanifest`, and `/registerSW.js`.
   - Verify `dist/manifest.webmanifest` has `"start_url":"/"` and `"scope":"/"`.

3. **Simulated GitHub Pages subpath build:**
   ```powershell
   $env:VITE_BASE_PATH = "/GraveKeeper"
   npm run build
   Remove-Item Env:VITE_BASE_PATH
   ```
   - Verify `dist/index.html` references `/GraveKeeper/assets/...`, `/GraveKeeper/manifest.webmanifest`, and `/GraveKeeper/registerSW.js`.
   - Verify `dist/manifest.webmanifest` has `"start_url":"/GraveKeeper/"` and `"scope":"/GraveKeeper/"`.
   - Optionally inspect interactively with `npm run preview` (with `$env:VITE_BASE_PATH = "/GraveKeeper"` set) at `http://localhost:4173/GraveKeeper/`.

---

## 6. Troubleshooting & Rollback

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| **404 on sprites/tiles on GitHub Pages** | Asset loaded with hardcoded `'/assets/...'` instead of `resolveAssetUrl(...)` | Route the URL through `resolveAssetUrl` in `src/game/assetUrl.ts` |
| **Workflow fails with `HttpError: Not Found` or `Get Pages site failed`** | GitHub Pages is not enabled or Source is still set to *Deploy from a branch* | Complete Step 2 (**Settings → Pages → Source: GitHub Actions**) and re-run the workflow |
| **Pages settings locked / requires upgrade** | Repository is Private on a Free GitHub account | Make the repository Public (Step 1) or host on Cloudflare Pages / Netlify / Vercel |
| **Players see an older version after deploy** | PWA service worker (`autoUpdate`) caches assets until next reload | Hard-refresh once or unregister the service worker in DevTools → Application |
| **Need to roll back a bad release** | Regression pushed to `main` | `git revert <commit>` and push to `main`; GitHub Actions automatically rebuilds and redeploys |

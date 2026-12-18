# Local Development Setup — GraveKeeper

This guide explains how to set up and verify a local development environment for **GraveKeeper**.

---

## 1. Prerequisites

- **Node.js (LTS):** v20+ recommended (project verified on **Node.js v26.15.1** / **npm 11.21.3**).
- **Git:** Any recent version.
- **Browser:** Modern Chromium (Chrome / Edge), Firefox, or Safari for testing desktop and mobile landscape viewports.

### Installing Node.js (Windows)
If Node.js is not yet installed:
```powershell
winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
```
After installation, open a **new** terminal (or restart your IDE) so `C:\Program Files\nodejs` is picked up on `PATH`.

To refresh `PATH` inside an already-open PowerShell window without restarting:
```powershell
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
```

---

## 2. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd GraveKeeper
npm install
```

*(On Windows PowerShell with restricted script execution policy, run `npm.cmd install` instead—see Section 4 below.)*

---

## 3. Available Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server with `--host` (binds to localhost and your LAN IP for testing on phones/tablets). |
| `npm run typecheck` | Runs strict TypeScript compiler checks (`tsc --noEmit`). |
| `npm test` | Runs the **Vitest** unit test suite once (`vitest run`). |
| `npm run test:watch` | Runs Vitest in interactive watch mode during development. |
| `npm run build` | Runs `tsc --noEmit` followed by `vite build` (outputs production bundle + PWA service worker to `dist/`). |
| `npm run preview` | Serves the production `dist/` build locally (`vite preview --host`). |

### Verifying Your Setup
Run all three verification checks to confirm everything works cleanly:
```bash
npm run typecheck
npm test
npm run build
```

---

## 4. Windows PowerShell Notes

Windows PowerShell's default execution policy often blocks `npm.ps1` with:
> `File C:\Program Files\nodejs\npm.ps1 cannot be loaded because running scripts is disabled on this system.`

You have two options:
1. **Use `npm.cmd` directly (no system change required):**
   ```powershell
   npm.cmd install
   npm.cmd run dev
   npm.cmd test
   npm.cmd run build
   ```
2. **Allow local/signed scripts for your Windows user account:**
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```

---

## 5. Testing Desktop & Mobile Landscape Locally

### Desktop
1. Run `npm run dev` (or `npm.cmd run dev`) and open the `Local:` URL printed by Vite (typically `http://localhost:5173`).
2. Click **New Run** and test `WASD` / Arrow movement, mouse aim, and clicking squares/stations during Day.

### Mobile Emulation (Browser DevTools)
1. Open DevTools (`F12`) → toggle **Device Toolbar** (`Ctrl+Shift+M`).
2. Switch to a mobile preset (e.g., iPhone / Pixel):
   - In **Portrait**, verify the **"Rotate Device to Landscape"** overlay appears and pauses gameplay.
   - Rotate to **Landscape** to test touch controls (floating Left Move Stick, Right Aim/Fire Stick during Night, and tapping squares during Day).

### Real Phone / Tablet (Same Wi-Fi)
Because `npm run dev` runs Vite with `--host`, Vite prints a `Network:` URL (e.g. `http://192.168.x.x:5173`). Open that URL on your phone's browser to test real multi-touch dual sticks and safe-area insets.

---

## 6. Project Structure & Assets

```text
GraveKeeper/
├── public/
│   └── assets/
│       └── sprites/         # Preloaded 2x hi-res transparent dark gothic PNG sprites
├── src/
│   ├── main.ts              # Mounts Phaser 3 canvas (#game-root) + Preact UI (#ui-root)
│   ├── bridge/              # Typed Event Bus, HUD snapshot store & UI command intents
│   ├── data/                # Static configs (sections, weapons, skills, enemies, defenses, 96x96 map)
│   ├── game/
│   │   ├── assets/          # 128x128 hi-res organic terrain texture generator
│   │   ├── core/            # Pure TypeScript simulation rules & tile collision (Vitest-tested)
│   │   ├── map/             # Chunked WebGL-safe terrain & landmark/station renderer
│   │   ├── scenes/          # BootScene, PreloadScene, GameplayScene
│   │   ├── entities/        # Entities (Milestone 4+)
│   │   └── systems/         # Combat, spawning, skills, defenses, audio (Milestone 4+)
│   ├── input/               # InputManager (Desktop, Mobile Dual-Stick, Gamepad) + pure inputMath
│   ├── storage/             # SaveManager & versioned localStorage schemas (Milestone 7)
│   └── ui/                  # Preact HUD, Title Screen, Landscape Lock, Dialogs & CSS
├── tests/                   # Vitest unit tests
├── *.md                     # Spec-Driven Development documents (see README.md)
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 7. Multi-Account GitHub Setup (Optional)

If your machine is globally authenticated to a work GitHub account and you want to push this repository to a **personal** GitHub account without altering global Git settings:

```powershell
git config --local user.name "<Personal Name>"
git config --local user.email "<personal-email-or-github-noreply>"
git config --local credential.https://github.com.useHttpPath true
git remote add origin https://<personal-username>@github.com/<personal-username>/GraveKeeper.git
git push -u origin main
```

---

## 8. Troubleshooting

- **`node` or `npm.cmd` not recognized:** Restart your terminal/IDE after installing Node.js, or prepend `C:\Program Files\nodejs` to `$env:PATH`.
- **Vitest fails with `ReferenceError: window is not defined`:** Vitest runs in the `node` environment by design to enforce decoupling. Keep pure logic modules free of `phaser` and DOM imports (e.g., place pure math in `src/game/core/` or `src/input/inputMath.ts`).
- **Stale PWA cache when testing production `preview`:** Unregister the service worker in Browser DevTools → **Application → Service Workers** and hard-reload (`Ctrl+Shift+R`).

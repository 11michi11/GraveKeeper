# GraveKeeper

**GraveKeeper** is a single-player, browser-based top-down twin-stick gothic action shooter built for both **desktop** and **mobile (landscape)** browsers.

- **By Day (`08:00–22:00`):** Manage a growing gothic graveyard around a central Chapel. Perform funerals on grave plots to earn **Gold** and **Faith**, upgrade firearms and tools, learn Martial and Spirit skills, consecrate graves, and place durable traps and lanterns in graveyard alleys.
- **By Night:** Survive staggered waves of undead rising from every unconsecrated grave using continuous-fire gothic firearms, a customizable 4-slot skill bar with tactical pause-to-aim spells, and alley chokepoint defenses.
- **Core Tension:** Funerals are your sole source of Gold, but every unconsecrated grave permanently increases nighttime zombie waves and accelerates progression into deadlier graveyard zones.

---

## Tech Stack Overview

- **Engine & Rendering:** TypeScript + Vite + **Phaser 3** (`64×64` logical world squares backed by purpose-made `128×128 px` 2× hi-res Victorian dark-gothic PNG assets in `public/assets/tiles/` & `public/assets/sprites/` — zero procedural terrain textures in production; see **[ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)**)
- **HUD & Dialogs:** **Preact + CSS** overlay communicating with Phaser through a typed state/intent bridge
- **Testing & Packaging:** **Vitest** (unit tests for pure core logic) + **`vite-plugin-pwa`** (offline & mobile fullscreen PWA)

For full local installation, scripts, Windows PowerShell tips, and mobile testing instructions, see **[DEV_SETUP.md](DEV_SETUP.md)**.

---

## Spec-Driven Development

This project is developed strictly through **Spec-Driven Development (SDD)**. The Markdown specification files in the repository root are the **single source of truth** for architecture, gameplay mechanics, UX/controls, balance data, and implementation milestones.

### Specification Index

| Document | Purpose |
| :--- | :--- |
| **[TECHNICAL_SPEC.md](TECHNICAL_SPEC.md)** | Tech stack, system architecture, Preact ↔ Phaser separation, rendering & persistence rules. |
| **[ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)** | Master dark-fantasy Victorian gothic hi-bit pixel-art style anchor, figure-ground readability, lighting/shadow rules, 4×4 spritesheet contracts, Zone visual progression, and complete PNG asset manifest. |
| **[GAME_DESIGN_SPEC.md](GAME_DESIGN_SPEC.md)** | Core Day/Night loop, economy split (Gold/Faith/Relics), combat, skills, defenses, enemies, and MVP scope. |
| **[UI_AND_CONTROLS_SPEC.md](UI_AND_CONTROLS_SPEC.md)** | Visual direction, landscape enforcement, HUD layout, dual-stick & desktop controls, Tile Action Picker, Pause-to-Aim UX, and bridge contract. |
| **[DATA_AND_BALANCE_SPEC.md](DATA_AND_BALANCE_SPEC.md)** | Hand-crafted `96×96` radial map topology, BFS pathfinding, zone scaling, full rosters (firearms, 10 skills, 4 zombies, rare drops, defenses), and versioned save schemas. |
| **[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)** | 7 vertical, playable milestones with deliverables and exit criteria. |
| **[IDEAS_TO_EXPLORE.md](IDEAS_TO_EXPLORE.md)** | Explicitly deferred post-MVP ideas (Chapel Defense, Roguelite Meta-Progression, Salvage Crafting). |
| **[DEV_LOG.md](DEV_LOG.md)** | Chronological development log tracking completed milestones, art/architecture decisions, and build verification history. |
| **[DEV_SETUP.md](DEV_SETUP.md)** | Local development environment setup, commands, and troubleshooting. |

---

## Ground Rules for Contributors & AI Agents

Every contributor or AI coding agent working on this repository **must** follow these rules:

1. **Read the Specs Before Acting**
   - Always inspect the relevant `*_SPEC.md` files and `IMPLEMENTATION_PLAN.md` before proposing changes or writing code.
2. **Update Specs First, Then Implement**
   - Never silently diverge from the specs in code. If new requirements, visual changes, balance tweaks, or architectural adjustments arise, **update all affected specification files first** so they remain consistent and contradiction-free, then implement against the updated specs.
3. **Strictly Follow the Specs During Implementation**
   - Implement exactly what is specified—do not invent unrequested features, change numerical balance tables arbitrarily, or pull deferred items from `IDEAS_TO_EXPLORE.md` into the current milestone without explicit approval and a spec update.
4. **Keep All Specs Synchronized**
   - Cross-cutting changes (such as tile resolution, map dimensions, skill slot counts, control flows, or save schemas) must be updated across every spec that references them.
5. **Preserve Clean Architectural Boundaries**
   - Keep pure simulation rules (`src/game/core/`, `src/input/inputMath.ts`, `src/storage/`) decoupled from Phaser and DOM/browser globals so they remain fast and unit-testable in Node via Vitest.
   - Keep Preact UI strictly decoupled from the 60 FPS Phaser loop via `src/bridge/`.
6. **Verify Every Milestone**
   - Follow `IMPLEMENTATION_PLAN.md` milestone by milestone. Every milestone must pass:
     - `npm run typecheck` (`tsc --noEmit` — 0 errors)
     - `npm test` (`vitest run` — all tests passing, with unit tests added for new pure logic)
     - `npm run build` (`vite build` + PWA generation — clean production build)
7. **Park Out-of-Scope Ideas**
   - When good post-MVP ideas come up, document them in `IDEAS_TO_EXPLORE.md` rather than expanding the active milestone's scope.
8. **Rebuild Modified Modules From Scratch**
   - Keep and reuse the project scaffolding and untouched files, but whenever an existing code module needs modification to match updated specs, rebuild that module cleanly from scratch rather than layering piecemeal patches onto stale code.
9. **Mandatory Sample-and-Approve Gate for All New Graphics**
   - **Every new graphic or tileset MUST be sampled and approved by the user before final production or integration.**
   - Never substitute programmatically synthesized or procedural flat textures for hand-crafted, purpose-made hi-bit pixel art (including wall tops, vertical wall runs, corners, `2×2+` solid wall roofs, gates, enemies, props, or UI art).
   - Always present crisp visual concept samples first, incorporate user feedback, archive approved references in `docs/art-references/`, and only then produce and integrate final assets.

---

## Quick Start

See **[DEV_SETUP.md](DEV_SETUP.md)** for complete setup instructions (including Node.js installation and Windows PowerShell notes). Once dependencies are installed:

```bash
npm run dev        # Start Vite dev server (accessible on LAN for mobile testing)
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest unit test suite
npm run build      # Typecheck + production bundle + PWA service worker
```

*(On Windows PowerShell with default script execution policy, use `npm.cmd` in place of `npm`—see [DEV_SETUP.md](DEV_SETUP.md#windows-powershell-notes).)*

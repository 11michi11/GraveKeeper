# Retrospective — Session of 2026-12-21/22

Covers Milestone 4 polish (walk-behind stations, graphics-loss recovery), the Milestone 5 spec review, and Milestone 5 steps 1–3 (shops, instant skills, Keeper Screen). Written by the coding agent (Claude) at the user's request.

---

## What Worked Well

- **Questions before code.** Short rounds of multiple-choice questions (with a recommended answer and the trade-off of each option) settled the big decisions fast: build order, skill upgrades, copies of guns, selling, the Keeper Screen. Recording the answers in `DEV_LOG.md` *before* implementing meant nothing was lost when the context was compacted mid-session.
- **Specs first, then code.** Every feature started with spec edits, so specs and code stayed in step, and the closing check found only a few stale lines.
- **Small steps with a playtest after each.** Splitting Milestone 5 into steps let the user find the biggest gap (no player screen) after step 2 instead of at the end.
- **Game rules kept out of Phaser and Preact.** `gear.ts`, `shop.ts`, `loadout.ts`, `skills.ts`, and `defenses.ts` are pure functions with unit tests. The shop UI and the game call the same `getShopQuote`, so a button can never show a price the game would not charge.
- **Real-game checks without a screen.** Running the built game headless and stepping it frame by frame found real bugs the unit tests could not:
  - The Blunderbuss pushed zombies about 4 squares, because every pellet pushed at full strength.
  - A dialog was 8 px too tall on the smallest phone.
  - The top-bar buttons slid over the resources on narrow phones.
  - Grid rows did not grow inside a box with a height limit.
- **Layout checks at five screen sizes** (568×320 up to 3440×1277), across every tab and item of every dialog, made the "no scrolling on phones" rule something a script checks rather than a hope.
- **Running independent checks at the same time** (tests, build, layout, game simulation) kept a full check round to about a minute.

## What I Would Improve

- **Throwaway check scripts patched by text replacement.** My scratch scripts in the temp folder were changed with search-and-replace snippets. This caused a broken brace that cost several runs, and the scripts are lost when the session ends. Check scripts should live in the repo as maintained files (see suggestions).
- **One too-wide edit.** A cut-from-here-to-there edit removed `getMaxMana` by accident. TypeScript caught it, but whole-file rewrites or exact single edits are safer than range cuts.
- **One unclear question.** "Rare gun prices: 100 / 160 / 220 Gold" was read as a purchase price when I meant what the Blacksmith pays. Questions about money should always say who pays whom.
- **The missing player screen should have come up in the spec review.** The Milestone 5 review checked each station on its own but never walked through a player's whole day (buy, then equip, then fight). A short walk-through of the player's journey belongs in every spec review.
- **Too much uncommitted work.** Three steps (about 25 changed or new files) sit uncommitted on top of `6dcf6f3`. One crash or a careless `git checkout` would lose days of work. A local commit after each playtested step, pushed only when the user asks, would be safer.
- **No real-phone test since the performance work.** Emulated touch showed the third-finger skill tap working, but phones differ. Ask for a phone test right after each step that changes touch controls.
- **Context use.** Reading large files whole (styles, scene, specs) filled the context and forced a compaction. Targeted reads (`grep -n` plus a few lines) were enough most of the time.
- **Placeholders drawn in code.** Skill effects (shovel arc, ward ring, volley flashes) are drawn in code, which the art rules allow for effects. The game icons and the Keeper portrait are clearly marked placeholders. That rule should stay explicit for every new visual.

---

## Suggestions for the Agent Setup

1. **Align `AGENTS.md` with the tools that actually exist.** It asks for delegation to "Gemini Helium" workers through `delegate_task`. Neither exists in Claude Code, and Claude Code is told not to start subagents unless the user asks. Choose one rule, for example: "Claude works directly; use the `Explore` agent for wide searches; use subagents only when the user asks." Otherwise every session starts with a rule it cannot follow.
2. **Add a `CLAUDE.md`** that only imports `@AGENTS.md`, so every Claude Code entry point loads the same rules.
3. **Commit the check harness** as `scripts/qa/` with npm scripts:
   - `npm run qa:layout` — every dialog, tab, and item at the 5 screen sizes; reports overflow, scrolling, and buttons under 40 px; saves pictures to `qa-shots/` (git-ignored).
   - `npm run qa:sim -- <scenario>` — the built game headless, stepped frame by frame, with small scenario files (defenses, skills, gear, night).
   - Consider `playwright` as a dev dependency instead of hand-written Chrome DevTools Protocol code.
4. **A debug handle for tests**: in dev builds, expose `window.__gravekeeper = { bridge, scene }`. Then check scripts do not reach into private fields.
5. **Keep `DEV_LOG.md` short**: keep the Snapshot and the last ~5 entries, and move older entries to `docs/dev-log-archive.md`. The file is over 300 lines and is read at the start of every session.
6. **A one-page spec map** (`SPEC_INDEX.md`): which spec owns which topic (UI rules, numbers, save format, art pipeline). Then a feature change touches the right files the first time.
7. **Permission allowlist**: run `/fewer-permission-prompts` once, so routine read-only commands (`git status`, `grep`, `npm test`) stop asking.
8. **Local commits after each playtested step** (see above). Only pushing needs the user's word.

## Skills or Agents That Would Help

| Kind | Name (suggested) | What it does |
| :--- | :--- | :--- |
| Skill | `gk-feature-flow` | The project's loop as a checklist: questions → spec files to update (UI, data, technical, plan, art) → `DEV_LOG` "in progress" → code + tests → `qa:layout` / `qa:sim` → `DEV_LOG` done → report with picture paths. |
| Skill | `gk-layout-check` | Runs `qa:layout`, builds one overview picture, and lists failures in plain words. |
| Skill | `gk-art-brief` | Template for Nano Banana briefs (palette, scale, outline, neighbor tiles, no characters), the sample-and-approve steps, and archiving to `docs/art-references/`. |
| Agent | `spec-auditor` (read-only) | Before a handover or commit, compares specs with code and lists stale statements, like the outdated rare-drop and top-bar lines found today. |
| Agent | `player-journey-reviewer` (read-only) | Walks through a day and a night as a player using the specs, and lists missing screens or dead ends, like the missing player screen. |
| Built-in | `/code-review`, `/simplify` | Run before each commit of a finished step. |

---

## Handover

See **Entry 32** in `DEV_LOG.md`.
- **Status:** Milestone 5 steps 1–3 are done, and step 3 still needs a playtest. Everything since `6dcf6f3` is uncommitted.
- **Next:** step 4, pause-to-aim and the 6 aimed skills.

# Headless QA scripts

Both run the project's own code in a hidden Chrome (at most 4 at once) and exit with 1 on failure.
Chrome, Chromium or Edge is found in the usual places; otherwise set `CHROME_PATH`. Node 22 or newer.

| Command | What it checks |
| --- | --- |
| `npm run qa:layout` | The real Preact UI with sample states: every dialog, tab, gear slot, item and the HUD, at 568x320, 667x331, 832x354 (touch), 832x355 (touch, with a camera cutout on the left), 1280x720 and 3440x1277. |
| `npm run qa:layout -- --shots` | The same, and saves a picture of every state, not only failing ones. |
| `npm run qa:layout -- hud keeper --shots` | Only the states with these words in their name, without the action checks. |
| `npm run qa:sim` | All scenarios: the real game, stepped frame by frame with fixed random numbers. |
| `npm run qa:sim -- guns bodies` | Only those scenarios. |

Pictures go to `qa-shots/` (git-ignored; each command replaces its own). Run these after changing UI,
styles, combat, input or shop rules. They do not check balance, art or how the game feels.

## Reading failures

- `FAIL <state>: <problem> [sizes] (first: <tab › item>)`: see `qa-shots/layout-<size>-<state>.png`
  (the first failing view of that state). Rules: dialog off the screen; anything but a long list
  scrolls; text does not fit; a dialog button under 40 px on touch sizes; a HUD corner button under 44 px; HUD groups or the message overlap or
  leave the screen; the HUD starts too far from the left edge; a dialog is off centre.
- `FAIL <scenario>: <what should hold> (got …)`: see `sim/scenarios/<scenario>.ts`; the screen at
  the end is in `qa-shots/sim-<scenario>-failure.png`. `crashed:` usually means a scene internal used
  by a scenario was renamed.
- Known violations live in `layout/allow.mjs`, each with a reason. Fix the game rather than adding
  entries; remove an entry when the run says it no longer matches.

## Adding things

- **A dialog, station or HUD situation:** one entry in `layout/states.ts`. New kinds of selectable
  elements need a loop in `walkDialog` (`layout/entry.tsx`); a new HUD group goes in `HUD_GROUPS`
  (`layout/checks.ts`).
- **An action inside a dialog** (tap, drag, Esc): a check in `layout/interact.ts`, which drives the real
  UI with the real shop rules.
- **A scenario:** a new file in `sim/scenarios/` that exports a `Scenario` as default. It is found
  by its file name. `sim/harness.ts` has the helpers: `beginNight`, `spawn`, `placeKeeper`, `aim`,
  `input`, `step`, `check`, `equal`, `near`, `snapshot`.
- Type check (not part of `npm run typecheck`): `npx tsc -p scripts/qa/tsconfig.json`.
- Scenarios and `layout/states.ts` state expected numbers from the specs: update them with balance
  changes. Some helpers reach into private parts of `GameplayScene` and `NightCombatManager`, so
  refactoring those means updating `sim/harness.ts`.

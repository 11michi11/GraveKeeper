# Refactoring plan: split GameplayScene and NightCombatManager

> **Status (2026-12-25):** S1–S3 and C1–C3 are done (`DEV_LOG.md` Entry 39). S4 and S5 are open. Line numbers below describe the files before the split.

## 1. Why, and what stays
`GameplayScene.ts` (1841 lines) and `NightCombatManager.ts` (1837) are touched by almost every feature. Splitting them lets a worker read less, lets two tracks work in parallel, and gives Milestone 5 step 4 a home.
**No behaviour change.** Move code as it is; do not "improve" it in the same commit. Untouched: `src/game/core/`, `map/`, `input/`, `bridge/`, `data/`, specs' rules, and the public methods of `NightCombatManager` (`beginNight`, `update`, `updateDay`, `moveKeeper`, `reset`, `destroy`).
Line numbers below are from 2026-12-25, with the Entry 34 bug fixes included.

## 2. Current map
| GameplayScene | Lines (size) | Private state used |
|---|---|---|
| Imports, constants, fields | 1-198 (200) | all |
| create + SHUTDOWN | 200-307 (108) | all |
| Frame loop: movement, combat call, result handling | 309-566 (260) | keeper x/y/facing/hp, dayState, phase, skillRuntime, runStats |
| Zones and lights | 568-623 (55) | dayState, devUnlockedZones, plotsById |
| HUD sync | 625-690 (65) | nearly all |
| Skills and potions | 692-793 (100) | skillRuntime, pressedSkillSlot, timers, mana, hp |
| Wear, shop, Keeper screen, gear | 795-854 (60) | dayState, mana |
| Keeper view, area name, aim line, sticks, zoom | 856-902, 1519-1556 (85) | sprites, keeper x/y |
| Build mode and hover | 904-1070 (165) | activeBuildDefense, dayState |
| Square click and dialogs | 1072-1366 (295) | dayState, keeper x/y |
| Night start, dawn, game over | 1368-1446, 1496-1517 (100) | phase, dayState, hp, runStats |
| Perf recorder (QA) | 1448-1494 (47) | perf |
| Intent switch (funeral, consecrate, new run, QA) | 1558-1841 (280) | all |

| NightCombatManager | Lines (size) | Private state used |
|---|---|---|
| Constants, archetype visuals, types | 78-343 (270) | - |
| Setup, beginNight, update orchestration, updateDay, reset | 352-684 (330) | all |
| Flow field, spawn, telegraphs | 686-848 (165) | spawnerState, flowField, zombies |
| Aim, gun, shot spawning | 598-614, 850-866, 1004-1056 (90) | bullets, flashes, fireCooldown |
| Shovel, volley, ward visual | 868-1002 (135) | zombies, volley, shovelSwing |
| Zombie effects, damage, AI, contact, visuals | 1058-1314 (255) | zombies, lanterns, separationBuffer |
| Bullets and bile | 1316-1408, 1551-1649 (190) | bullets, bileOrbs, zombies |
| Kill and loot | 1410-1549 (140) | zombies, lootDrops, dawn magnet |
| Sparks, flashes, floating text | 1651-1770 (120) | sparks, muzzleFlashes, floatingTexts |
| Last-zombie chevron | 1772-1836 (65) | zombies, spawnerState |

## 3. Target modules
**Shared state.** One plain data object, `RunState`, with no methods, renderers or callbacks. The scene creates it once and passes it to scene modules by constructor. `resetRun()` mutates it in place, so references stay valid. Modules take only the renderers they need, ask for HUD refresh through `syncHud()`, and never import `GameplayScene`. Combat modules never see `RunState`; they keep receiving the tick context.
```ts
interface RunState { phase: Phase; day: DaySimulationState; unlockedZones: ReadonlySet<ZoneId>;
  keeper: { x: number; y: number; hp: number; mana: number; facing: FacingDirection };
  zombiesRemaining: number; stats: RunStats; devUnlockedZones: Set<ZoneId>; devLighting: LightingMood | null }
```
`unlockedZones` is rebuilt only when progress or a QA toggle changes it (today a new Set every frame).

**Scene** (`src/game/scenes/gameplay/`), GameplayScene shrinks to about 400 lines (create, frame order, movement, intent routing):
| File | Owns | Interface | ~Lines |
|---|---|---|---|
| `runState.ts` | the type above | `createRunState()`, `resetRun(run)`, `refreshUnlockedZones(run)` | 70 |
| `KeeperView.ts` | sprite, shadow, aim line, stick overlay, last area name | `sync(x,y)`, `playAnim(facing,moving)`, `setHurt(sec,time)`, `spawnRollGhost()`, `drawAim(x,y,aim,combat)` | 170 |
| `SkillController.ts` | SkillRuntime, pressed slot, timers | `press(slot)`, `step(dt,input): SkillAttack\|null`, `movement(): {dash, speedMult}`, `absorb(damage)`, `wardStrength()`, `hudSlot(i)`, `reset()` | 140 |
| `hudSync.ts` | nothing | `syncHud(bridge,run,skills,build,fps)` | 90 |
| `nightFlow.ts` | nothing | `beginNight()`, `applyTick(result): 'alive'\|'dead'\|'dawn'`, `completeDawn(peaceful)`, `gameOver()` | 210 |
| `BuildController.ts` | activeDefense | `select(type)`, `exit()`, `tryPlace(tx,ty)`, `preview(tx,ty)`, `applyWear(r)` | 160 |
| `worldInteraction.ts` | nothing | `interact(wx,wy)`, `hover(pointer)` | 380 |
| `dayActions.ts` | nothing | `funeral(i)`, `consecrate(i)`, `shop(a)`, `gear(a)`, `openKeeperScreen()` | 190 |
| `lightSources.ts` | nothing | `refreshStatic(..)`, `refreshDynamic(..)` | 50 |
| `devTools.ts` | PerfRecorder, listeners | `handle(intent): boolean`, `measure(name,fn)` | 140 |

**Combat** (`src/game/systems/combat/`), NightCombatManager stays at the old path, about 220 lines (order, spawner, `destroyed`/`active`). Import direction, no cycles: types <- Effects <- LootSystem <- ZombieHorde <- Projectiles <- skills.
| File | Owns | Interface | ~Lines |
|---|---|---|---|
| `types.ts` | contexts, results, `ActiveZombie` | re-exported by the manager | 90 |
| `Effects.ts` | sparks, flashes, texts, vfx graphics | `spark(..)`, `flash(..)`, `text(..)`, `render(dt)`, `renderTexts(dt)`, `clear()` | 170 |
| `LootSystem.ts` | drops, dawn magnet | `dropFrom(z,ownedTools)`, `update(dt,x,y)`, `count`, `clear()` | 180 |
| `zombieView.ts` | archetype visuals | `createZombieView(..)`, `syncZombieView(z)`, `destroyZombieView(z)` | 150 |
| `ZombieHorde.ts` | zombies, flow field, separation buffer, lanterns | `spawn(grave,..)`, `applyEffects(dt,ctx)`, `move(dt,ctx)`, `contact(keeper,hurt)`, `damageAt(i,dmg,color)`, `push(z,angle,px)`, `list` | 360 |
| `Projectiles.ts` | bullets, bile, fire cooldown | `tryFire(ctx,angle)`, `addBullet(b)`, `updateBullets(..)`, `updateBile(..)`, `render()` | 320 |
| `overlays.ts` | telegraph and chevron graphics | `renderTelegraphs(..)`, `renderLastZombie(..)` | 120 |
| `skills/instantSkills.ts` | volley, shovel swing | `cast(attack,angle,ctx)`, `step(dt,x,y)`, `render(dt,ctx)` | 150 |

**No new per-frame allocations:** replace the `applyDamageToKeeper` closure with a reused `{ taken, iframeSec, hurt() }` object; return loot totals in a reused object only if the caller reads it at once. Leave other existing allocations alone.

## 4. Steps (one worker, one commit each)
**Every step:** `npm run typecheck`, `npm test`, `npm run build`, `npm run qa:sim`, `npm run qa:layout` (the QA scripts are being created now; record a baseline first), then a short browser check. Update the module list in `TECHNICAL_SPEC.md`.

| # | Move | Files | Risk | Extra acceptance | Before step 4? |
|---|---|---|---|---|---|
| S1 | RunState, KeeperView | scene, `runState.ts`, `KeeperView.ts` | missed `this.x` to `run.x`; reset gaps | New Run after a death starts clean | yes |
| S2 | SkillController, hudSync | scene + 2 | cast must happen before dash is read | roll, ward, cooldown bar | yes |
| S3 | nightFlow | scene + 1 | order of result handling; early returns | death, dawn, peaceful night | yes |
| C1 | types, Effects, LootSystem | manager + 3 | `Math.random` call order (matters if qa:sim seeds it) | drops, dawn magnet | yes |
| C2 | zombieView, ZombieHorde | manager + 2 | contact and body resolution order; leaked sprites | 2 nights, spikes, lanterns | yes |
| C3 | Projectiles, overlays, instantSkills | manager + 3 | draw order on the shared vfx layer; day shooting | shovel, volley, shoot by day | yes |
| S4 | Build, interaction, dayActions, lights | scene + 4 | stale `day` copies in dialogs | every station, funeral, place defense | no |
| S5 | devTools, `ui/components/DevQaPanel.tsx` | scene, `HudOverlay.tsx` + 2 | SHUTDOWN listener removal | QA panel, desktop and phone | no |

Parallel: track S (S1, S2, S3, then S4, S5) and track C (C1, C2, C3) can run at the same time; they share no source files. Steps inside a track are sequential. The `HudOverlay.tsx` half of S5 can run any time. Only one worker at a time should edit `TECHNICAL_SPEC.md`, so the main agent does it.

**Order that must be kept** (frame): lantern pulse, input enable, FPS, mist, lighting, occlusion, pause/dialog return, input sample, build hotkeys, skills, movement, potions, combat, keeper position, damage, heal, loot, wear, kills, death, dawn, HUD, facing, view, aim, hover, sticks.
**Combat tick:** timers, flow field, spawner, telegraphs, aim, skill cast, volley, gun, defense/burn effects, zombie movement, body resolution, contact damage, zombie visuals, bullets, bile, loot, projectiles, effects, skill visuals, texts, chevron, counts.
**Lifecycle:** keep the SHUTDOWN list (GameplayScene 296-306, 1465-1469); any new module with listeners or objects gets `destroy()`/`clear()`. `reset()` must clear every module. Graphics-loss restore lives in `GraveyardRenderer` and is not touched.

**UI files.** `HudOverlay.tsx` (540 lines): extract only the QA panel (about 160 lines; S5). `styles.css` (1923 lines): do not split now, workers can search it and media-query order is fragile. New targeting styles can go in `ui/targeting.css`.

## 5. Where step 4 lives
- `scenes/gameplay/TargetingController.ts`: `{slot, skillId, level, x, y, angle} | null`; `begin(slot)`, `pointTo(x,y)`, `confirm(): SkillCast`, `cancel()`, `drawPreview()` (dim + circle or beam). Mana and cooldown are spent only in `confirm` (through SkillController).
- The frame loop returns early while targeting. It must also pause `this.anims` and `this.tweens`, and resume them on confirm, cancel, game over, New Run and Return to Title.
- Also needed: `hud.targetingSkillId`; `CONFIRM_SKILL_TARGET`/`CANCEL_SKILL_TARGET` handling; `Esc` in `App.tsx` cancels instead of opening pause; same skill key and right-click cancel; an InputManager targeting mode so nothing fires; `ui/components/TargetingButtons.tsx` for phones; a rule for the menu, Keeper button and rotate pause during targeting.
- `core/aimedSkills.ts` (pure, tested): circle and beam hit tests, range clamp, durations.

| Skill | Home (`systems/combat/skills/`) |
|---|---|
| Consecrated Bolt | `lineSkills.ts`: instant beam through walls |
| Gravebreaker Shot | `lineSkills.ts`: piercing line, push ignores resistance |
| Hallowed Chains | `areaSkills.ts`: hold, then 40% slow; damage at Lv 3 |
| Lantern Flare | `areaSkills.ts`: burning circle, weaker zombie damage |
| Lead Tempest | `areaSkills.ts`: 3 s hail with pushes |
| Divine Judgment | `areaSkills.ts`: burst, stun, burning ground |

`areaSkills.ts` owns the active ground areas; `reset()` clears them. Hold, slow, stun and weaken are new fields on `ActiveZombie`, applied in `ZombieHorde` (speed, contact, bile damage). Those are step 4 changes, not refactoring.

## 6. Risks and what to play
No test imports either file, so type checks and QA scripts are the main net. After each track, on desktop and phone: a day (funeral, consecrate, every station, place both defenses, shoot), a night (all 4 zombie types, shovel, volley, ward, roll, potions, take damage), the last-zombie arrow, loot at dawn, death, New Run, Return to Title, rotate the phone, open the Keeper screen at night.

## 7. Rejected
- One file per skill: six tiny files sharing the same circle and line code.
- A context object holding scene, renderers and callbacks: hides dependencies.
- Event bus between combat modules: makes update order hard to see.
- ECS or a new state library: too big for this game.
- Splitting `styles.css` now: risk of cascade changes for little gain.
- Rewriting both files from scratch: cannot be checked step by step.

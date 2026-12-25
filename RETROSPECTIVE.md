# Retrospective — How We Work on GraveKeeper

Updated 2026-12-25. Covers Milestones 4 and 5 (steps 1–3) and the first bug-fix round with worker models. Replaces the version of 2026-12-22 (in git, `d72fcda`). Keep this file short: replace, do not append.

## What the Numbers Say

Measured from the local session records of the current main session and today's two workers:

| | Main session (Opus) | 2 workers today (Sonnet) |
| :--- | :--- | :--- |
| Model calls | 207 | 33 |
| Context re-read in total | 45.4 M tokens | 3.3 M tokens |
| Context re-read per call, average | about 220,000 | about 100,000 |
| Text written by the model | 0.40 M tokens | 0.09 M tokens |

- **The main cost is conversation length, not the work.** Every call re-reads the whole conversation. A one-line question late in a long session costs about as much input as a large task there.
- **The main session has run for several days.** After a long break the stored context expires and has to be processed again in full.
- **Large outputs stay.** 15 command outputs were over 20,000 characters, and each is re-read by every later call until the context is compacted.
- **Documents are big.** `DEV_LOG.md` is 82 KB, `ART_DIRECTION_SPEC.md` 75 KB, `IMPLEMENTATION_PLAN.md` 44 KB. `GameplayScene.ts` (61 KB) and `NightCombatManager.ts` (55 KB) are touched by almost every feature.

## What Works — Keep

- **Short question rounds before building**, with a recommendation and trade-offs. Decisions are logged before coding.
- **Small steps with a playtest after each.** Playtests found what checks did not: the missing player screen, stacking zombies, bare vertical walls.
- **Rules as pure, tested functions** (`src/game/core`), shared by game and UI.
- **Running the real game headless** and checking dialogs at 5 screen sizes. This found real bugs that unit tests missed.
- **Orchestrator and workers.** In the first round, precise briefs with measurable acceptance checks gave a correct result at the first attempt, and the review needed only one cosmetic fix.

## What Went Wrong — Why

| Problem | Cause |
| :--- | :--- |
| All work ran on the expensive model for days | `AGENTS.md` named tools that do not exist here, and the agent did not raise the conflict |
| No player screen was planned | The spec review checked stations one by one, never a player's whole day |
| Zombies stacked, melee hit from a distance | Specs never said that bodies are solid; tests only checked what the specs said |
| Vertical walls had no vines although the approved picture shows them | Finished assets were never compared with their approved reference |
| Art made by Claude was rejected several times | It was attempted before the "Nano Banana only" rule existed |
| Check scripts broke and had to be repaired | They are throwaway files outside the project, patched by text replacement |
| "Not committed" notes became wrong | The log repeats what git already knows |
| Suggestions of the last retrospective were not carried out | Nobody turned them into tasks |

## Changes to Make

### A. Save tokens (largest effect first)
1. **One session per step.** Finish a step, update the log, commit, then `/clear`. Start the next one with "Read AGENTS.md and the Current Snapshot, then do X". Bug rounds get their own session.
2. **Workers do the reading.** The orchestrator reads summaries, diffs, and the few lines it must decide on. Workers return short reports and save long output to files.
3. **Shrink the documents that are always read.** `DEV_LOG.md` keeps the Snapshot and the last 3 entries; older ones move to `docs/dev-log-archive.md`. Finished milestones in `IMPLEMENTATION_PLAN.md` shrink to one line each.
4. **Split the two big code files** when step 4 touches them: skills, station dialogs, and building out of `GameplayScene.ts`; projectiles and effects out of `NightCombatManager.ts`. Workers then read less and can work in parallel.
5. **Replace the rule "Rebuild Modified Modules From Scratch"** with "Make targeted edits; rewrite a module only when its design changes". Rewriting 60 KB for a small change is expensive and risky, and nobody follows the rule in practice.
6. **Match effort to the task.** No worker for edits of a few lines: a worker also has to read its way in first.

### B. Raise quality
1. **Definition of done** for every step, in `AGENTS.md`:
   - tests, build, layout check, and a real-game check pass;
   - the orchestrator has read the diff and looked at a picture;
   - new assets were compared with their approved reference;
   - the user gets a short playtest list.
2. **Player walk-through in every spec review:** one full day and night, on desktop and phone, asking "how do I do this?" and "what if I walk into it?".
3. **Permanent check scripts** in `scripts/qa/`: `npm run qa:layout` (all dialogs, 5 sizes) and `npm run qa:sim -- <scenario>` (real game, headless: shops, skills, gear, bodies, night).
4. **Local commit after each finished step,** push only when the user asks. The log no longer records commit status.
5. **Phone test after every change to controls or combat.** It is the biggest untested area right now.
6. **Raise conflicts early.** If a rule cannot be followed, the agent says so in its first answer.

### C. Skills and agents
Start with the two that repeat most, and add others only when a task has come up three times.
- **Skill `gk-step`:** the loop as a checklist (questions, walk-through, specs, log, worker briefs, review, checks, playtest list).
- **Skill `gk-art-brief`:** Nano Banana brief, sample against real neighbors, comparison with the reference, archiving.

## Order
1. Rules in `AGENTS.md` (A1, A2, A5, A6, B1, B2, B4–B6), a `CLAUDE.md` that imports it, and shorter log and plan (A3).
2. `scripts/qa/` (B3), then the two skills (C).
3. Code split (A4), at the start of Milestone 5 step 4.

---
name: gk-step
description: Checklist for one GraveKeeper plan step or one round of bug fixes, from questions to playtest list. Use when starting, continuing or finishing a feature, a milestone step, a refactoring step or bug fixes in this project.
---

# One GraveKeeper Step

`AGENTS.md` has the rules. This is the order to apply them in. Skip a stage only if it clearly does not apply, and say so.

1. **Understand.** Read the log's top sections and search the specs for the topic. For a bug, find the cause first: is the code wrong, or did the spec never say it?
2. **Walk through.** Play the change in your head for one day and one night, on desktop and phone. Note missing screens, dead ends, unclear money, and what happens on contact, on death, at dusk and at dawn.
3. **Ask.** Put the open decisions to the user in one round, each with a recommendation. Do not ask what the specs or sensible defaults answer.
4. **Write it down.** Update the specs that own the topic (rules: `GAME_DESIGN_SPEC.md`; screens and controls: `UI_AND_CONTROLS_SPEC.md`; numbers: `DATA_AND_BALANCE_SPEC.md`; modules: `TECHNICAL_SPEC.md`; graphics: `ART_DIRECTION_SPEC.md`). Add an "in progress" entry to `DEV_LOG.md`.
5. **Brief the workers.** Split the work so that no two workers edit the same file. Each brief has:
   - goal, and the spec sections that decide behaviour;
   - files to read, files it may change, files it must not touch;
   - acceptance criteria that can be measured;
   - commands to run, and what to report, including doubts;
   - "add or extend a `qa:sim` scenario" for new behaviour.
6. **Review.** Read the diff. Look for wrong rules, edge cases, leftover code, and changes outside the task. Rerun:
   `npm test`, `npm run build`, `npm run qa:layout`, `npm run qa:sim`. Look at the pictures in `qa-shots/` for anything visible.
7. **Finish.** Complete the log entry, update Snapshot and Open Items, archive old entries, rewrite `RESUME.txt` as the opening prompt for the next session (one goal, what to read, what waits for the user), commit locally on `main`. Push only if the user asked.
8. **Report.** In plain words: what changed for the player, what to try in the playtest (phone too, if controls or combat changed), what is untested, decisions needed. Suggest a fresh session and point to its opening prompt in `RESUME.txt`.

New graphics needed? Use the `gk-art-brief` skill and continue with a labelled placeholder.

# AGENTS.md

Project rules for every agent and tool. Tool-specific notes live elsewhere (Claude Code: `CLAUDE.md`; Antigravity skills: `.agents/skills/`).

## Start of a Session
- Read this file, then **Progress So Far**, **Current Snapshot** and **Open Items** in `DEV_LOG.md`. Open other documents only for the topic at hand, and search in them instead of reading them whole.
- **One session per step.** A session covers one plan step or one round of bug fixes. When it is finished and logged, tell the user it is a good moment to start a fresh session, and give them the opening prompt.
- **Raise conflicts early.** If a rule here cannot be followed, or contradicts another one, say so in the first answer instead of silently working around it.

## Workflow: Orchestrator & Worker Split
- **Orchestrator Model:** the better, more expensive model that runs the main session. It plans, decides, and reviews.
- **Worker Model:** a cheaper but still capable model that runs the subagents. It explores, implements, and tests.
- **Standing permission:** the user wants this split. Start workers for the work listed below without asking each time.

### Main Agent (Orchestrator Model)
- Handle directly: clarifying requirements, architectural decisions, breaking work into concrete tasks, and reviewing final diffs/results.
- Delegate to workers: codebase exploration and reading large files, features, multi-file edits, refactoring, tests, and build/test/fix loops.
- **Keep your own context lean.** Every call re-reads the whole conversation, so this is the main cost. Read worker summaries, diffs, and the few lines a decision needs. Send long command output to a file and print only the result.
- **Always name the Worker Model** when starting a worker; otherwise it may inherit the more expensive model.
- Run independent tasks in parallel, as long as they do not edit the same files.
- Workers start with a fresh context, so every brief includes: exact file paths and symbols, constraints and conventions, measurable acceptance criteria, the exact commands to verify the work, and which files the worker may change.
- Never trust a worker's summary blindly: read the diff and rerun the checks.
- **Match effort to the task.** Make edits of a few lines yourself when you know the place; a worker has to read its way in first.

### Subagent (Worker Model)
- Execute the assigned task directly; do not re-architect beyond the requested scope.
- Read only the files relevant to your task, and keep changes minimal, idiomatic, and consistent with the surrounding code.
- Run the checks named in the brief and fix any failures you introduced.
- Return a short summary: files changed, key changes, commands run with real results, and blockers, assumptions, or doubts.

## Definition of Done
A step is done only when all of these are true:
1. The specs describe the new behaviour, and were updated before the code.
2. `npm test`, `npm run build`, `npm run qa:layout` and `npm run qa:sim` pass. New behaviour has its own test or scenario.
3. The orchestrator has read the diff and looked at a picture of every visible change.
4. New or replaced assets were compared side by side with their approved reference.
5. `DEV_LOG.md` is updated, and the step is committed locally.
6. The user has a short playtest list. If controls or combat changed, it asks for a test on a real phone.

## Engineering Standards
- Strictly follow the root `*_SPEC.md` files and `IMPLEMENTATION_PLAN.md`.
- **Walk Through the Game in Every Spec Review:** Go through one full day and night as a player, on desktop and on a phone. Ask "how do I do this?", "where do I see this?" and "what if I walk into it?". Questions about money say who pays whom.
- **Targeted Edits:** Change only what the task needs. Rewrite a whole module only when its design changes, and remove the code it replaces.
- **Mandatory `DEV_LOG.md` Update After Every Iteration:** Log work as in progress before starting it, and finish the entry before the next iteration, so work can be recovered after a crash. Record what changed, what is done or open, real verification results, and next steps. Keep **Current Snapshot** and **Open Items** in sync. Do not record commit status; git knows it. Keep the newest 3 entries and move older ones to `docs/dev-log-archive.md`. Only the main agent edits this file.
- **Commit Locally After Each Finished Step, Push Only When Asked:** Commit on `main`, without feature branches or pull requests. When the user asks for a push, push `main` directly. The GitHub Pages deploy this triggers is intended; do not wait for it or check on it.
- **Never Open Anything on the User's Screen:** Give full file paths instead, and run visual checks in a headless browser.
- Never invent APIs, file paths, or test results — inspect the codebase and run real commands.
- Do not touch unrelated files or reformat untouched code.

## Graphics
- **Mandatory Sample-and-Approve Gate for All New Graphics:** Every new graphic or tileset **must** be sampled and approved by the user before final production or integration. Never substitute programmatically synthesized or procedural flat textures for hand-crafted, purpose-made hi-bit pixel art (including wall tops, vertical wall runs, corners, `2×2+` solid wall roofs, gates, enemies, props, or UI art). Always present crisp visual concept samples first, incorporate user feedback, archive approved references in `docs/art-references/`, and only then produce and integrate final assets.
- **Art Comes From Nano Banana (Gemini):** All final graphics are generated with Nano Banana to keep one consistent style. Other agents may write art briefs and integrate approved files, but anything they crop, stitch, or assemble is a placeholder and must be labelled as one. Never modify an approved image unless the user asks for that specific change, keep the number of assets to a minimum, and leave characters out of samples.
- **Highest Visual Cohesion:** Adjacent world assets (walls, corners, T-junctions, gateway pillars, gates, and floors) must share one unified palette, value range, brick/stone scale, coping height, and crisp dark-outlined pixel craft. Every Sample-and-Approve preview of a new or upgraded asset that borders existing in-game tiles must be shown directly against its real neighbor tiles—and when a newly approved style clashes with older stitched assets, unify the adjoining set rather than leaving mismatched styles side by side.
- **Shared Art Order Queue (`docs/art-samples/ORDERS.md`) & Quota Discipline:** Claude Code writes briefs into `docs/art-samples/ORDERS.md` (`gk-art-brief`); Antigravity fulfills them in small batches (`1–2` orders per fresh session via `gk-art-fulfill` and `docs/art-samples/ART_RESUME.txt`) with blueprint pre-flight, zero silent retries on generated images (on HTTP 503 capacity errors with no image produced, wait 1 minute and retry), automated QA previews, and a Patch Sheet for single-cell misses instead of regenerating whole sheets.

# AGENTS.md

## Workflow: Architect & Worker Split

### Main Agent (Orchestrator / Architect)
- Act as the architect, planner, and reviewer. Keep your own context lean.
- Handle directly: clarifying requirements, architectural decisions, breaking work into concrete tasks, and reviewing final diffs/results.
- Delegate to `delegate_task` subagents:
  - Codebase exploration and reading large sets of files
  - Feature implementation, multi-file edits, boilerplate, and refactoring
  - Writing tests and running build/test/fix loops
- **Worker Model Selection (Cost Efficiency):** Always run code/spec/test/research worker subagents on **Gemini Helium** (default `Gemini Helium (Medium)` for standard tasks; `Gemini Helium (High)` for complex multi-file logic; `Gemini Helium (Low)` for trivial/mechanical tasks) rather than inheriting the orchestrator's heavier model. Keep `image-generator` subagents on Nano Banana.
- Batch independent subtasks into a single parallel `delegate_task` call.
- Because subagents start with a fresh context, always include in `context`:
  - Exact absolute file paths and relevant symbols
  - Concrete constraints, conventions, and acceptance criteria
  - The exact build/test command the worker must run to verify its work
- Never trust a worker's summary blindly — verify modified files/diffs and test output before finalizing.
- Exception: for trivial 1–2 line edits where you already have the exact file open, make the edit directly instead of spawning a subagent.

### Subagent (Worker)
- Execute the assigned task directly; do not re-architect beyond the requested scope.
- Read only the files relevant to your task before editing.
- Keep changes minimal, idiomatic, and consistent with surrounding code.
- Run the relevant build/lint/test command after editing and fix any failures you introduced.
- Return a concise summary containing:
  1. Files created/modified (exact paths)
  2. Key changes made
  3. Exact verification commands run and their results
  4. Any blockers, assumptions, or follow-up items

## Engineering Standards
- Strictly follow all root `*_SPEC.md` files (including `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, `GAME_DESIGN_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `DATA_AND_BALANCE_SPEC.md`) and `IMPLEMENTATION_PLAN.md`.
- **Rebuild Modified Modules From Scratch:** Keep and reuse the project scaffolding and untouched files, but whenever an existing code module needs modification to match updated specs, rebuild that module cleanly from scratch (delete/overwrite cleanly) rather than layering piecemeal patches onto stale code.
- **Mandatory Sample-and-Approve Gate for All New Graphics:** Every new graphic or tileset **must** be sampled and approved by the user before final production or integration. Never substitute programmatically synthesized or procedural flat textures for hand-crafted, purpose-made hi-bit pixel art (including wall tops, vertical wall runs, corners, `2×2+` solid wall roofs, gates, enemies, props, or UI art). Always present crisp visual concept samples first, incorporate user feedback, archive approved references in `docs/art-references/`, and only then produce and integrate final assets.
- **Art Comes From Nano Banana (Gemini):** All final graphics are generated with Nano Banana to keep one consistent style. Other agents may write art briefs and integrate approved files, but anything they crop, stitch, or assemble is a placeholder and must be labelled as one. Never modify an approved image unless the user asks for that specific change, keep the number of assets to a minimum, and leave characters out of samples.
- **Highest Visual Cohesion:** Adjacent world assets (walls, corners, T-junctions, gateway pillars, gates, and floors) must share one unified palette, value range, brick/stone scale, coping height, and crisp dark-outlined pixel craft. Every Sample-and-Approve preview of a new or upgraded asset that borders existing in-game tiles must be shown directly against its real neighbor tiles—and when a newly approved style clashes with older stitched assets, unify the adjoining set rather than leaving mismatched styles side by side.
- **Never Open Anything on the User's Screen:** Give full file paths instead, and run visual checks in a headless browser.
- **Mandatory `DEV_LOG.md` Update After Every Implementation Iteration:** After each implementation iteration (feature, bug fix, refactor, asset integration, or spec change), update `DEV_LOG.md` before starting the next one, so work can be recovered after a session crash. Record what changed, what is done / in progress / not started, real verification results, and next steps; keep the **Current Snapshot** table in sync. Before launching long-running or parallel work, log it as in progress first. The main agent owns this file; subagents report their results instead of editing it.
- **Push Straight to `main`, Then Move On:** When asked to commit and push, commit on `main` and push it directly (no feature branches or pull requests). The GitHub Pages deploy this triggers is intended; do not wait for it or check on it.
- Never invent APIs, file paths, or test results — inspect the codebase and run real commands.
- Do not touch unrelated files or reformat untouched code.


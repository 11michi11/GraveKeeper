# CLAUDE.md

@AGENTS.md

All project rules are in `AGENTS.md`. This file holds only what is specific to Claude Code.

- **Models:** the Orchestrator Model is the session's model (Opus). The Worker Model is Sonnet: start workers with the `Agent` tool, `subagent_type: "general-purpose"` and `model: "sonnet"`. Do not use a `fork` for this, because it always runs on the session's model.
- **Skills:** use `gk-step` for every plan step or bug-fix round, and `gk-art-brief` whenever a graphic is needed.
- **Art handoff:** write Nano Banana orders into `docs/art-samples/ORDERS.md` for Antigravity (`gk-art-fulfill`), and integrate them with `gk-art-brief` Part 2 once marked `Approved`.
- **Fresh session:** the user starts one with `/clear`.

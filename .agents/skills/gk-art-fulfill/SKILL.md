---
name: gk-art-fulfill
description: Fulfills, checks, approves, and archives Nano Banana (Gemini) image orders from docs/art-samples/ORDERS.md or docs/art-samples/ART_RESUME.txt. Use whenever the user asks to generate, fulfill, review, approve, partially approve, reject, or archive GraveKeeper art assets.
---

# Nano Banana Art Fulfillment (Antigravity)

Pairs with Claude Code's `gk-art-brief` skill via the shared queue at `docs/art-samples/ORDERS.md`. Goal: highest visual cohesion with minimum Nano Banana calls and zero wasted retries.

## Single-Session Discipline
- **One micro-batch per session:** fulfill `1–2` independent orders (max `3` only if explicitly requested), OR process `1` review/approval round. Never run all open orders in a single session.
- **State lives on disk, not in chat:** read only the top table and the requested order sections of `docs/art-samples/ORDERS.md` plus `docs/art-samples/ART_RESUME.txt`.
- **End every session ready to reset:** update `docs/art-samples/ORDERS.md`, rewrite `docs/art-samples/ART_RESUME.txt` with the exact copy-paste opening prompt for the next fresh session, and tell the user it is a good moment to start a fresh session.

## Quota Guard Rules (Hard Stops)
- **Check `Depends on` first:** never generate an order whose dependency is not `Approved` (e.g., Order 8 waits for Order 7).
- **Single-shot generation only:** call `image-generator` **once** per order. Instruct it explicitly: *"Generate exactly 1 image and return its file path immediately — NEVER auto-retry or generate a second variant."*
- **HTTP 503 capacity retry rule:** if `image-generator` fails with an HTTP 503 (`UNAVAILABLE` / no server capacity) error before producing an image, wait **1 minute** using the `schedule` tool (`DurationSeconds: 60`; never shell sleep) and retry the solo call (up to 3 consecutive 503 retries before stopping to ask the user). Do not increment `Attempts` for 503 errors that produce no image; never auto-retry a finished generated image.
- **Record every attempt immediately:** increment `Attempts` in `docs/art-samples/ORDERS.md` right after each call, even if rejected or unusable.
- **Partial-approve / Patch Sheet rule:** if `>= 80%` of cells in a multi-cell sheet (e.g., `14/16` icons) pass and only `1–2` cells miss, do **not** regenerate the whole sheet. Mark status `Partial`, record the good cells, and add only the missed cell(s) to `## Patch Sheet` at the bottom of `ORDERS.md` to batch into one cleanup call at the end.

## Mode A — Fulfill Orders (Generate + QA)
1. Read `docs/art-samples/ORDERS.md` (top table + requested order sections only). Confirm `Depends on` is satisfied.
2. Run pre-flight (`0` quota) via `pwsh -NoProfile -File`:
   - Grid sheet: `.agents/skills/gk-art-fulfill/scripts/prepare_order.ps1 -OutDir docs/art-samples/work/order-<N> -Cols <C> -Rows <R> -CanvasWidth <W> -CanvasHeight <H> -KeyColor <cyan|magenta|opaque> -Refs <paths>`
   - Paint-over strip (e.g., Order 12): add `-PadSource <strip>` to center it inside a native `9:16` canvas and emit `pad_meta.json`.
   - `prepare_order.ps1` upscales small refs (`<= 512 px`) `4×` nearest-neighbor and builds a native-aspect-ratio blueprint (`1:1`, `4:5`, `3:4`, `2:3`, `3:2`, `4:3`, `16:9`, `9:16`).
3. **Reference hygiene:** attach **2–3 positive references max** (style anchor + prepared blueprint or padded source). Never attach negative ("don't look like this") references — image models leak colors/shapes from them.
4. Call `image-generator` **once** per order using the prepared attachment paths and the order prompt (explicitly referencing the blueprint grid and exact chroma-key background `#00FFFF` cyan, `#FF00FF` magenta, or opaque background).
5. Copy the returned raw image to `docs/art-samples/candidates/order-<N>-attempt-<A>.<ext>`.
6. Run zero-quota QA via `pwsh -NoProfile -File`:
   - `.agents/skills/gk-art-fulfill/scripts/qa_candidate.ps1 -Candidate <raw> -OutPath docs/art-samples/work/order-<N>/qa_sheet.png -Cols <C> -Rows <R> -NativeCellW <NW> -NativeCellH <NH> -PreviewSize <44|24|0> -KeyColor <cyan|magenta|none> -Mode <grid|sprite4x4|single> -Reference <ref> -NeighborBg <tile>`
   - If the order has an **Import recipe**, also run `npm run art:import -- <N> --try <raw>`. It cuts the candidate exactly as the game will use it, changes no game file, and writes `compare.png` (and `walk.gif` for sheets) to `docs/art-samples/work/order-<N>/import/`. Report every `FAIL` and `NOTE` line. A clean-up note such as a swap or a scale belongs into the recipe; run it again to see the effect.
7. Inspect `qa_sheet.png` and `compare.png` with `read_file`. Report flaws honestly (grid drift, clipped limbs, edge-touching warnings, chroma halo, feet-line jumps, scale/palette mismatch vs. reference). Never praise a flawed sheet.
8. Update `ORDERS.md` (`Status: Sampled`, `Attempts`, `Candidate` path), rewrite `docs/art-samples/ART_RESUME.txt` for the review turn, and return full file paths to `qa_sheet.png`, `compare.png`, `walk.gif` and the raw candidate. The user approves the converted result, not only the raw picture. Never open anything on the user's screen.

## Mode B — Review Decision (Approve / Partial / Reject)
- **Approved:** Copy raw candidate to `docs/art-references/ref_<slug>.<ext>`, update `ORDERS.md` (`Status: Approved`, archive note), rewrite `docs/art-samples/ART_RESUME.txt` for the next micro-batch, and make sure `source` in the import recipe names the archived picture, and give the user the prompt `Integrate approved order <N>.` for Claude Code. All details belong into `ORDERS.md`, not into the prompt. (Keep slicing into `public/assets/` and code wiring in Claude Code unless the user explicitly asks Antigravity to slice them.)
- **Partial:** Copy raw candidate to `docs/art-references/ref_<slug>_base.<ext>`, set `Status: Partial` in `ORDERS.md`, list good cells, append missed cells to `## Patch Sheet`, and rewrite `docs/art-samples/ART_RESUME.txt`.
- **Rejected:** Log the exact failure cause in `ORDERS.md`, propose the single targeted prompt/blueprint fix, and rewrite `docs/art-samples/ART_RESUME.txt` for a fresh retry session. Do not auto-retry without user approval.

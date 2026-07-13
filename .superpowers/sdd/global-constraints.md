## Global Constraints

- Canvas `CS = 2170`, `PAD = Math.round(CS * 0.04)` (= 87). Field region `[PAD, CS−PAD]²`. `GRID_N = 300`. Paper `#F7E6D4`, ink `#1A1613` (rgb 26,22,19), red `#A93B2A`. Red appears ONLY in the Frontier pass.
- Determinism: `Math.random` ONLY at seed choice (`regenerate(true)`) + `randomizeAll`. Curl potential seeded from `masterSeed`; per-wave depositor starts `seededRng(masterSeed + w*9161)`, eroder starts `seededRng(masterSeed + w*7331)` (mulberry32, independent of p5 RNG); wobble reseeds from `pts[0].x*0.01+50`; no other `Math.random`.
- Wobble parity: canvas and SVG both wobble via `wobblePts`, seeded from `pts[0].x*0.01+50`. Default OFF.
- SVG pen passes, exact labels/weights: Border ink 0.9 · Streaks-light ink 0.4 · Streaks-heavy ink 0.8 · Frontier red 1.0 · Signature ink 0.9. Paths M/L-only.
- Signature: `Attrition · seed N · <W> waves · <held>% held  YYYY-MM-DD HH:MM` (W = state.wavesRun; held = Math.round(100 * fraction of GRID_N² cells with C > 0)).
- Engine constants (verbatim): `FLOW_SPEED = 6`, `CURL_H = 1.5`, `DEP_AMOUNT = 1`, `ERODE_AMOUNT = 1`, `SLOW = 0.7`, `DIVERT = 0.9`, `SLOW_FLOOR = 0.15`, `HUNT = 1.2`, `DT = 1`, `MAX_STEPS = 400`, `STALL_EPS = 0.4`, `SETTLE_EPS = 0.02`, `MIN_PTS = 2`, `HEAVY_THRESH = 0.28`. Divert/hunt gradient gate `> 1e-6` (spec "≈0" against FD-noise floor — do NOT tighten to 1e-9).
- A11y floor: sidebar CSS copied from Drift (`--muted: #969082`, `.ctrl` min-height 24px). Container div id `canvas-container`. Never regress Lighthouse a11y 100.
- Read-only sources (NEVER modify): `/Users/lukasz/genuary-2026/sketches/drift/*`, `/Users/lukasz/genuary-2026/sketches/interference/*`.
- Timeout-resilience protocol: incremental commits per step; write `.superpowers/sdd/task-N-report.md` EARLY. Controller: detect limit-killed subagents, salvage from git, CONTROLLER INLINE fallback with ledger attribution, final review by a fresh independent subagent.
- **Anti-overfit (mandatory, per Drift's build history):** transcribe brief code verbatim. If a test fails, do NOT change production code OR test thresholds/probe-locations to force a pass without reporting the conflict as DONE_WITH_CONCERNS. NEVER flip an assertion's direction to match observed data. Any test asserting an erosion/channelization *direction* must be physically justified.
- Controller note: after Task 1, add launch config `attrition` (npx serve `/Users/lukasz/genuary-2026/sketches/attrition` --listen 3465, port 3465) to `/Users/lukasz/claude/self-redaction/.claude/launch.json`.

---

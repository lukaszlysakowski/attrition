# Attrition — Design Spec (2026-07-12)

## Concept

**Attrition — two flows contest one ground.** Two particle species share a single
curl-noise field and one contested territory. **Depositors** drift and lay density,
building channels exactly as Drift does. **Eroders** drift *toward* that density — hunting
the channels — and scrub it away. A war of attrition: depositors deepen, eroders find and
scour, and the system runs in waves until building rate meets carving rate — a contested
equilibrium, a truce.

Only the depositors are visible. Their streaklines are the ink — but where eroders have won
a patch of ground, the depositor line segments crossing it are cut, leaving hard-edged
voids. The page is dense flowing channels torn by absences shaped like the invisible enemy's
territory. The eroders never draw a mark; their mark is the hole. One red line: the
**frontier** — the boundary where surviving channel meets eroded void, the truce line the
arms race drew. Square 2170×2170. Reads as corroded metal, moth-eaten cloth, a manuscript
half-scraped, a territory map with the losing side erased.

Drift's introspection turned adversarial: the field still remembers itself, but now
something is actively forgetting it.

Decisions made during brainstorming (user-approved):
- **Resolution:** settle to a contested equilibrium (truce), then plot.
- **What plots:** depositor streaklines + eroded voids (eroders are invisible; their mark is
  absence).
- **Erosion mechanic:** scrub the shared density + cull depositor line segments in scrubbed
  ground (both dynamical and visual — the field is genuinely shared).
- **Eroder behavior:** hunt deposits (attracted to density) — a genuine arms race.
- **Color:** ink depositors; red marks the contested frontier (the C=0 border), not a second
  species. Keeps the family one-red rule.
- **Name:** Attrition (geology: erosion by particles wearing down; conflict: build-rate vs
  carve-rate to equilibrium).
- **Format:** square 2170×2170.
- **Scope:** full family maker, local git repo first; GitHub publish only when asked.

## Page & livery

- Canvas 2170×2170 (`CS = 2170`), `PAD = round(CS·0.04)` (= 87). Field region `[PAD, CS−PAD]²`.
- Paper `#F7E6D4`, ink `#1A1613`, frontier red `#A93B2A` (the frontier is the ONLY red).
- Border rectangle at PAD; signature bottom-left inside border:
  `Attrition · seed N · <W> waves · <held>% held  YYYY-MM-DD HH:MM`
  (W = waves run; held = round(100 × fraction of drawable cells with C > 0)).
- House idiom: single `index.html` + `index.js`, vendored `p5.min.js`, no build step.
- Sidebar CSS copied from Drift/Interference (a11y floor: `--muted #969082`,
  `.ctrl min-height 24px`; Lighthouse a11y 100 — never regress). Container div id
  `canvas-container`.

## Engine

All work in the page-coordinate square `field region = [PAD, CS−PAD]²`. Two deposition grids
map that square to `GRID_N²` cells (`GRID_N = 300`).

### Base flow field (curl noise)

Ported verbatim from Drift: seeded value-noise potential ψ, `v_base = (∂ψ/∂y, −∂ψ/∂x)`
(finite differences), normalized to `FLOW_SPEED`. Divergence-free. Per-seed rolls: noise
scale (`Field Scale`), strength (`Field Strength`).

### Two grids and the contested field

- `D` (Float32Array GRID_N²): deposition, from depositors, clamped `≥ 0`.
- `E` (Float32Array GRID_N²): erosion/scour, from eroders, clamped `≥ 0`.
- **Contested field** `C = D − E` (can be negative). `C > 0` → depositors hold; `C ≤ 0` →
  eroders hold.
- Bilinear splat for both (Drift's `depSplat`, parameterized by target grid + amount:
  `DEP_AMOUNT = 1`, `ERODE_AMOUNT = 1`). Once per wave, `D` and `E` each get a single
  separable [1,2,1]/4 blur (channels/voids get width, not single-cell aliasing).
- Normalized helpers: `Dhat = D / max(D)`; `Cpos = max(C, 0)`; `ChatPos = Cpos / max(Cpos)`.
  Gradients via central differences (Drift's `gridGrad`, parameterized by grid).

### Bent fields (recomputed once per wave)

- **Depositor** (channelizes on the ground it still holds): with `d = ChatPos(p)` and
  `g = ∇ChatPos(p)`,
  - slow `s = max(SLOW_FLOOR 0.15, 1 − SLOW·fb·d)`,
  - divert `t = DIVERT·fb·d·rot90(unit g)` (follow the contour),
  - `v_dep = s·v_base + t·|v_base|`.
  `SLOW = 0.7`, `DIVERT = 0.9`; `fb = 1` (depositor channelization is always on; the Erosion
  control governs the eroders, not this). Divert gate `|g| > 1e-6` (Drift's spec-"≈0"
  tolerance against the FD-noise floor — do NOT tighten to 1e-9).
- **Eroder** (hunts deposits): with `hd = Dhat(p)` and `hg = ∇Dhat(p)`,
  - `v_ero = v_base + HUNT·ag·hd·(unit hg)` — steer *up* the deposition gradient, toward the
    channels. `HUNT = 1.2`. Gate `|hg| > 1e-6`.
  `ag` = erosion aggression from the Erosion control: Off → 0 (no eroders released at all),
  Gentle → 0.6, Fierce → 1.0. `ag` also scales `ERODE_AMOUNT` (Gentle deposits less scour).

### Waves & integration

Each wave `w` (two-phase FROZEN field, extends Drift's contract):
1. Freeze `v_dep` and `v_ero` (built from the current `D`, `E`).
2. Release `Pd` depositors from `seededRng(masterSeed + w·9161)` and `Pe` eroders from
   `seededRng(masterSeed + w·7331)`. Total particle budget from Count (Low/Med/High =
   800/1600/2600); split by Balance (depositor share: More-eroders 0.4 / Even 0.55 /
   More-depositors 0.7 — depositors always ≥ eroders except More-eroders). If Erosion=Off,
   `Pe = 0`. Seeding (Scattered/Edge/Clustered) as Drift's `waveStarts`, applied to both
   species.
3. Integrate every particle with RK2 midpoint (`DT = 1`, `MAX_STEPS = 400`,
   `STALL_EPS = 0.4`); depositors on `v_dep`, eroders on `v_ero`. Terminate on leaving the
   region, stalling, or the step cap. Depositor paths (≥ 2 vertices) are recorded into
   `state.paths`; eroder paths are NOT recorded (invisible).
4. Apply deposits: each depositor vertex `depSplat(D, +DEP_AMOUNT)`; each eroder vertex
   `depSplat(E, +ag·ERODE_AMOUNT)`. Clamp `D,E ≥ 0` (splat only adds; clamp guards the blur).
5. Smooth `D` and `E`; recompute maxima.

### Settle to truce

After each wave, `delta = Σ|Cₙ − Cₙ₋₁| / max(Σ|Cₙ|, ε)` over all cells. Stop when
`delta < SETTLE_EPS 0.02` (only after `w > 0`) or `w == WAVE_CAP[settle]`
(Off/Light/Full = 1/6/14). `state.wavesRun` records the count. All depositor streaklines
retained.

### Determinism

`Math.random` ONLY at seed choice + randomizeAll. Curl potential seeded from `masterSeed`;
per-wave depositor starts `seededRng(masterSeed + w·9161)`, eroder starts
`seededRng(masterSeed + w·7331)` (distinct streams, mulberry32, independent of p5 RNG). RK2
pure. Same seed → identical truce (`D`, `E`, path set, wavesRun all reproducible).

## Rendering & export

Computed once after settle, from the settled `C` field:

- **Segment culling:** a depositor path is drawn only on the stretches where `C > 0`. Walk
  each path; a vertex is "held" if `Cbilinear(vertex) > 0`. Split the path into maximal runs
  of held vertices; at a held↔lost transition, insert the interpolated `C = 0` crossing point
  as the run's endpoint (so cuts land exactly on the frontier, not one vertex early). Each
  held run ≥ 2 vertices becomes a drawn sub-polyline.
- **Class:** each sub-polyline is heavy if its mean `ChatPos` ≥ `HEAVY_THRESH 0.28`, else
  light (two ink weights).
- **Frontier (red):** marching squares at level 0 on `C` (Interference's `marchLevel`/
  `chainSegments`/`chaikin`, ported), Chaikin×2 — the exact border between held and lost.
- Draw order (back→front): paper → streaks-light → streaks-heavy → red frontier → border →
  signature.

SVG pen passes via `svgPass(label, color, weight, paths)` — M/L-only paths:

| Pass          | Color | Weight |
|---------------|-------|--------|
| Border        | ink   | 0.9    |
| Streaks-light | ink   | 0.4    |
| Streaks-heavy | ink   | 0.8    |
| Frontier      | red   | 1.0    |
| Signature     | ink   | 0.9    |

- Canvas/SVG parity: identical geometry arrays feed both renderers.
- Wobble (Style, default OFF): seeded from `pts[0].x·0.01+50` in BOTH renderers.
- Exports: SVG, PNG, PNG 4x (8680²) via `exportPNG(scale)` pixelDensity re-render (from Drift).

## Maker UI

Family sidebar (cycleCtrl / CONTROL_DEFS / setupControls / randomizeAll):

- **Field:** Scale (Fine/Med/Broad) · Strength (Low/Med/High)
- **Populations:** Count (Low/Med/High) · Balance (More-eroders/Even/More-depositors) ·
  Seeding (Scattered/Edge/Clustered)
- **Erosion:** Erosion (Off/Gentle/Fierce, default Gentle) — Off drops the eroders entirely
  (a pure-depositor, Drift-like baseline: C = D, no voids, no frontier)
- **Settle:** Settle (Off/Light/Full, default Light)
- **Style:** Wobble (On/Off, default Off)
- Buttons: randomize / refresh / svg / png / png 4x.
- Click canvas = new seed, same params. Randomize = reroll aesthetic controls + new seed
  (Wobble left as set). Refresh = new seed, same params.
- No rating/learning system.

## Testing

Node harness: `.superpowers/sdd/p5-stub.js` (seeded splitmix32) + `vm.runInContext` of the
real `index.js` (ported from drift/.superpowers/sdd/). Per-task verify scripts assert at
minimum:

1. Curl base field: divergence-free (raw curl), seed-deterministic (Drift's suite).
2. Grids: `D`, `E` splat conserves mass, clamp `≥ 0`; `C = D − E`; `Cpos = max(C,0)`;
   normalized helpers in range; gradients point uphill.
3. Bent fields: at zero density `v_dep == v_base` and `v_ero == v_base`; depositor slows on
   `ChatPos`; eroder steers UP `∇Dhat` (dot of the added term with `∇Dhat` is positive);
   Erosion=Off → `ag = 0` → `v_ero == v_base` and no eroders released.
4. Waves/settle: two-phase frozen field (`D`/`E` unmutated during a wave's advection);
   settle delta computed on `C`, terminates; Settle Off → wavesRun 1; determinism (path set
   + D + E reproducible per seed); more eroders (Balance/Erosion) → larger eroded area
   (`fraction of cells with C ≤ 0` rises).
5. Rendering: segment culling keeps only `C > 0` stretches (no drawn vertex has `C ≤ 0`
   beyond the interpolated boundary tolerance); cuts land on `C ≈ 0`; **Erosion=Off → every
   depositor path drawn whole (no cuts), no frontier polylines**; frontier is the C=0 contour
   and never crosses a drawn segment interior.
6. Export: SVG has exactly the 5 passes, M/L-only path data, red only in the Frontier pass;
   signature format correct (`held%`).
7. Multi-seed soak: 5 seeds produce non-empty held streaklines + a frontier within a time
   bound (Node stub is ~20× slower than browser — calibrate the bound to the stub, as Drift
   does).

Build process: subagent-driven development with the timeout-resilience protocol
(incremental commits, early report files, controller-inline fallback with attribution,
fresh independent final review). Given Drift's build history, apply extra anti-overfit
vigilance to the two-species dynamics tests: any test asserting a channelization/erosion
*direction* must be robust and physically justified, never flipped to match data.

## Infrastructure

- New git repo at `/Users/lukasz/genuary-2026/sketches/attrition`.
- Launch config `attrition`: `npx serve <dir> --listen 3465`, port 3465, added to
  `/Users/lukasz/claude/self-redaction/.claude/launch.json`.
- Read-only sources (never modify): `~/genuary-2026/sketches/drift/*` (advection/deposition/
  wave engine + CSS + export/wobble kit), `~/genuary-2026/sketches/interference/*`
  (marching-squares kit).
- GitHub publish deferred until the user asks.

## Lineage

Stigmergic conflict — two species writing and unwriting a shared field (ant-trail
competition, erosion vs deposition, palimpsest scraping) as pen streaklines with carved
absence. Direct descendant of [[drift-project]] (the advection+deposition engine) crossed
with [[interference-project]]'s zero-contour (here the frontier) and [[palimpsest-project]]'s
erasure-as-subject. Family: palimpsest, core-samples, second-reading, fold, watershed,
interference, drift, field-script.

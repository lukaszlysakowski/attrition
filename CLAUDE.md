# Attrition — Generative Plotter Art

## Project
A p5.js maker: TWO particle species contest one curl-noise field. Depositors build channels; eroders hunt and scrub them; the system settles to a truce, then plots the depositors' streaklines cut into voids where the eroders won, with a red frontier at the border. "Two flows contest one ground." Public repo: https://github.com/lukaszlysakowski/attrition — live maker: https://lukaszlysakowski.github.io/attrition/

## The engine (the load-bearing part)
- `rollField → runWaves → buildRender → renderAll`. Two grids: **D** (depositors, ≥0) and **E** (eroders, ≥0); contested field **C = D − E** (>0 depositors hold, ≤0 eroders hold).
- **Base field:** curl of a seeded value-noise potential, normalized to FLOW_SPEED — divergence-free (ported verbatim from Drift).
- **Depositors** channelize on the ground they still HOLD: bent field slows + diverts along the contour of `ChatPos = max(C,0)/max` (rot90 of its gradient), like Drift but on C⁺ not raw D. `fb=1` always (Erosion control governs eroders, not depositors).
- **Eroders** HUNT: steer UP the raw `∇Dhat` (toward the density depositors built — NOT rot90; the opposite geometric op from the depositor divert), scrub into E. `ag = EROSION_AG[ui.erosion]` = 0/0.6/1.0; Off releases NO eroders (Pe=0).
- **Waves (two-phase FROZEN field):** Phase 1 advects ALL depositors AND ALL eroders (no splat); Phase 2 splats D (depositor verts) + E (eroder verts, ×ag), then smoothGrid(D)/smoothGrid(E)/gridNorm. Feedback strictly between waves.
- **Settle to truce:** stop when `delta = Σ|Cₙ−Cₙ₋₁|/Σ|Cₙ| < SETTLE_EPS 0.02` (after wave 0) or the cap (Off/Light/Full = 1/6/14).
- Gradient gates `> 1e-6` (spec "≈0" against FD-noise floor — do NOT tighten to 1e-9).

## Determinism
`Math.random` ONLY at seed choice + randomizeAll. Curl potential seeded from masterSeed; per-wave DISTINCT streams — depositors `seededRng(masterSeed + w*9161)`, eroders `+w*7331` (mulberry32, independent of p5 RNG). RK2 pure; wobble reseeds in-render only. Same seed → identical truce.

## Rendering (the two-species outcome)
- Only depositors are visible. `cullPath` splits each depositor path into held (`C>0`) runs, cutting at INTERPOLATED `C=0` crossings (`t = prevC/(prevC−c)`) → hard-edged VOIDS where eroders won. Runs classed heavy/light by mean `ChatPos` vs `HEAVY_THRESH 0.28`.
- **Red frontier** = marching squares at level 0 on C (ported from Interference), GATED to CONTESTED cells (some corner `E > EROSION_EPS 1e-4`) — so it traces the truce line, NOT the mere edge of deposit coverage. Erosion=Off (E≡0) → NO frontier.
- Frontier weight tuned up (canvas 3.6, SVG Frontier pass 1.5) — reads faint otherwise at Gentle where less ground is contested.

## THE HONEST BASELINE (proof the two-species machinery isn't cosmetic)
Erosion=Off → Pe=0 → E≡0 → C=D → no cuts (paths whole), no frontier, held ≈ 99.7% (a Drift-like pure-depositor field). Interior over-cutting is EXACTLY ZERO (verified — only the outer grid-cell band, where sampleBilinear returns 0 by its bounds guard, ever cuts). Erosion strictly monotone: Off 0.002 → Gentle 0.352 → Fierce 0.601 lost fraction.

## Performance (real two-species sim — ~2× Drift)
Browser: default (Med/Light) a few seconds; Fierce/Full (14 waves) longer. Node vm-stub soak is ~20× slower — Low/Full ~125-149s/seed (a 13-min run once dropped an implementer's connection mid-build); the harness soak is Low/Light (~55-63s/seed, connection-safe), with Low/Full viability documented in `.superpowers/sdd/`.

## Data-model gotchas
- Two grids D and E are BOTH needed: an eroded void (high E) is distinguishable from merely-empty (low D, low E). `heldFrac` = fraction of GRID_N² cells with C>0.
- `eroBentField` hunt term carries a constant ×|v_base| gain (effective HUNT≈7.2 not 1.2) — uniform, direction-correct, makes the two species symmetric with the depositor divert; spec text omits the factor (accepted).
- Container id is `canvas-container` (Drift/Interference CSS targets it).

## Lineage
- Stigmergic conflict — two species writing and unwriting a shared field (ant-trail competition, erosion vs deposition, palimpsest scraping) as pen streaklines with carved absence.
- Descendant of [drift](https://github.com/lukaszlysakowski/drift) (advection+deposition engine) × [interference](https://github.com/lukaszlysakowski/interference) (zero-contour → the frontier) × [palimpsest](https://github.com/lukaszlysakowski/palimpsest) (erasure-as-subject). The family's first TWO-species piece.
- "Drift's introspection turned adversarial — the field still remembers itself, but now something is actively forgetting it." (Second Reading rereads itself, Interference tunes itself, Drift remembers itself — and Attrition forgets itself.)
- Siblings: [core-samples](https://github.com/lukaszlysakowski/core-samples), [second-reading](https://github.com/lukaszlysakowski/second-reading), [fold](https://github.com/lukaszlysakowski/fold), [watershed](https://github.com/lukaszlysakowski/watershed), [field-script](https://github.com/lukaszlysakowski/field-script)
- Design history + per-task review trail (incl. the full plan-bug fix saga): `docs/superpowers/` and `.superpowers/sdd/progress.md`

## Architecture
- `index.html` / `index.js` — single maker, no build step, p5 vendored; static serve (launch config `attrition`, npx serve port 3465)

## Palette & A11y
Square 2170×2170. Paper #F7E6D4, ink #1A1613, frontier red #A93B2A (only red on the page). Sidebar CSS from Drift/Interference (WCAG-tuned: --muted #969082, .ctrl min-height 24px) — Lighthouse a11y 100; don't regress.

## Controls
Field (Scale / Strength) · Populations (Count Low/Med/High 800/1600/2600 / Balance More-eroders/Even/More-depositors depositor-share 0.4/0.55/0.7 / Seeding Scattered/Edge/Clustered) · Erosion (Off/Gentle/Fierce; Off = pure-depositor baseline) · Settle (Off/Light/Full) · Wobble (default Off) · randomize / refresh / svg / png / png 4x · click canvas = new seed. Signature: `Attrition · seed N · <W> waves · <held>% held`. SVG passes: Border / Streaks-light / Streaks-heavy / Frontier (red) / Signature.

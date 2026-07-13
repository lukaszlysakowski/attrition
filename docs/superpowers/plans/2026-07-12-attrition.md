# Attrition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A p5.js plotter-art maker: two particle species share a curl-noise field — depositors build channels, eroders hunt and scrub them — settling to a truce; plot the depositor streaklines cut into voids where eroders won, with a red frontier at the border.

**Architecture:** Single `index.js` (+ `index.html`, vendored `p5.min.js`, no build step). Two deposition grids `D` (depositors) and `E` (eroders); contested field `C = D − E`. Pipeline per regenerate: `rollField → runWaves (per wave, two-phase frozen field: advect both species → splat D and E → settle-check) → buildRender (cull depositor segments at C≤0, classify, build C=0 frontier) → renderAll`. All geometry in `state` arrays consumed identically by canvas + SVG.

**Tech Stack:** p5.js (vendored), vanilla JS, Node harness (`vm.runInContext` + p5-stub).

**Spec:** `docs/superpowers/specs/2026-07-12-attrition-design.md` (approved).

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

### Task 1: Scaffold — page, sidebar shell, seed plumbing, harness stub

**Files:**
- Create: `index.html` (copied from Drift, retitled)
- Create: `index.js` (skeleton)
- Create: `p5.min.js` (copied)
- Create: `.superpowers/sdd/p5-stub.js` (copied)
- Test: `.superpowers/sdd/task-1-verify.js`

**Interfaces:**
- Produces: globals `CS`, `PAD`, `PAPER`, `INK`, `RED`, `GRID_N`, `COUNTS`, `BALANCE`, `WAVE_CAP`, `EROSION_AG`, `CONTROL_DEFS`, `ui`, `state`, functions `regenerate(newSeed)`, `renderAll()`, `signatureText()`, `randomizeAll()`, `setupControls()`, `drawPoly(pts)`, `wobblePts(pts)`, `seededRng(seed)`. Pipeline hooks `rollField/runWaves/buildRender` are no-op stubs.
- Consumes: nothing.

- [ ] **Step 1: Copy vendored assets**

```bash
cd /Users/lukasz/genuary-2026/sketches/attrition
cp /Users/lukasz/genuary-2026/sketches/drift/p5.min.js .
mkdir -p .superpowers/sdd
cp /Users/lukasz/genuary-2026/sketches/drift/.superpowers/sdd/p5-stub.js .superpowers/sdd/
cp /Users/lukasz/genuary-2026/sketches/drift/index.html .
```

- [ ] **Step 2: Adapt index.html**

Edit the copied `index.html`: change `<title>` to `Attrition` and the sidebar heading (`<h1>` / `.sidebar-title`) to `Attrition`. Keep the `<style>` block byte-for-byte (a11y floor). Keep container div id `canvas-container`. Confirm ids exist (grep — copied file already has them): `canvas-container`, `controls`, `btn-random`, `btn-refresh`, `btn-svg`, `btn-png`, `btn-png4`. Script tags at end of `<body>`:

```html
<script src="p5.min.js"></script>
<script src="index.js"></script>
```

- [ ] **Step 3: Write index.js skeleton**

```javascript
// Attrition — two flows contest one ground: depositors build, eroders scrub.
// Family: palimpsest / core-samples / second-reading / fold / watershed / interference / drift.

const CS = 2170;
const PAD = Math.round(CS * 0.04);
const PAPER = '#F7E6D4';
const INK = '#1A1613';
const RED = '#A93B2A';
const GRID_N = 300;
const COUNTS = [800, 1600, 2600];         // Count: Low / Med / High (total particle budget)
const BALANCE = [0.4, 0.55, 0.7];         // Balance: depositor share — More-eroders / Even / More-depositors
const EROSION_AG = [0, 0.6, 1.0];         // Erosion: Off / Gentle / Fierce (aggression)
const WAVE_CAP = [1, 6, 14];              // Settle: Off / Light / Full

const CONTROL_DEFS = [
    { key: 'scale',    label: 'Scale',    opts: ['Fine', 'Med', 'Broad'],                        def: 1 },
    { key: 'strength', label: 'Strength', opts: ['Low', 'Med', 'High'],                          def: 1 },
    { key: 'count',    label: 'Count',    opts: ['Low', 'Med', 'High'],                          def: 1 },
    { key: 'balance',  label: 'Balance',  opts: ['More-eroders', 'Even', 'More-depositors'],     def: 1 },
    { key: 'seeding',  label: 'Seeding',  opts: ['Scattered', 'Edge', 'Clustered'],              def: 0 },
    { key: 'erosion',  label: 'Erosion',  opts: ['Off', 'Gentle', 'Fierce'],                     def: 1 },
    { key: 'settle',   label: 'Settle',   opts: ['Off', 'Light', 'Full'],                        def: 1 },
    { key: 'wobble',   label: 'Wobble',   opts: ['Off', 'On'],                                   def: 0 }
];

const ui = { scale: 1, strength: 1, count: 1, balance: 1, seeding: 0, erosion: 1, settle: 1, wobble: 0 };

const state = {
    masterSeed: 1,
    field: null,        // rolled potential params
    D: null,            // Float32Array GRID_N² — deposition (depositors)
    E: null,            // Float32Array GRID_N² — erosion (eroders)
    Dmax: 1, CposMax: 1,
    paths: [],          // depositor streaklines: {pts:[{x,y}], drawn:[{pts,cls}]}
    segments: [],       // flattened drawn sub-polylines: {pts:[{x,y}], cls:0|1}
    frontier: [],       // C=0 contour polylines
    heldFrac: 0,        // fraction of cells with C>0
    wavesRun: 0
};

const ctrlButtons = {};

// --- pipeline hooks (filled by later tasks) ---
function rollField() {}
function runWaves() {}
function buildRender() {}

function regenerate(newSeed) {
    if (newSeed) state.masterSeed = Math.floor(Math.random() * 1e9);
    randomSeed(state.masterSeed);
    rollField();
    runWaves();
    buildRender();
    renderAll();
}

// mulberry32 — per-wave/species deterministic RNG, independent of p5's RNG.
function seededRng(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function wobblePts(pts) {
    if (!ui.wobble) return pts;
    randomSeed(pts[0].x * 0.01 + 50);
    return pts.map(p => ({ x: p.x + random(-1.2, 1.2), y: p.y + random(-1.2, 1.2) }));
}

function drawPoly(pts) {
    const w = wobblePts(pts);
    beginShape();
    for (const p of w) vertex(p.x, p.y);
    endShape();
}

function signatureText() {
    const d = new Date();
    const p2 = n => String(n).padStart(2, '0');
    const held = Math.round(100 * state.heldFrac);
    return `Attrition · seed ${state.masterSeed} · ${state.wavesRun} waves · ${held}% held  ` +
        `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function renderAll() {
    background(PAPER);
    noFill();
    stroke(INK);
    strokeWeight(0.9);
    for (const s of state.segments) if (s.cls === 0) drawPoly(s.pts);
    strokeWeight(1.6);
    for (const s of state.segments) if (s.cls === 1) drawPoly(s.pts);
    if (state.frontier.length) {
        stroke(RED);
        strokeWeight(2.4);
        for (const pl of state.frontier) drawPoly(pl);
    }
    stroke(INK);
    strokeWeight(2.2);
    rect(PAD, PAD, CS - 2 * PAD, CS - 2 * PAD);
    noStroke();
    fill(INK);
    textSize(26);
    textAlign(LEFT, BASELINE);
    text(signatureText(), PAD, CS - PAD + 44);
    noFill();
}

function syncControlButtons() {
    for (const def of CONTROL_DEFS) if (ctrlButtons[def.key]) ctrlButtons[def.key].textContent = def.opts[ui[def.key]];
}

function randomizeAll() {
    for (const def of CONTROL_DEFS) {
        if (def.key === 'wobble') continue;
        ui[def.key] = Math.floor(Math.random() * def.opts.length);
    }
    syncControlButtons();
    regenerate(true);
}

function setupControls() {
    const panel = document.getElementById('controls');
    for (const def of CONTROL_DEFS) {
        const row = document.createElement('div');
        row.className = 'ctrl';
        const lab = document.createElement('span');
        lab.className = 'ctrl-name';
        lab.textContent = def.label;
        const btn = document.createElement('button');
        btn.className = 'ctrl-val';
        btn.textContent = def.opts[ui[def.key]];
        btn.addEventListener('click', () => {
            ui[def.key] = (ui[def.key] + 1) % def.opts.length;
            btn.textContent = def.opts[ui[def.key]];
            regenerate(false);
        });
        ctrlButtons[def.key] = btn;
        row.appendChild(lab);
        row.appendChild(btn);
        panel.appendChild(row);
    }
    document.getElementById('btn-random').addEventListener('click', randomizeAll);
    document.getElementById('btn-refresh').addEventListener('click', () => regenerate(true));
    document.getElementById('btn-svg').addEventListener('click', () => exportSVG());
    document.getElementById('btn-png').addEventListener('click', () => exportPNG(1));
    document.getElementById('btn-png4').addEventListener('click', () => exportPNG(4));
}

function exportSVG() {}
function exportPNG(scale) {}

function setup() {
    const c = createCanvas(CS, CS);
    c.parent('canvas-container');
    pixelDensity(1);
    noLoop();
    setupControls();
    regenerate(true);
}

function draw() {}

function mousePressed() {
    if (mouseX >= 0 && mouseX <= CS && mouseY >= 0 && mouseY <= CS) regenerate(true);
}
```

Note: `.ctrl` / `.ctrl-name` / `.ctrl-val` must match the copied Drift CSS — grep the `<style>` block; if the names differ use the CSS's names in `setupControls` (CSS wins; JS adapts). Report which names you used.

- [ ] **Step 4: Write verify script**

`.superpowers/sdd/task-1-verify.js`:

```javascript
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { installP5Stub } = require('./p5-stub.js');

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'index.js'), 'utf8');
const sandbox = Object.assign({}, installP5Stub(), {
    console,
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: () => ({ catch: () => {} }),
    confirm: () => false,
    document: { getElementById: () => null, createElement: () => ({ click: () => {} }) },
    Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    window: {}
});
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(SRC, sandbox);
// const-declared globals are not sandbox properties — export explicitly for direct reads.
vm.runInContext('globalThis.state = state; globalThis.ui = ui; globalThis.CS = CS; globalThis.PAD = PAD; renderAll = function () {};', sandbox);

let pass = 0, fail = 0;
function check(name, cond, detail) {
    if (cond) { pass++; console.log(`  ok  ${name}`); }
    else { fail++; console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`); }
}

check('CS is 2170', sandbox.CS === 2170);
check('PAD is 87', sandbox.PAD === 87);
check('ui defaults', sandbox.ui.erosion === 1 && sandbox.ui.balance === 1 && sandbox.ui.settle === 1 && sandbox.ui.wobble === 0);
vm.runInContext('state.masterSeed = 123; regenerate(false);', sandbox);
check('regenerate(false) keeps seed', sandbox.state.masterSeed === 123);
const r = vm.runInContext('const g = seededRng(42); [g(), g(), g()]', sandbox);
const r2 = vm.runInContext('const h = seededRng(42); [h(), h(), h()]', sandbox);
check('seededRng deterministic + in [0,1)', JSON.stringify(r) === JSON.stringify(r2) && r.every(v => v >= 0 && v < 1), JSON.stringify(r));
const sig = vm.runInContext('signatureText()', sandbox);
check('signature format', /^Attrition · seed 123 · \d+ waves · \d+% held  \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(sig), sig);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

- [ ] **Step 5: Run verify**

Run: `cd /Users/lukasz/genuary-2026/sketches/attrition && node .superpowers/sdd/task-1-verify.js`
Expected: `6 passed, 0 failed`

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "Task 1: scaffold — page, sidebar shell, seed plumbing, harness"
```

---

### Task 2: Curl-noise base field (port from Drift)

**Files:**
- Modify: `index.js` (replace `rollField` stub; add `makeNoise2D`, `potential`, `baseField`)
- Test: `.superpowers/sdd/task-2-verify.js`

**Interfaces:**
- Consumes: `ui`, `state`, p5 `random/randomSeed`.
- Produces: `makeNoise2D(seed) → fbm(x,y)`; `rollField()` fills `state.field = {ns, strength, ox, oy, fbm}`; `potential(x,y) → number`; `baseField(x,y) → {vx, vy}` (curl of ψ, normalized to `FLOW_SPEED`). Constants `FLOW_SPEED = 6`, `CURL_H = 1.5`.

- [ ] **Step 1: Implement** — port verbatim from Drift (`~/genuary-2026/sketches/drift/index.js`). Replace the `rollField` stub with:

```javascript
const FLOW_SPEED = 6;
const CURL_H = 1.5;

function makeNoise2D(seed) {
    function hash(ix, iy) {
        let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 974634167)) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    const smooth = t => t * t * (3 - 2 * t);
    function vnoise(x, y) {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
        const u = smooth(fx), v = smooth(fy);
        return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
    }
    return function fbm(x, y) {
        return (vnoise(x, y) + 0.5 * vnoise(x * 2.07 + 19.3, y * 2.07 + 7.7)) / 1.5;
    };
}

function rollField() {
    const ns = [0.0034, 0.0022, 0.0013][ui.scale];
    const strength = [0.7, 1.0, 1.45][ui.strength];
    state.field = { ns, strength, ox: random(1000), oy: random(1000), fbm: makeNoise2D(state.masterSeed + 4099) };
}

function potential(x, y) {
    const f = state.field;
    return f.fbm(x * f.ns + f.ox, y * f.ns + f.oy) * 900 * f.strength;
}

function baseField(x, y) {
    const dpsi_dx = (potential(x + CURL_H, y) - potential(x - CURL_H, y)) / (2 * CURL_H);
    const dpsi_dy = (potential(x, y + CURL_H) - potential(x, y - CURL_H)) / (2 * CURL_H);
    let vx = dpsi_dy, vy = -dpsi_dx;
    const m = Math.hypot(vx, vy);
    if (m < 1e-9) return { vx: 0, vy: 0 };
    return { vx: (vx / m) * FLOW_SPEED, vy: (vy / m) * FLOW_SPEED };
}
```

- [ ] **Step 2: Write verify script** — port Drift's task-2 verify (same boilerplate through `check`, including globals-export line), then the four checks: raw-curl divergence-free (relative < 0.02), baseField normalized to FLOW_SPEED, Fine varies faster than Broad, determinism. (Copy `~/genuary-2026/sketches/drift/.superpowers/sdd/task-2-verify.js` body after the boilerplate verbatim.)

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-2-verify.js`
Expected: `4 passed, 0 failed`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 2: curl-noise base flow field (port from Drift)"
```

---

### Task 3: Dual grids + contested field (D, E, C)

**Files:**
- Modify: `index.js` (add grid helpers)
- Test: `.superpowers/sdd/task-3-verify.js`

**Interfaces:**
- Consumes: `state`, `GRID_N`, `CS`, `PAD`.
- Produces: constants `DEP_AMOUNT = 1`, `ERODE_AMOUNT = 1`; `pageToGrid(x,y) → {gx, gy}`; `gridsReset()` (allocate/zero `state.D`, `state.E`, set maxima 1); `splat(grid, x, y, amount)` (bilinear-add into 4 cells); `smoothGrid(grid)` (in-place single [1,2,1]/4 separable blur); `gridNorm()` (set `state.Dmax = max(D)||1`; `state.CposMax = max(max(0, D−E))||1`); `Cat(x,y) → number` (bilinear `D − E` at page point, raw); `DhatAt(x,y) → number` (bilinear `D/Dmax`, ≥0); `CposHatAt(x,y) → number` (bilinear `max(D−E,0)/CposMax`); `gridGrad(sampler, x,y) → {gx,gy}` (central-difference gradient in page units of any `sampler(x,y)`).

- [ ] **Step 1: Implement**

```javascript
const DEP_AMOUNT = 1;
const ERODE_AMOUNT = 1;

function pageToGrid(x, y) {
    const span = CS - 2 * PAD;
    return { gx: ((x - PAD) / span) * GRID_N, gy: ((y - PAD) / span) * GRID_N };
}

function gridsReset() {
    state.D = new Float32Array(GRID_N * GRID_N);
    state.E = new Float32Array(GRID_N * GRID_N);
    state.Dmax = 1;
    state.CposMax = 1;
}

function splat(grid, x, y, amount) {
    const { gx, gy } = pageToGrid(x, y);
    const ix = Math.floor(gx), iy = Math.floor(gy);
    if (ix < 0 || iy < 0 || ix >= GRID_N - 1 || iy >= GRID_N - 1) return;
    const fx = gx - ix, fy = gy - iy;
    grid[iy * GRID_N + ix]           += amount * (1 - fx) * (1 - fy);
    grid[iy * GRID_N + ix + 1]       += amount * fx * (1 - fy);
    grid[(iy + 1) * GRID_N + ix]     += amount * (1 - fx) * fy;
    grid[(iy + 1) * GRID_N + ix + 1] += amount * fx * fy;
}

function smoothGrid(grid) {
    const n = GRID_N, tmp = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const l = x > 0 ? grid[y * n + x - 1] : grid[y * n + x];
        const r = x < n - 1 ? grid[y * n + x + 1] : grid[y * n + x];
        tmp[y * n + x] = (l + 2 * grid[y * n + x] + r) / 4;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = y > 0 ? tmp[(y - 1) * n + x] : tmp[y * n + x];
        const dn = y < n - 1 ? tmp[(y + 1) * n + x] : tmp[y * n + x];
        grid[y * n + x] = (u + 2 * tmp[y * n + x] + dn) / 4;
    }
}

function gridNorm() {
    const D = state.D, E = state.E;
    let dm = 0, cm = 0;
    for (let i = 0; i < D.length; i++) {
        if (D[i] > dm) dm = D[i];
        const c = D[i] - E[i];
        if (c > cm) cm = c;
    }
    state.Dmax = dm > 1e-9 ? dm : 1;
    state.CposMax = cm > 1e-9 ? cm : 1;
}

// bilinear sample of an arbitrary per-cell value function f(idx)
function sampleBilinear(fCell, x, y) {
    const { gx, gy } = pageToGrid(x, y);
    const ix = Math.floor(gx), iy = Math.floor(gy);
    if (ix < 0 || iy < 0 || ix >= GRID_N - 1 || iy >= GRID_N - 1) return 0;
    const fx = gx - ix, fy = gy - iy, n = GRID_N;
    return fCell(iy * n + ix) * (1 - fx) * (1 - fy) + fCell(iy * n + ix + 1) * fx * (1 - fy) +
        fCell((iy + 1) * n + ix) * (1 - fx) * fy + fCell((iy + 1) * n + ix + 1) * fx * fy;
}

function Cat(x, y) { return sampleBilinear(i => state.D[i] - state.E[i], x, y); }
function DhatAt(x, y) { return sampleBilinear(i => state.D[i] / state.Dmax, x, y); }
function CposHatAt(x, y) { return sampleBilinear(i => Math.max(state.D[i] - state.E[i], 0) / state.CposMax, x, y); }

function gridGrad(sampler, x, y) {
    const h = (CS - 2 * PAD) / GRID_N;
    return { gx: (sampler(x + h, y) - sampler(x - h, y)) / (2 * h), gy: (sampler(x, y + h) - sampler(x, y - h)) / (2 * h) };
}
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-3-verify.js` (boilerplate through `check`, then):

```javascript
// splat conserves mass into a grid
const mass = vm.runInContext(`(function(){ gridsReset(); splat(state.D, 1000, 1000, 1); let s=0; for(let i=0;i<state.D.length;i++) s+=state.D[i]; return s; })()`, sandbox);
check('splat conserves mass (=1)', Math.abs(mass - 1) < 1e-6, `${mass}`);

// out-of-region splat is a no-op
const oob = vm.runInContext(`(function(){ gridsReset(); splat(state.E, 5, 5, 1); let s=0; for(let i=0;i<state.E.length;i++) s+=state.E[i]; return s; })()`, sandbox);
check('out-of-region splat no-op', oob === 0, `${oob}`);

// C = D - E; Cat samples it; a scrubbed cell goes negative
const cvals = vm.runInContext(`
    (function(){
        gridsReset();
        for(let i=0;i<40;i++) splat(state.D, 1000, 1000, 1);
        for(let i=0;i<80;i++) splat(state.E, 1000, 1000, 1);  // eroders win here
        smoothGrid(state.D); smoothGrid(state.E); gridNorm();
        return [Cat(1000,1000), DhatAt(1000,1000), CposHatAt(1000,1000)];
    })()
`, sandbox);
check('Cat negative where E>D', cvals[0] < 0, `${cvals[0]}`);
check('DhatAt in [0,1]', cvals[1] > 0 && cvals[1] <= 1.0001, `${cvals[1]}`);
check('CposHatAt is 0 where C<0', cvals[2] === 0, `${cvals[2]}`);

// CposHat positive where depositors dominate
const held = vm.runInContext(`
    (function(){
        gridsReset();
        for(let i=0;i<60;i++) splat(state.D, 1200, 1000, 1);
        smoothGrid(state.D); smoothGrid(state.E); gridNorm();
        return [Cat(1200,1000), CposHatAt(1200,1000)];
    })()
`, sandbox);
check('held ground: C>0 and CposHat>0', held[0] > 0 && held[1] > 0.3, JSON.stringify(held));

// gradient of Dhat points uphill toward a deposit pile
const grad = vm.runInContext(`
    (function(){
        gridsReset();
        for(let i=0;i<40;i++) splat(state.D, 1200, 1000, 1);
        smoothGrid(state.D); gridNorm();
        return gridGrad(DhatAt, 1190, 1000);  // ~1.5 cells left of pile
    })()
`, sandbox);
check('∇Dhat points uphill (gx>0 left of pile)', grad.gx > 0, JSON.stringify(grad));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

Note: the gradient probe is 1.5 cells from the pile (learned from Drift — a probe 7+ cells away reads zero after a single blur). Cell ≈ (2170−174)/300 ≈ 6.65px, so 1190 is ~1.5 cells left of 1200.

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-3-verify.js`
Expected: `7 passed, 0 failed`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 3: dual grids D/E + contested field C"
```

---

### Task 4: Two bent fields — depositor channelize, eroder hunt

**Files:**
- Modify: `index.js` (add `depBentField`, `eroBentField`, feedback constants)
- Test: `.superpowers/sdd/task-4-verify.js`

**Interfaces:**
- Consumes: `baseField` (Task 2), `CposHatAt`/`DhatAt`/`gridGrad` (Task 3), `ui.erosion`.
- Produces: constants `SLOW = 0.7`, `DIVERT = 0.9`, `SLOW_FLOOR = 0.15`, `HUNT = 1.2`; `depBentField(x,y) → {vx,vy}` (base slowed by `CposHat` + diverted along its contour; at zero density returns `baseField`); `eroBentField(x,y) → {vx,vy}` (base + steering UP `∇Dhat` toward deposits, scaled by erosion aggression `ag = EROSION_AG[ui.erosion]`; at `ag==0` or zero gradient returns `baseField`).

- [ ] **Step 1: Implement**

```javascript
const SLOW = 0.7;
const DIVERT = 0.9;
const SLOW_FLOOR = 0.15;
const HUNT = 1.2;

// Depositors channelize on the ground they still HOLD (Cpos), like Drift but on C⁺ not raw D.
function depBentField(x, y) {
    const v = baseField(x, y);
    const d = CposHatAt(x, y);
    if (d <= 0) return v;
    const s = Math.max(SLOW_FLOOR, 1 - SLOW * d);
    const g = gridGrad(CposHatAt, x, y);
    const gm = Math.hypot(g.gx, g.gy);
    let tx = 0, ty = 0;
    if (gm > 1e-6) {
        const ux = -g.gy / gm, uy = g.gx / gm;      // rot90 of unit gradient (follow the contour)
        const speed = Math.hypot(v.vx, v.vy);
        tx = DIVERT * d * ux * speed;
        ty = DIVERT * d * uy * speed;
    }
    return { vx: s * v.vx + tx, vy: s * v.vy + ty };
}

// Eroders HUNT: steer up the deposition gradient toward the channels depositors built.
function eroBentField(x, y) {
    const v = baseField(x, y);
    const ag = EROSION_AG[ui.erosion];
    if (ag === 0) return v;
    const hd = DhatAt(x, y);
    if (hd <= 0) return v;
    const g = gridGrad(DhatAt, x, y);
    const gm = Math.hypot(g.gx, g.gy);
    if (gm <= 1e-6) return v;
    const ux = g.gx / gm, uy = g.gy / gm;           // UP the gradient (toward more density)
    const speed = Math.hypot(v.vx, v.vy);
    return { vx: v.vx + HUNT * ag * hd * ux * speed, vy: v.vy + HUNT * ag * hd * uy * speed };
}
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-4-verify.js` (boilerplate through `check`, then):

```javascript
vm.runInContext('ui.scale = 1; ui.strength = 1; ui.erosion = 2; state.masterSeed = 4242; regenerate(false);', sandbox);

// zero density → both bent fields == base
const eq = vm.runInContext(`
    (function(){
        gridsReset(); gridNorm();
        const b = baseField(900,900), dp = depBentField(900,900), er = eroBentField(900,900);
        return Math.abs(b.vx-dp.vx)+Math.abs(b.vy-dp.vy)+Math.abs(b.vx-er.vx)+Math.abs(b.vy-er.vy);
    })()
`, sandbox);
check('zero density → dep & ero == base', eq < 1e-9, `${eq}`);

// Erosion=Off → ag=0 → eroBentField == base even with deposits present
const offEq = vm.runInContext(`
    (function(){
        ui.erosion = 0;
        gridsReset(); for(let i=0;i<40;i++) splat(state.D, 900,900,1); smoothGrid(state.D); gridNorm();
        const b = baseField(900,900), er = eroBentField(900,900);
        ui.erosion = 2;
        return Math.abs(b.vx-er.vx)+Math.abs(b.vy-er.vy);
    })()
`, sandbox);
check('Erosion=Off → eroder unbent', offEq < 1e-9, `${offEq}`);

// depositor slows along-flow speed where it holds ground (Cpos>0)
const slowed = vm.runInContext(`
    (function(){
        gridsReset(); for(let i=0;i<60;i++) splat(state.D, 900,900,1); smoothGrid(state.D); gridNorm();
        const b = baseField(900,900), t = depBentField(900,900);
        const bs = Math.hypot(b.vx,b.vy);
        const proj = (t.vx*b.vx + t.vy*b.vy)/bs;   // along-base component
        return [proj, bs, bs*0.15];
    })()
`, sandbox);
check('depositor slows on held ground', slowed[0] < slowed[1] && slowed[0] >= slowed[2] - 1e-6, JSON.stringify(slowed));

// eroder steers UP ∇Dhat: the added steering term has POSITIVE dot with ∇Dhat (toward density)
const hunts = vm.runInContext(`
    (function(){
        gridsReset(); for(let i=0;i<60;i++) splat(state.D, 1200,1000,1); smoothGrid(state.D); gridNorm();
        const x=1190,y=1000;                       // beside the pile, real gradient
        const b = baseField(x,y), er = eroBentField(x,y);
        const g = gridGrad(DhatAt, x, y);
        const addx = er.vx - b.vx, addy = er.vy - b.vy;
        return addx*g.gx + addy*g.gy;              // dot(steering, ∇Dhat)
    })()
`, sandbox);
check('eroder steers up ∇Dhat (dot>0)', hunts > 1e-6, `${hunts}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-4-verify.js`
Expected: `5 passed, 0 failed`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 4: two bent fields — depositor channelize + eroder hunt"
```

---

### Task 5: Waves — two-species advection, settle to truce

**Files:**
- Modify: `index.js` (replace `runWaves` stub; add `inRegion`, `waveStarts`, `advect`, `sumAbs`)
- Test: `.superpowers/sdd/task-5-verify.js`

**Interfaces:**
- Consumes: `depBentField`/`eroBentField` (Task 4), grids (Task 3), `COUNTS`/`BALANCE`/`EROSION_AG`/`WAVE_CAP`, `ui`, `seededRng`.
- Produces: `inRegion(x,y) → bool`; `waveStarts(rng, P) → [{x,y}]` (P seeded starts per Seeding control, using the passed rng); `advect(start, bentFn) → [{x,y}]` (one RK2 streakline on the given frozen field); `runWaves()` fills `state.paths` (depositor polylines only), `state.wavesRun`, and leaves `state.D`/`state.E`/maxima at the settled truce.

- [ ] **Step 1: Implement**

```javascript
const DT = 1;
const MAX_STEPS = 400;
const STALL_EPS = 0.4;
const SETTLE_EPS = 0.02;
const MIN_PTS = 2;

function inRegion(x, y) { return x >= PAD && x <= CS - PAD && y >= PAD && y <= CS - PAD; }

function waveStarts(rng, P) {
    const span = CS - 2 * PAD, pts = [];
    if (ui.seeding === 0) {
        for (let i = 0; i < P; i++) pts.push({ x: PAD + rng() * span, y: PAD + rng() * span });
    } else if (ui.seeding === 1) {
        const side = Math.floor(rng() * 4);
        for (let i = 0; i < P; i++) {
            const t = rng(), inset = PAD + rng() * span * 0.04;
            if (side === 0) pts.push({ x: PAD + t * span, y: inset });
            else if (side === 1) pts.push({ x: CS - inset, y: PAD + t * span });
            else if (side === 2) pts.push({ x: PAD + t * span, y: CS - inset });
            else pts.push({ x: inset, y: PAD + t * span });
        }
    } else {
        const nBlobs = 2 + Math.floor(rng() * 3), blobs = [];
        for (let b = 0; b < nBlobs; b++) blobs.push({ cx: PAD + rng() * span, cy: PAD + rng() * span, r: span * (0.04 + rng() * 0.06) });
        for (let i = 0; i < P; i++) {
            const b = blobs[Math.floor(rng() * nBlobs)];
            const a = rng() * Math.PI * 2, rad = b.r * Math.sqrt(rng());
            pts.push({ x: b.cx + Math.cos(a) * rad, y: b.cy + Math.sin(a) * rad });
        }
    }
    return pts;
}

function advect(start, bentFn) {
    const pts = [{ x: start.x, y: start.y }];
    let x = start.x, y = start.y;
    for (let step = 0; step < MAX_STEPS; step++) {
        const k1 = bentFn(x, y);
        const k2 = bentFn(x + 0.5 * DT * k1.vx, y + 0.5 * DT * k1.vy);
        const nx = x + DT * k2.vx, ny = y + DT * k2.vy;
        if (Math.hypot(nx - x, ny - y) < STALL_EPS) break;
        x = nx; y = ny;
        pts.push({ x, y });
        if (!inRegion(x, y)) break;
    }
    return pts;
}

function sumAbs(a) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i]); return s; }

function runWaves() {
    gridsReset();
    gridNorm();
    state.paths = [];
    const maxWaves = WAVE_CAP[ui.settle];
    const total = COUNTS[ui.count];
    const depShare = BALANCE[ui.balance];
    const ag = EROSION_AG[ui.erosion];
    const Pd = Math.round(total * depShare);
    const Pe = ag === 0 ? 0 : total - Pd;
    let prevC = null;
    state.wavesRun = 0;
    for (let w = 0; w < maxWaves; w++) {
        const before = new Float32Array(state.D.length);
        for (let i = 0; i < before.length; i++) before[i] = state.D[i] - state.E[i];   // C before
        // Phase 1: advect BOTH species on the frozen field (no splatting yet)
        const depRng = seededRng((state.masterSeed + w * 9161) >>> 0);
        const eroRng = seededRng((state.masterSeed + w * 7331) >>> 0);
        const depStarts = waveStarts(depRng, Pd);
        const eroStarts = Pe > 0 ? waveStarts(eroRng, Pe) : [];
        const depPaths = [];
        for (const s of depStarts) { const p = advect(s, depBentField); if (p.length >= MIN_PTS) depPaths.push(p); }
        const eroPaths = [];
        for (const s of eroStarts) { const p = advect(s, eroBentField); if (p.length >= MIN_PTS) eroPaths.push(p); }
        // Phase 2: apply all deposits (+D) and all scour (+E), THEN smooth/normalize
        for (const p of depPaths) { state.paths.push({ pts: p }); for (const v of p) splat(state.D, v.x, v.y, DEP_AMOUNT); }
        for (const p of eroPaths) { for (const v of p) splat(state.E, v.x, v.y, ag * ERODE_AMOUNT); }
        smoothGrid(state.D); smoothGrid(state.E); gridNorm();
        state.wavesRun = w + 1;
        // settle delta on C
        let diff = 0, cabs = 0;
        for (let i = 0; i < state.D.length; i++) { const c = state.D[i] - state.E[i]; diff += Math.abs(c - before[i]); cabs += Math.abs(c); }
        const delta = diff / Math.max(cabs, 1e-9);
        if (w > 0 && delta < SETTLE_EPS) break;
    }
}
```

Note: eroder paths are advected and splatted but NOT recorded into `state.paths` (eroders are invisible). Frozen-field contract: no `splat`/`smoothGrid`/`gridNorm` runs until every particle of the wave (both species) has been advected — Phase 1 fully precedes Phase 2.

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-5-verify.js` (boilerplate through `check`, then — use Low count for speed):

```javascript
vm.runInContext('ui.scale=1; ui.strength=1; ui.count=0; ui.balance=1; ui.seeding=0; ui.erosion=1; ui.settle=2; state.masterSeed=4242; regenerate(false);', sandbox);
const st = sandbox.state;

check('depositor paths produced', st.paths.length > 0, `${st.paths.length}`);
check('all paths >=2 pts', st.paths.every(p => p.pts.length >= 2));
check('all vertices in region (±35px overshoot)', st.paths.every(p => p.pts.every(v => v.x >= 87 - 35 && v.x <= 2170 - 87 + 35 && v.y >= 87 - 35 && v.y <= 2170 - 87 + 35)));

// Settle Off → wavesRun 1
vm.runInContext('ui.settle = 0; regenerate(false);', sandbox);
check('Settle Off → wavesRun == 1', sandbox.state.wavesRun === 1, `${sandbox.state.wavesRun}`);
vm.runInContext('ui.settle = 2; regenerate(false);', sandbox);
check('Settle Full → wavesRun in [1,14]', sandbox.state.wavesRun >= 1 && sandbox.state.wavesRun <= 14, `${sandbox.state.wavesRun}`);

// Erosion=Off → E all zero (no eroders released) → C = D everywhere (C never negative)
vm.runInContext('ui.erosion = 0; ui.count = 0; ui.settle = 1; state.masterSeed = 909; regenerate(false);', sandbox);
const offNoErode = vm.runInContext(`(function(){ let eSum=0,neg=0; for(let i=0;i<state.E.length;i++){ eSum+=state.E[i]; if(state.D[i]-state.E[i]<0) neg++; } return [eSum, neg]; })()`, sandbox);
check('Erosion=Off → E is all zero', offNoErode[0] === 0, `${offNoErode[0]}`);
check('Erosion=Off → no cell has C<0', offNoErode[1] === 0, `${offNoErode[1]}`);

// more erosion → larger eroded area (fraction of cells with C<=0 rises Off→Fierce)
const lostFrac = (ero) => vm.runInContext(`
    (function(){
        ui.erosion = ${ero}; ui.count = 1; ui.balance = 0; ui.settle = 1; state.masterSeed = 707; regenerate(false);
        let lost = 0; for(let i=0;i<state.D.length;i++) if (state.D[i]-state.E[i] <= 0) lost++;
        return lost / state.D.length;
    })()
`, sandbox);
const lostOff = lostFrac(0), lostFierce = lostFrac(2);
check('Fierce erosion loses more ground than Off', lostFierce > lostOff, `off ${lostOff.toFixed(3)} vs fierce ${lostFierce.toFixed(3)}`);

// determinism
vm.runInContext('ui.erosion=1; ui.count=0; ui.balance=1; ui.settle=1; state.masterSeed=55; regenerate(false); globalThis.__a = JSON.stringify(state.paths.slice(0,5).map(p=>p.pts.length)) + state.wavesRun + state.D[5000].toFixed(4);', sandbox);
vm.runInContext('state.masterSeed=55; regenerate(false); globalThis.__b = JSON.stringify(state.paths.slice(0,5).map(p=>p.pts.length)) + state.wavesRun + state.D[5000].toFixed(4);', sandbox);
check('determinism: paths + D + wavesRun', sandbox.__a === sandbox.__b);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

If `Fierce erosion loses more ground than Off` fails, do NOT weaken it — report it; it points to HUNT/ERODE_AMOUNT (Task 4) or the split (Task 5), a real dynamics issue.

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-5-verify.js`
Expected: `9 passed, 0 failed` (slow — full wave engine at Low count; be patient)

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 5: waves — two-species advection, settle to truce"
```

---

### Task 6: Render build — segment culling, classes, frontier

**Files:**
- Modify: `index.js` (replace `buildRender` stub; add `cullPath`, `samplePt`, `marchCell`, `chainSegments`, `chaikin`, `marchLevelC`)
- Test: `.superpowers/sdd/task-6-verify.js`

**Interfaces:**
- Consumes: `state.paths`, `Cat`/`CposHatAt` (Task 3), `GRID_N`, marching-squares kit (ported from Interference).
- Produces: `cullPath(pts) → [{pts, cls}]` (split a depositor path into held (`C>0`) sub-polylines, cutting at interpolated `C=0` crossings; class heavy if mean `CposHat` ≥ `HEAVY_THRESH 0.28`); `buildRender()` fills `state.segments` (all sub-polylines), `state.frontier` (C=0 contour polylines via marching squares on the C grid), `state.heldFrac` (fraction of cells with C>0). Constant `HEAVY_THRESH = 0.28`.

- [ ] **Step 1: Implement** (marching-squares helpers ported verbatim from Interference `~/genuary-2026/sketches/interference/index.js`)

```javascript
const HEAVY_THRESH = 0.28;

// Split a depositor path into held (C>0) runs, cutting at interpolated C=0 crossings.
function cullPath(pts) {
    const runs = [];
    let cur = [];
    let prev = pts[0], prevC = Cat(prev.x, prev.y);
    if (prevC > 0) cur.push(prev);
    for (let i = 1; i < pts.length; i++) {
        const p = pts[i], c = Cat(p.x, p.y);
        if ((prevC > 0) !== (c > 0)) {
            // crossing: interpolate the C=0 point between prev and p
            const t = prevC / (prevC - c);   // prevC>0,c<=0 or vice versa → t in (0,1]
            const cx = prev.x + t * (p.x - prev.x), cy = prev.y + t * (p.y - prev.y);
            if (prevC > 0) { cur.push({ x: cx, y: cy }); if (cur.length >= 2) runs.push(cur); cur = []; }
            else { cur = [{ x: cx, y: cy }]; }
        }
        if (c > 0) cur.push(p);
        prev = p; prevC = c;
    }
    if (cur.length >= 2) runs.push(cur);
    // classify each run by mean CposHat
    return runs.map(run => {
        let sum = 0; for (const v of run) sum += CposHatAt(v.x, v.y);
        const mean = sum / run.length;
        return { pts: run, cls: mean >= HEAVY_THRESH ? 1 : 0 };
    });
}

function samplePt(gx, gy) {
    const cell = (CS - 2 * PAD) / GRID_N;
    return { x: PAD + (gx + 0.5) * cell, y: PAD + (gy + 0.5) * cell };
}

function marchCell(x, y, v00, v10, v01, v11, lv, segs) {
    let c = 0;
    if (v00 >= lv) c |= 1;
    if (v10 >= lv) c |= 2;
    if (v11 >= lv) c |= 4;
    if (v01 >= lv) c |= 8;
    if (c === 0 || c === 15) return;
    const t = (a, b) => (lv - a) / (b - a);
    const top = () => [x + t(v00, v10), y], bottom = () => [x + t(v01, v11), y + 1];
    const left = () => [x, y + t(v00, v01)], right = () => [x + 1, y + t(v10, v11)];
    const add = (p, q) => segs.push([p[0], p[1], q[0], q[1]]);
    switch (c) {
        case 1: case 14: add(left(), top()); break;
        case 2: case 13: add(top(), right()); break;
        case 3: case 12: add(left(), right()); break;
        case 4: case 11: add(right(), bottom()); break;
        case 6: case 9: add(top(), bottom()); break;
        case 7: case 8: add(left(), bottom()); break;
        case 5: { const mid = (v00 + v10 + v01 + v11) / 4 >= lv; if (mid) { add(left(), top()); add(right(), bottom()); } else { add(left(), bottom()); add(top(), right()); } break; }
        case 10: { const mid = (v00 + v10 + v01 + v11) / 4 >= lv; if (mid) { add(top(), right()); add(left(), bottom()); } else { add(left(), top()); add(right(), bottom()); } break; }
    }
}

function chainSegments(segs, keyFn) {
    const key = keyFn || ((x, y) => x + ',' + y);
    const adj = new Map();
    const addAdj = (k, si) => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(si); };
    segs.forEach((s, si) => { addAdj(key(s[0], s[1]), si); addAdj(key(s[2], s[3]), si); });
    const used = new Uint8Array(segs.length), chains = [];
    for (let si = 0; si < segs.length; si++) {
        if (used[si]) continue;
        used[si] = 1;
        const chain = [[segs[si][0], segs[si][1]], [segs[si][2], segs[si][3]]];
        for (const end of [1, 0]) {
            while (true) {
                const tip = end ? chain[chain.length - 1] : chain[0];
                const cands = (adj.get(key(tip[0], tip[1])) || []).filter(j => !used[j]);
                if (!cands.length) break;
                const j = cands[0]; used[j] = 1;
                const s = segs[j];
                const other = (Math.abs(s[0] - tip[0]) < 1e-9 && Math.abs(s[1] - tip[1]) < 1e-9) ? [s[2], s[3]] : [s[0], s[1]];
                if (end) chain.push(other); else chain.unshift(other);
            }
        }
        chains.push(chain);
    }
    return chains;
}

function chaikin(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
        out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out.push(pts[pts.length - 1]);
    return out;
}

// marching squares at level 0 on the C grid (C = D − E), but ONLY in contested cells —
// those where erosion is actually present (some corner E > EROSION_EPS). Otherwise C = D
// crosses 0 merely at the EDGE of deposit coverage, which is not a frontier. This makes the
// frontier the true truce line (where the two armies met), and gives Erosion=Off (E≡0) an
// empty frontier as the spec requires.
const EROSION_EPS = 1e-4;
function marchLevelC() {
    const n = GRID_N, D = state.D, E = state.E, segs = [];
    const cval = i => D[i] - E[i];
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
        const e00 = E[y * n + x], e10 = E[y * n + x + 1], e01 = E[(y + 1) * n + x], e11 = E[(y + 1) * n + x + 1];
        if (e00 < EROSION_EPS && e10 < EROSION_EPS && e01 < EROSION_EPS && e11 < EROSION_EPS) continue; // uncontested cell
        marchCell(x, y, cval(y * n + x), cval(y * n + x + 1), cval((y + 1) * n + x), cval((y + 1) * n + x + 1), 0, segs);
    }
    const fkey = (x, y) => x.toFixed(6) + ',' + y.toFixed(6);
    return chainSegments(segs, fkey).map(ch => chaikin(chaikin(ch.map(gp => samplePt(gp[0], gp[1])))));
}

function buildRender() {
    state.segments = [];
    for (const p of state.paths) for (const seg of cullPath(p.pts)) state.segments.push(seg);
    state.frontier = state.D ? marchLevelC() : [];
    let held = 0;
    if (state.D) for (let i = 0; i < state.D.length; i++) if (state.D[i] - state.E[i] > 0) held++;
    state.heldFrac = state.D ? held / state.D.length : 0;
}
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-6-verify.js` (boilerplate through `check`, then):

```javascript
vm.runInContext('ui.scale=1; ui.strength=1; ui.count=1; ui.balance=0; ui.seeding=0; ui.erosion=2; ui.settle=1; state.masterSeed=4242; regenerate(false);', sandbox);
const st = sandbox.state;

check('segments produced', st.segments.length > 0, `${st.segments.length}`);
check('every segment classified 0/1', st.segments.every(s => s.cls === 0 || s.cls === 1));
check('every segment >=2 pts', st.segments.every(s => s.pts.length >= 2));

// no drawn vertex sits on lost ground (C>0 held) — allow a tiny boundary tolerance for the interpolated cut point
const allHeld = vm.runInContext(`
    (function(){
        let bad = 0, checked = 0;
        for (const s of state.segments) for (let i = 1; i < s.pts.length - 1; i++) { checked++; if (Cat(s.pts[i].x, s.pts[i].y) < -1e-6) bad++; }
        return [bad, checked];
    })()
`, sandbox);
check('interior segment vertices are on held ground (C>0)', allHeld[0] === 0, `${allHeld[0]}/${allHeld[1]} on lost ground`);

check('frontier exists at Fierce erosion', st.frontier.length > 0, `${st.frontier.length}`);
check('heldFrac in (0,1)', st.heldFrac > 0 && st.heldFrac < 1, `${st.heldFrac}`);

// Erosion=Off → no cuts (every path drawn whole) and no frontier
vm.runInContext('ui.erosion = 0; ui.count = 0; ui.settle = 1; state.masterSeed = 909; regenerate(false);', sandbox);
const offSt = sandbox.state;
// With no erosion, C = D ≥ 0 everywhere a depositor went, so each retained path yields
// exactly one run (no mid-path cuts). Segment count should closely match path count.
const segCount = offSt.segments.length, pathCount = offSt.paths.length;
check('Erosion=Off → segments ~ paths (no mid-path cuts)', Math.abs(segCount - pathCount) <= 2, `segs ${segCount} paths ${pathCount}`);
check('Erosion=Off → no frontier (E is empty)', offSt.frontier.length === 0, `${offSt.frontier.length}`);

// determinism
vm.runInContext('ui.erosion=2; ui.count=0; state.masterSeed=88; regenerate(false); globalThis.__c1 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
vm.runInContext('state.masterSeed=88; regenerate(false); globalThis.__c2 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
check('determinism: segments + frontier + heldFrac', sandbox.__c1 === sandbox.__c2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

Note on the `Erosion=Off → segments count ~ paths` check: with no erosion `C = D ≥ 0` everywhere a depositor deposited, so a depositor path is drawn as (at most) one run — segment count should be within ±1 of path count (a path could in principle start on a cell with C exactly 0 before its own deposit registers, but two-phase splatting means C reflects prior waves; the ±1 tolerance absorbs boundary rounding). If this check is far off (segments ≫ paths at Erosion=Off), that's a real culling bug — report it, do not loosen the tolerance.

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-6-verify.js`
Expected: `9 passed, 0 failed` (slow — full wave engine; be patient)

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 6: render build — segment culling, classes, C=0 frontier"
```

---

### Task 7: Export — SVG pen passes + PNG

**Files:**
- Modify: `index.js` (replace `exportSVG`/`exportPNG` stubs; add `polyToPath`, `svgPass`, `buildSVG`)
- Test: `.superpowers/sdd/task-7-verify.js`

**Interfaces:**
- Consumes: `state.segments/frontier`, `wobblePts`, `signatureText`.
- Produces: `buildSVG() → string` (5 passes: Border, Streaks-light, Streaks-heavy, Frontier, Signature; M/L-only; red only in Frontier); `exportSVG()` downloads; `exportPNG(scale)` re-renders + saves.

- [ ] **Step 1: Implement**

```javascript
function polyToPath(pts) {
    const w = wobblePts(pts);
    let d = `M ${w[0].x.toFixed(2)} ${w[0].y.toFixed(2)}`;
    for (let i = 1; i < w.length; i++) d += ` L ${w[i].x.toFixed(2)} ${w[i].y.toFixed(2)}`;
    return d;
}

function svgPass(label, color, weight, paths) {
    if (!paths.length) return '';
    let s = `  <g id="${label}" inkscape:groupmode="layer" inkscape:label="${label}" ` +
        `stroke="${color}" stroke-width="${weight}" fill="none" stroke-linecap="round" stroke-linejoin="round">\n`;
    for (const d of paths) s += `    <path d="${d}"/>\n`;
    s += '  </g>\n';
    return s;
}

function buildSVG() {
    const light = [], heavy = [];
    for (const s of state.segments) (s.cls === 1 ? heavy : light).push(polyToPath(s.pts));
    const frontierPaths = state.frontier.map(polyToPath);
    const borderPath = `M ${PAD} ${PAD} L ${CS - PAD} ${PAD} L ${CS - PAD} ${CS - PAD} L ${PAD} ${CS - PAD} L ${PAD} ${PAD}`;
    let s = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ` +
        `width="${CS}" height="${CS}" viewBox="0 0 ${CS} ${CS}">\n`;
    s += `  <rect width="${CS}" height="${CS}" fill="${PAPER}"/>\n`;
    s += svgPass('Border', INK, 0.9, [borderPath]);
    s += svgPass('Streaks-light', INK, 0.4, light);
    s += svgPass('Streaks-heavy', INK, 0.8, heavy);
    s += svgPass('Frontier', RED, 1.0, frontierPaths);
    s += `  <g id="Signature" inkscape:groupmode="layer" inkscape:label="Signature">\n` +
        `    <text x="${PAD}" y="${CS - PAD + 44}" font-family="monospace" font-size="26" fill="${INK}">${signatureText()}</text>\n  </g>\n`;
    s += '</svg>\n';
    return s;
}

function exportSVG() {
    const blob = new Blob([buildSVG()], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `attrition-seed${state.masterSeed}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
}

function exportPNG(scale) {
    pixelDensity(scale);
    renderAll();
    saveCanvas(`attrition-seed${state.masterSeed}-${scale}x`, 'png');
    pixelDensity(1);
    renderAll();
}
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-7-verify.js` (boilerplate through `check`, then):

```javascript
vm.runInContext('ui.scale=1; ui.strength=1; ui.count=0; ui.balance=0; ui.erosion=2; ui.settle=1; ui.wobble=0; state.masterSeed=4242; regenerate(false);', sandbox);
const svg = vm.runInContext('buildSVG()', sandbox);

const labels = ['Border', 'Streaks-light', 'Streaks-heavy', 'Frontier', 'Signature'];
for (const l of labels) check(`pass present: ${l}`, svg.includes(`inkscape:label="${l}"`));
check('exactly 5 layer groups', (svg.match(/inkscape:groupmode="layer"/g) || []).length === 5);

// red only in the Frontier pass (reference the RED constant, not a hardcoded literal)
const redHex = vm.runInContext('RED', sandbox);
const groups = svg.split('<g ').slice(1);
let redOK = true;
for (const g of groups) if (g.includes(redHex) && !g.startsWith('id="Frontier"')) redOK = false;
check('red only in Frontier', redOK);

const ds = [...svg.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
check('paths exist', ds.length > 5, `${ds.length}`);
check('M/L-only paths', ds.every(d => /^M( -?\d+(\.\d+)?){2}( L( -?\d+(\.\d+)?){2})+$/.test(d.replace(/ +/g, ' '))));
check('viewBox correct', svg.includes('viewBox="0 0 2170 2170"'));
check('signature in svg', /Attrition · seed 4242 · \d+ waves · \d+% held/.test(svg));

vm.runInContext('ui.wobble = 1;', sandbox);
const w1 = vm.runInContext('buildSVG()', sandbox);
const w2 = vm.runInContext('buildSVG()', sandbox);
check('wobble deterministic across builds', w1 === w2);
check('wobble changes geometry', w1 !== svg);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-7-verify.js`
Expected: `12 passed, 0 failed`

Note: if `saveCanvas`/`pixelDensity` are missing from the p5-stub, add no-ops to the SANDBOX object in the verify, not the stub file.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 7: SVG pen passes + PNG/PNG-4x export"
```

---

### Task 8: README + full-pipeline integration + multi-seed soak

**Files:**
- Create: `README.md`
- Test: `.superpowers/sdd/task-8-verify.js`
- Modify: `index.js` only if a defect is found.

**Interfaces:**
- Consumes: everything.
- Produces: docs + end-to-end control-effects + timed multi-seed soak.

- [ ] **Step 1: Write README.md**

```markdown
# Attrition

Two flows contest one ground. Depositors drift through a curl-noise field and lay density,
building channels; eroders drift *toward* that density — hunting the channels — and scrub it
away. A war of attrition: the system runs in waves until building rate meets carving rate, a
contested equilibrium, a truce.

Only the depositors are visible. Their streaklines are the ink — but where eroders won a
patch of ground, the lines crossing it are cut, leaving hard-edged voids shaped like the
invisible enemy's territory. One red line: the frontier — the border where surviving channel
meets eroded void, the truce line the arms race drew.

Drift's introspection turned adversarial: the field still remembers itself, but now
something is actively forgetting it.

## Running

Static files, no build step: serve the directory (`npx serve . --listen 3465`) and open
`index.html`.

## Performance

A real two-species simulation, so generation is compute-heavy: in the browser a default
render (Med count, Light settle) takes several seconds; Full settle (14 waves) longer. Lower
Count or Settle for faster iteration.

## Controls

- **Field** — Scale (noise feature size) · Strength (flow speed)
- **Populations** — Count · Balance (depositor:eroder ratio) · Seeding (release points)
- **Erosion** — Off (pure depositors, no voids — a Drift-like baseline) / Gentle / Fierce
- **Settle** — Off/Light/Full (wave cap 1/6/14; stops early at truce)
- **Style** — Wobble (default Off)
- randomize / refresh / svg / png / png 4x · click canvas = new seed

## How it works

- Two grids: **D** (deposition) and **E** (erosion). The contested field **C = D − E** is
  positive where depositors hold, negative where eroders hold.
- Depositors channelize on the ground they still hold (C⁺); eroders steer up the deposition
  gradient (toward the channels) and scrub. Both advect on a frozen field per wave; feedback
  is between waves.
- After the truce settles, depositor lines are **cut wherever C ≤ 0** (the voids), and the
  red **frontier** is the C = 0 contour — the exact border between the two armies.
- **Erosion=Off** releases no eroders (C = D): pure depositor channels, no voids, no
  frontier — the honest baseline.

## Exports

Layered SVG pen passes (Border / Streaks-light / Streaks-heavy / Frontier / Signature) for
multi-pen plotting; PNG at 1x (2170²) and 4x (8680²).

## Family

[palimpsest](https://github.com/lukaszlysakowski/palimpsest) ·
[core-samples](https://github.com/lukaszlysakowski/core-samples) ·
[second-reading](https://github.com/lukaszlysakowski/second-reading) ·
[fold](https://github.com/lukaszlysakowski/fold) ·
[watershed](https://github.com/lukaszlysakowski/watershed) ·
[interference](https://github.com/lukaszlysakowski/interference) ·
[drift](https://github.com/lukaszlysakowski/drift) ·
[field-script](https://github.com/lukaszlysakowski/field-script)
```

- [ ] **Step 2: Write soak + integration script**

`.superpowers/sdd/task-8-verify.js` (boilerplate through `check`, then):

```javascript
function run(setup) {
    vm.runInContext(`
        ui.scale=1; ui.strength=1; ui.count=1; ui.balance=1; ui.seeding=0; ui.erosion=1; ui.settle=1; ui.wobble=0;
        ${setup}
        regenerate(false);
        globalThis.__snap = {
            segments: state.segments.length,
            verts: state.segments.reduce((a,s)=>a+s.pts.length,0),
            frontier: state.frontier.length,
            heldFrac: state.heldFrac,
            wavesRun: state.wavesRun
        };
    `, sandbox);
    return sandbox.__snap;
}

const base = run('state.masterSeed = 4242;');
check('base: segments + frontier populated', base.segments > 0 && base.frontier > 0);
check('base: substantial ink (>1500 vertices)', base.verts > 1500, `${base.verts}`);
check('base: heldFrac in (0,1)', base.heldFrac > 0 && base.heldFrac < 1, `${base.heldFrac}`);

// heldFrac = fraction of the WHOLE grid with C>0 (= depositor coverage net of erosion),
// so at Erosion=Off it is coverage (well under 1.0), NOT ~1. The invariants: Off has no
// frontier, and erosion strictly reduces held ground.
const off = run('state.masterSeed = 4242; ui.erosion = 0;');
check('Erosion=Off → no frontier', off.frontier === 0, `frontier ${off.frontier}`);
check('Erosion=Off → held ground in (0,1)', off.heldFrac > 0 && off.heldFrac < 1, `held ${off.heldFrac.toFixed(3)}`);

const fierce = run('state.masterSeed = 4242; ui.erosion = 2;');
check('Fierce erosion holds less ground than Off', fierce.heldFrac < off.heldFrac, `fierce ${fierce.heldFrac.toFixed(3)} vs off ${off.heldFrac.toFixed(3)}`);

const settleOff = run('state.masterSeed = 4242; ui.settle = 0;');
check('Settle Off → 1 wave', settleOff.wavesRun === 1, `${settleOff.wavesRun}`);

// full-pipeline determinism
vm.runInContext('ui.scale=1;ui.strength=1;ui.count=1;ui.balance=1;ui.seeding=0;ui.erosion=1;ui.settle=1;ui.wobble=0; state.masterSeed=4242; regenerate(false); globalThis.__d1 = JSON.stringify({s: state.segments.map(s=>[s.cls,s.pts.length]), f: state.frontier.length, h: state.heldFrac.toFixed(4)});', sandbox);
vm.runInContext('state.masterSeed=4242; regenerate(false); globalThis.__d2 = JSON.stringify({s: state.segments.map(s=>[s.cls,s.pts.length]), f: state.frontier.length, h: state.heldFrac.toFixed(4)});', sandbox);
check('full-pipeline determinism', sandbox.__d1 === sandbox.__d2);

// multi-seed soak (Low count + Full settle, Node-stub-calibrated bound)
console.log('\nMulti-seed soak (Low/Full):\n');
let allOK = true;
for (const seed of [17, 404, 9090, 123456, 777777]) {
    const t0 = Date.now();
    vm.runInContext(`ui.count = 0; ui.erosion = 1; ui.settle = 2; state.masterSeed = ${seed}; regenerate(false);`, sandbox);
    const ms = Date.now() - t0;
    const s = sandbox.state;
    const verts = s.segments.reduce((a, x) => a + x.pts.length, 0);
    const ok = s.segments.length > 0 && verts > 500 && ms < 120000;
    console.log(`  seed ${seed}: ${s.segments.length} segs, ${verts} verts, ${s.frontier.length} frontier, ${(s.heldFrac*100).toFixed(0)}% held, ${s.wavesRun} waves, ${ms}ms ${ok ? 'ok' : 'FAIL'}`);
    if (!ok) allOK = false;
}
check('5-seed soak at Low/Full', allOK);

const svg = vm.runInContext('buildSVG()', sandbox);
check('soak SVG has 5 passes', (svg.match(/inkscape:groupmode="layer"/g) || []).length === 5);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

If `base: substantial ink` or `Fierce ... holds less ground than Off` fails, the fix is in the earlier engine tasks (Count/split/HUNT), not the threshold — report which and revisit that task. Do NOT weaken assertions or flip directions.

- [ ] **Step 3: Run soak**

Run: `node .superpowers/sdd/task-8-verify.js`
Expected: `10 passed, 0 failed` (SLOW — the soak does full regenerates; budget ~10–15 min in the Node stub, be patient, do not kill).

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 8: README + full-pipeline integration + multi-seed soak"
```

---

## Post-plan (controller, not a subagent task)

1. Add `attrition` launch config (port 3465) to `/Users/lukasz/claude/self-redaction/.claude/launch.json`.
2. Browser gate: start the dev server, screenshot at defaults + several randomizes and Erosion Off/Gentle/Fierce; verify the voids read as carved absence, the red frontier traces the held/lost border, and Erosion=Off gives a clean Drift-like depositor field. Tune canvas stroke weights / feedback constants (HUNT, ERODE_AMOUNT, HEAVY_THRESH) if the balance is off — SVG weights are spec-fixed; canvas is presentation, feedback constants are the documented aesthetic tuning surface.
3. Final review: fresh independent subagent (most capable model), zero deference; triage recorded Minor findings; extra scrutiny on the two-species dynamics tests (no flipped/over-fit assertions).
4. GitHub publish only when the user asks.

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


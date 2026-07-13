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

// --- flow field constants and implementation ---
const FLOW_SPEED = 6;
const CURL_H = 1.5;
const DEP_AMOUNT = 1;
const ERODE_AMOUNT = 1;
const SLOW = 0.7;
const DIVERT = 0.9;
const SLOW_FLOOR = 0.15;
const HUNT = 1.2;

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

// --- grid helpers (deposition, erosion, contested field) ---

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

// --- waves: two-species advection, settle to truce ---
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

// --- pipeline hooks (filled by later tasks) ---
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

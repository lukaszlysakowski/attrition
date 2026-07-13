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

// --- pipeline hooks (filled by later tasks) ---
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

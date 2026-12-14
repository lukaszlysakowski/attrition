// Attrition — two flows contest one ground: depositors build, eroders scrub.
// Family: palimpsest / core-samples / second-reading / fold / watershed / interference / drift.

const CS = 2170;
const PAD = Math.round(CS * 0.04);

// Paper: the square piece stays square and is centred on a sheet with the paper's proportions
// (portrait, same width). 'original' is the old 2170 × 2170 square sheet.
const PAPERS = {
    '11x17':  { label: '11×17"',  ratio: 11 / 17 },
    '12x18':  { label: '12×18"',  ratio: 12 / 18 },
    a3:       { label: 'A3',      ratio: 297 / 420 },
    a4:       { label: 'A4',      ratio: 210 / 297 },
    letter:   { label: 'Letter',  ratio: 8.5 / 11 },
    original: { label: 'original (cropped)', ratio: 1 }
};
const PAPER_KEYS = Object.keys(PAPERS);
const PAPER_KEY = 'attrition-paper';
let SH = CS;      // sheet height
let OY = 0;       // vertical offset of the square piece on the sheet
let lastPaper = null;

// --- title: plotted in a single-line font as its own pass (ported from the redaction plotter) ---
// Its SVG layer is stroked #aaaaaa so the Plot and Serial Plot pop-ups treat it as the title pass;
// on screen it is drawn #222.
const TITLE_FONTS = [
    { id: 'Consolines', label: 'Consolines' },
    { id: 'ReliefSingleLine', label: 'Relief' },
    { id: 'Apple410', label: 'Apple 410' }
];
const TITLE_COLOR = '#aaaaaa', TITLE_SCREEN_COLOR = '#222222';
const title = { show: true, font: TITLE_FONTS[0].id, sizeMm: 2.5, fromBottom: 2 };
const titleFontCache = {};
let titleFont = null;

async function loadTitleFont(name) {
    name = TITLE_FONTS.some(f => f.id === name) ? name : TITLE_FONTS[0].id;
    try {
        if (!titleFontCache[name]) {
            const resp = await fetch('fonts/' + name + '.svg');
            if (!resp.ok) throw new Error('fonts/' + name + '.svg: HTTP ' + resp.status);
            titleFontCache[name] = parseSVGFont(await resp.text());
        }
        titleFont = titleFontCache[name];
        title.font = name;
        syncTitleControls();
        if (state.paths.length) renderAll();
    } catch (e) {
        console.warn('Title font not loaded:', e.message);
    }
}

// Lets the Plot and Serial Plot pop-ups offer the same font choice.
window.PlotTitleFont = {
    fonts: TITLE_FONTS,
    current: () => title.font,
    set: async (name) => { await loadTitleFont(name); return buildSVG(); }
};

function parseSVGFont(svgText) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const font = { glyphs: {}, defaultAdv: 378 };
    const fontEl = doc.querySelector('font');
    if (fontEl) font.defaultAdv = parseFloat(fontEl.getAttribute('horiz-adv-x') || 378);
    for (const g of doc.querySelectorAll('glyph')) {
        const u = g.getAttribute('unicode');
        if (!u || u.length !== 1) continue;
        const adv = parseFloat(g.getAttribute('horiz-adv-x') || font.defaultAdv);
        font.glyphs[u] = { adv, strokes: parseGlyphStrokes(g.getAttribute('d') || '') };
    }
    const H = font.glyphs['H'];   // cap height, measured from H
    if (H && H.strokes.length) {
        const ys = H.strokes.flatMap(st => st.map(p => p.y));
        font.capH = Math.max(...ys) - Math.min(...ys);
    } else font.capH = 700;
    return font;
}

// Full SVG path syntax (absolute and relative M L H V C S Q T Z), so Relief's relative
// commands and shorthand curves load as well.
function parseGlyphStrokes(d) {
    const STEPS = 8;
    const strokes = [];
    const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
    let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, lastCtrl = null, lastCmd = '';
    const num = () => parseFloat(tokens[i++]);
    const isNum = () => i < tokens.length && !/^[a-z]$/i.test(tokens[i]);
    const add = (px, py) => { strokes[strokes.length - 1].push({ x: px, y: py }); };
    const cubic = (x1, y1, x2, y2, x3, y3) => {
        const x0 = x, y0 = y;
        for (let k = 1; k <= STEPS; k++) {
            const t = k / STEPS, a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), e = t ** 3;
            add(a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3);
        }
    };
    while (i < tokens.length) {
        if (/^[a-z]$/i.test(tokens[i])) cmd = tokens[i++];
        else if (cmd === null) { i++; continue; }
        const up = cmd.toUpperCase(), rel = cmd !== up;
        const ox = rel ? x : 0, oy = rel ? y : 0;
        if (up === 'Z') {
            if (strokes.length && strokes[strokes.length - 1].length) add(sx, sy);
            x = sx; y = sy; lastCmd = 'Z'; lastCtrl = null; cmd = null;
            continue;
        }
        if (!isNum()) { cmd = null; continue; }
        if (up === 'M') {
            x = ox + num(); y = oy + num(); sx = x; sy = y;
            strokes.push([{ x, y }]);
            cmd = rel ? 'l' : 'L'; lastCtrl = null; lastCmd = 'M';
            continue;
        }
        if (!strokes.length) strokes.push([{ x, y }]);
        if (up === 'L') { x = ox + num(); y = oy + num(); add(x, y); lastCtrl = null; }
        else if (up === 'H') { x = ox + num(); add(x, y); lastCtrl = null; }
        else if (up === 'V') { y = oy + num(); add(x, y); lastCtrl = null; }
        else if (up === 'C') {
            const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
            cubic(x1, y1, x2, y2, x3, y3); lastCtrl = [x2, y2]; x = x3; y = y3;
        } else if (up === 'S') {
            const [x1, y1] = lastCtrl && 'CS'.includes(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
            const x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
            cubic(x1, y1, x2, y2, x3, y3); lastCtrl = [x2, y2]; x = x3; y = y3;
        } else if (up === 'Q' || up === 'T') {
            let qx, qy;
            if (up === 'Q') { qx = ox + num(); qy = oy + num(); }
            else [qx, qy] = lastCtrl && 'QT'.includes(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
            const x3 = ox + num(), y3 = oy + num();
            cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x3 + 2 / 3 * (qx - x3), y3 + 2 / 3 * (qy - y3), x3, y3);
            lastCtrl = [qx, qy]; x = x3; y = y3;
        } else { i++; continue; }   // arcs are not used by the bundled fonts
        lastCmd = up;
    }
    return strokes.filter(st => st.length > 1);
}

function titleText() {
    const d = new Date();
    return `Attrition · seed ${state.masterSeed} · ${d.getMonth() + 1}.${d.getDate()}.${String(d.getFullYear()).slice(-2)}`;
}

// Canvas px → mm on paper, as the plot pop-ups fit the sheet: 11×17 with a 15 mm margin,
// whichever way round fits larger (within about 1% of A3).
function titleMmPerPx() {
    const long = 431.8 - 30, short = 279.4 - 30;
    return Math.max(Math.min(long / CS, short / SH), Math.min(short / CS, long / SH));
}

// The title as polylines in sheet coordinates, centred, its baseline fromBottom % up the sheet.
function titleStrokes() {
    if (!title.show || !titleFont) return [];
    const capPx = title.sizeMm / titleMmPerPx();
    const k = capPx / titleFont.capH;
    const baseline = SH * (1 - title.fromBottom / 100);
    const adv = ch => titleFont.glyphs[ch] ? titleFont.glyphs[ch].adv : titleFont.defaultAdv * 0.6;
    const raw = [];
    let penX = 0;
    for (const ch of titleText()) {
        if (ch === '·') {   // middle dot: a small diamond at mid-cap height
            const mid = titleFont.capH / 2, r = titleFont.capH * 0.06, cx = penX + adv(ch) * 0.5;
            raw.push([[cx - r, mid], [cx, mid + r], [cx + r, mid], [cx, mid - r], [cx - r, mid]]
                .map(([px, py]) => ({ x: px * k, y: baseline - py * k })));
            penX += adv(ch);
            continue;
        }
        const g = titleFont.glyphs[ch];
        if (g) for (const st of g.strokes) raw.push(st.map(p => ({ x: (penX + p.x) * k, y: baseline - p.y * k })));
        penX += g ? g.adv : titleFont.defaultAdv;
    }
    const xShift = (CS - penX * k) / 2;
    return raw.map(st => st.map(p => ({ x: p.x + xShift, y: p.y })));
}

function applyPaper() {
    const key = PAPER_KEYS[ui.paper];
    // 'original' is the tight crop: the same PAD margin on all four sides, so there is no room
    // for the title. It turns the title off there, and back to how it was on any other paper.
    if (key !== lastPaper) {
        if (key === 'original') { title.showElsewhere = title.show; title.show = false; }
        else if (lastPaper === 'original') title.show = title.showElsewhere !== undefined ? title.showElsewhere : true;
        lastPaper = key;
        syncTitleControls();
    }
    SH = Math.max(CS, Math.round(CS / PAPERS[key].ratio));
    OY = Math.round((SH - CS) / 2);
    if (typeof width !== 'undefined' && width && height !== SH) resizeCanvas(CS, SH);
    try { localStorage.setItem(PAPER_KEY, PAPER_KEYS[ui.paper]); } catch (e) { /* private mode */ }
}
const PAPER = '#F7E6D4';
const INK = '#1A1613';
const RED = '#A93B2A';
const GRID_N = 300;
const COUNTS = [800, 1600, 2600];         // Count: Low / Med / High (total particle budget)
const BALANCE = [0.4, 0.55, 0.7];         // Balance: depositor share — More-eroders / Even / More-depositors
const EROSION_AG = [0, 0.6, 1.0];         // Erosion: Off / Gentle / Fierce (aggression)
const WAVE_CAP = [1, 6, 14];              // Settle: Off / Light / Full

const CONTROL_DEFS = [
    { key: 'paper',    label: 'Paper',    opts: Object.values(PAPERS).map(p => p.label),       def: 0, setting: true },
    { key: 'scale',    label: 'Scale',    opts: ['Fine', 'Med', 'Broad'],                        def: 1 },
    { key: 'strength', label: 'Strength', opts: ['Low', 'Med', 'High'],                          def: 1 },
    { key: 'count',    label: 'Count',    opts: ['Low', 'Med', 'High'],                          def: 1 },
    { key: 'balance',  label: 'Balance',  opts: ['More-eroders', 'Even', 'More-depositors'],     def: 1 },
    { key: 'seeding',  label: 'Seeding',  opts: ['Scattered', 'Edge', 'Clustered'],              def: 0 },
    { key: 'erosion',  label: 'Erosion',  opts: ['Off', 'Gentle', 'Fierce'],                     def: 1 },
    { key: 'settle',   label: 'Settle',   opts: ['Off', 'Light', 'Full'],                        def: 1 },
    { key: 'wobble',   label: 'Wobble',   opts: ['Off', 'On'],                                   def: 0 }
];

const ui = {
    paper: (() => { try { const i = PAPER_KEYS.indexOf(localStorage.getItem(PAPER_KEY)); return i >= 0 ? i : 0; } catch (e) { return 0; } })(),
    scale: 1, strength: 1, count: 1, balance: 1, seeding: 0, erosion: 1, settle: 1, wobble: 0 };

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

// --- rendering: segment culling and frontier ---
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

function regenerate(newSeed) {
    if (newSeed) state.masterSeed = Math.floor(Math.random() * 1e9);
    applyPaper();
    updateSeedDisplay();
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
    push();
    translate(0, OY);   // the square piece sits centred on the paper-shaped sheet
    noFill();
    stroke(INK);
    strokeWeight(0.9);
    for (const s of state.segments) if (s.cls === 0) drawPoly(s.pts);
    strokeWeight(1.6);
    for (const s of state.segments) if (s.cls === 1) drawPoly(s.pts);
    if (state.frontier.length) {
        stroke(RED);
        strokeWeight(3.6);
        for (const pl of state.frontier) drawPoly(pl);
    }
    stroke(INK);
    strokeWeight(2.2);
    rect(PAD, PAD, CS - 2 * PAD, CS - 2 * PAD);
    pop();
    // title (sheet coordinates)
    stroke(TITLE_SCREEN_COLOR);
    strokeWeight(1.2);
    noFill();
    for (const st of titleStrokes()) {
        beginShape();
        for (const p of st) vertex(p.x, p.y);
        endShape();
    }
}

function syncControlButtons() {
    for (const def of CONTROL_DEFS) if (ctrlButtons[def.key]) ctrlButtons[def.key].value = String(ui[def.key]);
}

function randomizeAll() {
    for (const def of CONTROL_DEFS) {
        if (def.key === 'wobble' || def.setting) continue;   // paper is a setting, not part of the piece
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
        const btn = document.createElement('select');   // a dropdown of the setting's options
        btn.className = 'ctrl-val ctrl-select';
        btn.setAttribute('aria-label', def.label);
        def.opts.forEach((o, i) => btn.add(new Option(o, String(i))));
        btn.value = String(ui[def.key]);
        btn.addEventListener('change', () => {
            ui[def.key] = +btn.value;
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
    setupPresets();
    setupTitleControls();
}

// Title section of the sidebar: show, font, cap height (mm on paper), distance from the bottom.
// These only re-draw; they never re-run the simulation.
const titleCtrl = {};
function setupTitleControls() {
    const panel = document.getElementById('controls');
    const head = document.createElement('div');
    head.className = 'title-head';
    head.textContent = 'Title (second pass)';
    panel.appendChild(head);
    const row = (label, el) => {
        const r = document.createElement('div');
        r.className = 'ctrl';
        const lab = document.createElement('span');
        lab.className = 'ctrl-name';
        lab.textContent = label;
        r.appendChild(lab); r.appendChild(el);
        panel.appendChild(r);
        return r;
    };
    const showBtn = document.createElement('select');
    showBtn.className = 'ctrl-val ctrl-select';
    showBtn.setAttribute('aria-label', 'Show title');
    showBtn.add(new Option('On', 'on')); showBtn.add(new Option('Off', 'off'));
    showBtn.addEventListener('change', () => { title.show = showBtn.value === 'on'; syncTitleControls(); renderAll(); });
    row('Show', showBtn);
    const fontBtn = document.createElement('select');
    fontBtn.className = 'ctrl-val ctrl-select';
    fontBtn.setAttribute('aria-label', 'Title font');
    TITLE_FONTS.forEach(f => fontBtn.add(new Option(f.label, f.id)));
    fontBtn.addEventListener('change', () => loadTitleFont(fontBtn.value));
    row('Font', fontBtn);
    const slider = (label, key, min, max, step, unit) => {
        const wrap = document.createElement('span');
        wrap.className = 'title-range';
        const input = document.createElement('input');
        Object.assign(input, { type: 'range', min, max, step });
        const val = document.createElement('span');
        val.className = 'ctrl-val';
        input.addEventListener('input', () => { title[key] = +input.value; syncTitleControls(); renderAll(); });
        wrap.appendChild(input); wrap.appendChild(val);
        row(label, wrap);
        return { input, val, unit };
    };
    Object.assign(titleCtrl, {
        showBtn, fontBtn,
        size: slider('Cap height', 'sizeMm', 1.5, 6, 0.1, ' mm'),
        bottom: slider('From bottom', 'fromBottom', 0.5, 30, 0.5, '%')
    });
    syncTitleControls();
}

function syncTitleControls() {
    if (!titleCtrl.showBtn) return;
    titleCtrl.showBtn.value = title.show ? 'on' : 'off';
    titleCtrl.fontBtn.value = title.font;
    for (const [c, key] of [[titleCtrl.size, 'sizeMm'], [titleCtrl.bottom, 'fromBottom']]) {
        c.input.value = title[key];
        c.val.textContent = title[key] + c.unit;
    }
}

// --- presets: seed + settings, saved by name (same scheme as Drift, Gather and the redaction plotter) ---
// Stored in localStorage under PRESETS_KEY as { name: preset }. Settings are kept by their option
// labels (e.g. "Broad"), not indexes, so a preset still loads if an option list is reordered.
const PRESETS_KEY = 'attritionPresets';

function readPresets() {
    try { return JSON.parse(localStorage.getItem(PRESETS_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function writePresets(p) {
    try { localStorage.setItem(PRESETS_KEY, JSON.stringify(p)); } catch (e) { alert('Could not save presets: ' + e.message); }
}

function getPreset() {
    const settings = {};
    for (const def of CONTROL_DEFS) if (def.key !== 'paper') settings[def.key] = def.opts[ui[def.key]];
    const { showElsewhere, ...t } = title;
    return { seed: state.masterSeed, paper: PAPER_KEYS[ui.paper], settings, title: t };
}

function applyPreset(p) {
    if (!p || typeof p !== 'object') return false;
    if (p.paper && PAPERS[p.paper]) ui.paper = PAPER_KEYS.indexOf(p.paper);
    if (p.title) { lastPaper = PAPER_KEYS[ui.paper]; title.showElsewhere = undefined; }   // the preset's own title settings win
    for (const def of CONTROL_DEFS) {
        const v = p.settings && p.settings[def.key];
        const i = def.opts.indexOf(v);
        if (i >= 0) ui[def.key] = i;
    }
    syncControlButtons();
    if (p.title && typeof p.title === 'object') {
        if (typeof p.title.show === 'boolean') title.show = p.title.show;
        if (Number.isFinite(+p.title.sizeMm)) title.sizeMm = +p.title.sizeMm;
        if (Number.isFinite(+p.title.fromBottom)) title.fromBottom = +p.title.fromBottom;
        if (p.title.font && p.title.font !== title.font) loadTitleFont(p.title.font);
        syncTitleControls();
    }
    if (Number.isFinite(+p.seed)) state.masterSeed = +p.seed;
    regenerate(false);   // keeps the preset's seed
    return true;
}

function updatePresetDropdown(selected) {
    const sel = document.getElementById('savedPresets');
    sel.innerHTML = '<option value="">load preset…</option>';
    for (const name of Object.keys(readPresets())) {
        const o = document.createElement('option');
        o.value = name; o.textContent = name;
        sel.appendChild(o);
    }
    sel.value = selected || '';
}

// Default preset name: the piece's title and seed plus the time saved,
// e.g. "Attrition · seed 535456057 · 2026-12-13 20:26".
function presetName() {
    const d = new Date(), p2 = n => String(n).padStart(2, '0');
    return `Attrition · seed ${state.masterSeed} · ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function updateSeedDisplay() {
    const el = document.getElementById('seedDisplay');
    if (el) el.textContent = state.masterSeed;
}

function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function setupPresets() {
    const sel = document.getElementById('savedPresets');
    document.getElementById('btn-preset-save').addEventListener('click', () => {
        const name = prompt('Name for this preset:', presetName());
        if (!name) return;
        const all = readPresets();
        if (all[name] && !confirm(`Replace the preset "${name}"?`)) return;
        all[name] = getPreset();
        writePresets(all);
        updatePresetDropdown(name);
    });
    sel.addEventListener('change', () => {
        const p = readPresets()[sel.value];
        if (p) applyPreset(p);
    });
    document.getElementById('btn-preset-delete').addEventListener('click', () => {
        const name = sel.value;
        if (!name) { alert('Select a preset to delete first.'); return; }
        if (!confirm(`Delete the preset "${name}"?`)) return;
        const all = readPresets();
        delete all[name];
        writePresets(all);
        updatePresetDropdown();
    });
    document.getElementById('btn-preset-export').addEventListener('click', () => {
        const all = readPresets();
        if (!Object.keys(all).length) { alert('No presets to export yet. Save one first.'); return; }
        downloadBlob(new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }), `Attrition_presets_${Date.now()}.json`);
    });
    const file = document.getElementById('presetFile');
    document.getElementById('btn-preset-import').addEventListener('click', () => file.click());
    file.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const imported = JSON.parse(reader.result);
                if (!imported || typeof imported !== 'object' || Array.isArray(imported)) throw new Error('not a presets file');
                const all = readPresets();
                let count = 0;
                for (const name of Object.keys(imported)) {
                    const p = imported[name];
                    if (!p || typeof p !== 'object' || !('seed' in p)) continue;
                    let finalName = name;
                    while (all[finalName]) finalName += ' (imported)';
                    all[finalName] = p;
                    count++;
                }
                writePresets(all);
                updatePresetDropdown();
                alert(`Imported ${count} preset(s).`);
            } catch (err) {
                alert('Could not import: the file is not an Attrition presets file.');
            }
        };
        reader.readAsText(f);
        e.target.value = '';   // so the same file can be imported again
    });
    updatePresetDropdown();
}


function polyToPath(pts) {
    const w = wobblePts(pts);
    let d = `M ${w[0].x.toFixed(2)} ${(w[0].y + OY).toFixed(2)}`;
    for (let i = 1; i < w.length; i++) d += ` L ${w[i].x.toFixed(2)} ${(w[i].y + OY).toFixed(2)}`;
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
    const t = PAD + OY, b = CS - PAD + OY;
    const borderPath = `M ${PAD} ${t} L ${CS - PAD} ${t} L ${CS - PAD} ${b} L ${PAD} ${b} L ${PAD} ${t}`;
    let s = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ` +
        `width="${CS}" height="${SH}" viewBox="0 0 ${CS} ${SH}">\n`;
    s += `  <rect width="${CS}" height="${SH}" fill="${PAPER}"/>\n`;
    s += svgPass('Border', INK, 0.9, [borderPath]);
    s += svgPass('Streaks-light', INK, 0.4, light);
    s += svgPass('Streaks-heavy', INK, 0.8, heavy);
    s += svgPass('Frontier', RED, 1.5, frontierPaths);
    const titlePaths = titleStrokes().map(st =>
        'M ' + st.map(p => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L '));
    s += svgPass('Title', TITLE_COLOR, 0.5, titlePaths);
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

function setup() {
    applyPaper();
    const c = createCanvas(CS, SH);
    c.parent('canvas-container');
    pixelDensity(1);
    noLoop();
    setupControls();
    regenerate(true);
    loadTitleFont(title.font);
}

function draw() {}

function mousePressed() {
    if (mouseX >= 0 && mouseX <= CS && mouseY >= 0 && mouseY <= SH) regenerate(true);
}

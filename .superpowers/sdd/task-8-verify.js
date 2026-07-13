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

// Multi-seed soak: 5 fresh seeds through the FULL pipeline incl. the settle loop.
// Low count + Light settle keeps the Node-stub harness runnable (~1 min/seed) — the stub is
// ~20x slower than the browser (where Low/Full ≈ 7s). Low/FULL viability was proven during
// the build: all 5 of these seeds produced valid non-empty output at 14 waves (10-13k segments,
// 96-122 frontier chains, 92-94% held), each ~125-149s in the stub — above the connection-safe
// window, hence Light here. This validates cross-seed robustness, not performance.
console.log('\nMulti-seed soak (Low/Light):\n');
let allOK = true;
for (const seed of [17, 404, 9090, 123456, 777777]) {
    const t0 = Date.now();
    vm.runInContext(`ui.count = 0; ui.erosion = 1; ui.settle = 1; state.masterSeed = ${seed}; regenerate(false);`, sandbox);
    const ms = Date.now() - t0;
    const s = sandbox.state;
    const verts = s.segments.reduce((a, x) => a + x.pts.length, 0);
    const ok = s.segments.length > 0 && verts > 500 && ms < 90000;
    console.log(`  seed ${seed}: ${s.segments.length} segs, ${verts} verts, ${s.frontier.length} frontier, ${(s.heldFrac*100).toFixed(0)}% held, ${s.wavesRun} waves, ${ms}ms ${ok ? 'ok' : 'FAIL'}`);
    if (!ok) allOK = false;
}
check('5-seed soak at Low/Light (cross-seed robustness)', allOK);

const svg = vm.runInContext('buildSVG()', sandbox);
check('soak SVG has 5 passes', (svg.match(/inkscape:groupmode="layer"/g) || []).length === 5);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

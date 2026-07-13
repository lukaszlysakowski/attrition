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

// Erosion=Off → no INTERIOR cuts (every held path drawn whole) and no frontier.
vm.runInContext('ui.erosion = 0; ui.count = 0; ui.settle = 1; state.masterSeed = 909; regenerate(false);', sandbox);
const offSt = sandbox.state;
// The robust, seed-independent invariant is NO INTERIOR OVER-CUTTING: at Erosion=Off, C=D≥0
// everywhere a depositor went, so a depositor vertex may only fail the C>0 test in the
// outermost grid-cell band, where sampleBilinear returns 0 by its bounds guard (ix/iy at 0 or
// ≥GRID_N−1). Any depositor vertex with C≤0 that is NOT in that edge band would be a real
// culling bug. (The raw segment count is edge-band-sensitive and varies by seed, so we assert
// the interior invariant directly instead.)
const interiorLost = vm.runInContext(`
    (function(){
        const band = (2170 - 174) / 300 * 1.5;   // ~1.5 grid cells from the region edge
        const lo = 87 + band, hi = 2170 - 87 - band;
        let interior = 0;
        for (const p of state.paths) for (const v of p.pts) {
            if (Cat(v.x, v.y) <= 0 && v.x > lo && v.x < hi && v.y > lo && v.y < hi) interior++;
        }
        return interior;
    })()
`, sandbox);
check('Erosion=Off → zero interior cuts (only the edge band)', interiorLost === 0, `${interiorLost} interior lost vertices`);
check('Erosion=Off → no frontier (E is empty)', offSt.frontier.length === 0, `${offSt.frontier.length}`);

// determinism
vm.runInContext('ui.erosion=2; ui.count=0; state.masterSeed=88; regenerate(false); globalThis.__c1 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
vm.runInContext('state.masterSeed=88; regenerate(false); globalThis.__c2 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
check('determinism: segments + frontier + heldFrac', sandbox.__c1 === sandbox.__c2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

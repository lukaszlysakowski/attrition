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

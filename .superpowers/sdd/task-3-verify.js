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
vm.runInContext('globalThis.state = state; globalThis.ui = ui; globalThis.CS = CS; globalThis.PAD = PAD; globalThis.GRID_N = GRID_N; globalThis.DEP_AMOUNT = DEP_AMOUNT; globalThis.ERODE_AMOUNT = ERODE_AMOUNT; globalThis.pageToGrid = pageToGrid; globalThis.gridsReset = gridsReset; globalThis.splat = splat; globalThis.smoothGrid = smoothGrid; globalThis.gridNorm = gridNorm; globalThis.sampleBilinear = sampleBilinear; globalThis.Cat = Cat; globalThis.DhatAt = DhatAt; globalThis.CposHatAt = CposHatAt; globalThis.gridGrad = gridGrad; renderAll = function () {};', sandbox);

let pass = 0, fail = 0;
function check(name, cond, detail) {
    if (cond) { pass++; console.log(`  ok  ${name}`); }
    else { fail++; console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`); }
}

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

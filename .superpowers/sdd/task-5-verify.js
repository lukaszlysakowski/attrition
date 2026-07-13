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

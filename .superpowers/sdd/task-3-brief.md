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


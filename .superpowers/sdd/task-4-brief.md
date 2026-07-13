### Task 4: Two bent fields — depositor channelize, eroder hunt

**Files:**
- Modify: `index.js` (add `depBentField`, `eroBentField`, feedback constants)
- Test: `.superpowers/sdd/task-4-verify.js`

**Interfaces:**
- Consumes: `baseField` (Task 2), `CposHatAt`/`DhatAt`/`gridGrad` (Task 3), `ui.erosion`.
- Produces: constants `SLOW = 0.7`, `DIVERT = 0.9`, `SLOW_FLOOR = 0.15`, `HUNT = 1.2`; `depBentField(x,y) → {vx,vy}` (base slowed by `CposHat` + diverted along its contour; at zero density returns `baseField`); `eroBentField(x,y) → {vx,vy}` (base + steering UP `∇Dhat` toward deposits, scaled by erosion aggression `ag = EROSION_AG[ui.erosion]`; at `ag==0` or zero gradient returns `baseField`).

- [ ] **Step 1: Implement**

```javascript
const SLOW = 0.7;
const DIVERT = 0.9;
const SLOW_FLOOR = 0.15;
const HUNT = 1.2;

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
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-4-verify.js` (boilerplate through `check`, then):

```javascript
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
```

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-4-verify.js`
Expected: `5 passed, 0 failed`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 4: two bent fields — depositor channelize + eroder hunt"
```

---


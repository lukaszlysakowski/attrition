### Task 5: Waves — two-species advection, settle to truce

**Files:**
- Modify: `index.js` (replace `runWaves` stub; add `inRegion`, `waveStarts`, `advect`, `sumAbs`)
- Test: `.superpowers/sdd/task-5-verify.js`

**Interfaces:**
- Consumes: `depBentField`/`eroBentField` (Task 4), grids (Task 3), `COUNTS`/`BALANCE`/`EROSION_AG`/`WAVE_CAP`, `ui`, `seededRng`.
- Produces: `inRegion(x,y) → bool`; `waveStarts(rng, P) → [{x,y}]` (P seeded starts per Seeding control, using the passed rng); `advect(start, bentFn) → [{x,y}]` (one RK2 streakline on the given frozen field); `runWaves()` fills `state.paths` (depositor polylines only), `state.wavesRun`, and leaves `state.D`/`state.E`/maxima at the settled truce.

- [ ] **Step 1: Implement**

```javascript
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
```

Note: eroder paths are advected and splatted but NOT recorded into `state.paths` (eroders are invisible). Frozen-field contract: no `splat`/`smoothGrid`/`gridNorm` runs until every particle of the wave (both species) has been advected — Phase 1 fully precedes Phase 2.

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-5-verify.js` (boilerplate through `check`, then — use Low count for speed):

```javascript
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
```

If `Fierce erosion loses more ground than Off` fails, do NOT weaken it — report it; it points to HUNT/ERODE_AMOUNT (Task 4) or the split (Task 5), a real dynamics issue.

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-5-verify.js`
Expected: `9 passed, 0 failed` (slow — full wave engine at Low count; be patient)

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 5: waves — two-species advection, settle to truce"
```

---


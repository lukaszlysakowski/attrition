### Task 6: Render build — segment culling, classes, frontier

**Files:**
- Modify: `index.js` (replace `buildRender` stub; add `cullPath`, `samplePt`, `marchCell`, `chainSegments`, `chaikin`, `marchLevelC`)
- Test: `.superpowers/sdd/task-6-verify.js`

**Interfaces:**
- Consumes: `state.paths`, `Cat`/`CposHatAt` (Task 3), `GRID_N`, marching-squares kit (ported from Interference).
- Produces: `cullPath(pts) → [{pts, cls}]` (split a depositor path into held (`C>0`) sub-polylines, cutting at interpolated `C=0` crossings; class heavy if mean `CposHat` ≥ `HEAVY_THRESH 0.28`); `buildRender()` fills `state.segments` (all sub-polylines), `state.frontier` (C=0 contour polylines via marching squares on the C grid), `state.heldFrac` (fraction of cells with C>0). Constant `HEAVY_THRESH = 0.28`.

- [ ] **Step 1: Implement** (marching-squares helpers ported verbatim from Interference `~/genuary-2026/sketches/interference/index.js`)

```javascript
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
```

- [ ] **Step 2: Write verify script**

`.superpowers/sdd/task-6-verify.js` (boilerplate through `check`, then):

```javascript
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

// Erosion=Off → no cuts (every path drawn whole) and no frontier
vm.runInContext('ui.erosion = 0; ui.count = 0; ui.settle = 1; state.masterSeed = 909; regenerate(false);', sandbox);
const offSt = sandbox.state;
// With no erosion, C = D ≥ 0 everywhere a depositor went, so each retained path yields
// exactly one run (no mid-path cuts). Segment count should closely match path count.
const segCount = offSt.segments.length, pathCount = offSt.paths.length;
check('Erosion=Off → segments ~ paths (no mid-path cuts)', Math.abs(segCount - pathCount) <= 2, `segs ${segCount} paths ${pathCount}`);
check('Erosion=Off → no frontier (E is empty)', offSt.frontier.length === 0, `${offSt.frontier.length}`);

// determinism
vm.runInContext('ui.erosion=2; ui.count=0; state.masterSeed=88; regenerate(false); globalThis.__c1 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
vm.runInContext('state.masterSeed=88; regenerate(false); globalThis.__c2 = state.segments.length + "|" + state.frontier.length + "|" + state.heldFrac.toFixed(4);', sandbox);
check('determinism: segments + frontier + heldFrac', sandbox.__c1 === sandbox.__c2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

Note on the `Erosion=Off → segments count ~ paths` check: with no erosion `C = D ≥ 0` everywhere a depositor deposited, so a depositor path is drawn as (at most) one run — segment count should be within ±1 of path count (a path could in principle start on a cell with C exactly 0 before its own deposit registers, but two-phase splatting means C reflects prior waves; the ±1 tolerance absorbs boundary rounding). If this check is far off (segments ≫ paths at Erosion=Off), that's a real culling bug — report it, do not loosen the tolerance.

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-6-verify.js`
Expected: `9 passed, 0 failed` (slow — full wave engine; be patient)

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 6: render build — segment culling, classes, C=0 frontier"
```

---


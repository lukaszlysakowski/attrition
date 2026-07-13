### Task 8: README + full-pipeline integration + multi-seed soak

**Files:**
- Create: `README.md`
- Test: `.superpowers/sdd/task-8-verify.js`
- Modify: `index.js` only if a defect is found.

**Interfaces:**
- Consumes: everything.
- Produces: docs + end-to-end control-effects + timed multi-seed soak.

- [ ] **Step 1: Write README.md**

```markdown
# Attrition

Two flows contest one ground. Depositors drift through a curl-noise field and lay density,
building channels; eroders drift *toward* that density — hunting the channels — and scrub it
away. A war of attrition: the system runs in waves until building rate meets carving rate, a
contested equilibrium, a truce.

Only the depositors are visible. Their streaklines are the ink — but where eroders won a
patch of ground, the lines crossing it are cut, leaving hard-edged voids shaped like the
invisible enemy's territory. One red line: the frontier — the border where surviving channel
meets eroded void, the truce line the arms race drew.

Drift's introspection turned adversarial: the field still remembers itself, but now
something is actively forgetting it.

## Running

Static files, no build step: serve the directory (`npx serve . --listen 3465`) and open
`index.html`.

## Performance

A real two-species simulation, so generation is compute-heavy: in the browser a default
render (Med count, Light settle) takes several seconds; Full settle (14 waves) longer. Lower
Count or Settle for faster iteration.

## Controls

- **Field** — Scale (noise feature size) · Strength (flow speed)
- **Populations** — Count · Balance (depositor:eroder ratio) · Seeding (release points)
- **Erosion** — Off (pure depositors, no voids — a Drift-like baseline) / Gentle / Fierce
- **Settle** — Off/Light/Full (wave cap 1/6/14; stops early at truce)
- **Style** — Wobble (default Off)
- randomize / refresh / svg / png / png 4x · click canvas = new seed

## How it works

- Two grids: **D** (deposition) and **E** (erosion). The contested field **C = D − E** is
  positive where depositors hold, negative where eroders hold.
- Depositors channelize on the ground they still hold (C⁺); eroders steer up the deposition
  gradient (toward the channels) and scrub. Both advect on a frozen field per wave; feedback
  is between waves.
- After the truce settles, depositor lines are **cut wherever C ≤ 0** (the voids), and the
  red **frontier** is the C = 0 contour — the exact border between the two armies.
- **Erosion=Off** releases no eroders (C = D): pure depositor channels, no voids, no
  frontier — the honest baseline.

## Exports

Layered SVG pen passes (Border / Streaks-light / Streaks-heavy / Frontier / Signature) for
multi-pen plotting; PNG at 1x (2170²) and 4x (8680²).

## Family

[palimpsest](https://github.com/lukaszlysakowski/palimpsest) ·
[core-samples](https://github.com/lukaszlysakowski/core-samples) ·
[second-reading](https://github.com/lukaszlysakowski/second-reading) ·
[fold](https://github.com/lukaszlysakowski/fold) ·
[watershed](https://github.com/lukaszlysakowski/watershed) ·
[interference](https://github.com/lukaszlysakowski/interference) ·
[drift](https://github.com/lukaszlysakowski/drift) ·
[field-script](https://github.com/lukaszlysakowski/field-script)
```

- [ ] **Step 2: Write soak + integration script**

`.superpowers/sdd/task-8-verify.js` (boilerplate through `check`, then):

```javascript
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

// multi-seed soak (Low count + Full settle, Node-stub-calibrated bound)
console.log('\nMulti-seed soak (Low/Full):\n');
let allOK = true;
for (const seed of [17, 404, 9090, 123456, 777777]) {
    const t0 = Date.now();
    vm.runInContext(`ui.count = 0; ui.erosion = 1; ui.settle = 2; state.masterSeed = ${seed}; regenerate(false);`, sandbox);
    const ms = Date.now() - t0;
    const s = sandbox.state;
    const verts = s.segments.reduce((a, x) => a + x.pts.length, 0);
    const ok = s.segments.length > 0 && verts > 500 && ms < 120000;
    console.log(`  seed ${seed}: ${s.segments.length} segs, ${verts} verts, ${s.frontier.length} frontier, ${(s.heldFrac*100).toFixed(0)}% held, ${s.wavesRun} waves, ${ms}ms ${ok ? 'ok' : 'FAIL'}`);
    if (!ok) allOK = false;
}
check('5-seed soak at Low/Full', allOK);

const svg = vm.runInContext('buildSVG()', sandbox);
check('soak SVG has 5 passes', (svg.match(/inkscape:groupmode="layer"/g) || []).length === 5);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

If `base: substantial ink` or `Fierce ... holds less ground than Off` fails, the fix is in the earlier engine tasks (Count/split/HUNT), not the threshold — report which and revisit that task. Do NOT weaken assertions or flip directions.

- [ ] **Step 3: Run soak**

Run: `node .superpowers/sdd/task-8-verify.js`
Expected: `10 passed, 0 failed` (SLOW — the soak does full regenerates; budget ~10–15 min in the Node stub, be patient, do not kill).

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 8: README + full-pipeline integration + multi-seed soak"
```

---


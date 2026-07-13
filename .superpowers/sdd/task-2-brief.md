### Task 2: Curl-noise base field (port from Drift)

**Files:**
- Modify: `index.js` (replace `rollField` stub; add `makeNoise2D`, `potential`, `baseField`)
- Test: `.superpowers/sdd/task-2-verify.js`

**Interfaces:**
- Consumes: `ui`, `state`, p5 `random/randomSeed`.
- Produces: `makeNoise2D(seed) → fbm(x,y)`; `rollField()` fills `state.field = {ns, strength, ox, oy, fbm}`; `potential(x,y) → number`; `baseField(x,y) → {vx, vy}` (curl of ψ, normalized to `FLOW_SPEED`). Constants `FLOW_SPEED = 6`, `CURL_H = 1.5`.

- [ ] **Step 1: Implement** — port verbatim from Drift (`~/genuary-2026/sketches/drift/index.js`). Replace the `rollField` stub with:

```javascript
const FLOW_SPEED = 6;
const CURL_H = 1.5;

function makeNoise2D(seed) {
    function hash(ix, iy) {
        let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 974634167)) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    const smooth = t => t * t * (3 - 2 * t);
    function vnoise(x, y) {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
        const u = smooth(fx), v = smooth(fy);
        return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
    }
    return function fbm(x, y) {
        return (vnoise(x, y) + 0.5 * vnoise(x * 2.07 + 19.3, y * 2.07 + 7.7)) / 1.5;
    };
}

function rollField() {
    const ns = [0.0034, 0.0022, 0.0013][ui.scale];
    const strength = [0.7, 1.0, 1.45][ui.strength];
    state.field = { ns, strength, ox: random(1000), oy: random(1000), fbm: makeNoise2D(state.masterSeed + 4099) };
}

function potential(x, y) {
    const f = state.field;
    return f.fbm(x * f.ns + f.ox, y * f.ns + f.oy) * 900 * f.strength;
}

function baseField(x, y) {
    const dpsi_dx = (potential(x + CURL_H, y) - potential(x - CURL_H, y)) / (2 * CURL_H);
    const dpsi_dy = (potential(x, y + CURL_H) - potential(x, y - CURL_H)) / (2 * CURL_H);
    let vx = dpsi_dy, vy = -dpsi_dx;
    const m = Math.hypot(vx, vy);
    if (m < 1e-9) return { vx: 0, vy: 0 };
    return { vx: (vx / m) * FLOW_SPEED, vy: (vy / m) * FLOW_SPEED };
}
```

- [ ] **Step 2: Write verify script** — port Drift's task-2 verify (same boilerplate through `check`, including globals-export line), then the four checks: raw-curl divergence-free (relative < 0.02), baseField normalized to FLOW_SPEED, Fine varies faster than Broad, determinism. (Copy `~/genuary-2026/sketches/drift/.superpowers/sdd/task-2-verify.js` body after the boilerplate verbatim.)

- [ ] **Step 3: Run verify**

Run: `node .superpowers/sdd/task-2-verify.js`
Expected: `4 passed, 0 failed`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Task 2: curl-noise base flow field (port from Drift)"
```

---


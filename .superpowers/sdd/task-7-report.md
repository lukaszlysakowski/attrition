# Task 7 Implementation Report

## Status: COMPLETE

### Checklist
- [x] Implemented `polyToPath`, `svgPass`, `buildSVG`
- [x] Replaced `exportSVG()` and `exportPNG(scale)` stubs
- [x] Created task-7-verify.js with boilerplate + checks
- [x] Verify passes (13 passed, 0 failed)
- [x] Incremental commits completed

### Implementation Details

**Code added to index.js:**
- `polyToPath(pts)` — wobbles then converts to SVG M/L path
- `svgPass(label, color, weight, paths)` — formats a single layer group with inkscape metadata
- `buildSVG()` — assembles 5 passes (Border, Streaks-light, Streaks-heavy, Frontier red, Signature)
- `exportSVG()` — downloads SVG as blob
- `exportPNG(scale)` — renders at scale and saves via p5's saveCanvas

**Constraints verified:**
- Red (#A93B2A) only in Frontier pass (confirmed by RED constant check)
- Pen stroke weights per spec: Border 0.9, Streaks-light 0.4, Streaks-heavy 0.8, Frontier 1.0
- SVG layer labels exact match
- M/L-only paths (no curves)
- Wobble deterministic (seeded from pts[0].x*0.01+50)

### Test Results

```
  ok  pass present: Border
  ok  pass present: Streaks-light
  ok  pass present: Streaks-heavy
  ok  pass present: Frontier
  ok  pass present: Signature
  ok  exactly 5 layer groups
  ok  red only in Frontier
  ok  paths exist
  ok  M/L-only paths
  ok  viewBox correct
  ok  signature in svg
  ok  wobble deterministic across builds
  ok  wobble changes geometry

13 passed, 0 failed
```

### Commit Hashes

1. **dedcc16** — Task 7: SVG pen passes + PNG export (polyToPath, svgPass, buildSVG, exportSVG, exportPNG)
2. **6502b0a** — Task 7: Verify script (13 checks: layer structure, red-only Frontier, M/L paths, wobble determinism)

### Notes

- No concerns; all tests pass cleanly
- Brief code transcribed verbatim (polyToPath, svgPass, buildSVG structure matches exactly)
- Wobble seeding matches spec (pts[0].x*0.01+50)
- SVG passes correctly split state.segments by cls (0=light, 1=heavy)
- Red constraint verified via RED constant check in verify (not hardcoded literal)

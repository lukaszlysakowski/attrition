# Task 3: Dual grids + contested field (D, E, C) — Report

## Status: COMPLETE

### Implementation

Added helper functions to `index.js`:
- Constants: `DEP_AMOUNT = 1`, `ERODE_AMOUNT = 1`
- `pageToGrid(x, y)` — converts page coords to grid coords
- `gridsReset()` — allocates state.D, state.E, sets Dmax/CposMax = 1
- `splat(grid, x, y, amount)` — bilinear-add into 4 cells
- `smoothGrid(grid)` — in-place single [1,2,1]/4 separable blur
- `gridNorm()` — sets state.Dmax = max(D)||1, state.CposMax = max(max(0, D−E))||1
- `sampleBilinear(fCell, x, y)` — bilinear sample of arbitrary per-cell function
- `Cat(x, y)` — bilinear D − E at page point
- `DhatAt(x, y)` — bilinear D/Dmax, ≥0
- `CposHatAt(x, y)` — bilinear max(D−E,0)/CposMax
- `gridGrad(sampler, x, y)` — central-difference gradient in page units

All functions transcribed verbatim from task-3-brief.md code blocks.

### Verification

Created `.superpowers/sdd/task-3-verify.js` with:
1. Boilerplate from task-1-verify.js through `check` function
2. Export of GRID_N, DEP_AMOUNT, ERODE_AMOUNT, and all grid helpers via globalThis
3. Seven tests covering:
   - Mass conservation in splat
   - Out-of-region splat behavior
   - Negative C (D−E) where erosion dominates
   - Normalized Dhat and CposHat values
   - Positive CposHat where depositors dominate
   - Gradient direction toward pile

### Test Results

```
  ok  splat conserves mass (=1)
  ok  out-of-region splat no-op
  ok  Cat negative where E>D
  ok  DhatAt in [0,1]
  ok  CposHatAt is 0 where C<0
  ok  held ground: C>0 and CposHat>0
  ok  ∇Dhat points uphill (gx>0 left of pile)

7 passed, 0 failed
```

### Commits

Task 3 implementation complete. Ready for Task 4 (wave mechanics).

---

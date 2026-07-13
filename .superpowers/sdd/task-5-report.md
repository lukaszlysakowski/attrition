# Task 5 Report: Waves — two-species advection, settle to truce

## Status
**COMPLETE**

## Implementation Checklist
- [x] Functions implemented: `inRegion`, `waveStarts`, `advect`, `sumAbs`, `runWaves`
- [x] Test verify script created and passing
- [x] Committed

## Test Results
**9 passed, 0 failed** (verify: `node .superpowers/sdd/task-5-verify.js`)

```
  ok  depositor paths produced
  ok  all paths >=2 pts
  ok  all vertices in region (±35px overshoot)
  ok  Settle Off → wavesRun == 1
  ok  Settle Full → wavesRun in [1,14]
  ok  Erosion=Off → E is all zero
  ok  Erosion=Off → no cell has C<0
  ok  Fierce erosion loses more ground than Off
  ok  determinism: paths + D + wavesRun
```

## Implementation Notes
- Transcribed all code verbatim from task-5-brief.md
- Phase 1: both depositor and eroder particles advected on frozen field using RK2 with bent fields
- Phase 2: deposits and erosion splatted, grids smoothed and normalized
- Settlement logic: breaks when delta < SETTLE_EPS (after first wave)
- Erosion test confirms physical direction: fierce erosion loses significantly more ground (9.5% vs 0%)
- Determinism verified: same seed produces identical paths, wave counts, and grid values

## Concerns
None. All tests pass; erosion direction is physically correct (more hunting eroders → more territory lost).

---

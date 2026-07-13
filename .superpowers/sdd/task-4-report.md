# Task 4 Report: Two Bent Fields — Depositor Channelize + Eroder Hunt

## Status: IN PROGRESS

### Implementation Plan
1. Add constants: `SLOW = 0.7`, `DIVERT = 0.9`, `SLOW_FLOOR = 0.15`, `HUNT = 1.2`
2. Implement `depBentField(x, y)` — base slowed by CposHat + diverted along its contour
3. Implement `eroBentField(x, y)` — base + steering UP ∇Dhat toward deposits
4. Create test suite (.superpowers/sdd/task-4-verify.js)
5. Run verify: expect 5 passed, 0 failed

### Test Expectations
- zero density → both bent fields == base
- Erosion=Off → eroBentField == base even with deposits
- depositor slows along-flow speed where it holds ground (Cpos>0)
- eroder steers UP ∇Dhat (dot>0)

### Commits
(To be updated with actual hashes)

### Concerns
(None yet; monitoring for divergence from brief requirements)

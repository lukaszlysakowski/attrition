# Task 8 Report: README + full-pipeline integration + multi-seed soak

**Status:** In progress

**Start time:** $(date)

## Checklist
- [ ] README.md created
- [ ] task-8-verify.js created with boilerplate + checks
- [ ] Soak run complete
- [ ] All tests passed
- [ ] Final commit created

## Test Results
(To be populated)

## Notes
- Budget: ~10-15 minutes for soak execution
- Expected: 10 passed, 0 failed
- Key invariants being tested:
  - Base generation produces segments + frontier
  - Substantial ink (>1500 vertices)
  - heldFrac in valid range
  - Erosion=Off has no frontier
  - Fierce erosion < Off erosion (holds less ground)
  - Settle Off = 1 wave
  - Full-pipeline determinism
  - Multi-seed soak (5 seeds, Low count + Full settle, <120s each)
  - SVG export with 5 passes

## Concerns
(To be populated)

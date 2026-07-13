# Attrition — SDD Progress Ledger

## Timeout-resilience protocol (binding)
- Implementers: commit incrementally after each step; create task-N-report.md at task START.
- Controller: tiny result / "session limit" = limit-killed subagent. Salvage from git first; CONTROLLER INLINE fallback with attribution.
- Final review: fresh independent subagent (most capable model), zero deference.

## Anti-overfit (binding — per Drift's build history)
- Transcribe brief code VERBATIM. If a test fails, report DONE_WITH_CONCERNS — do NOT change production code OR test thresholds/probes to force a pass, and NEVER flip an assertion direction to match data.
- Two-species dynamics tests assert physically-justified directions (Fierce loses more ground than Off; eroder steering dots positive with ∇D). If one fails, it's a real signal for controller adjudication.

## Task log
Task 1: complete (commit cd55759, verify 6/6, review clean incl browser load; byte-identical to brief, CSS byte-identical to Drift, canvas-container id correct, read-only sources untouched). Launch config attrition:3465 added by controller.
Task 2: complete (commit 22dfd18, verify 4/4, review clean; verbatim port of Drift's curl field — divergence-free tested pre-normalization).
Task 3: complete (commit da9301d, verify 7/7, review clean; verbatim). Contested-field semantics verified: Cat<0 where E>D, CposHatAt clamps to exactly 0 where C<0, gradient probe correctly ~1.5 cells from pile (learned from Drift), reads uphill.
Task 4: complete (commits b34b588..f935166, verify 4/4, review clean; bentfields verbatim). Depositor DIVERTS along contour (rot90 of ∇CposHat); eroder HUNTS up raw ∇Dhat (toward density) — opposite ops, both independently tested; eroder dot(steering,∇Dhat)>0 physically correct. Gates 1e-6 (not 1e-9). depBentField unaffected by Erosion control; eroBentField→base at ag=0. CONTROLLER INLINE fix: implementer wrongly copied Task-1's 6 assertions into the verify (reported '10 passed'); stripped to the 4 real Task-4 checks (commit f935166, index.js untouched). Plan said 'expect 5' — my miscount, actually 4.
Task 5: complete (commit a064fa3, verify 9/9, review clean). FROZEN-FIELD CONTRACT verified: Phase 1 advects ALL depositors AND ALL eroders (no splat), Phase 2 splats D+E then smooth/norm — genuinely frozen per wave for both species. Two species: depositor paths recorded, eroder paths splatted into E but NOT recorded (invisible); Pd=round(total·depShare), Pe=(ag==0?0:total−Pd); distinct RNG streams (+w·9161 dep, +w·7331 ero). Settle on C=D−E (before-snapshot is C). PHYSICS: 'Fierce loses more ground than Off' unweakened, passes (Off 0.000, Fierce 0.095; independent probe 0.601 at High) — arms race works. CONTROLLER INLINE cleanup: removed dead sumAbs()+prevC (verbatim brief artifacts), determinism re-confirmed PASS. NOTE: verify ~7min (8 regenerates); slim later.

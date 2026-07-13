# Attrition

> *[Second Reading](https://github.com/lukaszlysakowski/second-reading) rereads itself, [Interference](https://github.com/lukaszlysakowski/interference) tunes itself, [Drift](https://github.com/lukaszlysakowski/drift) remembers itself — and **Attrition forgets itself**.*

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

**Live maker:** https://lukaszlysakowski.github.io/attrition/

## Running

Static files, no build step: serve the directory (`npx serve . --listen 3465`) and open
`index.html`.

## Performance

A real two-species simulation (depositors *and* eroders advected every wave), so generation
is compute-heavy: in the browser a default render (Med count, Light settle) takes a few
seconds; Fierce + Full settle (14 waves) runs longer as the arms race plays out. Lower Count
or Settle for faster iteration.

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

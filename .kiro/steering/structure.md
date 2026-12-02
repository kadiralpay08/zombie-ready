# Project structure

```
public/       static assets: icons, web manifest, illustrations
src/
  model/      household, inventory, plan (pure)
  sim/        engine, scoring (pure)
  data/       events.json, items.json, threats.json, us-cities.json,
              plus loaders and validators (pure)
  services/   fema-nri.ts, nws.ts (network, no DOM)
  ui/         all DOM code
  i18n/       en.json (es.json later)
tests/
  unit/       Vitest
  property/   fast-check
  e2e/        Playwright
scripts/      one-time data prep, e.g. city list build
docs/
  official-guidance.md
  scenario-brief.md
  progress-log.md
  blockers.md
```

## Rules
- `src/model`, `src/sim`, `src/data` and `src/services` never touch the DOM. Only `src/ui` does.
- Dependencies point one way: `ui` may import from the others. `sim` may import `model` and `data`. `model` imports nothing from `ui`, `sim` or `services`.
- Event, item and threat content lives in JSON under `src/data`. Loaders validate it, and invalid data must fail loudly.
- Every user-facing string goes in `src/i18n/en.json`. No hard-coded copy in `src/ui`. Keep keys stable so `es.json` can be added later.
- Safety advice text in data files must trace back to `docs/official-guidance.md` and carry its source URL.
- Tests mirror the source layout: logic in `tests/unit` and `tests/property`, user flows in `tests/e2e`.
- `docs/progress-log.md` records progress and any extra dependency. `docs/blockers.md` records open problems.
- `scripts/` is not part of the shipped app, may use Node APIs, and is never imported from `src/`.
# Tech

## Stack
- Vite + vanilla TypeScript. No UI framework. No backend.
- Static build that deploys to Netlify.
- TypeScript strict mode is required (`"strict": true` in tsconfig). No `any` without a justifying comment.

## npm scripts
Use these everywhere (docs, CI, Netlify, hooks):
- `npm run dev`: start the Vite dev server.
- `npm test`: run Vitest unit and property tests.
- `npm run test:e2e`: run Playwright end-to-end tests. The suite starts Vite with `--strictPort` on the port in `E2E_PORT` (default 5173, read by `e2e-port.ts`). Lane ports: A (`main`) 5173, B (`lane-b`) 5174, C (`lane-c`) 5175. In PowerShell: `$env:E2E_PORT=5174; npm run test:e2e`. Tests reach the App only through relative URLs on the `baseURL`.
- `npm run build`: type-check and produce the static build.

## Architecture rules
- Pure logic with no DOM access in `src/model`, `src/sim`, `src/data` and `src/services`.
- UI code lives only in `src/ui`.
- Pure modules must be deterministic and testable without a browser.

## Testing
- Vitest unit tests and fast-check property tests for all pure logic.
- Playwright for end-to-end tests.
- Run the tests after every change to logic and keep the build green.
- Balance targets in `docs/scenario-brief.md` are encoded as tests.

## Dependencies
- Allowed: `vite`, `typescript`, `vitest`, `fast-check`, `@playwright/test`, `vite-plugin-pwa` (offline support) and one small QR-code library.
- `three` `0.187.0` (three.js, MIT), pinned exactly with no range prefix. It is the only runtime dependency. It is imported only by modules under `src/ui/three/` and loaded only as the Three_Chunk through dynamic `import()`, bundled by Vite and served from the app's own origin (no CDN). Only the three.js core and the addons inside the `three` package are used.
- `@types/three` `0.187.0` (MIT), a devDependency pinned to the exact version that matches `three`.
- Any other dependency needs a note in `docs/progress-log.md` stating what it is and why it was added.

## Licenses and credits
- `README.md` must credit every third-party data source and open-source library, with its license. The hackathon rules require disclosing pre-existing work.
- Data sources currently in use: Ready.gov (FEMA) guidance, FEMA National Risk Index, National Weather Service alerts API, US Census Bureau Gazetteer files.
- Update the README whenever a dependency or data source is added.

## External calls
- Only `src/services` makes network calls: `fema-nri.ts` and `nws.ts`.
- Send coordinates only, and only after the user picks a city or allows location. See product.md for the privacy rules.
- Endpoints are listed in `docs/official-guidance.md` under "Data sources used by the app".

# Zombie-Ready

**Would your family survive 72 hours?**

Zombie-Ready is a zombie-survival game that ends in a real household emergency plan. You describe who lives in your home and what supplies you really have. The app plays a 72-hour cartoon zombie outbreak against that inventory, hour by hour. Every way your family gets "zombified" becomes a real preparedness fix, with its source. Check the fixes off, replay, and see dawn on day 3.

> **Unofficial.** Zombie-Ready is a fan-made preparedness game. It is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency. In a real emergency, follow local officials.

## How it works

1. **Household:** add survivors (name optional) and pets, with needs such as glasses, daily medication or a powered medical device.
2. **Threat:** pick the hazard your area faces.
3. **Supplies & Plan:** check what you have. The survival clock shows how many hours your family would last and updates as you go.
4. **The night:** event cards play out hour by hour. Each shows a spooky story line, PASS or FAIL, and an "In real life:" line from the guidance.
5. **Autopsy:** every failure as a cause of death, with the fix, the quantity your household needs and the source link. Checking a fix replays the night.
6. **Field manual:** a printable plan, a shopping list of only what is missing, and a wallet card for each person.

Every piece of safety advice comes from [`docs/official-guidance.md`](docs/official-guidance.md) and links its source. The events, damage values and balance targets come from [`docs/scenario-brief.md`](docs/scenario-brief.md). Quantities are computed only from the guidance and the scenario's 3 days, for example water = people × 1 gallon × 3 days. For medication and medical devices, the advice is always to talk to a doctor, pharmacist or medical provider.

## Privacy

Everything you enter stays in your browser's local storage. The app has no accounts, no analytics and no trackers, and it makes no network requests with your data. You can export your plan to a file, import it again, or delete everything.

## Development

Requires Node.js 26.

```sh
npm install
npm run dev    # start the Vite dev server
npm test           # Vitest unit and fast-check property tests
npm run test:e2e   # Playwright end-to-end tests (run `npx playwright install chromium` once)
npx playwright install webkit   # once, for the `webkit-3d` project (the @webkit-smoke tests)
npm run build      # type-check and build the static site into dist/
```

The end-to-end suite starts its own Vite server on the port in the `E2E_PORT` environment variable, default `5173`. Vite runs with `--strictPort`, so a busy port fails the run instead of moving to another port, and a value that is not a whole number from 1024 to 65535 stops the run with an error. When several git worktrees run the suite at once, each uses its own port: Lane A (`main`) 5173, Lane B (`lane-b`) 5174, Lane C (`lane-c`) 5175. In PowerShell:

```powershell
$env:E2E_PORT=5174; npm run test:e2e
```

The build is a static site that deploys to Netlify (`netlify.toml`).

Pure logic lives in `src/model`, `src/sim`, `src/data` and `src/services` and never touches the DOM. All DOM code lives in `src/ui`, and every user-facing string is in `src/i18n/en.json`. See `.kiro/steering/structure.md`.

## Credits and pre-existing work

The hackathon rules require disclosing pre-existing work. Everything below was made by others and is used under its license. All game code, story text, illustrations and data files in this repository were written for this project.

### Open-source libraries

| Library | Version | License | Used for |
|---|---|---|---|
| [Vite](https://vite.dev) | 8.4.1 | MIT | Dev server and build |
| [TypeScript](https://www.typescriptlang.org/) | 7.0.2 | Apache-2.0 | Language and type-checking |
| [Vitest](https://vitest.dev) | 5.1.2 | MIT | Unit tests |
| [fast-check](https://fast-check.dev/) | 4.11.0 | MIT | Property-based tests |
| [@playwright/test](https://playwright.dev) | 1.65.2 | Apache-2.0 | End-to-end tests |
| [@axe-core/playwright](https://github.com/dequelabs/axe-core-npm) | 4.14.1 | MPL-2.0 | Automated accessibility checks in end-to-end tests (dev only, never shipped) |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node) | 26.6.11 | MIT | Node type definitions for the tests (dev only) |
| [three.js](https://threejs.org) (`three`) | 0.187.0 | MIT, Copyright © 2010-2026 three.js authors | 3D drawing of the haunted house (the only runtime library) |
| [@types/three](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/three) | 0.187.0 | MIT | three.js type definitions (dev only) |

All of these except three.js are development tools. three.js is the only library shipped in the built app. It is bundled by Vite into a separate chunk that loads from the app's own origin, never from a CDN. All 3D art is built in code from simple shapes, with no downloaded models or textures. The rest of the built app is code from this repository.

three.js is used under the MIT License:

> The MIT License
>
> Copyright © 2010-2026 three.js authors
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### Fonts

Both fonts are self-hosted in `public/fonts/` with their license files. No font CDN is used.

| Font | Designer | License |
|---|---|---|
| Griffy (Display_Font) | Font Diner | SIL Open Font License 1.1 (`public/fonts/Griffy-OFL.txt`) |
| Atkinson Hyperlegible | Braille Institute of America | SIL Open Font License 1.1 (`public/fonts/AtkinsonHyperlegible-OFL.txt`) |

### Sound

No sound files are shipped. The five optional sound effects (thunder, creak, ghost giggle, candle puff, dawn chime) are synthesized in the browser with the Web Audio API. They are original work under this project's MIT license, off by default, and listed in `docs/assets.md`.

### Data sources

| Source | License | Used for |
|---|---|---|
| [Ready.gov](https://www.ready.gov) (FEMA) guidance: [Kit](https://www.ready.gov/kit), [Plan](https://www.ready.gov/plan), [Power outages](https://www.ready.gov/power-outages), [Safety skills](https://www.ready.gov/safety-skills), [Evacuation](https://www.ready.gov/evacuation), [Earthquakes](https://www.ready.gov/earthquakes), [Tornadoes](https://www.ready.gov/tornadoes), [Floods](https://www.ready.gov/floods), [Hurricanes](https://www.ready.gov/hurricanes), [Wildfires](https://www.ready.gov/wildfires), [Winter weather](https://www.ready.gov/winter-weather), [Extreme heat](https://www.ready.gov/heat) | US government work, may be reproduced; no endorsement is implied | All safety advice, summarized in `docs/official-guidance.md` |

Phase 2 adds the FEMA National Risk Index, the National Weather Service alerts API, the US Census Bureau 2020 Gazetteer, a QR-code library and `vite-plugin-pwa`. They will be credited here when they are added.

## License

The code in this repository is released under the [MIT License](LICENSE).
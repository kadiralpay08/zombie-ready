# Zombie-Ready

**Would your family survive 72 hours?**

Zombie-Ready is a cartoon zombie-survival game that ends in a real household emergency plan. You describe who lives in your home and what supplies and plan you really have. The game runs a 72-hour outbreak against that, hour by hour, in one full-screen 3D haunted house. Every way your family gets "zombified" becomes a real preparedness fix, with the Ready.gov page it comes from. Fix the gaps, replay, and see dawn on day 3.

Live: https://zombie-ready-72h.netlify.app
Repo: https://github.com/kadiralpay08/zombie-ready

> **Unofficial.** Zombie-Ready is a fan-made preparedness game. It is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency. In a real emergency, follow local officials.

## What it is

- **One 3D game.** After a loading screen with Ready.gov tips, the title screen opens over the 3D house at night. The page never scrolls. The threat, supplies and plan, and the Field Manual are panels over the scene.
- **Your family.** On the porch, click a family member to select them. Change the look and traits in the side panel, and add members. Mark anyone who wears glasses or contacts, takes daily prescription medicine, or uses a powered medical device.
- **The supplies hunt.** Walk your character through the house and search the rooms for the items on the checklist. Each search opens a popup with the item, "Why it matters" and its Ready.gov source. Your answers become a shopping list of only what is missing.
- **The night.** The 72-hour outbreak plays out across the house. Each event is a popup card with a cartoon story line, a PASS or FAIL stamp with text, and an "In real life" line from the guidance. Hazard events carry a warning badge.
- **Decisions.** Some cards ask you to pick the right safety step. A correct answer earns bonus hours. Each correct option is taken word for word from the guidance, shortened in 16 cases.
- **The end.** The result screen shows how long your family lasted, or "Your family made it 72 hours" at dawn. Each failure becomes a cause of death with its fix, the quantity your household needs and the source link. The Field Manual is a printable plan, a shopping list of what is missing, and a wallet card for each person.

The survival meter starts at 100. About 18 checks run from hour 0 to hour 72, such as the radio, the lights, the food and water, and the medicine. Each check that fails costs meter points, scaled by the threat you picked. At 0, the family is zombified at that hour.

## How to play

1. **Household:** add survivors and pets, and mark any needs.
2. **Threat:** pick the hazard your area faces.
3. **Supplies:** walk with the arrow keys or WASD, and search with Space, E, F or Enter when a prompt appears. Q and E turn the view. Every search spot also has a button in the "Rooms & spots" panel.
4. **The night:** watch the events play out, and pick the right answer when a decision card appears.
5. **The end:** check each fix. Fix and replay shows the night again with that fix in place.
6. **Field Manual:** print your plan, your shopping list and the wallet cards.

Keyboard: every step, card and button works with Tab, Enter and Space, and a visible focus ring marks the current control.

## Safety content

Every piece of safety advice in the app comes from [`docs/official-guidance.md`](docs/official-guidance.md), which links its Ready.gov source for each section. The app never invents a quantity or a procedure. Quantities come only from that guidance and from the 3-day scenario. For example, one gallon of water per person per day for 3 days gives 12 gallons for a family of 4. For medicine and medical devices, the app always tells you to talk to a doctor, pharmacist or medical provider.

The event numbers and the balance targets come from [`docs/scenario-brief.md`](docs/scenario-brief.md).

## Accessibility

- **Keyboard:** the whole game works without a mouse, and the end-to-end tests walk the main flow by keyboard. Focus rings are visible, at least 3:1 against the surface next to them.
- **Screen readers:** every control has a label, and the status text (PASS, FAIL, the clock and the room you are in) is read out. The 3D canvas is hidden from screen readers, and every 3D action has a text equivalent on the page.
- **Reduced motion:** with `prefers-reduced-motion`, the app drops bounces, idle bobbing, flicker, flashes and slides. Every change appears at once, and no meaning lives only in motion.
- **Simple graphics:** a 2D version of the house, the Simple_Stage, is there for players who do not want 3D or whose device cannot run it.
- **Contrast:** text meets WCAG 2.1 AA (4.5:1 for normal text, 3:1 for large text). Colors come from design tokens, and a unit test checks every text and background pair.
- **Status is never color alone:** each PASS, FAIL and warning has text or an icon with it.
- **Print:** the Field Manual prints in black and white with no scene art.
- **Automated checks:** axe-core scans run in the end-to-end suite on the main screens and the night.

## Privacy

Everything you enter stays in your browser's local storage. The app has no accounts, no analytics and no trackers. It makes no network requests with your data. You can export your plan to a file, import it again, or delete everything.

## Tech stack

- Vite and vanilla TypeScript, with no UI framework and no backend.
- three.js 0.187.0 for the 3D house. It loads as its own chunk from the app's origin, never from a CDN.
- Static build, deployed to Netlify.
- Tests: Vitest for unit tests, fast-check for property tests, Playwright for end-to-end tests, and axe-core for accessibility checks.
- Architecture: `src/model`, `src/sim`, `src/data` and `src/services` hold pure logic and never touch the DOM. Only `src/ui` does. See [`docs/submission/architecture.md`](docs/submission/architecture.md).

## Development

Requires Node.js 26.

```sh
npm install
npm run dev        # start the Vite dev server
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

## Built with Kiro

Zombie-Ready was built with Kiro. The full account is in [`docs/submission/how-we-used-kiro.md`](docs/submission/how-we-used-kiro.md).

- **Specs** in `.kiro/specs/`: `zombie-ready` (the first version), `game-feel` (the haunted look, the night and the decisions), `showtime` (the 3D house, the hunt and the adaptive quality), `art-pass`, `third-person` and `soundtrack`. `showtime/lanes.md` describes the parallel build.
- **Steering** in `.kiro/steering/`: `product.md`, `tech.md`, `structure.md` and `art-direction.md`.
- **Hooks** in `.kiro/hooks/`: a PostFileSave hook that runs the related unit and property tests after a change to the logic folders, and an audit hook for the guidance check.
- **Agent** in `.kiro/agents/`: `guidance-auditor`, a custom agent that checks user-facing safety text against the guidance file.
- **MCP** in `.kiro/settings/mcp.json`: the Playwright MCP server, used for screenshot review.
- **Parallel lanes:** the lanes in `.kiro/specs/showtime/lanes.md`, each in its own git worktree and branch with its own dev-server port.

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

### Sound and music

No sound or music files are shipped. The five optional sound effects (thunder, creak, ghost giggle, candle puff, dawn chime) are synthesized in the browser with the Web Audio API. The background music is composed in code (`src/sim/music.ts`) and played with the Web Audio API. All of it is original work under this project's MIT license, off by default, and listed in `docs/assets.md`.

### Art and models

All 3D art is built in code from primitive shapes. No model file, texture image or stock art is downloaded or shipped. The Asset_Record is [`docs/assets.md`](docs/assets.md).

### Data sources

| Source | License | Used for |
|---|---|---|
| [Ready.gov](https://www.ready.gov) (FEMA) guidance: [Kit](https://www.ready.gov/kit), [Plan](https://www.ready.gov/plan), [Power outages](https://www.ready.gov/power-outages), [Safety skills](https://www.ready.gov/safety-skills), [Evacuation](https://www.ready.gov/evacuation), [Earthquakes](https://www.ready.gov/earthquakes), [Tornadoes](https://www.ready.gov/tornadoes), [Floods](https://www.ready.gov/floods), [Hurricanes](https://www.ready.gov/hurricanes), [Wildfires](https://www.ready.gov/wildfires), [Winter weather](https://www.ready.gov/winter-weather), [Extreme heat](https://www.ready.gov/heat) | US government work, may be reproduced; no endorsement is implied | All safety advice, summarized in `docs/official-guidance.md` |

Phase 2 adds the FEMA National Risk Index, the National Weather Service alerts API, the US Census Bureau 2020 Gazetteer, a QR-code library and `vite-plugin-pwa`. They will be credited here when they are added.

## License

The code in this repository is released under the [MIT License](LICENSE).

# Zombie-Ready

**Would your family survive 72 hours?**

Zombie-Ready is a cartoon zombie-survival game that ends in a real household emergency plan. You tell the app who lives in your home and what supplies and plan you really have. It runs a 72-hour outbreak against that, hour by hour. Every way your family gets "zombified" becomes a real preparedness fix, with the Ready.gov page it comes from. Fix the gaps, replay, and see dawn on day 3.

<!-- LIVE_URL -->

![Title screen](docs/submission/screenshots/title.png)

> **Unofficial.** Zombie-Ready is a fan-made preparedness game. It is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency. In a real emergency, follow local officials.

## What it is

- **A 72-hour family simulation.** Your family starts with a survival meter of 100. About 18 checks run from hour 0 to hour 72, such as the radio, the lights, the food and water, and the medicine. Each check that fails costs meter points, scaled by the threat you picked. At 0, the family is zombified at that hour.
- **The night.** Event cards play out hour by hour. Each card shows a cartoon story line, a PASS or FAIL stamp with text, and an "In real life:" line taken from the guidance.
- **Decisions.** Some cards ask you to pick the right safety step. A correct answer earns bonus hours. Each correct option is taken word for word from the guidance, shortened in 16 cases.
- **The autopsy and the field manual.** Every failure becomes a cause of death with the fix, the quantity your household needs, and the source link. The field manual is a printable plan, a shopping list of only what is missing, and a wallet card for each person.
- **The 3D haunted house.** The house is built in three.js from simple shapes: a cozy low-poly dollhouse with a kitchen, living room, bedroom, bathroom, garage, basement and yard. The camera moves room to room, lights can go out, and rain falls. Today the 3D house is a preview page at `/?proof=3d`. <!-- IN PROGRESS: the 3D house in the game flow, the dramatic lights out, the storm lightning across the whole scene (showtime tasks 3.29 to 3.41). Not on main yet. -->
- **Character creation with costumes.** <!-- IN PROGRESS: character creator with Halloween costumes (lane-b tasks 4.7 to 4.17 and lane-e round 2 costume catalog). Not on main yet. -->
- **The supplies hunt.** Search the rooms of your real house, or of Wick's house, for the items on the checklist. Answers become your shopping list. <!-- IN PROGRESS: Supplies_Hunt and Wick's house (lane-c, tasks 5.12 to 5.19 and 5.28). Not on main yet. -->
- **The finale.** A dawn card, stars, badges and a share image made in your browser. <!-- IN PROGRESS: finale screen (lane-b task 4.17). The share image and result screen are on main. -->

<!-- IN PROGRESS: walking your character through the 3D house, with Wick, a follow camera and search spots (lane-e, third-person spec). Not on main yet. -->

## How to play

1. **Household:** add survivors (name optional) and pets. Mark any who wear glasses, take daily prescription medicine, or use a powered medical device.
2. **Threat:** pick the hazard your area faces. The threat changes which events happen and how hard they hit.
3. **Supplies and plan:** check what you have. The survival clock shows how many hours your family would last and updates as you go.
4. **The night:** watch the events play out. Pick the right answer when a decision card appears.
5. **Autopsy:** check each fix you make. The clock replays the night with it.
6. **Field manual:** print your plan, your shopping list and the wallet cards.

Keyboard: every step, card and button works with Tab, Enter, Space and the arrow keys. A visible focus ring marks the current control.

## Safety content

Every piece of safety advice in the app comes from [`docs/official-guidance.md`](docs/official-guidance.md), which links its Ready.gov source for each section. The app never invents a quantity or a procedure. Quantities come only from that guidance and from the 3-day scenario. For example, one gallon of water per person per day for 3 days gives 12 gallons for a family of 4. For medicine and medical devices, the app always tells you to talk to a doctor, pharmacist or medical provider.

The event numbers and the balance targets come from [`docs/scenario-brief.md`](docs/scenario-brief.md).

## Accessibility

- **Keyboard:** the whole game works without a mouse, and the end-to-end tests walk the main flow by keyboard. Focus rings are visible. The spec requires at least 3:1 contrast for them.
- **Screen readers:** every control has a label, and the status text (PASS, FAIL, the clock and the room you are in) is read out. The 3D canvas is hidden from screen readers and every 3D action has a text equivalent on the page.
- **Reduced motion:** with `prefers-reduced-motion`, the app drops bounces, idle bobbing, flicker, flashes and slides. Every change appears at once, and no meaning lives only in motion.
- **Simple graphics:** <!-- IN PROGRESS: Graphics_Setting with a 2D Simple_Stage fallback (showtime lane A task 3.14 and the Simple_Stage). Not on main yet. --> A 2D version of the house for players who do not want 3D or whose device cannot run it.
- **Contrast:** text meets WCAG 2.1 AA (4.5:1 for normal text, 3:1 for large text). Colors come from design tokens, and a unit test checks every text and background pair.
- **Status is never color alone:** each PASS, FAIL and warning has text or an icon with it.
- **Print:** the field manual prints in black and white with no scene art.
- **Automated checks:** axe-core scans run in the end-to-end suite on the main screens and the Night_Stage.

## Privacy

Everything you enter stays in your browser's local storage. The app has no accounts, no analytics and no trackers. It makes no network requests with your data. You can export your plan to a file, import it again, or delete everything.

<!-- PLANNED, NOT IN THE BUILD YET: the coordinates-only city lookup for the FEMA National Risk Index and the National Weather Service alerts. If it ships, this section must say that only coordinates leave the browser, and only after you pick a city or allow location. -->

## Tech stack

- Vite and vanilla TypeScript, with no UI framework and no backend.
- three.js 0.187.0 for the 3D house. It loads as its own chunk from the app's origin, never from a CDN.
- Static build, deployed to Netlify.
- Tests: Vitest for unit tests, fast-check for property tests, Playwright for end-to-end tests, and axe-core for accessibility checks.
- Architecture: `src/model`, `src/sim`, `src/data` and `src/services` hold pure logic and never touch the DOM. Only `src/ui` does. See [`docs/submission/architecture.md`](docs/submission/architecture.md).

## Run, test and build

Requires Node.js 26.

```sh
npm install
npx playwright install chromium   # once, for the end-to-end tests
npm run dev                       # start the Vite dev server
npm test                          # Vitest unit and fast-check property tests
npm run test:e2e                  # Playwright end-to-end tests
npm run build                     # type-check and build the static site into dist/
```

The end-to-end suite starts its own Vite server on the port in `E2E_PORT` (default 5173). In PowerShell, to use another port:

```powershell
$env:E2E_PORT=5174; npm run test:e2e
```

The 3D house has a dev-only page for art review. It is not part of the production build. <!-- IN PROGRESS: art gallery page (lane-d, `?gallery=art`, dev only). Not on main yet. -->

## Built with Kiro

Zombie-Ready was built with Kiro, using these parts of the Kiro workflow. The full account is in [`docs/submission/how-we-used-kiro.md`](docs/submission/how-we-used-kiro.md).

- **Specs** in `.kiro/specs/`: `zombie-ready` (requirements, design and tasks for the first version), `game-feel` (the haunted look, the Night_Stage and the decisions), `showtime` (the 3D house and the Supplies_Hunt), with `lanes.md` for the parallel build, plus `art-pass`, `third-person` and `soundtrack` on their lane branches.
- **Steering** in `.kiro/steering/`: `product.md`, `tech.md`, `structure.md` and `art-direction.md`.
- **Hooks** in `.kiro/hooks/`: a PostFileSave hook that runs the related unit and property tests after a change to the logic folders, and an audit hook for the guidance check.
- **Agent** in `.kiro/agents/`: `guidance-auditor`, a custom agent that checks user-facing safety text against the guidance file.
- **MCP** in `.kiro/settings/mcp.json`: the Playwright MCP server, used for screenshot review.
- **Parallel lanes:** the five lanes in `.kiro/specs/showtime/lanes.md`, each in its own git worktree and branch with its own dev-server port, plus a soundtrack lane.

## Credits and licenses

The code in this repository is released under the [MIT License](LICENSE).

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
| [three.js](https://threejs.org) (`three`) | 0.187.0 | MIT, Copyright 2010-2026 three.js authors | 3D drawing of the haunted house (the only runtime library) |
| [@types/three](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/three) | 0.187.0 | MIT | three.js type definitions (dev only) |

<!-- CHECK BEFORE SUBMITTING: copy the full three.js MIT notice from the current README.md. It is quoted there and must stay. -->

### Fonts

Both fonts are self-hosted in `public/fonts/` with their license files. No font CDN is used.

| Font | Designer | License |
|---|---|---|
| Griffy (Display_Font) | Font Diner | SIL Open Font License 1.1 (`public/fonts/Griffy-OFL.txt`) |
| Atkinson Hyperlegible | Braille Institute of America | SIL Open Font License 1.1 (`public/fonts/AtkinsonHyperlegible-OFL.txt`) |

### Sound

No sound files are shipped. The five sound effects (thunder, creak, ghost giggle, candle puff, dawn chime) are synthesized in the browser with the Web Audio API. They are original work under this project's MIT license, off by default. <!-- IN PROGRESS: background music (lane-f, soundtrack spec). Credit its sources here when it merges. -->

### Art and models

All 3D art is built in code from primitive shapes. No model file, texture image or stock art is downloaded or shipped. The Asset_Record is [`docs/assets.md`](docs/assets.md).

### Data sources

| Source | License | Used for |
|---|---|---|
| [Ready.gov](https://www.ready.gov) (FEMA) guidance: [Kit](https://www.ready.gov/kit), [Plan](https://www.ready.gov/plan), [Power outages](https://www.ready.gov/power-outages), [Safety skills](https://www.ready.gov/safety-skills), [Evacuation](https://www.ready.gov/evacuation), [Earthquakes](https://www.ready.gov/earthquakes), [Tornadoes](https://www.ready.gov/tornadoes), [Floods](https://www.ready.gov/floods), [Hurricanes](https://www.ready.gov/hurricanes), [Wildfires](https://www.ready.gov/wildfires), [Winter weather](https://www.ready.gov/winter-weather), [Extreme heat](https://www.ready.gov/heat) | US government work, may be reproduced; no endorsement is implied | All safety advice, summarized in [`docs/official-guidance.md`](docs/official-guidance.md) |

<!-- PLANNED, NOT IN THE BUILD YET: FEMA National Risk Index, National Weather Service alerts API, US Census Bureau 2020 Gazetteer, a QR-code library and vite-plugin-pwa. Credit each here with its license when it is added to the build. -->

## Screenshots

<!-- SCREENSHOTS: replace each line with a real image once taken at 1280 by 800 and 390 by 844. -->

![Household step](docs/submission/screenshots/household.png)
![The night, with a card](docs/submission/screenshots/night.png)
![The 3D house](docs/submission/screenshots/house-3d.png)
![Result and share image](docs/submission/screenshots/result.png)
![Field manual, printed](docs/submission/screenshots/manual.png)

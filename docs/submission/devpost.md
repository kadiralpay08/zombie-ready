# Zombie-Ready

**Would your family survive 72 hours?** A cartoon zombie-survival game that ends in a real household emergency plan.

Live: https://zombie-ready-72h.netlify.app
Repo: https://github.com/kadiralpay08/zombie-ready
Video: <!-- VIDEO_URL -->

## Inspiration

Emergency kits and plans are easy to put off. The official checklists from Ready.gov are long, and they do not say which item your family is missing, or how long your family would last without it. We wanted a game that makes the gaps visible, and that ends with a real checklist.

The look came from the question itself. A zombie outbreak is a silly premise for a family game, so we made it a cozy, friendly-spooky Halloween film: a cartoon haunted house at night, glowing ghosts and warm lamps. It is safe for readers aged 8 and older, with no gore.

## What it does

Zombie-Ready is one full-screen 3D game. A loading screen shows Ready.gov tips, then the title screen opens over a cartoon haunted house at night. The page never scrolls. Every control is a game panel drawn over the 3D scene.

- **Your family.** On the front porch, click a family member to select them. A spotlight and a camera move show who is chosen. Change the look and traits in the side panel and watch the figure change. Add members, and they appear on the porch. Mark anyone who wears glasses or contacts, takes daily prescription medicine, or uses a powered medical device.
- **Your threat.** Pick the hazard your area faces, such as a hurricane, a flood or a winter storm. The threat changes which events happen and how hard they hit.
- **Your supplies.** Walk your character through the house with the arrow keys. The camera follows you and swings smoothly as you cross a room. Walls between you and the camera fade away, and they come back when they no longer block the view. A prompt such as "Space: search Pantry shelf" appears near each search spot. Searching opens a popup with the item, a "Why it matters" line and its Ready.gov source. You answer Found, Don't have or Not sure, and a toast confirms the answer. A "Rooms & spots" panel offers the same actions for keyboard and screen-reader players. Your answers become a shopping list of only what is missing.
- **The night.** The 72-hour outbreak plays out across the 3D house. Each event is a popup card. Hazard events carry a warning badge. A slim top bar shows the clock, the hour track and the Courage Candle. Each card has a cartoon story line, a PASS or FAIL stamp with text, and an "In real life" line with its Ready.gov link.
- **The end.** The result screen opens over the 3D house, at dawn if your family made it and in the dark if not. "Your family made it 72 hours" or "Your family lasted N hours" leads to "What went wrong" cards, each with its fix. You can fix and replay, open the Field Manual, play again or go back to the title. The Field Manual prints your plan, a shopping list of what is missing, and a wallet card for each person.

The app runs a 72-hour outbreak against your answers. Your family starts with a survival meter of 100. About 18 checks happen between hour 0 and hour 72, from the battery radio at hour 0 to a whistle at hour 68. Each check looks at a real item or plan. If it fails, the meter drops by its damage, scaled by the threat. At 0, the family is zombified at that hour. At hour 72, if the meter is above 0, the family sees dawn.

Quantities come only from the guidance and the 3-day scenario. A family of 4 needs 12 gallons of water: 1 gallon per person per day for 3 days. The app never shows a recommended amount that the guidance does not state. For medicine and medical devices, it always says to talk to a doctor, pharmacist or medical provider.

The app is unofficial and is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency. In a real emergency, follow local officials.

## How we built it

We built it with Kiro, from the first planning file to the last deploy. The full account is in `docs/submission/how-we-used-kiro.md`. In short:

- **Specs first.** Six specs in `.kiro/specs/` hold the work: `zombie-ready` (23 requirements), `game-feel` (22 requirements, 79 tasks, all complete), `showtime` (58 requirements, 152 task items for the 3D house, the hunt and the adaptive quality), `art-pass` (14 requirements, 30 tasks), `third-person` (22 requirements) and `soundtrack` (12 requirements, 23 tasks). The requirements use EARS-style SHALL and WHEN statements. The three main specs together hold about 1,900 SHALL criteria.
- **Steering.** Four steering files set the product rules, the tech rules, the project structure and the art direction. Kiro applies them to every task, so a new task starts with the same safety rules as the last one.
- **Hooks and an agent.** A PostFileSave hook re-runs the related unit and property tests after each change to the logic folders. A guidance-auditor agent is set up to check user-facing safety text against the guidance file.
- **Parallel lanes.** The showtime spec ran five lanes at once, each in its own git worktree, on its own branch, with its own dev-server port. On Dec 4, five Kiro CLI lanes built the game mode the same way: the shell, the character select, the supplies hunt, the camera and walls, and the night with the end screen. One coordinating agent wrote each lane's brief, merged the branches, ran the full test gate and deployed. The lanes are described in `.kiro/specs/showtime/lanes.md`.
- **Pure logic first.** `src/model`, `src/sim`, `src/data` and `src/services` never touch the DOM. Only `src/ui` does. The simulation is deterministic and tested without a browser.
- **Tests.** At 13:10 on Dec 4, the merged tree had 1,327 Vitest tests in 137 files, all passing. The Playwright suite had 177 tests across the default and 3D projects, before the last additions made that day.
- **Stack.** Vite and vanilla TypeScript, three.js 0.187.0 for the 3D house (loaded as its own chunk, about 150 kB gzip for the proof build), Netlify for hosting.

The 3D numbers come from the browser's own renderer counters, in headless Chromium on an NVIDIA RTX 4060 laptop GPU, measured at showtime task 1.15 before the game-mode lanes. The kitchen view draws 87 calls and 58,804 triangles. The garage draws 128 calls and 80,812 triangles. The budget is 150 calls and 150,000 triangles. The frame-time check on the integrated AMD Radeon 780M, the judge-like GPU, is still to run.

## Challenges we ran into

- **Getting the 3D house to read as a house.** At the fixed camera angle, the bathroom floor and a neighboring wall covered most of the kitchen. The owner's review of the first 3D proof led to a dollhouse cutaway that lifts the walls and floors above the room in focus. The garage's outside wall hid the car, and task 3.25 on `main` lifts that wall.
- **Keeping one quality system across lanes.** The art lane had its own frame-time sampler. `lanes.md` makes the showtime quality controller the only code that measures frames, so the art lane was asked to read the quality level instead.
- **Parallel end-to-end runs.** Five lanes shared one laptop. Under load, default-project tests timed out in ways that had nothing to do with the code. The fix was to cap the default project at 4 workers, which cut the full run from 8.1 minutes to 5.9. Nothing was loosened: no assertion changed.
- **A lights-out bug the tests caught.** The material cache keyed the window materials by caller, so the windows stayed lit after lights out. A new scene test caught it, and the fix put every fixed-color kind under one key.
- **Balanced answers.** The decision questions had to be balanced, so that the correct option was not always the longest or the shortest. The loader now rejects any question whose option lengths differ by more than a 1.2 ratio. A property test checks it for every seed.
- **Five agents, one shell.** On Dec 4, five lanes changed the same full-screen game shell at once. They agreed on one CSS contract first (a fixed scene layer and named HUD classes), so each lane built to the same names, and the merges into `main` went through one at a time.
- **From checklist to game.** The owner's playtest asked for one 3D world with no page scroll, not a checklist with 3D added to it. That changed the whole flow, not only the look, and the lanes were re-planned around it on the same day.

## Accomplishments that we're proud of

- The safety content is a closed set. Every quantity, procedure and medical line traces to a Ready.gov section, and a test fails if an item label or source turns up in any other data file.
- The simulation follows a written scenario brief with balance targets. The balance targets are pinned as tests. For example, the 2-adult, 2-kid and dog family with no preparation is zombified at about hour 14, and the same family with every fix survives 72 hours.
- The first 3D draft went to the owner before the next phase. The owner's review notes became the next group of tasks, instead of a redesign.
- The app is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency, and says so on every main screen.

## What we learned

- A spec with clear file ownership lets several agents work in parallel without merge chaos. The lanes file is what made the parallel build possible.
- A shared contract, written before the work starts, lets parallel lanes agree on a shell. The lanes that built to the contract merged without rework.
- The Review_Pass, with screenshots at 1280 and 390 pixels, found problems that unit tests could not. The kitchen occlusion was one of them.
- Safety content is easier to keep honest when every line has a source field and a test that checks it.

## What's next

- Run the frame-time test on the integrated AMD Radeon 780M and record the numbers.
- Add the FEMA National Risk Index and the National Weather Service alerts, so the threat can come from your area. Only coordinates would leave the browser, and only after you pick a city or allow location.
- Add a Spanish catalog, `es.json`. Every string already lives in `en.json` under stable keys, so the catalog can be added without touching the UI code.

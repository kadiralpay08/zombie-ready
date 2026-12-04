# Zombie-Ready

**Would your family survive 72 hours?** A cartoon zombie-survival game that ends in a real household emergency plan.

Live: <!-- LIVE_URL -->
Repo: <!-- REPO_URL -->
Video: <!-- VIDEO_URL -->

## Inspiration

Emergency kits and plans are easy to put off. The official checklists from Ready.gov are long, and they do not say which item your family is missing, or how long your family would last without it. We wanted a game that makes the gaps visible, and that ends with a real checklist.

The look came from the question itself. A zombie outbreak is a silly premise for a family game, so we made it a cozy, friendly-spooky Halloween film: a cartoon haunted house at night, glowing ghosts and warm lamps. It is safe for readers aged 8 and older, with no gore.

## What it does

Zombie-Ready asks you to describe your household: the people, the pets, and anyone with glasses, daily medicine or a powered medical device. You pick a threat, such as a hurricane, a flood or a winter storm. Then you check what you really have.

The app runs a 72-hour outbreak against your answers. Your family starts with a survival meter of 100. About 18 checks happen between hour 0 and hour 72, from the battery radio at hour 0 to a whistle at hour 68. Each check looks at a real item or plan. If it fails, the meter drops by its damage, scaled by the threat. At 0, the family is zombified at that hour. At hour 72, if the meter is above 0, the family sees dawn.

Every failed check shows up twice. On the night screen, it is a cartoon story line with a FAIL stamp and an "In real life:" line from Ready.gov. In the autopsy, it is a cause of death with the fix, the quantity your household needs and the source link. Check a fix and the clock replays the night with it. The field manual then prints your plan, a shopping list of only what is missing, and a wallet card for each person.

Quantities come only from the guidance and the 3-day scenario. A family of 4 needs 12 gallons of water: 1 gallon per person per day for 3 days. The app never shows a recommended amount that the guidance does not state. For medicine and medical devices, it always says to talk to a doctor, pharmacist or medical provider.

What is on the main branch today: the household, threat, supplies and plan steps, the night with decision cards, the autopsy, the field manual, the result screen with stars and badges, the share image, Wick the ghost guide, the Courage Candle, the flashlight moment, the go-bag mini-game, and original sound effects made in the browser.

What is in progress, on branches not yet merged:

- A 3D haunted house built in three.js. Today it is a preview at `/?proof=3d` on main. The branch adds the house to the game, with room-by-room camera moves, lights out and storm lightning.
- A character creator with Halloween costumes.
- A supplies hunt: search the rooms of your real house, or of Wick's house, for each item. The answers become the shopping list.
- Walking your character through the 3D house, with search spots.
- A finale screen and a title screen.
- Background music.

## How we built it

We built it with Kiro, from the first planning file to the last deploy. The full account is in `docs/submission/how-we-used-kiro.md`. In short:

- **Specs first.** Six specs in `.kiro/specs/` hold the work: `zombie-ready` (23 requirements), `game-feel` (22 requirements, 79 tasks, all complete), `showtime` (58 requirements, 152 task items for the 3D house, the hunt and the adaptive quality), `art-pass` (14 requirements, 30 tasks), `third-person` (22 requirements) and `soundtrack` (12 requirements, 23 tasks). The requirements use EARS-style SHALL and WHEN statements. The three main specs together hold about 1,900 SHALL criteria.
- **Steering.** Four steering files set the product rules, the tech rules, the project structure and the art direction. Kiro applies them to every task, so a new task starts with the same safety rules as the last one.
- **Hooks and an agent.** A PostFileSave hook re-runs the related unit and property tests after each change to the logic folders. A guidance-auditor agent checks user-facing safety text against the guidance file.
- **Parallel lanes.** The showtime spec runs five lanes at once, each in its own git worktree and on its own branch, each with its own dev-server port. Two more lanes run the art pass and the characters. A sixth lane writes the soundtrack. The lanes are described in `.kiro/specs/showtime/lanes.md`.
- **Pure logic first.** `src/model`, `src/sim`, `src/data` and `src/services` never touch the DOM. Only `src/ui` does. The simulation is deterministic and tested without a browser.
- **Tests.** The main branch had 778 Vitest tests in 72 files at showtime task 3.24. Another lane had 858 passing at task 2.12. The end-to-end suite passed 126 tests (119 in the default browser project, 7 in the 3D project) at the group 1 gate. The third-person lane passed 131 of 131 at its gate.
- **Stack.** Vite and vanilla TypeScript, three.js 0.187.0 for the 3D house (loaded as its own chunk, about 150 kB gzip for the proof build), Netlify for hosting.

The 3D numbers come from the browser's own renderer counters, in headless Chromium on an NVIDIA RTX 4060 laptop GPU. The kitchen view draws 87 calls and 58,804 triangles. The garage draws 128 calls and 80,812 triangles. The budget is 150 calls and 150,000 triangles. The frame-time check on the integrated AMD Radeon 780M, the judge-like GPU, is still to run.

## Challenges we ran into

- **Getting the 3D house to read as a house.** At the fixed camera angle, the bathroom floor and a neighboring wall covered most of the kitchen. The owner's first review of the 3D proof led to a dollhouse cutaway that lifts the walls and floors above the room in focus. The garage's outside wall hid the car. Task 3.25 on `main` lifts that wall, and the owner's review of the result is still to come.
- **Keeping one quality system across lanes.** The art lane had its own frame-time sampler. `lanes.md` makes the showtime quality controller the only code that measures frames, so the art lane was asked to read the quality level instead.
- **Parallel end-to-end runs.** Five lanes shared one laptop. Under load, default-project tests timed out in ways that had nothing to do with the code. The fix was to cap the default project at 4 workers, which cut the full run from 8.1 minutes to 5.9. Nothing was loosened: no assertion changed.
- **A lights-out bug the tests caught.** The material cache keyed the window materials by caller, so the windows stayed lit after lights out. A new scene test caught it, and the fix put every fixed-color kind under one key.
- **Balanced answers.** The decision questions had to be balanced, so that the correct option was not always the longest or the shortest. The loader now rejects any question whose option lengths differ by more than a 1.2 ratio. A property test checks it for every seed.

## Accomplishments that we're proud of

- The safety content is a closed set. Every quantity, procedure and medical line traces to a Ready.gov section, and a test fails if an item label or source turns up in any other data file.
- The simulation follows a written scenario brief with balance targets. The balance targets are pinned as tests. For example, the 2-adult, 2-kid and dog family with no preparation is zombified at about hour 14, and the same family with every fix survives 72 hours.
- The first 3D draft went to the owner before the next phase. The owner's review notes became the next group of tasks, instead of a redesign.
- The app is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency, and says so on every main screen.

## What we learned

- A spec with clear file ownership lets several agents work in parallel without merge chaos. The lanes file is what made the parallel build possible.
- The Review_Pass, with screenshots at 1280 and 390 pixels, found problems that unit tests could not. The kitchen occlusion was one of them.
- Safety content is easier to keep honest when every line has a source field and a test that checks it.

## What's next

- Merge the showtime lanes: the 3D house in the game flow, the supplies hunt, the characters and costumes, the finale, the adaptive quality, and the Wick and Simple-stage fallback.
- Run the performance test on the integrated AMD Radeon 780M and record the frame times.
- Add the FEMA National Risk Index and the National Weather Service alerts, so the threat can come from your area. Only coordinates would leave the browser, and only after you pick a city or allow location.
- Add a Spanish catalog, `es.json`. The structure rules already plan for it, and every string already lives in `en.json` under stable keys.

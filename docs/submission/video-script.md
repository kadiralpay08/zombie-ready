# Video script: Zombie-Ready

Target length: 2:42. The hackathon limit is 2:45, so keep a margin. Voice-over is a plain, friendly read, with no music from outside the project. The app's own synthesized sounds can play under the narration at low volume.

## Before you record

- **Screen size:** record at **1280 by 800**. This is the main capture size for every scene.
- **One insert at 390 by 844:** scene 6 uses one 8-second clip of the decision card at phone width. Record it separately and cut it in.
- **Browser:** use a clean window with the address bar and the bookmarks bar hidden, or crop them. Do not show any third-party logo in the frame. The hackathon rules ban third-party trademarks in the video.
- **Terminal and editor:** use a neutral terminal title. Do not show a third-party editor logo. Kiro is the one brand that belongs in the Kiro segment.
- **Demo data:** before recording, fill the household with 2 adults, 2 kids and a dog, so the shot list matches. The threat is Hurricane.
- **Merge first:** the scenes marked IN PROGRESS need their lane merged to `main` and deployed to the draft URL. Check the status table at the end. Record the fallback if the merge is not done.

## Shot list

| # | Time | Screen | Status | Shot and action |
|---|---|---|---|---|
| 1 | 0:00 to 0:12 | Black screen, then the title line | On main (text) | Slow fade-in of the question: "Would your family survive 72 hours?" A cartoon ghost drifts in. |
| 2 | 0:12 to 0:24 | Title screen | IN PROGRESS (lane-b, task 4.17). Fallback: the Household screen header | Slow push-in on the title. Click "Start". |
| 3 | 0:24 to 0:50 | Character creator with costumes | IN PROGRESS (lane-b 4.17, lane-e round 2). Fallback: the Household screen | Add an adult, a teen, a child, an infant and a dog. Change a costume on the child. Show the zombified and cheer reactions in one shot each. |
| 4 | 0:50 to 1:15 | The 3D house, walking as the Survivor | IN PROGRESS (lane-e walk, lane-c hunt). Fallback: the 3D proof at `/?proof=3d` on the draft URL | Move the Survivor from the kitchen to the front door hall with the arrow keys. Press E at a search spot. Mark one item "found" and one "missing". |
| 5 | 1:15 to 1:28 | Shopping list | On main: the Field Manual's list. Hunt list IN PROGRESS | Show the list of only what is missing, with the quantity line ("12 gallons of water for 4 people for 3 days"). |
| 6 | 1:28 to 1:45 | A decision card | On main | Read the question, pick the correct answer and show the "Quick thinking" hours. Cut in the 390 by 844 clip here. |
| 7 | 1:45 to 2:03 | The night, with weather and lights out | Lights out and rain on main only in `/?proof=3d`. In the game flow IN PROGRESS (lane-c 3.29 to 3.41) | Show the rain, then "Lights out": warm lights go down and the flashlight beam appears. Show the event card with its PASS or FAIL stamp and "In real life:" line. |
| 8 | 2:03 to 2:17 | Finale: dawn and the share image | Share image on main. Finale screen IN PROGRESS (lane-b 4.17) | Show "You saw dawn on day 3", the stars and the share image. Wick cheers. |
| 9 | 2:17 to 2:37 | Kiro segment | On main (files) | See the script below. |
| 10 | 2:37 to 2:42 | Closing card | Text | Live URL, the repo URL, and the unofficial notice. |

## Voice-over and on-screen text

**Scene 1 (0:00 to 0:12).** Voice: "What would your family do in a zombie outbreak? Let's find out, and then check the real plan." On screen: "Would your family survive 72 hours?"

**Scene 2 (0:12 to 0:24).** Voice: "Zombie-Ready is a cartoon survival game that ends in a real emergency plan." On screen: the app name and the line "Unofficial fan-made preparedness game."

**Scene 3 (0:24 to 0:50).** Voice: "Describe your household. Add the people, the pets, and anyone who wears glasses or takes daily medicine. Dress them up in cartoon costumes." On screen: "Costumes are for fun."

**Scene 4 (0:50 to 1:15).** Voice: "Then walk through your house, in 3D, and search for the things on the checklist. Found, or missing. Each answer goes on your list." On screen: "Press E to search."

**Scene 5 (1:15 to 1:28).** Voice: "The list shows only what is missing. For a family of four, three days of water is twelve gallons. The number comes from Ready.gov, and the app shows the source." On screen: "12 gallons = 1 gallon per person per day × 4 people × 3 days."

**Scene 6 (1:28 to 1:45).** Voice: "The night starts. Every event has a real-life line from Ready.gov. Some events ask you to pick the right step, and a right answer earns back hours." On screen: "In real life: [line from the guidance]."

**Scene 7 (1:45 to 2:03).** Voice: "A storm rolls in. Lights out. The house goes dark, and Wick's lantern and your flashlight are all that is left." On screen: "Lights out." Then the PASS or FAIL stamp, with its text.

**Scene 8 (2:03 to 2:17).** Voice: "Fix every gap and see dawn on day three. Share the result, and nothing you typed leaves the browser." On screen: "You saw dawn on day 3."

**Scene 9 (2:17 to 2:37).** Voice: "Zombie-Ready was built with Kiro. Each feature has a spec with requirements, design and tasks. Steering files keep the safety rules in every session. A hook re-runs the related tests after each change to the logic folders. Five lanes ran in parallel, each in its own git worktree, and a lane that depends on another waits for that lane's commit." On screen: the `.kiro/specs/` folder, then `lanes.md`, then `git worktree list` in the terminal, then the hook file.

**Scene 10 (2:37 to 2:42).** Voice: "Play it, read the sources, and fix your plan. The link is below." On screen: the live URL, the repository URL, and "Unofficial. In a real emergency, follow local officials."

## Kiro segment in detail (scene 9)

Keep this to 20 seconds. Each beat is one still or a short cut.

1. `.kiro/specs/` in the file tree, with the six spec folders visible (2 s).
2. `requirements.md` open, scrolled to one EARS-style criterion with SHALL (4 s).
3. `.kiro/steering/` with `art-direction.md` open at the Review_Pass steps (4 s).
4. `.kiro/specs/showtime/lanes.md`, scrolled to the lane table (4 s).
5. A terminal with `git worktree list` showing the five worktrees and their branches (3 s).
6. `.kiro/hooks/run-related-tests-on-save.json`, with its `PostFileSave` trigger (3 s).

## Checks before export

- The total runs under 2:42 on a stopwatch.
- No third-party logo is visible in any frame.
- The unofficial notice is on screen in scene 2 and scene 10.
- The scenes marked IN PROGRESS show the real screen, or the fallback named in the table. The voice-over must match what is on screen.
- Every number on screen comes from the app or from `docs/`. Nothing is rounded up.

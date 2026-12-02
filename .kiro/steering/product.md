# Product: Zombie-Ready

Zombie-Ready is a zombie-survival simulation that ends in a real household emergency plan. It answers one question: "Would your family survive 72 hours?"

## Source documents
- Safety advice: #[[file:docs/official-guidance.md]]
- Simulation rules (events, damage, threat modifiers, balance targets): #[[file:docs/scenario-brief.md]]

## How the simulation works
- The family starts with a survival meter of 100 and faces events from hour 0 to hour 72.
- Each event checks the household's real supplies and plan. Each unmet requirement subtracts its damage, multiplied by the threat modifier.
- At 0 the family is zombified at that event's hour. Above 0 at hour 72, the family sees dawn.
- Follow scenario-brief.md exactly for numbers. Do not change damage values or balance targets without being asked.

## Design
- This is a Costume Contest entry. The interface must be haunting, polished and memorable.
- Every spooky element must help the app work:
  - The survival clock gives instant feedback on every choice.
  - The event cards teach the real-life lesson.
  - The autopsy becomes the household's checklist.
- Visual identity: a survival field manual. Use duct tape, stamped labels and hand-drawn cartoon zombies as inline SVG.
- One consistent color palette and one type scale across the whole app. Define them once as design tokens (CSS custom properties) and reuse them.
- No stock art. No third-party logos.
- Design choices must still meet the accessibility rules below.

## Tone
- Funny and spooky. Cartoon zombies.
- Never gory or grim. Safe for kids.

## Safety advice rules
- Every piece of safety advice must come from `official-guidance.md` and link its source URL.
- Never invent quantities, medical advice or safety procedures. If the guidance file does not say it, the app does not say it.
- Quantities shown to users are computed only from the guidance (for example, 1 gallon of water per person per day) and the scenario's 3 days. Example: a family of 4 needs 1 × 4 × 3 = 12 gallons. No other multipliers or "recommended" amounts.
- For medication and medical devices, the advice is always to talk to a doctor, pharmacist or medical provider.
- Story lines are cartoon-spooky. The real-life line and fix on each event card come only from the guidance file.

## Unofficial status
- The app is unofficial. Never imply endorsement by FEMA, CDC, the Red Cross or any agency.
- State in the UI that in a real emergency people should follow local officials.

## Privacy
- All user data stays in the browser.
- Only coordinates may be sent, only to the FEMA and NWS APIs, and only after the user picks a city or allows location.
- No analytics, no trackers, no other network calls with user data.

## Accessibility
- Fully keyboard navigable.
- Screen-reader labels on all controls and status text.
- AA color contrast.
- Status is never shown by color alone (add text or an icon).
- Respect `prefers-reduced-motion`.
- The plan must print readably in black and white.

## Branding and trademarks
- No logos or seals of FEMA, CDC, NWS, the Red Cross or any other organization.
- Mention agencies by name only, as data sources.
- The hackathon's video rules ban third-party trademarks, so keep them out of the app, assets and demo video.

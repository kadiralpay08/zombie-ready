# Implementation Plan: Soundtrack

## Overview

TypeScript (strict), Vite, Vitest, fast-check, Playwright and the Web Audio API, no new dependency and no audio file. Lane F works in `C:\Users\Kadir Alpay\zombie-ready-lane-f` on branch `lane-f` with `E2E_PORT=5178` and at most 2 Playwright workers. Lane F's branch is merged into `lane-d` by the coordinator, so it follows the `.kiro/specs/showtime/lanes.md` rules for Lanes D and E.

Rules for every task:

- Commit after every task with a message that starts with `lane-f:`.
- Pure logic in `src/sim/music.ts` and `src/sim/music-*.ts`; Web Audio and DOM code only in `src/ui/audio/`. Every user-facing string in `src/i18n/en.json` under `audio.*` or `music.*`. Every color and size from a Design_Token, Lane F tokens in a `/* Lane F: ... */` block.
- Additions only in `sound.ts`, `sound-plan.ts`, `settings-panel.ts`, `app-state.ts`, `app.ts`, `en.json`, `tokens.css` and `index.css`: existing exports, values and tests stay unchanged.
- Run the unit tests and the e2e specs that touch the changed files. At the end of each group run `git merge main`, `npm run build`, `npm test` and the full e2e suite through the shared lock script, then commit a gate entry.
- Review_Pass for every visual task: screenshots at 1280 by 800 and 390 by 844 in `.playwright-mcp/lane-f/`, up to two refinement passes, results in `docs/progress-log/lane-f.md`.

## Tasks

- [ ] 1. Group 1: pure foundations
  - [ ] 1.1 Write the music theory core
    - `src/sim/music.ts`: MIDI to Hz, Theme_Keys, chords, the theme table (tempo, swing, key, voices, ranges, progressions), `swungPosition`, `stepTime`
    - _Requirements: 1.1, 1.4, 2.1, 2.2_
  - [ ] 1.2 Write the seeded composer
    - `composeTheme(theme, seed, { mood, loop })`: rhythm and contour from the seed, melody A A' B A'' with chord tones on beats 1 and 3, pad, pluck and tuba bass, Dawn bell
    - _Requirements: 1.2, 1.3, 1.5, 1.6, 1.7, 2.3_
  - [ ] 1.3 Write the Night_Mood and the screen-to-theme map
    - `nightMood(meter, hour)`, `nightProgressionIndex(mood)`, `themeForScreen(screen, outcome)`
    - _Requirements: 3.1, 3.2, 4.1_
  - [ ] 1.4 Unit tests for the Sequencer
    - Theme table, chords inside their keys, determinism, A A' B A'' structure, tonic ending of the Dawn_Theme, tuba pattern, screen map
    - _Requirements: 12.1_
  - [ ] 1.5 Property tests for the Sequencer
    - Properties 1 to 8 of the design
    - _Requirements: 12.1_
  - [ ] 1.6 Write the Ambience plans and their tests
    - `src/sim/music-ambience.ts`: layers per Threat, `ambienceCueFor`, `thunderDelay`; unit tests
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [ ] 1.7 Add the Game_Effect plans and footstep voices
    - `sound-plan.ts` (additive): `GAME_EFFECT_IDS`, `GAME_SOUND_PLANS`, `FOOTSTEP_SURFACES`, `footstepVoices`; unit tests for length, level and variants
    - _Requirements: 6.1, 6.2_
  - [ ] 1.8 Add the music settings to the App state
    - `app-state.ts` (additive): optional `musicOn` and `musicVolume`, `musicSettings`, validation; unit tests for defaults, round trip and problem codes
    - _Requirements: 8.2, 8.4, 8.5_
  - [ ] 1.9 Group 1 gate
    - Merge `main`, build, unit and e2e tests, Lane_Log entry, commit with "gate"

- [ ] 2. Group 2: the audio engine
  - [ ] 2.1 Add the sound engine hooks
    - `sound.ts` (additive): `context()`, `onContext`, `setOutput`, `playVoices`, `playFootstep`, `play` accepts Game_Effects
    - _Requirements: 6.2, 7.6, 9.1_
  - [ ] 2.2 Build the Mixer
    - `src/ui/audio/mixer.ts`: music, ambience and effects buses, master gain, compressor, limiter, ramped `setBus`
    - _Requirements: 9.1, 9.2, 9.3_
  - [ ] 2.3 Build the instruments
    - `src/ui/audio/instruments.ts`: music box, celesta, pad, pluck, tuba and bell notes with click-free envelopes
    - _Requirements: 2.3, 4.4, 9.2, 10.3_
  - [ ] 2.4 Build the Music_Scheduler with Crossfade
    - `src/ui/audio/scheduler.ts`: look-ahead timer, decks, Crossfade in 1 second, loop recompose with the Night_Mood
    - _Requirements: 3.3, 4.2, 4.3, 4.4_
  - [ ] 2.5 Build the Ambience player
    - `src/ui/audio/ambience.ts`: noise and tone layers with LFOs, crackle and cicadas, fridge hum wind-down, rumble, thunder after lightning
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [ ] 2.6 Build the Soundtrack controller
    - `src/ui/audio/soundtrack.ts`: master switch, Music_Toggle and Music_Volume, First_Gesture start, visibility suspend and resume
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 8.4_
  - [ ] 2.7 Unit tests for the engine with a mocked AudioContext
    - Mixer chain and levels, scheduler look-ahead and Crossfade, Ambience, controller toggles and visibility, source scan for network and audio files
    - _Requirements: 10.1, 12.2_
  - [ ] 2.8 Group 2 gate
    - Merge `main`, build, unit and e2e tests, Lane_Log entry, commit with "gate"

- [ ] 3. Group 3: wiring, controls and checks
  - [ ] 3.1 Build the Cue_Watcher
    - `src/ui/audio/cues.ts`: screen to theme, Night_Stage mood and Ambience, card flip, stamp, drip, sparkle, bag pop, `data-sound`
    - _Requirements: 4.1, 4.3, 5.1, 5.2, 5.3, 6.3, 6.4, 6.5_
  - [ ] 3.2 Mount the Soundtrack in the app
    - `src/ui/audio/index.ts` (`mountSoundtrack`, `playFootstep`, `onLightning`), one call in `app.ts`, the dev mirror
    - _Requirements: 5.4, 6.2, 7.1, 7.2_
  - [ ] 3.3 Add the Music_Toggle and Music_Volume to the settings panel
    - `src/ui/audio/music-settings.ts`, one appended mount in `settings-panel.ts`, `audio.*` strings, `audio.css`, Lane F tokens, contrast rows if a new pair appears; Review_Pass
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.6, 8.7, 9.5_
  - [ ] 3.4 Build the dev-only Sound_Board
    - `src/ui/audio/board.ts`, the guarded `?board=sound` branch in `app.ts`, `audio.board.*` strings; Review_Pass
    - _Requirements: 11.1, 11.2, 11.3_
  - [ ] 3.5 Write the e2e tests
    - `tests/e2e/soundtrack.spec.ts`: no AudioContext before the First_Gesture, music follows the screen, toggles saved and exported, no audio request, Sound_Board, production build has no board
    - _Requirements: 7.1, 8.4, 10.1, 11.2, 12.3_
  - [ ] 3.6 Final gate
    - Merge `main`, build, unit tests, full e2e through the lock script, Lane_Log entry with requests to other lanes, commit with "gate"

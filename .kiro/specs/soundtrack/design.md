# Design Document: Soundtrack

## Overview

The soundtrack is split the same way as the rest of Zombie-Ready: pure, seeded logic in `src/sim`, and Web Audio and DOM code in `src/ui/audio/`. The Sequencer composes a Song as plain data. The Music_Scheduler turns a Song into Web Audio notes. Everything plays through one Mixer on the one audio context of the existing sound engine (`src/ui/components/sound.ts`), so the Sound_Toggle stays the master switch.

```
src/sim/music.ts            Sequencer: keys, chords, themes, composeTheme, nightMood, swing, themeForScreen (pure)
src/sim/music-ambience.ts   Ambience plans per Threat, Ambience_Cues, thunder delay (pure)
src/sim/music-mix.ts        Mixer levels, defaults and ramp times (pure)
src/ui/components/sound-plan.ts   + Game_Effect plans, footstepVoices (pure, additive)
src/ui/components/sound.ts        + context listener, output bus, playVoices, playFootstep (additive)
src/services/app-state.ts         + musicOn?, musicVolume? (additive)
src/ui/audio/mixer.ts       buses, master gain, compressor, limiter
src/ui/audio/instruments.ts music box, celesta, pad, pluck, tuba, bell voices
src/ui/audio/scheduler.ts   Music_Scheduler: look-ahead scheduling, decks, Crossfade
src/ui/audio/ambience.ts    Ambience player and Ambience_Cues
src/ui/audio/soundtrack.ts  the controller: settings, master switch, visibility, theme, ambience
src/ui/audio/cues.ts        Cue_Watcher: screen, Night_Stage and data-sound wiring
src/ui/audio/index.ts       mountSoundtrack, playFootstep, onLightning (public API)
src/ui/audio/board.ts       Sound_Board (dev only, dynamic import)
src/ui/audio/music-settings.ts    Music_Toggle and Music_Volume rows for the settings panel
```

`src/ui/app.ts` gets one import and one `mountSoundtrack(...)` call, plus the DEV-only `?board=sound` branch. `settings-panel.ts` gets one appended block that mounts the music rows. No other file of another lane changes.

## Sequencer (`src/sim/music.ts`)

### Theory

- Notes are MIDI numbers; `midiToHz(m) = 440 * 2 ** ((m - 69) / 12)`.
- Every theme has the tonic A (MIDI 57 for A3). Minor Theme_Key: pitch classes {0, 2, 3, 5, 7, 8, 10, 11} relative to the tonic (natural minor plus the raised seventh for the major V chord). Major Theme_Key: {0, 2, 4, 5, 7, 9, 11}.
- A chord is a list of three pitch classes relative to the tonic, for example `i = [0, 3, 7]`, `V = [7, 11, 2]`, `VI = [8, 0, 3]`, `ii° = [2, 5, 8]`. Every chord tone is inside its theme's Theme_Key (checked by a unit test).
- A Song has 8 bars of 16 steps (a step is a sixteenth note). `swungPosition(stepInBeat, swing)` maps the four sixteenths of a beat to fractions of the beat: 0, swing / 2, swing, swing + (1 - swing) / 2, with swing from 0.5 (straight) to 0.68. It is strictly increasing and stays below 1.
- `stepTime(step, tempo, swing)` is the start of a step in seconds from the start of the Song.

### Themes

| Theme | Tempo (BPM) | Swing | Key | Lead | Bass | Character |
|---|---|---|---|---|---|---|
| title | 72–84 | 0.58–0.62 | minor | music box | pluck, half notes | wistful, sparse melody, long notes |
| creator | 104–120 | 0.62–0.66 | minor | celesta | pluck, bouncy | busy, playful |
| hunt | 104–120 | 0.62–0.66 | minor | music box | pluck, walking | curious, skipping rhythm |
| night | 88–100 | 0.56–0.6 | minor | celesta, lower | soft pulsing pluck | tense; progression from the Night_Mood |
| dawn | 76–88 | 0.5–0.54 | major | music box | pluck | warm, ends on I; bell counter-melody |
| zombie | 84–96 | 0.6–0.64 | minor | music box, high and sparse | tuba oom-pah with pickups | silly waddle |

The tempo and the swing are picked from their ranges by the seed. Progressions (one chord per bar, played twice over 8 bars) are listed per theme. The Night_Theme has three progressions ordered bright to dark: `i VI III VII`, `i iv VI V`, `i ii° iv V`. `nightProgressionIndex(mood) = min(2, floor(mood * 3))`.

### Melody (A A' B A'')

1. The seed picks a 2-bar rhythm from a list of catchy rhythms (onset steps and lengths) and a contour: one signed scale-step move per onset.
2. **A** (bars 1–2) realizes the contour on the chords of bars 1–2, starting on the chord tone nearest the middle of the lead range.
3. **A'** (bars 3–4) keeps the rhythm and contour and refits it to the chords of bars 3–4.
4. **B** (bars 5–6) uses a second contour from the seed (the answer).
5. **A''** (bars 7–8) repeats A and forces the last note onto the tonic (or the nearest chord tone of the last chord) with a long value.

Realizing a contour: a move goes up or down by scale steps of the Theme_Key, then the pitch is clamped to the lead range by octave moves (and by scale steps where an octave does not fit). On steps 0 and 8 of a bar (beats 1 and 3) the pitch snaps to the nearest chord tone of that bar's chord within the range. This keeps every note in the key and in range by construction.

### Other voices

- **pad**: the three chord tones in the pad range, held for the whole bar.
- **bass** (pluck): root on step 0, fifth or root on step 8, and for bouncy themes a pickup on step 14 that steps toward the next bar's root.
- **bass** (tuba, Zombie_Theme): "oom" root on steps 0 and 8, "pah" on 4 and 12 played by the pad an octave up, and a two-note stepwise pickup on steps 12 and 14 into the next root.
- **bell** (Dawn_Theme): the chord tones of each bar, arpeggiated on steps 2, 6 and 10, an octave above the lead.

Ranges (MIDI): lead 69–88, pad 52–71, bass 33–52, bell 81–96.

### Night_Mood

`nightMood(meter, hour) = clamp01(0.8 * (1 - meter / 100) + 0.25 - 0.25 * hour / 72)`, rounded to 2 decimals, so that a full meter at hour 0 gives 0.25 (the bright progression, a little tense), a falling meter darkens it, and the approach of dawn brightens it. It is monotone in both arguments (property test).

### Screen to theme

`themeForScreen(screen, outcome)`: `title`, `manual` → title; `household`, `creator` → creator; `hunt`, `threat`, `supplies` → hunt; `night` → night; `result` → dawn for `"dawn"`, zombie for `"zombified"`, title when there is no run; anything else → title. An element on the page with a `data-music-theme` attribute overrides the screen (a convention for the Title_Screen and the Finale of other lanes).

## Ambience (`src/sim/music-ambience.ts`)

Each Threat maps to a list of Ambience layers, as plain data:

| Threat | Layers |
|---|---|
| hurricane | rain (high-passed noise, steady), wind (band-passed noise swept by a slow LFO) |
| tornado | deep wind roar (low-passed noise, slow swell), light wind |
| flood | rushing water (band-passed noise around 600 Hz with a fast shimmer LFO) |
| wildfire | soft crackle (random short noise ticks), low warm bed |
| earthquake | quiet low bed; the rumble is an Ambience_Cue on each Event_Card |
| winter-storm | hushed snowy wind (band-passed noise around 900 Hz, slow LFO, very quiet) |
| heat-wave | cicadas (band-passed noise around 4.5 kHz, amplitude-pulsed at 28 Hz in slow waves), a dry bed |
| power-outage | fridge hum (60 Hz and 120 Hz tones, very quiet) until "Lights out" |

`ambienceCueFor(threat, eventId)` returns `"rumble"` for every event of an earthquake night, `"fridgeOff"` for `lights-out` in a power-outage night, and `null` otherwise. `thunderDelay(seed, n)` gives the delay of the n-th thunder in 0.6 to 1.6 seconds.

## Game_Effects (`sound-plan.ts`, additive)

`GAME_EFFECT_IDS` lists cupboard, drawer, itemFound, bagPop, door, cardFlip, stamp, drip and sparkle. `GAME_SOUND_PLANS` holds their Voices in the existing `Voice` format. `footstepVoices(surface, variant)` returns the Voices of one footstep: a short filtered noise burst and a soft low thump whose filter and pitch depend on the surface (wood: a hollow 180 Hz knock; tile: a bright click; carpet: a dull, low-passed pad; grass: a soft high rustle; concrete: a dry, short tap). `variant` (0 to 3) shifts pitch and level by a few percent. The engine's `play` accepts both `SoundEffectId` and `GameEffectId`; `SOUND_EFFECT_IDS` and `SOUND_PLANS` are unchanged, so Lane A's tests over them still hold.

## Sound engine hooks (`sound.ts`, additive)

- `context(): AudioContext | null` and `onContext(listener)`: the Soundtrack starts its Mixer on the same context the moment the engine creates it (the Sound_Toggle click or the First_Gesture).
- `setOutput(pick)`: where effects connect. The Soundtrack routes effects into the effects bus; without it, effects go straight to the destination as before.
- `playVoices(voices)`: plays a Voice list (the footsteps) with the same envelope code as `play`.
- `playFootstep(surface)`: picks the next variant and calls `playVoices`.

## Mixer (`src/ui/audio/mixer.ts`)

```
music bus ─┐
ambience ──┼─> master gain ─> compressor (−20 dB, 3:1, 10 ms) ─> limiter (−3 dB, 20:1, 2 ms) ─> destination
effects ───┘
```

Levels: the effects bus is 1 (each effect already carries `MASTER_VOLUME = 0.2`, so the loudest effect voice peaks at 0.2 � 0.9 = 0.18). The music bus is `MUSIC_MAX_GAIN = 0.2` times the Music_Volume; the instruments' peaks add up to `MUSIC_PEAK_SUM = 0.9`, so music at 100 percent peaks at 0.18 and at the default 35 percent at 0.063. The Ambience bus is `AMBIENCE_GAIN`, chosen so that the Ambience layers peak below 0.063. `setBus(bus, value, seconds)` ramps with `setTargetAtTime`, never jumps.

## Music_Scheduler (`src/ui/audio/scheduler.ts`)

- A timer (25 ms interval, injectable) calls `tick()`; `tick()` schedules every note whose start falls before `currentTime + 0.15 s`.
- A **deck** plays one Song into its own gain. `play(theme)` creates a new deck that fades in over `CROSSFADE_SECONDS = 1`, and fades the old deck out over the same second, then disconnects it. Asking for the theme already playing does nothing.
- At each loop end the deck recomposes: the Night_Theme with the latest Night_Mood (from a getter), the other themes with the loop index, so that odd loops play the B answer with a second contour.
- `stop(seconds)` fades all decks out. `dispose()` clears the timer.
- Instruments (`instruments.ts`) build each note from oscillators, a low-pass filter and a gain envelope with a 5 ms minimum attack and an exponential release, and stop their sources after the release.

## Soundtrack controller (`src/ui/audio/soundtrack.ts`)

State: the sound engine's enabled flag, the Music_Toggle and Music_Volume from the store, the wanted theme, the wanted Ambience Threat (or none), the document visibility. On any change it computes:

- `musicAudible = enabled && musicOn && musicVolume > 0 && contextExists`
- the music bus target `musicVolume / 100 * MUSIC_MAX_GAIN`, ramped in 0.1 s
- the master gain: 1 while enabled, ramped to 0 in 0.3 s when the Sound_Toggle turns off
- `visibilitychange`: `suspend()` while hidden, `resume()` when visible and enabled

The controller is created with injected `engine`, `getSettings`, `subscribe` and `documentLike`, so unit tests drive it with a mocked AudioContext.

## Cue_Watcher (`src/ui/audio/cues.ts`)

A `MutationObserver` on `#main` (child list and the attributes `data-state`, `data-room`, `data-kind`) and a store subscription feed one `observe()` function, run once per microtask:

- the screen: the `aria-labelledby` of `main > .screen` without `-title`, overridden by a visible `[data-music-theme]`;
- on the Night_Stage: from `session.run`, the card on display (`cardsOf(run.currentRun)[run.revealed - 1]`), its meter, hour and event id, and the Threat;
- transitions: a new card → card flip; a new Event_Card → stamp thunk after 0.25 s and the Ambience_Cue for its event; a lower meter → candle drip; a Decision_Card whose `data-state` becomes `correct` → sparkle.
- A capturing click listener on the document plays the bag pop for `.gobag__item` and the effect named by any `[data-sound]` control.

## Settings (`app-state.ts`, `settings-panel.ts`)

`Settings` gains `musicOn?: boolean` and `musicVolume?: number` (whole number 0 to 100, a multiple of 5 is not required on import). They are optional, so a state without them round-trips unchanged and old saves load with the defaults (`musicSettings(settings)` resolves `musicOn ?? true`, `musicVolume ?? 35`). `checkState` copies them only when present, and reports `shape` for a wrong type and `range` for a value outside 0 to 100 or not whole.

`settings-panel.ts` appends `createMusicRows(...)` after the Sound row: a Music checkbox with an On/Off state pill and help text, and a Music volume range input with a visible percent value and `aria-valuetext`. Strings live under `audio.*` in `en.json`; styles in the new `src/ui/styles/audio.css` with tokens only (a Lane F token block in `tokens.css` for the slider track and thumb sizes).

## Sound_Board (`src/ui/audio/board.ts`)

Loaded only by `import.meta.env.DEV && isSoundBoardQuery(location.search)` in `app.ts`, through dynamic `import()`, so Vite drops it from the production bundle. It shows grouped buttons (themes, ambience, cues, effects, footsteps), a stop button and a Night_Mood range input, with its own Sound engine start on the first press.

## Dev mirror

In development only, `window.__zombieAudio` exposes `snapshot()` with the theme, the ambience Threat, the context state, the bus targets and the counts of notes and effects played. The e2e tests read it. Production builds do not define it.

## Correctness properties

1. **Determinism**: `composeTheme(theme, seed, opts)` deep-equals itself for the same inputs (Requirement 1.2).
2. **In key**: every note's pitch class is in the theme's Theme_Key (1.4).
3. **In range and in bounds**: every note lies in its voice range, starts at 0 to 127 and ends by step 128 (1.3, 1.5).
4. **Chord tones on strong beats**: every lead note on step 0 or 8 of a bar is a tone of that bar's chord (1.7).
5. **Tempo**: the tempo is inside the theme's range for every seed (2.1).
6. **Swing order**: `swungPosition` is strictly increasing in the step and below 1 for every swing in range (design).
7. **Night_Mood monotone** in the meter and the hour, inside [0, 1] (3.1).
8. **Darker progression**: `nightProgressionIndex` never decreases as the mood rises (3.2).

## Testing

- `tests/unit/sim/music.test.ts`, `tests/property/music.test.ts`: Properties 1–8 and the theme table.
- `tests/unit/sim/music-ambience.test.ts`: every Threat has layers, the cues and the thunder delay.
- `tests/unit/ui/audio-*.test.ts`: a mocked AudioContext records nodes, connections and automation; tests for the Mixer chain and levels, the scheduler look-ahead and Crossfade, the Ambience, the controller (master switch, Music_Toggle, Music_Volume, visibility), the Game_Effect lengths and the footstep variants, and a source scan (no fetch, no audio file, no URL).
- `tests/unit/services/app-state-music.test.ts`: defaults, round trip and problem codes.
- `tests/e2e/soundtrack.spec.ts`: no AudioContext before the First_Gesture, the music follows the screen, the toggles save and survive a reload, the export holds them, no audio request, the Sound_Board works.

## Open requests to other lanes

- **Lane A** (`src/services/app-state.ts` `DEFAULT_SETTINGS`, `tests/e2e/sound.spec.ts`, game-feel 14.1): if the owner wants music heard by default, flip `soundOn` to `true` for new players. The Soundtrack already starts on the First_Gesture when Sound is on.
- **Lane A** (`src/ui/three/house3d.ts` or the Night_Stage): call `onLightning()` from `src/ui/audio/index.ts` at each Lightning_Flash event, so thunder follows it.
- **Lane E** (`src/ui/three/player/walk-mode.ts`): call `playFootstep(surface)` from `src/ui/components/sound.ts` on each step.
- **Lane C** (Supplies_Hunt): put `data-sound="cupboard"`, `"drawer"`, `"door"` on spot controls and `data-sound="itemFound"` on the found-item control, or call `sound.play(...)` directly.
- **Lane B** (Title_Screen, Finale): put `data-music-theme="title"` on the Title_Screen root, and `data-music-theme="dawn"` or `"zombie"` on the Finale if it is not on the Result screen.

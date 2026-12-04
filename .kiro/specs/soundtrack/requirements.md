# Requirements Document

## Introduction

Soundtrack is a feature spec for Zombie-Ready, run by Lane F. It makes the game sound like a real video game: procedural music, ambience for each Threat on the Night_Stage, and more sound effects. Everything is generated in the browser with the Web Audio API. No audio file ships, no dependency is added and no network request is made.

This spec extends the Sound_Effects and the Sound_Toggle of the game-feel spec (Requirement 14) and the Settings of game-feel Requirement 16. It changes these rules, and only these:

- **Game-feel 14.6** (each Sound_Effect lasts 2 seconds or less at one fixed volume) still holds for every Sound_Effect and every Game_Effect. Music and Ambience are continuous and follow Requirements 4, 5 and 9 of this spec instead.
- **The help text of the Sound setting** ("Plays short spooky effects, never music") no longer holds. The settings panel shows the new text of Requirement 8.7.
- **Game-feel 14.1** (sound starts off) is kept. The owner asked for music "on by default at a low volume". This spec meets that inside 14.1: the Music_Toggle is on by default at a low Music_Volume, and the music is heard as soon as the player turns Sound on. Making Sound itself on by default would change 14.1 and tests owned by Lane A, so it is filed as a request to Lane A (design, "Open requests").

All other rules stay in force: no information by sound alone, Reduced_Motion_Preference, privacy (no network calls), originality (no music or sound from an existing game or film), the layer rules of `.kiro/steering/structure.md` (pure logic in `src/sim`, audio and DOM code only in `src/ui`), and every user-facing string in `src/i18n/en.json`.

## Glossary

Terms of the main, game-feel and showtime specs are reused unchanged: App, Household, Threat, Event, Event_Card, Decision_Card, Survival_Meter, Dawn, Zombified, Night_Stage, Stage_Room, Sound_Effect, Sound_Toggle, Storage, State_Export, Reduced_Motion_Preference, Wick, Go_Bag_Game, Courage_Candle, Title_Screen, Character_Creator, Supplies_Hunt, Walk_Mode, Lightning_Flash.

- **Music_Theme**: One looping piece of music. The six themes are Title_Theme, Creator_Theme, Hunt_Theme, Night_Theme, Dawn_Theme and Zombie_Theme.
- **Sequencer**: The pure, seeded module `src/sim/music.ts` that composes a Music_Theme into a Song.
- **Song**: The Sequencer's output for one Music_Theme: tempo, swing, key, 8 bars of chords and the notes of every Music_Voice.
- **Music_Voice**: One part of a Song: `lead` (music box or celesta melody), `pad` (soft sustained chords), `bass` (plucked bass, or the tuba-like bass of the Zombie_Theme) and `bell` (the Dawn_Theme's counter-melody).
- **Theme_Key**: The pitch classes a Music_Theme may use. Minor themes use the natural minor scale plus its raised seventh (harmonic minor). The Dawn_Theme uses the major scale.
- **Night_Mood**: A number from 0 (bright) to 1 (dark) computed from the Survival_Meter and the hour. It picks the Night_Theme's chord progression.
- **Music_Scheduler**: The `src/ui/audio/` code that plays a Song with Web Audio, scheduling notes a short time ahead.
- **Crossfade**: The change from one Music_Theme to another: the old one fades out while the new one fades in.
- **Ambience**: The continuous background sound of one Threat on the Night_Stage.
- **Ambience_Cue**: A short ambience change tied to a Night_Stage moment: the earthquake rumble, the fridge hum cutting out, and thunder after a Lightning_Flash.
- **Game_Effect**: A new short effect of this spec: the footsteps, cupboard, drawer, item found, bag pop, door creak, card flip, stamp thunk, candle drip and sparkle. Wick's giggle is the existing `giggle` Sound_Effect.
- **Footstep_Surface**: One of wood, tile, carpet, grass and concrete.
- **Mixer**: The audio graph every sound goes through: the music, ambience and effects buses, a master gain, a compressor and a limiter.
- **Music_Toggle**: The "Music" checkbox in the settings panel.
- **Music_Volume**: The music volume slider in the settings panel, from 0 to 100 percent.
- **First_Gesture**: The player's first pointer press or key press on the page, or a click on the Sound_Toggle.
- **Cue_Watcher**: The `src/ui/audio/` code that watches the screen on display and the Night_Stage, and tells the Soundtrack what to play.
- **Sound_Board**: The dev-only page at `/?board=sound` with one button for every Music_Theme, Ambience, Ambience_Cue and effect.

## Requirements

### Requirement 1: Seeded Sequencer

**User Story:** As a developer, I want the music composed by a pure, seeded module, so that it is the same every time and can be tested without a browser.

#### Acceptance Criteria

1. THE Sequencer SHALL be a pure module in `src/sim/music.ts` (and `src/sim/music-*.ts`) with no DOM access, no Web Audio access and no randomness other than its seed.
2. WHEN the Sequencer composes the same Music_Theme with the same seed and the same Night_Mood, THE Sequencer SHALL return an equal Song.
3. THE Sequencer SHALL return Songs of 8 bars of 16 steps each, with one chord per bar, and every note SHALL start inside the Song and end no later than its last step.
4. THE Sequencer SHALL use only pitch classes of the Theme_Key for every note of every Music_Voice.
5. THE Sequencer SHALL keep every note of a Music_Voice inside that voice's pitch range for the Music_Theme.
6. THE Sequencer SHALL build the lead melody from a short repeated motif in the form A A' B A'' (the motif, the motif fitted to new chords, an answer, and the motif ending on the tonic), so that the tune is catchy.
7. THE Sequencer SHALL place every note of the lead on a chord tone on the first and third beat of each bar.

### Requirement 2: Music_Themes

**User Story:** As a player, I want music that changes with the part of the game I am in, so that the game feels alive but never scary.

#### Acceptance Criteria

1. THE App SHALL provide six Music_Themes with these tempos in beats per minute: Title_Theme 72 to 84 (wistful, inviting), Creator_Theme and Hunt_Theme 104 to 120 (bouncy, curious), Night_Theme 88 to 100 (tenser), Dawn_Theme 76 to 88 (a warm major resolution) and Zombie_Theme 84 to 96 (a silly waddling bass).
2. THE Title_Theme, Creator_Theme, Hunt_Theme, Night_Theme and Zombie_Theme SHALL be in a minor Theme_Key with a playful swing, and THE Dawn_Theme SHALL be in the major Theme_Key of the same tonic and SHALL end each loop on the tonic chord.
3. THE Zombie_Theme SHALL carry its bass on a tuba-like voice in an "oom-pah" pattern with stepwise pickups, and SHALL contain no sound or melody that is meant to frighten.
4. THE music SHALL be original: no melody, chord sequence or sound copied from an existing game, film or song.

### Requirement 3: Night_Mood

**User Story:** As a player, I want the night music to follow my family's luck, so that the clock and the candle feel connected to what I hear.

#### Acceptance Criteria

1. THE Sequencer SHALL compute the Night_Mood from the Survival_Meter and the hour so that, at a fixed hour, a lower Survival_Meter never gives a brighter Night_Mood, and, at a fixed Survival_Meter, a later hour never gives a darker Night_Mood.
2. THE Night_Theme SHALL pick a darker chord progression for a higher Night_Mood, from at least three progressions ordered from bright to dark, and SHALL keep the same tempo range and Theme_Key at every Night_Mood.
3. WHEN the Night_Mood changes while the Night_Theme plays, THE Music_Scheduler SHALL apply the new progression at the start of the next loop, without stopping the music.

### Requirement 4: Playing and changing themes

**User Story:** As a player, I want the music to change smoothly between screens, so that it never cuts or jumps.

#### Acceptance Criteria

1. THE App SHALL pick the Music_Theme for the screen on display: Title_Theme for the Title_Screen and the Field Manual, Creator_Theme for the Household screen and the Character_Creator, Hunt_Theme for the Supplies_Hunt, Threat and Supplies screens, Night_Theme for the Night_Stage, and on the Result screen the Dawn_Theme after a night that reached Dawn and the Zombie_Theme after a night that ended Zombified.
2. WHEN the Music_Theme changes, THE Music_Scheduler SHALL Crossfade from the old theme to the new one in 1 second (0.8 to 1.2 seconds).
3. WHEN the same screen is shown again or rebuilt, THE Music_Scheduler SHALL keep playing the current Music_Theme without restarting it.
4. THE Music_Scheduler SHALL schedule notes ahead on the audio clock, so that the timing does not depend on the page's frame rate, and SHALL ramp every note in and out so that no note clicks.

### Requirement 5: Ambience and Ambience_Cues

**User Story:** As a player, I want to hear the storm or the heat around the house, so that each Threat feels different.

#### Acceptance Criteria

1. WHILE the Night_Stage is on display, THE App SHALL play the Ambience of the night's Threat: rain and wind for hurricane, a deep wind roar for tornado, rushing water for flood, a soft fire crackle for wildfire, a low rumble at earthquake events, a hushed snowy wind for winter storm, a dry buzzing heat with cicadas for heat wave, and a fridge hum for power outage.
2. WHEN the "Lights out" Event_Card shows in a power-outage night, THE App SHALL wind the fridge hum down and keep it off for the rest of that night.
3. WHEN an Event_Card shows in an earthquake night, THE App SHALL play a low rumble that swells and fades within 3 seconds.
4. WHEN a Lightning_Flash event happens, THE App SHALL play a thunder rumble 0.6 to 1.6 seconds later, at the fixed moderate volume of the Sound_Effects.
5. WHEN the Night_Stage is left, THE App SHALL fade the Ambience out within 1 second.

### Requirement 6: Game_Effects

**User Story:** As a player, I want small sounds for my actions, so that searching, packing and answering feel satisfying.

#### Acceptance Criteria

1. THE App SHALL provide the Game_Effects footstep (one per Footstep_Surface), cupboard open, drawer open, item found chime, bag pop, door creak, card flip, stamp thunk, candle drip and sparkle, each made from Web Audio oscillators and noise, each lasting 2 seconds or less at the fixed moderate volume of the Sound_Effects.
2. THE App SHALL export `playFootstep(surface)` for Walk_Mode, where `surface` is a Footstep_Surface, and SHALL vary consecutive footsteps slightly so that a walk does not sound mechanical.
3. WHEN a new Event_Card or Decision_Card shows on the Night_Stage, THE App SHALL play the card flip, and WHEN an Event_Card's verdict stamp lands, the stamp thunk.
4. WHEN the Courage_Candle shows a loss, THE App SHALL play the candle drip; WHEN a Decision_Answer is correct, the sparkle; WHEN an item is grabbed in the Go_Bag_Game, the bag pop.
5. WHEN the player activates a control that carries a `data-sound` attribute naming a Game_Effect, THE App SHALL play that Game_Effect, so that other screens (the Supplies_Hunt) can use the effects without new wiring.

### Requirement 7: First gesture, visibility and the master switch

**User Story:** As a player, I want no sound before I act and no sound while the tab is hidden, so that the game follows browser rules and never surprises me.

#### Acceptance Criteria

1. THE App SHALL create no audio context and play nothing before the First_Gesture.
2. WHILE the Sound_Toggle is on, WHEN the First_Gesture happens, THE App SHALL start the Music_Theme of the screen on display, if the Music_Toggle is on.
3. WHILE the Sound_Toggle is off, THE App SHALL play no music, no Ambience, no Ambience_Cue and no effect.
4. WHEN the Sound_Toggle is turned off, THE App SHALL fade every sound out within 0.5 seconds; WHEN it is turned on again, THE App SHALL resume the music of the screen on display.
5. WHILE the document is hidden, THE App SHALL suspend the audio, and WHEN it becomes visible again, THE App SHALL resume it if the Sound_Toggle is on.
6. IF Web Audio is missing or fails, THEN THE App SHALL leave the Sound_Toggle's "Sound unavailable" behavior unchanged and SHALL not throw.

### Requirement 8: Music_Toggle and Music_Volume

**User Story:** As a player, I want to turn the music off or down without losing the sound effects, so that the game suits me.

#### Acceptance Criteria

1. THE settings panel SHALL show the Music_Toggle and the Music_Volume next to the Sound setting, both with visible labels, reachable and operable by keyboard alone.
2. THE Music_Toggle SHALL be on by default and THE Music_Volume SHALL be 35 percent by default.
3. THE Music_Volume SHALL be a range input from 0 to 100 in steps of 5, with its value stated in text next to it and in `aria-valuetext` (for example "35 percent").
4. WHEN the player changes the Music_Toggle or the Music_Volume, THE App SHALL apply it to the music within 0.3 seconds, SHALL save it in Storage and SHALL include it in the State_Export.
5. THE App SHALL accept a saved or imported state without the music settings and give it the defaults, and SHALL reject a music setting of the wrong type or out of range with the existing problem codes `shape` and `range`.
6. WHEN the player turns the Music_Toggle on or off, THE App SHALL announce the new state in the live region.
7. THE Sound setting's help text SHALL say that Sound covers effects, ambience and music, and THE Music_Toggle's help text SHALL say that music plays only while Sound is on.

### Requirement 9: Comfort

**User Story:** As a player, especially a young one, I want sound that is never sudden or loud, so that the game stays cozy.

#### Acceptance Criteria

1. THE App SHALL send every sound through the Mixer: music, Ambience and effects each through their own bus, then a master gain, a compressor and a limiter, before the speakers.
2. THE App SHALL start and stop every sound with a ramp of at least 5 milliseconds, and SHALL start every Music_Theme and Ambience with a fade-in of at least 0.5 seconds.
3. AT 100 percent Music_Volume, THE summed peak level of all Music_Voices SHALL be no higher than the peak level of the loudest Sound_Effect voice, and THE summed peak level of the Ambience layers SHALL be lower than the music peak at the default Music_Volume.
4. THE App SHALL convey no information by sound alone: every moment with a sound keeps its visible text.
5. WHILE the Reduced_Motion_Preference is set, THE App SHALL leave the Sound_Toggle, the Music_Toggle and the Music_Volume as the player set them.

### Requirement 10: Privacy and originality of the audio

**User Story:** As a family, I want the sound to cost no data and use nothing borrowed, so that the app stays private and original.

#### Acceptance Criteria

1. THE App SHALL make 0 network requests for audio: no audio file, no `fetch`, no `<audio>` element and no audio URL.
2. THE App SHALL add no dependency for audio.
3. THE audio code SHALL use only Web Audio oscillators, noise buffers, filters, gains and dynamics nodes.

### Requirement 11: Sound_Board

**User Story:** As a developer, I want one page with every sound, so that I can check them by ear.

#### Acceptance Criteria

1. WHERE the App runs in development (`import.meta.env.DEV`), THE App SHALL show the Sound_Board at `/?board=sound` with one button for every Music_Theme, every Ambience, every Ambience_Cue, every Sound_Effect and every Game_Effect, a stop button, and a Night_Mood slider.
2. THE production build SHALL contain no Sound_Board code and SHALL ignore `?board=sound`.
3. THE Sound_Board SHALL create its audio context only when the player presses one of its buttons, and SHALL be operable by keyboard with every label from `src/i18n/en.json`.

### Requirement 12: Tests

**User Story:** As a developer, I want the soundtrack covered by tests, so that it stays correct when other lanes merge.

#### Acceptance Criteria

1. THE project SHALL have unit tests and fast-check property tests for the Sequencer: same seed gives the same Song, notes stay in the Theme_Key and in range, tempos stay in each theme's range, the swing keeps steps in order, and the Night_Mood is monotone.
2. THE project SHALL have unit tests with a mocked AudioContext for the Mixer, the Music_Scheduler, the Crossfade, the Ambience, the master switch, the Music_Toggle and the Music_Volume.
3. THE project SHALL have e2e tests that check that no AudioContext exists before the First_Gesture, that the Music_Toggle and Music_Volume are saved and survive a reload, that the music follows the screen, and that no network request is made for audio.

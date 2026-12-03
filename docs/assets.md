# Asset_Record

Every shipped font, image and sound, with its author, license and source. Fonts load from the app's own origin.

| Name | Type | Author | License | Source URL |
|---|---|---|---|---|
| Griffy (Display_Font, Latin subset, WOFF2) | Font | Font Diner | SIL Open Font License 1.1 (`public/fonts/Griffy-OFL.txt`) | https://fonts.google.com/specimen/Griffy |
| Atkinson Hyperlegible (400, 400 italic, 700, Latin WOFF2) | Font | Braille Institute of America | SIL Open Font License 1.1 (`public/fonts/AtkinsonHyperlegible-OFL.txt`) | https://fonts.google.com/specimen/Atkinson+Hyperlegible |
| Favicon (`public/favicon.svg`) | Image | Zombie-Ready project (original artwork) | MIT (project license, `LICENSE`) | https://github.com/kadiralpay08/zombie-ready |

| Sound_Effects: thunder, creak, ghost giggle, candle puff, dawn chime | Sound (synthesized in code) | Zombie-Ready project (original work) | MIT (project license, `LICENSE`) | `src/ui/components/sound-plan.ts` and `sound.ts` |

No sound files are shipped (`public/sounds/` does not exist). The five Sound_Effects are synthesized in the browser with the Web Audio API from plain oscillators and noise, so they are original work with no third-party audio and no network request. Add each new image or sound file to this table when it is added, and credit it in `README.md`.

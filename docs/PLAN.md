# Release plan

## Recent releases
| Version | Highlights |
|---|---|
| **6.49** | The dial ring on the nine sculpted themes is one closed matte track of constant width with the value arc over it at the same width, round caps and a gap showing bare track, a 14% band, a soft halo instead of the carved lip, and a re-measured face (day line "Thu 10 Dec", a 124px text column with 10px of air, no broken last-session amount). Button shadows become one wide low-alpha halo; the three allocation donuts take the same band and halo and are all drawn with square segments and a flat 2-degree margin (the round-cap ring stays on the dial: on a 9.4% segment the cap reach leaves a stub and a gap wider than the segment). Scoped to the nine ids; no identifier changed. |
| **6.48** | 6.48 adds the seven sculpted 3D dial themes Rajiv drew in his own sheet to MarketPulse Pro, plus two reverse-colour variants of them, and one big round dial that opens from the Home orbs, the allocati... |
| **6.47** | The Card layout's P&L card shows the NIFTY 50 index panel and the session sparkline in its right half in every theme (`.dd-nifty` / `.dd-chart` were `display:none` outside Layout = Dial), and the price-status line follows the card's ink instead of being forced white. 432 theme-and-layout checks. |
| **6.46** | The three round-gauge dial faces (Midnight Dial, Rose Dial, Emerald Dial) draw the day line in a band at the top of the disc, fading before the text, and the ring is the gauge - the line no longer runs through the value, the change or the last-session line. Everything from 6.45 is unchanged. No identifier changed. |
| **6.45** | The app-name banner ("Assets Pie" with the dial) is the first block on Home again: the Cyber Glass family gave every block `order: 10` and left the banner there, so it sat below the reminders card near the bottom of Home. Home layout is a setting of its own - Dial (round day P&L / NIFTY 50 gauge), Card (big Today P&L card) or Grid (tiles) - first on Settings and on the Theme page, saved on the device, not moveable by a colour theme. Three round-gauge themes join the Ice Dial family: Midnight Dial, Rose Dial, Emerald Dial. Cyber Glass stays the default theme, Card the default layout. The sw.js precache list gains the five sheets it was missing (kits-6-42, fix-6-42, glass-6-42, touch-6-44, kits-6-45). No identifier changed. |
| **6.44** | Touch: the menu, Compact/Detail, drawer rows and tab bar declare touch-action: manipulation and stop starting a text selection, so a tap answers on a phone the way it answers to a mouse. Pinch zoom kept. No layout, colour or data change; no identifier changed. |
| **6.40** | Drawer labels fit at phone width; the side-panel star is replaced by a plain handle; the dial ring glows instead of spinning. No identifier changed. |
| **6.39** | Display rename to MarketPulse Pro in the new `marketpulse-pro` repository; every saved-data, encryption and sync identifier unchanged; personal test fixtures replaced with made-up ones. |
| 2.9.0 | Optional account: Google sign-in, encrypted Drive sync, Recovery Key (the version hellorajiv1008.github.io ran until 4.02). |
| 2.13–2.21 | Persons › folders, broker statement imports, SGB / bond classes, Signals, MF star rating, offline MF list, collapsible folders. |
| 3.01–3.05 | Candlestick patterns, weekly screener, Downloads options, selective backup / restore and snapshots. |
| 3.13 | `js/app.js` split into `js/app/*.js` with on-demand loading (`lazy.js`). |
| 3.14–3.15 | Invested amount on top holdings, per-share day move, five theme kits, bundled fonts. |
| 4.01 | Eight 3.16 theme kits, carved title, Buy more / Sell with realised P&L, FD close early, grouped settings, compact list boxes, "new" dots. |
| **4.02** | Full app on hellorajiv1008.github.io; holdings summaries split into Stocks / MFs / SGBs / FDs; seven new themes; `docs/`; missing `tests/appsrc.js` restored. |

## Open items
- Relay `ALLOWED_ORIGINS` default does not list `https://hellorajiv1008.github.io`; add it in Cloudflare (or redeploy `relay/worker.js` with it) if this site uses your relay.
- Add `https://hellorajiv1008.github.io` to the OAuth client's Authorized JavaScript origins if it is not there yet (see SETUP.md).
- FD rows from a holdings summary are always added (not synced by source); duplicates are possible on re-import — check the FDs screen.
- Theme id `forest` is listed twice in `THEMES` (older light "Forest" and 3.16 dark "Forest Leaf"); `themeInfo()` returns the first, so Forest Leaf's dark flag / status-bar colour are not used. Give Forest Leaf its own id in a later release (needs a settings migration).
- Screenshots in CI: themes are checked by contrast tests only; visual checks are manual (headless Chromium).

# 5DNAD2 stream overlay (MVP)

tosu overlays for 5DNAD2 (4v4). Scenes: **mappool** (with the control panel), **gameplay**, **team intro**, **winner**.

Everything is served by tosu from `static/5DNAD2/`, e.g. `http://127.0.0.1:24050/5DNAD2/mappool/`.

## Folder layout

```
_data/              beatmaps-base.json, beatmaps.json, teams.json, osu-api.json (see DATA.md)
_shared/
  assets/           logo.png (mappool, gameplay), logo-long.png (team intro, winner),
                    star-filled.png / star-blank.png (X asset, rotated 45° into stars),
                    mappool.mp4 / teamintro.mp4 / teamwinner.mp4 (scene backgrounds),
                    background.mp4 (not used by the pages: the gameplay background is an OBS source),
                    grid.png (optional .grid-overlay, unused), teams/<Team Name>.png
  core/             shared JS modules (see "Code map")
  css/common.css    fonts, colours, header, stars, chat, control panel
  deps/             jQuery 4, reconnecting-websocket, countUp (unchanged)
  fonts/            Balgin Sm Expanded: Light (body), SemiBold (emphasis), Regular (control panel),
                    ExLight (unused); base Balgin Light / SemiBold (chats, rosters), Regular (unused)
mappool/            mappool scene + control panel
gameplay/           gameplay scene
team-intro/         both teams: image, name, roster (captain bold)
winner/             winning team: image, name, roster (captain bold)
get-beatmaps-json/  builds beatmaps.json from beatmaps-base.json (osu! API v1)
get-teams-json/     builds teams.json (rosters) from pasted sheet rows
```

## OBS setup

| Source   | URL                  | Size        | Notes |
| -------- | -------------------- | ----------- | ----- |
| Mappool  | `/5DNAD2/mappool/`   | 2670 x 1080 | Crop 750 px off the right (Edit Transform → Crop). Use **Interact** to reach the control panel. Page permissions: *Advanced access to OBS* for auto scene switching. Keep "Shutdown source when not visible" **off**: this scene awards stars on the results screen, even while gameplay is on air. |
| Gameplay | `/5DNAD2/gameplay/`  | 1920 x 1080 | Transparent page. Source order in the OBS scene, bottom to top: background video, tourney client captures (client area y 160 to 880: 1920 x 720 like 4wc, 4px higher), Twitch chat, then this source. Twitch chat placement: see below. |
| Team Intro | `/5DNAD2/team-intro/` | 1920 x 1080 | Names from the tourney client, rosters from teams.json. |
| Winner   | `/5DNAD2/winner/`    | 1920 x 1080 | Reads stars from the mappool scene's saved match. |

### Twitch chat

| Scene | Top left | Top right | Bottom left | Bottom right | Size |
| ----- | -------- | --------- | ----------- | ------------ | ---- |
| Gameplay | 1249, 916 | 1890, 916 | 1249, 1080 | 1890, 1080 | 641 x 164 |
| Mappool | 1219, 850 | 1751, 850 | 1219, 1080 | 1751, 1080 | 532 x 230 |

- Gameplay: under this source, same x as the lobby chat box (1249 to 1890), but starting at 916 to clear the
  score bar (880 to 910, full width at max), level with the now playing card top. The blue lobby box (y 880 to 1080)
  covers it between maps and fades out when the scores come up.
- Mappool: the lobby chat (x 169 to 701, y 850 to 1080) mirrored onto the right side.
- Both lobby chats keep 8px of space top and bottom (gameplay also 12px left / right); inset the Twitch chat text
  the same to match exactly.

OBS scene names used by auto advance: `Gameplay`, `Mappool` and `Winner` (`_shared/core/obs.js`, `SCENES`).

Auto scene switching needs the mappool source's **Page permissions** (bottom of the browser source properties)
set to *Advanced access to OBS*. Lower levels still list the scenes, but switching silently does nothing.
Caster cams (two boxes, bottom centre) and the empty bottom-right of the mappool are left to OBS.

## Using the control panel (mappool scene)

- **Match**: the current round, plus a two-click **Reset match**. When beatmaps.json holds two or more rounds
  (e.g. a Swiss week where teams can be on different pools) a **Switch pool** button appears above it and
  cycles through the rounds in file order. Switching starts a fresh match (picks, bans, stars) on that round's
  pool, so once anything has been picked, banned or scored it needs a second click within 3 seconds.
- **Stars**: set by the overlay only: ±1 per side and show / hide, plus an automatic star for the team ahead
  (under the map's win condition) when the results screen appears (stars on, pool map). That star also records
  the map's winner and margin, shown as a tag on the pick's inner bottom corner: white `Won by 180,300` if the
  picking team won, blue `Lost by 180,300` if not (`98.34%` / `3 misses` style on acc / miss maps). Manual ±1
  stars record nothing, so no tag.
- **Next picker / Autopick**: with autopick on, loading an unused pool map in the client picks it for the next
  picker and flips the next picker. Setting the next picker from NONE to LEFT / RIGHT turns autopick on.
- **Mappool**: Left click = left pick, Right click = right pick, Ctrl + click = ban, Alt + click = clear.
  A cleared slot stays empty and is the next one filled.
- **Scenes**: auto advance, **on by default** (also after a reload): pick → Gameplay after 30 s, playing →
  Gameplay now, results → Mappool after 30 s (→ Winner once a team reaches the winning star count). Loading the
  TB map counts as the pick (TB → Gameplay after 30 s). A pick or TB during the results countdown keeps the
  Mappool switch, then goes to Gameplay 15 s after it. Delays are `PICK_TO_GAMEPLAY_DELAY_MS` /
  `QUEUED_PICK_TO_GAMEPLAY_DELAY_MS` / `RESULTS_TO_NEXT_SCENE_DELAY_MS` in `mappool/index.js`. Plus manual scene
  buttons.

The match (round, picks, bans, stars, winners + margins) is saved in localStorage (key `5dnad2:match`), so refreshing the
mappool source restores it. It is discarded when its round is no longer in beatmaps.json, and picks / bans of
maps no longer in the pool are cleared. All sources must use the same address (`127.0.0.1` and `localhost` don't
share storage).

## Rounds

The `roundName` of each round in beatmaps.json is looked up in `_shared/core/rounds.js` (case / space /
punctuation insensitive) and shown in capitals in both headers:

| Round          | Best of | Picks per team | Bans per team |
| -------------- | ------- | -------------- | ------------- |
| Swiss Non-Elim | 9       | 4              | 1             |
| Swiss Elim     | 11      | 5              | 1             |
| Swiss Final    | 11      | 5              | 2             |
| Quarterfinals  | 9       | 4              | 1             |
| Semifinals     | 11      | 5              | 1             |
| Finals         | 11      | 5              | 2             |
| Grand Finals   | 13      | 6              | 2             |

Pick slots share the column height, so fewer picks means taller picks. One ban takes the full row width.
There is no default format: if no beatmaps.json loads, or its round name isn't in the table, the scenes
show no pick/ban slots and no stars.
There is no named TB slot. When both teams are one star from winning (4-4, 5-5, 6-6), the next pool map that
loads without a team pick is the tiebreaker: both now playing cards show `<SLOT> (TB)` (e.g. `NM3 (TB)`)
and autopick skips it. It is not placed in either pick column, but loading it still starts the 30 s auto advance to
Gameplay.

## Beatmap data: pool JSON vs live tosu

The 5EC27 tool (and `get-beatmaps-json` here) calls osu! API v1 `get_beatmaps` with the slot's mods. That
only changes `difficultyrating`, so **SR is correct but BPM / length / AR / OD / CS / HP are nomod**. 5EC27 and
5USC26 fix this at display time (`getModDetails`: DT ×1.5 BPM, ÷1.5 length, AR / OD via ms; HR ×1.3 / ×1.4).

Chosen approach (balanced):
- **Pool maps** use beatmaps.json + `getModDetails` (`_shared/core/utils.js`, extended for EZ).
  Live tosu is not used for these, because the tourney manager itself never has mods applied, so its "converted"
  stats are nomod. That is why 4wc has to recompute them from `stats.*.original`, which comes to the same thing.
  The JSON is also available before the map loads and does not flicker.
- **Non-pool maps** (warmups, a wrong difficulty) use live tosu stats, re-read on every message (5EC27 / 5USC26
  fallback).
- FM shows nomod stats; the EZ slot shows EZ stats.

## Score multipliers

Applied per player in `_shared/core/scores.js`:

| Mods | Multiplier |
| ---- | ---------- |
| EZ + FL | x2.5 |
| FL (without EZ) | x1.4, on every map |
| EZ (without FL) | The map's `EZMultiplier` from beatmaps-base.json (5USC26 convention). No default: x1 if the map has none |

## Win conditions

A map can set `"wincon": "accuracy"` or `"wincon": "misses"` in beatmaps-base.json; anything else is ScoreV2.

| Win condition | Team value | Ahead | Bar is full at |
| ------------- | ---------- | ----- | -------------- |
| ScoreV2 (default) | Total score, with multipliers | Higher | 1,000,000 |
| Accuracy | Average of the players' accuracy | Higher | 7.5% |
| Misses | Total misses | Lower | 20 misses |

On accuracy and miss maps the gameplay scores show as `98.34%` / `3 misses` (no count-up), and the
automatic results star goes to the team ahead under that condition.

## Team images and rosters

- Names always come from the tourney client (`tourney.team.left/right`); there is no schedule.
- **Autocomplete for cut-off names.** The client reads team names out of the room name, which osu! cuts off at
  its length limit, so with two long names the right one can lose its last few characters ("Elephant
  Greenscreen" arrives as "Elephant Green"). Every scene passes the name through `resolveTeamName`
  (`_shared/core/data.js`): if it isn't a team in teams.json but exactly **one** team's name starts with it, that
  full name is used for the displayed name, image, roster and PICKED BY. No match, or several teams starting the
  same way, shows the name as the client sent it. Needs every team in teams.json (a team missing from it whose
  name is the start of another team's name would be completed to that team).
- Images: `_shared/assets/teams/<Team Name>.png`, square, file name = the full team name as in teams.json
  (or exactly as the client shows it, for teams not in teams.json). Missing images leave an empty outlined square.
- Rosters: `_data/teams.json` (see DATA.md), shown on the team intro and winner scenes. The first player listed
  is the captain and is shown bold.
- Winner scene: the team that reached the winning star count; before that, whoever leads on stars; empty on a tie.
  Images use `object-fit: cover` (non-square images are centre-cropped).

## Testing without a match

Each scene exposes `window.__5dnad2.onTosuMessage(data)` so a mock tosu v2 message can be pushed from the
browser console; the mappool also has `window.__5dnad2.getState()`.

## Code map and credits

| File / feature | Source | Notes |
| -------------- | ------ | ----- |
| `core/websocket.js` | 5EC27 | Unchanged. |
| `core/data.js` load / find beatmaps & teams | 5EC27 `data.js` | Missing teams.json is non-fatal. `$.ajaxSetup({ cache: false })` from 4wc. |
| Team image by name + error fallback | 5USC26 `setFlagAndTeamName` | Images in `_shared/assets/teams/`. |
| Team name change detection | 5EC27 `updateTeams` | |
| `core/rounds.js` | 5USC26 / 5EC27 roundName switch | Moved into one table shared by all scenes. |
| `core/utils.js` `getModDetails` | 5EC27 / 5USC26 mod maths, 4wc `getModStats` ms-based AR / OD | EZ added. |
| `core/scores.js` multipliers + win conditions | 5USC26 per-map `EZMultiplier` | 5EC27 hard-codes FM only, 4wc applies ×2 everywhere. No EZ default; FL / EZFL multipliers and accuracy / miss win conditions are new for 5DNAD2. Mods read from `client.play.mods` (5USC26 / 4wc; 5EC27 reads `client.mods`). |
| `core/chat.js` | 5EC27 `updateChat` (originally Victim Crasher, WaveTournament) | |
| Boxless chat styling (mappool) | 4wc ingame chat | |
| Chat hidden while scores visible | 5USC26 gameplay | Gameplay chat sits on a blue box over the Twitch chat source. |
| Team name autocomplete (`resolveTeamName`) | New for 5DNAD2 | Completes names cut off by the room name limit. |
| `core/state.js` shared state | 4wc / Catfe use localStorage, 5EC27 / 5USC26 cookies | One JSON object + `storage` event and polling. Mappool is the only writer. |
| `core/obs.js` scene buttons + delayed transitions | 5EC27 `scheduleSceneTransition` (from 5USC26) | Countdown label; auto advance gate on every transition. `queueSceneTransition` (new) waits for a pending switch. |
| Won / lost pick tags | New for 5DNAD2 (team concept) | Margin from the results star; ban star as the icon. |
| Control panel layout + click conventions | 5EC27 / 5USC26 sidebars | Re-rendered from state instead of DOM edits. Clear moved from Shift (5EC27) to Alt. Scene buttons 60 px tall as in 5USC26. |
| Autopick | 5EC27 / 5USC26 | |
| Winner scene + results → Winner transition | 5EC27 winner scene / auto advance | Winner read from the shared stars instead of a `winnerTeam` cookie. |
| Team intro, winner rosters (`core/roster.js`) | New for 5DNAD2 | Captain = first player. |
| Results → star | 5EC27 `setWinner` | Ignores the first state after load, so a reload on the results screen does not add a second star. |
| Slot sizing by best of | 5USC26 (tile width computed from best of) | Done with flexbox here. |
| Slot image crop (`cover`, centred) | 4wc / 5USC26 tiles | `covers/cover.jpg`. |
| Now playing image, uncropped | 4wc `covers/fullsize.jpg` | Local `/Songs/<folder>/<bg>` fallback (5USC26 path). |
| Non-pool live stats | 5EC27 `updateTosuStats`, 5USC26 | |
| Score bar curve | 5EC27 / 5USC26 | Max difference 1,000,000 for 4v4 totals. |
| Score difference under the scores with arrow | 4wc gameplay | Not inside the bar. |
| Score reset on idle | 4wc | |
| `get-beatmaps-json` | 5EC27 | Multiple rounds per file, mod bits summed, all base fields copied through. |
| Online beatmaps.json with local fallback | 4wc (hosted JSON) | `BEATMAPS_URL` in `core/data.js`. |
| `get-teams-json` | 5EC27 | Row = team name, 8 player names, 8 player IDs; no country / seed. |

## Not done yet / known gaps

- Decorative designs on various scenes.
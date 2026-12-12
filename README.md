# Patchling’s Quest

**[Play The Sky Stitch](https://haydenwatkins.github.io/Nobodys-Quest/sky/)** · A standalone story. Ride the wind as Kitefox, bring three cloud lambs home and teach a wooden dragon to fly. Each play starts fresh.

A family-built browser adventure about restoring living roads through
form switching, mastery and borrowed talents. Originally inspired by
*Nobody Saves the World*, it is developing its own cast and world; see
[the original identity direction](docs/ORIGINAL-IDENTITY.md).
The engine is finished infrastructure; the **forms, abilities, enemies,
and maps are data files designed to be extended by a kid** (see
[FOR-BEN.md](FOR-BEN.md)).

Plain JavaScript + Canvas. **No build tools, no npm, no installs.**

Five specialist forms now help neighbours restore connected roads: bow
winches, ferry pontoons, lampyards, lightning relays and a broad cart route. Repairs
stay open for every shape, and optional promises lead back to grateful friends.
See [the early-form adventures](docs/EARLY-FORM-ROADS.md) and
[the game's new identity](docs/GAME-IDENTITY.md). Existing saves still work.

## The road to Sunrise

New adventures begin with **The First Promise** on Orchard Road: help Parcel,
discover Rat and Knight, and reopen the Heartwood. After returning to Parcel,
walk a few steps east to the departure post to begin **The Long Way Home**.
Existing completed Orchard Road saves can take this trip too.

Restore two lanterns across the rainy causeway, face the Tollkeeper on the old
bridge, and deliver three parcels around Sunrise's new quay in any order.
The baker lights her oven, Mara puts out a second cup, and Pip finally gets a
birthday dragon. The quay connects directly to the original town and its
building system. A small storm drain hides a Rat discovery along the way.
Once the deliveries are finished, Parcel's cart offers free return trips
between Orchard Road and Sunrise Quay. Adventure slots name the current
authored chapter so returning players can recognize where they left off.
The quay's map stand opens Manyfold Expeditions after the deliveries, with a
short three-chamber first crossing. The field HUD shows one relevant mastery
lesson and its next reward, including progress earned with borrowed moves.

Lanterns, partially cleared encounters, parcels, and rewards persist between
visits. Failed guardian attempts reset the fight while preserving the road.
Interactions use the existing keyboard, controller, and touch controls.

Patchling is a living canvas traveller stitched from an old road map.
Patchling, Rat, Knight, Bramble Scout and Starwick Sage have authored art
facing all four directions. Bramble Scout draws the bow before releasing an arrow; moving keeps the chosen aim,
and shifting away before release cancels the shot. Arrow, Lucky Arrow, and
Triple Shot have directional shafts, heads, and fletching in flight.

Verify with `node --test tests/*.test.js 3d/tests/*.test.mjs`.
The separate 3D prototype remains available at `3d/`.

The current campaign includes 24 mixable forms, the late-game Shattercoast and
Worldwake regions, personality-driven three-phase guardian trials, and two
different run systems: a configurable boss gauntlet and branching Manyfold
Expeditions.
The six Worldwake form roads also have optional neighbour promises: use a new
body to reopen a short crossing, bring back the good news, and find a saved
picnic detail on later visits. See [the design ledger](docs/WORLDWAKE-NEIGHBOURS.md).
Nine earlier specialist roads also make forms useful in the world; the
[Duelist and Tunneltuft adventures](docs/DUELIST-TUNNELTUFT.md) open parade gates
and dry paths for a basket of books. The newest [Velvetwing and Pocket Trouper
adventures](docs/VELVETWING-TROUPER.md) wake a warm garden and ring bells
for a puppet show.

Every form carries an exclusive passive identity in addition to its basic
attack and stats. All 53 abilities declare a combat style, and form passives
remix matching borrowed abilities through reach, movement, defense, ricochet,
pulls, aftershocks, status spreading, and other utility rather than blanket
damage or mana bonuses. The Mix menu marks these combinations with a star.
Dash abilities are invulnerable for their complete travel and landing.

The endgame continues beyond form collection. Finding every guardian earns the
Guardian Compass and opens a repeatable Hero Board with rotating patrol,
exploration, ward, ability-mixing, form-mixing, and rematch contracts. Contracts
build renown and the player's town, while a full Manyfold Gauntlet clear awards
a functional Crown with extra mana and one Second Wind per future run.

Sunrise Town now enters the story after the first claimed form, starts with an
affordable house, and grows from ordinary good deeds as well as late-game wins.
The Living Atlas maintains three untimed situations in discovered regions, and
an ordinary creature that knocks Patchling out can become a named Rival that
returns with new readable traits. Manyfold Expeditions unlock with two forms and
provide short roguelite-inspired runs: varied branching routes, combat and rest
rooms, temporary boon/move/form drafts, safe failure, and persistent town
rewards. Campaign position, health, form, and loadouts are protected during a
run, so entering or abandoning one cannot be used as a free heal.

The Map menu contains the **Wayfinder Atlas**, an early-to-late side quest
that tracks eight major regions and reveals trials only after discovery. Unknown
regions provide directional and star-requirement clues instead of spoilers.
Completing the region list awards three stars and a Wayfinder Whistle for safe-
area fast travel between previously discovered regions.

The **Style** menu is a cosmetic progression track that starts immediately and
grows through exploration, keepsakes, guardian trophies, and the full gauntlet.
Its nine costumes recolor and accessorize every form without changing combat
stats or difficulty; future forms automatically inherit the complete wardrobe.

## Run it

Double-click `index.html`. Works from the plain filesystem — no server needed.

- Desktop: WASD/arrows, J/K/L abilities, F opens the paused Quick Mix, tap Q to quick-swap or hold Q and aim to open the paused form wheel; Esc opens the menu; Space or Enter advances dialogue
- iPad/touch: virtual joystick; tap ranged attacks to auto-aim, drag and release to aim manually, or hold B/C without dragging to replace that slot through Quick Mix; tap the dialogue box to continue
- Xbox/standard controller: left stick or D-pad moves; A/RT, X/RB, and Y/LB use the three abilities; R3 opens the paused Quick Mix; hold LT+RT together for a charged Legend ultimate; right stick aims; tap B to quick-swap or hold B for the paused form wheel; View opens the Atlas; Menu pauses. Quick Mix uses X/Y for its slot, shoulders for pages, A to equip, and B to return. In menus, the left stick/D-pad moves focus with hold-repeat, the right stick scrolls, A confirms, B returns, L1/L2 go left, and R1/R2 go right. This same menu mapping works through the browser Gamepad API on iOS and through the Android TV bridge.

For a TV-like Steam Link launch on Windows, `tools/steam-launch.ps1` opens the
installed Chrome app, raises it above Big Picture, enters fullscreen, and stays
alive until the game closes so Steam keeps the correct game/controller context.

For Google TV / Android TV, [android-tv/](android-tv/) contains a small
sideloadable wrapper app: a fullscreen WebView pointed at the GitHub Pages
build plus a native Xbox-controller bridge feeding the game's existing input
system. Game updates still arrive by `git push` — no APK rebuild. See
[android-tv/README.md](android-tv/README.md).

## Project layout

```
index.html          page + script list (new form files get added here)
css/style.css       layout, touch buttons, menus
js/engine/          THE ENGINE — kids don't need to touch this
js/abilities/       the shared pool of moves (very copy-paste friendly)
js/forms/           one file per form ← where Ben adds classes
js/data/            enemies, maps, and authored high-density form art
tools/render-form-atlas.js  renders every form pose for visual review
FOR-BEN.md          the kid-facing guide
```

Design rules from the original game (ability mixing, mandatory quests,
damage-type wards, stat limits) are **enforced by a validator** in
`js/engine/forms.js` — breaking one shows a friendly "Form Workshop"
screen explaining the fix instead of a crash.

## Publish to GitHub Pages (so iPads can play it)

One-time setup:

1. Create a repo on github.com (public), e.g. `nobodys-quest`.
2. In this folder:
   ```
   git init
   git add -A
   git commit -m "Patchling’s Quest"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/nobodys-quest.git
   git push -u origin main
   ```
3. On GitHub: repo → **Settings → Pages** → Source: **Deploy from a
   branch** → Branch: `main`, folder `/ (root)` → Save.
4. Wait ~1 minute. The game is live at
   `https://YOUR-USERNAME.github.io/nobodys-quest/`

Every future update is just:

```
git add -A
git commit -m "Added the Wizard"
git push
```

...and the live site refreshes itself in about a minute. Share the URL
with anyone.

### On the iPads

Open the URL in Safari → Share button → **Add to Home Screen**.
It gets its own icon and launches fullscreen like a real app.
Saves are per-device (localStorage), so Ben and Lily each have their own.

## Credits

Game design pillars borrowed with admiration from Drinkbox Studios'
*Nobody Saves the World*. This began as a family learning project; the
original cast, art, story and eventual public branding are under active review.

Common play now has **Heart Lantern / Guardian Lantern** switches at rest spots and outside dungeon/guardian approaches, plus **Patchling’s Pockets** through camp bags or Quick Mix. Help has a short visual opening invitation; carrying a collected guardian gift returns straight to play. See [the menu-optional contract](docs/MENU-OPTIONAL.md) for what is implemented and what remains. [Shared design principles](docs/PLAYER-EXPERIENCE-RULES.md) and [their application ledger](docs/DESIGN-APPLICATION.md) govern existing content and future upgrades. [The guardian challenge design](docs/GUARDIAN-CHALLENGES.md) specifies future harder fights built around active counters and equal progression rewards; hard mode is not enabled yet.

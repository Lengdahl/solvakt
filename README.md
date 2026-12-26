# Solvakt — Night of Spirits

A third-person fantasy survival game for desktop and mobile browsers. Guide the Star Mage through six waves on each island. Each pair of waves ends with a boss. The first two bosses grant a level and restore up to 22 HP. The final boss unlocks the next island. Both victories and defeats show damage by spell.

| Island | First boss | Second boss | Final boss |
| --- | --- | --- | --- |
| Moonlit Shrine | Bell Keeper | Redwing | Oni King |
| Frostspire | Rime Stag | Snow Harrier | Glacier Warden |
| Emberfall | Cinder Bull | Pyre Kite | Ash Tyrant |
| Veilgarden | Rootbinder | Dusk Moth | Violet Empress |

### Reading boss attacks

The bar under the attack cue fills before the first strike. Move out of marked lanes and cones, jump low shockwaves or use Veilstep to pass through danger.

| Island | First fight | Second fight | Final fight |
| --- | --- | --- | --- |
| Moonlit Shrine | Jump the expanding chime | Sidestep Redwing’s locked charge | Avoid the club swing and leap |
| Frostspire | Leave the ice trail | Slip between parallel lanes | Stand in the eye, then dodge Shatter |
| Emberfall | Dodge the bull and its delayed fire trail | Keep moving as meteors retarget | Cross the sweeping flame breath |
| Veilgarden | Escape the root cross | Jump the closing ring | Slip between petals and turning vines |

New characters start with one talent point. Earn another at level 4 each run, one on victory and one extra on the first clear of each island. Existing saves retain unlocked islands and talents.

[Run locally](#run-locally) · [Controls](#controls) · [Project guide](#project-guide) · [Tests](#tests)

## Run locally

From the project directory, start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -m http.server 8000 --bind 127.0.0.1`. Open [the game](http://127.0.0.1:8000/) in a browser. All runtime assets are included. No build step is required. Serve the repository root over HTTP so the browser can resolve JavaScript modules.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | W A S D | Drag on the left |
| Look | Drag or use left and right arrows | Drag on the right |
| Jump | Space | Jump |
| Dash | Shift | Veilstep |
| Freeze nearby enemies | Q | Winter Bell |
| Change view | C or scroll to zoom | Pause menu |
| Pause | Esc or P | Pause button |

The staff targets enemies automatically. Time jumps to clear ground eruptions and low shockwaves. You can steer, cast, and dash while airborne. Open the pause menu to switch graphics between Auto, HD, and Lite.

## Project guide

Start with [index.html](index.html) for the page or [src/main.js](src/main.js) for the game loop. The browser loads native JavaScript modules from one entry point.

| Directory | Responsibility |
| --- | --- |
| [src/core](src/core) | Session state, keyboard and touch input, audio, and shared math |
| [src/game](src/game) | Run setup, combat, movement, enemies, spells, and progression |
| [src/render](src/render) | Camera, 3D models, animation, lighting, and spell effects |
| [src/ui](src/ui) | Map selection, skill tree, HUD, pause menu, and level-up screens |
| [src/styles](src/styles) | CSS for gameplay, the lobby, and the skill tree |
| [assets](assets) | [Images](assets/images), [fonts](assets/fonts), and font licenses |
| [tests](tests) | Gameplay, save compatibility, and project structure checks |

### Where to make a change

| Task | Start here |
| --- | --- |
| Adjust jump height or duration | [constants.js](src/game/constants.js) and [movement.js](src/game/movement.js) |
| Change a key binding | [input.js](src/core/input.js), [HUD labels](src/ui/hud.js), and [help text](src/ui/lobby.js) |
| Tune a spell or its visuals | [Spell rules](src/game/spells.js), [projectiles](src/game/projectiles.js), and [spell effects](src/render/spell-effects.js) |
| Change the mage's appearance | [Mage model](src/render/models/mage.js) and [animation](src/render/animation.js) |
| Tune an encounter | [Enemy behavior and waves](src/game/enemies.js), [boss patterns](src/game/encounters.js) and [damage rules](src/game/combat.js) |
| Edit a talent or upgrade | [Permanent talents](src/game/progression.js), [run upgrades](src/game/upgrades.js), and [level-up choices](src/ui/level-up.js) |

See the [architecture guide](docs/architecture.md) for how a frame runs, how saves work, and what to check when adding a map.

## Tests

With Node.js 22 or newer, run the following from the repository root. No package installation is required.

```sh
npm test
```

The tests exercise the simulation without a browser. For graphics or interface changes, also run the [browser checklist](docs/architecture.md#browser-checklist).

## Credits

Cinzel and DM Sans are bundled with their [Cinzel](assets/fonts/cinzel-license.txt) and [DM Sans](assets/fonts/dm-sans-license.txt) license notices.

# Solvakt — Night of Spirits

A third-person fantasy survival game for desktop and mobile browsers. Guide the Star Mage through five waves of spirits, choose spells as you level up, and defeat the island boss. Beating the Oni King unlocks Frostspire and Emberfall.

## Run locally

From the project directory, start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -m http.server 8000 --bind 127.0.0.1`. Open [the game](http://127.0.0.1:8000/) in a browser. All runtime assets are included. No build step is required.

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

The staff targets enemies automatically. Time jumps to clear ground eruptions and low shots. You can steer, cast, and dash while airborne. Open the pause menu to switch graphics between Auto, HD, and Lite.

## Project layout

- `index.html` loads the styles, scripts, and game interface.
- `game.js` runs combat, movement, jumping, and wave progression.
- `engine.js`, `graphics.js`, and `motion.js` handle 3D rendering, the camera, and character animation.
- `magic.js` and `particles.js` handle spells and visual effects.
- `regions.js`, `progress.js`, and `tree.js` handle maps, saved progress, and talents.
- `ui.js` and `lobby.js` handle input, menus, and the HUD.

This is a standalone snapshot of version 0.9. Progress and graphics preferences are stored locally in the browser for each site address. A new host starts with a separate save.

## Fonts

Cinzel and DM Sans are bundled with their [Cinzel](cinzel-license.txt) and [DM Sans](dm-sans-license.txt) license notices.

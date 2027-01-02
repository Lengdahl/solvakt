# How Solvakt works

[Back to the project guide](../README.md#project-guide)

## From the menu to the first frame

1. [main.js](../src/main.js) initializes graphics, binds controls, and starts the animation loop.
2. [The lobby](../src/ui/lobby.js) previews islands. Previewing a locked island leaves the last playable selection intact.
3. [startRun](../src/ui/run-screens.js) loads the selected environment and resets the camera. [beginRun](../src/game/run.js) copies talent ranks into a fresh run, prepares spell timers, and spawns the first enemies.
4. [tick](../src/game/simulation.js) advances movement, waves, spell timers, combat, and drops. It returns a result when the player levels up, wins, or loses. The frame loop then opens the appropriate screen.
5. [The HUD](../src/ui/hud.js) updates the bars and cooldowns. [renderScene](../src/render/scene.js) draws the world, spells, and radar.

Game time is measured in seconds. Each frame advances at most 90 ms, divided into simulation steps no longer than 1/45 second. Pausing or choosing an upgrade freezes the simulation. Use game time for cooldowns and spell animations so they freeze together.

## Level-up choices

[Run setup](../src/game/run.js) initializes `game.rerolls` once. [The draft](../src/game/upgrades.js) keeps the eligible spells and previous offers for one level. A reroll changes only the choices and remaining count. [The level-up screen](../src/ui/level-up.js) awards XP progress, healing and talent points once, then redraws just the cards and count. Evolution choices are separate.

## Spellbook

[Ranger metrics](../src/ui/ranger-metrics.js) format values for talent previews, level-up cards, action bar tooltips and the spellbook. The Ranger’s 4 × 4 spell sheet and 5 × 5 talent sheet are mapped in [ranger-art.js](../src/ui/ranger-art.js).

[The spell index](../src/game/spell-index.js) builds read-only previews for [the Spellbook](../src/ui/spellbook.js) using empty equipment and only the ranks needed to access each spell. It uses the same [slots and damage calculations](../src/game/spellbook.js) as the action bar. Passing a null target keeps conditional damage separate. Both views use character level 1 and base HP. During a pause, learned ranks determine the initial selection. Equipped weapons only mark the active bolt variant. Closing that view returns to the pause panel.

## Classes and summons

[Class selection](../src/ui/classes.js) sets `profile.classId` to `mage`, `necromancer`, `ranger` or `vanguard`. For the Necromancer, `soulPath(profile.soulRanks)` derives the loadout from Raise Dead or Hexcraft. Both zero means Soulcraft only. The old `profile.hero` keys remain valid for older saves. [Progression](../src/game/progression.js) validates each allocation independently against the earned points and the same 18-point cap. Use `activeRanks()` and `activeGear()` in menu code.

[Vanguard](../src/game/vanguard.js) defines the 33 talents in `profile.steelRanks`, eight skills and the values shared by combat and tooltips. Its six equipment slots live in `profile.armory` with `v-` IDs. [Sword and shield combat](../src/game/vanguard-combat.js) handles swings, throws, timed blocks and automatic skills. [Incoming hits](../src/game/combat.js) add a separate expiry to each recoverable wound. Mark environmental damage with `hazard: true` so it bypasses guard and grants no Rally HP. The [armor mesh](../src/render/models/vanguard.js) and [strike effects](../src/render/vanguard-effects.js) use the same swing and block times.

[The Ranger tree](../src/game/ranger.js) stores its 33 ranks in `profile.trailRanks`. Only shared passives and the three starting skill flags enter the shared stats array. [Ranger combat](../src/game/ranger-combat.js) reads a snapshot in `game.ranger`. The simulation and tooltips use the same bow, skill and Briarburst values. Companions live in `game.wolves` and `game.bird`, separate from enemies and Necromancer summons. [Ranger effects](../src/render/ranger-effects.js) animate the [models](../src/render/models/ranger.js) from that state. Ranger gear uses the `r-` prefix and lives in `profile.quiver`. Use `gearKey(profile.classId)` to select the correct drop catalogue.

[The Necromancer tree](../src/game/soul-tree.js) shares the node layout and prerequisites with the Mage. The two outer roots exclude each other. At run start, `buildStats()` leaves the Mage indices zero and snapshots Necromancer talent effects and set bonuses into `game.soul`. [Class definitions](../src/game/classes.js) compute the values used in combat and previews. Both island and duel drafts use `startingRanks()` from [upgrades.js](../src/game/upgrades.js).

[Gear](../src/game/gear.js) uses the same slot pools and rarity tables for all classes. Hollow King IDs prefix the regular item ID with `h-`. The Necromancer inventory lives in `profile.shroud`. Migration seeds it once from the previous shared outfit. Use `classItem` for inherited items so an unprefixed ID in the Necromancer outfit gets the corresponding stats without set credit. The four saved roll codes mean Fire, Legion, Shadow and Healing for a Necromancer. Legion grants 60% of the usual school bonus as Shadow and 80% as Minion Power, rounded separately. Shadow uses damage school index 4. Add Minion Power to the school bonus once for summons in `damageFor`. Administrative test sets are temporary.

[Necromancy](../src/game/necromancy.js) updates `game.minions` and `game.skull` separately from enemies so summons never count toward waves or drop loot. [Undead models](../src/render/models/undead.js) render their movement and attacks. [Necromancer effects](../src/render/necromancer-effects.js) draw bones and [soul fire](../src/render/models/soul-fire.js) in the solid 3D pass. Soul Pyre and Funeral Flame share animated meshes. Their glows and trails use the same positions in the effects pass. Hex pulses heal once when at least one hit removes HP. Blood Moon checks the target’s `hexUntil` in the shared damage calculation.

## Saved loadouts

The [loadout dialog](../src/ui/loadouts.js) uses `loadoutsFor(kind)` in [progression](../src/game/progression.js). A class has two lists under `profile.loadouts`. Talent entries copy ranks and gear entries copy stable item IDs or null for empty slots. [Loadout operations](../src/game/loadouts.js) keep those arrays independent from the active build. Loading validates the whole entry against prerequisites, point limits or owned slots before applying it. Inherited Legendaries follow their matching Hollow King upgrades. Admin sessions start with empty lists and skip persistence.

## Bosses and damage

[encounters.js](../src/game/encounters.js) pauses wave time during each boss fight. Total run time continues. Defeating a guardian clears its active attack and prepares the next pair of waves. Only the final kill returns victory.

[boss-attacks.js](../src/game/boss-attacks.js) defines the abilities by guardian name. Each cast owns its clock, recovery and damage zones. A frozen boss pauses its cast. Charge lanes lock on start, while Fire Rain snapshots a fresh location for each meteor. [attack-ground.js](../src/render/attack-ground.js) reads these same zones once per frame for the main guardian, echoes and wardens. [attack-art.js](../src/render/attack-art.js) paints in world units on one reusable canvas. WebGL and the software renderer composite it onto the floor before characters and shadows. [boss-effects.js](../src/render/boss-effects.js) uses that frame for [impact meshes](../src/render/models/strikes.js) and particles. Build each guardian in [guardians.js](../src/render/models/guardians.js) in island and encounter order.

[boss-objectives.js](../src/game/boss-objectives.js) starts one challenge between casts. It advances on simulation time even when the guardian is frozen. [objective-effects.js](../src/render/objective-effects.js), the radar and the HUD share the live trial state. Only the guardian drops equipment. Any surviving summons expire at the end of the duel.

`strongest` in [combat.js](../src/game/combat.js) handles single-target selection and the action bar preview. Boss guard and stagger use the same multiplier in damage previews and actual hits.

[balance.js](../src/game/balance.js) shares base damage and upgrade values between combat, the talent tree and level-up cards. The role labels and draw categories live in [upgrades.js](../src/game/upgrades.js). Windstride and Spirit Bloom consume slots but are excluded from damage totals. Their cooldowns start on movement and missing HP respectively.

Route damage through `hit(foe, amount, source)` in [combat.js](../src/game/combat.js). Credit the health actually removed after bonuses. Register new sources in [damage-report.js](../src/ui/damage-report.js) so unlocked attacks appear even when they do zero damage. For spell and passive healing, use `heal(game, base, source)` with the same source key as damage. The report credits the actual HP gained after bonuses, fractional carry and the health cap. Omit the source for non-spell recovery.

## State and saves

[session.js](../src/core/session.js) owns the current mode and active game. Import the live `game` binding and read it inside functions. A new run replaces the previous object.

| Data | Lifetime |
| --- | --- |
| `game.player` | Position, health, cooldowns, and upgrades for this run |
| `game.gear`, `game.staff`, `game.mage` | Equipment bonuses, weapon element and character model fixed at the start of the run |
| `game.loot` | Boss drops listed in the result screen |
| `game.stats` | Snapshot of permanent talent ranks when the run started |
| `game.shots`, `game.spells`, `game.fx` | Projectiles, timed spell effects, and short-lived particles |
| `profile` | Earned points, talent ranks, selected map, clears, scores and gear across runs |

[progression.js](../src/game/progression.js) reads and writes `solvakt.progress.v1` in browser storage. Save data belongs to the current browser and site address. A different host or port has a separate save.

[gear.js](../src/game/gear.js) builds the item catalogue. IDs encode island, boss rank, slot, roll code and rarity in that order. Legendary IDs from all bosses resolve to the original Veilgarden ID for their slot, roll and class. The drop stores its actual boss separately. Normalize owned, worn and unread IDs together in `readGear`. Keep indices stable when adding content. The save holds the collection and one optional equipped ID per slot. Never load stat values or item markup from storage. Version 0.13 maps the old 12-slot array to six positions and retains the original item codes. Retired IDs are archived separately and grant no bonuses. Previously collected gloves stay usable after their drop pool changed.

`resolveBoss` records loot once on the kill. The results view can be reopened without running `recordRun` again. Apply school bonuses only in `hit` and route recovery through `heal` so small ticks accumulate fractional bonuses.

Talent IDs are array indices in existing saves. Append new talents and use the lane definitions to change their visual order. If IDs must change, migrate old saves and add a compatibility test. Run spells use names as keys in `player.spellRanks`. A positive rank occupies one of five slots, including Pact spells. Both the draw and the learn action check eligibility. [The spell list](../src/game/upgrades.js) defines rank limits, labels, icons and starting talent links. [Wild magic](../src/game/wild-magic.js) handles the returning blade, timed burn, roots and lightning chain.

## Rendering

[graphics.js](../src/render/graphics.js) selects the quality budget and initializes [WebGL](../src/render/webgl.js). [drawing.js](../src/render/drawing.js) includes the software fallback. Both paths use [viewport.js](../src/render/viewport.js) for projection. Coordinates use X and Z for the arena floor and Y for height.

[animation.js](../src/render/animation.js) computes the mage pose, including the staff tip. [Projectiles](../src/game/projectiles.js) use that position when they launch. Keep the two in sync when changing the model or the casting animation.

## Ascension and loadouts

[Ascension rules](../src/game/ascension.js) supply the same tier multipliers and reward thresholds to [the atlas](../src/ui/ascension.js) and combat. Each stage has a shared highest clear and unlock reminder in `ascensions`. The stage also stores the exact chest tiers claimed by each class, since classes may skip unlocked tiers. When loading older class ladders, `ascensionCap` distinguishes five-tier records from ten-tier records. Migration converts each class before merging the best clear per stage and preserves its own earned chests. The main guardian owns objectives, drops and victory. Its companion has a separate attack clock and pauses during objectives.

[Legendary powers](../src/game/legendary.js) are resolved from worn IDs at run start. [Evolutions](../src/game/evolutions.js) are stored on the current player. The [evolution picker](../src/ui/evolutions.js) handles both the level-up prompt and the full duel loadout. Keep numerical changes in `evolved` so tooltips and attacks agree. [Aftershocks](../src/game/aftershocks.js) record ground position at cast time and credit each pulse to the original spell.

## Endless

The [Endless rules](../src/game/endless.js) use the string `endless` for the Atlas selection. During play, `game.region` always names a real island and `game.endless` selects survival rules. This preserves the five campaign save slots and lets the renderer load the current island when it changes. The wave counter rises indefinitely. Only the six-entry spawn tables use a clamped wave index.

The boss count selects the next island and rank independently. With four islands and three ranks the cycle visits twelve different bosses. If the island count changes, verify that the rotation still covers every pair. Award loot before advancing the boss count. Store the highest wave under `profile.bestWave` by class on defeat or retirement. Spell Mastery belongs to the current player and resets between runs.

## Skyvault

The campaign entries and save arrays use `stages`. Wave encounters and gear tables use the four islands in `regions`. Skyvault occupies the `finale` index. Preserve that save slot or migrate it when adding islands.

[Run setup](../src/game/run.js) equips the five spells from [duelRanks](../src/game/upgrades.js) and spawns the Titan immediately. [Wave updates](../src/game/enemies.js) skip this stage. The Titan cycles through Solar Tide, Prism Rush, Heartseed, Prism Rush and Winterfall using the same cast and objective clocks as island bosses. The pink lane and charge collision share the path locked at the start of Prism Rush. Freezing the Titan allows frost combos while its attack clock keeps running. The [Titan model](../src/render/models/titan.js) and [arena](../src/render/models/skyvault.js) are independent of island model tables.

[Titan phases](../src/game/titan.js) owns the once-only transitions at 65% and 30%. Combat caps damage at the next threshold. The simulation checks transitions before enemy actions and after projectiles so a burst cannot skip either event. Skyfire uses the same fixed coordinates and timer for its fireball and ground warning. The two wardens use the regular cast and collision system. The shared `targetable` check excludes their shielded summoner from damage, targeting, drains and previews. Only the Titan can award gear in Skyvault. Its two items are rolled together and saved in one update. Island bosses still use the separate single-item loot table.

## The Orrery

The Atlas uses the string `orrery` for this duel. [Run setup](../src/game/run.js) sets `game.orrery` and reuses the `finale` region for the duel camera, level, wave suppression and damage scaling. The separate flag selects Veyr, his arena, and the two Legendary drops. [Progression](../src/game/progression.js) checks the shared Titan clear and saves the shortest time per class in `orreryBest`. The duel never writes to campaign scores or Ascension tiers.

[Keeper logic](../src/game/keeper.js) owns the phase gates and dial. [Telegraphs and radar](../src/render/keeper-effects.js) read the same angles, trail samples, band radii and timestamps as collisions. A failed Hour Lock sets a six-second healing deadline on Veyr. The next successful lock clears it. The shared healing function checks the active boss before applying a heal. Midnight can restore boss health up to the phase-three threshold. The [clock floor](../src/render/models/orrery.js) and [articulated owl](../src/render/models/keeper.js) work with both renderers.

## Adding an island

- Append the region to [constants.js](../src/game/constants.js). Preserve existing island indices and update the unlock rules and save arrays in [progression.js](../src/game/progression.js).
- Add terrain and props in [environment.js](../src/render/environment.js), enemy variants in [models/enemies.js](../src/render/models/enemies.js), and the sky in [scene.js](../src/render/scene.js).
- Define the island hazard in [encounters.js](../src/game/encounters.js). Update [combat.js](../src/game/combat.js) if the hazard needs new damage rules.
- Set the stage’s `art` key in [constants.js](../src/game/constants.js) and style its thumbnail and scenery in [lobby.css](../src/styles/lobby.css). The [atlas](../src/ui/lobby.js) lists `regions` under Islands and subsequent stages under Challenges. No manual positioning is needed. Check the win and unlock messages in [run-screens.js](../src/ui/run-screens.js).

## Browser checklist

- Choose Endless after a Titan clear. Check that the first boss leads to Frostspire, the third awards a Legendary, and Play Again restarts Endless at wave 1. Check that End Run keeps loot and records the best wave.

- Load the lobby, preview a locked map, and return to Moonlit Shrine. Check the browser console for missing files.
- Open the skill tree, spend and refund a point, then reload to check persistence.
- Start a run. Move, jump, dash, and cast Winter Bell as the Mage. Repeat as the Necromancer and check that Grave Chill sends enemies fleeing and marks them. Check that bolts leave the staff tip while airborne.
- Pause, switch camera and graphics modes, and resume. Check that the timer stayed still during pause.
- Choose a level-up reward, return to the menu, and start a fresh run. Check touch controls on a narrow screen after changing the HUD.

import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { profile } from '../src/game/progression.js';
import { aspects, readGear, legendaryGear, legendarySet } from '../src/game/gear.js';
import { autoAttack, updateShots } from '../src/game/projectiles.js';
import { damageFor } from '../src/game/combat.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { damageRows } from '../src/ui/damage-report.js';
import { tipContent } from '../src/ui/action-bar.js';

const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);

function shoot() {
  const target = { x: 0, z: -3, hp: 1000, max: 1000, type: 0, s: 1 };
  game.foes = [target];
  game.player.cd = 0;
  autoAttack(1 / 60);
  for (let frame = 0; frame < 60 && game.shots.length; frame++) {
    game.time += 1 / 60;
    updateShots(1 / 60);
    game.shots = game.shots.filter((b) => b.life > 0);
  }
  return 1000 - target.hp;
}

// Different bonuses on each armor piece make using the wrong school detectable.
for (const [weapon, school, label, bonus] of [
  [0, 0, 'Foxfire Dart', 32],
  [1, 1, 'Frost Dart', 36],
  [2, 2, 'Nature Dart', 41],
  [3, 0, 'Foxfire Dart', 7],
  [null, 0, 'Foxfire Dart', 7],
]) {
  const name = weapon === null ? 'Empty weapon slot' : aspects[weapon] + ' staff';
  test(name + ' uses only the matching gear on real hits, tooltips and the report', () => {
    const worn = [
      weapon === null ? null : legendarySet(weapon)[0],
      '0-0-0-0-0',
      '0-1-2-1-1',
      '0-2-4-2-2',
    ];
    profile.gear = readGear({ owned: worn, worn });
    beginRun(0);
    // Changing the next loadout must not change this run.
    profile.gear = legendaryGear();
    const bolt = spellbook(game)[0];
    const expected = 15 * (1 + bonus / 100);
    assert.equal(bolt.school, school);
    const tip = tipContent(game, bolt);
    assert.ok(tip.includes(label));
    assert.ok(tip.includes('+' + bonus + '% ' + aspects[school] + ' gear'));
    close(spellDetails(game, bolt).amount, expected);
    close(shoot(), expected);
    const rows = damageRows(game).filter((row) => row.value > 0);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, label);
    assert.equal(rows[0].icon, bolt.icon);
    close(rows[0].value, expected);
    for (const [i, spell] of ['Falling Sun', 'Winter Bell', 'Jade Tithe'].entries())
      close(damageFor(game, 100, spell), 100 + game.gear.bonus[i]);
  });
}

for (const school of [0, 1, 2]) {
  test(
    'full Legendary ' + aspects[school] + ' scales each bolt once, including Kindling and Fourfold',
    () => {
      profile.gear = legendaryGear();
      profile.gear.worn = legendarySet(school);
      beginRun(0);
      close(shoot(), 37.5);
      game.stats[0] = 2;
      game.stats[12] = 1;
      game.player.casts = 3;
      close(spellDetails(game, spellbook(game)[0]).normal, 46.5);
      close(shoot(), 3 * 46.5);
    },
  );
}

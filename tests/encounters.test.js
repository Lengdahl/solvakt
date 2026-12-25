import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { regions, waveSeconds } from '../src/game/constants.js';
import { hit } from '../src/game/combat.js';
import { tick } from '../src/game/simulation.js';
import { damageRows, damageReport } from '../src/ui/damage-report.js';
import { creatures } from '../src/render/models/enemies.js';

function setup(region = 0) {
  changeMode('play');
  beginRun(region);
  game.spawn = Infinity;
  game.foes = [];
  game.player.immune = 1000;
}
for (const [id, region] of regions.entries()) {
  test(region.name + ' requires six waves and three boss kills', () => {
    setup(id);
    for (let rank = 0; rank < 3; rank++) {
      for (let i = 0; i < 2; i++) {
        game.waveTime = waveSeconds - 0.01;
        assert.equal(tick(0.02), undefined);
        assert.equal(game.wave, 2 * rank + 2);
        if (i === 0) assert.equal(game.boss, null);
      }
      const boss = game.boss;
      assert.equal(boss.name, region.bosses[rank]);
      assert.ok(creatures[id][rank + 3].f.length);
      const elapsed = game.waveTime;
      boss.attack = 0;
      tick(0.02);
      assert.equal(game.waveTime, elapsed);
      assert.ok(rank === 1 ? game.shots.some((s) => s.bad) : game.warnings.length > 0);
      if (rank === 2) {
        boss.attack = 0;
        tick(0.02);
        assert.ok(game.shots.some((s) => s.bad));
      }
      game.player.hp = 50;
      game.player.xp = 3;
      hit(boss, 1e7, 'Foxfire Dart');
      assert.equal(tick(0.02), rank === 2 ? 'victory' : 'level');
      assert.equal(game.bossesDown, rank + 1);
      assert.equal(game.boss, null);
      assert.equal(game.warnings.length, 0);
      assert.ok(!game.shots.some((s) => s.bad));
      if (rank < 2) {
        assert.equal(game.player.hp, 72);
        assert.equal(game.player.xp, game.player.need + 3);
        game.player.xp = 0;
        assert.equal(game.wave, rank * 2 + 3);
      }
    }
  });
}
test('report credits bonuses, ignores overkill and resets for the next run', () => {
  setup();
  game.stats[13] = 1;
  const foe = { hp: 51, max: 51, type: 2, x: 2, z: 0 };
  hit(foe, 10, 'Winter Bell');
  hit(foe, 1000, 'Foxfire Dart');
  hit(foe, 500, 'Veilstep');
  assert.deepEqual(game.damage, { 'Winter Bell': 13, 'Foxfire Dart': 38 });
  assert.deepEqual(
    damageRows(game).map((r) => r.value),
    [38, 13, 0],
  );
  assert.match(damageReport(game), /51<\/b> total/);
  setup();
  assert.equal(
    damageRows(game).reduce((sum, r) => sum + r.value, 0),
    0,
  );
  assert.doesNotMatch(damageReport(game), /NaN|Infinity/);
});
test('all equipped attacks appear separately, including retaliation and both damaging ultimates', () => {
  setup();
  game.player.upgrade.fill(1);
  game.stats.fill(1);
  const names = damageRows(game).map((r) => r.name);
  assert.equal(new Set(names).size, 12);
  for (const name of [
    'Ashwing',
    'Jade Tithe',
    'Rime Needle',
    'Thorn Knot',
    'Storm Thread',
    'Ash Altar',
    'Snow Dance',
  ])
    assert.ok(names.includes(name));
});

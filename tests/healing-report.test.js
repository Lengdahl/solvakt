import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { heal } from '../src/game/gear.js';
import { updateSpells } from '../src/game/spells.js';
import { autoAttack } from '../src/game/projectiles.js';
import { damageRows, damageReport } from '../src/ui/damage-report.js';

function setup(necro = false) {
  profile.classId = necro ? 'necromancer' : 'mage';
  profile.soulRanks.fill(0);
  beginRun(0);
  game.player.hp = 50;
  game.foes = [{ x: 1, z: -1, hp: 10000, max: 10000, type: 0, s: 1 }];
  return game.player;
}
const row = (name) => damageRows(game).find((s) => s.name === name);

test('the healing column credits HP restored after bonuses, carry and overhealing, once per run', () => {
  const p = setup();
  game.gear.bonus[3] = 25;
  p.spellRanks['Spirit Bloom'] = 1;
  p.hp = 93;
  heal(game, 2, 'Spirit Bloom');
  heal(game, 2, 'Spirit Bloom');
  assert.equal(row('Spirit Bloom').healing, 5);
  heal(game, 1);
  heal(game, 10, 'Jade Tithe');
  heal(game, 10, 'Jade Tithe');
  assert.equal(row('Jade Tithe').healing, 1);
  assert.equal(p.hp, 100);
  p.hp = 0;
  heal(game, 3, 'Spirit Bloom');
  const html = damageReport(game);
  assert.match(html, /Healing<\/th>/);
  assert.match(html, /<tfoot>[\s\S]*class="restored">6<\/td>/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
  beginRun(0);
  assert.deepEqual(game.healing, {});
  assert.ok(damageRows(game).every((s) => !s.healing));
});

test('Mage healing fields and mixed damage spells get distinct rows and preserve damage share', () => {
  const p = setup();
  p.spellRanks['Spirit Bloom'] = p.spellRanks['Jade Tithe'] = 1;
  game.stats[20] = 1;
  p.timers[1] = p.timers[4] = 0;
  updateSpells(0.01);
  game.time = 1;
  updateSpells(0.01);
  assert.equal(row('Jade Tithe').healing, 2);
  assert.equal(row('Spirit Bloom').healing, 2);
  assert.equal(row('Sacred Cedar').healing, 5);
  assert.equal(row('Spirit Bloom').value, 0);
  assert.equal(p.hp, 59);
  assert.ok(row('Jade Tithe').value > 0);
  assert.match(damageReport(game), /class="share">100%<\/td>/);
});

test('Necromancer drains, regeneration and a Legendary bolt share the correct spell labels', () => {
  const p = setup(true);
  game.soul.regen = 3;
  game.nextRegen = 0;
  p.spellRanks['Soul Rend'] = 1;
  game.powers.siphon = true;
  p.casts = 2;
  p.cd = 0;
  autoAttack(0.01);
  updateSpells(0.01);
  assert.equal(row('Soul Bolt').healing, 2);
  assert.equal(row('Soul Rend').healing, 2);
  assert.equal(row('Undying').healing, 3);
  assert.equal(p.hp, 57);
  assert.doesNotMatch(damageReport(game), /Foxfire Dart|Sacred Cedar/);
});

test('curses, delayed Blood Moon pulses and Funeral Flame kills are credited to their spells', () => {
  setup(true);
  profile.soulRanks[6] = 1;
  beginRun(0);
  const p = game.player;
  p.hp = 40;
  p.spellRanks['Blood Moon'] = 4;
  p.evolutions['Blood Moon'] = 'pool';
  game.foes = [{ x: 1, z: -1, hp: 5000, max: 5000, type: 0, s: 1 }];
  updateSpells(0.01);
  assert.equal(row('Withering Hex').healing, 1);
  game.time = 0.61;
  updateSpells(0.01);
  assert.equal(row('Blood Moon').healing, 1);
  p.spellRanks['Funeral Flame'] = 1;
  game.foes[0].hp = 1;
  updateSpells(0.01);
  assert.equal(row('Funeral Flame').healing, 1);
  assert.equal(p.hp, 43);
});

test('Soul Bond credits one heal to Grave Guard when multiple skeletons strike', () => {
  setup(true);
  profile.soulRanks[0] = 1;
  beginRun(0);
  game.soul.bond = true;
  game.player.hp = 50;
  game.foes = [{ x: 0, z: -1, s: 1, type: 1, hp: 10000, max: 10000 }];
  updateSpells(0.01);
  assert.equal(game.minions.filter((m) => m.swing > 0).length, 2);
  assert.ok(row('Grave Guard').value > 0);
  assert.equal(row('Grave Guard').healing, 1);
  assert.equal(game.player.hp, 51);
});

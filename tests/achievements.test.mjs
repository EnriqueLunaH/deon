import assert from 'node:assert/strict';
import { test } from 'node:test';
import fc from 'fast-check';
import { loadModules, memoryBackend } from './helpers.mjs';

const { AchievementSystem, challenges, JsonStorage, createDemoBoard, exampleCircuits, breadboardLayouts } = await loadModules(
  '/src/game/achievement-system.ts', '/src/game/challenges.ts', '/src/game/storage.ts', '/src/game/demo-circuit.ts',
  '/src/game/example-circuits.ts', '/src/game/breadboard.ts');

test('the challenge library has at least 10 challenges with points in range and three hints', () => {
  const list = challenges();
  assert.ok(list.length >= 10);
  assert.deepEqual(new Set(list.map(item => item.level)), new Set(['beginner', 'intermediate', 'advanced']));
  for (const challenge of list) {
    assert.ok(challenge.points >= 10 && challenge.points <= 100, challenge.id);
    assert.equal(challenge.hints.length, 3, challenge.id);
    assert.ok(challenge.hints.every(hint => hint.length > 0));
  }
});

// Property 7: Challenge Completion and Point Allocation (requirements 8.3, 8.5, 8.6).
test('completions award in-range points once, unlock the badge and add a timestamped leaderboard entry', () => {
  const list = challenges();
  fc.assert(fc.property(fc.array(fc.constantFrom(...list), { maxLength: 25 }), picks => {
    const system = new AchievementSystem(new JsonStorage(memoryBackend()));
    let expected = 0;
    const done = new Set();
    for (const [index, challenge] of picks.entries()) {
      const before = system.snapshot.points;
      const result = system.complete(challenge.id, challenge.points, 1_700_000_000_000 + index * 1000);
      if (done.has(challenge.id)) {
        assert.equal(result.awarded, false);
        assert.equal(system.snapshot.points, before);
        continue;
      }
      done.add(challenge.id);
      expected += challenge.points;
      assert.equal(result.awarded, true);
      assert.ok(system.snapshot.points - before >= 10 && system.snapshot.points - before <= 100);
      assert.ok(system.snapshot.badges.includes(challenge.id));
      const last = system.snapshot.leaderboard.find(entry => entry.points === system.snapshot.points);
      assert.ok(last && Number.isFinite(last.timestamp));
    }
    assert.equal(system.snapshot.points, expected);
    assert.ok(system.leaderboard().length >= 5);
  }));
});

test('the 50-point milestone fires once when crossed and progress survives a reload', () => {
  const backend = memoryBackend();
  const system = new AchievementSystem(new JsonStorage(backend));
  assert.deepEqual(system.complete('a', 30).milestones, []);
  assert.deepEqual(system.complete('b', 30).milestones, ['points-50']);
  assert.deepEqual(system.complete('c', 30).milestones, []);
  const reloaded = new AchievementSystem(new JsonStorage(backend));
  assert.equal(reloaded.snapshot.points, 90);
  assert.deepEqual(reloaded.complete('d', 10).milestones, []);
});

test('reference circuits satisfy their challenges', () => {
  const byId = Object.fromEntries(challenges().map(item => [item.id, item]));
  const demo = createDemoBoard();
  for (const id of ['first-light', 'safe-current', 'switch-control']) assert.ok(byId[id].successCriteria(demo.board, demo.settings), id);
  const templates = Object.fromEntries(exampleCircuits().map(item => [item.id, item.build(breadboardLayouts['830'])]));
  const bias = templates['transistor-bias'];
  bias.board.setPosition(bias.board.parts.find(part => part.kind === 'potentiometer'), 0.6);
  assert.ok(byId['transistor-switch'].successCriteria(bias.board, bias.settings));
  assert.ok(byId['light-meter'].successCriteria(templates['light-sensor'].board, templates['light-sensor'].settings));
  assert.ok(byId['blinker'].successCriteria(templates['led-blinker'].board, templates['led-blinker'].settings));
  assert.ok(byId['rc-delay'].successCriteria(templates['power-supply'].board, templates['power-supply'].settings));
  // An empty board passes nothing.
  const empty = createDemoBoard();
  for (const part of [...empty.board.parts]) empty.board.removePart(part);
  for (const challenge of challenges()) assert.equal(challenge.successCriteria(empty.board, empty.settings), false, challenge.id);
});

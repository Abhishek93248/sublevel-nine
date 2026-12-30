// Plays full matches of every minigame and checks the rules. Run with: npm test
// `node test.js blowoff belts` tests only those games. With no names, every game is tested, several at a time.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { GAMES, GAME_IDS } from './shared/games/index.js';
import { STEP } from './shared/move.js';
import { Room } from './shared/room.js';
import { LEVERS, tileAt, tilePos } from './shared/worlds.js';

const picked = process.argv.slice(2);
if (!picked.length) {
  const queue = ['mixed', ...Object.keys(GAMES)];
  let failed = false;
  const run = async () => {
    while (queue.length) {
      const id = queue.shift();
      if (await new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), id], { stdio: 'inherit' }).on('exit', done))) { failed = true; console.error(`${id} FAILED`); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism() - 1)) }, run));
  console.log(failed ? 'Some checks failed.' : 'All checks passed.');
  process.exit(failed ? 1 : 0);
}
for (let i = 0; i < 48; i++) assert.equal(tileAt(...tilePos(i)), i);

for (const id of picked) {
  const only = id === 'mixed' ? undefined : id;
  let single = 0, rounds = 0, time = 0, longest = 0;
  const met = new Set();
  for (let n = 0; n < 24; n++) {
    const seen = [], room = new Room('TEST', { only, every: 5 });
    const me = room.add({ name: 'Me', look: [0, 'x', 1, 7], send: (m) => { if (m.t === 'room') seen.push(m.phase); else if (m.g) JSON.stringify(m.g); } });
    assert.deepEqual(me.look, [0, 0, 1, 7]);
    for (let i = 0; i < 1 + (n % 3); i++) room.add({});
    assert.equal(new Set(room.members.map((m) => m.look[0])).size, room.members.length, 'lamps are unique');
    [me.x, me.z] = [LEVERS[me.slot][0] * 0.75, LEVERS[me.slot][1]];
    let seq = 1, began = 0;
    const order = [];
    room.handle(me, { t: 'i', a: [[seq++, 0, 0, 0, 0, 2], [seq++, NaN, 9, Infinity, 0, 0]] });
    for (let s = 0; s < 60 * 900 && !(seen.includes('final') && room.phase === 'lobby'); s++) {
      room.tick(STEP);
      if (room.phase === 'play' && !me.bot) { me.bot = true; began = s; order.push(room.game.constructor.id); met.add(order.at(-1)); } // let the bot brain play for us
      if (room.phase === 'end' && me.bot) {
        me.bot = false;
        rounds++;
        const took = (s - began) * STEP;
        time += took;
        longest = Math.max(longest, took);
        if (room.results.filter((r) => r.place === 1).length === 1) single++;
        assert.deepEqual(room.results.map((r) => r.id).sort(), room.members.map((m) => m.id).sort(), 'everyone is ranked once');
      }
      for (const m of room.members) if (!Number.isFinite(m.x + m.y + m.z + m.yaw)) assert.fail(`${m.name} has a broken position`);
    }
    assert(seen.includes('final') && room.phase === 'lobby', `match finished (${room.phase})`);
    if (!only) assert.equal(new Set(order).size, order.length, 'a match does not repeat a game');
  }
  if (!only) assert.equal(met.size, GAME_IDS.length, 'every game comes up');
  assert(longest < 105, `${id} rounds end, longest ${longest.toFixed(0)}s`);
  console.log(`${(GAMES[id]?.title || 'Mixed').padEnd(12)} ${rounds} rounds, ${(time / rounds).toFixed(0)}s on average, longest ${longest.toFixed(0)}s, one winner ${Math.round((single / rounds) * 100)}%`);
}

// Someone leaving in the middle of any game must not break it.
for (const only of picked.filter((p) => GAMES[p])) {
  const room = new Room('LEAVE', { only }), a = room.add({ name: 'A', send() {} }), b = room.add({ name: 'B', send() {} });
  room.add({});
  a.ready = b.ready = true;
  room.checkReady();
  for (let s = 0; s < 60 * 14; s++) room.tick(STEP);
  if (room.game.holder !== undefined) room.game.holder = b.id;
  if (room.game.carry instanceof Map) room.game.carry.set(b.id, 1);
  room.remove(b.id);
  for (let s = 0; s < 60 * 120; s++) room.tick(STEP);
}

// Chosen games are each played once, and nobody has to watch once every person is out.
if (picked.includes('mixed')) {
  for (const games of [['freight'], ['mines', 'blueprint', 'hotcore'], [...GAME_IDS], ['nonsense', 'freight', 'freight', '__proto__', 7]]) {
    const played = [], want = games.filter((g, i) => GAME_IDS.includes(g) && games.indexOf(g) === i);
    let done = false;
    const room = new Room('PICK', { games }), me = room.add({ name: 'Me', send(m) { if (m.t === 'room' && m.phase === 'intro') played.push(m.game); if (m.t === 'room' && m.phase === 'final') done = true; } });
    for (let i = 0; i < 3; i++) room.add({});
    me.ready = true;
    room.checkReady();
    let seq = 1, steps = 0;
    while (!done && steps++ < 60 * 1500) { if (steps % 20 === 0) room.handle(me, { t: 'i', a: [[seq++, 0, 0, 0, 0, 1], [seq++, 0, 0, 0, 0, 0]] }); room.tick(STEP); }
    assert(done, 'a chosen shift ends');
    assert.deepEqual([...played].sort(), [...want].sort(), 'each chosen game is played once');
  }
}

// Sending inputs faster than time passes must not make you faster.
const room = new Room('FAST'), me = room.add({ name: 'Fast', send() {} });
me.x = 0; me.z = 4.8;
let seq = 1;
const z0 = me.z;
for (let s = 0; s < 20; s++) { room.handle(me, { t: 'i', a: Array.from({ length: 8 }, () => [seq++, 1, 0, 0, 0, 0]) }); room.tick(STEP); }
assert(z0 - me.z < 4.7 * (20 + 12) * STEP + 0.1, `speed is limited, moved ${(z0 - me.z).toFixed(2)}`);

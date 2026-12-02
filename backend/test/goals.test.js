// Personal goals: only receipts scanned after choosing count; reached goals are archived.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sos-goals-')), 'g.db');
const db = require('../src/db');
const goals = require('../src/goals');

let user;
test.before(async () => {
  user = (await db.run("INSERT INTO users (email, pass_hash) VALUES ('g@x.co', 'x')")).lastInsertRowid;
});
let n = 0;
const donate = (dt) => db.run('INSERT INTO donations (user_id, millimes, fingerprint) VALUES (?, ?, ?)', user, dt * 1000, `fp${n++}`);

test('lists the personal goal choices', () => {
  const ids = goals.options().map((g) => g.id);
  assert.deepEqual(ids, ['pens10', 'books5', 'bus-month']);
  assert.equal(goals.options().find((g) => g.id === 'bus-month').targetMillimes, 60000);
});

test('only receipts scanned after choosing count, and the goal is reached', async () => {
  await donate(5); // before choosing: does not count
  const { goal } = await goals.choose(user, { goalId: 'pens10' });
  assert.equal(goal.progressMillimes, 0);
  await donate(3);
  assert.equal((await goals.afterDonation(user)).reached, false);
  assert.equal((await goals.active(user)).progressMillimes, 3000);
  assert.equal((await goals.active(user)).percent, 30);
  await donate(8);
  const r = await goals.afterDonation(user);
  assert.equal(r.reached, true);
  assert.equal(r.goal.progressMillimes, 10000); // capped at the target
  assert.equal(await goals.active(user), null);
  assert.equal((await goals.achieved(user))[0].title, '10 أقلام لطفل');
});

test('custom goals are checked; choosing again replaces the current goal', async () => {
  assert.equal((await goals.choose(user, { goalId: 'custom', customDT: 0 })).error, 'BAD_AMOUNT');
  assert.equal((await goals.choose(user, { goalId: 'nope' })).error, 'UNKNOWN_GOAL');
  await goals.choose(user, { goalId: 'custom', customDT: 40 });
  await goals.choose(user, { goalId: 'books5' });
  assert.equal((await goals.active(user)).targetMillimes, 25000);
  await goals.cancel(user);
  assert.equal(await goals.active(user), null);
  assert.equal((await goals.achieved(user)).length, 1);
});

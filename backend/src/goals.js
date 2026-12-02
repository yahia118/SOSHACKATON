// Personal goals: a donor picks a goal (from PERSONAL_GOALS or a custom amount) and the
// receipts they scan AFTER choosing it fill it. Reached goals are kept as "achieved".

const db = require('./db');
const { PERSONAL_GOALS, PERSONAL_CUSTOM_MAX_DT } = require('./config');

function options() {
  return PERSONAL_GOALS.map((g) => ({ id: g.id, title: g.title, targetMillimes: g.targetDT * 1000, img: g.img, note: g.note }));
}

async function lastDonationId(userId) {
  return Number((await db.get('SELECT COALESCE(MAX(id), 0) AS id FROM donations WHERE user_id = ?', userId)).id);
}

async function withProgress(row) {
  if (!row) return null;
  const sum = Number((await db.get(
    'SELECT COALESCE(SUM(millimes), 0) AS s FROM donations WHERE user_id = ? AND id > ?',
    row.user_id, row.after_donation_id)).s);
  const target = Number(row.target_millimes);
  return {
    id: Number(row.id),
    goalId: row.goal_id,
    title: row.title,
    img: (PERSONAL_GOALS.find((g) => g.id === row.goal_id) || {}).img || null,
    targetMillimes: target,
    progressMillimes: Math.min(sum, target),
    percent: Math.min(100, Math.floor((sum / target) * 100)),
    startedAt: row.started_at,
    completedAt: row.completed_at || null,
  };
}

async function active(userId) {
  return withProgress(await db.get(
    'SELECT * FROM user_goals WHERE user_id = ? AND completed_at IS NULL ORDER BY id DESC LIMIT 1', userId));
}

async function achieved(userId) {
  return (await db.all(
    'SELECT * FROM user_goals WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY id DESC LIMIT 20', userId))
    .map((r) => ({ title: r.title, targetMillimes: Number(r.target_millimes), completedAt: r.completed_at }));
}

// Choose a goal: { goalId } from the list, or { customDT } for a custom amount.
// Replaces the current (not reached) goal.
async function choose(userId, { goalId, customDT } = {}) {
  let id, title, targetDT;
  if (goalId === 'custom') {
    targetDT = Math.round(Number(customDT));
    if (!Number.isFinite(targetDT) || targetDT < 1 || targetDT > PERSONAL_CUSTOM_MAX_DT) return { error: 'BAD_AMOUNT' };
    id = 'custom';
    title = `هدفي الخاص: ${targetDT} د.ت`;
  } else {
    const g = PERSONAL_GOALS.find((x) => x.id === goalId);
    if (!g) return { error: 'UNKNOWN_GOAL' };
    ({ id, title, targetDT } = g);
  }
  const after = await lastDonationId(userId);
  await db.run('DELETE FROM user_goals WHERE user_id = ? AND completed_at IS NULL', userId);
  await db.run('INSERT INTO user_goals (user_id, goal_id, title, target_millimes, after_donation_id) VALUES (?, ?, ?, ?, ?)',
    userId, id, title, targetDT * 1000, after);
  return { goal: await active(userId) };
}

async function cancel(userId) {
  await db.run('DELETE FROM user_goals WHERE user_id = ? AND completed_at IS NULL', userId);
}

// After a new donation: mark the active goal reached if it is full. Returns its new state.
async function afterDonation(userId) {
  const g = await active(userId);
  if (!g) return { goal: null, reached: false };
  if (g.progressMillimes >= g.targetMillimes) {
    await db.run("UPDATE user_goals SET completed_at = datetime('now') WHERE id = ?", g.id);
    const done = await withProgress(await db.get('SELECT * FROM user_goals WHERE id = ?', g.id));
    return { goal: done, reached: true };
  }
  return { goal: g, reached: false };
}

module.exports = { options, active, achieved, choose, cancel, afterDonation };

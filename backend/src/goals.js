// Personal goals: a donor picks a goal (from PERSONAL_GOALS or a custom amount) and the
// receipts they scan AFTER choosing it fill it. Reached goals are kept as "achieved".

const db = require('./db');
const { PERSONAL_GOALS, PERSONAL_CUSTOM_MAX_DT } = require('./config');

function options() {
  return PERSONAL_GOALS.map((g) => ({ id: g.id, title: g.title, targetMillimes: g.targetDT * 1000, img: g.img, note: g.note }));
}

function lastDonationId(userId) {
  return Number(db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM donations WHERE user_id = ?').get(userId).id);
}

function withProgress(row) {
  if (!row) return null;
  const sum = Number(db
    .prepare('SELECT COALESCE(SUM(millimes), 0) AS s FROM donations WHERE user_id = ? AND id > ?')
    .get(row.user_id, row.after_donation_id).s);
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

function active(userId) {
  return withProgress(db
    .prepare('SELECT * FROM user_goals WHERE user_id = ? AND completed_at IS NULL ORDER BY id DESC LIMIT 1')
    .get(userId));
}

function achieved(userId) {
  return db
    .prepare('SELECT * FROM user_goals WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY id DESC LIMIT 20')
    .all(userId)
    .map((r) => ({ title: r.title, targetMillimes: Number(r.target_millimes), completedAt: r.completed_at }));
}

// Choose a goal: { goalId } from the list, or { customDT } for a custom amount.
// Replaces the current (not reached) goal.
function choose(userId, { goalId, customDT } = {}) {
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
  db.prepare('DELETE FROM user_goals WHERE user_id = ? AND completed_at IS NULL').run(userId);
  db.prepare('INSERT INTO user_goals (user_id, goal_id, title, target_millimes, after_donation_id) VALUES (?, ?, ?, ?, ?)')
    .run(userId, id, title, targetDT * 1000, lastDonationId(userId));
  return { goal: active(userId) };
}

function cancel(userId) {
  db.prepare('DELETE FROM user_goals WHERE user_id = ? AND completed_at IS NULL').run(userId);
}

// After a new donation: mark the active goal reached if it is full. Returns its new state.
function afterDonation(userId) {
  const g = active(userId);
  if (!g) return { goal: null, reached: false };
  if (g.progressMillimes >= g.targetMillimes) {
    db.prepare("UPDATE user_goals SET completed_at = datetime('now') WHERE id = ?").run(g.id);
    const done = withProgress(db.prepare('SELECT * FROM user_goals WHERE id = ?').get(g.id));
    return { goal: done, reached: true };
  }
  return { goal: g, reached: false };
}

module.exports = { options, active, achieved, choose, cancel, afterDonation };

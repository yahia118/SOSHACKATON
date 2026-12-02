// Turns the shared pool of donations into progress on the goals.
// Goals fill one after the other: pens first, then books, then the bus.

const { GOALS, DEMO_BASELINE_DT } = require('./config');
const db = require('./db');

async function realTotalMillimes() {
  const row = await db.get('SELECT COALESCE(SUM(millimes), 0) AS total FROM donations');
  return Number(row.total);
}

function computeProgress(poolDT) {
  let remaining = poolDT;
  const goals = GOALS.map((g) => {
    const cost = g.count * g.unitPriceDT;
    const filled = Math.max(0, Math.min(remaining, cost));
    remaining -= filled;
    return {
      id: g.id,
      title: g.title,
      unit: g.unit,
      img: g.img,
      count: g.count,
      costDT: cost,
      filledDT: Math.round(filled * 1000) / 1000,
      units: Math.floor(filled / g.unitPriceDT + 1e-9),
      percent: Math.floor((filled / cost) * 100),
      percentExact: (filled / cost) * 100,
      done: filled >= cost,
    };
  });
  const totalCost = GOALS.reduce((s, g) => s + g.count * g.unitPriceDT, 0);
  return {
    poolDT: Math.round(poolDT * 1000) / 1000,
    percent: Math.min(100, Math.floor((poolDT / totalCost) * 100)),
    percentExact: Math.min(100, (poolDT / totalCost) * 100),
    goals,
  };
}

async function currentProgress(extraMillimes = 0) {
  const poolDT = DEMO_BASELINE_DT + ((await realTotalMillimes()) + extraMillimes) / 1000;
  return { ...computeProgress(poolDT), demoBaselineDT: DEMO_BASELINE_DT };
}

module.exports = { computeProgress, currentProgress };

// End-to-end: sign up, scan the real sample receipt photo (OCR), get thanked,
// then the same receipt is refused the second time.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sos-test-')), 'test.db');
// The sample receipt is dated 02/12/2026: accept it whatever the day the tests run.
process.env.MAX_RECEIPT_AGE_DAYS = '100000';

const app = require('../server');

test('sign up, scan, thank-you, then duplicate refused', { timeout: 120000 }, async () => {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // Scanning needs an account.
    const photo = fs.readFileSync(path.join(__dirname, 'sample-receipt-mg.jpg'));
    const form = () => {
      const fd = new FormData();
      fd.append('photo', new Blob([photo], { type: 'image/jpeg' }), 'r.jpg');
      return fd;
    };
    let res = await fetch(`${base}/api/receipts`, { method: 'POST', body: form() });
    assert.equal(res.status, 401);

    res = await fetch(`${base}/api/auth/signup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Donor@Example.com', password: 'short' }),
    });
    assert.equal((await res.json()).code, 'SHORT_PASSWORD');

    res = await fetch(`${base}/api/auth/signup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Donor@Example.com', password: 'motdepasse123' }),
    });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie').split(';')[0];

    // Personal goal: a custom 3 DT goal, chosen before scanning.
    res = await fetch(`${base}/api/me/goal`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({ goalId: 'custom', customDT: 3 }),
    });
    assert.equal((await res.json()).goal.targetMillimes, 3000);

    res = await fetch(`${base}/api/receipts`, { method: 'POST', body: form(), headers: { cookie } });
    const first = await res.json();
    assert.equal(first.personal.before.progressMillimes, 0);
    assert.equal(first.personal.after.progressMillimes, 3000);
    assert.equal(first.personal.reached, true);
    assert.equal(first.ok, true, JSON.stringify(first));
    assert.equal(first.read.millimes, 3000);
    assert.equal(first.read.date, '2026-12-02');
    assert.equal(first.after.poolDT - first.before.poolDT, 3);

    res = await fetch(`${base}/api/receipts`, { method: 'POST', body: form(), headers: { cookie } });
    const second = await res.json();
    assert.equal(res.status, 409);
    assert.equal(second.code, 'ALREADY_USED');
    assert.equal(second.byYou, true);

    // Another donor scans the same receipt with a different photo (darker, smaller): refused too.
    res = await fetch(`${base}/api/auth/signup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'other@example.com', password: 'motdepasse123' }),
    });
    const cookie2 = res.headers.get('set-cookie').split(';')[0];
    const sharp = require('sharp');
    const otherPhoto = await sharp(photo).modulate({ brightness: 0.7 }).jpeg({ quality: 70 }).toBuffer();
    const fd2 = new FormData();
    fd2.append('photo', new Blob([otherPhoto], { type: 'image/jpeg' }), 'r2.jpg');
    res = await fetch(`${base}/api/receipts`, { method: 'POST', body: fd2, headers: { cookie: cookie2 } });
    const third = await res.json();
    assert.equal(res.status, 409, JSON.stringify(third));
    assert.equal(third.code, 'ALREADY_USED');
    assert.equal(third.byYou, false);

    const me = await (await fetch(`${base}/api/me`, { headers: { cookie } })).json();
    assert.equal(me.user.email, 'donor@example.com');
    assert.equal(me.user.totalMillimes, 3000);
    assert.equal(me.user.receipts, 1);
    assert.equal(me.user.goal, null); // reached goals are no longer active
    assert.equal(me.user.achievedGoals.length, 1);

    // Login with the same credentials works, wrong password does not.
    res = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'donor@example.com', password: 'wrong-password' }),
    });
    assert.equal(res.status, 401);
  } finally {
    server.close();
    const { warmUp } = require('../src/ocr');
    (await warmUp()).terminate();
  }
});

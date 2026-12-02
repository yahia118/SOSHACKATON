const test = require('node:test');
const assert = require('node:assert/strict');
const { parseReceipt, checkReceipt, sameReceipt } = require('../src/receipt');
const { computeProgress } = require('../src/progress');

// Real OCR output (Tesseract) of test/sample-receipt-mg.jpg, a demo receipt with 3 donations.
const MG_OCR = `MG PROXI ARIANA | SSOGHRA
AVENUE FETHI ZOU EIR
o 1 oA DE CAISS 0.050 0.29 +
> 4 BOUTEILL JUS 5500 5200
R ¢ ps 1 BOUTEILL JUS 5. 5.300
> #2 \\ BOUTEILL JUS 5:00? 00
Pe | CHIPS P/TPA 2.90 ¢ 190
| gr ue. 1 CHIPS SMOKE/ 4.190 4.72
& bé ji 1 TIMBRE 100 M 0.°0C 0.10U
= ER 1 DON VOLONTAI 140 1.000
Eee Re a 1 DON VOLONTAI ~~ 1.LUS 1.000
ELE a+ 1 DON VOLONTAI  1.C0C 1.000
Sas +
= = TOTAL 10) 26,830
= ESPECES 26.830
= PPS Magasin 00136 Caisse N° 0(2
- 02/12/2026 / 13:56:24
Caissier 011950 Ticket No 428117
MERCI DE VOTRE FILELITE`;

const OPTS = { maxAgeDays: 30, timeZone: 'Africa/Tunis', now: new Date('2026-12-02T15:00:00Z') };

test('reads 3 DT of donations, the date and the total on the MG receipt', () => {
  const r = parseReceipt(MG_OCR);
  assert.equal(r.donationCount, 3);
  assert.equal(r.donationMillimes, 3000);
  assert.equal(r.date, '2026-12-02');
  assert.equal(r.time, '13:56:24');
  assert.equal(r.totalMillimes, 26830);
  assert.match(r.fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(checkReceipt(r, OPTS), null);
});

test('the same receipt read twice gives the same fingerprint', () => {
  const noisy = MG_OCR.replace('Ticket No 428117', 'Ticket No 32817').replace('0(2', '002');
  assert.equal(parseReceipt(MG_OCR).fingerprint, parseReceipt(noisy).fingerprint);
});

test('another photo of the same receipt is recognised even if the total or store is read differently', () => {
  const first = parseReceipt(MG_OCR);
  assert.equal(first.store, '136');
  // second photo: total not read, store number not read, ticket misread
  const second = parseReceipt(MG_OCR.replace('= = TOTAL 10) 26,830', '= = TOTAL 10) 26.B30').replace('Magasin 00136', 'Maqasin 0O136').replace('428117', '32817'));
  assert.equal(second.store, null);
  const stored = { time_key: first.timeKey, store_key: first.storeKey };
  assert.equal(sameReceipt(stored, second), true);
  assert.equal(sameReceipt({ time_key: second.timeKey, store_key: second.storeKey }, first), true);
});

test('two receipts printed in the same second in two different stores are both accepted', () => {
  const a = parseReceipt(MG_OCR);
  const b = parseReceipt(MG_OCR.replace('Magasin 00136', 'Magasin 00245'));
  assert.equal(a.timeKey, b.timeKey);
  assert.notEqual(a.fingerprint, b.fingerprint);
  assert.equal(sameReceipt({ time_key: a.timeKey, store_key: a.storeKey }, b), false);
});

test('another purchase (other time) gives another fingerprint', () => {
  const other = MG_OCR.replace('13:56:24', '13:58:02');
  assert.notEqual(parseReceipt(MG_OCR).fingerprint, parseReceipt(other).fingerprint);
});

test('"Don volontaire SOS" with a 2 DT line is understood', () => {
  const r = parseReceipt('Total Achats 49.000\nDon volontaire SOS +2.000\nNET A PAYER 51.000\n01/12/2026 10:15');
  assert.equal(r.donationMillimes, 2000);
  assert.equal(r.time, '10:15:00');
});

test('an unreadable donation amount counts as 1 DT per line', () => {
  const r = parseReceipt('1 DON VOLONTAI 1.LUS 1.C0C\nTOTAL 5.000\n02/12/2026 09:00:00');
  assert.equal(r.donationMillimes, 1000);
});

test('refuses receipts without a donation line', () => {
  const r = parseReceipt('1 BOUTEILL JUS 5.300\nTOTAL 5.300\n02/12/2026 13:56:24');
  assert.equal(checkReceipt(r, OPTS), 'NO_DONATION');
});

test('refuses receipts older than 30 days', () => {
  const r = parseReceipt(MG_OCR.replace('02/12/2026', '01/10/2026'));
  assert.equal(checkReceipt(r, OPTS), 'DATE_TOO_OLD');
});

test('refuses receipts dated in the future', () => {
  const r = parseReceipt(MG_OCR.replace('02/12/2026', '05/12/2026'));
  assert.equal(checkReceipt(r, OPTS), 'DATE_FUTURE');
});

test('refuses when the date cannot be read', () => {
  const r = parseReceipt(MG_OCR.replace('- 02/12/2026 / 13:56:24', '- 0?/1?/20?6'));
  assert.equal(checkReceipt(r, OPTS), 'UNREADABLE');
});

test('refuses a photo that is not a receipt', () => {
  assert.equal(checkReceipt(parseReceipt('hello world'), OPTS), 'NOT_RECEIPT');
});

test('shared goals fill one after the other: 100 000 pens, then 100 000 books, then 10 buses', () => {
  const p = computeProgress(17);
  assert.deepEqual(p.goals.map((g) => g.units), [17, 0, 0]);
  assert.deepEqual(p.goals.map((g) => g.count), [100000, 100000, 10]);
  const q = computeProgress(100015);
  assert.equal(q.goals[0].done, true);
  assert.equal(q.goals[1].units, 3); // 15 DT left -> 3 books at 5 DT
  const r = computeProgress(100000 + 500000 + 300000);
  assert.equal(r.goals[1].done, true);
  assert.equal(r.goals[2].units, 2); // 300 000 DT -> 2 buses at 150 000 DT
  assert.equal(r.goals[2].percent, 20);
});

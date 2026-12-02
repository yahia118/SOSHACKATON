// Reads the text that OCR found on a receipt and extracts what we need:
// the donation amount, the date/time, and a fingerprint used to refuse a receipt
// that was already scanned. Pure functions, no I/O, so they are easy to test.

const crypto = require('node:crypto');

// "DON VOLONTAIRE", "DON VOLONTAI" (truncated on MG receipts), "Don volontaire SOS",
// with the usual OCR confusions (0 for O, 1/l for I).
const DONATION_LINE = /\bD[O0]N\s*V[O0]L[O0]NT/i;

// A money amount with 3 decimals, Tunisian style: 1.000, 26,830
const MONEY = /(\d{1,4})\s?[.,]\s?(\d{3})(?!\d)/g;

const DATE = /(\d{2})\s?[\/.\-]\s?(\d{2})\s?[\/.\-]\s?(\d{4})/;
const TIME = /(\d{2})\s?:\s?(\d{2})(?:\s?:\s?(\d{2}))?/;
const TOTAL_LINE = /T\s*O\s*T\s*A\s*L/i;
const RECEIPT_HINTS = /(TOTAL|ESPECES|CAISSE|TICKET|MAGASIN|NET\s*A\s*PAYER|MERCI)/i;

function toMillimes(intPart, decPart) {
  return Number(intPart) * 1000 + Number(decPart);
}

function moneyOnLine(line) {
  return [...line.matchAll(MONEY)].map((m) => toMillimes(m[1], m[2]));
}

// Quantity at the start of a line ("1 DON VOLONTAI", "2 DON ..."). Defaults to 1.
function quantityOf(line) {
  const m = line.match(/^\W*(\d{1,2})\s+D[O0]N/i);
  const q = m ? Number(m[1]) : 1;
  return q >= 1 && q <= 20 ? q : 1;
}

function parseReceipt(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Donation lines. We read the LAST amount of the line (the line total,
  //    right-hand column), which prints more cleanly than the unit price.
  //    If OCR could not read a plausible amount, we count 1 DT per unit,
  //    the minimum donation of the operation.
  const donationLines = [];
  for (const line of lines) {
    if (!DONATION_LINE.test(line)) continue;
    const qty = quantityOf(line);
    const amounts = moneyOnLine(line);
    let amount = amounts.length ? amounts[amounts.length - 1] : null;
    const plausible = amount !== null && amount >= 1000 && amount <= 100000 && amount % 500 === 0;
    if (!plausible) amount = qty * 1000;
    donationLines.push({ line, amount });
  }
  const donationMillimes = donationLines.reduce((s, d) => s + d.amount, 0);

  // 2. Date and time of the purchase.
  let date = null;
  let time = null;
  for (const line of lines) {
    const d = line.match(DATE);
    if (!d) continue;
    const [, dd, mm, yyyy] = d;
    if (Number(dd) >= 1 && Number(dd) <= 31 && Number(mm) >= 1 && Number(mm) <= 12) {
      date = `${yyyy}-${mm}-${dd}`;
      const rest = line.slice(d.index + d[0].length);
      const t = rest.match(TIME) || line.match(TIME);
      if (t) time = `${t[1]}:${t[2]}:${t[3] || '00'}`;
      break;
    }
  }

  // 3. Receipt total (helps make the fingerprint unique).
  let totalMillimes = null;
  for (const line of lines) {
    if (!TOTAL_LINE.test(line)) continue;
    const amounts = moneyOnLine(line);
    if (amounts.length) {
      totalMillimes = amounts[amounts.length - 1];
      break;
    }
  }

  const looksLikeReceipt = lines.some((l) => RECEIPT_HINTS.test(l)) || donationLines.length > 0;

  return {
    looksLikeReceipt,
    donationCount: donationLines.length,
    donationMillimes,
    date,
    time,
    totalMillimes,
    fingerprint: fingerprintOf({ date, time, totalMillimes }),
  };
}

// The fingerprint uses only the parts OCR reads reliably: date, time to the second,
// and the receipt total. Ticket and till numbers are often misread, so they are left out.
// It is hashed: we never store the receipt details themselves (rule Q6).
function fingerprintOf({ date, time, totalMillimes }) {
  if (!date || !time) return null;
  const raw = `${date}|${time}|${totalMillimes ?? ''}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// Today's date (YYYY-MM-DD) in Tunisia.
function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function daysBetween(isoA, isoB) {
  return Math.round((Date.parse(isoB + 'T00:00:00Z') - Date.parse(isoA + 'T00:00:00Z')) / 86400000);
}

// Returns null when the receipt is acceptable, otherwise an error code.
function checkReceipt(parsed, { maxAgeDays, timeZone, now = new Date() }) {
  if (!parsed.looksLikeReceipt) return 'NOT_RECEIPT';
  if (parsed.donationCount === 0 || parsed.donationMillimes <= 0) return 'NO_DONATION';
  if (!parsed.date || !parsed.time || !parsed.fingerprint) return 'UNREADABLE';
  if (Number.isNaN(Date.parse(parsed.date))) return 'UNREADABLE';
  const today = todayIn(timeZone, now);
  const age = daysBetween(parsed.date, today);
  if (age < 0) return 'DATE_FUTURE';
  if (age > maxAgeDays) return 'DATE_TOO_OLD';
  return null;
}

module.exports = { parseReceipt, checkReceipt, fingerprintOf, todayIn };

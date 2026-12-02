// All the numbers the site shows that are NOT real SOS figures live here,
// so they are easy to find and every one of them is labelled "demo" in the UI (rule Q5).

module.exports = {
  // A receipt older than this (in days) is refused.
  MAX_RECEIPT_AGE_DAYS: Number(process.env.MAX_RECEIPT_AGE_DAYS) || 30,

  // Receipts are dated in Tunisian local time.
  TIME_ZONE: 'Africa/Tunis',

  // DEMO: amount (in DT) already "collected" before the first real scan,
  // so the goals are not empty on day one.
  DEMO_BASELINE_DT: 14,

  // The goals are filled one after the other from the shared pool of donations:
  // first the pens, then the books, then the bus.
  // Prices: the brief gives "20 pens = 20 DT". The book price is a DEMO guess. The bus is an
  // estimate for a new 9-seat minibus like the Renault Trafic in the SOS photo (a used 2022 one
  // sells for about 55 000 DT in Tunisia; new from 42 900 EUR in France).
  GOALS: [
    { id: 'pens',  title: '20 قلماً', unit: 'قلم',  count: 20, unitPriceDT: 1,    img: '/img/pens.jpg' },
    { id: 'books', title: '10 كتب',  unit: 'كتاب', count: 10, unitPriceDT: 5,    img: '/img/books.jpg' },
    { id: 'bus',   title: 'حافلة',   unit: 'حافلة', count: 1,  unitPriceDT: 150000, img: '/img/bus.jpg' },
  ],

  // Max photo size accepted for a receipt.
  MAX_UPLOAD_BYTES: 8 * 1024 * 1024,
};

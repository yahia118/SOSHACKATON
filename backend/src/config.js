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
  // Shared goals: 100 000 pens (100 000 DT), 100 000 books (500 000 DT), 10 buses (1 500 000 DT).
  GOALS: [
    { id: 'pens',  title: '100 000 قلم',  unit: 'قلم',  count: 100000, unitPriceDT: 1,      img: 'img/pens.jpg' },
    { id: 'books', title: '100 000 كتاب', unit: 'كتاب', count: 100000, unitPriceDT: 5,      img: 'img/books.jpg' },
    { id: 'bus',   title: '10 حافلات',    unit: 'حافلة', count: 10,     unitPriceDT: 150000, img: 'img/bus.jpg' },
  ],

  // Personal goals a donor can pick; progress = what they scan AFTER choosing the goal.
  // The school transport month comes from sosve.tn's "Transport vers la Réussite" project:
  // 300 000 DT per school year for 500 children = 600 DT per child per year = 60 DT per month (10 months).
  PERSONAL_GOALS: [
    { id: 'pens10',   title: '10 أقلام لطفل',          targetDT: 10, img: 'img/pens.jpg',  note: 'قلم لكل دينار' },
    { id: 'books5',   title: '5 كتب مدرسية',           targetDT: 25, img: 'img/books.jpg', note: 'سعر تجريبي: 5 د.ت للكتاب' },
    { id: 'bus-month', title: 'شهر نقل مدرسي لطفل',    targetDT: 60, img: 'img/bus.jpg',   note: 'محسوب من مشروع النقل على sosve.tn' },
  ],
  PERSONAL_CUSTOM_MAX_DT: 10000,

  // Max photo size accepted for a receipt.
  MAX_UPLOAD_BYTES: 8 * 1024 * 1024,
};

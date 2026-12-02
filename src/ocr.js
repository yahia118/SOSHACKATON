// Reads the text on a receipt photo with Tesseract (runs on the server, free, no API key).
// The photo only lives in memory during the request; it is never written to disk.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { createWorker } = require('tesseract.js');

// Tesseract wants all language files in one folder: gather the French and English
// models shipped by the @tesseract.js-data packages into a temp folder.
const LANG_DIR = path.join(os.tmpdir(), 'sos-tessdata');
function prepareLanguages() {
  fs.mkdirSync(LANG_DIR, { recursive: true });
  for (const lang of ['fra', 'eng']) {
    const pkgDir = path.dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`));
    const src = path.join(pkgDir, '4.0.0_best_int', `${lang}.traineddata.gz`);
    const dst = path.join(LANG_DIR, `${lang}.traineddata.gz`);
    if (!fs.existsSync(dst)) fs.copyFileSync(src, dst);
  }
}

let workerPromise = null;
function getWorker() {
  if (!workerPromise) {
    prepareLanguages();
    workerPromise = createWorker(['fra', 'eng'], 1, {
      langPath: LANG_DIR,
      cachePath: LANG_DIR,
      gzip: true,
    });
  }
  return workerPromise;
}

// One OCR at a time: Tesseract workers are single-threaded.
let queue = Promise.resolve();

async function readReceiptText(imageBuffer) {
  // Clean the photo up: fix rotation from the phone, grey, bigger, more contrast.
  const prepared = await sharp(imageBuffer)
    .rotate()
    .grayscale()
    .resize({ width: 2000, withoutEnlargement: false })
    .normalize()
    .sharpen()
    .toBuffer();

  const run = queue.then(async () => {
    const worker = await getWorker();
    const { data } = await worker.recognize(prepared);
    return data.text;
  });
  queue = run.catch(() => {});
  return run;
}

module.exports = { readReceiptText, warmUp: () => getWorker() };

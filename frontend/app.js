// SOS Merci: front-end (no framework, no build step).
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const icon = (id, size = 20) => `<svg width="${size}" height="${size}"><use href="#${id}"/></svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { me: null, progress: null, pendingFile: null, result: null, returnTo: null };

// ---------- API ----------
// Address of the backend API. Empty = same address as this website (see config.js).
const API_BASE = String(window.SOS_API_BASE || '').replace(/\/$/, '');

async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch(API_BASE + path, { credentials: 'include', ...opts });
  } catch {
    return { ok: false, code: 'NO_BACKEND' }; // network error: server down or wrong address
  }
  try {
    return await res.json();
  } catch {
    // Not JSON: the request did not reach our backend (e.g. Netlify answered with a 404 page,
    // or the backend address in _redirects / config.js is wrong, or the backend is waking up).
    return { ok: false, code: 'NO_BACKEND' };
  }
}
const postJSON = (path, data) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

async function loadMe() { state.me = (await api('/api/me')).user || null; }
async function loadProgress() { state.progress = (await api('/api/progress')).progress || null; }

// ---------- Formatting (Arabic grammar for numbers) ----------
const TZ = 'Africa/Tunis';
function dt(millimes) { // 3000 -> "3", 1500 -> "1.500"
  const v = millimes / 1000;
  return Number.isInteger(v) ? String(v) : v.toFixed(3);
}
const dt3 = (millimes) => (millimes / 1000).toFixed(3);
function arCount(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
const FRENCH = window.I18N && window.I18N.lang === 'fr';
const CUR = t('د.ت'); // "د.ت" or "DT"
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const pens = (n) => (FRENCH ? plural(n, 'stylo', 'stylos') : arCount(n, 'قلم واحد', 'قلمان', 'أقلام', 'قلماً'));
const books = (n) => (FRENCH ? plural(n, 'livre', 'livres') : arCount(n, 'كتاب واحد', 'كتابان', 'كتب', 'كتاباً'));
const dinars = (n) => (FRENCH ? plural(n, 'dinar', 'dinars') : arCount(n, 'دينار واحد', 'ديناران', 'دنانير', 'ديناراً'));

function parseUTC(sqlDate) { return new Date(String(sqlDate).replace(' ', 'T') + 'Z'); }
function fmtDate(d) { return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d); }
function fmtTime(d) { return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d); }
function fmtMonth(d) { return new Intl.DateTimeFormat(FRENCH ? 'fr-FR' : 'ar-TN-u-nu-latn', { timeZone: TZ, month: 'long', year: 'numeric' }).format(d); }
const isoToFr = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------- Goals (pens, books, bus) ----------
// Small percentages keep decimals so a few dinars still visibly count toward the bus.
function fmtPct(x) {
  if (x <= 0) return '0%';
  if (x >= 10) return `${Math.floor(x)}%`;
  if (x >= 1) return `${(Math.floor(x * 10) / 10).toFixed(1)}%`;
  return `${Math.max(0.001, Math.floor(x * 1000) / 1000).toFixed(3)}%`;
}
const fmtN = (n) => String(Math.floor(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function goalSub(g) {
  const count = `${fmtN(g.units)} / ${fmtN(g.count)}`;
  return g.id === 'bus' ? `${count} · ${fmtPct(g.percentExact)}` : count;
}

function goalCards(progress, before) {
  if (!progress) return '';
  return progress.goals.map((g, i) => {
    const b = before && before.goals[i];
    const changed = b && g.filledDT > b.filledDT;
    const pct = (g.filledDT / g.costDT) * 100;
    const fromPct = b ? (b.filledDT / b.costDT) * 100 : pct;
    let tag = '';
    if (changed) tag = `<span class="tag">${t('♥ منك')}</span>`;
    else if (g.done) tag = `<span class="tag">${t('✓ تم')}</span>`;
    const cls = changed ? 'new' : g.done ? 'done' : '';
    return `<div class="item ${cls}">
      <div class="ph" style="background-image:url(${g.img})">${tag}</div>
      <div class="bd"><b>${esc(t(g.title))}</b><small class="ltr">${goalSub(g)}</small>
        <div class="mini"><i style="width:${changed ? fromPct : pct}%" data-to="${pct}"></i>${changed ? `<em style="inset-inline-start:${fromPct}%;width:0" data-w="${pct - fromPct}"></em>` : ''}</div>
      </div></div>`;
  }).join('');
}

function animateBars(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('.mini em[data-w]', root).forEach((em) => { em.style.transition = 'width 1.2s ease .3s'; em.style.width = em.dataset.w + '%'; });
  }));
}

function animatePersonal(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('.pg-bar em[data-w]', root).forEach((em) => { em.style.width = em.dataset.w + '%'; });
  }));
}

function renderGoals() { $$('[data-goals]').forEach((el) => { el.innerHTML = goalCards(state.progress); }); }

function renderImpact() {
  const p = state.progress;
  if (!p) return;
  $('#imp-pct').textContent = fmtPct(p.percentExact);
  $('#imp-pool').textContent = `${dt(Math.round(p.poolDT * 1000))} ${CUR}`;
  $('#imp-ring').style.background = `conic-gradient(var(--rose) 0 ${Math.max(p.percentExact, 0.5)}%, var(--rose-soft) ${Math.max(p.percentExact, 0.5)}% 100%)`;
  const detail = { pens: t('قلم لكل دينار'), books: t('كتب مدرسية'), bus: t('نقل الأطفال إلى المدرسة') };
  $('#imp-list').innerHTML = p.goals.map((g) => `
    <div class="imp"><div class="ph" style="background-image:url(${g.img})"></div>
      <div class="bd"><div class="row"><b>${esc(t(g.title))}</b><small class="ltr" style="font-weight:700;color:var(--ink)">${goalSub(g)}</small></div>
      <small>${detail[g.id] || ''}${g.id === 'bus' ? ` · ${fmtN(g.costDT)} ${CUR}` : ''}${g.done ? ` · ${t('✓ تم')}` : ''}</small>
      <div class="bar"><i style="width:${(g.filledDT / g.costDT) * 100}%"></i></div></div></div>`).join('');
}

// ---------- Personal goal («هدفي الشخصي») ----------
// The donor picks a goal; receipts scanned after choosing it fill it.
state.goalOptions = null;
state.pgChanging = false;

async function loadGoalOptions() {
  if (!state.goalOptions) {
    const r = await api('/api/goals/options');
    state.goalOptions = r.ok ? r : { options: [], customMaxDT: 10000 };
  }
  return state.goalOptions;
}

function pgChooser() {
  const o = state.goalOptions || { options: [], customMaxDT: 10000 };
  return `<p class="pg-hint">${t('اختر هدفاً لك وحدك: كل وصل تمسحه <b>بعد</b> اختياره يقرّبك منه.')}</p>
    <div class="pg-options">
      ${o.options.map((g) => `<button type="button" class="pg-opt" data-pg-choose="${esc(g.id)}">
        <div class="ph" style="background-image:url(${g.img})"></div>
        <div class="bd"><b>${esc(t(g.title))}</b><span class="price">${dt(g.targetMillimes)} ${CUR}</span><small>${esc(t(g.note || ''))}</small></div></button>`).join('')}
      <div class="pg-opt pg-custom">
        <div class="ph">${icon('i-heart', 34)}</div>
        <div class="bd"><b>${t('هدفي الخاص')}</b><small>${t('اكتب المبلغ اللي تحب توصللو')}</small>
          <div class="pg-custom-row"><input type="number" min="1" max="${o.customMaxDT}" step="1" placeholder="${CUR}" aria-label="${t('المبلغ بالدينار')}" data-pg-amount><button type="button" data-pg-custom>${t('اختر')}</button></div></div>
      </div>
    </div>
    ${state.me && state.me.goal ? `<div class="pg-actions"><button type="button" data-pg-keep>${t('رجوع لهدفي الحالي')}</button></div>` : ''}`;
}

function pgActive(g, before) {
  const pct = (g.progressMillimes / g.targetMillimes) * 100;
  const fromPct = before ? (before.progressMillimes / before.targetMillimes) * 100 : pct;
  const left = g.targetMillimes - g.progressMillimes;
  return `<div class="pg-active">
      <div class="ph" style="${g.img ? `background-image:url(${g.img})` : ''}">${g.img ? '' : icon('i-heart', 34)}</div>
      <div class="bd"><b>${esc(t(g.title))}</b>
        <div class="pg-nums"><span><strong class="ltr">${dt(g.progressMillimes)}</strong> / <span class="ltr">${dt(g.targetMillimes)}</span> ${CUR}</span><span class="ltr">${Math.floor(pct)}%</span></div>
        <div class="pg-bar"><i style="width:${before ? fromPct : pct}%"></i>${before && pct > fromPct ? `<em style="inset-inline-start:${fromPct}%;width:0" data-w="${pct - fromPct}"></em>` : ''}</div>
        <div class="pg-left">${left > 0 ? t('باقي لك {n} د.ت ♥', { n: `<span class="ltr">${dt(left)}</span>` }) : t('حققت هدفك! 🎉')}</div>
      </div></div>`;
}

function renderPersonal() {
  const me = state.me;
  if (!me) return;
  const trophies = me.achievedGoals && me.achievedGoals.length ? `<div class="pg-trophies">${t('🏆 أهداف حقّقتها: {n}', { n: me.achievedGoals.length })}</div>` : '';
  const html = me.goal && !state.pgChanging
    ? pgActive(me.goal) + `<div class="pg-actions"><a class="main" href="#/scan">${icon('i-cam', 16)} ${t('امسح وصلاً')}</a><button type="button" data-pg-change>${t('تغيير الهدف')}</button><button type="button" data-pg-cancel>${t('إلغاء')}</button></div>` + trophies
    : pgChooser() + trophies;
  $$('[data-personal]').forEach((el) => { el.innerHTML = html; });
  // Account: achieved goals list
  const card = $('#acc-achieved-card');
  if (card) {
    const list = me.achievedGoals || [];
    card.hidden = !list.length;
    $('#acc-achieved').innerHTML = list.map((g) => {
      const when = parseUTC(g.completedAt);
      return `<div class="it"><div class="d">🏆</div><div><b>${esc(t(g.title))}</b><small class="ltr">${fmtDate(when)}</small></div><span class="amt ltr">${dt3(g.targetMillimes)} DT</span></div>`;
    }).join('');
  }
}

async function chooseGoal(body) {
  const r = await postJSON('/api/me/goal', body);
  if (!r.ok) {
    const max = (state.goalOptions && state.goalOptions.customMaxDT) || 10000;
    return toast(r.code === 'BAD_AMOUNT' ? t('اكتب مبلغاً بين 1 و {max} د.ت', { max }) : t('ما نجمناش نسجلو الهدف، عاود.'));
  }
  state.pgChanging = false;
  await loadMe();
  renderPersonal();
  toast(t('تم! هدفك الجديد مسجّل ♥'));
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-pg-choose],[data-pg-custom],[data-pg-change],[data-pg-cancel],[data-pg-keep]');
  if (!t) return;
  if (t.dataset.pgChoose) return chooseGoal({ goalId: t.dataset.pgChoose });
  if (t.hasAttribute('data-pg-custom')) {
    const input = t.parentElement.querySelector('[data-pg-amount]');
    return chooseGoal({ goalId: 'custom', customDT: Number(input.value) });
  }
  if (t.hasAttribute('data-pg-change')) { state.pgChanging = true; await loadGoalOptions(); return renderPersonal(); }
  if (t.hasAttribute('data-pg-keep')) { state.pgChanging = false; return renderPersonal(); }
  if (t.hasAttribute('data-pg-cancel')) {
    await postJSON('/api/me/goal/cancel', {});
    await loadMe();
    await loadGoalOptions();
    renderPersonal();
  }
});

// ---------- Header, tabs, user data ----------
function renderChrome(view) {
  const me = state.me;
  $('#hdr-user').innerHTML = me
    ? `<a class="avatar" href="#/account" aria-label="${t('حسابي')}">${esc(me.email[0])}<span class="dot"></span></a>`
    : view === 'login' || view === 'signup' ? '' : `<a class="login-pill" href="#/login">${icon('i-user', 16)}${t('تسجيل الدخول')}</a>`;
  // Language switch: shows the other language.
  $('#hdr-user').insertAdjacentHTML('afterbegin',
    `<button type="button" class="lang-pill" data-lang-toggle aria-label="${FRENCH ? 'العربية' : 'Français'}">${FRENCH ? 'ع' : 'FR'}</button>`);

  // PC: menu in the top bar (the bottom tab bar is hidden on large screens).
  const n = (href, v, label, extra = '') => `<a class="${view === v ? 'on' : ''} ${extra}" href="${href}">${t(label)}</a>`;
  $('#topnav').innerHTML = n('#/', 'home', 'الرئيسية') + n('#/impact', 'impact', 'أثرنا') + n('#/dinar', 'dinar', 'عملية الدينار') +
    (me ? n('#/account', 'account', 'حسابي') + n('#/scan', 'scan', 'امسح وصلك', 'cta').replace('">', `">${icon('i-cam', 18)}`) : '');

  const noTabs = ['login', 'signup', 'scan', 'checking', 'thanks', 'rejected'];
  const tabs = $('#tabs');
  tabs.hidden = noTabs.includes(view);
  const tb = (href, v, ic, label) => `<a class="tab ${view === v ? 'on' : ''}" href="${href}">${icon(ic, 24)}${t(label)}</a>`;
  tabs.innerHTML = me
    ? tb('#/', 'home', 'i-home', 'الرئيسية') + tb('#/impact', 'impact', 'i-heart-o', 'أثرنا') +
      `<a class="tab mid" href="#/scan"><span class="fab">${icon('i-cam', 28)}</span>${t('امسح')}</a>` +
      tb('#/dinar', 'dinar', 'i-info', 'الدينار') + tb('#/account', 'account', 'i-user', 'حسابي')
    : tb('#/', 'home', 'i-home', 'الرئيسية') + tb('#/impact', 'impact', 'i-heart-o', 'أثرنا') +
      tb('#/dinar', 'dinar', 'i-info', 'الدينار') + tb('#/login', 'login', 'i-login', 'دخول');

  $$('[data-when="guest"]').forEach((el) => { el.hidden = !!me; });
  $$('[data-when="user"]').forEach((el) => { el.hidden = !me; });
  if (me) {
    const values = {
      email: me.email,
      initial: me.email[0],
      totalDT: dt(me.totalMillimes),
      receipts: String(me.receipts),
      pens: String(Math.floor(me.totalMillimes / 1000)),
      since: fmtMonth(parseUTC(me.memberSince)),
    };
    $$('[data-bind]').forEach((el) => { el.textContent = values[el.dataset.bind] ?? ''; });
    renderPersonal();
    if (!me.goal && !state.goalOptions) loadGoalOptions().then(renderPersonal);
  }
}

function renderAccount() {
  const list = state.me?.donations || [];
  $('#acc-list').innerHTML = list.length
    ? list.map((d) => {
        const when = parseUTC(d.scannedAt);
        return `<div class="it"><div class="d">${icon('i-receipt', 22)}</div><div><b>${t('وصل ممسوح')}</b><small class="ltr">${fmtDate(when)} · ${fmtTime(when)}</small></div><span class="amt ltr">${dt3(d.millimes)} DT</span></div>`;
      }).join('')
    : `<div class="empty-list">${t('لا توجد وصولات بعد. امسح أول وصل لك ♥')}</div>`;
}

// ---------- Router ----------
const NEEDS_USER = ['scan', 'checking', 'thanks', 'rejected', 'account'];

async function route() {
  const name = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'home';
  const view = $(`[data-view="${name}"]`) ? name : 'home';

  if (NEEDS_USER.includes(view) && !state.me) {
    state.returnTo = view === 'scan' || view === 'account' ? `#/${view}` : null;
    location.replace('#/login');
    return;
  }
  if ((view === 'login' || view === 'signup') && state.me) { location.replace('#/'); return; }
  if (view === 'checking' && !state.pendingFile) { location.replace('#/scan'); return; }
  if ((view === 'thanks' || view === 'rejected') && !state.result) { location.replace('#/'); return; }

  $$('.view').forEach((v) => v.classList.toggle('on', v.dataset.view === view));
  renderChrome(view);
  window.scrollTo(0, 0);

  if (view === 'home') { renderGoals(); loadProgress().then(renderGoals); }
  if (view === 'impact') { renderImpact(); loadProgress().then(renderImpact); }
  if (view === 'account') renderAccount();
  if (view === 'scan') resetScan();
  if (view === 'checking') runCheck();
  if (view === 'thanks') renderThanks();
  if (view === 'rejected') renderRejected();
}

// ---------- Login / signup ----------
const AUTH_ERRORS = {
  BAD_EMAIL: 'البريد الإلكتروني غير صالح.',
  SHORT_PASSWORD: 'كلمة السر قصيرة: 8 أحرف على الأقل.',
  EMAIL_TAKEN: 'هذا البريد مسجّل من قبل. سجّل الدخول.',
  BAD_LOGIN: 'البريد الإلكتروني أو كلمة السر غير صحيحة.',
  MISMATCH: 'كلمتا السر غير متطابقتين.',
  SERVER_ERROR: 'حدث خطأ. حاول مرة أخرى.',
  NO_BACKEND: 'لا يمكن الاتصال بالخادم الآن. إذا كان الموقع مستضافاً على Netlify، تحقق من عنوان الخادم في frontend/_redirects، أو انتظر دقيقة حتى يستيقظ الخادم ثم أعد المحاولة.',
};

function showFormError(form, code) {
  const box = $('.form-error', form);
  box.hidden = !code;
  box.innerHTML = code ? `${icon('i-info', 14)}${t(AUTH_ERRORS[code] || AUTH_ERRORS.SERVER_ERROR)}` : '';
}

async function afterLogin() {
  await loadMe();
  const to = state.returnTo || '#/';
  state.returnTo = null;
  location.hash = to;
}

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  showFormError(f, null);
  const btn = $('button[type=submit]', f); btn.disabled = true;
  const r = await postJSON('/api/auth/login', { email: f.email.value, password: f.password.value }).catch(() => ({ code: 'SERVER_ERROR' }));
  btn.disabled = false;
  if (!r.ok) return showFormError(f, r.code);
  f.reset();
  afterLogin();
});

$('#form-signup').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  showFormError(f, null);
  if (f.password.value.length < 8) return showFormError(f, 'SHORT_PASSWORD');
  if (f.password.value !== f.password2.value) return showFormError(f, 'MISMATCH');
  const btn = $('button[type=submit]', f); btn.disabled = true;
  const r = await postJSON('/api/auth/signup', { email: f.email.value, password: f.password.value }).catch(() => ({ code: 'SERVER_ERROR' }));
  btn.disabled = false;
  if (!r.ok) return showFormError(f, r.code);
  f.reset();
  afterLogin();
});

$$('[data-eye]').forEach((b) => b.addEventListener('click', () => {
  const input = b.parentElement.querySelector('input');
  input.type = input.type === 'password' ? 'text' : 'password';
  input.classList.add('pw');
}));

$('#btn-logout').addEventListener('click', async () => {
  await postJSON('/api/auth/logout', {});
  state.me = null;
  location.hash = '#/';
});

// ---------- Scan ----------
// On a PC there is usually no camera: say "choose / drop a photo" instead of "take a photo".
const isDesktop = () => window.matchMedia('(min-width: 960px)').matches;

function resetScan() {
  $('#cam-empty-text').textContent = t(isDesktop() ? 'اسحب صورة الوصل وأفلتها هنا، أو اضغط لاختيارها' : 'اضغط هنا لتصوير الوصل');
  $('#cam-zone').htmlFor = isDesktop() ? 'in-gallery' : 'in-camera';
  $('#btn-gallery').hidden = isDesktop();
  state.pendingFile = null;
  $('#cam-preview').hidden = true;
  $('#cam-preview').removeAttribute('src');
  $('#cam-empty').hidden = false;
  $('#cam-line').hidden = true;
  $('#cam-tip').textContent = t('ضع الوصل كاملاً داخل الإطار، مسطّحاً وفي ضوء جيد');
  $('#btn-scan-main span').textContent = t(isDesktop() ? 'اختيار صورة الوصل' : 'التقاط صورة');
  $('#in-camera').value = '';
  $('#in-gallery').value = '';
}

function onPicked(file) {
  if (!file) return;
  state.pendingFile = file;
  const img = $('#cam-preview');
  img.src = URL.createObjectURL(file);
  img.hidden = false;
  $('#cam-empty').hidden = true;
  $('#cam-line').hidden = false;
  $('#cam-tip').textContent = t('هل الوصل واضح؟ اضغط «تحقق من الوصل»، أو اضغط على الصورة لإعادة التصوير');
  $('#btn-scan-main span').textContent = t('تحقق من الوصل');
}
$('#in-camera').addEventListener('change', (e) => onPicked(e.target.files[0]));
$('#in-gallery').addEventListener('change', (e) => onPicked(e.target.files[0]));
const zone = $('#cam-zone');
['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove('drag')));
zone.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'));
  if (file) onPicked(file);
});
$('#btn-scan-main').addEventListener('click', () => {
  if (!state.pendingFile) return $(isDesktop() ? '#in-gallery' : '#in-camera').click();
  location.hash = '#/checking';
});

// Shrink big phone photos before upload (faster, and enough for OCR).
async function shrink(file, maxSide = 2200) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 3e6) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b || file), 'image/jpeg', 0.9));
  } catch {
    return file;
  }
}

// ---------- Checking ----------
const STEPS = [
  { key: 'read', title: 'قراءة الوصل' },
  { key: 'donation', title: 'البحث عن سطر التبرع' },
  { key: 'date', title: 'التحقق من التاريخ' },
  { key: 'unique', title: 'التأكد أن الوصل لم يُستعمل من قبل' },
];
const FAIL_STEP = { NO_BACKEND: 0, NOT_RECEIPT: 0, TOO_BIG: 0, NO_PHOTO: 0, SERVER_ERROR: 0, NO_DONATION: 1, UNREADABLE: 2, DATE_FUTURE: 2, DATE_TOO_OLD: 2, ALREADY_USED: 3 };

function drawSteps(states, notes = {}) {
  $('#chk-steps').innerHTML = STEPS.map((s, i) => {
    const st = states[i];
    const ic = st === 'ok' ? 'i-check' : st === 'bad' ? 'i-x' : st === 'wait' ? 'i-search' : 'i-receipt';
    const n = notes[i] || {};
    return `<div class="step ${st}"><div class="st">${icon(ic, 18)}</div><div><b>${t(s.title)}</b>${n.sub ? `<small class="ltr" style="display:block;text-align:right">${esc(n.sub)}</small>` : ''}</div>${n.val ? `<span class="val ltr">${esc(n.val)}</span>` : ''}</div>`;
  }).join('');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runCheck() {
  const file = state.pendingFile;
  state.pendingFile = null;
  state.result = null;
  $('#chk-spinner').classList.remove('stop');
  $('#chk-title').textContent = t('نقرأ وصلك...');
  drawSteps(['wait', 'todo', 'todo', 'todo']);

  let r;
  try {
    const fd = new FormData();
    fd.append('photo', await shrink(file), 'receipt.jpg');
    r = await api('/api/receipts', { method: 'POST', body: fd });
  } catch {
    r = { ok: false, code: 'SERVER_ERROR' };
  }
  if (r.code === 'LOGIN_REQUIRED') { state.me = null; location.hash = '#/login'; return; }

  const read = r.read || {};
  const notes = {
    1: read.donationCount ? { sub: `${read.donationCount} × DON VOLONTAIRE`, val: `${dt3(read.millimes)} DT` } : {},
    2: read.date ? { sub: `${isoToFr(read.date)} · ${(read.time || '').slice(0, 5)}` } : {},
  };
  const failAt = r.ok ? 99 : (FAIL_STEP[r.code] ?? 0);
  const states = ['todo', 'todo', 'todo', 'todo'];
  for (let i = 0; i < 4; i++) {
    states[i] = i < failAt ? 'ok' : i === failAt ? 'bad' : 'todo';
    if (i + 1 < 4 && i < failAt) states[i + 1] = 'wait';
    drawSteps(states, notes);
    if (i >= failAt) break;
    await sleep(450);
  }
  $('#chk-spinner').classList.add('stop');
  $('#chk-title').textContent = t(r.ok ? 'تم! ♥' : 'لم نتمكن من قبول الوصل');
  await sleep(700);

  state.result = r;
  if (r.ok) {
    await loadMe();
    state.progress = r.after;
    location.hash = '#/thanks';
  } else {
    location.hash = '#/rejected';
  }
}

// ---------- Thank you ----------
function confetti() {
  const box = $('#confetti');
  const colors = ['var(--rose)', 'var(--cyan)', 'var(--navy)', 'var(--rose)', 'var(--ink)', '#ff8da0'];
  box.innerHTML = Array.from({ length: 36 }, (_, i) =>
    `<i style="left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.8}s;transform:rotate(${Math.random() * 180}deg)"></i>`).join('');
}

function renderThanks() {
  const r = state.result;
  const millimes = r.read.millimes;
  const n = Math.floor(millimes / 1000);
  $('#ty-amount').textContent = dt(millimes);
  $('#ty-title').textContent = t(n >= 5 ? 'شكراً لكرمك الكبير!' : n >= 2 ? 'شكراً من القلب!' : 'شكراً لك!');

  const yours = n === 1 ? (FRENCH ? 'Votre dinar' : 'دينارك') : dinars(n);
  const line = n >= 5
    ? t('{line} لطفل في قرى س و س 📚', { line: `${dinars(n)} = ${books(Math.floor(n / 5))}` })
    : t('{line} في محفظة طفل ✏️', { line: `${yours} = ${pens(n)}` });
  const moved = r.after.goals.find((g, i) => g.filledDT > r.before.goals[i].filledDT);
  const sub = moved ? t('هدف «{title}» أصبح {value} بفضلك', { title: t(moved.title), value: goalSub(moved) }) : '';
  $('#ty-msg').innerHTML = `${esc(line)}<br><span class="ltr">${esc(sub)}</span><br><span>${t('(مقابل تقريبي، أسعار تجريبية)')}</span>`;

  const goals = $('#ty-goals');
  goals.innerHTML = goalCards(r.after, r.before);
  animateBars(goals);
  if (window.renderKidThanks) window.renderKidThanks($('#ty-kid'), millimes);

  const pc = $('#ty-personal');
  const p = r.personal || {};
  if (p.after) {
    pc.innerHTML = `<div class="row"><h3>${t('هدفي الشخصي')}</h3><span class="chip demo-c">${t('أسعار تجريبية')}</span></div>` +
      (p.reached ? `<div class="pg-reached"><b>${t('🎉 مبروك! حققت هدفك')}</b>${esc(t(p.after.title))}</div>` : '') +
      pgActive(p.after, p.before) +
      (p.reached ? `<div class="pg-actions"><a class="main" href="#/account">${t('اختر هدفاً جديداً')}</a></div>` : '');
    animatePersonal(pc);
  } else {
    pc.innerHTML = `<div class="row"><h3>${t('هدفي الشخصي')}</h3></div><p class="pg-hint">${t('ما عندكش هدف شخصي توّا. اختار هدف وتابع كيفاش وصولك تقرّبك منه ♥')}</p>
      <div class="pg-actions"><a class="main" href="#/account">${t('اختر هدفي')}</a></div>`;
  }
  confetti();
}

$('#btn-share').addEventListener('click', async () => {
  const r = state.result;
  const text = t('تبرعت بـ {amount} د.ت لأطفال قرى الأطفال س و س عبر عملية الدينار ♥ فليس مع فليس يولي قديس', { amount: dt3(r.read.millimes) });
  try {
    if (navigator.share) await navigator.share({ title: 'SOS Merci', text, url: location.origin });
    else { await navigator.clipboard.writeText(`${text} ${location.origin}`); toast(t('تم نسخ الرسالة ♥')); }
  } catch { /* user closed the share sheet */ }
});

// ---------- Rejected ----------
function renderRejected() {
  const r = state.result;
  const read = r.read || {};
  const when = r.scannedAt ? parseUTC(r.scannedAt) : null;
  const M = {
    ALREADY_USED: ['i-repeat', 'هذا الوصل استُعمل من قبل',
      when ? t(r.byYou ? 'لقد مسحت هذا الوصل يوم {date} على الساعة {time}. كل وصل يُحتسب مرة واحدة فقط.' : 'تم مسح هذا الوصل يوم {date} على الساعة {time}. كل وصل يُحتسب مرة واحدة فقط.', { date: fmtDate(when), time: fmtTime(when) }) : 'كل وصل يُحتسب مرة واحدة فقط.', 'تبرعك محسوب بالفعل في أهدافنا.'],
    DATE_TOO_OLD: ['i-cal', 'تاريخ الوصل قديم', t('هذا الوصل بتاريخ {date}. نقبل فقط الوصولات التي لا يتجاوز عمرها 30 يوماً.', { date: isoToFr(read.date) }), ''],
    DATE_FUTURE: ['i-cal', 'تاريخ الوصل غير صالح', t('التاريخ المقروء ({date}) في المستقبل. أعد التصوير بوضوح.', { date: isoToFr(read.date) }), ''],
    NO_DONATION: ['i-search', 'لم نجد تبرعاً في هذا الوصل', 'لا يوجد سطر «DON VOLONTAIRE». في المرة القادمة، اطلب من أمين الصندوق إضافة دينار ♥', null],
    UNREADABLE: ['i-cam', 'الصورة غير واضحة', 'لم نتمكن من قراءة تاريخ وساعة الوصل. أعد التصوير في مكان مضيء، والوصل مسطّح وكامل داخل الإطار.', ''],
    NOT_RECEIPT: ['i-receipt', 'هذا ليس وصل شراء', 'لم نجد في الصورة وصلاً من مساحة تجارية. جرّب صورة أوضح للوصل كاملاً.', null],
    TOO_BIG: ['i-cam', 'الصورة كبيرة جداً', 'اختر صورة أصغر من 8 ميغابايت.', null],
  };
  M.NO_BACKEND = ['i-info', 'لا يمكن الاتصال بالخادم', 'الخادم غير متاح الآن (ربما في وضع السكون). انتظر دقيقة ثم أعد المحاولة.', null];
  const [ic, title, text, thanks] = M[r.code] || ['i-info', 'حدث خطأ', 'لم نتمكن من التحقق من الوصل الآن. حاول مرة أخرى بعد قليل.', null];
  $('#rj-icon').innerHTML = icon(ic, 46);
  $('#rj-title').textContent = t(title);
  $('#rj-text').textContent = t(text);
  const box = $('#rj-thanks');
  box.hidden = thanks === null;
  box.innerHTML = `${t('شكراً لك على كل حال')} <span style="color:var(--rose)">♥</span>${thanks ? `<br><span>${esc(t(thanks))}</span>` : ''}`;
}

// ---------- Start ----------
window.I18N && window.I18N.translatePage();
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-lang-toggle]')) window.I18N.setLang(FRENCH ? 'ar' : 'fr');
});
window.addEventListener('hashchange', route);
Promise.all([loadMe(), loadProgress()]).finally(route);

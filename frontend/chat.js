// "عم خميس" (3am Khmayes): chat window. Answers come from the backend (/api/chat): any question,
// with SOS Villages d'Enfants as the specialty; facts about SOS Tunisia come from sosve.tn (cited).
'use strict';
(function () {
  const API = String(window.SOS_API_BASE || '').replace(/\/$/, '');
  const LANG = (window.I18N && window.I18N.lang) || 'ar';
  const t = window.t || ((s) => s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Drawing of 3am Khmayes: kind uncle with a red chechia and a white moustache.
  const FACE = `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="36" r="22" fill="#E9B98F"/>
    <circle cx="11" cy="37" r="4.5" fill="#E9B98F"/><circle cx="53" cy="37" r="4.5" fill="#E9B98F"/>
    <path d="M14 22 Q14 6 32 6 Q50 6 50 22 Z" fill="#C82A45"/>
    <rect x="13" y="19" width="38" height="6" rx="3" fill="#a51f36"/>
    <path d="M32 6 Q40 2 44 9" stroke="#232323" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M18 29 Q24 26 28 29" stroke="#f4f4f4" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M36 29 Q40 26 46 29" stroke="#f4f4f4" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="24" cy="34" r="2.6" fill="#232323"/><circle cx="40" cy="34" r="2.6" fill="#232323"/>
    <circle cx="20" cy="42" r="3.5" fill="#ff8da0" opacity=".5"/><circle cx="44" cy="42" r="3.5" fill="#ff8da0" opacity=".5"/>
    <path d="M20 45 Q26 40 32 44 Q38 40 44 45 Q38 49 32 46 Q26 49 20 45Z" fill="#f4f4f4"/>
    <path d="M27 50 Q32 53 37 50" stroke="#8e1c30" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`;

  const SUGGESTIONS = LANG === 'fr'
    ? ['C\'est quoi les Villages d\'Enfants SOS ?', 'C\'est quoi l\'opération 1 dinar ?', 'Comment aider l\'association ?', 'Comment aider mon enfant à réviser ?']
    : ['شنوة قرى الأطفال س و س؟', 'شنية عملية الدينار في الكاسة؟', 'كيفاش نجم نعاون الجمعية؟', 'كيفاش نعاون صغيري يراجع؟'];
  const history = []; // [{role, content}] sent back for follow-up questions
  let busy = false;

  const root = document.createElement('div');
  root.className = 'kh';
  root.innerHTML = `
    <button class="kh-fab" type="button" aria-expanded="false" aria-controls="kh-panel">
      <span class="kh-fab-face">${FACE}</span><span class="kh-fab-label">${t('اسأل عم خميس')}</span>
    </button>
    <section class="kh-panel" id="kh-panel" role="dialog" aria-label="${t('عم خميس')}" hidden>
      <header class="kh-head">
        <span class="kh-avatar">${FACE}</span>
        <div><b>${t('عم خميس')}</b><small>${t('يجاوبك على كل أسئلتك، وخاصة على قرى الأطفال س و س')}</small></div>
        <button class="kh-close" type="button" aria-label="${t('إغلاق')}">×</button>
      </header>
      <div class="kh-log" aria-live="polite"></div>
      <div class="kh-sugg"></div>
      <form class="kh-form">
        <input type="text" maxlength="600" placeholder="${t('اكتب سؤالك…')}" aria-label="${t('سؤالك')}" autocomplete="off">
        <button type="submit" aria-label="${t('إرسال')}"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 12 21 4l-6 17-3-7-9-2z" fill="currentColor"/></svg></button>
      </form>
      <p class="kh-note">${t('عم خميس شخصية افتراضية في نموذج هاكاثون. يجاوب على كل الأسئلة، ومعلوماته على الجمعية تجي من sosve.tn. للمعلومة الأكيدة:')} <a href="https://www.sosve.tn" target="_blank" rel="noopener">sosve.tn</a></p>
    </section>`;
  document.body.appendChild(root);

  const fab = root.querySelector('.kh-fab');
  const panel = root.querySelector('.kh-panel');
  const log = root.querySelector('.kh-log');
  const sugg = root.querySelector('.kh-sugg');
  const form = root.querySelector('.kh-form');
  const input = form.querySelector('input');

  function addMsg(role, html) {
    const el = document.createElement('div');
    el.className = `kh-msg ${role}`;
    el.innerHTML = role === 'bot' ? `<span class="kh-mini">${FACE}</span><div class="kh-bubble">${html}</div>` : `<div class="kh-bubble">${html}</div>`;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  // Bot text: escape, keep line breaks, turn [n] into links to the cited sosve.tn page.
  function renderAnswer(text, sources, mode) {
    const byN = new Map((sources || []).map((s) => [s.n, s]));
    let html = esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\[(\d{1,2})\]/g, (m, n) => {
        const s = byN.get(Number(n));
        return s ? `<a class="kh-cite" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${n}</a>` : '';
      })
      .replace(/\n/g, '<br>');
    if (sources && sources.length) {
      html += `<div class="kh-src"><span>${t('المصادر من sosve.tn:')}</span>${sources
        .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener"><i>${s.n}</i>${esc(s.title || s.url)}</a>`)
        .join('')}</div>`;
    }
    if (mode === 'search') html += `<div class="kh-mode">${t('نص منقول مباشرة من الموقع')}</div>`;
    return html;
  }

  function showSuggestions() {
    sugg.innerHTML = SUGGESTIONS.map((q) => `<button type="button">${esc(q)}</button>`).join('');
  }

  function open() {
    panel.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    root.classList.add('open');
    if (!log.children.length) {
      addMsg('bot', t('عسلامة! أنا <b>عم خميس</b> 👴<br>اسألني على أي حاجة، وخاصة على قرى الأطفال س و س تونس ♥'));
      showSuggestions();
    }
    setTimeout(() => input.focus(), 50);
  }
  function close() {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    root.classList.remove('open');
    fab.focus();
  }

  async function send(question) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;
    sugg.innerHTML = '';
    addMsg('me', esc(question));
    input.value = '';
    const typing = addMsg('bot', '<span class="kh-dots"><i></i><i></i><i></i></span>');
    let reply;
    try {
      const res = await fetch(`${API}/api/chat`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question, history, lang: LANG }),
      });
      reply = await res.json();
    } catch {
      reply = { ok: false, code: 'NO_BACKEND' };
    }
    typing.remove();
    if (reply.ok) {
      addMsg('bot', renderAnswer(reply.answer, reply.sources, reply.mode));
      history.push({ role: 'user', content: question }, { role: 'assistant', content: reply.answer });
      if (history.length > 12) history.splice(0, history.length - 12);
    } else if (reply.code === 'TOO_MANY_QUESTIONS') {
      addMsg('bot', t('برشا أسئلة في وقت قصير 😅 ارتاح شوية وارجعلي بعد دقائق.'));
    } else {
      addMsg('bot', t('سامحني، ما نجمتش نوصل للخادم توّا. عاود بعد دقيقة.'));
    }
    busy = false;
    input.focus();
  }

  fab.addEventListener('click', () => (panel.hidden ? open() : close()));
  root.querySelector('.kh-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) close(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
  sugg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(b.textContent); });

  // Hide the button while a receipt is being checked, so it never covers the steps.
  function onRoute() { root.hidden = /^#\/checking/.test(location.hash); }
  window.addEventListener('hashchange', onRoute);
  onRoute();
})();

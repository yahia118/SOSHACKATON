// Talking-child thank-you: picks a school supply from the confirmed amount and a random child.
(function () {
  // Prices in TND (demo). Ordered from most to least valuable; first affordable wins.
  const SUPPLIES = [
    { id: 'bag', min: 35, ar: 'cartable جديد', fr: 'un nouveau cartable', icon: 'bag' },
    { id: 'case', min: 20, ar: 'تروسة (trousse) جديدة', fr: 'une nouvelle trousse', icon: 'case' },
    { id: 'notebooks', min: 10, ar: 'كراسات جداد', fr: 'de nouveaux cahiers', icon: 'notebooks' },
    { id: 'pens', min: 0, ar: 'أقلام جداد', fr: 'de nouveaux stylos', icon: 'pens' },
  ];
  function pickSupply(tnd) { return SUPPLIES.find((s) => tnd >= s.min) || SUPPLIES[SUPPLIES.length - 1]; }

  const KIDS = [
    { name: 'Youssef', ar: 'يوسف', skin: '#F2C29B', hair: '#3B2416', shirt: '#00AEEF', style: 'short' },
    { name: 'Karim', ar: 'كريم', skin: '#D9A07A', hair: '#1E1410', shirt: '#C82A45', style: 'curly' },
    { name: 'Mohamed', ar: 'محمد', skin: '#E8B48E', hair: '#2A1A10', shirt: '#2BB673', style: 'cap' },
    { name: 'Iyed', ar: 'إياد', skin: '#F5CDA8', hair: '#6B3E1F', shirt: '#F5A623', style: 'spiky' },
    { name: 'Ali', ar: 'علي', skin: '#C98E66', hair: '#121212', shirt: '#0E0868', style: 'side' },
  ];

  const LINES = [
    (k, s) => `عسلامة! أنا ${k.ar} ❤️ بفضلك توّا عندي ${s.ar}! يعطيك الصحة، فرحتني برشا!`,
    (k, s) => `أنا ${k.ar}! شوف، توّا عندي ${s.ar}! ربي يفرّحك كيما فرّحتني!`,
    (k, s) => `يعطيك الصحة! أنا ${k.ar}، بفضلك توّا عندي ${s.ar} باش نقرا وننجح!`,
    (k, s) => `يا سلام! أنا ${k.ar} 😄 ${s.ar} هاذي ليّا؟ مرسي برشا، ربي يخليك!`,
    (k, s) => `أهلا! أنا ${k.ar}، باش نمشي للمدرسة فرحان بـ ${s.ar}. ربي يجازيك بالخير ❤️`,
  ];
  const LINES_FR = [
    (k, s) => `Coucou ! Moi c'est ${k.name} ❤️ Grâce à toi, j'ai ${s.fr} ! Merci, tu me rends trop content !`,
    (k, s) => `Je suis ${k.name} ! Regarde, j'ai ${s.fr} ! Merci du fond du cœur !`,
    (k, s) => `Merci ! Moi c'est ${k.name}, grâce à toi j'ai ${s.fr} pour bien travailler à l'école !`,
    (k, s) => `Waouh ! Moi c'est ${k.name} 😄 ${s.fr}, c'est pour moi ? Merci beaucoup !`,
    (k, s) => `Bonjour ! Je suis ${k.name}, je vais à l'école tout content avec ${s.fr}. Merci ❤️`,
  ];

  function hairSvg(k) {
    const h = k.hair;
    switch (k.style) {
      case 'curly': return `<g fill="${h}">${[70,82,95,108,121,132].map((x,i)=>`<circle cx="${x}" cy="${52+(i%2)*4}" r="11"/>`).join('')}</g>`;
      case 'cap': return `<path d="M62 62 Q100 22 138 62 Z" fill="#2BB673"/><rect x="96" y="56" width="52" height="8" rx="4" fill="#1d8a55"/>`;
      case 'spiky': return `<path d="M64 66 L70 42 L80 56 L88 36 L98 54 L108 34 L116 54 L126 40 L132 58 L136 66 Q100 50 64 66Z" fill="${h}"/>`;
      case 'side': return `<path d="M62 70 Q64 38 100 38 Q138 38 138 68 Q120 50 86 56 Q72 58 62 70Z" fill="${h}"/>`;
      default: return `<path d="M62 68 Q62 36 100 36 Q138 36 138 68 Q100 52 62 68Z" fill="${h}"/>`;
    }
  }

  function supplySvg(s) {
    switch (s.icon) {
      case 'bag': return `<g><rect x="-26" y="-22" width="52" height="50" rx="10" fill="#C82A45"/><path d="M-12 -22 Q0 -40 12 -22" stroke="#8e1c30" stroke-width="5" fill="none"/><rect x="-18" y="2" width="36" height="18" rx="5" fill="#ff8da0"/><rect x="-4" y="-2" width="8" height="8" rx="2" fill="#FFD84D"/></g>`;
      case 'case': return `<g><rect x="-30" y="-12" width="60" height="26" rx="12" fill="#7B61FF"/><rect x="-30" y="-2" width="60" height="4" fill="#5a43d6"/><circle cx="22" cy="0" r="3" fill="#FFD84D"/><rect x="-22" y="-20" width="5" height="12" fill="#FFD84D"/><rect x="-14" y="-22" width="5" height="14" fill="#00AEEF"/></g>`;
      case 'notebooks': return `<g><rect x="-22" y="-26" width="40" height="50" rx="4" fill="#00AEEF" transform="rotate(-8)"/><rect x="-18" y="-24" width="40" height="50" rx="4" fill="#FFD84D"/><rect x="-18" y="-24" width="6" height="50" fill="#e0b92e"/><rect x="-6" y="-12" width="22" height="4" rx="2" fill="#fff"/><rect x="-6" y="-4" width="16" height="4" rx="2" fill="#fff"/></g>`;
      default: return `<g>${['#C82A45','#00AEEF','#2BB673'].map((c,i)=>`<g transform="rotate(${-20+i*20})"><rect x="-4" y="-34" width="8" height="52" rx="2" fill="${c}"/><path d="M-4 18 L0 28 L4 18Z" fill="#F2C29B"/><path d="M-1.4 24 L0 28 L1.4 24Z" fill="#232323"/></g>`).join('')}</g>`;
    }
  }

  function kidSvg(k, s) {
    return `<svg class="kid-svg" viewBox="0 0 200 230" role="img" aria-label="${window.I18N && window.I18N.lang === 'fr' ? k.name : k.ar}">
      <ellipse cx="100" cy="222" rx="54" ry="7" fill="rgba(0,0,0,.08)"/>
      <path d="M58 220 Q56 150 100 146 Q144 150 142 220Z" fill="${k.shirt}"/>
      <g class="kid-wave"><path d="M140 160 Q168 140 172 104" stroke="${k.shirt}" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="173" cy="98" r="11" fill="${k.skin}"/></g>
      <path d="M60 162 Q44 180 70 192" stroke="${k.shirt}" stroke-width="16" stroke-linecap="round" fill="none"/>
      <rect x="90" y="132" width="20" height="18" rx="6" fill="${k.skin}"/>
      <circle cx="100" cy="88" r="40" fill="${k.skin}"/>
      <circle cx="60" cy="90" r="8" fill="${k.skin}"/><circle cx="140" cy="90" r="8" fill="${k.skin}"/>
      ${hairSvg(k)}
      <g class="kid-eyes"><ellipse cx="86" cy="88" rx="4.5" ry="5.5" fill="#232323"/><ellipse cx="114" cy="88" rx="4.5" ry="5.5" fill="#232323"/><circle cx="87.5" cy="86" r="1.5" fill="#fff"/><circle cx="115.5" cy="86" r="1.5" fill="#fff"/></g>
      <circle cx="76" cy="102" r="6" fill="#ff8da0" opacity=".55"/><circle cx="124" cy="102" r="6" fill="#ff8da0" opacity=".55"/>
      <path d="M86 104 Q100 120 114 104 Q100 110 86 104Z" fill="#8e1c30"/>
      <g class="kid-item"><g transform="translate(76 186)">${supplySvg(s)}</g></g>
      <circle cx="70" cy="192" r="10" fill="${k.skin}"/>
    </svg>`;
  }

  window.renderKidThanks = function (box, millimes) {
    const tnd = Math.floor(millimes / 1000);
    const supply = pickSupply(tnd);
    const kid = KIDS[Math.floor(Math.random() * KIDS.length)];
    const fr = window.I18N && window.I18N.lang === 'fr';
    const lines = fr ? LINES_FR : LINES;
    const line = lines[Math.floor(Math.random() * lines.length)](kid, supply);
    box.innerHTML = `<div class="kid-bubble" dir="${fr ? 'ltr' : 'rtl'}">${line}</div><div class="kid-fig">${kidSvg(kid, supply)}</div>`;
    box.dataset.kid = kid.name; box.dataset.supply = supply.id;
  };
  window.__kidPickSupply = pickSupply;
})();

// Arabic / French. Arabic is the default (right-to-left); French switches the page to left-to-right.
// The choice is kept in the browser (and can be forced with ?lang=fr or ?lang=ar in the address).
//
// How it works: the page is written in Arabic. In French, every text of the page and every text
// built by the scripts (through t()) is looked up in FR below, the Arabic sentence being the key.
// t('… {n} …', { n: 3 }) also fills in values.
'use strict';
(function () {
  let lang = 'ar';
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'fr' || q === 'ar') localStorage.setItem('sos-lang', q);
    lang = localStorage.getItem('sos-lang') === 'fr' ? 'fr' : 'ar';
  } catch { /* storage blocked: stay in Arabic */ }

  const FR = {
    // ---------- head / header / footer ----------
    'SOS Merci – شكراً على دينارك': 'SOS Merci – Merci pour votre dinar',
    'نموذج هاكاثون: امسح وصل شرائك واكتشف ماذا أصبح دينارك لأطفال قرى الأطفال س و س. ليس الموقع الرسمي.': 'Prototype de hackathon : scannez votre ticket et découvrez ce que votre dinar est devenu pour les enfants des Villages d\'Enfants SOS. Ce n\'est pas le site officiel.',
    'الرئيسية': 'Accueil',
    'القائمة': 'Menu',
    'نموذج هاكاثون SOS SUP\'COM – ليس الموقع الرسمي': 'Prototype hackathon SOS SUP\'COM – pas le site officiel',
    'نموذج أولي لهاكاثون «Code for a Cause» (SOS SUP\'COM) – ليس الموقع الرسمي لقرى الأطفال س و س. الأرقام غير الحقيقية معلّمة «بيانات تجريبية».': 'Prototype du hackathon « Code for a Cause » (SOS SUP\'COM) – ce n\'est pas le site officiel des Villages d\'Enfants SOS. Les chiffres non réels sont marqués « données de démo ».',
    'أثرنا': 'Notre impact',
    'عملية الدينار': 'Opération 1 dinar',
    'الدينار': '1 dinar',
    'حسابي': 'Mon compte',
    'امسح وصلك': 'Scanner mon ticket',
    'امسح': 'Scanner',
    'دخول': 'Connexion',
    'تسجيل الدخول': 'Se connecter',

    // ---------- home ----------
    'عملية «تبرع بدينار» في الكاسة': 'Opération « 1 dinar » à la caisse',
    'دينارك ...': 'Votre dinar…',
    'يساهم في قرايتهم': 'les aide à étudier',
    'تبرعت بدينار عند الدفع؟ اكتشف ماذا أصبح دينارك.': 'Vous avez donné un dinar à la caisse ? Découvrez ce qu\'il est devenu.',
    '«أكثر من 60 ألف طفل يواجهون خطر الانقطاع عن الدراسة سنويا» – sosve.tn': '« Plus de 60 000 enfants risquent chaque année d\'abandonner l\'école » – sosve.tn',
    '«فليس مع فليس يولي قديس»': '« Petit à petit, l\'oiseau fait son nid »',
    'مسح الوصل للأعضاء فقط': 'Scan réservé aux membres',
    'سجّل الدخول لتمسح وصلك، وتختار هدفك الشخصي وتتابع تقدّمك نحوه.': 'Connectez-vous pour scanner votre ticket, choisir votre objectif personnel et suivre vos progrès.',
    'ليس لديك حساب؟ أنشئ حساباً': 'Pas de compte ? Créez-en un',
    'مرحباً بعودتك ♥': 'Bon retour parmi nous ♥',
    'د.ت': 'DT',
    'مجموع تبرعاتك': 'Total de vos dons',
    'وصولات': 'Tickets',
    'امسح وصلاً جديداً': 'Scanner un nouveau ticket',
    'هدفي الشخصي': 'Mon objectif personnel',
    'أسعار تجريبية': 'Prix de démo',
    'أهدافنا معاً': 'Nos objectifs ensemble',
    'بيانات تجريبية': 'Données de démo',
    'مجموع تبرعات الجميع يفتح الأهداف واحداً بعد الآخر: 100 000 قلم، ثم 100 000 كتاب، ثم 10 حافلات.': 'Les dons de tous débloquent les objectifs l\'un après l\'autre : 100 000 stylos, puis 100 000 livres, puis 10 bus.',
    'تتسوّق': 'Vous faites vos courses',
    'في مساحة تجارية شريكة': 'dans un supermarché partenaire',
    'تضيف ديناراً': 'Vous ajoutez un dinar',
    '«Don volontaire SOS» على وصلك': '« Don volontaire SOS » sur votre ticket',
    'تمسح وصلك': 'Vous scannez votre ticket',
    'نتحقق من التبرع والتاريخ': 'nous vérifions le don et la date',
    'نقول لك شكراً': 'Nous vous disons merci',
    'ونريك أثر دينارك': 'et vous montrons l\'impact de votre dinar',

    // ---------- login / signup ----------
    'سجّل الدخول لتمسح وصولك، وتتابع كيف تصبح دنانيرك أقلاماً وكتباً وحافلة لأطفال قرى س و س.': 'Connectez-vous pour scanner vos tickets et voir vos dinars devenir des stylos, des livres et un bus pour les enfants des Villages SOS.',
    'انضم إلى عائلة س و س': 'Rejoignez la famille SOS',
    'انضم إلى': 'Rejoignez',
    'عائلة س و س': 'la famille SOS',
    'تابع تبرعاتك وأثرها على الأطفال': 'Suivez vos dons et leur impact sur les enfants',
    'إنشاء حساب': 'Créer un compte',
    'البريد الإلكتروني': 'E-mail',
    'كلمة السر': 'Mot de passe',
    'إظهار كلمة السر': 'Afficher le mot de passe',
    'نحفظ فقط بريدك الإلكتروني ومبالغ تبرعاتك. لا صور للوصل ولا أي بيانات دفع.': 'Nous gardons seulement votre e-mail et le montant de vos dons. Aucune photo de ticket, aucune donnée de paiement.',
    'حساب في 10 ثوانٍ: بريد وكلمة سر فقط. بعدها تمسح وصولك وترى أثر كل دينار.': 'Un compte en 10 secondes : un e-mail et un mot de passe. Ensuite, scannez vos tickets et voyez l\'impact de chaque dinar.',
    'حساب في 10 ثوانٍ: بريد وكلمة سر فقط': 'Un compte en 10 secondes : e-mail et mot de passe',
    '(8 أحرف على الأقل)': '(8 caractères minimum)',
    'تأكيد كلمة السر': 'Confirmer le mot de passe',
    'إنشاء حسابي': 'Créer mon compte',
    'البريد الإلكتروني غير صالح.': 'Adresse e-mail invalide.',
    'كلمة السر قصيرة: 8 أحرف على الأقل.': 'Mot de passe trop court : 8 caractères minimum.',
    'هذا البريد مسجّل من قبل. سجّل الدخول.': 'Cet e-mail a déjà un compte. Connectez-vous.',
    'البريد الإلكتروني أو كلمة السر غير صحيحة.': 'E-mail ou mot de passe incorrect.',
    'كلمتا السر غير متطابقتين.': 'Les deux mots de passe ne sont pas identiques.',
    'حدث خطأ. حاول مرة أخرى.': 'Une erreur est survenue. Réessayez.',
    'لا يمكن الاتصال بالخادم الآن. إذا كان الموقع مستضافاً على Netlify، تحقق من عنوان الخادم في frontend/_redirects، أو انتظر دقيقة حتى يستيقظ الخادم ثم أعد المحاولة.': 'Impossible de joindre le serveur. Si le site est sur Netlify, vérifiez l\'adresse du serveur dans frontend/_redirects, ou attendez une minute qu\'il se réveille et réessayez.',

    // ---------- scan ----------
    'رجوع': 'Retour',
    'فليس مع فليس يولي قديس': 'Petit à petit, l\'oiseau fait son nid',
    'كل دينار مع دنانير الآخرين يصبح أقلاماً وكتباً وحافلة': 'Chaque dinar, avec ceux des autres, devient stylos, livres et bus',
    'صورة الوصل': 'Photo du ticket',
    'اضغط هنا لتصوير الوصل': 'Touchez ici pour photographier le ticket',
    'اسحب صورة الوصل وأفلتها هنا، أو اضغط لاختيارها': 'Glissez la photo du ticket ici, ou cliquez pour la choisir',
    'ضع الوصل كاملاً داخل الإطار، مسطّحاً وفي ضوء جيد': 'Ticket entier dans le cadre, bien à plat et bien éclairé',
    'الوصل كامل، من الاسم إلى التاريخ': 'Le ticket entier, du nom du magasin jusqu\'à la date',
    'مسطّح وفي ضوء جيد، بدون ظل': 'À plat et bien éclairé, sans ombre',
    'سطر «DON VOLONTAIRE» والتاريخ واضحان': 'La ligne « DON VOLONTAIRE » et la date sont lisibles',
    'وصل لا يتجاوز عمره 30 يوماً': 'Un ticket de moins de 30 jours',
    'التقاط صورة': 'Prendre une photo',
    'اختيار صورة الوصل': 'Choisir la photo du ticket',
    'اختيار صورة من المعرض': 'Choisir dans la galerie',
    'هل الوصل واضح؟ اضغط «تحقق من الوصل»، أو اضغط على الصورة لإعادة التصوير': 'Le ticket est lisible ? Cliquez « Vérifier le ticket », ou touchez la photo pour recommencer',
    'تحقق من الوصل': 'Vérifier le ticket',

    // ---------- checking ----------
    'نقرأ وصلك...': 'Nous lisons votre ticket…',
    'لحظات فقط': 'Quelques secondes',
    'قراءة الوصل': 'Lecture du ticket',
    'البحث عن سطر التبرع': 'Recherche de la ligne de don',
    'التحقق من التاريخ': 'Vérification de la date',
    'التأكد أن الوصل لم يُستعمل من قبل': 'Le ticket n\'a pas déjà été utilisé',
    'تم! ♥': 'C\'est fait ! ♥',
    'لم نتمكن من قبول الوصل': 'Nous n\'avons pas pu accepter le ticket',

    // ---------- thank you ----------
    'شكراً من القلب!': 'Merci du fond du cœur !',
    'شكراً لكرمك الكبير!': 'Merci pour votre grande générosité !',
    'شكراً لك!': 'Merci à vous !',
    'لقد تبرعت بـ': 'Vous avez donné',
    'شارك بطاقة الشكر': 'Partager la carte de remerciement',
    'العودة إلى الرئيسية': 'Retour à l\'accueil',
    '{line} في محفظة طفل ✏️': '{line} dans le cartable d\'un enfant ✏️',
    '{line} لطفل في قرى س و س 📚': '{line} pour un enfant des Villages SOS 📚',
    'هدف «{title}» أصبح {value} بفضلك': 'Objectif « {title} » : {value} grâce à vous',
    '(مقابل تقريبي، أسعار تجريبية)': '(équivalent approximatif, prix de démo)',
    '♥ منك': '♥ grâce à vous',
    '✓ تم': '✓ atteint',
    '🎉 مبروك! حققت هدفك': '🎉 Bravo ! Objectif atteint',
    'اختر هدفاً جديداً': 'Choisir un nouvel objectif',
    'ما عندكش هدف شخصي توّا. اختار هدف وتابع كيفاش وصولك تقرّبك منه ♥': 'Vous n\'avez pas encore d\'objectif personnel. Choisissez-en un et voyez vos tickets vous en rapprocher ♥',
    'اختر هدفي': 'Choisir mon objectif',
    'تبرعت بـ {amount} د.ت لأطفال قرى الأطفال س و س عبر عملية الدينار ♥ فليس مع فليس يولي قديس': 'J\'ai donné {amount} DT aux enfants des Villages d\'Enfants SOS grâce à l\'opération 1 dinar ♥ Petit à petit, l\'oiseau fait son nid',
    'تم نسخ الرسالة ♥': 'Message copié ♥',

    // ---------- refused ----------
    'شكراً لك على كل حال': 'Merci quand même',
    'امسح وصلاً آخر': 'Scanner un autre ticket',
    'هذا الوصل استُعمل من قبل': 'Ce ticket a déjà été utilisé',
    'لقد مسحت هذا الوصل يوم {date} على الساعة {time}. كل وصل يُحتسب مرة واحدة فقط.': 'Vous avez scanné ce ticket le {date} à {time}. Chaque ticket ne compte qu\'une fois.',
    'تم مسح هذا الوصل يوم {date} على الساعة {time}. كل وصل يُحتسب مرة واحدة فقط.': 'Ce ticket a été scanné le {date} à {time}. Chaque ticket ne compte qu\'une fois.',
    'كل وصل يُحتسب مرة واحدة فقط.': 'Chaque ticket ne compte qu\'une fois.',
    'تبرعك محسوب بالفعل في أهدافنا.': 'Votre don est déjà compté dans nos objectifs.',
    'تاريخ الوصل قديم': 'Ticket trop ancien',
    'هذا الوصل بتاريخ {date}. نقبل فقط الوصولات التي لا يتجاوز عمرها 30 يوماً.': 'Ce ticket date du {date}. Nous acceptons seulement les tickets de moins de 30 jours.',
    'تاريخ الوصل غير صالح': 'Date du ticket invalide',
    'التاريخ المقروء ({date}) في المستقبل. أعد التصوير بوضوح.': 'La date lue ({date}) est dans le futur. Reprenez une photo plus nette.',
    'لم نجد تبرعاً في هذا الوصل': 'Aucun don trouvé sur ce ticket',
    'لا يوجد سطر «DON VOLONTAIRE». في المرة القادمة، اطلب من أمين الصندوق إضافة دينار ♥': 'Pas de ligne « DON VOLONTAIRE ». La prochaine fois, demandez au caissier d\'ajouter un dinar ♥',
    'الصورة غير واضحة': 'Photo illisible',
    'لم نتمكن من قراءة تاريخ وساعة الوصل. أعد التصوير في مكان مضيء، والوصل مسطّح وكامل داخل الإطار.': 'Impossible de lire la date et l\'heure du ticket. Reprenez la photo dans un endroit éclairé, ticket à plat et entier dans le cadre.',
    'هذا ليس وصل شراء': 'Ce n\'est pas un ticket de caisse',
    'لم نجد في الصورة وصلاً من مساحة تجارية. جرّب صورة أوضح للوصل كاملاً.': 'Nous n\'avons pas trouvé de ticket de supermarché sur la photo. Essayez une photo plus nette du ticket entier.',
    'الصورة كبيرة جداً': 'Photo trop lourde',
    'اختر صورة أصغر من 8 ميغابايت.': 'Choisissez une photo de moins de 8 Mo.',
    'لا يمكن الاتصال بالخادم': 'Serveur injoignable',
    'الخادم غير متاح الآن (ربما في وضع السكون). انتظر دقيقة ثم أعد المحاولة.': 'Le serveur n\'est pas disponible (il est peut-être en veille). Attendez une minute et réessayez.',
    'حدث خطأ': 'Une erreur est survenue',
    'لم نتمكن من التحقق من الوصل الآن. حاول مرة أخرى بعد قليل.': 'Impossible de vérifier le ticket pour le moment. Réessayez dans un instant.',

    // ---------- impact ----------
    'أثرنا معاً': 'Notre impact ensemble',
    'كل دينار يقرّب طفلاً من مقعد الدراسة': 'Chaque dinar rapproche un enfant de l\'école',
    'الأهداف تُفتح واحداً بعد الآخر: الأقلام، ثم الكتب، ثم الحافلة.': 'Les objectifs se débloquent l\'un après l\'autre : stylos, puis livres, puis bus.',
    'الأهداف': 'Les objectifs',
    'مشروع حقيقي على sosve.tn: «Transport vers la Réussite de 500 enfants et jeunes» – الهدف 300 000 د.ت في السنة الدراسية. صورة الحافلة من sosve.tn. سعر الكتاب تجريبي، وسعر الحافلة (150 000 د.ت) تقدير لحافلة صغيرة جديدة.': 'Projet réel sur sosve.tn : « Transport vers la Réussite de 500 enfants et jeunes » – objectif 300 000 DT par année scolaire. Photo du bus : sosve.tn. Le prix du livre est une démo ; celui du bus (150 000 DT) est une estimation pour un minibus neuf.',
    'قلم لكل دينار': 'un stylo par dinar',
    'كتب مدرسية': 'livres scolaires',
    'نقل الأطفال إلى المدرسة': 'transport scolaire des enfants',
    '100 000 قلم': '100 000 stylos',
    '100 000 كتاب': '100 000 livres',
    '10 حافلات': '10 bus',

    // ---------- 1 dinar operation ----------
    'عملية': 'Opération',
    'تبرع اختياري بدينار أو أكثر عند الكاسة، لمساعدة الأطفال المهددين بالانقطاع عن الدراسة.': 'Un don volontaire d\'un dinar ou plus à la caisse, pour aider les enfants menacés d\'abandon scolaire.',
    'كيف تعمل؟': 'Comment ça marche ?',
    'في إحدى المساحات التجارية الشريكة.': 'dans un supermarché partenaire.',
    'تضيف ديناراً في الكاسة': 'Vous ajoutez un dinar à la caisse',
    'يظهر على وصلك سطر «Don volontaire SOS».': 'La ligne « Don volontaire SOS » apparaît sur votre ticket.',
    'تسجّل الدخول وتمسح وصلك': 'Vous vous connectez et scannez votre ticket',
    'نتحقق من التبرع ومن التاريخ، ومن أن الوصل لم يُستعمل من قبل.': 'Nous vérifions le don, la date, et que le ticket n\'a pas déjà servi.',
    'ونريك كيف يقرّبنا دينارك من 100 000 قلم، ثم 100 000 كتاب، ثم 10 حافلات، ومن هدفك الشخصي.': 'et vous montrons comment votre dinar nous rapproche de 100 000 stylos, puis 100 000 livres, puis 10 bus, et de votre objectif personnel.',
    'هذا الموقع يشكر فقط: لا دفع ولا جمع للتبرعات هنا. التبرع يتم في الكاسة فقط.': 'Ce site dit seulement merci : aucun paiement, aucune collecte ici. Le don se fait uniquement à la caisse.',
    'الشركاء': 'Partenaires',
    'المصدر: sosve.tn': 'Source : sosve.tn',

    // ---------- account ----------
    'عضو في عائلة س و س منذ': 'Membre de la famille SOS depuis',
    '≈ أقلام': '≈ stylos',
    'تسجيل الخروج': 'Se déconnecter',
    'أهدافي المحقّقة 🏆': 'Mes objectifs atteints 🏆',
    'سجل تبرعاتي': 'Historique de mes dons',
    'وصل ممسوح': 'Ticket scanné',
    'لا توجد وصولات بعد. امسح أول وصل لك ♥': 'Pas encore de ticket. Scannez votre premier ticket ♥',

    // ---------- personal goals ----------
    'اختر هدفاً لك وحدك: كل وصل تمسحه <b>بعد</b> اختياره يقرّبك منه.': 'Choisissez un objectif rien qu\'à vous : chaque ticket scanné <b>après</b> votre choix vous en rapproche.',
    'هدفي الخاص': 'Mon objectif à moi',
    'اكتب المبلغ اللي تحب توصللو': 'Écrivez le montant que vous visez',
    'المبلغ بالدينار': 'Montant en dinars',
    'اختر': 'Choisir',
    'رجوع لهدفي الحالي': 'Revenir à mon objectif actuel',
    'باقي لك {n} د.ت ♥': 'Encore {n} DT ♥',
    'حققت هدفك! 🎉': 'Objectif atteint ! 🎉',
    '🏆 أهداف حقّقتها: {n}': '🏆 Objectifs atteints : {n}',
    'امسح وصلاً': 'Scanner un ticket',
    'تغيير الهدف': 'Changer d\'objectif',
    'إلغاء': 'Annuler',
    'اكتب مبلغاً بين 1 و {max} د.ت': 'Écrivez un montant entre 1 et {max} DT',
    'ما نجمناش نسجلو الهدف، عاود.': 'Impossible d\'enregistrer l\'objectif, réessayez.',
    'تم! هدفك الجديد مسجّل ♥': 'C\'est fait ! Votre nouvel objectif est enregistré ♥',
    '10 أقلام لطفل': '10 stylos pour un enfant',
    '5 كتب مدرسية': '5 livres scolaires',
    'شهر نقل مدرسي لطفل': 'Un mois de transport scolaire pour un enfant',
    'سعر تجريبي: 5 د.ت للكتاب': 'Prix de démo : 5 DT le livre',
    'محسوب من مشروع النقل على sosve.tn': 'calculé d\'après le projet transport de sosve.tn',

    // ---------- chatbot ----------
    'اسأل عم خميس': 'Demandez à 3am Khmayes',
    'عم خميس': '3am Khmayes',
    'يجاوبك على كل أسئلتك، وخاصة على قرى الأطفال س و س': 'Répond à toutes vos questions, surtout sur les Villages SOS',
    'إغلاق': 'Fermer',
    'اكتب سؤالك…': 'Écrivez votre question…',
    'سؤالك': 'Votre question',
    'إرسال': 'Envoyer',
    'عم خميس شخصية افتراضية في نموذج هاكاثون. يجاوب على كل الأسئلة، ومعلوماته على الجمعية تجي من sosve.tn. للمعلومة الأكيدة:': '3am Khmayes est un personnage fictif d\'un prototype de hackathon. Il répond à toutes les questions ; ses informations sur l\'association viennent de sosve.tn. Pour une information sûre :',
    'المصادر من sosve.tn:': 'Sources sur sosve.tn :',
    'نص منقول مباشرة من الموقع': 'Texte cité directement du site',
    'عسلامة! أنا <b>عم خميس</b> 👴<br>اسألني على أي حاجة، وخاصة على قرى الأطفال س و س تونس ♥': 'Bonjour ! Je suis <b>3am Khmayes</b> 👴<br>Posez-moi n\'importe quelle question, surtout sur les Villages d\'Enfants SOS Tunisie ♥',
    'برشا أسئلة في وقت قصير 😅 ارتاح شوية وارجعلي بعد دقائق.': 'Beaucoup de questions en peu de temps 😅 Faites une petite pause et revenez dans quelques minutes.',
    'سامحني، ما نجمتش نوصل للخادم توّا. عاود بعد دقيقة.': 'Désolé, je n\'arrive pas à joindre le serveur. Réessayez dans une minute.',
  };

  // French plural helpers used by the thank-you message.
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  function fill(s, vars) {
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
  }

  function t(ar, vars) {
    if (lang !== 'fr') return fill(ar, vars);
    let fr = FR[ar];
    if (fr === undefined) {
      // custom goal titles come from the server: "هدفي الخاص: 40 د.ت"
      const m = /^هدفي الخاص: (\d+) د\.ت$/.exec(ar);
      fr = m ? `Mon objectif : ${m[1]} DT` : ar;
    }
    return fill(fr, vars);
  }

  // Translate the static page (text nodes + a few attributes) once, before the app starts.
  function translatePage() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fr' ? 'ltr' : 'rtl';
    if (lang !== 'fr') return;
    document.title = t(document.title.trim());
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const key = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (key && FR[key] !== undefined) {
        const lead = n.nodeValue.match(/^\s*/)[0];
        const tail = n.nodeValue.match(/\s*$/)[0];
        n.nodeValue = lead + FR[key] + tail;
      }
    }
    for (const el of document.querySelectorAll('[placeholder],[aria-label],[alt],[title],meta[name="description"]')) {
      for (const a of ['placeholder', 'aria-label', 'alt', 'title', 'content']) {
        const v = el.getAttribute(a);
        if (v && FR[v.trim()] !== undefined) el.setAttribute(a, FR[v.trim()]);
      }
    }
  }

  function setLang(next) {
    try { localStorage.setItem('sos-lang', next); } catch { /* ignore */ }
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      location.replace(url.toString());
    } else {
      location.reload();
    }
  }

  window.I18N = { lang, t, setLang, translatePage, plural };
  window.t = t;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fr' ? 'ltr' : 'rtl';
})();

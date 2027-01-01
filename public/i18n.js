/* Interface-only translation layer (EN / FR / AR).
   Exercise statements, solutions, hints and theorem texts are never touched:
   they keep following the content language chosen in the reader. */
(function () {
  "use strict";

  const STORAGE_KEY = "starmath_ui_lang_v1";
  const SUPPORTED = ["en", "fr", "ar"];

  const CONTENT_SELECTOR = [
    "script", "style", "code", "pre", "textarea", "svg", "iframe", "canvas",
    ".katex", ".ex-statement", ".solution-body", ".hint-text", ".hint-block-body",
    ".hint-theorem-title", ".hint-theorem-cat", ".hint-theorem-id", ".ex-heading-inline",
    ".ex-chapter-inline", ".ex-id-quiet", ".ex-subq", ".sub-questions", ".subq",
    "[data-no-i18n]",
  ].join(",");

  // English source -> [French, Arabic]
  const DICT = {
    "Skip to main content": ["Aller au contenu", "انتقل إلى المحتوى"],
    "Exit": ["Quitter", "خروج"],
    "Settings": ["Réglages", "الإعدادات"],
    "Generate PDF": ["Générer le PDF", "إنشاء PDF"],
    "PDF & Print Options": ["Options PDF et impression", "خيارات PDF والطباعة"],
    "Paper": ["Papier", "الورق"],
    "Paper size": ["Format du papier", "حجم الورق"],
    "US Letter": ["Lettre US", "رسالة أمريكية"],
    "Letter": ["Lettre US", "رسالة أمريكية"],
    "Margins": ["Marges", "الهوامش"],
    "Compact": ["Compact", "مضغوط"],
    "Standard": ["Standard", "قياسي"],
    "Wide": ["Large", "واسع"],
    "Colors": ["Couleurs", "الألوان"],
    "Classic print": ["Impression classique", "طباعة كلاسيكية"],
    "Keep Palette": ["Garder la palette", "الاحتفاظ بالألوان"],
    "Open Hints": ["Indices ouverts", "التلميحات المفتوحة"],
    "Include": ["Inclure", "تضمين"],
    "Hide": ["Masquer", "إخفاء"],
    "Download PDF (.pdf)": ["Télécharger le PDF (.pdf)", "تنزيل PDF (.pdf)"],
    "Export HTML (.html)": ["Exporter en HTML (.html)", "تصدير HTML (.html)"],
    "Export JSON (.json)": ["Exporter en JSON (.json)", "تصدير JSON (.json)"],
    "Language": ["Langue", "اللغة"],
    "Layout": ["Mise en page", "التخطيط"],
    "1 column": ["1 colonne", "عمود واحد"],
    "2 columns": ["2 colonnes", "عمودان"],
    "3 columns": ["3 colonnes", "3 أعمدة"],
    "4 columns": ["4 colonnes", "4 أعمدة"],
    "5 columns": ["5 colonnes", "5 أعمدة"],
    "Content": ["Contenu", "المحتوى"],
    "Table of contents: ON": ["Sommaire : activé", "الفهرس: مفعل"],
    "Solutions: ON": ["Solutions : activées", "الحلول: مفعلة"],
    "Metadata": ["Métadonnées", "البيانات الوصفية"],
    "Quick Export": ["Export rapide", "تصدير سريع"],
    "Paper palette": ["Palette du papier", "ألوان الورق"],
    "Typography & Figures": ["Typographie et figures", "الخطوط والأشكال"],
    "Body font": ["Police du texte", "خط النص"],
    "Formula font": ["Police des formules", "خط الصيغ"],
    "Font size": ["Taille du texte", "حجم الخط"],
    "Line spacing": ["Interligne", "تباعد الأسطر"],
    "Normal": ["Normal", "عادي"],
    "Relaxed": ["Aéré", "مريح"],
    "Exercise gap": ["Espace entre exercices", "المسافة بين التمارين"],
    "Tight": ["Serré", "ضيق"],
    "Spacious": ["Spacieux", "واسع"],
    "Figures": ["Figures", "الأشكال"],
    "Align left": ["Aligner à gauche", "محاذاة لليسار"],
    "Align center": ["Centrer", "توسيط"],
    "Align right": ["Aligner à droite", "محاذاة لليمين"],
    "Fig size": ["Taille des figures", "حجم الأشكال"],
    "Fig fit": ["Cadrage des figures", "ملاءمة الأشكال"],
    "Contain": ["Contenir", "احتواء"],
    "Cover": ["Remplir", "تغطية"],
    "Keep original figure colors": ["Garder les couleurs des figures", "الاحتفاظ بألوان الأشكال"],
    "Toggle sidebar": ["Afficher/masquer le panneau", "إظهار/إخفاء اللوحة"],
    "Generator prompt": ["Prompt générateur", "موجّه التوليد"],
    "Prompt": ["Prompt", "الموجّه"],
    "Files": ["Fichiers", "الملفات"],
    "Activity": ["Activité", "النشاط"],
    "Options": ["Options", "الخيارات"],
    "Open options": ["Ouvrir les options", "فتح الخيارات"],
    "Switch theme": ["Changer de thème", "تغيير المظهر"],
    "Enable dark mode": ["Activer le mode sombre", "تفعيل الوضع الداكن"],
    "Enable light mode": ["Activer le mode clair", "تفعيل الوضع الفاتح"],
    "Reload": ["Recharger", "إعادة التحميل"],
    "Copy": ["Copier", "نسخ"],
    "Filters & files": ["Filtres et fichiers", "الفلاتر والملفات"],
    "Close panel": ["Fermer le panneau", "إغلاق اللوحة"],
    "Filters": ["Filtres", "الفلاتر"],
    "Reset": ["Réinitialiser", "إعادة ضبط"],
    "Status": ["Statut", "الحالة"],
    "Multi-select": ["Sélection multiple", "تحديد متعدد"],
    "All": ["Tous", "الكل"],
    "To do": ["À faire", "للإنجاز"],
    "Solved": ["Résolu", "محلول"],
    "None": ["Aucun", "بدون"],
    "BIOF Chapter": ["Chapitre BIOF", "فصل BIOF"],
    "All chapters": ["Tous les chapitres", "كل الفصول"],
    "Search chapters…": ["Rechercher un chapitre…", "ابحث عن فصل…"],
    "Provenance": ["Source", "المصدر"],
    "Source": ["Source", "المصدر"],
    "All sources": ["Toutes les sources", "كل المصادر"],
    "Search sources…": ["Rechercher une source…", "ابحث عن مصدر…"],
    "Difficulty (AoPS scale 0–10)": ["Difficulté (échelle AoPS 0–10)", "الصعوبة (مقياس AoPS 0–10)"],
    "Min": ["Min", "الأدنى"],
    "Max": ["Max", "الأقصى"],
    "to": ["à", "إلى"],
    "Concept / Theorem used": ["Notion / théorème utilisé", "المفهوم / المبرهنة المستعملة"],
    "All concepts": ["Toutes les notions", "كل المفاهيم"],
    "Search concepts…": ["Rechercher une notion…", "ابحث عن مفهوم…"],
    "All exercises": ["Tous les exercices", "كل التمارين"],
    "With figure(s)": ["Avec figure(s)", "مع أشكال"],
    "Without figures": ["Sans figure", "بدون أشكال"],
    "With sub-questions": ["Avec sous-questions", "مع أسئلة فرعية"],
    "Standalone (no sub-questions)": ["Sans sous-questions", "بدون أسئلة فرعية"],
    "Origin & Authenticity": ["Origine et authenticité", "الأصل والأصالة"],
    "Source language": ["Langue d'origine", "لغة المصدر"],
    "All languages": ["Toutes les langues", "كل اللغات"],
    "Progress": ["Progression", "التقدم"],
    "Daily goal": ["Objectif du jour", "الهدف اليومي"],
    "Calendar & graph →": ["Calendrier et graphique →", "التقويم والرسم ←"],
    "Collections": ["Collections", "المجموعات"],
    "Export": ["Exporter", "تصدير"],
    "New collection": ["Nouvelle collection", "مجموعة جديدة"],
    "Collection name…": ["Nom de la collection…", "اسم المجموعة…"],
    "Add": ["Ajouter", "إضافة"],
    "Loaded files": ["Fichiers chargés", "الملفات المحمّلة"],
    "Loading…": ["Chargement…", "جارٍ التحميل…"],
    "Display options": ["Options d'affichage", "خيارات العرض"],
    "Show translated statements": ["Afficher les énoncés traduits", "عرض النصوص المترجمة"],
    "Show translated solutions": ["Afficher les solutions traduites", "عرض الحلول المترجمة"],
    "Show origin labels": ["Afficher l'origine", "عرض تسميات الأصل"],
    "Hide borders": ["Masquer les bordures", "إخفاء الحدود"],
    "Reading comfort": ["Confort de lecture", "راحة القراءة"],
    "Brightness": ["Luminosité", "السطوع"],
    "Contrast": ["Contraste", "التباين"],
    "Night warmth": ["Chaleur nocturne", "دفء ليلي"],
    "Text size": ["Taille du texte", "حجم النص"],
    "Ignore brightness on figures": ["Ignorer la luminosité sur les figures", "تجاهل السطوع على الأشكال"],
    "Comfort presets": ["Préréglages de confort", "إعدادات الراحة الجاهزة"],
    "Soft": ["Doux", "ناعم"],
    "Night": ["Nuit", "ليلي"],
    "Search math, theorems, ID, chap:, src:, diff:>=2…": ["Rechercher maths, théorèmes, ID, chap:, src:, diff:>=2…", "ابحث في الرياضيات، المبرهنات، المعرّف، chap:, src:, diff:>=2…"],
    "Search exercises": ["Rechercher des exercices", "البحث في التمارين"],
    "Clear search": ["Effacer la recherche", "مسح البحث"],
    "Search syntax": ["Syntaxe de recherche", "صيغة البحث"],
    "Exact match": ["Correspondance exacte", "تطابق تام"],
    "Either term": ["L'un ou l'autre", "أحد المصطلحين"],
    "Exclude": ["Exclure", "استبعاد"],
    "AoPS rating": ["Note AoPS", "تقييم AoPS"],
    "Theorem": ["Théorème", "مبرهنة"],
    "Chapter": ["Chapitre", "الفصل"],
    "With figure": ["Avec figure", "مع شكل"],
    "Show all solutions": ["Afficher toutes les solutions", "عرض كل الحلول"],
    "Hide all solutions": ["Masquer toutes les solutions", "إخفاء كل الحلول"],
    "PDF style": ["Style PDF", "نمط PDF"],
    "Export format": ["Format d'export", "صيغة التصدير"],
    "Export PDF": ["Exporter en PDF", "تصدير PDF"],
    "Export HTML": ["Exporter en HTML", "تصدير HTML"],
    "Filtered JSON": ["JSON filtré", "JSON مُصفّى"],
    "Preview PDF sheet & download (.pdf)": ["Aperçu et téléchargement (.pdf)", "معاينة وتنزيل (.pdf)"],
    "Preview styled web sheet (.html)": ["Aperçu de la page web (.html)", "معاينة صفحة الويب (.html)"],
    "Structured dataset (.json)": ["Données structurées (.json)", "بيانات منظمة (.json)"],
    "Cols": ["Colonnes", "الأعمدة"],
    "Auto": ["Auto", "تلقائي"],
    "Per page": ["Par page", "لكل صفحة"],
    "Select page": ["Sélectionner la page", "تحديد الصفحة"],
    "Clear selection": ["Tout désélectionner", "إلغاء التحديد"],
    "Mark solved": ["Marquer résolus", "تعليم كمحلول"],
    "Mark to do": ["Marquer à faire", "تعليم للإنجاز"],
    "Table of contents": ["Sommaire", "الفهرس"],
    "No exercises loaded": ["Aucun exercice chargé", "لا توجد تمارين محمّلة"],
    "Copy command": ["Copier la commande", "نسخ الأمر"],
    "Reload manifest": ["Recharger le manifeste", "إعادة تحميل الفهرس"],
    "Reset filters": ["Réinitialiser les filtres", "إعادة ضبط الفلاتر"],
    "First page": ["Première page", "الصفحة الأولى"],
    "Previous page": ["Page précédente", "الصفحة السابقة"],
    "Previous": ["Précédent", "السابق"],
    "Next page": ["Page suivante", "الصفحة التالية"],
    "Next": ["Suivant", "التالي"],
    "Last page": ["Dernière page", "الصفحة الأخيرة"],
    "Page": ["Page", "صفحة"],
    "Go": ["Aller", "انتقال"],
    "Close": ["Fermer", "إغلاق"],
    "Restore defaults": ["Valeurs par défaut", "استعادة الافتراضي"],
    "Cancel": ["Annuler", "إلغاء"],
    "Apply": ["Appliquer", "تطبيق"],
    "Activity & Daily Goal": ["Activité et objectif du jour", "النشاط والهدف اليومي"],
    "Current streak": ["Série actuelle", "السلسلة الحالية"],
    "Best streak": ["Meilleure série", "أفضل سلسلة"],
    "Total solved": ["Total résolus", "إجمالي المحلول"],
    "Active days": ["Jours actifs", "الأيام النشطة"],
    "Daily Goal Calculator": ["Calcul de l'objectif du jour", "حاسبة الهدف اليومي"],
    "Apply goal": ["Appliquer l'objectif", "تطبيق الهدف"],
    "Exercises": ["Exercices", "التمارين"],
    "Duration": ["Durée", "المدة"],
    "days": ["jours", "أيام"],
    "weeks": ["semaines", "أسابيع"],
    "months": ["mois", "أشهر"],
    "Recommended": ["Recommandé", "مُوصى به"],
    "Contribution graph": ["Graphique d'activité", "رسم المساهمات"],
    "Less": ["Moins", "أقل"],
    "More": ["Plus", "أكثر"],
    "Month": ["Mois", "شهر"],
    "Year": ["Année", "سنة"],
    "Today": ["Aujourd'hui", "اليوم"],
    "Local Files & Theorem Merge": ["Fichiers locaux et fusion des théorèmes", "الملفات المحلية ودمج المبرهنات"],
    "Upload Exercises JSON": ["Importer des exercices (JSON)", "رفع تمارين (JSON)"],
    "Compare & Merge Theorems": ["Comparer et fusionner les théorèmes", "مقارنة ودمج المبرهنات"],
    "Files on Disk": ["Fichiers sur le disque", "الملفات على القرص"],
    "Filename": ["Nom du fichier", "اسم الملف"],
    "Display title": ["Titre affiché", "العنوان المعروض"],
    "Save to library": ["Enregistrer dans la bibliothèque", "حفظ في المكتبة"],
    "Merge selected new theorems": ["Fusionner les théorèmes choisis", "دمج المبرهنات المحددة"],
    "Refresh": ["Actualiser", "تحديث"],
    "PDF Export Preview": ["Aperçu de l'export PDF", "معاينة تصدير PDF"],
    "Selected only": ["Sélection uniquement", "المحدد فقط"],
    "Zoom out": ["Dézoomer", "تصغير"],
    "Zoom in": ["Zoomer", "تكبير"],
    "Fit width": ["Ajuster à la largeur", "ملاءمة العرض"],
    "Fit page width": ["Ajuster à la largeur", "ملاءمة عرض الصفحة"],
    "Close preview": ["Fermer l'aperçu", "إغلاق المعاينة"],
    "Preset": ["Préréglage", "الإعداد الجاهز"],
    "Save preset": ["Enregistrer le préréglage", "حفظ الإعداد"],
    "Update preset": ["Mettre à jour le préréglage", "تحديث الإعداد"],
    "Delete preset": ["Supprimer le préréglage", "حذف الإعداد"],
    "Delete": ["Supprimer", "حذف"],
    "Preset name…": ["Nom du préréglage…", "اسم الإعداد…"],
    "Save": ["Enregistrer", "حفظ"],
    "Filter presets…": ["Filtrer les préréglages…", "تصفية الإعدادات…"],
    "Select all": ["Tout sélectionner", "تحديد الكل"],
    "Clear": ["Effacer", "مسح"],
    "Bulk actions": ["Actions groupées", "إجراءات جماعية"],
    "Toggle border": ["Bordure oui/non", "تبديل الحدود"],
    "Toggle side bar": ["Barre latérale oui/non", "تبديل الشريط الجانبي"],
    "Duplicate": ["Dupliquer", "تكرار"],
    "Export JSON": ["Exporter en JSON", "تصدير JSON"],
    "Delete selected": ["Supprimer la sélection", "حذف المحدد"],
    "Preview language": ["Langue de l'aperçu", "لغة المعاينة"],
    "Palette": ["Palette", "لوحة الألوان"],
    "Typography": ["Typographie", "الخطوط"],
    "Colors & Spacing": ["Couleurs et espacements", "الألوان والتباعد"],
    "Sub-questions & effects": ["Sous-questions et effets", "الأسئلة الفرعية والتأثيرات"],
    "Content & Meta": ["Contenu et métadonnées", "المحتوى والبيانات"],
    "Page bg": ["Fond de page", "خلفية الصفحة"],
    "Text": ["Texte", "النص"],
    "Accent": ["Accent", "لون مميز"],
    "Box bg": ["Fond des blocs", "خلفية الصناديق"],
    "Border": ["Bordure", "الحدود"],
    "Side bar": ["Barre latérale", "الشريط الجانبي"],
    "Reset colors": ["Réinitialiser les couleurs", "إعادة ضبط الألوان"],
    "Padding": ["Marge interne", "الحشو"],
    "Normal border": ["Bordure normale", "حدود عادية"],
    "Header align": ["Alignement de l'en-tête", "محاذاة الترويسة"],
    "Left": ["Gauche", "يسار"],
    "Center": ["Centre", "وسط"],
    "Right": ["Droite", "يمين"],
    "Plain": ["Simple", "بسيط"],
    "Indented": ["En retrait", "بإزاحة"],
    "Boxed": ["Encadré", "في إطار"],
    "Shadow": ["Ombre", "الظل"],
    "Hard": ["Marquée", "حاد"],
    "Effect": ["Effet", "التأثير"],
    "Top bar": ["Barre en haut", "شريط علوي"],
    "Double frame": ["Double cadre", "إطار مزدوج"],
    "Tinted head": ["En-tête teinté", "ترويسة ملونة"],
    "Figure alignment": ["Alignement des figures", "محاذاة الأشكال"],
    "Float right": ["Flottant à droite", "عائم لليمين"],
    "Figure size": ["Taille des figures", "حجم الأشكال"],
    "Figure framing": ["Cadrage des figures", "تأطير الأشكال"],
    "Figure border": ["Bordure des figures", "حدود الأشكال"],
    "Figure captions": ["Légendes des figures", "تعليقات الأشكال"],
    "Solutions": ["Solutions", "الحلول"],
    "Hints": ["Indices", "التلميحات"],
    "Sheet header": ["En-tête de la feuille", "ترويسة الورقة"],
    "Footer": ["Pied de page", "التذييل"],
    "Page numbers": ["Numéros de page", "أرقام الصفحات"],
    "Group / Titles": ["Groupes / titres", "التجميع / العناوين"],
    "Chapter + source": ["Chapitre + source", "الفصل + المصدر"],
    "Source subtitle": ["Sous-titre source", "عنوان فرعي للمصدر"],
    "Hints and solution order": ["Ordre indices / solution", "ترتيب التلميحات والحل"],
    "Hints first": ["Indices d'abord", "التلميحات أولاً"],
    "Solution first": ["Solution d'abord", "الحل أولاً"],
    "Language order (both languages)": ["Ordre des langues (bilingue)", "ترتيب اللغتين"],
    "English first": ["Anglais d'abord", "الإنجليزية أولاً"],
    "French first": ["Français d'abord", "الفرنسية أولاً"],
    "Meta order & fields": ["Ordre et champs des métadonnées", "ترتيب وحقول البيانات"],
    "Theme": ["Thème", "المظهر"],
    "Light": ["Clair", "فاتح"],
    "Dark": ["Sombre", "داكن"],
    "Small": ["Petit", "صغير"],
    "Medium": ["Moyen", "متوسط"],
    "Full": ["Pleine", "كامل"],
    "Chapters & TOC": ["Chapitres et sommaire", "الفصول والفهرس"],
    "Origin labels": ["Étiquettes d'origine", "تسميات الأصل"],
    "Keep figure colors": ["Garder les couleurs des figures", "الاحتفاظ بألوان الأشكال"],
    "Left stripe": ["Bande gauche", "شريط أيسر"],
    "Thin": ["Fine", "رفيع"],
    "Bold": ["Épaisse", "سميك"],
    "Format": ["Format", "الصيغة"],
    "2 spaces": ["2 espaces", "مسافتان"],
    "4 spaces": ["4 espaces", "4 مسافات"],
    "Minified": ["Compressé", "مضغوط"],
    "Include metadata": ["Inclure les métadonnées", "تضمين البيانات الوصفية"],
    "Include progress": ["Inclure la progression", "تضمين التقدم"],
    "Color": ["Couleur", "اللون"],
    "Reset color": ["Réinitialiser la couleur", "إعادة ضبط اللون"],
    "Done": ["Terminé", "تم"],
    "Generator Prompt": ["Prompt générateur", "موجّه التوليد"],
    "Fixed chapter": ["Chapitre imposé", "فصل محدد"],
    "Exercises count": ["Nombre d'exercices", "عدد التمارين"],
    "Authenticity": ["Authenticité", "الأصالة"],
    "Sub-questions": ["Sous-questions", "الأسئلة الفرعية"],
    "Prompt preview": ["Aperçu du prompt", "معاينة الموجّه"],
    "Copy theorems only": ["Copier seulement les théorèmes", "نسخ المبرهنات فقط"],
    "Copy prompt": ["Copier le prompt", "نسخ الموجّه"],
    "Figure": ["Figure", "شكل"],
    "Export collection": ["Exporter la collection", "تصدير المجموعة"],
    "Collection": ["Collection", "المجموعة"],
    "Solution": ["Solution", "الحل"],
    "Show solution": ["Afficher la solution", "عرض الحل"],
    "Hide solution": ["Masquer la solution", "إخفاء الحل"],
    "Show hints": ["Afficher les indices", "عرض التلميحات"],
    "Hide hints": ["Masquer les indices", "إخفاء التلميحات"],
    "Interface language": ["Langue de l'interface", "لغة الواجهة"],
  };

  const PATTERNS = [
    [/^(\d+) selected$/, ["$1 sélectionné(s)", "$1 محدد"]],
    [/^(\d+) exercises?$/, ["$1 exercice(s)", "$1 تمرين"]],
    [/^Select all \((\d+)\)$/, ["Tout sélectionner ($1)", "تحديد الكل ($1)"]],
    [/^All presets \((\d+)\)$/, ["Tous les préréglages ($1)", "كل الإعدادات ($1)"]],
    [/^(\d+) solved$/, ["$1 résolu(s)", "$1 محلول"]],
    [/^(\d+) remaining today$/, ["$1 restant(s) aujourd'hui", "$1 متبقية اليوم"]],
    [/^(\d+) chars$/, ["$1 caractères", "$1 حرف"]],
    [/^All chapters \((\d+)\)$/, ["Tous les chapitres ($1)", "كل الفصول ($1)"]],
    [/^All sources \((\d+)\)$/, ["Toutes les sources ($1)", "كل المصادر ($1)"]],
    [/^All concepts \((\d+)\)$/, ["Toutes les notions ($1)", "كل المفاهيم ($1)"]],
    [/^exercises shown (\d+)$/, ["exercices affichés $1", "تمارين معروضة $1"]],
  ];

  function readStoredLang() {
    try {
      const v = window.localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.includes(v) ? v : "en";
    } catch (_) {
      return "en";
    }
  }

  let currentLang = readStoredLang();
  const textOriginals = new WeakMap();
  const textApplied = new WeakMap();
  const attrOriginals = new WeakMap();
  const ATTRS = ["title", "aria-label", "placeholder"];

  function translate(source) {
    if (currentLang === "en" || !source) return source;
    const trimmed = source.trim();
    if (!trimmed) return source;
    const idx = currentLang === "fr" ? 0 : 1;
    let out = null;
    const hit = DICT[trimmed];
    if (hit) out = hit[idx];
    else {
      for (const [re, tr] of PATTERNS) {
        if (re.test(trimmed)) {
          out = trimmed.replace(re, tr[idx]);
          break;
        }
      }
    }
    if (out == null) return source;
    const lead = source.match(/^\s*/)[0];
    const trail = source.match(/\s*$/)[0];
    return lead + out + trail;
  }

  function isInContent(node) {
    const elNode = node.nodeType === 1 ? node : node.parentElement;
    return !elNode || !!elNode.closest(CONTENT_SELECTOR);
  }

  function processText(node) {
    if (isInContent(node)) return;
    const value = node.nodeValue;
    if (textApplied.get(node) !== value) textOriginals.set(node, value);
    const original = textOriginals.get(node);
    if (original == null) return;
    const next = translate(original);
    textApplied.set(node, next);
    if (next !== value) node.nodeValue = next;
  }

  function processAttrs(elem) {
    if (elem.closest(CONTENT_SELECTOR)) return;
    let store = attrOriginals.get(elem);
    for (const name of ATTRS) {
      const value = elem.getAttribute(name);
      if (value == null) continue;
      if (!store) {
        store = {};
        attrOriginals.set(elem, store);
      }
      const rec = store[name];
      if (!rec || rec.applied !== value) store[name] = { original: value, applied: value };
      const next = translate(store[name].original);
      store[name].applied = next;
      if (next !== value) elem.setAttribute(name, next);
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return processText(root);
    if (root.nodeType !== 1) return;
    if (root.matches(CONTENT_SELECTOR)) return;
    processAttrs(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1 && n.matches(CONTENT_SELECTOR)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) processText(n);
      else processAttrs(n);
    }
  }

  let observing = false;
  const pending = new Set();
  let scheduled = false;

  function flush() {
    scheduled = false;
    const nodes = Array.from(pending);
    pending.clear();
    for (const n of nodes) if (n.isConnected) walk(n);
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "childList") r.addedNodes.forEach((n) => pending.add(n));
      else pending.add(r.target);
    }
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(flush);
    }
  });

  function applyDocumentDirection() {
    const root = document.documentElement;
    root.setAttribute("lang", currentLang);
    root.setAttribute("dir", currentLang === "ar" ? "rtl" : "ltr");
    root.dataset.uiLang = currentLang;
  }

  function startObserving() {
    if (observing) return;
    observing = true;
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  function syncSelect() {
    const select = document.getElementById("ui-lang-select");
    if (select && select.value !== currentLang) select.value = currentLang;
  }

  function setLang(lang) {
    if (!SUPPORTED.includes(lang) || lang === currentLang) return;
    currentLang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
    applyDocumentDirection();
    syncSelect();
    window.dispatchEvent(new CustomEvent("mathreader:uilangchange", { detail: { lang } }));
    walk(document.body);
  }

  function init() {
    applyDocumentDirection();
    syncSelect();
    const select = document.getElementById("ui-lang-select");
    if (select) select.addEventListener("change", () => setLang(select.value));
    walk(document.body);
    startObserving();
  }

  applyDocumentDirection();
  window.MathReaderI18n = { getLang: () => currentLang, setLang, translate };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

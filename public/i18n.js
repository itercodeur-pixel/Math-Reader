/* Interface translation (FR / AR). Follows <html lang>, set by the top bar switcher.
   Exercise content (statements, hints, solutions, theorems) is never touched. */
(function () {
  "use strict";

  const SKIP = ".math-prose, .katex, .hint-theorem-head, .subq-label, .lang-label, .hint-lang-badge, " +
    ".file-item-sub, code, pre, kbd, textarea, script, style, svg, [data-no-i18n]";
  const ATTRS = ["title", "placeholder", "aria-label"];
  const NUM = /\d+(?:[.,]\d+)?/g;

  const DICT = String.raw`
Print Classic¦Impression classique¦طباعة كلاسيكية
LOCAL MATH INDEX¦INDEX MATHS LOCAL¦فهرس رياضيات محلي
Uncheck translations to keep only the directly extracted source text for each exercise.¦Décochez les traductions pour garder uniquement le texte source extrait de chaque exercice.¦ألغِ تحديد الترجمات للإبقاء على النص المصدر المستخرج لكل تمرين فقط.
Smart Mathematical Search¦Recherche mathématique intelligente¦بحث رياضي ذكي
Accents & LaTeX commands normalized automatically¦Accents et commandes LaTeX normalisés automatiquement¦تُوحَّد الحركات وأوامر LaTeX تلقائيًا
PDF style¦Style PDF¦نمط PDF
— Local Bilingual Math Workbench.¦— Atelier de maths bilingue local.¦— منصة رياضيات محلية ثنائية اللغة.
Lightweight local Node.js file server.¦Serveur de fichiers Node.js local et léger.¦خادم ملفات Node.js محلي وخفيف.
Print Classic mode (adapt colors for paper printing)¦Mode impression classique (couleurs adaptées au papier)¦وضع الطباعة الكلاسيكية (ألوان مناسبة للورق)
Applies pure white paper, deep black ink, and high-contrast monochrome accents across reading view and PDF export.¦Applique papier blanc, encre noire et accents monochromes contrastés à la lecture et à l'export PDF.¦يطبّق ورقًا أبيض وحبرًا أسود ولمسات أحادية عالية التباين في القراءة وتصدير PDF.
Solve timestamps, streaks, calendar & contribution graph¦Dates de résolution, séries, calendrier et graphique¦تواريخ الحل والسلاسل والتقويم ورسم النشاط
Plan your daily pace from selected exercises and target duration¦Planifiez votre rythme selon les exercices et la durée visée¦خطّط وتيرتك اليومية حسب التمارين والمدة المستهدفة
Generator Prompt¦Prompt générateur¦أمر التوليد
Copy a ready-to-paste prompt with your canonical theorems and optional fixed chapter¦Copiez un prompt prêt à coller avec vos théorèmes et un chapitre fixé (facultatif)¦انسخ أمرًا جاهزًا مع نظرياتك وفصل محدد اختياريًا
PDF options (paper size, margins, Print Classic colors)¦Options PDF (format, marges, couleurs d'impression)¦خيارات PDF (الحجم، الهوامش، ألوان الطباعة)
Reader, display & PDF options¦Options de lecture, d'affichage et PDF¦خيارات القراءة والعرض وPDF
Open options¦Ouvrir les options¦فتح الخيارات
Reload manifest and files¦Recharger le manifeste et les fichiers¦إعادة تحميل الفهرس والملفات
Apply the PDF paper style and palette in regular reader mode¦Appliquer le style et la palette PDF au mode lecture¦تطبيق نمط وألوان ورق PDF في وضع القراءة
Select color {s}¦Choisir la couleur {s}¦اختيار اللون {s}
{n}d¦{n} j¦{n} يوم
Olympiad · AIME {n}+ / National–IMO¦Olympiade · AIME {n}+ / Olympiade¦أولمبياد · AIME {n}+ / وطني–IMO
Challenging · Late AMC {n}–{n} / AIME {n}–{n} / BAC SM¦Avancé · AIME {n}–{n} / BAC SM¦متقدم · AIME / BAC SM
Intermediate · AMC {n} / SAT hard / BAC¦Intermédiaire · AMC {n} / SAT difficile / BAC¦متوسط · AMC {n} / SAT صعب / BAC
Standard · AMC {n}–{n} early / SAT medium¦Standard · AMC {n}–{n} début / SAT moyen¦قياسي · AMC {n}–{n} / SAT متوسط
Foundational · AMC {n} early / SAT easy¦Fondamental · AMC {n} début / SAT facile¦أساسي · AMC {n} / SAT سهل
Select {s}¦Sélectionner {s}¦تحديد {s}
statement FR, solution FR¦énoncé FR, solution FR¦نص التمرين FR، الحل FR
statement EN, solution EN¦énoncé EN, solution EN¦نص التمرين EN، الحل EN
statement FR¦énoncé FR¦نص التمرين FR
statement EN¦énoncé EN¦نص التمرين EN
solution FR¦solution FR¦الحل FR
solution EN¦solution EN¦الحل EN
{n} exercises solved¦{n} exercices résolus¦{n} تمرين محلول
Mar¦mars¦مارس
No collections yet. Click¦Aucune collection. Cliquez sur¦لا توجد مجموعات بعد. اضغط
or bookmark any exercise.¦ou marquez un exercice.¦أو احفظ أي تمرين بالإشارة المرجعية.
Synced live to¦Synchronisé en direct avec¦تتم المزامنة مباشرة مع
via local Node server.¦via le serveur Node local.¦عبر خادم Node المحلي.
JSON file storing exercise statuses ({s})¦Fichier JSON des statuts d'exercices ({s})¦ملف JSON لحالات التمارين ({s})
LaTeX: KaTeX local¦LaTeX : KaTeX local¦LaTeX: KaTeX محلي
LaTeX: plain text¦LaTeX : texte brut¦LaTeX: نص عادي
LaTeX: offline fallback¦LaTeX : mode hors ligne¦LaTeX: وضع دون اتصال
syn¦syn¦مولّد
Hints & Theorems¦Indices et théorèmes¦تلميحات ونظريات
Hints & Theorems ({n})¦Indices et théorèmes ({n})¦تلميحات ونظريات ({n})
Hints and solution¦Indices et solution¦التلميحات والحل
General hint¦Indication générale¦تلميح عام
Statement¦Énoncé¦نص التمرين
Canonical theorem ID¦Identifiant du théorème¦معرّف النظرية
Copy exercise ID¦Copier l'identifiant¦نسخ معرّف التمرين
Apply ({n}/d)¦Appliquer ({n}/j)¦تطبيق ({n}/يوم)
{n} study days ({n} ex.)¦{n} jours d'étude ({n} ex.)¦{n} يوم دراسة ({n} تمرين)
{n} solved in the last {n} months¦{n} résolus ces {n} derniers mois¦{n} محلول خلال آخر {n} شهرًا
No exercises solved¦Aucun exercice résolu¦لم يُحل أي تمرين
Today — {s}¦Aujourd'hui — {s}¦اليوم — {s}
Jan¦janv.¦يناير
Feb¦févr.¦فبراير
Apr¦avr.¦أبريل
Jun¦juin¦يونيو
Jul¦juil.¦يوليوز
Aug¦août¦غشت
Sept¦sept.¦شتنبر
Sep¦sept.¦شتنبر
Oct¦oct.¦أكتوبر
Nov¦nov.¦نونبر
Dec¦déc.¦دجنبر
Tue¦mar.¦الثلاثاء
Thu¦jeu.¦الخميس
Sat¦sam.¦السبت
Sun¦dim.¦الأحد
Download HTML (.html)¦Télécharger le HTML (.html)¦تنزيل HTML (.html)
— Saved HTML presets ({n}) —¦— Modèles HTML enregistrés ({n}) —¦— قوالب HTML المحفوظة ({n}) —
— Saved PDF presets ({n}) —¦— Modèles PDF enregistrés ({n}) —¦— قوالب PDF المحفوظة ({n}) —
Préparation de l’aperçu HTML Starmath…¦Préparation de l’aperçu HTML Starmath…¦جارٍ تحضير معاينة HTML…
Préparation de l’aperçu PDF Starmath…¦Préparation de l’aperçu PDF Starmath…¦جارٍ تحضير معاينة PDF…
Retour au lecteur Starmath…¦Retour au lecteur Starmath…¦العودة إلى قارئ Starmath…
Title¦Titre¦العنوان
Origin¦Origine¦الأصل
Hide Title¦Masquer le titre¦إخفاء العنوان
Hide Provenance¦Masquer la provenance¦إخفاء المصدر
Hide Chapter¦Masquer le chapitre¦إخفاء الفصل
Hide ID¦Masquer l'identifiant¦إخفاء المعرّف
Hide Difficulty¦Masquer la difficulté¦إخفاء الصعوبة
Hide Origin¦Masquer l'origine¦إخفاء الأصل
Show {s}¦Afficher : {s}¦إظهار {s}
Dark¦Sombre¦داكن
Classic Print¦Impression classique¦طباعة كلاسيكية
National Exam A4¦Examen national A4¦الامتحان الوطني A4
Archival Vermilion¦Archive vermillon¦أرشيف قرمزي
TD Worksheet 2-Col¦Fiche de TD 2 col.¦ورقة تمارين موجهة بعمودين
Compact Quiz 3-Col¦Quiz compact 3 col.¦اختبار مضغوط بثلاثة أعمدة
Answer Key Folio¦Livret de corrigés¦دفتر الأجوبة
Bilingual FR/EN¦Bilingue FR/EN¦ثنائي اللغة FR/EN
Bilingual Reader¦Lecteur bilingue¦قارئ ثنائي اللغة
Blueprint Drafting¦Plan technique¦مخطط هندسي
Obsidian Night¦Nuit d'obsidienne¦ليل السَّبَج
Bac SM Official¦Bac SM officiel¦الباك علوم رياضية الرسمي
SAT Prep Letter¦Préparation SAT (Lettre)¦تحضير SAT
Prépa Colle Sheet¦Fiche de colle prépa¦ورقة استجواب الأقسام التحضيرية
Olympiad Shortlist¦Sélection olympiade¦قائمة الأولمبياد
Cotton Garnet¦Coton grenat¦قطني عقيقي
Journal Monograph¦Monographie¦دراسة علمية
Study Cards A5¦Fiches de révision A5¦بطاقات مراجعة A5
Midnight Teal¦Bleu canard nocturne¦أزرق مخضر ليلي
Ink Saver Draft¦Brouillon économique¦مسودة موفرة للحبر
Swiss Grid Red¦Grille suisse rouge¦شبكة سويسرية حمراء
Nordic Frost¦Givre nordique¦صقيع شمالي
Oxford Navy¦Bleu marine Oxford¦أزرق أكسفورد
Espresso Press¦Presse expresso¦طبعة إسبريسو
Cheat Sheet 3-Col¦Aide-mémoire 3 col.¦ملخص بثلاثة أعمدة
Cheat Sheet Dense¦Aide-mémoire dense¦ملخص مكثف
Chalkboard Slate¦Tableau ardoise¦سبورة أردوازية
Mono Code Sheet¦Feuille style code¦ورقة بخط الشيفرة
Terracotta Studio¦Atelier terre cuite¦استوديو طيني
High Contrast Print¦Impression à fort contraste¦طباعة عالية التباين
Cobalt Laboratory¦Laboratoire cobalt¦مختبر كوبالت
Plum Anthology¦Anthologie prune¦مختارات برقوقية
Emerald Notebook¦Cahier émeraude¦دفتر زمردي
Amber Warm Read¦Lecture ambrée¦قراءة كهرمانية دافئة
Graphite Minimal¦Graphite minimal¦غرافيت بسيط
B5 Textbook¦Manuel B5¦كتاب مدرسي B5
Indigo Dark Studio¦Atelier indigo sombre¦استوديو نيلي داكن
Crimson Review¦Révision cramoisie¦مراجعة قرمزية
Sandstone Paper¦Papier grès¦ورق رملي
Matrix Console¦Console Matrix¦شاشة ماتريكس
Dual Column Letter¦Lettre 2 colonnes¦رسالة بعمودين
Teacher Annotated¦Annoté enseignant¦مع حواشي الأستاذ
Triple Column Drill¦Entraînement 3 col.¦تدريب بثلاثة أعمدة
Slate & Gold Folio¦Folio ardoise et or¦صحيفة أردواز وذهب
Carbon & Copper¦Carbone et cuivre¦كربون ونحاس
Pocket Booklet A5¦Livret de poche A5¦كتيب جيب A5
Ocean Breeze 2-Col¦Brise marine 2 col.¦نسيم البحر بعمودين
Broadsheet 3-Col¦Grand format 3 col.¦صحيفة بثلاثة أعمدة
Royal Violet Exam¦Examen violet royal¦امتحان بنفسجي ملكي
Zen Blank Canvas¦Page zen vierge¦صفحة زن فارغة
Skip to main content¦Aller au contenu principal¦الانتقال إلى المحتوى الرئيسي
PDF reading and print toolbar¦Barre de lecture et d'impression PDF¦شريط قراءة وطباعة PDF
Exit PDF mode (Esc)¦Quitter le mode PDF (Échap)¦الخروج من وضع PDF (Esc)
Exit¦Quitter¦خروج
Show or hide PDF settings¦Afficher ou masquer les réglages PDF¦إظهار أو إخفاء إعدادات PDF
Settings¦Réglages¦الإعدادات
Generate and download PDF directly with JavaScript¦Générer et télécharger le PDF directement avec JavaScript¦إنشاء ملف PDF وتنزيله مباشرة
Generate PDF¦Générer le PDF¦إنشاء PDF
PDF options¦Options PDF¦خيارات PDF
PDF export and print options¦Options d'export et d'impression PDF¦خيارات تصدير وطباعة PDF
PDF and print options¦Options PDF et impression¦خيارات PDF والطباعة
PDF & Print Options¦Options PDF et impression¦خيارات PDF والطباعة
Paper¦Papier¦الورق
Paper size¦Format du papier¦حجم الورق
US Letter¦Lettre US¦رسالة أمريكية
Letter¦Lettre¦رسالة
Margins¦Marges¦الهوامش
Page margins¦Marges de page¦هوامش الصفحة
Compact¦Compactes¦مضغوطة
Standard¦Standard¦قياسية
Wide¦Larges¦عريضة
Colors¦Couleurs¦الألوان
PDF color mode¦Mode couleur PDF¦نمط ألوان PDF
Monochrome¦Monochrome¦أحادي اللون
Keep Palette¦Garder la palette¦الإبقاء على الألوان
Open Hints¦Indices ouverts¦التلميحات المفتوحة
Include open hints in PDF¦Inclure les indices ouverts dans le PDF¦تضمين التلميحات المفتوحة في PDF
Include¦Inclure¦تضمين
Hide¦Masquer¦إخفاء
Download PDF (.pdf)¦Télécharger le PDF (.pdf)¦تنزيل PDF (.pdf)
Preview and download self-contained HTML¦Prévisualiser et télécharger un HTML autonome¦معاينة وتنزيل ملف HTML مستقل
Export HTML (.html)¦Exporter en HTML (.html)¦تصدير HTML (.html)
Download filtered exercises as JSON¦Télécharger les exercices filtrés en JSON¦تنزيل التمارين المصفاة بصيغة JSON
Export JSON (.json)¦Exporter en JSON (.json)¦تصدير JSON (.json)
Toggle light or dark mode¦Basculer en mode clair ou sombre¦التبديل بين الوضع الفاتح والداكن
Enable dark mode¦Activer le mode sombre¦تفعيل الوضع الداكن
Enable light mode¦Activer le mode clair¦تفعيل الوضع الفاتح
Switch to light mode¦Passer en mode clair¦التبديل إلى الوضع الفاتح
Switch to dark mode¦Passer en mode sombre¦التبديل إلى الوضع الداكن
Language¦Langue¦اللغة
Language in PDF mode¦Langue en mode PDF¦اللغة في وضع PDF
Layout¦Mise en page¦التخطيط
PDF column layout¦Colonnes du PDF¦أعمدة PDF
{n} col¦{n} col.¦{n} عمود
{n} Col¦{n} col.¦{n} عمود
{n} column¦{n} colonne¦{n} عمود
{n} columns¦{n} colonnes¦{n} أعمدة
Content¦Contenu¦المحتوى
Show or hide BIOF chapters table of contents¦Afficher ou masquer la table des matières BIOF¦إظهار أو إخفاء فهرس فصول BIOF
Table of contents: ON¦Table des matières : OUI¦الفهرس: مفعّل
Table of contents: OFF¦Table des matières : NON¦الفهرس: معطّل
Include or hide solutions when printing¦Inclure ou masquer les solutions à l'impression¦تضمين أو إخفاء الحلول عند الطباعة
Solutions: ON¦Solutions : OUI¦الحلول: مفعّلة
Solutions: OFF¦Solutions : NON¦الحلول: معطّلة
Show exercise ID and chapter¦Afficher l'identifiant et le chapitre¦إظهار معرّف التمرين والفصل
Metadata¦Métadonnées¦البيانات الوصفية
Quick Export¦Export rapide¦تصدير سريع
Download a standalone printable HTML file¦Télécharger un fichier HTML imprimable autonome¦تنزيل ملف HTML مستقل قابل للطباعة
Paper palette¦Palette du papier¦ألوان الورق
PDF paper color palette¦Palette de couleurs du papier PDF¦لوحة ألوان ورق PDF
PDF paper palette¦Palette du papier PDF¦ألوان ورق PDF
Palette¦Palette¦لوحة الألوان
Archival Press — crisp white & vermilion¦Presse d'archive — blanc net et vermillon¦طبعة أرشيفية — أبيض ناصع وقرمزي
Archival¦Archive¦أرشيفي
Archival Press¦Presse d'archive¦طبعة أرشيفية
Archival Press (White)¦Presse d'archive (blanc)¦طبعة أرشيفية (أبيض)
Monochrome Print — high-contrast black & white¦Impression monochrome — noir et blanc contrasté¦طباعة أحادية — أبيض وأسود عالي التباين
Mono Print¦Impression N&B¦طباعة أحادية
Monochrome Print¦Impression monochrome¦طباعة أحادية اللون
Monochrome Print (B&W)¦Impression monochrome (N&B)¦طباعة أحادية (أبيض وأسود)
Cotton Rag — natural white & garnet¦Papier coton — blanc naturel et grenat¦ورق قطني — أبيض طبيعي وعقيقي
Cotton¦Coton¦قطني
Cotton Rag¦Papier coton¦ورق قطني
Cotton Rag (Natural)¦Papier coton (naturel)¦ورق قطني (طبيعي)
Mineral Slate — cool paper & steel cobalt¦Ardoise minérale — papier froid et cobalt¦أردواز معدني — ورق بارد وأزرق فولاذي
Mineral¦Minéral¦معدني
Mineral Slate¦Ardoise minérale¦أردواز معدني
Mineral Slate (Steel Blue)¦Ardoise minérale (bleu acier)¦أردواز معدني (أزرق فولاذي)
Botanical Linen — pale sage-stone & pine¦Lin botanique — sauge pâle et pin¦كتان نباتي — ميرمية فاتحة وصنوبري
Linen¦Lin¦كتان
Botanical Linen¦Lin botanique¦كتان نباتي
Botanical Linen (Pine)¦Lin botanique (pin)¦كتان نباتي (صنوبري)
Library Vellum — warm parchment & umber¦Vélin de bibliothèque — parchemin chaud et ombre¦رق المكتبة — ورق دافئ وبني
Vellum¦Vélin¦رَقّ
Library Vellum¦Vélin de bibliothèque¦رَقّ المكتبة
Library Vellum (Parchment)¦Vélin de bibliothèque (parchemin)¦رَقّ المكتبة (عتيق)
Drafting Sheet — pale technical blue¦Feuille de dessin — bleu technique pâle¦ورقة رسم — أزرق تقني فاتح
Drafting¦Dessin¦رسم هندسي
Drafting Sheet¦Feuille de dessin¦ورقة رسم هندسي
Drafting Sheet (Blueprint)¦Feuille de dessin (plan bleu)¦ورقة رسم (مخطط أزرق)
Night Folio — deep carbon & brass¦Folio de nuit — carbone profond et laiton¦صحيفة ليلية — فحمي ونحاسي
Night Folio¦Folio de nuit¦صحيفة ليلية
Night Folio (Carbon Dark)¦Folio de nuit (carbone foncé)¦صحيفة ليلية (فحمي داكن)
Typography & Figures¦Typographie et figures¦الخطوط والأشكال
Typography¦Typographie¦الخطوط
Body font¦Police du texte¦خط النص
PDF body font¦Police du texte PDF¦خط نص PDF
Formula font¦Police des formules¦خط الصيغ
PDF formula font¦Police des formules PDF¦خط صيغ PDF
Match body font¦Comme le texte¦مثل خط النص
Sans (Clean)¦Sans empattement¦بدون زوائد
Monospace¦Chasse fixe¦عرض ثابت
Font size¦Taille de police¦حجم الخط
PDF font size in points¦Taille de police PDF en points¦حجم خط PDF بالنقاط
Line spacing¦Interligne¦تباعد الأسطر
PDF line spacing¦Interligne PDF¦تباعد أسطر PDF
Normal¦Normal¦عادي
Relaxed¦Aéré¦مريح
Exercise gap¦Écart entre exercices¦المسافة بين التمارين
Spacing between exercises¦Espacement entre les exercices¦التباعد بين التمارين
Exercise spacing¦Espacement des exercices¦تباعد التمارين
Tight¦Serré¦ضيق
Spacious¦Spacieux¦واسع
Figures¦Figures¦الأشكال
Figures ({n})¦Figures ({n})¦الأشكال ({n})
Figure¦Figure¦شكل
PDF figure alignment¦Alignement des figures PDF¦محاذاة أشكال PDF
Align left¦Aligner à gauche¦محاذاة لليسار
Align center¦Centrer¦توسيط
Align right¦Aligner à droite¦محاذاة لليمين
Float right (1 col)¦Flottant à droite (1 col.)¦عائم يمينًا (عمود واحد)
Fig size¦Taille des fig.¦حجم الأشكال
PDF figure size¦Taille des figures PDF¦حجم أشكال PDF
Small (55%)¦Petite (55 %)¦صغير (55%)
Medium (80%)¦Moyenne (80 %)¦متوسط (80%)
Full (100%)¦Pleine (100 %)¦كامل (100%)
Fig fit¦Cadrage des fig.¦ملاءمة الأشكال
PDF figure framing¦Cadrage des figures PDF¦تأطير أشكال PDF
Contain¦Ajuster¦احتواء
Cover¦Remplir¦تغطية
Keep original figure colors¦Garder les couleurs d'origine des figures¦الإبقاء على ألوان الأشكال الأصلية
Toggle sidebar¦Afficher/masquer le panneau latéral¦إظهار/إخفاء الشريط الجانبي
Toggle filters and files sidebar¦Afficher/masquer le panneau filtres et fichiers¦إظهار/إخفاء لوحة المرشحات والملفات
Starmath — Home¦Starmath — Accueil¦Starmath — الرئيسية
Starmath emblem¦Emblème Starmath¦شعار Starmath
Generator prompt¦Prompt générateur¦أمر التوليد
Open generator prompt builder (with theorems & fixed chapter)¦Ouvrir le générateur de prompt (théorèmes et chapitre fixé)¦فتح منشئ الأوامر (مع النظريات وفصل محدد)
Prompt¦Prompt¦الأمر
Copy generator prompt with theorems to clipboard¦Copier le prompt avec les théorèmes¦نسخ أمر التوليد مع النظريات
Copy generator prompt with theorems¦Copier le prompt avec les théorèmes¦نسخ أمر التوليد مع النظريات
Upload exercises JSON, compare & merge theorems, manage local files¦Importer des exercices JSON, fusionner les théorèmes, gérer les fichiers¦رفع تمارين JSON ودمج النظريات وإدارة الملفات
Files¦Fichiers¦الملفات
Open activity calendar, daily goal calculator, and contribution graph¦Ouvrir le calendrier d'activité, l'objectif et le graphique¦فتح تقويم النشاط وحاسبة الهدف والرسم البياني
Activity¦Activité¦النشاط
Interface language¦Langue de l'interface¦لغة الواجهة
English UI¦Interface en anglais¦واجهة إنجليزية
Interface en français¦Interface en français¦واجهة فرنسية
Customize¦Personnaliser¦تخصيص
Toggle theme¦Changer de thème¦تبديل المظهر
Theme¦Thème¦المظهر
Reload¦Recharger¦تحديث
Local access blocked in file:// mode¦Accès local bloqué en mode file://¦الوصول المحلي محظور في وضع file://
— To allow loading¦— Pour charger¦— للسماح بتحميل
and its indexed exercise files, start a local HTTP server in this folder:¦et ses fichiers d'exercices, lancez un serveur HTTP local dans ce dossier :¦وملفات التمارين المفهرسة، شغّل خادم HTTP محليًا في هذا المجلد:
Copy¦Copier¦نسخ
Filters and loaded files¦Filtres et fichiers chargés¦المرشحات والملفات المحمّلة
Filters & files¦Filtres et fichiers¦المرشحات والملفات
Close panel¦Fermer le panneau¦إغلاق اللوحة
Filters¦Filtres¦المرشحات
Reset¦Réinitialiser¦إعادة ضبط
Status¦Statut¦الحالة
Multi-select¦Multi-sélection¦تحديد متعدد¦Multi-sélection
Show all exercises¦Afficher tous les exercices¦عرض كل التمارين
All¦Tout¦الكل
Toggle exercises to do (multi-select)¦Exercices à faire (multi-sélection)¦التمارين المطلوبة (تحديد متعدد)
To do¦À faire¦للإنجاز¦À faire
Toggle solved exercises (multi-select)¦Exercices résolus (multi-sélection)¦التمارين المحلولة (تحديد متعدد)
Solved¦Résolu¦محلول¦Résolu
Toggle unmarked exercises (multi-select)¦Exercices non marqués (multi-sélection)¦التمارين غير المعلّمة (تحديد متعدد)
None¦Aucun¦بلا¦Rien
BIOF Chapter¦Chapitre BIOF¦فصل BIOF
All chapters¦Tous les chapitres¦كل الفصول
Filter by BIOF chapters¦Filtrer par chapitre BIOF¦تصفية حسب فصول BIOF
Search chapters…¦Rechercher un chapitre…¦ابحث في الفصول…
Search chapters¦Rechercher des chapitres¦البحث في الفصول
Provenance¦Provenance¦المصدر
All sources¦Toutes les sources¦كل المصادر
Filter by source provenance¦Filtrer par provenance¦تصفية حسب المصدر
Search sources…¦Rechercher une source…¦ابحث في المصادر…
Search provenances¦Rechercher des provenances¦البحث في المصادر
Difficulty (AoPS scale 0–10)¦Difficulté (échelle AoPS 0–10)¦الصعوبة (سلم AoPS من 0 إلى 10)
Min¦Min¦الأدنى
Max¦Max¦الأقصى
Minimum AoPS difficulty¦Difficulté AoPS minimale¦أدنى صعوبة AoPS
Maximum AoPS difficulty¦Difficulté AoPS maximale¦أقصى صعوبة AoPS
to¦à¦إلى
AoPS difficulty tier presets¦Niveaux de difficulté AoPS¦مستويات صعوبة AoPS
Foundational (< 1.00)¦Fondamental (< 1,00)¦أساسي (< 1.00)
Standard (1.00–1.74)¦Standard (1,00–1,74)¦قياسي (1.00–1.74)
Intermediate (1.75–2.49)¦Intermédiaire (1,75–2,49)¦متوسط (1.75–2.49)
Challenging & Olympiad (≥ 2.50)¦Difficile et olympiade (≥ 2,50)¦صعب وأولمبياد (≥ 2.50)
Concept / Theorem used¦Concept / théorème utilisé¦المفهوم / النظرية المستعملة
All concepts¦Tous les concepts¦كل المفاهيم
Filter by concepts and theorems¦Filtrer par concepts et théorèmes¦تصفية حسب المفاهيم والنظريات
Search concepts…¦Rechercher un concept…¦ابحث في المفاهيم…
Search concepts and theorems¦Rechercher concepts et théorèmes¦البحث في المفاهيم والنظريات
All exercises¦Tous les exercices¦كل التمارين
With figure(s)¦Avec figure(s)¦مع أشكال
Without figures¦Sans figure¦بدون أشكال
With sub-questions¦Avec sous-questions¦مع أسئلة فرعية
Standalone (no sub-questions)¦Simple (sans sous-questions)¦مستقل (بدون أسئلة فرعية)
Origin & Authenticity¦Origine et authenticité¦الأصل والأصالة
Source language¦Langue source¦لغة المصدر
All languages¦Toutes les langues¦كل اللغات
Original in English (EN)¦Original en anglais (EN)¦الأصل بالإنجليزية (EN)
Original in French (FR)¦Original en français (FR)¦الأصل بالفرنسية (FR)
Both extracted (EN & FR)¦Les deux extraits (EN et FR)¦كلاهما مستخرج (EN و FR)
Both synthetic / translated¦Les deux synthétiques / traduits¦كلاهما مولّد / مترجم
Exercise authenticity¦Authenticité de l'exercice¦أصالة التمرين
Identical to source¦Identique à la source¦مطابق للمصدر
Minor wording edit¦Retouche mineure¦تعديل طفيف في الصياغة
Typo / error fixed¦Coquille / erreur corrigée¦تصحيح خطأ
Altered / adapted¦Modifié / adapté¦معدّل / مكيّف
Stmt EN¦Énoncé EN¦النص EN
Stmt FR¦Énoncé FR¦النص FR
Ans EN¦Réponse EN¦الجواب EN
Ans FR¦Réponse FR¦الجواب FR
Extracted¦Extrait¦مستخرج
Synthetic¦Synthétique¦مولّد
Synthetic / translated¦Synthétique / traduit¦مولّد / مترجم¦Synthétique / traduit
Synthetic / translated (EN)¦Synthétique / traduit (EN)¦مولّد / مترجم (EN)
Synthetic / translated (FR)¦Synthétique / traduit (FR)¦مولّد / مترجم (FR)¦Synthétique / traduit (FR)
Synthetic / translated: {s}¦Synthétique / traduit : {s}¦مولّد / مترجم: {s}
Progress¦Progression¦التقدم
JSON file storing exercise statuses¦Fichier JSON des statuts d'exercices¦ملف JSON لحالات التمارين
Open calendar, daily goal, and GitHub-style activity graph¦Ouvrir le calendrier, l'objectif et le graphique d'activité¦فتح التقويم والهدف اليومي ورسم النشاط
Daily goal¦Objectif du jour¦الهدف اليومي¦Objectif du jour
{n}d streak¦série de {n} j¦سلسلة {n} يوم
Calendar & graph →¦Calendrier et graphique →¦التقويم والرسم ←
Collections¦Collections¦المجموعات
Export all collections (JSON)¦Exporter toutes les collections (JSON)¦تصدير كل المجموعات (JSON)
Export¦Exporter¦تصدير
Create a new exercise collection¦Créer une collection d'exercices¦إنشاء مجموعة تمارين جديدة
+ New¦+ Nouveau¦+ جديد
Collection name…¦Nom de la collection…¦اسم المجموعة…
New collection name¦Nom de la nouvelle collection¦اسم المجموعة الجديدة
Add¦Ajouter¦إضافة
Exercise collections¦Collections d'exercices¦مجموعات التمارين
Loaded files¦Fichiers chargés¦الملفات المحمّلة
Loading…¦Chargement…¦جارٍ التحميل…
All files¦Tous les fichiers¦كل الملفات
Select a manifest JSON file¦Choisir un fichier manifeste JSON¦اختر ملف الفهرس JSON
Display options¦Options d'affichage¦خيارات العرض
Show translated statements¦Afficher les énoncés traduits¦عرض نصوص التمارين المترجمة
Show translated solutions¦Afficher les solutions traduites¦عرض الحلول المترجمة
Show origin labels¦Afficher les étiquettes d'origine¦عرض علامات الأصل
Hide borders¦Masquer les bordures¦إخفاء الإطارات
Select paper palette for reader mode¦Palette papier du mode lecture¦اختر ألوان الورق لوضع القراءة
Reading comfort¦Confort de lecture¦راحة القراءة
Brightness¦Luminosité¦السطوع
Contrast¦Contraste¦التباين
Night warmth¦Chaleur nocturne¦الدفء الليلي
Text size¦Taille du texte¦حجم النص
Ignore brightness on figures¦Ignorer la luminosité sur les figures¦استثناء الأشكال من السطوع
Comfort presets¦Préréglages de confort¦إعدادات الراحة
Soft¦Doux¦ناعم
Night¦Nuit¦ليلي
Library overview¦Aperçu de la bibliothèque¦نظرة على المكتبة
Bilingual Math Exercises¦Exercices de maths bilingues¦تمارين الرياضيات ثنائية اللغة
Search and display¦Recherche et affichage¦البحث والعرض
Search math, theorems, ID, chap:, src:, diff:>={n}…¦Rechercher maths, théorèmes, ID, chap:, src:, diff:>={n}…¦ابحث في الرياضيات والنظريات والمعرّف، chap:، src:، diff:>={n}…
Search exercises¦Rechercher des exercices¦البحث في التمارين
Clear search (Esc)¦Effacer la recherche (Échap)¦مسح البحث (Esc)
Clear search¦Effacer la recherche¦مسح البحث
Search operators & shortcuts¦Opérateurs de recherche et raccourcis¦معاملات البحث والاختصارات
Search syntax help¦Aide sur la recherche¦مساعدة صيغة البحث
Search syntax¦Syntaxe de recherche¦صيغة البحث
Search Syntax¦Syntaxe de recherche¦صيغة البحث
Close¦Fermer¦إغلاق
"phrase"¦"phrase"¦"عبارة"
Exact match¦Correspondance exacte¦تطابق تام
Either term¦L'un des deux termes¦أحد المصطلحين
-term¦-terme¦-مصطلح
Exclude¦Exclure¦استبعاد
AoPS rating¦Note AoPS¦تقييم AoPS
Theorem¦Théorème¦النظرية
Chapter¦Chapitre¦الفصل
With figure¦Avec figure¦مع شكل
Language display mode¦Mode d'affichage des langues¦نمط عرض اللغات
Show Solutions¦Voir les solutions¦عرض الحلول
Export filtered exercises as PDF, HTML, or JSON¦Exporter les exercices filtrés en PDF, HTML ou JSON¦تصدير التمارين المصفاة بصيغة PDF أو HTML أو JSON
Export format¦Format d'export¦صيغة التصدير
Export active view¦Exporter la vue actuelle¦تصدير العرض الحالي
Export PDF¦Exporter en PDF¦تصدير PDF
Preview PDF sheet & download (.pdf)¦Aperçu de la feuille PDF et téléchargement (.pdf)¦معاينة ورقة PDF وتنزيلها (.pdf)
Export HTML¦Exporter en HTML¦تصدير HTML
Preview styled web sheet (.html)¦Aperçu de la feuille web (.html)¦معاينة ورقة الويب (.html)
Filtered JSON¦JSON filtré¦JSON المصفى
Structured dataset (.json)¦Données structurées (.json)¦بيانات منظمة (.json)
Loading manifest.json…¦Chargement de manifest.json…¦جارٍ تحميل manifest.json…
Mise en page Starmath…¦Mise en page Starmath…¦تنسيق Starmath…
{n} exercises¦{n} exercices¦{n} تمرين
{n} exercise¦{n} exercice¦{n} تمرين
{n} exercises shown¦{n} exercices affichés¦{n} تمرين معروض
{n} exercise shown¦{n} exercice affiché¦{n} تمرين معروض
{n} exercises in {s}¦{n} exercices dans {s}¦{n} تمرين في {s}
Exit collection filter¦Quitter le filtre de collection¦إلغاء تصفية المجموعة
Interactive column layout¦Disposition en colonnes¦تخطيط الأعمدة
Cols¦Col.¦أعمدة
Automatic columns based on screen width¦Colonnes selon la largeur de l'écran¦أعمدة تلقائية حسب عرض الشاشة
Automatic ({n} column at current width)¦Automatique ({n} colonne à cette largeur)¦تلقائي ({n} عمود بهذا العرض)
Automatic ({n} columns at current width)¦Automatique ({n} colonnes à cette largeur)¦تلقائي ({n} أعمدة بهذا العرض)
Auto¦Auto¦تلقائي
Per page¦Par page¦لكل صفحة
Exercises per page¦Exercices par page¦عدد التمارين في الصفحة
Exercise selection and bulk actions¦Sélection et actions groupées¦تحديد التمارين والإجراءات الجماعية
Select all exercises matching current filters¦Sélectionner tous les exercices filtrés¦تحديد كل التمارين المطابقة للمرشحات
Select all (¦Tout sélectionner (¦تحديد الكل (
Select or toggle exercises on current page¦Sélectionner les exercices de la page¦تحديد تمارين الصفحة الحالية
Page¦Page¦الصفحة
Page ({n})¦Page ({n})¦الصفحة ({n})
{n} selected¦{n} sélectionnés¦{n} محدد
Deselect¦Désélectionner¦إلغاء التحديد¦Tout désélectionner
Mark all selected exercises as solved¦Marquer la sélection comme résolue¦تعليم المحدد كمحلول
Mark solved¦Marquer résolus¦تعليم كمحلول¦Marquer résolus
Mark all selected exercises as to do¦Marquer la sélection comme à faire¦تعليم المحدد للإنجاز
Export selected exercises as PDF¦Exporter la sélection en PDF¦تصدير المحدد بصيغة PDF
Export selected exercises as HTML¦Exporter la sélection en HTML¦تصدير المحدد بصيغة HTML
Export selected exercises as JSON¦Exporter la sélection en JSON¦تصدير المحدد بصيغة JSON
Table of contents¦Table des matières¦الفهرس
Table of Contents¦Table des matières¦الفهرس¦Table des matières
Exercise list¦Liste des exercices¦قائمة التمارين
No exercises loaded¦Aucun exercice chargé¦لم يتم تحميل أي تمرين
Copy command¦Copier la commande¦نسخ الأمر
Reload manifest¦Recharger le manifeste¦إعادة تحميل الفهرس
Reset filters¦Réinitialiser les filtres¦إعادة ضبط المرشحات
Exercise pagination¦Pagination des exercices¦صفحات التمارين
First page¦Première page¦الصفحة الأولى
Previous page¦Page précédente¦الصفحة السابقة
Prev¦Préc.¦السابق
Page numbers¦Numéros de page¦أرقام الصفحات
Next page¦Page suivante¦الصفحة التالية
Next¦Suiv.¦التالي
Last page¦Dernière page¦الصفحة الأخيرة
Go to page number¦Aller à la page¦الانتقال إلى الصفحة
Go¦Aller¦انتقال
Options¦Options¦خيارات
Relative manifest path¦Chemin relatif du manifeste¦المسار النسبي للفهرس
Examples:¦Exemples :¦أمثلة:
or¦ou¦أو
Enable LaTeX rendering via KaTeX¦Activer le rendu LaTeX avec KaTeX¦تفعيل عرض LaTeX عبر KaTeX
Restore defaults¦Valeurs par défaut¦استعادة الافتراضي
Cancel¦Annuler¦إلغاء
Apply¦Appliquer¦تطبيق
Close activity panel¦Fermer le panneau d'activité¦إغلاق لوحة النشاط
Daily goal and statistics¦Objectif du jour et statistiques¦الهدف اليومي والإحصائيات
Adjust daily goal¦Ajuster l'objectif du jour¦ضبط الهدف اليومي
Decrease daily goal¦Diminuer l'objectif¦إنقاص الهدف
Increase daily goal¦Augmenter l'objectif¦زيادة الهدف
Exercises per day goal¦Objectif d'exercices par jour¦عدد التمارين المستهدف يوميًا
{n} remaining today¦{n} restants aujourd'hui¦بقي {n} اليوم
Goal reached ✓¦Objectif atteint ✓¦تم تحقيق الهدف ✓¦Objectif atteint ✓
Current streak¦Série actuelle¦السلسلة الحالية¦Série actuelle
Best streak¦Meilleure série¦أفضل سلسلة¦Meilleure série
Total solved¦Total résolus¦مجموع المحلول¦Total résolus
Active days¦Jours actifs¦أيام النشاط¦Jours actifs
Goal Calculator¦Calculateur d'objectif¦حاسبة الهدف
Daily Goal Calculator¦Calculateur d'objectif journalier¦حاسبة الهدف اليومي¦Calculateur d'objectif journalier
Apply goal¦Appliquer l'objectif¦تطبيق الهدف
Exercises¦Exercices¦التمارين
Filtered selection¦Sélection filtrée¦التحديد المصفى
Unsolved in selection¦Non résolus dans la sélection¦غير المحلولة في التحديد
Marked To do¦Marqués « à faire »¦المعلّمة للإنجاز
Custom count¦Nombre personnalisé¦عدد مخصص
Count¦Nombre¦العدد
Duration¦Durée¦المدة
days¦jours¦أيام
weeks¦semaines¦أسابيع
months¦mois¦أشهر
Study days / wk¦Jours d'étude / sem.¦أيام الدراسة / أسبوع
{n} days¦{n} jours¦{n} أيام
Or target date¦Ou date cible¦أو التاريخ المستهدف
Recommended¦Recommandé¦الموصى به
{n} ex./day¦{n} ex./jour¦{n} تمرين/يوم
{n} ex./study day¦{n} ex./jour d'étude¦{n} تمرين/يوم دراسة
{n} study days¦{n} jours d'étude¦{n} يوم دراسة
Finish: —¦Fin : —¦الانتهاء: —
Finish: {s}¦Fin : {s}¦الانتهاء: {s}
Contribution graph¦Graphique d'activité¦رسم النشاط¦Graphique d'activité (style GitHub)
{n} solved¦{n} résolus¦{n} محلول
Contribution graph year¦Année du graphique¦سنة الرسم البياني
Less¦Moins¦أقل¦Moins
More¦Plus¦أكثر¦Plus
Mon¦Lun¦الإثنين¦Lun
Wed¦Mer¦الأربعاء¦Mer
Fri¦Ven¦الجمعة¦Ven
Daily solved exercises contribution heatmap¦Carte des exercices résolus par jour¦خريطة التمارين المحلولة يوميًا
Calendar and daily log¦Calendrier et journal¦التقويم والسجل اليومي
Activity & Daily Goal¦Activité et objectif journalier¦النشاط والهدف اليومي¦Activité & Objectif journalier
Select month¦Choisir le mois¦اختر الشهر
Select year¦Choisir l'année¦اختر السنة
Calendar view mode¦Mode du calendrier¦نمط التقويم
Month¦Mois¦شهر¦Mois
Year¦Année¦سنة¦Année
Previous¦Précédent¦السابق
Previous period¦Période précédente¦الفترة السابقة
Today¦Aujourd'hui¦اليوم¦Aujourd'hui
Next period¦Période suivante¦الفترة التالية
Open¦Voir¦عرض¦Voir
January¦Janvier¦يناير
February¦Février¦فبراير
March¦Mars¦مارس
April¦Avril¦أبريل
May¦Mai¦ماي
June¦Juin¦يونيو
July¦Juillet¦يوليوز
August¦Août¦غشت
September¦Septembre¦شتنبر
October¦Octobre¦أكتوبر
November¦Novembre¦نونبر
December¦Décembre¦دجنبر
January {n}¦Janvier {n}¦يناير {n}
February {n}¦Février {n}¦فبراير {n}
March {n}¦Mars {n}¦مارس {n}
April {n}¦Avril {n}¦أبريل {n}
May {n}¦Mai {n}¦ماي {n}
June {n}¦Juin {n}¦يونيو {n}
July {n}¦Juillet {n}¦يوليوز {n}
August {n}¦Août {n}¦غشت {n}
September {n}¦Septembre {n}¦شتنبر {n}
October {n}¦Octobre {n}¦أكتوبر {n}
November {n}¦Novembre {n}¦نونبر {n}
December {n}¦Décembre {n}¦دجنبر {n}
Monthly solve calendar¦Calendrier mensuel des résolutions¦التقويم الشهري للحل
Full year overview¦Vue de l'année complète¦نظرة على السنة كاملة
Goal: {n}¦Objectif : {n}¦الهدف: {n}
No exercises solved on this date yet.¦Aucun exercice résolu à cette date.¦لم يُحل أي تمرين في هذا التاريخ بعد.
Local Files & Theorem Merge¦Fichiers locaux et fusion des théorèmes¦الملفات المحلية ودمج النظريات
Upload generated exercise JSON files and merge theorems without losing existing entries¦Importez des exercices JSON et fusionnez les théorèmes sans rien perdre¦ارفع ملفات تمارين JSON وادمج النظريات دون فقدان الموجود
Close files dialog¦Fermer la fenêtre des fichiers¦إغلاق نافذة الملفات
Library management tabs¦Onglets de gestion¦تبويبات إدارة المكتبة
Upload Exercises JSON¦Importer des exercices JSON¦رفع تمارين JSON
Compare & Merge Theorems¦Comparer et fusionner les théorèmes¦مقارنة ودمج النظريات
Files on Disk¦Fichiers sur le disque¦الملفات على القرص
Local Node server API not reachable. Start with¦Serveur Node local inaccessible. Lancez avec¦خادم Node المحلي غير متاح. شغّله بالأمر
to save files directly to disk.¦pour enregistrer directement sur le disque.¦لحفظ الملفات مباشرة على القرص.
Choose or drop a generated exercises JSON file¦Choisissez ou déposez un fichier d'exercices JSON¦اختر أو اسحب ملف تمارين JSON
Saved straight to¦Enregistré directement dans¦يُحفظ مباشرة في
and registered in¦et inscrit dans¦ويُسجَّل في
Filename¦Nom du fichier¦اسم الملف
Display title¦Titre affiché¦العنوان المعروض
Generated Set — Analysis¦Série générée — Analyse¦مجموعة مولّدة — التحليل
Overwrite if a file with this name already exists¦Écraser si un fichier porte déjà ce nom¦استبدال الملف إن وُجد بالاسم نفسه
Save to library¦Enregistrer dans la bibliothèque¦حفظ في المكتبة
Choose or drop a generated theorems JSON file¦Choisissez ou déposez un fichier de théorèmes JSON¦اختر أو اسحب ملف نظريات JSON
Compared against existing¦Comparé au fichier existant¦يُقارن مع الملف الموجود
— existing entries are always preserved untouched¦— les entrées existantes sont toujours conservées¦— تبقى العناصر الموجودة دون تغيير
Merge selected new theorems¦Fusionner les théorèmes sélectionnés¦دمج النظريات الجديدة المحددة
Loading files…¦Chargement des fichiers…¦جارٍ تحميل الملفات…
Refresh¦Actualiser¦تحديث
Refreshing…¦Actualisation…¦جارٍ التحديث…
{n} files · {n} exercises · {n} theorems¦{n} fichiers · {n} exercices · {n} théorèmes¦{n} ملفات · {n} تمرين · {n} نظرية
{n} files¦{n} fichiers¦{n} ملفات
{n} file¦{n} fichier¦{n} ملف
{n} theorems¦{n} théorèmes¦{n} نظرية
No exercise JSON files registered yet.¦Aucun fichier d'exercices enregistré.¦لا توجد ملفات تمارين مسجلة بعد.
Delete¦Supprimer¦حذف
Confirm?¦Confirmer ?¦تأكيد؟
Failed to load files¦Échec du chargement des fichiers¦تعذر تحميل الملفات
Local server unavailable¦Serveur local indisponible¦الخادم المحلي غير متاح
Existing kept¦Existants conservés¦الموجودة المحفوظة
Exact matches¦Correspondances exactes¦تطابقات تامة
Near duplicates¦Quasi-doublons¦شبه مكررة
New theorems¦Nouveaux théorèmes¦نظريات جديدة
New theorems to add¦Nouveaux théorèmes à ajouter¦نظريات جديدة للإضافة
Preserved exact matches (existing kept untouched)¦Correspondances exactes (existants conservés)¦تطابقات تامة (الموجودة دون تغيير)
All uploaded theorems already exist in theorems.json.¦Tous les théorèmes importés existent déjà.¦كل النظريات المرفوعة موجودة مسبقًا.
PDF Export Preview¦Aperçu de l'export PDF¦معاينة تصدير PDF
JSON Export Preview¦Aperçu de l'export JSON¦معاينة تصدير JSON
HTML Export Preview¦Aperçu de l'export HTML¦معاينة تصدير HTML
Selected only¦Sélection uniquement¦المحدد فقط
Switch back to all filtered exercises¦Revenir à tous les exercices filtrés¦العودة إلى كل التمارين المصفاة
Preview zoom¦Zoom de l'aperçu¦تكبير المعاينة
Zoom out¦Dézoomer¦تصغير
Zoom in¦Zoomer¦تكبير
Reset zoom ({n}%)¦Réinitialiser le zoom ({n} %)¦إعادة ضبط التكبير ({n}%)
Reset zoom to {n}%¦Revenir au zoom {n} %¦إرجاع التكبير إلى {n}%
Fit width¦Ajuster à la largeur¦ملاءمة العرض
Fit page width¦Ajuster à la largeur de page¦ملاءمة عرض الصفحة
Fit¦Ajuster¦ملاءمة
Close preview¦Fermer l'aperçu¦إغلاق المعاينة
Export style presets¦Styles d'export¦قوالب تنسيق التصدير
Preset¦Modèle¦القالب
Select saved style preset¦Choisir un style enregistré¦اختر قالبًا محفوظًا
— Saved presets —¦— Modèles enregistrés —¦— القوالب المحفوظة —
Save current style as a new preset¦Enregistrer le style comme nouveau modèle¦حفظ التنسيق الحالي كقالب جديد
Save preset¦Enregistrer le modèle¦حفظ القالب
Overwrite selected preset¦Écraser le modèle sélectionné¦استبدال القالب المحدد
Update¦Mettre à jour¦تحديث
Delete selected preset¦Supprimer le modèle sélectionné¦حذف القالب المحدد
Open visual gallery of all presets with multi-select & bulk actions¦Ouvrir la galerie des modèles (sélection multiple)¦فتح معرض القوالب مع التحديد المتعدد
Gallery ({n})¦Galerie ({n})¦المعرض ({n})
Preset name…¦Nom du modèle…¦اسم القالب…
New preset name¦Nom du nouveau modèle¦اسم القالب الجديد
Save¦Enregistrer¦حفظ
Preset visual gallery¦Galerie des modèles¦معرض القوالب
Gallery format filter¦Filtre de format¦تصفية حسب الصيغة
Filter presets…¦Filtrer les modèles…¦تصفية القوالب…
Filter presets¦Filtrer les modèles¦تصفية القوالب
All ({n})¦Tous ({n})¦الكل ({n})
Select all¦Tout sélectionner¦تحديد الكل
Clear¦Effacer¦مسح
Close gallery¦Fermer la galerie¦إغلاق المعرض
Bulk actions¦Actions groupées¦إجراءات جماعية
Bulk apply shadow¦Appliquer une ombre à la sélection¦تطبيق الظل على المحدد
Set Shadow…¦Choisir l'ombre…¦تعيين الظل…
Shadow: None¦Ombre : aucune¦الظل: بلا
Shadow: Soft¦Ombre : douce¦الظل: ناعم
Shadow: Hard offset¦Ombre : décalée¦الظل: حاد
Shadow: Accent¦Ombre : accent¦الظل: ملون
Bulk apply effect¦Appliquer un effet à la sélection¦تطبيق التأثير على المحدد
Set Effect…¦Choisir l'effet…¦تعيين التأثير…
Effect: None¦Effet : aucun¦التأثير: بلا
Effect: Top bar¦Effet : barre supérieure¦التأثير: شريط علوي
Effect: Double frame¦Effet : double cadre¦التأثير: إطار مزدوج
Effect: Tinted head¦Effet : en-tête teinté¦التأثير: رأس ملون
Toggle normal border on selected¦Activer/désactiver la bordure de la sélection¦تبديل الإطار للمحدد
Toggle border¦Bordure¦تبديل الإطار
Toggle lisière on selected¦Activer/désactiver la lisière de la sélection¦تبديل الشريط الجانبي للمحدد
Toggle lisière¦Lisière¦تبديل الشريط الجانبي
Duplicate¦Dupliquer¦تكرار
Export JSON¦Exporter JSON¦تصدير JSON
Delete selected¦Supprimer la sélection¦حذف المحدد
Preview language¦Langue de l'aperçu¦لغة المعاينة
More PDF export settings¦Autres réglages PDF¦إعدادات PDF إضافية
Colors & Spacing¦Couleurs et espacement¦الألوان والتباعد
Subq & Effects¦Sous-questions et effets¦الأسئلة الفرعية والتأثيرات
Content & Meta¦Contenu et métadonnées¦المحتوى والبيانات
Font size in points¦Taille de police en points¦حجم الخط بالنقاط
Page bg¦Fond de page¦خلفية الصفحة
Pick PDF page background color¦Couleur de fond de page PDF¦لون خلفية صفحة PDF
Text¦Texte¦النص
Pick PDF text color¦Couleur du texte PDF¦لون نص PDF
Accent¦Accent¦اللون المميز
Pick PDF accent color¦Couleur d'accent PDF¦اللون المميز في PDF
Box bg¦Fond des blocs¦خلفية الإطارات
Pick PDF box background color¦Couleur de fond des blocs PDF¦لون خلفية إطارات PDF
Border¦Bordure¦الإطار
Pick PDF normal border color¦Couleur de bordure PDF¦لون إطار PDF
Lisière¦Lisière¦الشريط الجانبي
Clean¦Épuré¦بسيط
Pick PDF left stripe lisière color¦Couleur de la lisière PDF¦لون الشريط الجانبي في PDF
Revert to palette colors¦Revenir aux couleurs de la palette¦العودة إلى ألوان اللوحة
Reset colors¦Réinitialiser les couleurs¦إعادة ضبط الألوان
Margin T¦Marge H¦الهامش العلوي
Margin R¦Marge D¦الهامش الأيمن
Margin B¦Marge B¦الهامش السفلي
Margin L¦Marge G¦الهامش الأيسر
{n}mm¦{n} mm¦{n} مم
Padding¦Marge interne¦الحشو الداخلي
Block margin¦Marge des blocs¦هامش الكتل
Margin & spacing for special blocks (Hints, TOC, blocks)¦Marges des blocs spéciaux (indices, table, blocs)¦هوامش الكتل الخاصة (التلميحات، الفهرس)
Sol. margin¦Marge sol.¦هامش الحل
Dedicated margin & padding around the Solution block¦Marges propres au bloc Solution¦هوامش خاصة بكتلة الحل
Dedicated margin & padding for the Solution block¦Marges propres au bloc Solution¦هوامش خاصة بكتلة الحل
Col gap¦Écart col.¦تباعد الأعمدة
Border w.¦Épais. bordure¦سمك الإطار
Lisière w.¦Épais. lisière¦سمك الشريط
Thickness of the left lisière stripe¦Épaisseur de la lisière gauche¦سمك الشريط الجانبي الأيسر
Toggle normal outer borders & separator rules¦Bordures extérieures et séparateurs¦الإطارات الخارجية والفواصل
Normal border¦Bordure normale¦إطار عادي
Toggle left accent bar (lisière) on solutions & hints¦Barre d'accent à gauche des solutions et indices¦شريط جانبي للحلول والتلميحات
Toggle left accent stripe on solutions & hints¦Liseré d'accent à gauche des solutions et indices¦شريط جانبي للحلول والتلميحات
Lisière (left bar)¦Lisière (barre gauche)¦الشريط الجانبي (يسار)
Left stripe¦Liseré gauche¦الشريط الأيسر
Header align¦Alignement de l'en-tête¦محاذاة الترويسة
Header Align¦Alignement de l'en-tête¦محاذاة الترويسة
Sheet header alignment¦Alignement de l'en-tête de feuille¦محاذاة ترويسة الورقة
Subq style¦Style sous-quest.¦نمط الأسئلة الفرعية
PDF subquestions visual style¦Style des sous-questions PDF¦نمط الأسئلة الفرعية في PDF
Plain¦Simple¦بسيط
Indented¦En retrait¦بإزاحة
Boxed¦Encadré¦مؤطر
Subq labels¦Numérotation¦ترقيم الأسئلة
PDF subquestion numbering¦Numérotation des sous-questions PDF¦ترقيم الأسئلة الفرعية في PDF
Subq gap¦Écart sous-quest.¦تباعد الأسئلة
Shadow¦Ombre¦الظل
PDF block shadow¦Ombre des blocs PDF¦ظل كتل PDF
Hard¦Dure¦حاد
Effect¦Effet¦التأثير
PDF visual effect¦Effet visuel PDF¦التأثير البصري في PDF
Top bar¦Barre supérieure¦شريط علوي
Top Bar¦Barre supérieure¦شريط علوي
Double frame¦Double cadre¦إطار مزدوج
Double Frame¦Double cadre¦إطار مزدوج
Tinted head¦En-tête teinté¦رأس ملون
Tinted Head¦En-tête teinté¦رأس ملون
Figure alignment¦Alignement des figures¦محاذاة الأشكال
Left¦Gauche¦يسار
Center¦Centre¦وسط
Right¦Droite¦يمين
Float right¦Flottant à droite¦عائم يمينًا
Figure size¦Taille des figures¦حجم الأشكال
Figure maximum size¦Taille maximale des figures¦الحجم الأقصى للأشكال
Figure framing¦Cadrage des figures¦تأطير الأشكال
Figure framing mode¦Mode de cadrage¦نمط التأطير
Figure border¦Bordure des figures¦إطار الأشكال
Figure captions¦Légendes des figures¦تسميات الأشكال
Solutions¦Solutions¦الحلول
Hints¦Indices¦التلميحات
Sheet header¦En-tête de feuille¦ترويسة الورقة
Footer¦Pied de page¦التذييل
Group / Titles¦Groupement / titres¦التجميع / العناوين
PDF exercise grouping¦Groupement des exercices PDF¦تجميع تمارين PDF
Ch. + Prov.¦Chap. + prov.¦الفصل + المصدر
Show provenance subtitle under exercise title¦Afficher la provenance sous le titre¦عرض المصدر تحت عنوان التمرين
Prov. subtitle¦Sous-titre prov.¦عنوان المصدر
Meta order & fields¦Ordre et champs des métadonnées¦ترتيب وحقول البيانات
Dynamic metadata order and visibility¦Ordre et visibilité des métadonnées¦ترتيب وإظهار البيانات الوصفية
Move left¦Déplacer à gauche¦نقل لليسار
Move right¦Déplacer à droite¦نقل لليمين
HTML preview language¦Langue de l'aperçu HTML¦لغة معاينة HTML
HTML export theme¦Thème de l'export HTML¦مظهر تصدير HTML
Light¦Clair¦فاتح¦Clair
Dark¦Sombre¦داكن¦Sombre
HTML columns¦Colonnes HTML¦أعمدة HTML
HTML font style¦Style de police HTML¦نمط خط HTML
Sans¦Sans¦بدون زوائد
Serif¦Serif¦بزوائد
Mono¦Mono¦ثابت العرض
HTML figure size¦Taille des figures HTML¦حجم أشكال HTML
Small¦Petite¦صغير
Medium¦Moyenne¦متوسط
Full¦Pleine¦كامل
Chapters & TOC¦Chapitres et table¦الفصول والفهرس
Origin labels¦Étiquettes d'origine¦علامات الأصل
Keep figure colors¦Garder les couleurs des figures¦الإبقاء على ألوان الأشكال
Bg¦Fond¦الخلفية
Pick HTML background color¦Couleur de fond HTML¦لون خلفية HTML
Pick HTML text color¦Couleur du texte HTML¦لون نص HTML
Pick HTML accent color¦Couleur d'accent HTML¦اللون المميز في HTML
Card¦Carte¦البطاقة
Pick HTML card background color¦Couleur de fond des cartes HTML¦لون خلفية بطاقات HTML
Pick HTML border color¦Couleur de bordure HTML¦لون إطار HTML
Pick HTML lisière color¦Couleur de lisière HTML¦لون الشريط الجانبي في HTML
Revert to theme colors¦Revenir aux couleurs du thème¦العودة إلى ألوان المظهر
Margin¦Marge¦الهامش
Gap¦Écart¦التباعد
Font¦Police¦الخط
Line H¦Interligne¦ارتفاع السطر
Radius¦Arrondi¦الاستدارة
Width¦Largeur¦العرض
HTML normal border¦Bordure HTML¦إطار HTML
Thin¦Fin¦رفيع
Bold¦Épais¦سميك
HTML subquestions style¦Style des sous-questions HTML¦نمط الأسئلة الفرعية في HTML
HTML subquestions numbering¦Numérotation des sous-questions HTML¦ترقيم الأسئلة الفرعية في HTML
HTML card shadow¦Ombre des cartes HTML¦ظل بطاقات HTML
HTML visual effect¦Effet visuel HTML¦التأثير البصري في HTML
HTML exercise grouping¦Groupement des exercices HTML¦تجميع تمارين HTML
HTML dynamic metadata order and visibility¦Ordre et visibilité des métadonnées HTML¦ترتيب وإظهار بيانات HTML
JSON export language¦Langue de l'export JSON¦لغة تصدير JSON
Format¦Format¦الصيغة
JSON indentation¦Indentation JSON¦إزاحة JSON
{n} spaces¦{n} espaces¦{n} مسافات
Minified¦Minifié¦مضغوط
Metadata wrapper¦Enveloppe de métadonnées¦غلاف البيانات الوصفية
Include progress¦Inclure la progression¦تضمين التقدم
Chargement de l’aperçu…¦Chargement de l’aperçu…¦جارٍ تحميل المعاينة…
PDF pages preview¦Aperçu des pages PDF¦معاينة صفحات PDF
PDF page {n} of {n}¦Page PDF {n} sur {n}¦صفحة PDF {n} من {n}
HTML export preview¦Aperçu de l'export HTML¦معاينة تصدير HTML
JSON export preview¦Aperçu de l'export JSON¦معاينة تصدير JSON
Integrated color picker¦Sélecteur de couleur¦منتقي الألوان
Color¦Couleur¦اللون
Close color picker¦Fermer le sélecteur¦إغلاق منتقي الألوان
Quick color swatches¦Couleurs rapides¦ألوان سريعة
Reset slot¦Réinitialiser¦إعادة ضبط
Done¦Terminé¦تم
Prompt Builder¦Générateur de prompt¦منشئ الأوامر
Close generator prompt dialog¦Fermer le générateur de prompt¦إغلاق منشئ الأوامر
Fixed chapter¦Chapitre fixé¦فصل محدد
Auto (assign per exercise)¦Auto (par exercice)¦تلقائي (لكل تمرين)
Custom chapter…¦Chapitre personnalisé…¦فصل مخصص…
Custom chapter name¦Nom du chapitre¦اسم الفصل المخصص
e.g. Nombres complexes¦ex. Nombres complexes¦مثال: الأعداد العقدية
Exercises count¦Nombre d'exercices¦عدد التمارين
Auto (choose per exercise)¦Auto (choix par exercice)¦تلقائي (اختيار لكل تمرين)
Bilingual EN + FR¦Bilingue EN + FR¦ثنائي اللغة EN + FR
FR primary + EN translation¦FR principal + traduction EN¦الفرنسية أساسًا + ترجمة إنجليزية
EN primary + FR translation¦EN principal + traduction FR¦الإنجليزية أساسًا + ترجمة فرنسية
Moroccan exercises¦Exercices marocains¦تمارين مغربية
SAT sample¦Exemple SAT¦نموذج SAT
OpenDoors tasks¦Épreuves OpenDoors¦مسائل OpenDoors
IMO shortlist¦Liste courte IMO¦القائمة المختصرة IMO
OTHER¦AUTRE¦أخرى
Other¦Autre¦أخرى¦Autre
Moroccan¦Maroc¦مغربي¦Maroc
Difficulty range (AoPS 0.0–10.0)¦Plage de difficulté (AoPS 0,0–10,0)¦مجال الصعوبة (AoPS 0.0–10.0)
Foundational (0.1 – 0.9)¦Fondamental (0,1 – 0,9)¦أساسي (0.1 – 0.9)
Easy (0.5 – 1.5)¦Facile (0,5 – 1,5)¦سهل (0.5 – 1.5)
Medium (1.5 – 2.5)¦Moyen (1,5 – 2,5)¦متوسط (1.5 – 2.5)
Hard (2.5 – 3.5)¦Difficile (2,5 – 3,5)¦صعب (2.5 – 3.5)
Olympiad (3.5 – 10.0)¦Olympiade (3,5 – 10,0)¦أولمبياد (3.5 – 10.0)
Mixed (0.5 – 3.5)¦Mixte (0,5 – 3,5)¦مختلط (0.5 – 3.5)
Authenticity¦Authenticité¦الأصالة
Directly extracted (verbatim)¦Extrait tel quel¦مستخرج حرفيًا
Statement altered / adapted¦Énoncé modifié / adapté¦نص معدّل / مكيّف
Sub-questions¦Sous-questions¦أسئلة فرعية¦Sous-questions
Sub-questions ({n})¦Sous-questions ({n})¦أسئلة فرعية ({n})
With numbered sub-questions¦Avec sous-questions numérotées¦بأسئلة فرعية مرقمة
Standalone (empty sub_questions [])¦Simple (sub_questions [] vide)¦مستقل (sub_questions [] فارغ)
Originality / Synthetic flags¦Originalité / contenu synthétique¦الأصالة / المحتوى المولّد
Primary extracted + translated¦Principal extrait + traduit¦الأصل مستخرج + مترجم
Both EN & FR extracted verbatim¦EN et FR extraits tels quels¦EN و FR مستخرجان حرفيًا
Synthetic / AI-generated¦Synthétique / généré par IA¦مولّد بالذكاء الاصطناعي
Topic focus / source text / extra instructions (optional)¦Thème / texte source / consignes (facultatif)¦الموضوع / النص المصدر / تعليمات إضافية (اختياري)
Paste source exercises, chapter focus, target exam (e.g. Bac SM, SAT, Olympiad), or custom constraints…¦Collez des exercices, le chapitre visé, l'examen (Bac SM, SAT, Olympiade) ou vos contraintes…¦ألصق تمارين المصدر أو الفصل أو الامتحان المستهدف (باك ع.ر، SAT، أولمبياد) أو قيودك…
Include existing theorems (¦Inclure les théorèmes existants (¦تضمين النظريات الموجودة (
canonical IDs)¦identifiants canoniques)¦معرّفات معتمدة)
Include full theorem definitions & formulas¦Inclure définitions et formules complètes¦تضمين التعاريف والصيغ كاملة
Include optional figures schema¦Inclure le schéma des figures¦تضمين مخطط الأشكال
Include Draft 2020-12 JSON Schemas¦Inclure les schémas JSON Draft 2020-12¦تضمين مخططات JSON Draft 2020-12
Prompt preview¦Aperçu du prompt¦معاينة الأمر
{n} chars¦{n} caractères¦{n} حرف
Generated prompt text¦Texte du prompt généré¦نص الأمر المولّد
Copy theorems only¦Copier les théorèmes seuls¦نسخ النظريات فقط
Copy prompt¦Copier le prompt¦نسخ الأمر
Add exercise to collections¦Ajouter aux collections¦إضافة التمرين إلى المجموعات
New collection…¦Nouvelle collection…¦مجموعة جديدة…
Create collection and add exercise¦Créer la collection et ajouter¦إنشاء المجموعة وإضافة التمرين
Create your first collection below to save this exercise.¦Créez ci-dessous votre première collection.¦أنشئ مجموعتك الأولى أدناه لحفظ التمرين.
Export collection¦Exporter la collection¦تصدير المجموعة
Export collection (PDF, HTML, JSON)¦Exporter la collection (PDF, HTML, JSON)¦تصدير المجموعة (PDF، HTML، JSON)
Rename collection¦Renommer la collection¦إعادة تسمية المجموعة
Delete collection¦Supprimer la collection¦حذف المجموعة
Collection¦Collection¦المجموعة
{n} ex.¦{n} ex.¦{n} تمرين
Collection export format¦Format d'export de la collection¦صيغة تصدير المجموعة
Preview & download (.pdf)¦Aperçu et téléchargement (.pdf)¦معاينة وتنزيل (.pdf)
Styled web sheet (.html)¦Feuille web stylée (.html)¦ورقة ويب منسقة (.html)
Collection dataset (.json)¦Données de la collection (.json)¦بيانات المجموعة (.json)
Workspace Studio¦Atelier espace¦استوديو مساحة العمل
Studio sections¦Sections de l'atelier¦أقسام الاستوديو
Presets¦Modèles¦القوالب
Presets ({n})¦Modèles ({n})¦القوالب ({n})
Style¦Style¦التنسيق
Ordering¦Ordre¦الترتيب
App UI¦Interface¦الواجهة
Search {n} presets…¦Rechercher parmi {n} modèles…¦ابحث في {n} قالبًا…
Search presets¦Rechercher des modèles¦البحث في القوالب
Filter by category¦Filtrer par catégorie¦تصفية حسب الفئة
All Categories¦Toutes les catégories¦كل الفئات
Print¦Impression¦طباعة
Exam¦Examen¦امتحان
Worksheet¦Fiche d'exercices¦ورقة عمل
Bilingual¦Bilingue¦ثنائي اللغة
Editorial¦Éditorial¦تحريري
Technical¦Technique¦تقني
Minimal¦Minimal¦بسيط
Academic¦Académique¦أكاديمي
Competition¦Compétition¦مسابقات
Accessibility¦Accessibilité¦سهولة الوصول
Custom¦Personnalisé¦مخصص
Preset name¦Nom du modèle¦اسم القالب
Save New¦Enregistrer¦حفظ جديد
Preview format¦Format d'aperçu¦صيغة المعاينة
Preset preview¦Aperçu du modèle¦معاينة القالب
Preview¦Aperçu¦معاينة
Columns (Synced)¦Colonnes (synchronisées)¦الأعمدة (متزامنة)
Shared column layout¦Colonnes partagées¦تخطيط الأعمدة المشترك
Page Size¦Format de page¦حجم الصفحة
Body Font¦Police du texte¦خط النص
Font Size¦Taille de police¦حجم الخط
Spacing¦Espacement¦التباعد
Corner Radius¦Arrondi des angles¦استدارة الزوايا
Start¦Début¦البداية
End¦Fin¦النهاية
Canvas¦Fond¦الخلفية
Surface¦Surface¦السطح
Stripe¦Lisière¦الشريط
Borders¦Bordures¦الإطارات
Side Stripe¦Liseré latéral¦شريط جانبي
Preview count: {n} exercises¦Aperçu : {n} exercices¦المعاينة: {n} تمارين
Apply All¦Tout appliquer¦تطبيق الكل
Block Order¦Ordre des blocs¦ترتيب الكتل
Block order¦Ordre des blocs¦ترتيب الكتل
Hint → Sol¦Indice → Sol.¦تلميح ← حل
Sol → Hint¦Sol. → Indice¦حل ← تلميح
Language Order¦Ordre des langues¦ترتيب اللغات
Language order¦Ordre des langues¦ترتيب اللغات
Fixed Hierarchy: Chapter → Provenance → Theorem → Difficulty¦Hiérarchie fixe : Chapitre → Provenance → Théorème → Difficulté¦تسلسل ثابت: الفصل ← المصدر ← النظرية ← الصعوبة
Chapter sort direction¦Sens de tri des chapitres¦اتجاه ترتيب الفصول
First¦En premier¦أولًا
First chapter¦Premier chapitre¦الفصل الأول
Provenance sort direction¦Sens de tri des provenances¦اتجاه ترتيب المصادر
First provenance¦Première provenance¦المصدر الأول
Theorem sort direction¦Sens de tri des théorèmes¦اتجاه ترتيب النظريات
First theorem¦Premier théorème¦النظرية الأولى
Difficulty¦Difficulté¦الصعوبة
Difficulty sort direction¦Sens de tri de la difficulté¦اتجاه ترتيب الصعوبة
Low → High¦Croissant¦من الأسهل إلى الأصعب
High → Low¦Décroissant¦من الأصعب إلى الأسهل
Starting difficulty level¦Niveau de départ¦مستوى البداية
Apply Order¦Appliquer l'ordre¦تطبيق الترتيب
Match Active Preset¦Suivre le modèle actif¦مطابقة القالب النشط
Interface Language¦Langue de l'interface¦لغة الواجهة
English¦Anglais¦الإنجليزية
Français¦Français¦الفرنسية
UI Font¦Police de l'interface¦خط الواجهة
UI Radius¦Arrondi de l'interface¦استدارة الواجهة
Reset UI¦Réinitialiser l'interface¦إعادة ضبط الواجهة
Exercise status¦Statut de l'exercice¦حالة التمرين¦Statut de l'exercice
None / unmarked (x)¦Rien / non marqué (x)¦بلا / غير معلّم (x)¦Rien / non marqué (x)
To do (t)¦À faire (t)¦للإنجاز (t)¦À faire (t)
Solved (d)¦Résolu (d)¦محلول (d)¦Résolu (d)
Solved on {s}¦Résolu le {s}¦حُل في {s}¦Résolu le {s}
Select (Shift+Click for range)¦Sélectionner (Maj+Clic pour une plage)¦تحديد (Shift+نقر لنطاق)¦Sélectionner (Maj+Clic pour une plage)
Copy exercise ID ({s})¦Copier l'identifiant ({s})¦نسخ معرّف التمرين ({s})
Copy displayed LaTeX text¦Copier le LaTeX affiché¦نسخ نص LaTeX المعروض
Copy LaTeX¦Copier LaTeX¦نسخ LaTeX
Copy ID¦Copier l'ID¦نسخ المعرّف
Show solution¦Afficher la solution¦عرض الحل¦Afficher la solution
Hide solution¦Masquer la solution¦إخفاء الحل¦Masquer la solution
Show all solutions¦Voir toutes les solutions¦عرض كل الحلول
Hide all solutions¦Masquer toutes les solutions¦إخفاء كل الحلول
Hide Solutions¦Masquer les solutions¦إخفاء الحلول
Show hints¦Afficher les indices¦عرض التلميحات
Hide hints¦Masquer les indices¦إخفاء التلميحات
Solutions extracted from source¦Solutions extraites de la source¦حلول مستخرجة من المصدر
Synthetic solutions (EN & FR)¦Solutions synthétiques (EN et FR)¦حلول مولّدة (EN و FR)
EN synthetic¦EN synthétique¦EN مولّد
FR extracted¦FR extrait¦FR مستخرج
EN extracted¦EN extrait¦EN مستخرج
FR synthetic¦FR synthétique¦FR مولّد
Solution¦Corrigé¦الحل¦Corrigé
Definition¦Définition¦تعريف¦Définition
Formula¦Formule¦صيغة¦Formule
Hint¦Stratégie¦تلميح¦Stratégie
Hints & theorems¦Indices et théorèmes¦تلميحات ونظريات
Hint & theorem¦Indice et théorème¦تلميح ونظرية
Source provenance: {s}¦Provenance : {s}¦المصدر: {s}
Authenticity: {s}¦Authenticité : {s}¦الأصالة: {s}
Enlarge {s}¦Agrandir {s}¦تكبير {s}
In {n} collection¦Dans {n} collection¦ضمن {n} مجموعة
In {n} collections¦Dans {n} collections¦ضمن {n} مجموعات
Add to collection¦Ajouter à une collection¦إضافة إلى مجموعة
No files loaded¦Aucun fichier chargé¦لم يتم تحميل أي ملف
Loading manifest…¦Chargement du manifeste…¦جارٍ تحميل الفهرس…
Loading {s}¦Chargement de {s}¦جارٍ تحميل {s}
Check ({n})¦Cocher ({n})¦تحديد ({n})
Uncheck ({n})¦Décocher ({n})¦إلغاء تحديد ({n})
{n} / {n} chapters¦{n} / {n} chapitres¦{n} / {n} فصول
{n} / {n} sources¦{n} / {n} sources¦{n} / {n} مصادر
{n} / {n} concepts¦{n} / {n} concepts¦{n} / {n} مفاهيم
All chapters ({n})¦Tous les chapitres ({n})¦كل الفصول ({n})
All sources ({n})¦Toutes les sources ({n})¦كل المصادر ({n})
All concepts ({n})¦Tous les concepts ({n})¦كل المفاهيم ({n})
Indexed via {s}¦Indexé via {s}¦مفهرس عبر {s}
With solutions¦Avec solutions¦مع الحلول
Without solutions¦Sans solutions¦بدون حلول
Other / Uncategorized¦Autre / non classé¦أخرى / غير مصنف¦Autre / Non classé
Other origin¦Autre provenance¦مصدر آخر¦Autre provenance
Local loading blocked by the browser¦Chargement local bloqué par le navigateur¦التحميل المحلي محظور من المتصفح
Could not load manifest¦Impossible de charger le manifeste¦تعذر تحميل الفهرس
No exercises match the active filters¦Aucun exercice ne correspond aux filtres¦لا توجد تمارين مطابقة للمرشحات
Try adjusting your search query or resetting the selected filters.¦Modifiez la recherche ou réinitialisez les filtres.¦عدّل البحث أو أعد ضبط المرشحات.
Monochrome mode enabled¦Mode monochrome activé¦تم تفعيل الوضع الأحادي
Options updated¦Options mises à jour¦تم تحديث الخيارات
Command copied¦Commande copiée¦تم نسخ الأمر
Exercise ID copied¦Identifiant copié¦تم نسخ المعرّف
LaTeX copied¦LaTeX copié¦تم نسخ LaTeX
Copied!¦Copié !¦تم النسخ!
Unable to copy automatically¦Copie automatique impossible¦تعذر النسخ تلقائيًا
Generator prompt copied¦Prompt copié¦تم نسخ أمر التوليد
Prompt copied ({n} theorems)¦Prompt copié ({n} théorèmes)¦تم نسخ الأمر ({n} نظرية)
Copied {n} theorems¦{n} théorèmes copiés¦تم نسخ {n} نظرية
No exercises to generate into PDF¦Aucun exercice à mettre en PDF¦لا توجد تمارين لإنشاء PDF
No exercises to export¦Aucun exercice à exporter¦لا توجد تمارين للتصدير
Generating PDF…¦Génération du PDF…¦جارٍ إنشاء PDF…
PDF generation failed: {s}¦Échec de génération du PDF : {s}¦فشل إنشاء PDF: {s}
Downloaded {s}¦Téléchargé : {s}¦تم تنزيل {s}
Exported {s}¦Exporté : {s}¦تم تصدير {s}
No collections to export yet¦Aucune collection à exporter¦لا توجد مجموعات للتصدير بعد
Collection "{s}" has no loaded exercises to export¦La collection « {s} » n'a aucun exercice à exporter¦المجموعة "{s}" لا تحتوي على تمارين للتصدير
Collection "{s}" created¦Collection « {s} » créée¦تم إنشاء المجموعة "{s}"
Renamed to "{s}"¦Renommée en « {s} »¦تمت إعادة التسمية إلى "{s}"
Deleted "{s}"¦« {s} » supprimée¦تم حذف "{s}"
Added to "{s}"¦Ajouté à « {s} »¦تمت الإضافة إلى "{s}"
Added {s}¦Ajouté : {s}¦تمت إضافة {s}
Deleted {s}¦Supprimé : {s}¦تم حذف {s}
Preset "{s}" applied¦Modèle « {s} » appliqué¦تم تطبيق القالب "{s}"
Updated preset "{s}"¦Modèle « {s} » mis à jour¦تم تحديث القالب "{s}"
Deleted preset "{s}"¦Modèle « {s} » supprimé¦تم حذف القالب "{s}"
Duplicated {n} preset(s)¦{n} modèle(s) dupliqué(s)¦تم تكرار {n} قالب
Exported {n} preset(s)¦{n} modèle(s) exporté(s)¦تم تصدير {n} قالب
Deleted {n} preset(s)¦{n} modèle(s) supprimé(s)¦تم حذف {n} قالب
Theorems merged: +{n} new ({n} total)¦Théorèmes fusionnés : +{n} nouveaux ({n} au total)¦تم دمج النظريات: +{n} جديدة ({n} إجمالًا)
Linked ✓¦Lié ✓¦مرتبط ✓
Link JSON¦Lier un JSON¦ربط ملف JSON
Could not write to linked JSON — re-link or export¦Écriture impossible — reliez ou exportez le JSON¦تعذرت الكتابة — أعد الربط أو صدّر الملف
Direct file linking requires Chrome/Edge — use Import / Export JSON¦La liaison directe exige Chrome/Edge — utilisez Import / Export¦الربط المباشر يتطلب Chrome/Edge — استعمل الاستيراد والتصدير
Browser blocked direct file access — use Import / Export JSON¦Accès au fichier bloqué — utilisez Import / Export¦المتصفح منع الوصول — استعمل الاستيراد والتصدير
Write permission denied — use Export JSON instead¦Écriture refusée — utilisez Export JSON¦رُفض إذن الكتابة — استعمل تصدير JSON
Invalid JSON file — select progress.json¦JSON invalide — choisissez progress.json¦ملف JSON غير صالح — اختر progress.json
Could not import JSON — invalid progress file¦Import impossible — fichier de progression invalide¦تعذر الاستيراد — ملف التقدم غير صالح
Click Clear again to reset all statuses¦Cliquez encore sur Effacer pour tout réinitialiser¦اضغط مسح مرة أخرى لإعادة ضبط كل الحالات
All exercise statuses cleared¦Tous les statuts ont été effacés¦تم مسح كل الحالات
Import¦Importer¦استيراد
Failed to load preset JSON.¦Impossible de charger le modèle.¦تعذر تحميل القالب.
`;

  // Each row is: English ¦ French ¦ Arabic. {n} = number, {s} = free text (name, file…).
  const exact = new Map();
  const patterns = [];
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  for (const row of DICT.split("\n")) {
    const [en, fr, ar, alias] = row.split("¦").map((s) => s && s.trim());
    if (!en || !fr || !ar) continue;
    const entry = { fr, ar };
    for (const key of [en, alias]) {
      if (!key) continue;
      if (key.includes("{s}")) {
        const source = escapeRe(key).replace(/\\\{s\\\}/g, "(.+?)").replace(/\\\{n\\\}/g, "(\\d+(?:[.,]\\d+)?)");
        const order = key.match(/\{[sn]\}/g);
        patterns.push({ re: new RegExp(`^${source}$`), order, entry });
      } else {
        exact.set(key, entry);
      }
    }
  }

  function fill(template, values) {
    return template.replace(/\{([sn])\}/g, (m, kind) => (values[kind].length ? values[kind].shift() : m));
  }

  const MONTHS = "January February March April May June July August September October November December".split(" ");
  const DATE = new RegExp(`^(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,? )?(\\d{1,2}) (${MONTHS.map((m) => m.slice(0, 3)).join("|")})[a-z]*,? (\\d{4})$`);

  function lookup(text, lang) {
    const date = DATE.exec(text);
    if (date) {
      return new Date(+date[3], MONTHS.findIndex((m) => m.startsWith(date[2])), +date[1]).toLocaleDateString(
        lang === "ar" ? "ar-MA" : "fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    let hit = exact.get(text);
    if (hit) return hit[lang];
    const numbers = text.match(NUM) || [];
    hit = exact.get(text.replace(NUM, "{n}"));
    if (hit) return fill(hit[lang], { n: numbers.slice(), s: [] });
    for (const p of patterns) {
      const m = p.re.exec(text);
      if (!m) continue;
      const values = { s: [], n: [] };
      p.order.forEach((token, i) => values[token[1]].push(token === "{s}" ? lookup(m[i + 1], lang) : m[i + 1]));
      return fill(p.entry[lang], values);
    }
    if (text.includes(" · ")) {
      return text.split(" · ").map((part) => lookup(part, lang)).join(" · ");
    }
    return text;
  }

  let lang = "en";

  // Keeps the original so that switching language back restores it.
  function translate(value, memo) {
    const original = memo && value === memo.out ? memo.src : value;
    let out = original;
    const text = original.replace(/\s+/g, " ").trim();
    if (lang !== "en" && text) {
      const translated = lookup(text, lang);
      if (translated !== text) {
        out = original.match(/^\s*/)[0] + translated + original.match(/\s*$/)[0];
      }
    }
    return { src: original, out };
  }

  function doText(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP)) return;
    const memo = translate(node.nodeValue, node.__i18n);
    node.__i18n = memo;
    if (node.nodeValue !== memo.out) {
      // An <option> without value="" uses its text as value: freeze it first.
      if (parent.tagName === "OPTION" && !parent.hasAttribute("value")) parent.setAttribute("value", memo.src.trim());
      node.nodeValue = memo.out;
    }
  }

  function doAttrs(el) {
    if (el.closest(".math-prose, .katex")) return;
    for (const name of ATTRS) {
      const value = el.getAttribute(name);
      if (!value) continue;
      const store = el.__i18nAttrs || (el.__i18nAttrs = {});
      store[name] = translate(value, store[name]);
      if (value !== store[name].out) el.setAttribute(name, store[name].out);
    }
  }

  function walk(root) {
    if (root.nodeType === Node.TEXT_NODE) return doText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches(".math-prose, .katex")) return;
    doAttrs(root);
    for (const child of root.childNodes) walk(child);
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "childList") r.addedNodes.forEach(walk);
      else if (r.type === "characterData") doText(r.target);
      else doAttrs(r.target);
    }
    observer.takeRecords(); // ignore our own writes
  });

  function setLang(next) {
    const clean = next === "fr" || next === "ar" ? next : "en";
    if (clean === lang) return;
    lang = clean;
    walk(document.body);
    observer.takeRecords();
  }

  const STORAGE_KEY = "starmath_ui_lang";

  // EN / FR / AR buttons in the top bar.
  function applyUiLanguage(next) {
    const clean = next === "fr" || next === "ar" ? next : "en";
    document.documentElement.setAttribute("lang", clean);
    document.documentElement.setAttribute("dir", clean === "ar" ? "rtl" : "ltr");
    for (const btn of document.querySelectorAll("[data-ui-lang]")) {
      const active = btn.getAttribute("data-ui-lang") === clean;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }
    try { localStorage.setItem(STORAGE_KEY, clean); } catch (_err) {}
  }

  function start() {
    for (const btn of document.querySelectorAll("[data-ui-lang]")) {
      btn.addEventListener("click", () => applyUiLanguage(btn.getAttribute("data-ui-lang")));
    }
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS,
    });
    new MutationObserver(() => setLang(document.documentElement.lang))
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    let saved = "en";
    try { saved = localStorage.getItem(STORAGE_KEY) || "en"; } catch (_err) {}
    applyUiLanguage(saved);
    setLang(document.documentElement.lang);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

/* Kestrel — Pure Vanilla JS bilingual math exercise workbench (manifest-indexed, local Node server capable, zero frameworks) */
(function () {
  "use strict";

  const STORAGE_KEY_SETTINGS = "axiom_settings_v2";
  const STORAGE_KEY_THEME = "axiom_theme_v1";
  const STORAGE_KEY_LANG = "axiom_lang_v2";
  const STORAGE_KEY_PREFS = "axiom_prefs_v2";
  const STORAGE_KEY_PROGRESS = "axiom_progress_v1";
  const COOKIE_MAX_AGE_DAYS = 365;
  const PAGE_SIZE = 20;

  const DEFAULT_SETTINGS = {
    manifestPath: "./public/manifest.json",
    renderKatex: true,
  };

  /* Exact allowed enums from JSON Schema Draft 2020-12 */
  const AUTHENTICITY_ENUM = [
    "directly extracted",
    "minimal change not affecting the statement",
    "correction of an error or typo in the statement",
    "statement altered",
  ];

  const AUTHENTICITY_LABELS = {
    "directly extracted": { en: "Identical to source", fr: "Identique à la source" },
    "minimal change not affecting the statement": {
      en: "Minor wording edit",
      fr: "Retouche mineure",
    },
    "correction of an error or typo in the statement": {
      en: "Typo / error fixed",
      fr: "Erreur / coquille corrigée",
    },
    "statement altered": { en: "Altered / adapted", fr: "Modifié / adapté" },
  };

  const THEOREM_CATEGORY_FR = {
    "Analysis & Calculus": "Analyse et calcul",
    "Algebra & Equations": "Algèbre et équations",
    "Complex Numbers": "Nombres complexes",
    "Functions & Modeling": "Fonctions et modélisation",
    "Geometry & Trigonometry": "Géométrie et trigonométrie",
    "Probability & Counting": "Probabilités et dénombrement",
    "Sequences & Induction": "Suites et récurrence",
    "Statistics & Data": "Statistiques et données",
    "Number Theory": "Arithmétique et théorie des nombres",
    "Logic & Sets": "Logique et ensembles",
    "Vectors & Analytic Geometry": "Vecteurs et géométrie analytique",
    "Linear Algebra": "Algèbre linéaire",
  };

  const BIOF_CHAPTERS = [
    "Les ensembles de nombres N, Z, Q, D, R",
    "Arithmétique dans N",
    "Calcul vectoriel dans le plan",
    "La projection dans le plan",
    "L'ordre dans R",
    "La droite dans le plan",
    "Les polynômes",
    "Équations, inéquations et systèmes",
    "Trigonométrie 1 (règles du calcul trigonométrique)",
    "Trigonométrie 2 (équations et inéquations trigonométriques)",
    "Généralités sur les fonctions",
    "Transformations du plan",
    "Le produit scalaire",
    "Géométrie dans l'espace",
    "Statistiques",
    "Notions de logique",
    "Ensembles",
    "Applications",
    "Les suites numériques",
    "Dénombrement",
    "Arithmétique dans Z",
    "Le barycentre dans le plan",
    "Étude analytique du produit scalaire",
    "Trigonométrie",
    "La rotation dans le plan",
    "Limite d'une fonction numérique",
    "Dérivabilité d'une fonction numérique",
    "Étude des fonctions numériques",
    "Vecteurs de l'espace",
    "Étude analytique de l'espace",
    "Produit scalaire dans l'espace",
    "Produit vectoriel dans l'espace",
    "Limites et continuité",
    "Dérivation et étude des fonctions",
    "Théorème des Accroissements Finis (TAF)",
    "Fonctions primitives",
    "Fonctions logarithmiques",
    "Fonctions exponentielles",
    "Calcul intégral",
    "Équations différentielles",
    "Nombres complexes",
    "Structures algébriques / Arithmétique",
    "Géométrie dans l'espace (produit scalaire / vectoriel)",
    "Probabilités",
  ];

  const REQUIRED_KEYS = [
    "exercise_id",
    "statement_en",
    "statement_fr",
    "solution_en",
    "solution_fr",
    "authenticity",
    "statement_is_synthetic_en",
    "statement_is_synthetic_fr",
    "solution_is_synthetic_en",
    "solution_is_synthetic_fr",
    "sub_questions",
    "best_matching_chapter",
  ];

  const ALLOWED_EXERCISE_KEYS = new Set([
    ...REQUIRED_KEYS,
    "figures",
    "difficulty",
    "source_provenance",
    "recommended_theorems",
  ]);

  const ALLOWED_SUBQ_KEYS = new Set(["label", "statement_en", "statement_fr"]);
  const ALLOWED_FIGURE_KEYS = new Set(["label", "width", "height", "data_uri"]);
  const BIOF_CHAPTER_SET = new Set(BIOF_CHAPTERS);
  const BIOF_CHAPTER_INDEX = new Map(BIOF_CHAPTERS.map((ch, i) => [ch, i]));
  const PROVENANCE_SORT_ORDER = new Map([
    ["moroccan exercises", 0],
    ["moroccan", 0],
    ["sat sample", 1],
    ["sat", 1],
    ["opendoors tasks", 2],
    ["opendoors", 2],
    ["other", 3],
    ["autre", 3],
    ["imo shortlist", 4],
    ["imo", 4],
  ]);
  const AUTHENTICITY_SET = new Set(AUTHENTICITY_ENUM);
  const JPEG_DATA_URI_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

  /* Application State */
  const savedPrefs = loadPrefs();
  const state = {
    settings: loadSettings(),
    theme: loadTheme(),
    langMode: loadLangMode(), // "en" (default) | "both" | "fr"
    showStatementTranslations: savedPrefs.showStatementTranslations,
    showSolutionTranslations: savedPrefs.showSolutionTranslations,
    showOriginLabels: savedPrefs.showOriginLabels,
    pdfMode: false,
    pdfColumns: savedPrefs.pdfColumns,
    pdfShowSolutions: savedPrefs.pdfShowSolutions,
    pdfShowMeta: savedPrefs.pdfShowMeta,
    pdfShowToc: savedPrefs.pdfShowToc,
    pdfPalette: savedPrefs.pdfPalette,
    pdfStyleOutside: savedPrefs.pdfStyleOutside,
    pdfPageSize: savedPrefs.pdfPageSize,
    pdfMargins: savedPrefs.pdfMargins,
    pdfPrintColor: savedPrefs.pdfPrintColor,
    pdfPrintHints: savedPrefs.pdfPrintHints,
    comfortBrightness: savedPrefs.comfortBrightness,
    comfortContrast: savedPrefs.comfortContrast,
    comfortWarmth: savedPrefs.comfortWarmth,
    comfortFontScale: savedPrefs.comfortFontScale,
    figuresKeepColor: savedPrefs.figuresKeepColor,
    figuresKeepBrightness: savedPrefs.figuresKeepBrightness,
    pdfSettingsOpen: false,
    pdfPrintMenuOpen: false,
    toolbarExportMenuOpen: false,
    searchTipsOpen: false,
    sidebarCollapsed: savedPrefs.sidebarCollapsed,
    manifestTitle: "",
    theoremsPath: "./theorems.json",
    progressPath: "./progress.json",
    exerciseStatuses: {},
    exerciseSolvedAt: {},
    dailyGoal: 3,
    progressUpdatedAt: null,
    progressFileHandle: null,
    progressLinkedName: "",
    progressClearArmedUntil: 0,
    progressClearTimer: null,
    activitySelectedDate: "",
    activityCalYear: new Date().getFullYear(),
    activityCalMonth: new Date().getMonth(),
    heatmapYearMode: "rolling", // "rolling" or numeric year e.g. 2026
    calViewMode: "month", // "month" | "year"
    serverWritable: false,
    libActiveTab: "exercises",
    libPendingExercises: null, // { fileName, title, data, count }
    libPendingTheorems: null, // { fileName, data }
    libTheoremPreview: null,
    libLastIdRemap: {},
    theoremsList: [],
    theoremsById: new Map(),
    files: [], // Array of { id, fileName, title, url, exercises, fileErrors, crossDuplicates, validCount, invalidCount }
    selectedFileId: "", // "" = all files
    searchQuery: "",
    allChapters: [],
    selectedChapters: new Set(),
    chapterFilterTouched: false,
    chapterMenuOpen: false,
    chapterSearchQuery: "",
    allProvenances: [],
    selectedProvenances: new Set(),
    provenanceFilterTouched: false,
    provenanceMenuOpen: false,
    provenanceSearchQuery: "",
    filterDifficultyMin: "",
    filterDifficultyMax: "",
    allConcepts: [],
    selectedConcepts: new Set(),
    conceptFilterTouched: false,
    conceptMenuOpen: false,
    conceptSearchQuery: "",
    filterOriginalLang: "",
    filterAuthenticity: "",
    filterStmtEnOrigin: "",
    filterStmtFrOrigin: "",
    filterSolEnOrigin: "",
    filterSolFrOrigin: "",
    filterContent: "",
    filterStatuses: new Set(),
    exportPreviewMode: "",
    htmlExportLang: "both",
    htmlExportTheme: "light",
    htmlExportSolutions: true,
    htmlExportHints: true,
    htmlExportOrigins: true,
    openSolutions: new Set(),
    openHints: new Set(),
    focusedRecordKey: null,
    currentPage: 1,
    pageSize: savedPrefs.pageSize,
    isLoading: false,
    loadToken: 0,
    manifestError: "",
    blockedByProtocol: window.location.protocol === "file:",
    fetchNetworkFailed: false,
    toastTimer: null,
  };

  /* DOM References */
  const el = {
    brandLink: document.getElementById("brand-link"),
    fileJumpSelect: document.getElementById("file-jump-select"),
    btnReload: document.getElementById("btn-reload"),
    btnTheme: document.getElementById("btn-theme"),
    btnSettings: document.getElementById("btn-settings"),
    btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
    btnSidebarClose: document.getElementById("btn-sidebar-close"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebar-backdrop"),
    sidebarManifestLabel: document.getElementById("sidebar-manifest-label"),
    fileProtocolBanner: document.getElementById("file-protocol-banner"),
    collectionSummary: document.getElementById("collection-summary"),
    fileList: document.getElementById("file-list"),
    filterChapterMs: document.getElementById("filter-chapter-ms"),
    btnFilterChapter: document.getElementById("btn-filter-chapter"),
    filterChapterLabel: document.getElementById("filter-chapter-label"),
    filterChapterMenu: document.getElementById("filter-chapter-menu"),
    filterChapterSearch: document.getElementById("filter-chapter-search"),
    filterChapterList: document.getElementById("filter-chapter-list"),
    btnMsChapterAll: document.getElementById("btn-ms-chapter-all"),
    btnMsChapterNone: document.getElementById("btn-ms-chapter-none"),
    filterProvenanceMs: document.getElementById("filter-provenance-ms"),
    btnFilterProvenance: document.getElementById("btn-filter-provenance"),
    filterProvenanceLabel: document.getElementById("filter-provenance-label"),
    filterProvenanceMenu: document.getElementById("filter-provenance-menu"),
    filterProvenanceSearch: document.getElementById("filter-provenance-search"),
    filterProvenanceList: document.getElementById("filter-provenance-list"),
    btnMsProvenanceAll: document.getElementById("btn-ms-provenance-all"),
    btnMsProvenanceNone: document.getElementById("btn-ms-provenance-none"),
    filterDifficultyMin: document.getElementById("filter-difficulty-min"),
    filterDifficultyMax: document.getElementById("filter-difficulty-max"),
    diffPresetButtons: Array.from(document.querySelectorAll(".diff-preset-btn[data-diff-range]")),
    filterConceptMs: document.getElementById("filter-concept-ms"),
    btnFilterConcept: document.getElementById("btn-filter-concept"),
    filterConceptLabel: document.getElementById("filter-concept-label"),
    filterConceptMenu: document.getElementById("filter-concept-menu"),
    filterConceptSearch: document.getElementById("filter-concept-search"),
    filterConceptList: document.getElementById("filter-concept-list"),
    btnMsConceptAll: document.getElementById("btn-ms-concept-all"),
    btnMsConceptNone: document.getElementById("btn-ms-concept-none"),
    filterOriginalLang: document.getElementById("filter-original-lang"),
    filterAuthenticity: document.getElementById("filter-authenticity"),
    filterStmtEnOrigin: document.getElementById("filter-stmt-en-origin"),
    filterStmtFrOrigin: document.getElementById("filter-stmt-fr-origin"),
    filterSolEnOrigin: document.getElementById("filter-sol-en-origin"),
    filterSolFrOrigin: document.getElementById("filter-sol-fr-origin"),
    filterContent: document.getElementById("filter-content"),
    filterOriginsDetails: document.getElementById("filter-origins-details"),
    originsActiveCount: document.getElementById("origins-active-count"),
    statusFilterHint: document.getElementById("status-filter-hint"),
    btnResetFilters: document.getElementById("btn-reset-filters"),
    progressFileLabel: document.getElementById("progress-file-label"),
    progressBarSolved: document.getElementById("progress-bar-solved"),
    progressBarTodo: document.getElementById("progress-bar-todo"),
    progressCountAll: document.getElementById("progress-count-all"),
    progressCountSolved: document.getElementById("progress-count-solved"),
    progressCountTodo: document.getElementById("progress-count-todo"),
    progressCountNone: document.getElementById("progress-count-none"),
    quickStatusButtons: Array.from(document.querySelectorAll("[data-quick-status]")),
    btnProgressLink: document.getElementById("btn-progress-link"),
    btnProgressImport: document.getElementById("btn-progress-import"),
    btnProgressExport: document.getElementById("btn-progress-export"),
    btnProgressClear: document.getElementById("btn-progress-clear"),
    progressFileInput: document.getElementById("progress-file-input"),
    progressLinkNote: document.getElementById("progress-link-note"),
    btnOpenActivity: document.getElementById("btn-open-activity"),
    btnOpenActivitySidebar: document.getElementById("btn-open-activity-sidebar"),
    sidebarGoalLabel: document.getElementById("sidebar-goal-label"),
    sidebarGoalBadge: document.getElementById("sidebar-goal-badge"),
    sidebarGoalFill: document.getElementById("sidebar-goal-fill"),
    sidebarStreakText: document.getElementById("sidebar-streak-text"),
    searchWrap: document.getElementById("search-wrap"),
    searchField: document.querySelector("#search-wrap .search-field"),
    searchInput: document.getElementById("search-input"),
    btnClearSearch: document.getElementById("btn-clear-search"),
    btnSearchTips: document.getElementById("btn-search-tips"),
    searchTipsPopover: document.getElementById("search-tips-popover"),
    searchTipChips: Array.from(document.querySelectorAll(".search-tip-chip[data-search-sample]")),
    pageSubtitle: document.getElementById("page-subtitle"),
    langButtons: Array.from(document.querySelectorAll("[data-lang]")),
    btnToggleAllSolutions: document.getElementById("btn-toggle-all-solutions"),
    btnPaperStyle: document.getElementById("btn-paper-style"),
    toolbarExportWrap: document.getElementById("toolbar-export-wrap"),
    btnToolbarExport: document.getElementById("btn-toolbar-export"),
    toolbarExportMenu: document.getElementById("toolbar-export-menu"),
    btnToolbarExportPdf: document.getElementById("btn-toolbar-export-pdf"),
    btnToolbarExportHtml: document.getElementById("btn-toolbar-export-html"),
    btnToolbarExportJson: document.getElementById("btn-toolbar-export-json"),
    exportPreviewDialog: document.getElementById("export-preview-dialog"),
    exportPreviewFmtBadge: document.getElementById("export-preview-fmt-badge"),
    exportPreviewTitle: document.getElementById("export-preview-title"),
    exportPreviewMeta: document.getElementById("export-preview-meta"),
    btnExportPreviewPrint: document.getElementById("btn-export-preview-print"),
    btnExportPreviewDownload: document.getElementById("btn-export-preview-download"),
    exportPreviewDownloadLabel: document.getElementById("export-preview-download-label"),
    exportPreviewControlsPdf: document.getElementById("export-preview-controls-pdf"),
    exportPreviewControlsHtml: document.getElementById("export-preview-controls-html"),
    exportPreviewFrame: document.getElementById("export-preview-frame"),
    exportPreviewPdfPages: document.getElementById("export-preview-pdf-pages"),
    exportPreviewStatus: document.getElementById("export-preview-status"),
    epLangButtons: Array.from(document.querySelectorAll("[data-ep-lang]")),
    epColButtons: Array.from(document.querySelectorAll("[data-ep-col]")),
    epSizeButtons: Array.from(document.querySelectorAll("[data-ep-size]")),
    epMarginButtons: Array.from(document.querySelectorAll("[data-ep-margin]")),
    epColorButtons: Array.from(document.querySelectorAll("[data-ep-color]")),
    epPaletteSelect: document.getElementById("ep-palette-select"),
    btnEpToc: document.getElementById("btn-ep-toc"),
    btnEpSolutions: document.getElementById("btn-ep-solutions"),
    btnEpHints: document.getElementById("btn-ep-hints"),
    btnEpMeta: document.getElementById("btn-ep-meta"),
    epHtmlLangButtons: Array.from(document.querySelectorAll("[data-ep-html-lang]")),
    epHtmlThemeButtons: Array.from(document.querySelectorAll("[data-ep-html-theme]")),
    btnEpHtmlSolutions: document.getElementById("btn-ep-html-solutions"),
    btnEpHtmlHints: document.getElementById("btn-ep-html-hints"),
    btnEpHtmlOrigins: document.getElementById("btn-ep-html-origins"),
    optStmtTranslations: document.getElementById("opt-stmt-translations"),
    optSolTranslations: document.getElementById("opt-sol-translations"),
    optOriginLabels: document.getElementById("opt-origin-labels"),
    readerPaletteRow: document.getElementById("reader-palette-row"),
    readerPaletteSelect: document.getElementById("reader-palette-select"),
    comfortInputs: Array.from(document.querySelectorAll("[data-comfort]")),
    comfortOutputs: Array.from(document.querySelectorAll("[data-comfort-out]")),
    comfortToggles: Array.from(document.querySelectorAll("[data-comfort-toggle]")),
    comfortPresetButtons: Array.from(document.querySelectorAll("[data-comfort-preset]")),
    pdfToolbar: document.getElementById("pdf-toolbar"),
    btnPdfExit: document.getElementById("btn-pdf-exit"),
    pdfDocMeta: document.getElementById("pdf-doc-meta"),
    btnPdfSettings: document.getElementById("btn-pdf-settings"),
    pdfSettingsPanel: document.getElementById("pdf-settings-panel"),
    btnPdfTheme: document.getElementById("btn-pdf-theme"),
    pdfPaletteButtons: Array.from(document.querySelectorAll("[data-pdf-palette]")),
    btnPdfToc: document.getElementById("btn-pdf-toc"),
    btnPdfSolutions: document.getElementById("btn-pdf-solutions"),
    pdfColButtons: Array.from(document.querySelectorAll("[data-pdf-col]")),
    btnPdfMeta: document.getElementById("btn-pdf-meta"),
    btnPdfExportHtml: document.getElementById("btn-pdf-export-html"),
    btnPdfExportJson: document.getElementById("btn-pdf-export-json"),
    pdfPrintSplit: document.getElementById("pdf-print-split"),
    btnPdfPrint: document.getElementById("btn-pdf-print"),
    btnPdfPrintMenuBtn: document.getElementById("btn-pdf-print-menu-btn"),
    pdfPrintPopover: document.getElementById("pdf-print-popover"),
    pdfPopoverSummary: document.getElementById("pdf-popover-summary"),
    pdfPrintSizeButtons: Array.from(document.querySelectorAll("[data-print-size]")),
    pdfPrintMarginButtons: Array.from(document.querySelectorAll("[data-print-margin]")),
    pdfPrintColorButtons: Array.from(document.querySelectorAll("[data-print-color]")),
    pdfPrintHintsButtons: Array.from(document.querySelectorAll("[data-print-hints]")),
    btnPdfPopoverPrint: document.getElementById("btn-pdf-popover-print"),
    btnPdfPopoverBrowserPrint: document.getElementById("btn-pdf-popover-browser-print"),
    btnPdfPopoverExport: document.getElementById("btn-pdf-popover-export"),
    btnPdfPopoverExportJson: document.getElementById("btn-pdf-popover-export-json"),
    pdfPrintHelp: document.getElementById("pdf-print-help"),
    btnPdfHelpExport: document.getElementById("btn-pdf-help-export"),
    btnPdfHelpClose: document.getElementById("btn-pdf-help-close"),
    pdfSheetHeader: document.getElementById("pdf-sheet-header"),
    pdfToc: document.getElementById("pdf-toc"),
    loadProgress: document.getElementById("load-progress"),
    loadProgressText: document.getElementById("load-progress-text"),
    resultsCount: document.getElementById("results-count"),
    resultsRange: document.getElementById("results-range"),
    resultsPageSize: document.getElementById("results-page-size"),
    latexModeNote: document.getElementById("latex-mode-note"),
    exercisesList: document.getElementById("exercises-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDescription: document.getElementById("empty-description"),
    emptyCommand: document.getElementById("empty-command"),
    btnEmptyRetry: document.getElementById("btn-empty-retry"),
    btnEmptyReset: document.getElementById("btn-empty-reset"),
    pagination: document.getElementById("pagination"),
    paginationSummary: document.getElementById("pagination-summary"),
    btnFirstPage: document.getElementById("btn-first-page"),
    btnPrevPage: document.getElementById("btn-prev-page"),
    paginationPages: document.getElementById("pagination-pages"),
    btnNextPage: document.getElementById("btn-next-page"),
    btnLastPage: document.getElementById("btn-last-page"),
    paginationJumpForm: document.getElementById("pagination-jump-form"),
    paginationJumpInput: document.getElementById("pagination-jump-input"),
    paginationJumpMax: document.getElementById("pagination-jump-max"),
    activityDialog: document.getElementById("activity-dialog"),
    activityMascot: document.getElementById("activity-mascot"),
    activityTitle: document.getElementById("activity-title"),
    activitySubtitle: document.getElementById("activity-subtitle"),
    activityGoalKicker: document.getElementById("activity-goal-kicker"),
    btnGoalDec: document.getElementById("btn-goal-dec"),
    activityGoalInput: document.getElementById("activity-goal-input"),
    btnGoalInc: document.getElementById("btn-goal-inc"),
    activityTodayProgress: document.getElementById("activity-today-progress"),
    activityTodayStatus: document.getElementById("activity-today-status"),
    activityGoalBar: document.getElementById("activity-goal-bar"),
    goalCalcTitle: document.getElementById("goal-calc-title"),
    goalCalcSub: document.getElementById("goal-calc-sub"),
    goalCalcScope: document.getElementById("goal-calc-scope"),
    goalCalcCountWrap: document.getElementById("goal-calc-count-wrap"),
    goalCalcCount: document.getElementById("goal-calc-count"),
    goalCalcDuration: document.getElementById("goal-calc-duration"),
    goalCalcUnit: document.getElementById("goal-calc-unit"),
    goalCalcDayswk: document.getElementById("goal-calc-dayswk"),
    goalCalcDeadline: document.getElementById("goal-calc-deadline"),
    goalCalcRecVal: document.getElementById("goal-calc-rec-val"),
    goalCalcExact: document.getElementById("goal-calc-exact"),
    goalCalcStudyDays: document.getElementById("goal-calc-study-days"),
    goalCalcFinish: document.getElementById("goal-calc-finish"),
    btnGoalCalcApply: document.getElementById("btn-goal-calc-apply"),
    kpiCurrentStreak: document.getElementById("kpi-current-streak"),
    kpiCurrentStreakLbl: document.getElementById("kpi-current-streak-lbl"),
    kpiBestStreak: document.getElementById("kpi-best-streak"),
    kpiBestStreakLbl: document.getElementById("kpi-best-streak-lbl"),
    kpiTotalSolved: document.getElementById("kpi-total-solved"),
    kpiTotalSolvedLbl: document.getElementById("kpi-total-solved-lbl"),
    kpiActiveDays: document.getElementById("kpi-active-days"),
    kpiActiveDaysLbl: document.getElementById("kpi-active-days-lbl"),
    headingHeatmap: document.getElementById("heading-heatmap"),
    heatmapYearPills: document.getElementById("heatmap-year-pills"),
    heatmapSummary: document.getElementById("heatmap-summary"),
    heatmapLegendLess: document.getElementById("heatmap-legend-less"),
    heatmapLegendMore: document.getElementById("heatmap-legend-more"),
    hmWdMon: document.getElementById("hm-wd-mon"),
    hmWdWed: document.getElementById("hm-wd-wed"),
    hmWdFri: document.getElementById("hm-wd-fri"),
    heatmapScrollWrap: document.getElementById("heatmap-scroll-wrap"),
    activityHeatmapMonths: document.getElementById("activity-heatmap-months"),
    activityHeatmapGrid: document.getElementById("activity-heatmap-grid"),
    activityHeatmapTooltip: document.getElementById("activity-heatmap-tooltip"),
    calMonthLabel: document.getElementById("cal-month-label"),
    calMonthSelect: document.getElementById("cal-month-select"),
    calYearSelect: document.getElementById("cal-year-select"),
    btnCalViewMonth: document.getElementById("btn-cal-view-month"),
    btnCalViewYear: document.getElementById("btn-cal-view-year"),
    btnCalPrev: document.getElementById("btn-cal-prev"),
    btnCalToday: document.getElementById("btn-cal-today"),
    btnCalNext: document.getElementById("btn-cal-next"),
    calMonthView: document.getElementById("cal-month-view"),
    calYearView: document.getElementById("cal-year-view"),
    calWeekdays: document.getElementById("cal-weekdays"),
    calGrid: document.getElementById("cal-grid"),
    dayLogTitle: document.getElementById("day-log-title"),
    dayLogSub: document.getElementById("day-log-sub"),
    dayLogBadge: document.getElementById("day-log-badge"),
    dayLogList: document.getElementById("day-log-list"),
    dayLogEmpty: document.getElementById("day-log-empty"),
    btnOpenLibrary: document.getElementById("btn-open-library"),
    libraryDialog: document.getElementById("library-dialog"),
    libServerWarning: document.getElementById("lib-server-warning"),
    libTabButtons: Array.from(document.querySelectorAll("[data-lib-tab]")),
    libPanels: {
      exercises: document.getElementById("panel-lib-exercises"),
      theorems: document.getElementById("panel-lib-theorems"),
      manage: document.getElementById("panel-lib-manage"),
    },
    libExDropzone: document.getElementById("lib-ex-dropzone"),
    libExFileInput: document.getElementById("lib-ex-file-input"),
    libExMeta: document.getElementById("lib-ex-meta"),
    libExFilename: document.getElementById("lib-ex-filename"),
    libExTitle: document.getElementById("lib-ex-title"),
    libExOverwrite: document.getElementById("lib-ex-overwrite"),
    libExSummary: document.getElementById("lib-ex-summary"),
    btnLibExSave: document.getElementById("btn-lib-ex-save"),
    libExFeedback: document.getElementById("lib-ex-feedback"),
    libThDropzone: document.getElementById("lib-th-dropzone"),
    libThFileInput: document.getElementById("lib-th-file-input"),
    libThReport: document.getElementById("lib-th-report"),
    libThStats: document.getElementById("lib-th-stats"),
    libThLists: document.getElementById("lib-th-lists"),
    btnLibThApply: document.getElementById("btn-lib-th-apply"),
    libThFeedback: document.getElementById("lib-th-feedback"),
    libManageMeta: document.getElementById("lib-manage-meta"),
    btnLibRefresh: document.getElementById("btn-lib-refresh"),
    libFilesTable: document.getElementById("lib-files-table"),
    settingsDialog: document.getElementById("settings-dialog"),
    settingsForm: document.getElementById("settings-form"),
    settingManifestPath: document.getElementById("setting-manifest-path"),
    settingRenderKatex: document.getElementById("setting-render-katex"),
    settingPrintClassic: document.getElementById("setting-print-classic"),
    btnSettingsDefaults: document.getElementById("btn-settings-defaults"),
    lightboxDialog: document.getElementById("lightbox-dialog"),
    lightboxCaption: document.getElementById("lightbox-caption"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxMeta: document.getElementById("lightbox-meta"),
    toast: document.getElementById("toast"),
  };

  /* Persistence Helpers (Browser Cookies + localStorage fallback) */
  function getCookie(name) {
    try {
      const encodedName = encodeURIComponent(name) + "=";
      const parts = document.cookie ? document.cookie.split(";") : [];
      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.startsWith(encodedName)) {
          return decodeURIComponent(trimmed.slice(encodedName.length));
        }
      }
    } catch (_err) {
      /* Ignore cookie read restrictions */
    }
    return null;
  }

  function setCookie(name, value, days = COOKIE_MAX_AGE_DAYS) {
    try {
      const encodedVal = encodeURIComponent(String(value));
      // Keep individual cookie well under the 4KB browser limit
      if (encodedVal.length > 3800) return false;
      const maxAge = Math.max(1, Math.floor(days * 86400));
      const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${encodeURIComponent(name)}=${encodedVal}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
      return true;
    } catch (_err) {
      return false;
    }
  }

  function safeStorageGet(key) {
    const cookieVal = getCookie(key);
    if (cookieVal !== null) return cookieVal;
    try {
      const localVal = window.localStorage.getItem(key);
      if (localVal !== null) return localVal;
      // Seamless fallback from previous mathex.* keys
      const legacyKey = key.replace(/^axiom_/, "mathex.").replace(/_/g, ".");
      return window.localStorage.getItem(legacyKey);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    setCookie(key, value);
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      /* Ignore storage quota or privacy restrictions */
    }
  }

  function isUnsafeUrl(raw) {
    const s = String(raw || "").trim();
    return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) || s.startsWith("//");
  }

  function normalizeManifestPath(raw) {
    let p = String(raw || "").trim();
    if (!p || isUnsafeUrl(p)) return DEFAULT_SETTINGS.manifestPath;
    p = p.replace(/\\/g, "/");
    if (!p.startsWith("./") && !p.startsWith("../") && !p.startsWith("/")) {
      p = "./" + p;
    }
    return p;
  }

  function resolveRelativeToManifest(manifestPath, entryPath) {
    const entry = String(entryPath || "").trim().replace(/\\/g, "/");
    if (!entry || isUnsafeUrl(entry)) return "";
    if (entry.startsWith("/")) return entry;

    const cleanManifest = manifestPath.replace(/^\.\//, "");
    const lastSlash = cleanManifest.lastIndexOf("/");
    const baseDir = lastSlash >= 0 ? cleanManifest.slice(0, lastSlash + 1) : "";
    const combined = baseDir + entry.replace(/^\.\//, "");

    // Resolve simple ".." segments cleanly while keeping path relative
    const segments = combined.split("/");
    const out = [];
    for (const seg of segments) {
      if (!seg || seg === ".") continue;
      if (seg === "..") {
        if (out.length > 0 && out[out.length - 1] !== "..") {
          out.pop();
        } else {
          out.push("..");
        }
      } else {
        out.push(seg);
      }
    }
    const joined = out.join("/");
    return joined.startsWith("..") ? joined : "./" + joined;
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(safeStorageGet(STORAGE_KEY_SETTINGS) || "null");
      if (saved && typeof saved === "object") {
        return {
          manifestPath: normalizeManifestPath(saved.manifestPath),
          renderKatex: saved.renderKatex !== false,
        };
      }
    } catch (_err) {
      /* Fallback to defaults */
    }
    return { ...DEFAULT_SETTINGS };
  }

  function saveSettings() {
    safeStorageSet(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
  }

  /* Exercise Progress / Status Tracking (progress.json + localStorage + File System Access API) */
  function normalizeStatusValue(val) {
    if (val === null || val === undefined) return "none";
    const s = String(val)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    if (s === "solved" || s === "resolu" || s === "done" || s === "completed" || s === "fait") {
      return "solved";
    }
    if (s === "todo" || s === "to_do" || s === "a_faire" || s === "afaire" || s === "pending") {
      return "todo";
    }
    return "none";
  }

  function clampDailyGoal(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return 3;
    return Math.min(50, Math.max(1, n));
  }

  function toLocalDateKey(input) {
    const d = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseDateKey(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  }

  function addDaysToKey(key, deltaDays) {
    const d = parseDateKey(key);
    if (!d) return "";
    d.setDate(d.getDate() + deltaDays);
    return toLocalDateKey(d);
  }

  function getUiLocaleTag() {
    return state.langMode === "fr" ? "fr-FR" : "en-GB";
  }

  function formatSolvedBadge(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const day = String(d.getDate()).padStart(2, "0");
    const mon = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${day}/${mon} · ${hh}:${mm}`;
  }

  function formatSolvedFull(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString(getUiLocaleTag(), {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch (_err) {
      return d.toISOString();
    }
  }

  function formatTimeOnly(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  function formatDateKeyHeading(key) {
    const d = parseDateKey(key);
    if (!d) return key;
    try {
      return d.toLocaleDateString(getUiLocaleTag(), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch (_err) {
      return key;
    }
  }

  function parseProgressPayload(data) {
    const statuses = {};
    const solvedAt = {};
    let updatedAt = null;
    let dailyGoal = 3;
    if (!isPlainObject(data)) return { statuses, solvedAt, updatedAt, dailyGoal };

    const isWrapped = isPlainObject(data.statuses);
    const sourceMap = isWrapped ? data.statuses : data;
    if (isWrapped) {
      if (typeof data.updated_at === "string" && data.updated_at.trim()) {
        updatedAt = data.updated_at.trim();
      }
      if (data.daily_goal !== undefined && data.daily_goal !== null) {
        dailyGoal = clampDailyGoal(data.daily_goal);
      }
    }

    for (const [key, rawVal] of Object.entries(sourceMap)) {
      const id = String(key || "").trim();
      if (!id) continue;
      if (
        !isWrapped &&
        (id === "version" ||
          id === "updated_at" ||
          id === "statuses" ||
          id === "solved_at" ||
          id === "daily_goal")
      ) {
        continue;
      }
      const norm = normalizeStatusValue(rawVal);
      if (norm === "solved" || norm === "todo") {
        statuses[id] = norm;
      }
    }

    if (isPlainObject(data.solved_at)) {
      for (const [key, rawIso] of Object.entries(data.solved_at)) {
        const id = String(key || "").trim();
        if (!id || statuses[id] !== "solved") continue;
        if (typeof rawIso === "string" && rawIso.trim()) {
          const parsedDate = new Date(rawIso.trim());
          if (!Number.isNaN(parsedDate.getTime())) {
            solvedAt[id] = parsedDate.toISOString();
          }
        }
      }
    }

    return { statuses, solvedAt, updatedAt, dailyGoal };
  }

  function loadLocalProgress() {
    try {
      const raw = safeStorageGet(STORAGE_KEY_PROGRESS);
      if (!raw) return { statuses: {}, solvedAt: {}, updatedAt: null, dailyGoal: 3 };
      const parsed = JSON.parse(raw);
      return parseProgressPayload(parsed);
    } catch (_err) {
      return { statuses: {}, solvedAt: {}, updatedAt: null, dailyGoal: 3 };
    }
  }

  function buildProgressPayload() {
    const sortedStatuses = {};
    const sortedSolvedAt = {};
    const keys = Object.keys(state.exerciseStatuses || {}).sort((a, b) => a.localeCompare(b));
    for (const id of keys) {
      const st = normalizeStatusValue(state.exerciseStatuses[id]);
      if (st === "solved" || st === "todo") {
        sortedStatuses[id] = st;
        if (st === "solved" && typeof state.exerciseSolvedAt[id] === "string" && state.exerciseSolvedAt[id]) {
          sortedSolvedAt[id] = state.exerciseSolvedAt[id];
        }
      }
    }
    return {
      version: 2,
      updated_at: state.progressUpdatedAt || null,
      daily_goal: clampDailyGoal(state.dailyGoal),
      statuses: sortedStatuses,
      solved_at: sortedSolvedAt,
    };
  }

  function saveLocalProgress() {
    safeStorageSet(STORAGE_KEY_PROGRESS, JSON.stringify(buildProgressPayload()));
  }

  function getExerciseStatus(exerciseId) {
    if (typeof exerciseId !== "string" || !exerciseId.trim()) return "none";
    const val = state.exerciseStatuses[exerciseId.trim()];
    return val === "solved" || val === "todo" ? val : "none";
  }

  function getExerciseSolvedAt(exerciseId) {
    if (typeof exerciseId !== "string" || !exerciseId.trim()) return "";
    const id = exerciseId.trim();
    if (getExerciseStatus(id) !== "solved") return "";
    return typeof state.exerciseSolvedAt[id] === "string" ? state.exerciseSolvedAt[id] : "";
  }

  function getSolvedByDayMap() {
    const byDay = new Map();
    for (const [id, st] of Object.entries(state.exerciseStatuses || {})) {
      if (st !== "solved") continue;
      const iso = state.exerciseSolvedAt && state.exerciseSolvedAt[id];
      if (!iso) continue;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = toLocalDateKey(d);
      if (!key) continue;
      let list = byDay.get(key);
      if (!list) {
        list = [];
        byDay.set(key, list);
      }
      list.push({ id, iso, ts: d.getTime() });
    }
    for (const list of byDay.values()) {
      list.sort((a, b) => b.ts - a.ts);
    }
    return byDay;
  }

  function computeActivityStats(byDayMap, goal) {
    const todayKey = toLocalDateKey(new Date());
    const todayList = byDayMap.get(todayKey);
    const todayCount = todayList ? todayList.length : 0;

    // Active days = days with >= 1 solved exercise
    const sortedActiveKeys = Array.from(byDayMap.keys()).sort();
    const activeDays = sortedActiveKeys.length;
    const totalSolved = Object.values(state.exerciseStatuses || {}).filter((v) => v === "solved").length;

    // Current streak (counts consecutive days meeting >= 1 solved; checks today or yesterday as anchor)
    let currentStreak = 0;
    const yesterdayKey = addDaysToKey(todayKey, -1);
    let cursor = byDayMap.has(todayKey) ? todayKey : byDayMap.has(yesterdayKey) ? yesterdayKey : "";
    while (cursor && byDayMap.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToKey(cursor, -1);
    }

    // Best streak across all recorded days
    let bestStreak = 0;
    let run = 0;
    let prevKey = "";
    for (const key of sortedActiveKeys) {
      if (prevKey && addDaysToKey(prevKey, 1) === key) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevKey = key;
    }

    // Last 365 days solved count
    const cutoffKey = addDaysToKey(todayKey, -364);
    let lastYearSolved = 0;
    for (const [key, list] of byDayMap.entries()) {
      if (key >= cutoffKey && key <= todayKey) {
        lastYearSolved += list.length;
      }
    }

    return {
      todayKey,
      todayCount,
      goal: clampDailyGoal(goal),
      currentStreak,
      bestStreak,
      totalSolved,
      activeDays,
      lastYearSolved,
    };
  }

  function getHeatmapLevel(count, goal) {
    if (!count || count <= 0) return 0;
    const g = clampDailyGoal(goal);
    if (count >= Math.ceil(g * 1.5) && count >= g + 1) return 4;
    if (count >= g) return 3;
    if (count >= Math.max(1, Math.ceil(g / 2))) return 2;
    return 1;
  }

  function getProgressFileName() {
    if (state.progressLinkedName) return state.progressLinkedName;
    const parts = String(state.progressPath || "progress.json").split("/");
    return parts[parts.length - 1] || "progress.json";
  }

  function statusLabel(st) {
    const isFr = state.langMode === "fr";
    if (st === "solved") return isFr ? "Résolu" : "Solved";
    if (st === "todo") return isFr ? "À faire" : "To do";
    return isFr ? "Rien" : "None";
  }

  function syncProgressPanel() {
    const scope = state.selectedFileId
      ? getAllRecords().filter((r) => r.fileId === state.selectedFileId)
      : getAllRecords();

    let solved = 0;
    let todo = 0;
    let none = 0;
    for (const rec of scope) {
      const id = rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id : "";
      const st = getExerciseStatus(id);
      if (st === "solved") solved++;
      else if (st === "todo") todo++;
      else none++;
    }

    const total = scope.length;
    const solvedPct = total > 0 ? (solved / total) * 100 : 0;
    const todoPct = total > 0 ? (todo / total) * 100 : 0;

    if (el.progressBarSolved) el.progressBarSolved.style.width = `${solvedPct.toFixed(2)}%`;
    if (el.progressBarTodo) el.progressBarTodo.style.width = `${todoPct.toFixed(2)}%`;
    if (el.progressCountAll) el.progressCountAll.textContent = String(total);
    if (el.progressCountSolved) el.progressCountSolved.textContent = String(solved);
    if (el.progressCountTodo) el.progressCountTodo.textContent = String(todo);
    if (el.progressCountNone) el.progressCountNone.textContent = String(none);

    const hasStatusSelection = state.filterStatuses && state.filterStatuses.size > 0;
    for (const btn of el.quickStatusButtons || []) {
      const key = btn.getAttribute("data-quick-status") || "";
      const isActive = key === "" ? !hasStatusSelection : state.filterStatuses.has(key);
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    }

    if (el.statusFilterHint) {
      if (hasStatusSelection) {
        const count = state.filterStatuses.size;
        el.statusFilterHint.textContent =
          state.langMode === "fr" ? `${count} actif${count > 1 ? "s" : ""}` : `${count} selected`;
        el.statusFilterHint.classList.add("is-active");
      } else {
        el.statusFilterHint.textContent = state.langMode === "fr" ? "Multi-sélection" : "Multi-select";
        el.statusFilterHint.classList.remove("is-active");
      }
    }

    // Sync sidebar daily goal mini card
    const byDay = getSolvedByDayMap();
    const stats = computeActivityStats(byDay, state.dailyGoal);
    const goalPct = Math.min(100, stats.goal > 0 ? (stats.todayCount / stats.goal) * 100 : 0);
    const isFr = state.langMode === "fr";
    if (el.sidebarGoalLabel) el.sidebarGoalLabel.textContent = isFr ? "Objectif du jour" : "Daily goal";
    if (el.sidebarGoalBadge) el.sidebarGoalBadge.textContent = `${stats.todayCount} / ${stats.goal}`;
    if (el.sidebarGoalFill) el.sidebarGoalFill.style.width = `${goalPct.toFixed(2)}%`;
    if (el.sidebarStreakText) {
      el.sidebarStreakText.textContent = isFr
        ? `Série : ${stats.currentStreak}j`
        : `${stats.currentStreak}d streak`;
    }
    if (el.btnOpenActivitySidebar) {
      el.btnOpenActivitySidebar.classList.toggle("is-goal-met", stats.todayCount >= stats.goal);
    }

    const fileName = getProgressFileName();
    if (el.progressFileLabel) {
      el.progressFileLabel.textContent = fileName;
      el.progressFileLabel.title = state.progressFileHandle
        ? `Linked directly to ${fileName}`
        : `JSON file storing exercise statuses (${fileName})`;
    }

    if (el.btnProgressLink) {
      const isLinked = Boolean(state.progressFileHandle);
      el.btnProgressLink.classList.toggle("is-linked", isLinked);
      el.btnProgressLink.textContent = isLinked ? "Linked ✓" : "Link JSON";
      el.btnProgressLink.setAttribute("aria-pressed", isLinked ? "true" : "false");
    }

    const totalMarked = Object.keys(state.exerciseStatuses || {}).length;
    if (el.btnProgressClear) {
      const armed = state.progressClearArmedUntil > Date.now();
      el.btnProgressClear.disabled = totalMarked === 0 && !armed;
      el.btnProgressClear.textContent = armed ? "Confirm?" : "Clear";
    }

    if (el.progressLinkNote) {
      if (state.serverWritable) {
        el.progressLinkNote.textContent = "";
        const strong = document.createElement("strong");
        strong.textContent = "progress.json";
        el.progressLinkNote.appendChild(document.createTextNode("Synced live to "));
        el.progressLinkNote.appendChild(strong);
        el.progressLinkNote.appendChild(document.createTextNode(" via local Node server."));
      } else if (state.progressFileHandle) {
        el.progressLinkNote.textContent = "";
        const strong = document.createElement("strong");
        strong.textContent = fileName;
        el.progressLinkNote.appendChild(document.createTextNode("Auto-saving directly to "));
        el.progressLinkNote.appendChild(strong);
        el.progressLinkNote.appendChild(document.createTextNode(" on every change."));
      } else {
        el.progressLinkNote.textContent = "";
        el.progressLinkNote.appendChild(document.createTextNode("Saved locally. Start "));
        const code = document.createElement("code");
        code.textContent = "node server.mjs";
        el.progressLinkNote.appendChild(code);
        el.progressLinkNote.appendChild(
          document.createTextNode(" to auto-write directly to disk.")
        );
      }
    }

    if (el.activityDialog && el.activityDialog.open) {
      renderActivityDialog(byDay, stats);
    }
  }

  function hasActiveStatusSearchQuery() {
    return /\b(?:status|statut):/i.test(String(state.searchQuery || ""));
  }

  async function checkLocalServerHealth() {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) {
        state.serverWritable = false;
        return false;
      }
      const data = await res.json();
      state.serverWritable = Boolean(data && data.ok && data.writable);
    } catch (_err) {
      state.serverWritable = false;
    }
    if (el.libServerWarning) {
      el.libServerWarning.hidden = state.serverWritable;
    }
    syncProgressPanel();
    return state.serverWritable;
  }

  async function writeProgressToServer() {
    if (!state.serverWritable) return false;
    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildProgressPayload()),
      });
      return res.ok;
    } catch (_err) {
      return false;
    }
  }

  async function writeProgressToLinkedFile() {
    const handle = state.progressFileHandle;
    if (!handle || typeof handle.createWritable !== "function") return false;
    try {
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(buildProgressPayload(), null, 2) + "\n");
      await writable.close();
      return true;
    } catch (_err) {
      showToast("Could not write to linked JSON — re-link or export");
      return false;
    }
  }

  function patchCardStatusDom(exerciseId, nextStatus, solvedIso) {
    const buttons = document.querySelectorAll(
      `.ex-status-btn[data-status-ex-id="${CSS.escape(exerciseId)}"]`
    );
    const touchedCards = new Set();
    for (const btn of buttons) {
      const val = btn.getAttribute("data-set-status");
      const active = val === nextStatus;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      const card = btn.closest(".exercise-card");
      if (card) touchedCards.add(card);
    }
    const isFr = state.langMode === "fr";
    for (const card of touchedCards) {
      card.classList.toggle("is-status-solved", nextStatus === "solved");
      card.classList.toggle("is-status-todo", nextStatus === "todo");
      const existingBadge = card.querySelector(".ex-solved-at");
      if (nextStatus === "solved" && solvedIso) {
        const text = formatSolvedBadge(solvedIso);
        const fullTitle = isFr
          ? `Résolu le ${formatSolvedFull(solvedIso)}`
          : `Solved on ${formatSolvedFull(solvedIso)}`;
        if (existingBadge) {
          existingBadge.textContent = text;
          existingBadge.title = fullTitle;
        } else {
          const group = card.querySelector(".ex-status-group");
          if (group) {
            const span = document.createElement("span");
            span.className = "ex-solved-at tabular-nums";
            span.title = fullTitle;
            span.textContent = text;
            group.insertAdjacentElement("afterend", span);
          }
        }
      } else if (existingBadge) {
        existingBadge.remove();
      }
    }
  }

  async function setExerciseStatus(exerciseId, rawNextStatus, options = {}) {
    const id = typeof exerciseId === "string" ? exerciseId.trim() : "";
    if (!id) return;
    const nextStatus = normalizeStatusValue(rawNextStatus);
    const prevStatus = getExerciseStatus(id);
    if (prevStatus === nextStatus && !options.force) return;

    const nowIso = new Date().toISOString();
    if (nextStatus === "none") {
      delete state.exerciseStatuses[id];
      delete state.exerciseSolvedAt[id];
    } else if (nextStatus === "solved") {
      state.exerciseStatuses[id] = "solved";
      state.exerciseSolvedAt[id] = nowIso;
    } else {
      state.exerciseStatuses[id] = nextStatus;
      delete state.exerciseSolvedAt[id];
    }
    state.progressUpdatedAt = nowIso;
    saveLocalProgress();

    const wroteServer = state.serverWritable ? await writeProgressToServer() : false;
    const wroteDisk = !wroteServer && state.progressFileHandle ? await writeProgressToLinkedFile() : false;
    syncProgressPanel();

    if (state.filterStatuses.size > 0 || hasActiveStatusSearchQuery()) {
      renderResults();
    } else {
      patchCardStatusDom(id, nextStatus, nextStatus === "solved" ? nowIso : "");
    }

    if (!options.silent) {
      const timeSuffix = nextStatus === "solved" ? ` · ${formatSolvedBadge(nowIso)}` : "";
      const saveSuffix = wroteServer ? " · saved" : wroteDisk ? " · JSON saved" : "";
      showToast(`${id}: ${statusLabel(nextStatus)}${timeSuffix}${saveSuffix}`);
    }
  }

  async function setDailyGoal(nextGoal) {
    const clamped = clampDailyGoal(nextGoal);
    if (clamped === state.dailyGoal) {
      if (el.activityGoalInput) el.activityGoalInput.value = String(clamped);
      return;
    }
    state.dailyGoal = clamped;
    state.progressUpdatedAt = new Date().toISOString();
    saveLocalProgress();
    if (state.serverWritable) {
      await writeProgressToServer();
    } else if (state.progressFileHandle) {
      await writeProgressToLinkedFile();
    }
    syncProgressPanel();
    showToast(
      state.langMode === "fr"
        ? `Objectif journalier : ${clamped} exo/jour`
        : `Daily goal: ${clamped} ex/day`
    );
  }

  function showHeatmapTooltip(cell) {
    const tip = el.activityHeatmapTooltip;
    if (!tip || !cell) return;
    const text = cell.getAttribute("data-tip") || "";
    if (!text) return;
    tip.textContent = text;
    tip.hidden = false;
    const rect = cell.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, left));
    let top = rect.top - tipRect.height - 8;
    if (top < 8) top = rect.bottom + 8;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideHeatmapTooltip() {
    if (el.activityHeatmapTooltip) el.activityHeatmapTooltip.hidden = true;
  }

  function collectActivityYears(byDayMap) {
    const currentYear = new Date().getFullYear();
    const years = new Set([currentYear, currentYear - 1]);
    for (const key of byDayMap.keys()) {
      const y = Number(String(key).slice(0, 4));
      if (Number.isInteger(y) && y >= 2000 && y <= currentYear + 1) {
        years.add(y);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }

  function renderHeatmap(byDayMap, stats) {
    if (!el.activityHeatmapGrid || !el.activityHeatmapMonths) return;
    const isFr = state.langMode === "fr";
    const locale = getUiLocaleTag();
    const todayDate = parseDateKey(stats.todayKey) || new Date();
    todayDate.setHours(12, 0, 0, 0);

    // Populate year pills ("12m" + individual years)
    const years = collectActivityYears(byDayMap);
    if (el.heatmapYearPills) {
      const pillHtml = [
        `<button type="button" class="hm-year-btn${state.heatmapYearMode === "rolling" ? " is-active" : ""}" data-hm-year="rolling" aria-pressed="${state.heatmapYearMode === "rolling" ? "true" : "false"}">${isFr ? "12 mois" : "12m"}</button>`,
        ...years.map((yr) => {
          const active = Number(state.heatmapYearMode) === yr;
          return `<button type="button" class="hm-year-btn${active ? " is-active" : ""}" data-hm-year="${yr}" aria-pressed="${active ? "true" : "false"}">${yr}</button>`;
        }),
      ];
      el.heatmapYearPills.innerHTML = pillHtml.join("");
    }

    const isRolling = state.heatmapYearMode === "rolling";
    const targetYear = isRolling ? todayDate.getFullYear() : Number(state.heatmapYearMode) || todayDate.getFullYear();

    let rangeStart;
    let rangeEnd;
    let gridStart;
    let totalWeeks;
    if (isRolling) {
      const dow = (todayDate.getDay() + 6) % 7; // Mon=0..Sun=6
      totalWeeks = 53;
      rangeEnd = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate(), 12, 0, 0, 0);
      gridStart = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate() - dow - (totalWeeks - 1) * 7, 12, 0, 0, 0);
      rangeStart = new Date(gridStart);
    } else {
      rangeStart = new Date(targetYear, 0, 1, 12, 0, 0, 0);
      rangeEnd = new Date(targetYear, 11, 31, 12, 0, 0, 0);
      const startDow = (rangeStart.getDay() + 6) % 7;
      gridStart = new Date(targetYear, 0, 1 - startDow, 12, 0, 0, 0);
      const endDow = (rangeEnd.getDay() + 6) % 7;
      const gridEnd = new Date(targetYear, 11, 31 + (6 - endDow), 12, 0, 0, 0);
      const diffDays = Math.round((gridEnd.getTime() - gridStart.getTime()) / 86400000) + 1;
      totalWeeks = Math.ceil(diffDays / 7);
    }

    const rangeStartKey = toLocalDateKey(rangeStart);
    const rangeEndKey = toLocalDateKey(rangeEnd);
    const monthShortFmt = new Intl.DateTimeFormat(locale, { month: "short" });
    const monthLabelNodes = [];
    let lastLabelCol = -10;
    let periodSolved = 0;

    const cellsHtml = [];
    for (let w = 0; w < totalWeeks; w++) {
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + w * 7 + d,
          12, 0, 0, 0
        );
        const key = toLocalDateKey(cellDate);
        const outsideRange = isRolling
          ? key > stats.todayKey
          : key < rangeStartKey || key > rangeEndKey;

        // Place month label directly above the week containing the 1st of any month (anti-overlap guard)
        if (!outsideRange && (cellDate.getDate() === 1 || (w === 0 && d === 0))) {
          if (w - lastLabelCol >= 3) {
            const lbl = monthShortFmt.format(cellDate).replace(/\.$/, "");
            monthLabelNodes.push(
              `<span class="heatmap-month-lbl" style="left:${w * 16}px">${escapeHtml(lbl)}</span>`
            );
            lastLabelCol = w;
          }
        }

        if (outsideRange) {
          cellsHtml.push(`<span class="hm-cell is-outside" aria-hidden="true"></span>`);
          continue;
        }

        const list = byDayMap.get(key);
        const count = list ? list.length : 0;
        periodSolved += count;
        const lv = getHeatmapLevel(count, stats.goal);
        const isSelected = state.activitySelectedDate === key;
        const isToday = key === stats.todayKey;
        const isFuture = key > stats.todayKey;
        const dateNice = formatDateKeyHeading(key);
        const goalNote =
          count >= stats.goal
            ? isFr
              ? " · Objectif atteint ✓"
              : " · Goal met ✓"
            : "";
        const tip = isFuture
          ? `${dateNice}`
          : count === 0
            ? isFr
              ? `Aucun exercice résolu · ${dateNice}`
              : `No exercises solved · ${dateNice}`
            : isFr
              ? `${count} exercice${count > 1 ? "s" : ""} résolu${count > 1 ? "s" : ""} · ${dateNice}${goalNote}`
              : `${count} exercise${count > 1 ? "s" : ""} solved · ${dateNice}${goalNote}`;

        cellsHtml.push(
          `<button type="button" class="hm-cell lv-${isFuture ? 0 : lv}${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}${isFuture ? " is-outside" : ""}" data-cal-date="${key}" data-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`
        );
      }
    }

    el.activityHeatmapMonths.style.width = `${totalWeeks * 16}px`;
    el.activityHeatmapMonths.innerHTML = monthLabelNodes.join("");
    el.activityHeatmapGrid.innerHTML = cellsHtml.join("");

    if (el.heatmapSummary) {
      if (isRolling) {
        el.heatmapSummary.textContent = isFr
          ? `${stats.lastYearSolved} résolu${stats.lastYearSolved > 1 ? "s" : ""} sur les 12 derniers mois`
          : `${stats.lastYearSolved} solved in the last 12 months`;
      } else {
        el.heatmapSummary.textContent = isFr
          ? `${periodSolved} résolu${periodSolved > 1 ? "s" : ""} en ${targetYear}`
          : `${periodSolved} solved in ${targetYear}`;
      }
    }
    if (el.heatmapLegendLess) el.heatmapLegendLess.textContent = isFr ? "Moins" : "Less";
    if (el.heatmapLegendMore) el.heatmapLegendMore.textContent = isFr ? "Plus" : "More";
    if (el.hmWdMon) el.hmWdMon.textContent = isFr ? "Lun" : "Mon";
    if (el.hmWdWed) el.hmWdWed.textContent = isFr ? "Mer" : "Wed";
    if (el.hmWdFri) el.hmWdFri.textContent = isFr ? "Ven" : "Fri";
  }

  function renderCalendar(byDayMap, stats) {
    if (!el.calGrid || !el.calWeekdays) return;
    const isFr = state.langMode === "fr";
    const locale = getUiLocaleTag();
    const year = state.activityCalYear;
    const month = state.activityCalMonth;
    const isYearView = state.calViewMode === "year";

    // Sync month & year dropdowns
    if (el.calMonthSelect) {
      const monthFmt = new Intl.DateTimeFormat(locale, { month: "long" });
      if (el.calMonthSelect.options.length !== 12 || el.calMonthSelect.getAttribute("data-loc") !== locale) {
        el.calMonthSelect.setAttribute("data-loc", locale);
        el.calMonthSelect.innerHTML = Array.from({ length: 12 }, (_, m) => {
          const lbl = monthFmt.format(new Date(2025, m, 1, 12, 0, 0, 0));
          return `<option value="${m}">${escapeHtml(lbl.charAt(0).toUpperCase() + lbl.slice(1))}</option>`;
        }).join("");
      }
      el.calMonthSelect.value = String(month);
      el.calMonthSelect.hidden = isYearView;
    }

    if (el.calYearSelect) {
      const yearsSet = new Set(collectActivityYears(byDayMap));
      yearsSet.add(year);
      yearsSet.add(new Date().getFullYear() + 1);
      const minY = Math.min(...yearsSet);
      const maxY = Math.max(...yearsSet);
      const opts = [];
      for (let y = maxY; y >= minY; y--) {
        opts.push(`<option value="${y}">${y}</option>`);
      }
      el.calYearSelect.innerHTML = opts.join("");
      el.calYearSelect.value = String(year);
    }

    const monthDate = new Date(year, month, 1, 12, 0, 0, 0);
    if (el.calMonthLabel) {
      el.calMonthLabel.textContent = isYearView
        ? String(year)
        : monthDate.toLocaleDateString(locale, { month: "long", year: "numeric" });
    }

    if (el.btnCalViewMonth) {
      el.btnCalViewMonth.classList.toggle("is-active", !isYearView);
      el.btnCalViewMonth.setAttribute("aria-pressed", !isYearView ? "true" : "false");
      el.btnCalViewMonth.textContent = isFr ? "Mois" : "Month";
    }
    if (el.btnCalViewYear) {
      el.btnCalViewYear.classList.toggle("is-active", isYearView);
      el.btnCalViewYear.setAttribute("aria-pressed", isYearView ? "true" : "false");
      el.btnCalViewYear.textContent = isFr ? "Année" : "Year";
    }
    if (el.calMonthView) el.calMonthView.hidden = isYearView;
    if (el.calYearView) el.calYearView.hidden = !isYearView;
    if (el.btnCalToday) el.btnCalToday.textContent = isFr ? "Aujourd'hui" : "Today";

    if (isYearView && el.calYearView) {
      const monthLongFmt = new Intl.DateTimeFormat(locale, { month: "short" });
      const cards = [];
      for (let m = 0; m < 12; m++) {
        const first = new Date(year, m, 1, 12, 0, 0, 0);
        const daysInMonth = new Date(year, m + 1, 0, 12, 0, 0, 0).getDate();
        const leadEmpty = (first.getDay() + 6) % 7;
        let monthTotal = 0;
        const miniCells = [];
        for (let e = 0; e < leadEmpty; e++) {
          miniCells.push(`<span class="cal-mini-cell is-pad" aria-hidden="true"></span>`);
        }
        for (let day = 1; day <= daysInMonth; day++) {
          const k = `${year}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const list = byDayMap.get(k);
          const count = list ? list.length : 0;
          monthTotal += count;
          const lv = getHeatmapLevel(count, stats.goal);
          const isToday = k === stats.todayKey;
          const isSel = k === state.activitySelectedDate;
          miniCells.push(
            `<span class="cal-mini-cell lv-${lv}${isToday ? " is-today" : ""}${isSel ? " is-selected" : ""}" title="${escapeHtml(`${k}: ${count}`)}"></span>`
          );
        }
        const mTitle = monthLongFmt.format(first).replace(/\.$/, "");
        const isCurrentMonth = m === new Date().getMonth() && year === new Date().getFullYear();
        cards.push(`
          <button type="button" class="cal-mini-month${isCurrentMonth ? " is-current" : ""}" data-cal-jump-month="${m}" data-cal-jump-year="${year}">
            <span class="cal-mini-head">
              <span class="cal-mini-title">${escapeHtml(mTitle)}</span>
              <span class="cal-mini-count${monthTotal > 0 ? " has-activity" : ""} tabular-nums">${monthTotal}</span>
            </span>
            <span class="cal-mini-cells">${miniCells.join("")}</span>
          </button>
        `);
      }
      el.calYearView.innerHTML = cards.join("");
      return;
    }

    const wds = isFr
      ? ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    el.calWeekdays.innerHTML = wds.map((w) => `<span class="cal-wd">${w}</span>`).join("");

    const firstDow = (monthDate.getDay() + 6) % 7; // Mon=0..Sun=6
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(year, month, 1 - firstDow + i, 12, 0, 0, 0);
      const key = toLocalDateKey(d);
      const isOutside = d.getMonth() !== month;
      const isToday = key === stats.todayKey;
      const isSelected = key === state.activitySelectedDate;
      const list = byDayMap.get(key);
      const count = list ? list.length : 0;
      const lv = getHeatmapLevel(count, stats.goal);
      const goalMet = count >= stats.goal;
      const pct = Math.min(100, stats.goal > 0 ? Math.round((count / stats.goal) * 100) : 0);
      cells.push(`
        <button
          type="button"
          class="cal-day lv-${lv}${goalMet ? " is-goal-met" : ""}${isOutside ? " is-outside" : ""}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}"
          data-cal-date="${key}"
          aria-pressed="${isSelected ? "true" : "false"}"
          title="${escapeHtml(`${formatDateKeyHeading(key)} · ${count} / ${stats.goal}`)}"
        >
          <span class="cal-day-top">
            <span class="cal-day-num">${d.getDate()}</span>
            ${goalMet ? '<span class="cal-day-check" aria-hidden="true">✓</span>' : ""}
          </span>
          <span class="cal-day-meta">${count > 0 ? `${count}` : "&nbsp;"}</span>
          <span class="cal-day-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
        </button>
      `);
    }
    el.calGrid.innerHTML = cells.join("");
  }

  function renderDayLog(byDayMap, stats) {
    if (!el.dayLogList || !el.dayLogTitle || !el.dayLogSub || !el.dayLogBadge || !el.dayLogEmpty) {
      return;
    }
    const isFr = state.langMode === "fr";
    const selKey = state.activitySelectedDate || stats.todayKey;
    const entries = byDayMap.get(selKey) || [];
    const count = entries.length;
    const goal = stats.goal;

    el.dayLogTitle.textContent =
      selKey === stats.todayKey
        ? `${isFr ? "Aujourd'hui" : "Today"} — ${formatDateKeyHeading(selKey)}`
        : formatDateKeyHeading(selKey);
    el.dayLogSub.textContent = isFr
      ? `${count} exercice${count > 1 ? "s" : ""} résolu${count > 1 ? "s" : ""} · Objectif : ${goal}`
      : `${count} exercise${count !== 1 ? "s" : ""} solved · Goal: ${goal}`;

    el.dayLogBadge.textContent = `${count} / ${goal}`;
    el.dayLogBadge.classList.remove("is-empty", "is-progress", "is-met");
    el.dayLogBadge.classList.add(count === 0 ? "is-empty" : count >= goal ? "is-met" : "is-progress");

    if (count === 0) {
      el.dayLogList.innerHTML = "";
      el.dayLogEmpty.hidden = false;
      el.dayLogEmpty.textContent = isFr
        ? "Aucun exercice résolu à cette date."
        : "No exercises solved on this date yet.";
      return;
    }

    el.dayLogEmpty.hidden = true;
    const recById = new Map();
    for (const rec of getAllRecords()) {
      const id = rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id.trim() : "";
      if (id && !recById.has(id)) recById.set(id, rec);
    }

    el.dayLogList.innerHTML = entries
      .map((entry) => {
        const rec = recById.get(entry.id);
        const chap = rec && rec.raw && rec.raw.best_matching_chapter ? rec.raw.best_matching_chapter : "";
        const diff = rec && rec.raw && typeof rec.raw.difficulty === "number" ? `AoPS ${rec.raw.difficulty.toFixed(2)}` : "";
        const meta = [chap, diff].filter(Boolean).join(" · ") || (rec ? rec.fileName : "");
        const jumpBtn = rec
          ? `<button type="button" class="day-log-jump-btn" data-jump-ex-id="${escapeHtml(entry.id)}">${isFr ? "Voir" : "Open"}</button>`
          : "";
        return `
          <li class="day-log-item">
            <div class="day-log-item-main">
              <span class="day-log-item-id" title="${escapeHtml(entry.id)}">${escapeHtml(entry.id)}</span>
              ${meta ? `<span class="day-log-item-meta" title="${escapeHtml(meta)}">${escapeHtml(meta)}</span>` : ""}
            </div>
            <div class="day-log-item-right">
              <span class="day-log-time tabular-nums" title="${escapeHtml(formatSolvedFull(entry.iso))}">${escapeHtml(formatTimeOnly(entry.iso))}</span>
              ${jumpBtn}
            </div>
          </li>
        `;
      })
      .join("");
  }

  function renderActivityDialog(precomputedByDay, precomputedStats) {
    const byDay = precomputedByDay || getSolvedByDayMap();
    const stats = precomputedStats || computeActivityStats(byDay, state.dailyGoal);
    const isFr = state.langMode === "fr";

    if (!state.activitySelectedDate) state.activitySelectedDate = stats.todayKey;

    if (el.activityTitle) {
      el.activityTitle.textContent = isFr ? "Activité & Objectif journalier" : "Activity & Daily Goal";
    }
    if (el.activitySubtitle) {
      el.activitySubtitle.textContent = isFr
        ? "Horodatages de résolution, séries, calendrier et graphique de contributions"
        : "Solve timestamps, streaks, calendar & contribution graph";
    }
    if (el.activityGoalKicker) {
      el.activityGoalKicker.textContent = isFr ? "Objectif du jour" : "Daily goal";
    }
    if (el.headingHeatmap) {
      el.headingHeatmap.textContent = isFr ? "Graphique d'activité (style GitHub)" : "Contribution graph";
    }
    if (el.activityGoalInput) {
      el.activityGoalInput.value = String(stats.goal);
    }
    if (el.activityTodayProgress) {
      el.activityTodayProgress.textContent = `${stats.todayCount} / ${stats.goal}`;
    }
    if (el.activityTodayStatus) {
      const met = stats.todayCount >= stats.goal;
      el.activityTodayStatus.classList.toggle("is-met", met);
      if (met) {
        el.activityTodayStatus.textContent = isFr ? "Objectif atteint ✓" : "Goal reached ✓";
      } else {
        const rem = stats.goal - stats.todayCount;
        el.activityTodayStatus.textContent = isFr
          ? `${rem} restant${rem > 1 ? "s" : ""} aujourd'hui`
          : `${rem} remaining today`;
      }
    }
    if (el.activityGoalBar) {
      const pct = Math.min(100, stats.goal > 0 ? (stats.todayCount / stats.goal) * 100 : 0);
      el.activityGoalBar.style.width = `${pct.toFixed(2)}%`;
    }

    if (el.kpiCurrentStreak) el.kpiCurrentStreak.textContent = isFr ? `${stats.currentStreak}j` : `${stats.currentStreak}d`;
    if (el.kpiBestStreak) el.kpiBestStreak.textContent = isFr ? `${stats.bestStreak}j` : `${stats.bestStreak}d`;
    if (el.kpiTotalSolved) el.kpiTotalSolved.textContent = String(stats.totalSolved);
    if (el.kpiActiveDays) el.kpiActiveDays.textContent = String(stats.activeDays);
    if (el.kpiCurrentStreakLbl) el.kpiCurrentStreakLbl.textContent = isFr ? "Série actuelle" : "Current streak";
    if (el.kpiBestStreakLbl) el.kpiBestStreakLbl.textContent = isFr ? "Meilleure série" : "Best streak";
    if (el.kpiTotalSolvedLbl) el.kpiTotalSolvedLbl.textContent = isFr ? "Total résolus" : "Total solved";
    if (el.kpiActiveDaysLbl) el.kpiActiveDaysLbl.textContent = isFr ? "Jours actifs" : "Active days";

    if (el.activityMascot) {
      el.activityMascot.classList.toggle("kestrel-lift", stats.todayCount >= stats.goal);
    }

    renderGoalCalculator();
    renderHeatmap(byDay, stats);
    renderCalendar(byDay, stats);
    renderDayLog(byDay, stats);
  }

  function getGoalCalcScopeCount(scope) {
    const all = getAllRecords();
    const filtered = getFilteredRecords();
    if (scope === "filtered") {
      return filtered.length;
    }
    if (scope === "unsolved") {
      return filtered.filter((r) => getExerciseStatus(r.raw && r.raw.exercise_id) !== "solved").length;
    }
    if (scope === "todo") {
      return all.filter((r) => getExerciseStatus(r.raw && r.raw.exercise_id) === "todo").length;
    }
    if (scope === "all_unsolved") {
      return all.filter((r) => getExerciseStatus(r.raw && r.raw.exercise_id) !== "solved").length;
    }
    return Math.max(1, Math.round(Number(el.goalCalcCount && el.goalCalcCount.value) || 1));
  }

  function computeGoalCalculator() {
    const scope = (el.goalCalcScope && el.goalCalcScope.value) || "unsolved";
    const count =
      scope === "custom"
        ? Math.max(1, Math.round(Number(el.goalCalcCount && el.goalCalcCount.value) || 1))
        : Math.max(0, getGoalCalcScopeCount(scope));
    const daysPerWeek = Math.min(7, Math.max(3, Number(el.goalCalcDayswk && el.goalCalcDayswk.value) || 6));

    const now = new Date();
    const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
    const deadlineVal = el.goalCalcDeadline && el.goalCalcDeadline.value;

    let calendarDays = 14;
    let finishDate;
    if (deadlineVal) {
      const target = parseDateKey(deadlineVal);
      if (target) {
        target.setHours(12, 0, 0, 0);
        const diff = Math.round((target.getTime() - todayNoon.getTime()) / 86400000) + 1;
        calendarDays = Math.max(1, diff);
        finishDate = target;
      }
    }
    if (!finishDate) {
      const durVal = Math.max(1, Math.round(Number(el.goalCalcDuration && el.goalCalcDuration.value) || 14));
      const unit = (el.goalCalcUnit && el.goalCalcUnit.value) || "days";
      calendarDays = unit === "months" ? durVal * 30 : unit === "weeks" ? durVal * 7 : durVal;
      finishDate = new Date(todayNoon);
      finishDate.setDate(todayNoon.getDate() + Math.max(0, calendarDays - 1));
    }

    const studyDays = Math.max(1, Math.round((calendarDays * daysPerWeek) / 7));
    const exactPace = count > 0 ? count / studyDays : 0;
    const recommended = count > 0 ? Math.min(50, Math.max(1, Math.ceil(exactPace))) : 1;

    return { scope, count, daysPerWeek, calendarDays, studyDays, exactPace, recommended, finishDate };
  }

  function renderGoalCalculator() {
    if (!el.goalCalcRecVal || !el.goalCalcScope) return;
    const isFr = state.langMode === "fr";
    const locale = getUiLocaleTag();
    const calc = computeGoalCalculator();

    if (el.goalCalcTitle) el.goalCalcTitle.textContent = isFr ? "Calculateur d'objectif journalier" : "Daily Goal Calculator";
    if (el.goalCalcSub) {
      el.goalCalcSub.textContent = isFr
        ? "Calculez votre rythme quotidien selon la sélection et la durée visée"
        : "Plan your daily pace from selected exercises and target duration";
    }
    if (el.goalCalcCount && calc.scope !== "custom") {
      el.goalCalcCount.value = String(calc.count);
      el.goalCalcCount.disabled = true;
    } else if (el.goalCalcCount) {
      el.goalCalcCount.disabled = false;
    }
    if (el.goalCalcCountWrap) {
      el.goalCalcCountWrap.classList.toggle("is-auto", calc.scope !== "custom");
    }

    el.goalCalcRecVal.textContent = isFr
      ? `${calc.recommended} exo/jour`
      : `${calc.recommended} ex./day`;
    if (el.goalCalcExact) {
      el.goalCalcExact.textContent = isFr
        ? `${calc.exactPace.toFixed(2)} exo/jour d'étude`
        : `${calc.exactPace.toFixed(2)} ex./study day`;
    }
    if (el.goalCalcStudyDays) {
      el.goalCalcStudyDays.textContent = isFr
        ? `${calc.studyDays} jour${calc.studyDays > 1 ? "s" : ""} d'étude (${calc.count} ex.)`
        : `${calc.studyDays} study day${calc.studyDays !== 1 ? "s" : ""} (${calc.count} ex.)`;
    }
    if (el.goalCalcFinish) {
      const fStr = calc.finishDate.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
      el.goalCalcFinish.textContent = isFr ? `Fin : ${fStr}` : `Finish: ${fStr}`;
    }
    if (el.btnGoalCalcApply) {
      el.btnGoalCalcApply.disabled = calc.count === 0;
      el.btnGoalCalcApply.textContent = isFr
        ? `Appliquer (${calc.recommended}/j)`
        : `Apply (${calc.recommended}/d)`;
      el.btnGoalCalcApply.setAttribute("data-apply-goal", String(calc.recommended));
    }
  }

  function openActivityDialog(initialDateKey) {
    if (!el.activityDialog) return;
    const todayKey = toLocalDateKey(new Date());
    const targetKey = initialDateKey && parseDateKey(initialDateKey) ? initialDateKey : todayKey;
    state.activitySelectedDate = targetKey;
    const d = parseDateKey(targetKey) || new Date();
    state.activityCalYear = d.getFullYear();
    state.activityCalMonth = d.getMonth();
    renderActivityDialog();
    openDialog(el.activityDialog);
    window.requestAnimationFrame(() => {
      if (el.heatmapScrollWrap) {
        el.heatmapScrollWrap.scrollLeft = el.heatmapScrollWrap.scrollWidth;
      }
    });
  }

  function jumpToExerciseById(exerciseId) {
    const id = String(exerciseId || "").trim();
    if (!id) return;
    if (el.activityDialog && el.activityDialog.open) {
      closeDialog(el.activityDialog);
    }
    if (state.pdfMode) setPdfMode(false);
    let filtered = getFilteredRecords();
    let idx = filtered.findIndex((r) => r.raw && r.raw.exercise_id === id);
    if (idx === -1) {
      state.selectedFileId = "";
      resetFilters();
      filtered = getFilteredRecords();
      idx = filtered.findIndex((r) => r.raw && r.raw.exercise_id === id);
    }
    if (idx === -1) return;
    const perPage = getEffectivePageSize(filtered.length);
    state.currentPage = Math.floor(idx / perPage) + 1;
    state.focusedRecordKey = filtered[idx].key;
    renderAll();
    window.requestAnimationFrame(() => {
      const card = document.querySelector(
        `[data-record-key="${CSS.escape(filtered[idx].key)}"]`
      );
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }

  async function linkProgressJsonFile() {
    const canOpen = typeof window.showOpenFilePicker === "function";
    const canSave = typeof window.showSaveFilePicker === "function";
    if (!canOpen && !canSave) {
      showToast("Direct file linking requires Chrome/Edge — use Import / Export JSON");
      return;
    }

    let handle = null;
    try {
      if (canOpen) {
        const picked = await window.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: "Progress JSON",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        handle = picked && picked[0] ? picked[0] : null;
      } else {
        handle = await window.showSaveFilePicker({
          suggestedName: "progress.json",
          types: [
            {
              description: "Progress JSON",
              accept: { "application/json": [".json"] },
            },
          ],
        });
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      showToast("Browser blocked direct file access — use Import / Export JSON");
      return;
    }

    if (!handle) return;

    try {
      if (typeof handle.requestPermission === "function") {
        const perm = await handle.requestPermission({ mode: "readwrite" });
        if (perm !== "granted") {
          showToast("Write permission denied — use Export JSON instead");
          return;
        }
      }

      let loadedCount = 0;
      if (typeof handle.getFile === "function") {
        const file = await handle.getFile();
        const text = (await file.text()).trim();
        if (text) {
          const parsed = parseProgressPayload(JSON.parse(text));
          loadedCount = Object.keys(parsed.statuses).length;
          if (loadedCount > 0) {
            state.exerciseStatuses = parsed.statuses;
            state.exerciseSolvedAt = parsed.solvedAt;
            state.dailyGoal = parsed.dailyGoal;
            state.progressUpdatedAt = parsed.updatedAt || new Date().toISOString();
            saveLocalProgress();
          }
        }
      }

      state.progressFileHandle = handle;
      state.progressLinkedName = handle.name || "progress.json";

      if (loadedCount === 0) {
        await writeProgressToLinkedFile();
      }

      renderAll();
      showToast(`Linked ${state.progressLinkedName} (${Object.keys(state.exerciseStatuses).length} marked)`);
    } catch (_err) {
      showToast("Invalid JSON file — select progress.json");
    }
  }

  function exportProgressJson() {
    const payload = JSON.stringify(buildProgressPayload(), null, 2) + "\n";
    const fileName = getProgressFileName().replace(/[^a-zA-Z0-9._-]+/g, "_") || "progress.json";
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    const count = Object.keys(state.exerciseStatuses || {}).length;
    showToast(`Downloaded ${fileName} (${count} marked)`);
  }

  async function importProgressJson(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsedJson = JSON.parse(text);
      const parsed = parseProgressPayload(parsedJson);
      state.exerciseStatuses = parsed.statuses;
      state.exerciseSolvedAt = parsed.solvedAt;
      state.dailyGoal = parsed.dailyGoal;
      state.progressUpdatedAt = parsed.updatedAt || new Date().toISOString();
      saveLocalProgress();
      if (state.serverWritable) {
        await writeProgressToServer();
      } else if (state.progressFileHandle) {
        await writeProgressToLinkedFile();
      }
      renderAll();
      showToast(
        `Imported ${Object.keys(parsed.statuses).length} status${
          Object.keys(parsed.statuses).length === 1 ? "" : "es"
        } from ${file.name}`
      );
    } catch (_err) {
      showToast("Could not import JSON — invalid progress file");
    }
  }

  async function clearAllProgress() {
    const markedCount = Object.keys(state.exerciseStatuses || {}).length;
    if (markedCount === 0) return;
    const now = Date.now();
    if (state.progressClearArmedUntil <= now) {
      state.progressClearArmedUntil = now + 4000;
      if (state.progressClearTimer) window.clearTimeout(state.progressClearTimer);
      state.progressClearTimer = window.setTimeout(() => {
        state.progressClearArmedUntil = 0;
        syncProgressPanel();
      }, 4050);
      syncProgressPanel();
      showToast("Click Clear again to reset all statuses");
      return;
    }

    state.progressClearArmedUntil = 0;
    if (state.progressClearTimer) {
      window.clearTimeout(state.progressClearTimer);
      state.progressClearTimer = null;
    }
    state.exerciseStatuses = {};
    state.exerciseSolvedAt = {};
    state.progressUpdatedAt = new Date().toISOString();
    saveLocalProgress();
    if (state.serverWritable) {
      await writeProgressToServer();
    } else if (state.progressFileHandle) {
      await writeProgressToLinkedFile();
    }
    renderAll();
    showToast("All exercise statuses cleared");
  }

  (function initLocalProgressState() {
    const initial = loadLocalProgress();
    state.exerciseStatuses = initial.statuses;
    state.exerciseSolvedAt = initial.solvedAt;
    state.dailyGoal = initial.dailyGoal;
    state.progressUpdatedAt = initial.updatedAt;
  })();

  function loadTheme() {
    const saved = safeStorageGet(STORAGE_KEY_THEME);
    if (saved === "dark" || saved === "light") return saved;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme, opts = {}) {
    state.theme = theme === "dark" ? "dark" : "light";
    if (opts && opts.fromUserToggle && state.pdfStyleOutside && !state.pdfMode) {
      if (state.theme === "dark" && state.pdfPalette === "print-classic") {
        state.pdfPalette = "classic";
        savePrefs();
      } else if (state.theme === "light" && state.pdfPalette === "obsidian") {
        state.pdfPalette = "classic";
        savePrefs();
      }
    }
    document.documentElement.setAttribute("data-theme", state.theme);
    safeStorageSet(STORAGE_KEY_THEME, state.theme);
    const label = state.theme === "dark" ? "Enable light mode" : "Enable dark mode";
    const title = state.theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    if (el.btnTheme) {
      el.btnTheme.setAttribute("aria-label", label);
      el.btnTheme.title = title;
    }
    if (el.btnPdfTheme) {
      el.btnPdfTheme.setAttribute("aria-label", label);
      el.btnPdfTheme.title = title;
    }
    if (opts && opts.fromUserToggle && state.pdfStyleOutside && !state.pdfMode) {
      syncLanguageAndPdfControls();
    }
  }

  function loadLangMode() {
    const saved = safeStorageGet(STORAGE_KEY_LANG);
    if (saved === "en" || saved === "both" || saved === "fr") return saved;
    return "en";
  }

  function loadPrefs() {
    const defaults = {
      showStatementTranslations: true,
      showSolutionTranslations: true,
      showOriginLabels: true,
      pdfColumns: 1,
      pdfShowSolutions: true,
      pdfShowMeta: true,
      pdfShowToc: true,
      pdfPalette: "classic",
      pdfStyleOutside: false,
      pdfPageSize: "a4",
      pdfMargins: "standard",
      pdfPrintColor: "bw",
      pdfPrintHints: true,
      comfortBrightness: 100,
      comfortContrast: 100,
      comfortWarmth: 0,
      comfortFontScale: 100,
      figuresKeepColor: false,
      figuresKeepBrightness: false,
      sidebarCollapsed: false,
      pageSize: 20,
    };
    const validPalettes = new Set(["classic", "print-classic", "cotton", "mineral", "linen", "vellum", "blueprint", "obsidian"]);
    const legacyPaletteMap = {
      ivory: "vellum",
      sepia: "vellum",
      sand: "cotton",
      sage: "linen",
      chalk: "linen",
      oxford: "mineral",
      nord: "blueprint",
    };
    const resolvePalette = (raw) => {
      if (validPalettes.has(raw)) return raw;
      if (raw && legacyPaletteMap[raw]) return legacyPaletteMap[raw];
      return "classic";
    };
    const validPageSizes = new Set(["a4", "letter"]);
    const validMargins = new Set(["compact", "standard", "wide"]);
    const validPrintColors = new Set(["bw", "palette"]);
    const validResultsPageSizes = new Set([10, 20, 30, 50, "all"]);
    const clamp = (val, min, max, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
    };
    try {
      const saved = JSON.parse(safeStorageGet(STORAGE_KEY_PREFS) || "null");
      if (saved && typeof saved === "object") {
        return {
          showStatementTranslations: saved.showStatementTranslations !== false,
          showSolutionTranslations: saved.showSolutionTranslations !== false,
          showOriginLabels: saved.showOriginLabels !== false,
          pdfColumns: saved.pdfColumns === 2 ? 2 : 1,
          pdfShowSolutions: saved.pdfShowSolutions !== false,
          pdfShowMeta: saved.pdfShowMeta !== false,
          pdfShowToc: saved.pdfShowToc !== false,
          pdfPalette: resolvePalette(saved.pdfPalette),
          pdfStyleOutside: saved.pdfStyleOutside === true,
          pdfPageSize: validPageSizes.has(saved.pdfPageSize) ? saved.pdfPageSize : "a4",
          pdfMargins: validMargins.has(saved.pdfMargins) ? saved.pdfMargins : "standard",
          pdfPrintColor: validPrintColors.has(saved.pdfPrintColor) ? saved.pdfPrintColor : "bw",
          pdfPrintHints: saved.pdfPrintHints !== false,
          comfortBrightness: clamp(saved.comfortBrightness, 70, 115, 100),
          comfortContrast: clamp(saved.comfortContrast, 80, 125, 100),
          comfortWarmth: clamp(saved.comfortWarmth, 0, 60, 0),
          comfortFontScale: clamp(saved.comfortFontScale, 85, 120, 100),
          figuresKeepColor: saved.figuresKeepColor === true,
          figuresKeepBrightness: saved.figuresKeepBrightness === true,
          sidebarCollapsed: saved.sidebarCollapsed === true,
          pageSize: validResultsPageSizes.has(saved.pageSize) ? saved.pageSize : 20,
        };
      }
    } catch (_err) {
      /* Fallback to defaults */
    }
    return defaults;
  }

  function savePrefs() {
    safeStorageSet(
      STORAGE_KEY_PREFS,
      JSON.stringify({
        showStatementTranslations: state.showStatementTranslations,
        showSolutionTranslations: state.showSolutionTranslations,
        showOriginLabels: state.showOriginLabels,
        pdfColumns: state.pdfColumns,
        pdfShowSolutions: state.pdfShowSolutions,
        pdfShowMeta: state.pdfShowMeta,
        pdfShowToc: state.pdfShowToc,
        pdfPalette: state.pdfPalette,
        pdfStyleOutside: state.pdfStyleOutside,
        pdfPageSize: state.pdfPageSize,
        pdfMargins: state.pdfMargins,
        pdfPrintColor: state.pdfPrintColor,
        pdfPrintHints: state.pdfPrintHints,
        comfortBrightness: state.comfortBrightness,
        comfortContrast: state.comfortContrast,
        comfortWarmth: state.comfortWarmth,
        comfortFontScale: state.comfortFontScale,
        figuresKeepColor: state.figuresKeepColor,
        figuresKeepBrightness: state.figuresKeepBrightness,
        sidebarCollapsed: state.sidebarCollapsed,
        pageSize: state.pageSize,
      })
    );
  }

  function applyComfort() {
    const rootStyle = document.documentElement.style;
    const b = state.comfortBrightness / 100;
    const dimBg =
      b < 1
        ? `rgba(0, 0, 0, ${(1 - b).toFixed(3)})`
        : b > 1
          ? `rgba(255, 255, 255, ${((b - 1) * 0.55).toFixed(3)})`
          : "transparent";

    rootStyle.setProperty("--read-brightness", String(b));
    rootStyle.setProperty("--read-dim-bg", dimBg);
    rootStyle.setProperty("--read-contrast", String(state.comfortContrast / 100));
    rootStyle.setProperty("--night-warmth", String((state.comfortWarmth / 100) * 0.55));
    rootStyle.setProperty("--math-scale", String(state.comfortFontScale / 100));

    document.body.classList.toggle("figures-keep-color", Boolean(state.figuresKeepColor));
    document.body.classList.toggle("figures-keep-brightness", Boolean(state.figuresKeepBrightness));

    const values = {
      brightness: state.comfortBrightness,
      contrast: state.comfortContrast,
      warmth: state.comfortWarmth,
      fontScale: state.comfortFontScale,
    };

    for (const input of el.comfortInputs) {
      const key = input.getAttribute("data-comfort");
      if (key && key in values) input.value = String(values[key]);
    }
    for (const out of el.comfortOutputs) {
      const key = out.getAttribute("data-comfort-out");
      if (key && key in values) out.textContent = `${values[key]}%`;
    }
    for (const toggle of el.comfortToggles) {
      const key = toggle.getAttribute("data-comfort-toggle");
      if (key === "figuresKeepColor") toggle.checked = Boolean(state.figuresKeepColor);
      else if (key === "figuresKeepBrightness") toggle.checked = Boolean(state.figuresKeepBrightness);
    }
  }

  /* Security & Text Helpers */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.hidden = false;
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  async function copyText(text, label) {
    const str = String(text ?? "");
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(str);
      } else {
        const ta = document.createElement("textarea");
        ta.value = str;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(label || "Copied to clipboard");
    } catch (_err) {
      showToast("Unable to copy automatically");
    }
  }

  /* Exact JSON Schema Draft 2020-12 Validation */
  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function isNonEmptyString(v) {
    return typeof v === "string" && v.length >= 1;
  }

  function validateExerciseItem(item, index) {
    const errors = [];
    if (!isPlainObject(item)) {
      return [`[${index}] Must be a JSON object.`];
    }

    for (const key of Object.keys(item)) {
      if (!ALLOWED_EXERCISE_KEYS.has(key)) {
        errors.push(`[${index}] Unexpected property: "${key}"`);
      }
    }

    for (const req of REQUIRED_KEYS) {
      if (!(req in item)) {
        errors.push(`[${index}] Missing required field: "${req}"`);
      }
    }

    const nonEmptyStrFields = [
      "exercise_id",
      "statement_en",
      "statement_fr",
      "solution_en",
      "solution_fr",
    ];
    for (const field of nonEmptyStrFields) {
      if (field in item && !isNonEmptyString(item[field])) {
        errors.push(`[${index}] "${field}" must be a non-empty string.`);
      }
    }

    if ("authenticity" in item && !AUTHENTICITY_SET.has(item.authenticity)) {
      errors.push(`[${index}] Invalid "authenticity": ${JSON.stringify(item.authenticity)}`);
    }

    const boolFields = [
      "statement_is_synthetic_en",
      "statement_is_synthetic_fr",
      "solution_is_synthetic_en",
      "solution_is_synthetic_fr",
    ];
    for (const field of boolFields) {
      if (field in item && typeof item[field] !== "boolean") {
        errors.push(`[${index}] "${field}" must be a boolean.`);
      }
    }

    if ("sub_questions" in item) {
      if (!Array.isArray(item.sub_questions)) {
        errors.push(`[${index}] "sub_questions" must be an array.`);
      } else {
        item.sub_questions.forEach((sq, sqIdx) => {
          if (!isPlainObject(sq)) {
            errors.push(`[${index}].sub_questions[${sqIdx}] must be an object.`);
            return;
          }
          for (const k of Object.keys(sq)) {
            if (!ALLOWED_SUBQ_KEYS.has(k)) {
              errors.push(`[${index}].sub_questions[${sqIdx}] unexpected property: "${k}"`);
            }
          }
          for (const req of ["label", "statement_en", "statement_fr"]) {
            if (!isNonEmptyString(sq[req])) {
              errors.push(`[${index}].sub_questions[${sqIdx}].${req} must be a non-empty string.`);
            }
          }
        });
      }
    }

    if ("figures" in item) {
      if (!Array.isArray(item.figures)) {
        errors.push(`[${index}] "figures" must be an array.`);
      } else {
        item.figures.forEach((fig, fIdx) => {
          if (!isPlainObject(fig)) {
            errors.push(`[${index}].figures[${fIdx}] must be an object.`);
            return;
          }
          for (const k of Object.keys(fig)) {
            if (!ALLOWED_FIGURE_KEYS.has(k)) {
              errors.push(`[${index}].figures[${fIdx}] unexpected property: "${k}"`);
            }
          }
          if (!isNonEmptyString(fig.label)) {
            errors.push(`[${index}].figures[${fIdx}].label must be a non-empty string.`);
          }
          if (!Number.isInteger(fig.width) || fig.width < 1) {
            errors.push(`[${index}].figures[${fIdx}].width must be an integer >= 1.`);
          }
          if (!Number.isInteger(fig.height) || fig.height < 1) {
            errors.push(`[${index}].figures[${fIdx}].height must be an integer >= 1.`);
          }
          if (typeof fig.data_uri !== "string" || !JPEG_DATA_URI_RE.test(fig.data_uri)) {
            errors.push(`[${index}].figures[${fIdx}].data_uri must be a valid JPEG Base64 data URI.`);
          }
        });
      }
    }

    if ("best_matching_chapter" in item && !BIOF_CHAPTER_SET.has(item.best_matching_chapter)) {
      errors.push(`[${index}] Unrecognized "best_matching_chapter": ${JSON.stringify(item.best_matching_chapter)}`);
    }

    if ("difficulty" in item && item.difficulty !== null) {
      if (typeof item.difficulty !== "number" || !Number.isFinite(item.difficulty) || item.difficulty < 0 || item.difficulty > 10) {
        errors.push(`[${index}] "difficulty" must be a finite number between 0 and 10.`);
      }
    }

    return errors;
  }

  function validateFilePayload(data, meta) {
    const fileErrors = [];
    const records = [];

    if (!Array.isArray(data)) {
      fileErrors.push("Root JSON value must be an array.");
      return {
        ...meta,
        exercises: [],
        fileErrors,
        crossDuplicates: [],
        validCount: 0,
        invalidCount: 0,
      };
    }

    if (data.length < 1) {
      fileErrors.push("JSON array must contain at least 1 exercise (minItems: 1).");
      return {
        ...meta,
        exercises: [],
        fileErrors,
        crossDuplicates: [],
        validCount: 0,
        invalidCount: 0,
      };
    }

    const seenIds = new Map();
    data.forEach((raw, idx) => {
      const errors = validateExerciseItem(raw, idx);
      const id = isPlainObject(raw) && typeof raw.exercise_id === "string" ? raw.exercise_id : "";
      if (id) {
        if (seenIds.has(id)) {
          errors.push(`Duplicate exercise_id in ${meta.fileName}: "${id}" (also at index ${seenIds.get(id)})`);
        } else {
          seenIds.set(id, idx);
        }
      }
      records.push({
        key: `${meta.id}::${idx}`,
        fileId: meta.id,
        fileName: meta.fileName,
        fileTitle: meta.title,
        indexInFile: idx,
        raw: isPlainObject(raw) ? raw : {},
        errors,
      });
    });

    const validCount = records.filter((r) => r.errors.length === 0).length;
    const invalidCount = records.length - validCount;
    return {
      ...meta,
      exercises: records,
      fileErrors,
      crossDuplicates: [],
      validCount,
      invalidCount,
    };
  }

  function recomputeCrossFileDuplicates() {
    const idLocations = new Map();
    for (const file of state.files) {
      for (const rec of file.exercises) {
        const id = typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id : "";
        if (!id) continue;
        if (!idLocations.has(id)) idLocations.set(id, []);
        idLocations.get(id).push(`${file.fileName}#${rec.indexInFile}`);
      }
    }

    for (const file of state.files) {
      file.crossDuplicates = [];
      for (const [id, locs] of idLocations.entries()) {
        if (locs.length > 1 && locs.some((loc) => loc.startsWith(file.fileName + "#"))) {
          file.crossDuplicates.push(`Duplicate ID "${id}" across files (${locs.join(", ")})`);
        }
      }
    }
  }

  /* LaTeX & Rich Text Renderer (KaTeX online + readable raw text offline) */
  function isKatexActive() {
    return Boolean(
      state.settings.renderKatex &&
        typeof window.katex === "object" &&
        window.katex &&
        typeof window.katex.renderToString === "function"
    );
  }

  const mathRenderCache = new Map();
  const MAX_MATH_CACHE = 4000;

  function renderMathSegment(expr, displayMode) {
    const cleaned = String(expr || "");
    const katexActive = isKatexActive();
    const cacheKey = `${katexActive ? "K" : "R"}:${displayMode ? "D" : "I"}:${cleaned}`;
    const cached = mathRenderCache.get(cacheKey);
    if (cached !== undefined) return cached;

    let result = "";
    const texAttr = escapeHtml(cleaned);
    if (katexActive) {
      try {
        const html = window.katex.renderToString(cleaned, {
          displayMode,
          throwOnError: true,
          strict: "ignore",
          trust: false,
          output: "html",
        });
        if (displayMode) {
          result = html.includes('class="katex-display"')
            ? html.replace('class="katex-display"', `class="katex-display" data-tex="${texAttr}"`)
            : `<span class="math-display-wrap" data-tex="${texAttr}">${html}</span>`;
        } else {
          const cls = cleaned.length > 72 ? "math-inline is-breakable" : "math-inline";
          result = `<span class="${cls}" data-tex="${texAttr}">${html}</span>`;
        }
      } catch (_err) {
        /* Fallback to readable raw text */
      }
    }
    if (!result) {
      const delim = displayMode ? ["$$", "$$"] : ["$", "$"];
      const cls = displayMode ? "math-raw-block" : "math-raw-inline";
      result = `<span class="${cls}" data-tex="${texAttr}">${escapeHtml(delim[0] + cleaned + delim[1])}</span>`;
    }

    if (mathRenderCache.size >= MAX_MATH_CACHE) {
      mathRenderCache.clear();
    }
    mathRenderCache.set(cacheKey, result);
    return result;
  }

  function tokenizeMath(input) {
    const src = String(input || "");
    const tokens = [];
    let i = 0;
    let buf = "";

    const flushText = () => {
      if (buf) {
        tokens.push({ type: "text", value: buf });
        buf = "";
      }
    };

    while (i < src.length) {
      // Escaped dollar sign outside math: \$
      if (src[i] === "\\" && src[i + 1] === "$") {
        buf += "$";
        i += 2;
        continue;
      }

      // Display math: \[ ... \]
      if (src[i] === "\\" && src[i + 1] === "[") {
        const end = src.indexOf("\\]", i + 2);
        if (end !== -1) {
          flushText();
          tokens.push({ type: "display", value: src.slice(i + 2, end).trim() });
          i = end + 2;
          continue;
        }
      }

      // Inline math: \( ... \)
      if (src[i] === "\\" && src[i + 1] === "(") {
        const end = src.indexOf("\\)", i + 2);
        if (end !== -1) {
          flushText();
          tokens.push({ type: "inline", value: src.slice(i + 2, end).trim() });
          i = end + 2;
          continue;
        }
      }

      // Display math: $$ ... $$
      if (src[i] === "$" && src[i + 1] === "$") {
        let end = i + 2;
        while (end < src.length) {
          if (src[end] === "$" && src[end + 1] === "$" && src[end - 1] !== "\\") {
            break;
          }
          end += 1;
        }
        if (end < src.length) {
          flushText();
          tokens.push({ type: "display", value: src.slice(i + 2, end).trim() });
          i = end + 2;
          continue;
        }
      }

      // Inline math: $ ... $ (ignore standalone currency like "$5 " or "4,23 $. ")
      if (src[i] === "$") {
        const next = src[i + 1];
        if (next && !/[\s.,;:!?)]/.test(next)) {
          let end = i + 1;
          let found = false;
          while (end < src.length) {
            if (src[end] === "$" && src[end - 1] !== "\\") {
              if (src[end - 1] !== " " && src[end - 1] !== "\t" && src[end - 1] !== "\n") {
                found = true;
                break;
              }
              break;
            }
            if (src[end] === "\n" && src[end + 1] === "\n") {
              break;
            }
            end += 1;
          }
          if (found) {
            flushText();
            tokens.push({ type: "inline", value: src.slice(i + 1, end) });
            i = end + 1;
            continue;
          }
        }
      }

      buf += src[i];
      i += 1;
    }

    flushText();
    return tokens;
  }

  function renderMathText(raw) {
    const text = String(raw ?? "").replace(/\r\n/g, "\n");
    if (!text.trim()) return "";

    const tokens = tokenizeMath(text);
    const htmlParts = [];
    let currentParagraph = [];

    const flushParagraph = () => {
      if (currentParagraph.length === 0) return;
      const joined = currentParagraph.join("").trim();
      if (joined) {
        htmlParts.push(`<p>${joined}</p>`);
      }
      currentParagraph = [];
    };

    for (let idx = 0; idx < tokens.length; idx += 1) {
      const tok = tokens[idx];
      if (tok.type === "display") {
        flushParagraph();
        htmlParts.push(renderMathSegment(tok.value, true));
      } else if (tok.type === "inline") {
        let mathHtml = renderMathSegment(tok.value, false);
        // Keep trailing punctuation (e.g., ",", ";", ".", ")") glued to the equation
        const nextTok = tokens[idx + 1];
        if (nextTok && nextTok.type === "text" && !mathHtml.includes("is-breakable")) {
          const punctMatch = nextTok.value.match(/^([.,;:!?)\]]+)/);
          if (punctMatch) {
            mathHtml = `<span class="math-glue">${mathHtml}${escapeHtml(punctMatch[1])}</span>`;
            nextTok.value = nextTok.value.slice(punctMatch[1].length);
          }
        }
        currentParagraph.push(mathHtml);
      } else {
        const chunks = tok.value.split(/\n{2,}/);
        chunks.forEach((chunk, chunkIdx) => {
          if (chunkIdx > 0) flushParagraph();
          if (chunk) {
            // Use non-breaking space before spaced punctuation (French : ; ? !)
            // and after short multiple-choice labels like "A) ", "B) ", "C) ", "D) "
            const safeChunk = escapeHtml(chunk)
              .replace(/ ([;:?!])/g, "\u00A0$1")
              .replace(/\b([A-D]\)) $/g, "$1\u00A0")
              .replace(/\n/g, "<br />");
            currentParagraph.push(safeChunk);
          }
        });
      }
    }
    flushParagraph();

    return htmlParts.join("");
  }

  /* Manifest-Based Loader */
  function updateProtocolBanner() {
    const shouldShow = state.blockedByProtocol || state.fetchNetworkFailed;
    el.fileProtocolBanner.hidden = !shouldShow;
  }

  function parseManifestEntries(manifestData, manifestPath) {
    let rawList = null;
    let title = "";

    if (Array.isArray(manifestData)) {
      rawList = manifestData;
    } else if (isPlainObject(manifestData) && Array.isArray(manifestData.files)) {
      rawList = manifestData.files;
      if (typeof manifestData.title === "string") {
        title = manifestData.title.trim();
      }
    } else {
      throw new Error('Manifest must be a JSON array or an object with a "files" array.');
    }

    const entries = [];
    rawList.forEach((item, idx) => {
      let rawFile = "";
      let itemTitle = "";

      if (typeof item === "string") {
        rawFile = item.trim();
      } else if (isPlainObject(item)) {
        rawFile = String(item.file || item.path || item.name || "").trim();
        if (typeof item.title === "string") itemTitle = item.title.trim();
      }

      if (!rawFile) return;
      const url = resolveRelativeToManifest(manifestPath, rawFile);
      if (!url) return;

      const fileName = rawFile.split("/").pop() || rawFile;
      entries.push({
        id: `${idx}:${rawFile}`,
        fileName,
        title: itemTitle || fileName,
        url,
      });
    });

    return { title, entries };
  }

  async function fetchJsonFile(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      return { ok: false, status: response.status, error: `HTTP ${response.status} loading ${url}` };
    }
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const rawText = await response.text();
    if (contentType.includes("text/html") || rawText.trimStart().startsWith("<!doctype html")) {
      return { ok: false, status: 404, error: `File not found: ${url}` };
    }
    try {
      return { ok: true, data: JSON.parse(rawText) };
    } catch (parseErr) {
      return { ok: false, status: 0, error: `Invalid JSON in ${url}: ${parseErr.message}` };
    }
  }

  async function loadFromManifest() {
    const token = ++state.loadToken;
    const manifestPath = normalizeManifestPath(state.settings.manifestPath);

    state.isLoading = true;
    state.fetchNetworkFailed = false;
    state.manifestError = "";
    state.manifestTitle = "";
    state.theoremsList = [];
    state.theoremsById = new Map();
    state.files = [];
    state.openSolutions.clear();
    state.openHints.clear();
    state.focusedRecordKey = null;
    state.currentPage = 1;
    state.selectedFileId = "";

    el.sidebarManifestLabel.textContent = manifestPath.split("/").pop() || manifestPath;
    el.btnReload.disabled = true;
    el.loadProgress.hidden = false;
    el.loadProgressText.textContent = `Loading ${manifestPath}…`;
    updateProtocolBanner();
    renderAll();

    if (window.location.protocol === "file:") {
      state.blockedByProtocol = true;
      updateProtocolBanner();
    }

    let activeManifestPath = manifestPath;
    let manifestRes;
    try {
      manifestRes = await fetchJsonFile(activeManifestPath);
      if (!manifestRes.ok && (activeManifestPath === "./manifest.json" || activeManifestPath === "./public/manifest.json")) {
        const altPath = activeManifestPath === "./manifest.json" ? "./public/manifest.json" : "./manifest.json";
        const altRes = await fetchJsonFile(altPath);
        if (altRes.ok) {
          manifestRes = altRes;
          activeManifestPath = altPath;
          state.settings.manifestPath = altPath;
          saveSettings();
          if (el.sidebarManifestLabel) {
            el.sidebarManifestLabel.textContent = altPath.split("/").pop() || altPath;
          }
        }
      }
    } catch (_networkErr) {
      if (token !== state.loadToken) return;
      state.fetchNetworkFailed = true;
      state.isLoading = false;
      el.btnReload.disabled = false;
      el.loadProgress.hidden = true;
      updateProtocolBanner();
      renderAll();
      return;
    }

    if (token !== state.loadToken) return;

    if (!manifestRes.ok) {
      state.manifestError = manifestRes.error;
      state.isLoading = false;
      el.btnReload.disabled = false;
      el.loadProgress.hidden = true;
      renderAll();
      return;
    }

    let parsedManifest;
    try {
      parsedManifest = parseManifestEntries(manifestRes.data, activeManifestPath);
    } catch (err) {
      state.manifestError = err.message;
      state.isLoading = false;
      el.btnReload.disabled = false;
      el.loadProgress.hidden = true;
      renderAll();
      return;
    }

    state.manifestTitle = parsedManifest.title;
    if (el.pageSubtitle && state.manifestTitle) {
      el.pageSubtitle.textContent = `${state.manifestTitle} · Indexed via ${activeManifestPath}`;
    }

    // Load centralized canonical theorems catalog (resolved by ID across all exercise files)
    const rawTheoremsRef =
      isPlainObject(manifestRes.data) && typeof manifestRes.data.theorems === "string" && manifestRes.data.theorems.trim()
        ? manifestRes.data.theorems.trim()
        : "theorems.json";
    const baseSlash = activeManifestPath.lastIndexOf("/");
    const baseDir = baseSlash >= 0 ? activeManifestPath.slice(0, baseSlash + 1) : "./";
    const theoremsUrl =
      rawTheoremsRef.startsWith("./") || rawTheoremsRef.startsWith("/")
        ? rawTheoremsRef
        : `${baseDir}${rawTheoremsRef}`;
    state.theoremsPath = theoremsUrl;

    try {
      const thRes = await fetchJsonFile(theoremsUrl);
      if (token !== state.loadToken) return;
      if (thRes.ok) {
        const rawList = Array.isArray(thRes.data)
          ? thRes.data
          : isPlainObject(thRes.data) && Array.isArray(thRes.data.theorems)
            ? thRes.data.theorems
            : [];
        const cleanList = [];
        const thMap = new Map();
        for (const item of rawList) {
          if (isPlainObject(item) && isNonEmptyString(item.id)) {
            const idKey = item.id.trim();
            if (!thMap.has(idKey)) {
              thMap.set(idKey, item);
              cleanList.push(item);
            }
          }
        }
        state.theoremsList = cleanList;
        state.theoremsById = thMap;
      }
    } catch (_thErr) {
      /* Exercise rendering gracefully falls back to showing raw IDs if catalog fetch fails */
    }

    // Load dedicated progress.json (keeps exercise JSON files schema-pure)
    const rawProgressRef =
      isPlainObject(manifestRes.data) &&
      typeof manifestRes.data.progress === "string" &&
      manifestRes.data.progress.trim()
        ? manifestRes.data.progress.trim()
        : "progress.json";
    const progressUrl =
      rawProgressRef.startsWith("./") || rawProgressRef.startsWith("/")
        ? rawProgressRef
        : `${baseDir}${rawProgressRef}`;
    state.progressPath = progressUrl;

    try {
      const prRes = await fetchJsonFile(progressUrl);
      if (token !== state.loadToken) return;
      if (prRes.ok) {
        const remote = parseProgressPayload(prRes.data);
        const localCount = Object.keys(state.exerciseStatuses || {}).length;
        const remoteCount = Object.keys(remote.statuses || {}).length;
        const remoteTs = remote.updatedAt ? Date.parse(remote.updatedAt) : NaN;
        const localTs = state.progressUpdatedAt ? Date.parse(state.progressUpdatedAt) : NaN;
        const remoteIsNewer =
          Number.isFinite(remoteTs) && (!Number.isFinite(localTs) || remoteTs > localTs);
        if (remoteIsNewer || (localCount === 0 && !state.progressUpdatedAt && remoteCount > 0)) {
          state.exerciseStatuses = remote.statuses;
          state.exerciseSolvedAt = remote.solvedAt;
          state.dailyGoal = remote.dailyGoal;
          state.progressUpdatedAt = remote.updatedAt;
          saveLocalProgress();
        }
      }
    } catch (_prErr) {
      /* Fallback silently to localStorage progress if progress.json cannot be fetched */
    }

    const totalFiles = parsedManifest.entries.length;
    for (let i = 0; i < totalFiles; i++) {
      if (token !== state.loadToken) return;
      const entry = parsedManifest.entries[i];
      el.loadProgressText.textContent = `Loading ${entry.fileName} (${i + 1}/${totalFiles})…`;

      let fileRes;
      try {
        fileRes = await fetchJsonFile(entry.url);
      } catch (_err) {
        if (token !== state.loadToken) return;
        state.fetchNetworkFailed = true;
        updateProtocolBanner();
        state.files.push({
          ...entry,
          exercises: [],
          fileErrors: [`Network error while loading ${entry.url}`],
          crossDuplicates: [],
          validCount: 0,
          invalidCount: 0,
        });
        continue;
      }

      if (token !== state.loadToken) return;

      if (!fileRes.ok) {
        state.files.push({
          ...entry,
          exercises: [],
          fileErrors: [fileRes.error],
          crossDuplicates: [],
          validCount: 0,
          invalidCount: 0,
        });
      } else {
        state.files.push(validateFilePayload(fileRes.data, entry));
      }

      recomputeCrossFileDuplicates();
      populateChapterFilter();
      populateProvenanceFilter();
      populateConceptFilter();
      renderFileSelectors();
    }

    if (token !== state.loadToken) return;

    state.isLoading = false;
    el.btnReload.disabled = false;
    el.loadProgress.hidden = true;
    recomputeCrossFileDuplicates();
    populateChapterFilter();
    populateProvenanceFilter();
    populateConceptFilter();
    renderAll();
  }

  function scrollToResultsTop() {
    const target = el.exercisesList;
    if (target) {
      const rect = target.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.5) {
        window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - 96), behavior: "smooth" });
      }
    }
  }

  /* Filtering & Derived Data */
  function getAllRecords() {
    const out = [];
    for (const file of state.files) {
      for (const rec of file.exercises) {
        out.push(rec);
      }
    }
    return out;
  }

  function getSelectedFile() {
    if (!state.selectedFileId) return null;
    return state.files.find((f) => f.id === state.selectedFileId) || null;
  }

  function hasActiveFilters() {
    const hasChapterSubset =
      state.allChapters.length > 0 && state.selectedChapters.size < state.allChapters.length;
    const hasProvenanceSubset =
      state.allProvenances.length > 0 && state.selectedProvenances.size < state.allProvenances.length;
    const hasConceptSubset =
      state.allConcepts.length > 0 && state.selectedConcepts.size < state.allConcepts.length;
    return Boolean(
      state.searchQuery.trim() ||
        hasChapterSubset ||
        hasProvenanceSubset ||
        state.filterDifficultyMin !== "" ||
        state.filterDifficultyMax !== "" ||
        hasConceptSubset ||
        state.filterOriginalLang ||
        state.filterAuthenticity ||
        state.filterStmtEnOrigin ||
        state.filterStmtFrOrigin ||
        state.filterSolEnOrigin ||
        state.filterSolFrOrigin ||
        state.filterContent ||
        state.filterStatuses.size > 0
    );
  }

  function formatAopsRating(difficulty) {
    if (typeof difficulty !== "number" || !Number.isFinite(difficulty)) return "";
    return difficulty.toFixed(2);
  }

  function getAopsScaleInfo(difficulty) {
    if (typeof difficulty !== "number" || !Number.isFinite(difficulty)) return null;
    const formatted = formatAopsRating(difficulty);
    if (difficulty >= 3.5) {
      return {
        tier: "olympiad",
        formatted,
        en: "Olympiad · AIME 5+ / National–IMO",
        fr: "Olympiade · AIME 5+ / Olympiade",
        searchTags: "olympiad olympiade aime imo",
      };
    }
    if (difficulty >= 2.5) {
      return {
        tier: "challenging",
        formatted,
        en: "Challenging · Late AMC 10–12 / AIME 1–4 / BAC SM",
        fr: "Avancé · AIME 1–4 / BAC SM",
        searchTags: "challenging avance aime bac sm",
      };
    }
    if (difficulty >= 1.75) {
      return {
        tier: "hard",
        formatted,
        en: "Intermediate · AMC 10 / SAT hard / BAC",
        fr: "Intermédiaire · AMC 10 / SAT difficile / BAC",
        searchTags: "intermediate intermediaire amc10 bac",
      };
    }
    if (difficulty >= 1.0) {
      return {
        tier: "mid",
        formatted,
        en: "Standard · AMC 8–10 early / SAT medium",
        fr: "Standard · AMC 8–10 / SAT moyen",
        searchTags: "standard amc8 sat medium moyen",
      };
    }
    return {
      tier: "easy",
      formatted,
      en: "Foundational · AMC 8 early / SAT easy",
      fr: "Base · AMC 8 début / SAT facile",
      searchTags: "foundational base amc8 easy facile",
    };
  }

  function parseDiffBound(rawVal) {
    const cleaned = String(rawVal == null ? "" : rawVal).trim().replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }

  /* Smart Mathematical & Bilingual Search Engine */
  function normalizeSearchText(input) {
    if (input === null || input === undefined) return "";
    let s = String(input);
    if (!s) return "";

    s = s
      .replace(/[œŒ]/g, "oe")
      .replace(/[æÆ]/g, "ae")
      .replace(/[’‘`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—−]/g, "-")
      .replace(/≤/g, " <= leq ")
      .replace(/≥/g, " >= geq ")
      .replace(/≠/g, " != neq ")
      .replace(/≈/g, " approx ")
      .replace(/∞/g, " infty infinity infini ")
      .replace(/√/g, " sqrt racine ")
      .replace(/π/g, " pi ")
      .replace(/θ/g, " theta ")
      .replace(/α/g, " alpha ")
      .replace(/β/g, " beta ")
      .replace(/γ/g, " gamma ")
      .replace(/δ/g, " delta ")
      .replace(/Δ/g, " delta ")
      .replace(/ε/g, " epsilon ")
      .replace(/λ/g, " lambda ")
      .replace(/μ/g, " mu ")
      .replace(/φ/g, " phi ")
      .replace(/ω/g, " omega ")
      .replace(/∑/g, " sum somme ")
      .replace(/∏/g, " prod produit ")
      .replace(/∫/g, " int integral integrale ")
      .replace(/∈/g, " in ")
      .replace(/→/g, " to -> ")
      .replace(/⇒/g, " implies => ")
      .replace(/⇔/g, " iff <=> ")
      .replace(/ℝ/g, " R real reel ")
      .replace(/ℕ/g, " N natural naturel ")
      .replace(/ℤ/g, " Z integer entier ")
      .replace(/ℂ/g, " C complex complexe ")
      .replace(/\\mathbb\{([A-Za-z])\}/g, " $1 ")
      .replace(/\\(?:leq|le)(?![a-zA-Z])/g, " leq <= ")
      .replace(/\\(?:geq|ge)(?![a-zA-Z])/g, " geq >= ")
      .replace(/\\(?:neq|ne)(?![a-zA-Z])/g, " neq != ")
      .replace(/\\infty(?![a-zA-Z])/g, " infty infinity infini ")
      .replace(/\\to(?![a-zA-Z])/g, " to ")
      .replace(/\\rightarrow(?![a-zA-Z])/g, " to ")
      .replace(/\\Rightarrow(?![a-zA-Z])/g, " implies ")
      .replace(/\\Leftrightarrow(?![a-zA-Z])/g, " iff ")
      .replace(/\\sqrt(?![a-zA-Z])/g, " sqrt ")
      .replace(/\\frac(?![a-zA-Z])/g, " frac ")
      .replace(/\\sum(?![a-zA-Z])/g, " sum ")
      .replace(/\\prod(?![a-zA-Z])/g, " prod ")
      .replace(/\\int(?![a-zA-Z])/g, " int ")
      .replace(/\\ln(?![a-zA-Z])/g, " ln ")
      .replace(/\\log(?![a-zA-Z])/g, " log ")
      .replace(/\\exp(?![a-zA-Z])/g, " exp ")
      .replace(/\\lim(?![a-zA-Z])/g, " lim ");

    s = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    s = s.replace(/[\$\{\}\\]+/g, " ");
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }

  function getProvenanceSearchAliases(prov) {
    const low = String(prov || "").trim().toLowerCase();
    if (!low) return "";
    if (low.includes("moroccan") || low.includes("maroc")) {
      return "moroccan maroc marocain bac biof";
    }
    if (low.includes("sat")) {
      return "sat sample collegeboard";
    }
    if (low.includes("opendoors")) {
      return "opendoors open doors olympiad";
    }
    if (low.includes("imo")) {
      return "imo shortlist olympiad international";
    }
    if (low === "other" || low === "autre") {
      return "other autre";
    }
    return "";
  }

  function extractSearchWords(text) {
    const words = new Set();
    const matches = String(text || "").match(/[a-z0-9]{3,}/g);
    if (!matches) return [];
    for (const w of matches) {
      words.add(w);
      if (words.size >= 450) break;
    }
    return Array.from(words);
  }

  function getRecordSearchIndex(rec) {
    const thVer = state.theoremsById.size;
    if (rec._searchIdx && rec._searchIdxVer === thVer) {
      return rec._searchIdx;
    }
    const raw = rec.raw || {};
    const idText = normalizeSearchText(`${raw.exercise_id || ""} ${rec.fileName || ""} ${rec.fileTitle || ""}`);
    const chapText = normalizeSearchText(raw.best_matching_chapter || "");
    const provText = normalizeSearchText(
      `${raw.source_provenance || ""} ${getProvenanceSearchAliases(raw.source_provenance)}`
    );

    const thParts = [];
    if (Array.isArray(raw.recommended_theorems)) {
      for (const thId of raw.recommended_theorems) {
        if (typeof thId !== "string" || !thId.trim()) continue;
        thParts.push(thId);
        const thObj = state.theoremsById.get(thId.trim());
        if (thObj) {
          thParts.push(
            thObj.name_en,
            thObj.name_fr,
            thObj.category,
            thObj.category_fr,
            thObj.definition_en,
            thObj.definition_fr,
            thObj.formula_en,
            thObj.formula_fr,
            thObj.general_hint_en,
            thObj.general_hint_fr
          );
        }
      }
    }
    const thText = normalizeSearchText(thParts.filter(Boolean).join(" "));

    const stmtParts = [raw.statement_en, raw.statement_fr];
    if (Array.isArray(raw.sub_questions)) {
      for (const sq of raw.sub_questions) {
        if (isPlainObject(sq)) {
          stmtParts.push(sq.label, sq.statement_en, sq.statement_fr);
        }
      }
    }
    if (Array.isArray(raw.figures)) {
      for (const fig of raw.figures) {
        if (isPlainObject(fig)) stmtParts.push(fig.label);
      }
    }
    const stmtText = normalizeSearchText(stmtParts.filter(Boolean).join(" "));
    const solText = normalizeSearchText([raw.solution_en, raw.solution_fr].filter(Boolean).join(" "));

    const diffInfo = getAopsScaleInfo(raw.difficulty);
    const metaParts = [
      diffInfo ? `aops ${raw.difficulty} ${diffInfo.formatted} diff ${raw.difficulty} ${diffInfo.formatted} ${diffInfo.searchTags}` : "",
      raw.authenticity || "",
      raw.statement_is_synthetic_en ? "stmt en synthetic translated" : "stmt en original extracted",
      raw.statement_is_synthetic_fr ? "stmt fr synthetic traduit" : "stmt fr original extrait",
      raw.solution_is_synthetic_en ? "sol en synthetic translated" : "sol en original extracted",
      raw.solution_is_synthetic_fr ? "sol fr synthetic traduit" : "sol fr original extrait",
    ];
    const metaText = normalizeSearchText(metaParts.filter(Boolean).join(" "));
    const fullText = [idText, chapText, provText, thText, stmtText, solText, metaText]
      .filter(Boolean)
      .join("\n");

    const idx = {
      idText,
      chapText,
      provText,
      thText,
      stmtText,
      solText,
      metaText,
      fullText,
      words: extractSearchWords(fullText),
    };
    rec._searchIdx = idx;
    rec._searchIdxVer = thVer;
    return idx;
  }

  function boundedDamerauLevenshtein(a, b, maxDist) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > maxDist) return maxDist + 1;
    if (a === b) return 0;

    const prev2 = new Array(lb + 1);
    const prev = new Array(lb + 1);
    const curr = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;

    for (let i = 1; i <= la; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= lb; j++) {
        const cb = b.charCodeAt(j - 1);
        const cost = ca === cb ? 0 : 1;
        let d = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb) {
          d = Math.min(d, prev2[j - 2] + 1);
        }
        curr[j] = d;
        if (d < rowMin) rowMin = d;
      }
      if (rowMin > maxDist) return maxDist + 1;
      for (let j = 0; j <= lb; j++) {
        prev2[j] = prev[j];
        prev[j] = curr[j];
      }
    }
    return prev[lb];
  }

  function tokenizeSearchBranch(raw) {
    const tokens = [];
    let i = 0;
    const len = raw.length;
    while (i < len) {
      while (i < len && /\s/.test(raw[i])) i++;
      if (i >= len) break;
      let neg = false;
      if (raw[i] === "-" && i + 1 < len && !/\s/.test(raw[i + 1])) {
        neg = true;
        i++;
      }
      let field = "";
      const colonSlice = raw.slice(i);
      const fieldMatch = colonSlice.match(/^(id|chap|ch|chapter|src|prov|source|th|thm|concept|stmt|enonce|q|sol|ans|rep|diff|aops|has|is|status|statut):/i);
      if (fieldMatch) {
        field = fieldMatch[1].toLowerCase();
        i += fieldMatch[0].length;
      }
      let value = "";
      let isPhrase = false;
      if (i < len && raw[i] === '"') {
        isPhrase = true;
        i++;
        const start = i;
        while (i < len && raw[i] !== '"') i++;
        value = raw.slice(start, i);
        if (i < len && raw[i] === '"') i++;
      } else {
        const start = i;
        while (i < len && !/\s/.test(raw[i])) {
          if (raw[i] === '"') {
            i++;
            while (i < len && raw[i] !== '"') i++;
            if (i < len && raw[i] === '"') i++;
          } else {
            i++;
          }
        }
        value = raw.slice(start, i).replace(/"/g, "");
      }
      const trimmedVal = value.trim();
      if (!trimmedVal) continue;
      if (trimmedVal === "|" || trimmedVal === "OR") {
        tokens.push({ type: "or" });
      } else {
        tokens.push({
          type: "term",
          neg,
          field,
          rawVal: trimmedVal,
          normVal: normalizeSearchText(trimmedVal),
          isPhrase,
        });
      }
    }
    return tokens;
  }

  function parseSearchQuery(rawQuery) {
    const trimmed = String(rawQuery || "").trim();
    if (!trimmed) return [];
    const tokens = tokenizeSearchBranch(trimmed);
    const branches = [[]];
    for (const tok of tokens) {
      if (tok.type === "or") {
        if (branches[branches.length - 1].length > 0) {
          branches.push([]);
        }
      } else {
        branches[branches.length - 1].push(tok);
      }
    }
    return branches.filter((b) => b.length > 0);
  }

  function matchNumericDiffExpr(rawDiff, expr) {
    if (typeof rawDiff !== "number" || !Number.isFinite(rawDiff)) return false;
    const s = String(expr || "").trim().replace(/,/g, ".");
    const rangeMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:\.\.|-|to)\s*(\d+(?:\.\d+)?)$/i);
    if (rangeMatch) {
      const lo = Number(rangeMatch[1]);
      const hi = Number(rangeMatch[2]);
      return rawDiff >= Math.min(lo, hi) - 1e-9 && rawDiff <= Math.max(lo, hi) + 1e-9;
    }
    const cmpMatch = s.match(/^(>=|<=|>|<|=)?\s*(\d+(?:\.\d+)?)$/);
    if (!cmpMatch) return false;
    const op = cmpMatch[1] || "=";
    const target = Number(cmpMatch[2]);
    if (op === ">=") return rawDiff >= target - 1e-9;
    if (op === "<=") return rawDiff <= target + 1e-9;
    if (op === ">") return rawDiff > target + 1e-9;
    if (op === "<") return rawDiff < target - 1e-9;
    return Math.abs(rawDiff - target) < 1e-6;
  }

  function matchTextScore(text, words, normVal, allowFuzzy) {
    if (!normVal) return 0;
    if (text.includes(normVal)) {
      return 30;
    }
    if (allowFuzzy && !/\s/.test(normVal) && /^[a-z0-9]{4,}$/.test(normVal)) {
      const maxDist = normVal.length >= 7 ? 2 : 1;
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (Math.abs(w.length - normVal.length) > maxDist) continue;
        if (w[0] !== normVal[0] && maxDist === 1 && w[1] !== normVal[0]) continue;
        const dist = boundedDamerauLevenshtein(normVal, w, maxDist);
        if (dist <= maxDist) {
          return maxDist === 1 ? 12 : 8;
        }
      }
    }
    return 0;
  }

  function evaluateSearchToken(rec, idx, tok) {
    const raw = rec.raw || {};
    const f = tok.field;
    const rawValLow = tok.rawVal.toLowerCase();
    let score = 0;

    if (f === "diff" || f === "aops") {
      score = matchNumericDiffExpr(raw.difficulty, tok.rawVal) ? 40 : 0;
    } else if (f === "status" || f === "statut") {
      const exId = typeof raw.exercise_id === "string" ? raw.exercise_id : "";
      const exSt = getExerciseStatus(exId);
      const v = tok.normVal;
      if (/^(solved|resolu|done|completed|fait)/.test(v)) {
        score = exSt === "solved" ? 45 : 0;
      } else if (/^(todo|to do|a faire|afaire|pending)/.test(v)) {
        score = exSt === "todo" ? 45 : 0;
      } else if (/^(none|rien|unmarked|empty|non)/.test(v)) {
        score = exSt === "none" ? 45 : 0;
      } else {
        score = exSt === normalizeStatusValue(tok.rawVal) ? 45 : 0;
      }
    } else if (f === "has") {
      if (/^(fig|figure|figures|img|image)/.test(rawValLow)) {
        score = Array.isArray(raw.figures) && raw.figures.length > 0 ? 40 : 0;
      } else if (/^(sub|subq|subquestion|subquestions)/.test(rawValLow)) {
        score = Array.isArray(raw.sub_questions) && raw.sub_questions.length > 0 ? 40 : 0;
      } else if (/^(th|thm|theorem|theorems|hint|hints|concept)/.test(rawValLow)) {
        score = Array.isArray(raw.recommended_theorems) && raw.recommended_theorems.length > 0 ? 40 : 0;
      } else {
        score = matchTextScore(idx.fullText, idx.words, tok.normVal, false);
      }
    } else if (f === "is") {
      const stmtSynEn = raw.statement_is_synthetic_en === true;
      const stmtSynFr = raw.statement_is_synthetic_fr === true;
      if (/^(orig|original|ext|extracted)/.test(rawValLow)) {
        score = !stmtSynEn || !stmtSynFr ? 40 : 0;
      } else if (/^(syn|synth|synthetic|trans|translated)/.test(rawValLow)) {
        score = stmtSynEn || stmtSynFr ? 40 : 0;
      } else if (/^(alt|altered|mod|modified)/.test(rawValLow)) {
        score = raw.authenticity === "statement altered" ? 40 : 0;
      } else {
        score = matchTextScore(idx.metaText, idx.words, tok.normVal, false);
      }
    } else if (f === "id") {
      score = matchTextScore(idx.idText, [], tok.normVal, false) * 4;
    } else if (f === "chap" || f === "ch" || f === "chapter") {
      const s = matchTextScore(idx.chapText, extractSearchWords(idx.chapText), tok.normVal, !tok.neg && !tok.isPhrase);
      score = s * 2.5;
    } else if (f === "src" || f === "prov" || f === "source") {
      const s = matchTextScore(idx.provText, extractSearchWords(idx.provText), tok.normVal, !tok.neg && !tok.isPhrase);
      score = s * 2.5;
    } else if (f === "th" || f === "thm" || f === "concept") {
      const s = matchTextScore(idx.thText, extractSearchWords(idx.thText), tok.normVal, !tok.neg && !tok.isPhrase);
      score = s * 2.5;
    } else if (f === "stmt" || f === "enonce" || f === "q") {
      score = matchTextScore(idx.stmtText, extractSearchWords(idx.stmtText), tok.normVal, !tok.neg && !tok.isPhrase) * 1.5;
    } else if (f === "sol" || f === "ans" || f === "rep") {
      score = matchTextScore(idx.solText, extractSearchWords(idx.solText), tok.normVal, !tok.neg && !tok.isPhrase);
    } else {
      const allowFuzzy = !tok.neg && !tok.isPhrase;
      if (idx.idText.includes(tok.normVal)) score += 120;
      if (idx.thText.includes(tok.normVal)) score += 75;
      if (idx.chapText.includes(tok.normVal)) score += 65;
      if (idx.provText.includes(tok.normVal)) score += 55;
      if (idx.stmtText.includes(tok.normVal)) score += 40;
      if (idx.solText.includes(tok.normVal)) score += 20;
      if (idx.metaText.includes(tok.normVal)) score += 15;
      if (score === 0) {
        score = matchTextScore(idx.fullText, idx.words, tok.normVal, allowFuzzy);
      }
    }

    const matched = score > 0;
    if (tok.neg) {
      return { ok: !matched, score: 0 };
    }
    return { ok: matched, score };
  }

  function matchesParsedSearchQuery(rec, branches) {
    if (!branches || branches.length === 0) {
      rec._searchScore = 0;
      return true;
    }
    const idx = getRecordSearchIndex(rec);
    let bestScore = 0;
    let matchedAnyBranch = false;

    for (const branch of branches) {
      let branchOk = true;
      let branchScore = 0;
      for (const tok of branch) {
        const res = evaluateSearchToken(rec, idx, tok);
        if (!res.ok) {
          branchOk = false;
          break;
        }
        branchScore += res.score;
      }
      if (branchOk) {
        matchedAnyBranch = true;
        if (branchScore > bestScore) bestScore = branchScore;
      }
    }

    rec._searchScore = matchedAnyBranch ? bestScore : 0;
    return matchedAnyBranch;
  }

  function getFilteredRecords() {
    const parsedBranches = parseSearchQuery(state.searchQuery);
    const diffMin = parseDiffBound(state.filterDifficultyMin);
    const diffMax = parseDiffBound(state.filterDifficultyMax);
    const hasChapterSubset =
      state.chapterFilterTouched &&
      state.selectedChapters.size < state.allChapters.length;
    const hasProvenanceSubset =
      state.provenanceFilterTouched &&
      state.selectedProvenances.size < state.allProvenances.length;
    const hasConceptSubset =
      state.conceptFilterTouched &&
      state.selectedConcepts.size < state.allConcepts.length;

    const filtered = getAllRecords().filter((rec) => {
      if (state.selectedFileId && rec.fileId !== state.selectedFileId) {
        return false;
      }

      const raw = rec.raw;
      const stmtSynEn = raw.statement_is_synthetic_en === true;
      const stmtSynFr = raw.statement_is_synthetic_fr === true;
      const solSynEn = raw.solution_is_synthetic_en === true;
      const solSynFr = raw.solution_is_synthetic_fr === true;

      if (hasChapterSubset) {
        if (state.selectedChapters.size === 0) return false;
        const ch = typeof raw.best_matching_chapter === "string" ? raw.best_matching_chapter.trim() : "";
        if (!ch || !state.selectedChapters.has(ch)) {
          return false;
        }
      }

      if (hasProvenanceSubset) {
        if (state.selectedProvenances.size === 0) return false;
        const prov = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
        if (!prov || !state.selectedProvenances.has(prov)) {
          return false;
        }
      }

      if (diffMin !== null || diffMax !== null) {
        const d = typeof raw.difficulty === "number" ? raw.difficulty : NaN;
        if (!Number.isFinite(d)) return false;
        if (diffMin !== null && d < diffMin) return false;
        if (diffMax !== null && d > diffMax) return false;
      }

      if (hasConceptSubset) {
        if (state.selectedConcepts.size === 0) return false;
        const list = getTheoremIdsForRecord(raw);
        if (!list.some((id) => state.selectedConcepts.has(id))) {
          return false;
        }
      }

      if (state.filterOriginalLang) {
        if (state.filterOriginalLang === "en" && !(!stmtSynEn && stmtSynFr)) return false;
        if (state.filterOriginalLang === "fr" && !(!stmtSynFr && stmtSynEn)) return false;
        if (state.filterOriginalLang === "both-orig" && (stmtSynEn || stmtSynFr)) return false;
        if (state.filterOriginalLang === "both-syn" && !(stmtSynEn && stmtSynFr)) return false;
      }

      if (state.filterAuthenticity && raw.authenticity !== state.filterAuthenticity) {
        return false;
      }

      if (state.filterStmtEnOrigin) {
        if (state.filterStmtEnOrigin === "orig" && stmtSynEn) return false;
        if (state.filterStmtEnOrigin === "syn" && !stmtSynEn) return false;
      }

      if (state.filterStmtFrOrigin) {
        if (state.filterStmtFrOrigin === "orig" && stmtSynFr) return false;
        if (state.filterStmtFrOrigin === "syn" && !stmtSynFr) return false;
      }

      if (state.filterSolEnOrigin) {
        if (state.filterSolEnOrigin === "orig" && solSynEn) return false;
        if (state.filterSolEnOrigin === "syn" && !solSynEn) return false;
      }

      if (state.filterSolFrOrigin) {
        if (state.filterSolFrOrigin === "orig" && solSynFr) return false;
        if (state.filterSolFrOrigin === "syn" && !solSynFr) return false;
      }

      if (state.filterContent) {
        const hasFigures = Array.isArray(raw.figures) && raw.figures.length > 0;
        const hasSubq = Array.isArray(raw.sub_questions) && raw.sub_questions.length > 0;
        if (state.filterContent === "with-figures" && !hasFigures) return false;
        if (state.filterContent === "no-figures" && hasFigures) return false;
        if (state.filterContent === "with-subq" && !hasSubq) return false;
        if (state.filterContent === "no-subq" && hasSubq) return false;
      }

      if (state.filterStatuses.size > 0) {
        const exId = typeof raw.exercise_id === "string" ? raw.exercise_id : "";
        if (!state.filterStatuses.has(getExerciseStatus(exId))) return false;
      }

      if (parsedBranches.length > 0 && !matchesParsedSearchQuery(rec, parsedBranches)) {
        return false;
      }

      return true;
    });

    /* Build (chapter, provenance, difficulty) -> theorem frequency map for common-theorem grouping */
    const bucketThCounts = new Map();
    for (const rec of filtered) {
      const bKey = getSortBucketKey(rec.raw);
      let counts = bucketThCounts.get(bKey);
      if (!counts) {
        counts = new Map();
        bucketThCounts.set(bKey, counts);
      }
      const rawThList = getTheoremIdsForRecord(rec.raw);
      const activeThList = hasConceptSubset
        ? rawThList.filter((id) => state.selectedConcepts.has(id))
        : rawThList;
      for (const thId of activeThList) {
        counts.set(thId, (counts.get(thId) || 0) + 1);
      }
    }

    const locale = state.langMode === "fr" ? "fr" : "en";
    const commonTheoremByKey = new Map();
    for (const rec of filtered) {
      const raw = rec.raw || {};
      const rawThList = getTheoremIdsForRecord(raw);
      const thList =
        hasConceptSubset && rawThList.some((id) => state.selectedConcepts.has(id))
          ? rawThList.filter((id) => state.selectedConcepts.has(id))
          : rawThList;
      if (thList.length === 0) {
        commonTheoremByKey.set(rec.key, "");
        continue;
      }
      const counts = bucketThCounts.get(getSortBucketKey(raw));
      let bestId = thList[0];
      let bestCount = counts ? counts.get(bestId) || 0 : 0;
      let bestTitle = getTheoremTitle(bestId);
      for (let i = 1; i < thList.length; i++) {
        const candId = thList[i];
        const candCount = counts ? counts.get(candId) || 0 : 0;
        if (candCount > bestCount) {
          bestId = candId;
          bestCount = candCount;
          bestTitle = getTheoremTitle(candId);
        } else if (candCount === bestCount) {
          const candTitle = getTheoremTitle(candId);
          const cmp = candTitle.localeCompare(bestTitle, locale, { sensitivity: "base" });
          if (cmp < 0 || (cmp === 0 && candId.localeCompare(bestId, "en") < 0)) {
            bestId = candId;
            bestCount = candCount;
            bestTitle = candTitle;
          }
        }
      }
      commonTheoremByKey.set(rec.key, bestId);
    }

    return filtered.sort((a, b) => compareExerciseRecords(a, b, commonTheoremByKey));
  }

  function getProvenanceSortRank(provenance) {
    if (typeof provenance !== "string") return 5;
    const key = provenance.trim().toLowerCase();
    if (PROVENANCE_SORT_ORDER.has(key)) return PROVENANCE_SORT_ORDER.get(key);
    return 5;
  }

  function getTheoremIdsForRecord(raw) {
    if (!raw || !Array.isArray(raw.recommended_theorems)) return [];
    return raw.recommended_theorems.filter((id) => typeof id === "string" && id.trim() !== "").map((id) => id.trim());
  }

  function getSortBucketKey(raw) {
    const ch = typeof raw.best_matching_chapter === "string" ? raw.best_matching_chapter.trim() : "";
    const prov = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
    const provRank = getProvenanceSortRank(prov);
    const diff = typeof raw.difficulty === "number" && Number.isFinite(raw.difficulty) ? String(raw.difficulty) : "none";
    return `${ch}\u0000${provRank}:${prov.toLowerCase()}\u0000${diff}`;
  }

  function compareExerciseRecords(a, b, commonTheoremByKey) {
    const rawA = a.raw || {};
    const rawB = b.raw || {};

    /* 1. Chapter */
    const chA = typeof rawA.best_matching_chapter === "string" ? rawA.best_matching_chapter.trim() : "";
    const chB = typeof rawB.best_matching_chapter === "string" ? rawB.best_matching_chapter.trim() : "";
    const chIdxA = BIOF_CHAPTER_INDEX.has(chA) ? BIOF_CHAPTER_INDEX.get(chA) : 9999;
    const chIdxB = BIOF_CHAPTER_INDEX.has(chB) ? BIOF_CHAPTER_INDEX.get(chB) : 9999;
    if (chIdxA !== chIdxB) return chIdxA - chIdxB;
    if (chA !== chB) return chA.localeCompare(chB, "fr");

    /* 2. Provenance inside each chapter: Moroccan -> SAT -> OpenDoors -> OTHER -> IMO */
    const provA = typeof rawA.source_provenance === "string" ? rawA.source_provenance.trim() : "";
    const provB = typeof rawB.source_provenance === "string" ? rawB.source_provenance.trim() : "";
    const provRankA = getProvenanceSortRank(provA);
    const provRankB = getProvenanceSortRank(provB);
    if (provRankA !== provRankB) return provRankA - provRankB;
    if (provA !== provB) return provA.localeCompare(provB, "en", { sensitivity: "base" });

    /* 3. Difficulty inside same chapter & provenance */
    const diffA = typeof rawA.difficulty === "number" && Number.isFinite(rawA.difficulty) ? rawA.difficulty : Infinity;
    const diffB = typeof rawB.difficulty === "number" && Number.isFinite(rawB.difficulty) ? rawB.difficulty : Infinity;
    if (diffA !== diffB) return diffA - diffB;

    /* 4. Common theorem shared within (chapter, provenance, difficulty) */
    const commonA = commonTheoremByKey ? commonTheoremByKey.get(a.key) || "" : "";
    const commonB = commonTheoremByKey ? commonTheoremByKey.get(b.key) || "" : "";
    if ((commonA === "") !== (commonB === "")) {
      return commonA === "" ? 1 : -1;
    }
    const locale = state.langMode === "fr" ? "fr" : "en";
    if (commonA && commonB && commonA !== commonB) {
      const titleA = getTheoremTitle(commonA);
      const titleB = getTheoremTitle(commonB);
      const titleCmp = titleA.localeCompare(titleB, locale, { sensitivity: "base" });
      if (titleCmp !== 0) return titleCmp;
      return commonA.localeCompare(commonB, "en");
    }

    /* Deterministic tie-breakers */
    const thA = getTheoremIdsForRecord(rawA).join("|");
    const thB = getTheoremIdsForRecord(rawB).join("|");
    if (thA !== thB) return thA.localeCompare(thB, "en");

    const idA = typeof rawA.exercise_id === "string" ? rawA.exercise_id : "";
    const idB = typeof rawB.exercise_id === "string" ? rawB.exercise_id : "";
    const idCmp = idA.localeCompare(idB, "en", { numeric: true, sensitivity: "base" });
    if (idCmp !== 0) return idCmp;

    if (a.fileIndex !== b.fileIndex) return a.fileIndex - b.fileIndex;
    return a.indexInFile - b.indexInFile;
  }

  function renderMultiSelectList({
    items,
    selectedSet,
    searchQuery,
    listEl,
    labelEl,
    triggerEl,
    menuEl,
    btnAllEl,
    btnNoneEl,
    isOpen,
    allText,
    nounPlural,
    emptyText,
    targetKey,
    getLabel,
  }) {
    if (!listEl) return;
    const total = items.length;
    const selectedCount = items.reduce((acc, item) => acc + (selectedSet.has(item.id) ? 1 : 0), 0);

    if (triggerEl && menuEl) {
      triggerEl.setAttribute("aria-expanded", isOpen ? "true" : "false");
      triggerEl.classList.toggle("has-subset", total > 0 && selectedCount < total);
      menuEl.hidden = !isOpen;
    }

    if (labelEl) {
      if (total === 0) {
        labelEl.textContent = allText;
      } else if (selectedCount === total) {
        labelEl.textContent = `${allText} (${total})`;
      } else if (selectedCount === 1) {
        const onlyItem = items.find((item) => selectedSet.has(item.id));
        labelEl.textContent = onlyItem ? getLabel(onlyItem.id) : `1 / ${total} ${nounPlural}`;
      } else {
        labelEl.textContent = `${selectedCount} / ${total} ${nounPlural}`;
      }
    }

    const q = normalizeSearchText(searchQuery || "");
    const visible = q
      ? items.filter((item) => {
          const text = normalizeSearchText(`${getLabel(item.id)} ${item.id}`);
          return text.includes(q);
        })
      : items;

    if (btnAllEl && btnNoneEl) {
      if (q) {
        btnAllEl.textContent = `Check (${visible.length})`;
        btnNoneEl.textContent = `Uncheck (${visible.length})`;
      } else {
        btnAllEl.textContent = "All";
        btnNoneEl.textContent = "None";
      }
    }

    if (visible.length === 0) {
      listEl.innerHTML = `<div class="multi-select-empty">${escapeHtml(emptyText)}</div>`;
      return;
    }

    listEl.innerHTML = visible
      .map((item) => {
        const checked = selectedSet.has(item.id) ? "checked" : "";
        const label = getLabel(item.id);
        const countLabel = item.count > 0 ? String(item.count) : "sec.";
        return `
          <label class="multi-select-option">
            <input type="checkbox" data-ms-item="${escapeHtml(item.id)}" data-ms-target="${targetKey}" ${checked} />
            <span class="multi-select-opt-text">${escapeHtml(label)}</span>
            <span class="multi-select-opt-count tabular-nums">${escapeHtml(countLabel)}</span>
          </label>
        `;
      })
      .join("");
  }

  function populateChapterFilter() {
    const counts = new Map();
    for (const rec of getAllRecords()) {
      const ch = rec.raw.best_matching_chapter;
      if (typeof ch === "string" && ch.trim()) {
        const clean = ch.trim();
        counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }

    const sorted = Array.from(counts.entries())
      .sort((a, b) => {
        const idxA = BIOF_CHAPTER_INDEX.has(a[0]) ? BIOF_CHAPTER_INDEX.get(a[0]) : 9999;
        const idxB = BIOF_CHAPTER_INDEX.has(b[0]) ? BIOF_CHAPTER_INDEX.get(b[0]) : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return a[0].localeCompare(b[0], "fr");
      })
      .map(([id, count]) => ({ id, count }));

    state.allChapters = sorted;
    const validIds = new Set(sorted.map((item) => item.id));
    if (!state.chapterFilterTouched) {
      state.selectedChapters = new Set(validIds);
    } else {
      for (const id of Array.from(state.selectedChapters)) {
        if (!validIds.has(id)) state.selectedChapters.delete(id);
      }
    }

    renderChapterMultiSelect();
  }

  function renderChapterMultiSelect() {
    renderMultiSelectList({
      items: state.allChapters,
      selectedSet: state.selectedChapters,
      searchQuery: state.chapterSearchQuery,
      listEl: el.filterChapterList,
      labelEl: el.filterChapterLabel,
      triggerEl: el.btnFilterChapter,
      menuEl: el.filterChapterMenu,
      btnAllEl: el.btnMsChapterAll,
      btnNoneEl: el.btnMsChapterNone,
      isOpen: state.chapterMenuOpen,
      allText: "All chapters",
      nounPlural: "chapters",
      emptyText: "No matching chapters",
      targetKey: "chapter",
      getLabel: (id) => id,
    });
  }

  function populateProvenanceFilter() {
    const counts = new Map();
    for (const rec of getAllRecords()) {
      const prov = rec.raw && typeof rec.raw.source_provenance === "string" ? rec.raw.source_provenance.trim() : "";
      if (prov) {
        counts.set(prov, (counts.get(prov) || 0) + 1);
      }
    }

    const preferredOrder = [
      "Moroccan exercises",
      "SAT sample",
      "OpenDoors tasks",
      "IMO shortlist",
      "OTHER",
    ];
    const sorted = Array.from(counts.entries())
      .sort((a, b) => {
        const ia = preferredOrder.indexOf(a[0]);
        const ib = preferredOrder.indexOf(b[0]);
        if (ia !== -1 || ib !== -1) {
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        }
        return a[0].localeCompare(b[0], "en");
      })
      .map(([id, count]) => ({ id, count }));

    state.allProvenances = sorted;
    const validIds = new Set(sorted.map((item) => item.id));
    if (!state.provenanceFilterTouched) {
      state.selectedProvenances = new Set(validIds);
    } else {
      for (const id of Array.from(state.selectedProvenances)) {
        if (!validIds.has(id)) state.selectedProvenances.delete(id);
      }
    }

    renderProvenanceMultiSelect();
  }

  function renderProvenanceMultiSelect() {
    renderMultiSelectList({
      items: state.allProvenances,
      selectedSet: state.selectedProvenances,
      searchQuery: state.provenanceSearchQuery,
      listEl: el.filterProvenanceList,
      labelEl: el.filterProvenanceLabel,
      triggerEl: el.btnFilterProvenance,
      menuEl: el.filterProvenanceMenu,
      btnAllEl: el.btnMsProvenanceAll,
      btnNoneEl: el.btnMsProvenanceNone,
      isOpen: state.provenanceMenuOpen,
      allText: "All sources",
      nounPlural: "sources",
      emptyText: "No matching sources",
      targetKey: "provenance",
      getLabel: (id) => id,
    });
  }

  function getTheoremTitle(thId) {
    const th = state.theoremsById.get(thId);
    if (!th) return thId;
    if (state.langMode === "fr" && th.name_fr) return th.name_fr;
    if (state.langMode === "both" && th.name_fr && th.name_fr !== th.name_en) {
      return `${th.name_en} / ${th.name_fr}`;
    }
    return th.name_en || th.name_fr || thId;
  }

  function getTheoremCategoryLabel(th) {
    if (!th || !th.category) return "";
    const frCat = th.category_fr || THEOREM_CATEGORY_FR[th.category] || th.category;
    if (state.langMode === "fr") return frCat;
    if (state.langMode === "both" && frCat && frCat !== th.category) {
      return `${th.category} / ${frCat}`;
    }
    return th.category;
  }

  function getTheoremUiStrings(count) {
    if (state.langMode === "fr") {
      return {
        toggleShow: `Indices & théorèmes (${count})`,
        toggleHide: "Masquer les indices",
        panelLabel: "Théorèmes, définitions, formules et indices généraux",
        defTag: "Définition",
        formulaTag: "Formule",
        hintTag: "Indice général",
        idTitle: "Identifiant canonique du théorème",
      };
    }
    if (state.langMode === "both") {
      return {
        toggleShow: `Hints & Theorems (${count})`,
        toggleHide: "Hide hints",
        panelLabel: "Theorems, Definitions, Formulas & General Hints · Théorèmes, définitions, formules et indices généraux",
        defTag: "Definition / Définition",
        formulaTag: "Formula / Formule",
        hintTag: "General hint / Indice général",
        idTitle: "Canonical theorem ID / Identifiant canonique",
      };
    }
    return {
      toggleShow: `Hints & Theorems (${count})`,
      toggleHide: "Hide hints",
      panelLabel: "Theorems, Definitions, Formulas & General Hints",
      defTag: "Definition",
      formulaTag: "Formula",
      hintTag: "General hint",
      idTitle: "Canonical theorem ID",
    };
  }

  function populateConceptFilter() {
    const counts = new Map();
    for (const rec of getAllRecords()) {
      const list = rec.raw.recommended_theorems;
      if (!Array.isArray(list)) continue;
      for (const thId of list) {
        if (typeof thId === "string" && thId.trim()) {
          const clean = thId.trim();
          counts.set(clean, (counts.get(clean) || 0) + 1);
        }
      }
    }

    const locale = state.langMode === "fr" ? "fr" : "en";
    const sorted = Array.from(counts.entries())
      .sort((a, b) => getTheoremTitle(a[0]).localeCompare(getTheoremTitle(b[0]), locale))
      .map(([id, count]) => ({ id, count }));

    state.allConcepts = sorted;
    const validIds = new Set(sorted.map((item) => item.id));
    if (!state.conceptFilterTouched) {
      state.selectedConcepts = new Set(validIds);
    } else {
      for (const id of Array.from(state.selectedConcepts)) {
        if (!validIds.has(id)) state.selectedConcepts.delete(id);
      }
    }

    renderConceptMultiSelect();
  }

  function renderConceptMultiSelect() {
    renderMultiSelectList({
      items: state.allConcepts,
      selectedSet: state.selectedConcepts,
      searchQuery: state.conceptSearchQuery,
      listEl: el.filterConceptList,
      labelEl: el.filterConceptLabel,
      triggerEl: el.btnFilterConcept,
      menuEl: el.filterConceptMenu,
      btnAllEl: el.btnMsConceptAll,
      btnNoneEl: el.btnMsConceptNone,
      isOpen: state.conceptMenuOpen,
      allText: "All concepts",
      nounPlural: "concepts",
      emptyText: "No matching concepts",
      targetKey: "concept",
      getLabel: (id) => getTheoremTitle(id),
    });
  }

  /* Rendering Functions */
  function renderAll() {
    updateProtocolBanner();
    syncLanguageAndPdfControls();
    populateConceptFilter();
    renderFileSelectors();
    renderResults();
  }

  function buildDynamicPageCss() {
    const sizeCss = state.pdfPageSize === "letter" ? "letter" : "A4";
    const marginCss =
      state.pdfMargins === "compact"
        ? "8mm 9mm 10mm"
        : state.pdfMargins === "wide"
          ? "17mm 18mm 18mm"
          : "12mm 13mm 14mm";
    return `@page { size: ${sizeCss}; margin: ${marginCss}; }`;
  }

  function applyDynamicPrintRules() {
    let styleEl = document.getElementById("axiom-dynamic-print-style");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "axiom-dynamic-print-style";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildDynamicPageCss();
    document.body.classList.toggle("print-keep-palette", state.pdfPrintColor === "palette");
    document.body.classList.toggle("print-hide-hints", !state.pdfPrintHints);
  }

  function syncLanguageAndPdfControls() {
    for (const btn of el.langButtons) {
      const active = btn.getAttribute("data-lang") === state.langMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    if (el.optStmtTranslations) el.optStmtTranslations.checked = state.showStatementTranslations;
    if (el.optSolTranslations) el.optSolTranslations.checked = state.showSolutionTranslations;
    if (el.optOriginLabels) el.optOriginLabels.checked = state.showOriginLabels;

    if (el.btnPdfToc) {
      el.btnPdfToc.setAttribute("aria-pressed", state.pdfShowToc ? "true" : "false");
      el.btnPdfToc.textContent = state.pdfShowToc ? "TOC: ON" : "TOC: OFF";
    }

    if (el.btnPdfSolutions) {
      el.btnPdfSolutions.setAttribute("aria-pressed", state.pdfShowSolutions ? "true" : "false");
      el.btnPdfSolutions.textContent = state.pdfShowSolutions ? "Solutions: ON" : "Solutions: OFF";
    }

    if (el.btnPdfMeta) {
      el.btnPdfMeta.setAttribute("aria-pressed", state.pdfShowMeta ? "true" : "false");
    }

    if (el.btnPaperStyle) {
      el.btnPaperStyle.setAttribute("aria-pressed", state.pdfStyleOutside ? "true" : "false");
    }

    if (el.readerPaletteRow) {
      el.readerPaletteRow.hidden = !state.pdfStyleOutside;
    }

    if (el.readerPaletteSelect) {
      el.readerPaletteSelect.value = state.pdfPalette;
    }

    for (const btn of el.pdfColButtons) {
      const col = Number.parseInt(btn.getAttribute("data-pdf-col"), 10);
      const active = col === state.pdfColumns;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (const btn of el.pdfPaletteButtons) {
      const active = btn.getAttribute("data-pdf-palette") === state.pdfPalette;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (const btn of el.pdfPrintSizeButtons) {
      const active = btn.getAttribute("data-print-size") === state.pdfPageSize;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (const btn of el.pdfPrintMarginButtons) {
      const active = btn.getAttribute("data-print-margin") === state.pdfMargins;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (const btn of el.pdfPrintColorButtons) {
      const active = btn.getAttribute("data-print-color") === state.pdfPrintColor;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (const btn of el.pdfPrintHintsButtons) {
      const active = (btn.getAttribute("data-print-hints") === "show") === state.pdfPrintHints;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    if (el.pdfPopoverSummary) {
      const sizeText = state.pdfPageSize === "letter" ? "US Letter" : "A4";
      const marginText =
        state.pdfMargins === "compact" ? "Compact" : state.pdfMargins === "wide" ? "Wide" : "Standard";
      const colorText =
        state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic" ? "Print Classic" : "Keep Palette";
      el.pdfPopoverSummary.textContent = `${sizeText} · ${marginText} · ${colorText}`;
    }

    if (el.btnPdfSettings && el.pdfSettingsPanel) {
      el.btnPdfSettings.setAttribute("aria-expanded", state.pdfSettingsOpen ? "true" : "false");
      el.pdfSettingsPanel.hidden = !state.pdfSettingsOpen;
    }

    if (el.btnPdfPrintMenuBtn && el.pdfPrintPopover) {
      el.btnPdfPrintMenuBtn.setAttribute("aria-expanded", state.pdfPrintMenuOpen ? "true" : "false");
      el.pdfPrintPopover.hidden = !state.pdfPrintMenuOpen;
    }

    if (el.btnToolbarExport && el.toolbarExportMenu) {
      el.btnToolbarExport.setAttribute("aria-expanded", state.toolbarExportMenuOpen ? "true" : "false");
      el.toolbarExportMenu.hidden = !state.toolbarExportMenuOpen;
    }

    if (el.btnSearchTips && el.searchTipsPopover) {
      el.btnSearchTips.setAttribute("aria-expanded", state.searchTipsOpen ? "true" : "false");
      el.searchTipsPopover.hidden = !state.searchTipsOpen;
    }

    document.body.classList.toggle("is-pdf-mode", state.pdfMode);
    document.body.classList.toggle("use-pdf-style", state.pdfStyleOutside && !state.pdfMode);
    document.body.classList.toggle("pdf-2col", state.pdfMode && state.pdfColumns === 2);
    document.body.classList.toggle("pdf-hide-solutions", state.pdfMode && !state.pdfShowSolutions);
    document.body.setAttribute("data-pdf-palette", state.pdfPalette);
    applyDynamicPrintRules();
    if (el.pdfToolbar) {
      el.pdfToolbar.hidden = !state.pdfMode;
    }
    syncAllOpenPopovers();
  }

  function clampFloatingPopover(menuEl, anchorEl) {
    if (!menuEl || menuEl.hidden) return;
    menuEl.style.transform = "";
    menuEl.style.top = "";
    menuEl.style.bottom = "";
    menuEl.style.maxHeight = "";
    menuEl.style.overflowY = "";

    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    const margin = 10;
    const rect = menuEl.getBoundingClientRect();
    let dx = 0;
    if (rect.right > vw - margin) {
      dx = vw - margin - rect.right;
    }
    if (rect.left + dx < margin) {
      dx = margin - rect.left;
    }
    if (Math.abs(dx) > 0.5) {
      menuEl.style.transform = `translateX(${Math.round(dx)}px)`;
    }

    const anchorRect = anchorEl ? anchorEl.getBoundingClientRect() : null;
    if (rect.bottom > vh - margin) {
      if (anchorRect && anchorRect.top - margin > rect.height) {
        menuEl.style.top = "auto";
        menuEl.style.bottom = "calc(100% + 8px)";
      } else {
        const availH = Math.max(180, vh - rect.top - margin);
        menuEl.style.maxHeight = `${Math.floor(availH)}px`;
        menuEl.style.overflowY = "auto";
      }
    }
  }

  function syncAllOpenPopovers() {
    window.requestAnimationFrame(() => {
      if (state.toolbarExportMenuOpen && el.toolbarExportMenu) {
        clampFloatingPopover(el.toolbarExportMenu, el.toolbarExportWrap);
      }
      if (state.searchTipsOpen && el.searchTipsPopover) {
        clampFloatingPopover(el.searchTipsPopover, el.searchWrap);
      }
      if (state.pdfPrintMenuOpen && el.pdfPrintPopover) {
        clampFloatingPopover(el.pdfPrintPopover, el.pdfPrintSplit);
      }
    });
  }

  function syncSearchUi() {
    const hasVal = Boolean(el.searchInput && el.searchInput.value.length > 0);
    if (el.searchField) el.searchField.classList.toggle("has-query", hasVal);
    if (el.btnClearSearch) el.btnClearSearch.hidden = !hasVal;
  }

  function syncOriginsPanelBadge() {
    const count = [
      state.filterOriginalLang,
      state.filterAuthenticity,
      state.filterStmtEnOrigin,
      state.filterStmtFrOrigin,
      state.filterSolEnOrigin,
      state.filterSolFrOrigin,
    ].filter(Boolean).length;
    if (el.originsActiveCount) {
      el.originsActiveCount.textContent = String(count);
      el.originsActiveCount.hidden = count === 0;
    }
  }

  function renderFileSelectors() {
    const totalExercises = getAllRecords().length;
    const fileCount = state.files.length;

    if (state.isLoading && fileCount === 0) {
      el.collectionSummary.textContent = "Loading manifest…";
    } else if (fileCount === 0) {
      el.collectionSummary.textContent = "No files loaded";
    } else {
      el.collectionSummary.textContent = `${fileCount} file${fileCount > 1 ? "s" : ""} · ${totalExercises} exercise${totalExercises !== 1 ? "s" : ""}`;
    }

    // Topbar file dropdown
    if (el.fileJumpSelect) {
      const opts = [`<option value="">All files (${totalExercises})</option>`];
      for (const file of state.files) {
        const label =
          file.title !== file.fileName
            ? `${file.title} (${file.exercises.length})`
            : `${file.fileName} (${file.exercises.length})`;
        opts.push(`<option value="${escapeHtml(file.id)}">${escapeHtml(label)}</option>`);
      }
      el.fileJumpSelect.innerHTML = opts.join("");
      el.fileJumpSelect.value = state.selectedFileId;
    }

    // Sidebar loaded files list
    const items = [];
    items.push(`
      <button type="button" class="file-item ${!state.selectedFileId ? "is-active" : ""}" data-select-file="">
        <span class="file-item-name label-sans">All files</span>
        <span class="file-item-meta tabular-nums">${totalExercises}</span>
      </button>
    `);

    for (const file of state.files) {
      const showSub = file.title && file.title !== file.fileName;
      items.push(`
        <button type="button" class="file-item ${state.selectedFileId === file.id ? "is-active" : ""}" data-select-file="${escapeHtml(file.id)}">
          <span class="file-item-text">
            <span class="file-item-name ${showSub ? "label-sans" : ""}" title="${escapeHtml(file.fileName)}">${escapeHtml(file.title)}</span>
            ${showSub ? `<span class="file-item-sub">${escapeHtml(file.fileName)}</span>` : ""}
          </span>
          <span class="file-item-meta tabular-nums">${file.exercises.length}</span>
        </button>
      `);
    }

    el.fileList.innerHTML = items.join("");
    el.btnResetFilters.hidden = !hasActiveFilters();
    syncOriginsPanelBadge();
    syncDifficultyPresetButtons();
    syncSearchUi();
    syncProgressPanel();
  }

  function syncDifficultyPresetButtons() {
    if (!el.diffPresetButtons || el.diffPresetButtons.length === 0) return;
    const minN = parseDiffBound(state.filterDifficultyMin);
    const maxN = parseDiffBound(state.filterDifficultyMax);
    for (const btn of el.diffPresetButtons) {
      const [loStr, hiStr] = String(btn.getAttribute("data-diff-range") || "").split("..");
      const lo = Number(loStr);
      const hi = Number(hiStr);
      const active =
        minN !== null &&
        maxN !== null &&
        Math.abs(minN - lo) < 1e-6 &&
        Math.abs(maxN - hi) < 1e-6;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function originText(isSynthetic, lang) {
    if (lang === "fr") {
      return isSynthetic ? "Synthétique / traduit" : "Extrait";
    }
    return isSynthetic ? "Synthetic / translated" : "Extracted";
  }

  function resolveLanguagesForSection(opts = {}) {
    const mode = state.langMode; // "en" | "both" | "fr"
    const allowTranslation = opts.allowTranslation !== false;
    const synEn = typeof opts.synEn === "boolean" ? opts.synEn : null;
    const synFr = typeof opts.synFr === "boolean" ? opts.synFr : null;

    // Prioritize English order everywhere
    const originals = [];
    if (synEn === false) originals.push("en");
    if (synFr === false) originals.push("fr");

    const requested = mode === "fr" ? ["fr"] : mode === "en" ? ["en"] : ["en", "fr"];

    if (allowTranslation) {
      return { langs: requested, fallbackNote: "" };
    }

    const filtered = requested.filter((lang) => {
      if (lang === "en") return synEn !== true;
      if (lang === "fr") return synFr !== true;
      return true;
    });

    if (filtered.length > 0) {
      return { langs: filtered, fallbackNote: "" };
    }

    if (originals.length > 0) {
      const origLabel = originals.map((l) => l.toUpperCase()).join(" / ");
      return {
        langs: originals,
        fallbackNote: `Showing original (${origLabel}) — translation hidden`,
      };
    }

    return { langs: requested, fallbackNote: "" };
  }

  function buildOriginFlagsHtml(raw) {
    if (!state.showOriginLabels || !isPlainObject(raw)) return "";
    const stmtEn = raw.statement_is_synthetic_en;
    const stmtFr = raw.statement_is_synthetic_fr;
    const solEn = raw.solution_is_synthetic_en;
    const solFr = raw.solution_is_synthetic_fr;
    if (
      typeof stmtEn !== "boolean" &&
      typeof stmtFr !== "boolean" &&
      typeof solEn !== "boolean" &&
      typeof solFr !== "boolean"
    ) {
      return "";
    }

    const fmt = (val) => (val === true ? "syn" : "orig");
    const cls = (val) => (val === true ? "is-syn" : "is-orig");
    const desc = (val) => (val === true ? "synthetic / translated" : "extracted");

    const tooltip = [
      `Statement EN: ${desc(stmtEn)}`,
      `Statement FR: ${desc(stmtFr)}`,
      `Solution EN: ${desc(solEn)}`,
      `Solution FR: ${desc(solFr)}`,
    ].join(" · ");

    return `
      <span class="ex-origin-flags tabular-nums" title="${escapeHtml(tooltip)}">
        <span class="flag-group"><span class="flag-k">Q</span><span class="${cls(stmtEn)}">EN:${fmt(stmtEn)}</span><span class="${cls(stmtFr)}">FR:${fmt(stmtFr)}</span></span>
        <span class="flag-sep" aria-hidden="true">·</span>
        <span class="flag-group"><span class="flag-k">A</span><span class="${cls(solEn)}">EN:${fmt(solEn)}</span><span class="${cls(solFr)}">FR:${fmt(solFr)}</span></span>
      </span>
    `;
  }

  function buildBilingualColumnsHtml(enText, frText, opts = {}) {
    const resolved = resolveLanguagesForSection({
      synEn: opts.synEn,
      synFr: opts.synFr,
      allowTranslation: opts.allowTranslation,
    });
    const parts = [];
    const labelHtml = opts.label
      ? `<span class="subq-label">${escapeHtml(opts.label)}</span>`
      : "";
    const showColHeaders = !opts.hideHeaders && resolved.langs.length > 1;

    resolved.langs.forEach((lang, idx) => {
      if (idx > 0) {
        parts.push(`<div class="bilingual-divider" aria-hidden="true"></div>`);
      }

      if (lang === "en") {
        const header = showColHeaders
          ? `<div class="lang-col-header"><span class="lang-label">English</span></div>`
          : "";
        const body = labelHtml
          ? `<div class="subq-cell">${labelHtml}<div class="math-prose">${renderMathText(enText)}</div></div>`
          : `<div class="math-prose">${renderMathText(enText)}</div>`;
        parts.push(`
          <div class="lang-col" lang="en">
            ${header}
            ${body}
          </div>
        `);
      } else if (lang === "fr") {
        const header = showColHeaders
          ? `<div class="lang-col-header"><span class="lang-label">Français</span></div>`
          : "";
        const body = labelHtml
          ? `<div class="subq-cell">${labelHtml}<div class="math-prose">${renderMathText(frText)}</div></div>`
          : `<div class="math-prose">${renderMathText(frText)}</div>`;
        parts.push(`
          <div class="lang-col" lang="fr">
            ${header}
            ${body}
          </div>
        `);
      }
    });

    const noteHtml =
      resolved.fallbackNote && !opts.hideHeaders
        ? `<p class="lang-fallback-note">${escapeHtml(resolved.fallbackNote)}</p>`
        : "";
    const cls = resolved.langs.length === 1 ? "bilingual-grid is-single" : "bilingual-grid";
    return `${noteHtml}<div class="${cls}">${parts.join("")}</div>`;
  }

  function buildProvenanceTagHtml(raw) {
    const rawProv = raw && typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
    const key = rawProv.toLowerCase();
    let label = rawProv || (state.langMode === "fr" ? "Autre" : "Other");
    let cls = "is-other";

    if (key.includes("moroccan")) {
      label = state.langMode === "fr" ? "Maroc" : "Moroccan";
      cls = "is-moroccan";
    } else if (key.includes("sat")) {
      label = "SAT";
      cls = "is-sat";
    } else if (key.includes("opendoors")) {
      label = "OpenDoors";
      cls = "is-opendoors";
    } else if (key.includes("imo")) {
      label = "IMO Shortlist";
      cls = "is-imo";
    } else if (key === "other" || key === "autre" || !rawProv) {
      label = state.langMode === "fr" ? "Autre" : "Other";
      cls = "is-other";
    }

    const titleText = rawProv ? `Source provenance: ${rawProv}` : "Source provenance: Other";
    return `<span class="ex-provenance-tag ${cls}" title="${escapeHtml(titleText)}">${escapeHtml(label)}</span>`;
  }

  function buildDifficultyPillHtml(raw) {
    const info =
      raw && typeof raw.difficulty === "number" && Number.isFinite(raw.difficulty)
        ? getAopsScaleInfo(raw.difficulty)
        : null;
    if (!info) return "";
    const desc = state.langMode === "fr" ? info.fr : info.en;
    return `<span class="ex-diff-pill is-${info.tier} tabular-nums" title="${escapeHtml(`AoPS ${info.formatted}/10 · ${desc}`)}">AoPS ${info.formatted}</span>`;
  }

  function buildExerciseCardHtml(rec) {
    const raw = rec.raw;
    const id = typeof raw.exercise_id === "string" ? raw.exercise_id : `(index ${rec.indexInFile})`;
    const authInfo = AUTHENTICITY_LABELS[raw.authenticity] || {
      en: raw.authenticity || "Unknown",
      fr: raw.authenticity || "Inconnue",
    };
    const authDisplay = state.langMode === "fr" ? authInfo.fr : authInfo.en;

    const primaryChapter = raw.best_matching_chapter || "";
    const provenance = typeof raw.source_provenance === "string" ? raw.source_provenance : "";
    const diffInfo =
      typeof raw.difficulty === "number" && Number.isFinite(raw.difficulty)
        ? getAopsScaleInfo(raw.difficulty)
        : null;
    const theorems = Array.isArray(raw.recommended_theorems)
      ? raw.recommended_theorems.filter((t) => typeof t === "string" && t.trim())
      : [];
    const metaTooltipParts = [id, rec.fileName];
    if (provenance) metaTooltipParts.push(provenance);
    if (diffInfo) metaTooltipParts.push(`AoPS ${diffInfo.formatted}/10 (${state.langMode === "fr" ? diffInfo.fr : diffInfo.en})`);
    metaTooltipParts.push(`Authenticity: ${authDisplay}`);
    const metaTooltip = metaTooltipParts.join(" · ");
    const numLabel = String((rec.indexInFile ?? 0) + 1).padStart(2, "0");

    const diffPillHtml = buildDifficultyPillHtml(raw);
    const provenanceTagHtml = buildProvenanceTagHtml(raw);

    const isSolOpen = state.openSolutions.has(rec.key);
    const isHintsOpen = state.openHints.has(rec.key);
    const isFocused = state.focusedRecordKey === rec.key;
    const rawExId = typeof raw.exercise_id === "string" ? raw.exercise_id.trim() : "";
    const exStatus = rawExId ? getExerciseStatus(rawExId) : "none";
    const statusCardClass =
      exStatus === "solved"
        ? "is-status-solved"
        : exStatus === "todo"
          ? "is-status-todo"
          : "";
    const isFrUi = state.langMode === "fr";
    const solvedIso = rawExId ? getExerciseSolvedAt(rawExId) : "";
    const solvedBadgeHtml =
      exStatus === "solved" && solvedIso
        ? `<span class="ex-solved-at tabular-nums" title="${escapeHtml(
            isFrUi
              ? `Résolu le ${formatSolvedFull(solvedIso)}`
              : `Solved on ${formatSolvedFull(solvedIso)}`
          )}">${escapeHtml(formatSolvedBadge(solvedIso))}</span>`
        : "";
    const statusGroupHtml = rawExId
      ? `
            <div class="ex-status-group" role="group" aria-label="${isFrUi ? "Statut de l'exercice" : "Exercise status"}">
              <button
                type="button"
                class="ex-status-btn ${exStatus === "none" ? "is-active" : ""}"
                data-set-status="none"
                data-status-ex-id="${escapeHtml(rawExId)}"
                aria-pressed="${exStatus === "none" ? "true" : "false"}"
                title="${isFrUi ? "Rien / non marqué (x)" : "None / unmarked (x)"}"
              >—</button>
              <button
                type="button"
                class="ex-status-btn ${exStatus === "todo" ? "is-active" : ""}"
                data-set-status="todo"
                data-status-ex-id="${escapeHtml(rawExId)}"
                aria-pressed="${exStatus === "todo" ? "true" : "false"}"
                title="${isFrUi ? "À faire (t)" : "To do (t)"}"
              >${isFrUi ? "À faire" : "To do"}</button>
              <button
                type="button"
                class="ex-status-btn ${exStatus === "solved" ? "is-active" : ""}"
                data-set-status="solved"
                data-status-ex-id="${escapeHtml(rawExId)}"
                aria-pressed="${exStatus === "solved" ? "true" : "false"}"
                title="${isFrUi ? "Résolu (d)" : "Solved (d)"}"
              >${isFrUi ? "Résolu" : "Solved"}</button>
            </div>${solvedBadgeHtml}`
      : "";
    const safeDomId = `${rec.fileId.replace(/[^a-zA-Z0-9_-]/g, "_")}-${rec.indexInFile}`;

    // Sub-questions
    let subqHtml = "";
    if (Array.isArray(raw.sub_questions) && raw.sub_questions.length > 0) {
      const items = raw.sub_questions
        .map((sq) => {
          if (!isPlainObject(sq)) return "";
          return `
            <li class="subq-item">
              ${buildBilingualColumnsHtml(sq.statement_en, sq.statement_fr, {
                hideHeaders: true,
                label: sq.label || "•",
                synEn: raw.statement_is_synthetic_en,
                synFr: raw.statement_is_synthetic_fr,
                allowTranslation: state.showStatementTranslations,
              })}
            </li>
          `;
        })
        .join("");
      subqHtml = `
        <section class="ex-section" aria-label="${isFrUi ? "Sous-questions" : "Sub-questions"}">
          <h4 class="ex-section-title">${isFrUi ? "Sous-questions" : "Sub-questions"} (${raw.sub_questions.length})</h4>
          <ol class="subq-list">${items}</ol>
        </section>
      `;
    }

    // Figures (float single valid figure right beside statement when not in EN|FR split mode)
    let floatFigureHtml = "";
    let figuresHtml = "";
    const canFloatFigure =
      state.langMode !== "both" &&
      Array.isArray(raw.figures) &&
      raw.figures.length === 1 &&
      isPlainObject(raw.figures[0]) &&
      typeof raw.figures[0].data_uri === "string" &&
      JPEG_DATA_URI_RE.test(raw.figures[0].data_uri);

    if (canFloatFigure) {
      const fig = raw.figures[0];
      const label = typeof fig.label === "string" ? fig.label : "Figure 1";
      const dims =
        Number.isInteger(fig.width) && Number.isInteger(fig.height)
          ? `${fig.width} × ${fig.height} px`
          : "";
      floatFigureHtml = `
        <figure class="figure-card figure-float-right">
          <button
            type="button"
            class="figure-btn"
            data-open-figure="${escapeHtml(rec.key)}"
            data-figure-index="0"
            aria-label="Enlarge ${escapeHtml(label)}"
          >
            <img src="${fig.data_uri}" alt="${escapeHtml(label)}" loading="lazy" />
          </button>
          <figcaption class="figure-caption">
            <span>${escapeHtml(label)}</span>
            ${dims ? `<span class="tabular-nums">${escapeHtml(dims)}</span>` : ""}
          </figcaption>
        </figure>
      `;
    } else if (Array.isArray(raw.figures) && raw.figures.length > 0) {
      const figs = raw.figures
        .map((fig, fIdx) => {
          if (!isPlainObject(fig)) return "";
          const label = typeof fig.label === "string" ? fig.label : `Figure ${fIdx + 1}`;
          const validUri = typeof fig.data_uri === "string" && JPEG_DATA_URI_RE.test(fig.data_uri);
          const dims =
            Number.isInteger(fig.width) && Number.isInteger(fig.height)
              ? `${fig.width} × ${fig.height} px`
              : "Invalid dimensions";
          if (!validUri) {
            return `
              <figure class="figure-card">
                <div class="figure-invalid">Invalid Base64 JPEG image for "${escapeHtml(label)}"</div>
              </figure>
            `;
          }
          return `
            <figure class="figure-card">
              <button
                type="button"
                class="figure-btn"
                data-open-figure="${escapeHtml(rec.key)}"
                data-figure-index="${fIdx}"
                aria-label="Enlarge ${escapeHtml(label)}"
              >
                <img src="${fig.data_uri}" alt="${escapeHtml(label)}" loading="lazy" />
              </button>
              <figcaption class="figure-caption">
                <span>${escapeHtml(label)}</span>
                <span class="tabular-nums">${escapeHtml(dims)}</span>
              </figcaption>
            </figure>
          `;
        })
        .join("");
      figuresHtml = `
        <section class="ex-section" aria-label="Figures">
          <h4 class="ex-section-title">Figures (${raw.figures.length})</h4>
          <div class="figures-grid">${figs}</div>
        </section>
      `;
    }

    // Solution provenance summary (English-first)
    const synEn = raw.solution_is_synthetic_en === true;
    const synFr = raw.solution_is_synthetic_fr === true;
    let solOriginSummary = "";
    if (!synEn && !synFr) {
      solOriginSummary = "Solutions extracted from source";
    } else if (synEn && synFr) {
      solOriginSummary = "Synthetic solutions (EN & FR)";
    } else {
      solOriginSummary = synEn ? "EN synthetic · FR extracted" : "EN extracted · FR synthetic";
    }

    const hintsId = `hints-${safeDomId}`;
    const solId = `sol-${safeDomId}`;

    const thUi = getTheoremUiStrings(theorems.length);

    const buildTheoremCardHtml = (thId) => {
      const th = state.theoremsById.get(thId);
      if (!th) {
        return `
          <article class="hint-theorem-item" data-theorem-id="${escapeHtml(thId)}">
            <div class="hint-theorem-head">
              <strong class="hint-theorem-title">${escapeHtml(thId)}</strong>
              <span class="hint-theorem-id mono-quiet">${escapeHtml(thId)}</span>
            </div>
          </article>
        `;
      }

      const showEn = state.langMode !== "fr";
      const showFr = state.langMode === "fr" || state.langMode === "both";
      const isBoth = state.langMode === "both";
      const titleText =
        state.langMode === "fr"
          ? th.name_fr || th.name_en
          : isBoth && th.name_fr && th.name_fr !== th.name_en
            ? `${th.name_en} / ${th.name_fr}`
            : th.name_en || th.name_fr;
      const categoryText = getTheoremCategoryLabel(th);

      const renderBilingualEntry = (textEn, textFr) => {
        const blocks = [];
        const enContent = textEn || (state.langMode === "en" ? textFr : "");
        const frContent = textFr || (state.langMode === "fr" ? textEn : "");

        if (showEn && enContent) {
          const inner = `<div class="hint-text math-prose" lang="en">${renderMathText(enContent)}</div>`;
          blocks.push(
            isBoth
              ? `<div class="hint-lang-row"><span class="hint-lang-badge">EN</span>${inner}</div>`
              : inner
          );
        }
        if (showFr && frContent) {
          const inner = `<div class="hint-text math-prose" lang="fr">${renderMathText(frContent)}</div>`;
          blocks.push(
            isBoth
              ? `<div class="hint-lang-row"><span class="hint-lang-badge">FR</span>${inner}</div>`
              : inner
          );
        }
        return blocks;
      };

      const defBlocks = renderBilingualEntry(th.definition_en, th.definition_fr);
      const formulaBlocks = renderBilingualEntry(
        th.formula_en || th.formula,
        th.formula_fr || th.formula
      );
      const hintBlocks = renderBilingualEntry(th.general_hint_en, th.general_hint_fr);

      return `
        <article class="hint-theorem-item" data-theorem-id="${escapeHtml(th.id)}">
          <div class="hint-theorem-head">
            <div class="hint-theorem-title-wrap">
              <strong class="hint-theorem-title">${escapeHtml(titleText)}</strong>
              ${categoryText ? `<span class="hint-theorem-cat">${escapeHtml(categoryText)}</span>` : ""}
            </div>
            <span class="hint-theorem-id mono-quiet" title="${escapeHtml(thUi.idTitle)}">${escapeHtml(th.id)}</span>
          </div>
          ${
            defBlocks.length > 0
              ? `<div class="hint-block"><span class="hint-block-tag">${escapeHtml(thUi.defTag)}</span><div class="hint-block-body">${defBlocks.join("")}</div></div>`
              : ""
          }
          ${
            formulaBlocks.length > 0
              ? `<div class="hint-block"><span class="hint-block-tag">${escapeHtml(thUi.formulaTag)}</span><div class="hint-block-body">${formulaBlocks.join("")}</div></div>`
              : ""
          }
          ${
            hintBlocks.length > 0
              ? `<div class="hint-block is-strategy"><span class="hint-block-tag">${escapeHtml(thUi.hintTag)}</span><div class="hint-block-body">${hintBlocks.join("")}</div></div>`
              : ""
          }
        </article>
      `;
    };

    const hintsToggleHtml =
      theorems.length > 0
        ? `
            <button
              type="button"
              class="hints-toggle-btn"
              data-toggle-hints="${escapeHtml(rec.key)}"
              data-hints-count="${theorems.length}"
              aria-expanded="${isHintsOpen ? "true" : "false"}"
              aria-controls="${hintsId}"
            >
              <span>${escapeHtml(isHintsOpen ? thUi.toggleHide : thUi.toggleShow)}</span>
            </button>
          `
        : "";

    const hintsPanelHtml =
      theorems.length > 0
        ? `
          <div id="${hintsId}" class="hints-panel" ${isHintsOpen ? "" : "hidden"}>
            <div class="hints-panel-label">${escapeHtml(thUi.panelLabel)}</div>
            <div class="hints-cards">
              ${theorems.map(buildTheoremCardHtml).join("")}
            </div>
          </div>
        `
        : "";

    return `
      <article
        class="exercise-card ${isFocused ? "is-focused" : ""} ${statusCardClass}"
        data-record-key="${escapeHtml(rec.key)}"
        id="ex-${safeDomId}"
      >
        <header class="ex-header">
          <div class="ex-heading-inline" title="${escapeHtml(metaTooltip)}">
            <span class="ex-num tabular-nums">${numLabel}</span>
            ${provenanceTagHtml}
            ${primaryChapter ? `<span class="ex-head-sep" aria-hidden="true"></span><h3 class="ex-chapter-inline">${escapeHtml(primaryChapter)}</h3>` : ""}
            <span class="ex-id-quiet">${escapeHtml(id)}</span>
          </div>
          <div class="ex-header-right">
            ${statusGroupHtml}
            ${diffPillHtml}
            ${buildOriginFlagsHtml(raw)}
            <div class="ex-actions">
              <button
                type="button"
                class="quiet-icon-action"
                data-copy-id="${escapeHtml(id)}"
                title="Copy exercise ID (${escapeHtml(id)})"
                aria-label="Copy exercise ID"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </button>
              <button
                type="button"
                class="quiet-icon-action"
                data-copy-latex="${escapeHtml(rec.key)}"
                title="Copy displayed LaTeX text"
                aria-label="Copy displayed LaTeX text"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="16 18 22 12 16 6" />
                  <polyline points="8 6 2 12 8 18" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        <section class="ex-statement ${canFloatFigure ? "has-float-fig" : ""}" aria-label="Statement">
          ${buildBilingualColumnsHtml(raw.statement_en, raw.statement_fr, {
            synEn: raw.statement_is_synthetic_en,
            synFr: raw.statement_is_synthetic_fr,
            allowTranslation: state.showStatementTranslations,
          })}
          ${floatFigureHtml}
        </section>

        ${subqHtml}
        ${figuresHtml}

        <section class="ex-section" aria-label="Hints and solution">
          <div class="solution-toggle-row">
            <div class="solution-actions-left">
              <button
                type="button"
                class="solution-toggle-btn"
                data-toggle-solution="${escapeHtml(rec.key)}"
                aria-expanded="${isSolOpen ? "true" : "false"}"
                aria-controls="${solId}"
              >
                <span>${isSolOpen ? (isFrUi ? "Masquer la solution" : "Hide solution") : (isFrUi ? "Afficher la solution" : "Show solution")}</span>
                <svg class="solution-chevron" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              ${hintsToggleHtml}
            </div>
          </div>

          ${hintsPanelHtml}

          <div id="${solId}" class="solution-body" ${isSolOpen ? "" : "hidden"}>
            ${buildBilingualColumnsHtml(raw.solution_en, raw.solution_fr, {
              synEn: raw.solution_is_synthetic_en,
              synFr: raw.solution_is_synthetic_fr,
              allowTranslation: state.showSolutionTranslations,
            })}
          </div>
        </section>
      </article>
    `;
  }

  function buildPdfExerciseHtml(rec, displayNum) {
    const raw = rec.raw;
    const id = typeof raw.exercise_id === "string" ? raw.exercise_id : `(index ${rec.indexInFile})`;
    const safeDomId = `${rec.fileId.replace(/[^a-zA-Z0-9_-]/g, "_")}-${rec.indexInFile}`;

    // Side-by-side Question | Solution in PDF when layout permits (1-col, single language, solutions shown)
    // and both sides are compact enough to sit comfortably side-by-side.
    const activeLang = state.langMode === "fr" ? "fr" : "en";
    const stmtPrimary =
      (activeLang === "fr" ? raw.statement_fr : raw.statement_en) ||
      raw.statement_en ||
      raw.statement_fr ||
      "";
    const solPrimary =
      (activeLang === "fr" ? raw.solution_fr : raw.solution_en) ||
      raw.solution_en ||
      raw.solution_fr ||
      "";
    const subqArr = Array.isArray(raw.sub_questions) ? raw.sub_questions : [];
    const subqTextLen = subqArr.reduce((acc, sq) => {
      if (!isPlainObject(sq)) return acc;
      const t = (activeLang === "fr" ? sq.statement_fr : sq.statement_en) || sq.statement_en || sq.statement_fr || "";
      return acc + t.length;
    }, 0);
    const figCount = Array.isArray(raw.figures) ? raw.figures.length : 0;
    const stmtDisplayEqs = (stmtPrimary.match(/\$\$|\\\[/g) || []).length;
    const solDisplayEqs = (solPrimary.match(/\$\$|\\\[/g) || []).length;

    const canSideBySideSolution =
      state.pdfShowSolutions &&
      state.pdfColumns === 1 &&
      state.langMode !== "both" &&
      figCount <= 1 &&
      subqArr.length <= 2 &&
      stmtPrimary.length + subqTextLen <= 520 &&
      solPrimary.length <= 620 &&
      stmtDisplayEqs <= 2 &&
      solDisplayEqs <= 3;

    let subqHtml = "";
    if (subqArr.length > 0) {
      const items = subqArr
        .map((sq) => {
          if (!isPlainObject(sq)) return "";
          return `
            <li class="subq-item">
              ${buildBilingualColumnsHtml(sq.statement_en, sq.statement_fr, {
                hideHeaders: true,
                label: sq.label || "•",
                synEn: raw.statement_is_synthetic_en,
                synFr: raw.statement_is_synthetic_fr,
                allowTranslation: state.showStatementTranslations,
              })}
            </li>
          `;
        })
        .join("");
      subqHtml = `
        <section class="ex-section" aria-label="Sub-questions">
          <ol class="subq-list">${items}</ol>
        </section>
      `;
    }

    let floatFigureHtml = "";
    let figuresHtml = "";
    const canFloatFigure =
      !canSideBySideSolution &&
      state.langMode !== "both" &&
      state.pdfColumns !== 2 &&
      Array.isArray(raw.figures) &&
      raw.figures.length === 1 &&
      isPlainObject(raw.figures[0]) &&
      typeof raw.figures[0].data_uri === "string" &&
      JPEG_DATA_URI_RE.test(raw.figures[0].data_uri);

    if (canFloatFigure) {
      const fig = raw.figures[0];
      const label = typeof fig.label === "string" ? fig.label : "Figure 1";
      floatFigureHtml = `
        <figure class="figure-card figure-float-right">
          <button
            type="button"
            class="figure-btn"
            data-open-figure="${escapeHtml(rec.key)}"
            data-figure-index="0"
            aria-label="Enlarge ${escapeHtml(label)}"
          >
            <img src="${fig.data_uri}" alt="${escapeHtml(label)}" />
          </button>
          <figcaption class="figure-caption">
            <span>${escapeHtml(label)}</span>
          </figcaption>
        </figure>
      `;
    } else if (Array.isArray(raw.figures) && raw.figures.length > 0) {
      const figs = raw.figures
        .map((fig, fIdx) => {
          if (!isPlainObject(fig)) return "";
          const label = typeof fig.label === "string" ? fig.label : `Figure ${fIdx + 1}`;
          const validUri = typeof fig.data_uri === "string" && JPEG_DATA_URI_RE.test(fig.data_uri);
          if (!validUri) {
            return `<figure class="figure-card"><div class="figure-invalid">Invalid image: ${escapeHtml(label)}</div></figure>`;
          }
          return `
            <figure class="figure-card">
              <button
                type="button"
                class="figure-btn"
                data-open-figure="${escapeHtml(rec.key)}"
                data-figure-index="${fIdx}"
                aria-label="Enlarge ${escapeHtml(label)}"
              >
                <img src="${fig.data_uri}" alt="${escapeHtml(label)}" />
              </button>
              <figcaption class="figure-caption">
                <span>${escapeHtml(label)}</span>
              </figcaption>
            </figure>
          `;
        })
        .join("");
      figuresHtml = `
        <section class="ex-section" aria-label="Figures">
          <div class="figures-grid">${figs}</div>
        </section>
      `;
    }

    const metaParts = [];
    if (state.pdfShowMeta) {
      metaParts.push(`<code>${escapeHtml(id)}</code>`);
      if (raw.best_matching_chapter) {
        metaParts.push(escapeHtml(raw.best_matching_chapter));
      }
    }
    const originFlags = buildOriginFlagsHtml(raw);
    if (originFlags) {
      metaParts.push(originFlags);
    }

    const metaHtml =
      metaParts.length > 0
        ? `<span class="pdf-ex-meta">${metaParts.join(' <span aria-hidden="true">·</span> ')}</span>`
        : "";

    const exHeading = state.langMode === "fr" ? `Exercice ${displayNum}` : `Exercise ${displayNum}`;
    const solHeading = state.langMode === "fr" ? "Corrigé" : "Solution";
    const pdfProvenanceTag = buildProvenanceTagHtml(raw);
    const pdfDiffPill = buildDifficultyPillHtml(raw);

    const isHintsOpen = state.pdfPrintHints && state.openHints.has(rec.key);
    const theorems = Array.isArray(raw.recommended_theorems)
      ? raw.recommended_theorems.filter((id) => typeof id === "string" && id.trim().length > 0)
      : [];
    let pdfHintsHtml = "";
    if (theorems.length > 0 && isHintsOpen) {
      const thUi = getTheoremUiStrings(theorems.length);
      const hintCards = theorems
        .map((thId) => {
          const th = state.theoremsById.get(thId);
          if (!th) {
            return `
              <article class="hint-theorem-item" data-theorem-id="${escapeHtml(thId)}">
                <div class="hint-theorem-head">
                  <strong class="hint-theorem-title">${escapeHtml(thId)}</strong>
                </div>
              </article>
            `;
          }
          const showEn = state.langMode !== "fr";
          const showFr = state.langMode === "fr" || state.langMode === "both";
          const isBoth = state.langMode === "both";
          const titleText =
            state.langMode === "fr"
              ? th.name_fr || th.name_en
              : isBoth && th.name_fr && th.name_fr !== th.name_en
                ? `${th.name_en} / ${th.name_fr}`
                : th.name_en || th.name_fr;
          const renderEntry = (textEn, textFr) => {
            const blocks = [];
            const enContent = textEn || (state.langMode === "en" ? textFr : "");
            const frContent = textFr || (state.langMode === "fr" ? textEn : "");
            if (showEn && enContent) {
              const inner = `<div class="hint-text math-prose" lang="en">${renderMathText(enContent)}</div>`;
              blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">EN</span>${inner}</div>` : inner);
            }
            if (showFr && frContent) {
              const inner = `<div class="hint-text math-prose" lang="fr">${renderMathText(frContent)}</div>`;
              blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">FR</span>${inner}</div>` : inner);
            }
            return blocks;
          };
          const defBlocks = renderEntry(th.definition_en, th.definition_fr);
          const formulaBlocks = renderEntry(th.formula_en || th.formula, th.formula_fr || th.formula);
          const hintBlocks = renderEntry(th.general_hint_en, th.general_hint_fr);
          return `
            <article class="hint-theorem-item" data-theorem-id="${escapeHtml(th.id)}">
              <div class="hint-theorem-head">
                <div class="hint-theorem-title-wrap">
                  <strong class="hint-theorem-title">${escapeHtml(titleText)}</strong>
                </div>
              </div>
              ${defBlocks.length > 0 ? `<div class="hint-block"><span class="hint-block-tag">${escapeHtml(thUi.defTag)}</span><div class="hint-block-body">${defBlocks.join("")}</div></div>` : ""}
              ${formulaBlocks.length > 0 ? `<div class="hint-block"><span class="hint-block-tag">${escapeHtml(thUi.formulaTag)}</span><div class="hint-block-body">${formulaBlocks.join("")}</div></div>` : ""}
              ${hintBlocks.length > 0 ? `<div class="hint-block is-strategy"><span class="hint-block-tag">${escapeHtml(thUi.hintTag)}</span><div class="hint-block-body">${hintBlocks.join("")}</div></div>` : ""}
            </article>
          `;
        })
        .join("");
      pdfHintsHtml = `
        <div class="hints-panel">
          <div class="hints-panel-label">${escapeHtml(thUi.panelLabel)}</div>
          <div class="hints-cards">${hintCards}</div>
        </div>
      `;
    }

    const questionBlockHtml = `
      <section class="ex-statement ${canFloatFigure ? "has-float-fig" : ""}" aria-label="Statement">
        ${buildBilingualColumnsHtml(raw.statement_en, raw.statement_fr, {
          synEn: raw.statement_is_synthetic_en,
          synFr: raw.statement_is_synthetic_fr,
          allowTranslation: state.showStatementTranslations,
        })}
        ${floatFigureHtml}
      </section>
      ${subqHtml}
      ${figuresHtml}
      ${pdfHintsHtml}
    `;

    const solutionBlockHtml = `
      <section class="ex-section pdf-solution-section" aria-label="Solution">
        <div class="solution-body">
          <h4 class="pdf-sol-heading">${solHeading}</h4>
          ${buildBilingualColumnsHtml(raw.solution_en, raw.solution_fr, {
            synEn: raw.solution_is_synthetic_en,
            synFr: raw.solution_is_synthetic_fr,
            allowTranslation: state.showSolutionTranslations,
          })}
        </div>
      </section>
    `;

    const bodyHtml = canSideBySideSolution
      ? `<div class="pdf-ex-split"><div class="pdf-ex-question-col">${questionBlockHtml}</div>${solutionBlockHtml}</div>`
      : `${questionBlockHtml}${solutionBlockHtml}`;

    return `
      <article class="exercise-card ${canSideBySideSolution ? "is-pdf-split" : ""}" data-record-key="${escapeHtml(rec.key)}" id="ex-${safeDomId}">
        <header class="pdf-ex-head">
          <div class="pdf-ex-head-left">
            <h3 class="pdf-ex-num">${exHeading}</h3>
            ${pdfProvenanceTag}
            ${pdfDiffPill}
          </div>
          ${metaHtml}
        </header>
        ${bodyHtml}
      </article>
    `;
  }

  function buildPdfSheetHeaderInnerHtml(totalCount) {
    const selectedFile = getSelectedFile();
    const scopeLabel = selectedFile
      ? selectedFile.fileName
      : state.files.length > 1
        ? `${state.files.length} files`
        : state.files.length === 1
          ? state.files[0].fileName
          : "Exercise library";

    const singleSelectedChapter =
      state.chapterFilterTouched && state.selectedChapters.size === 1
        ? Array.from(state.selectedChapters)[0]
        : "";

    const titleText = singleSelectedChapter
      ? singleSelectedChapter
      : selectedFile
        ? selectedFile.title
        : state.manifestTitle || "Bilingual Mathematics Exercises";

    const langLabels = {
      en: "English",
      both: "Bilingual EN / FR",
      fr: "Français",
    };

    const transParts = [];
    if (!state.showStatementTranslations && !state.showSolutionTranslations) {
      transParts.push("Originals only");
    } else if (!state.showStatementTranslations) {
      transParts.push("Original statements");
    } else if (!state.showSolutionTranslations) {
      transParts.push("Original solutions");
    }

    const dateStr = new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "2-digit",
      year: "numeric",
    }).format(new Date());

    const metaItems = [
      `${totalCount} exercise${totalCount !== 1 ? "s" : ""}`,
      langLabels[state.langMode] || "English",
      ...transParts,
      state.pdfShowSolutions ? "With solutions" : "Without solutions",
      dateStr,
    ];

    return {
      scopeLabel,
      html: `
        <p class="pdf-sheet-kicker">${escapeHtml(scopeLabel)}</p>
        <h1 class="pdf-sheet-title">${escapeHtml(titleText)}</h1>
        <p class="pdf-sheet-meta">${metaItems.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span aria-hidden="true">·</span>')}</p>
      `,
    };
  }

  function renderPdfSheetHeader(totalCount) {
    if (!el.pdfSheetHeader) return;
    if (!state.pdfMode) {
      el.pdfSheetHeader.hidden = true;
      return;
    }

    const { scopeLabel, html } = buildPdfSheetHeaderInnerHtml(totalCount);
    el.pdfSheetHeader.innerHTML = html;
    el.pdfSheetHeader.hidden = false;

    if (el.pdfDocMeta) {
      el.pdfDocMeta.textContent = `${scopeLabel} · ${totalCount} ex.`;
    }
  }

  function groupRecordsByBiofChapter(records) {
    const groupsMap = new Map();
    for (const rec of records) {
      const rawCh = rec.raw && typeof rec.raw.best_matching_chapter === "string"
        ? rec.raw.best_matching_chapter.trim()
        : "";
      const chapter = rawCh || (state.langMode === "fr" ? "Autre / Non classé" : "Other / Uncategorized");
      if (!groupsMap.has(chapter)) {
        groupsMap.set(chapter, {
          chapter,
          order: BIOF_CHAPTER_INDEX.has(chapter) ? BIOF_CHAPTER_INDEX.get(chapter) : 9999,
          records: [],
        });
      }
      groupsMap.get(chapter).records.push(rec);
    }
    return Array.from(groupsMap.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.chapter.localeCompare(b.chapter, "fr");
    });
  }

  function buildPdfTocInnerHtml(groups, totalCount) {
    const isFr = state.langMode === "fr";
    const heading = isFr ? "Table des matières" : "Table of Contents";
    const subText = isFr
      ? `${groups.length} chapitre${groups.length > 1 ? "s" : ""} BIOF · ${totalCount} ex.`
      : `${groups.length} BIOF chapter${groups.length > 1 ? "s" : ""} · ${totalCount} ex.`;

    let cursor = 1;
    const rows = groups
      .map((g, idx) => {
        const startNum = cursor;
        const endNum = cursor + g.records.length - 1;
        cursor += g.records.length;
        const rangeLabel = startNum === endNum ? `Ex. ${startNum}` : `Ex. ${startNum}–${endNum}`;
        const sectionId = `pdf-chapter-${idx + 1}`;
        const numLabel = String(idx + 1).padStart(2, "0");
        return `
          <li class="pdf-toc-item">
            <a href="#${sectionId}" class="pdf-toc-link">
              <span class="pdf-toc-num tabular-nums">${numLabel}</span>
              <span class="pdf-toc-name">${escapeHtml(g.chapter)}</span>
              <span class="pdf-toc-dots" aria-hidden="true"></span>
              <span class="pdf-toc-meta tabular-nums">${rangeLabel} (${g.records.length})</span>
            </a>
          </li>
        `;
      })
      .join("");

    return `
      <div class="pdf-toc-head">
        <h2 class="pdf-toc-title">${heading}</h2>
        <span class="pdf-toc-sub tabular-nums">${escapeHtml(subText)}</span>
      </div>
      <ol class="pdf-toc-list">${rows}</ol>
    `;
  }

  function renderPdfToc(groups, totalCount) {
    if (!el.pdfToc) return;
    if (!state.pdfMode || !state.pdfShowToc || groups.length === 0 || totalCount === 0) {
      el.pdfToc.hidden = true;
      el.pdfToc.innerHTML = "";
      return;
    }

    el.pdfToc.innerHTML = buildPdfTocInnerHtml(groups, totalCount);
    el.pdfToc.hidden = false;
  }

  function renderLatexNote() {
    if (!state.settings.renderKatex) {
      el.latexModeNote.textContent = "LaTeX: plain text";
    } else if (isKatexActive()) {
      el.latexModeNote.textContent = "LaTeX: KaTeX local";
    } else {
      el.latexModeNote.textContent = "LaTeX: offline fallback";
    }
  }

  function getEffectivePageSize(total) {
    if (state.pageSize === "all") return Math.max(1, total || 1);
    const n = Number(state.pageSize);
    return Number.isFinite(n) && n >= 1 ? Math.round(n) : PAGE_SIZE;
  }

  function getPaginationItems(current, totalPages) {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const items = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(totalPages - 1, current + 1);
    if (start > 2) items.push("...");
    for (let p = start; p <= end; p++) items.push(p);
    if (end < totalPages - 1) items.push("...");
    items.push(totalPages);
    return items;
  }

  function renderPaginationBar(total, totalPages, startIdx, sliceLen) {
    if (!el.pagination) return;
    if (el.resultsPageSize) {
      const targetVal = String(state.pageSize);
      if (el.resultsPageSize.value !== targetVal) el.resultsPageSize.value = targetVal;
    }

    if (total === 0 || state.pdfMode) {
      el.pagination.hidden = true;
      if (el.resultsRange) el.resultsRange.hidden = true;
      return;
    }

    const from = startIdx + 1;
    const to = startIdx + sliceLen;
    if (el.resultsRange) {
      if (totalPages > 1) {
        el.resultsRange.textContent = `${from}–${to} / ${total}`;
        el.resultsRange.hidden = false;
      } else {
        el.resultsRange.hidden = true;
      }
    }

    if (totalPages <= 1) {
      el.pagination.hidden = true;
      return;
    }

    el.pagination.hidden = false;
    if (el.paginationSummary) {
      el.paginationSummary.textContent = `${from}–${to} / ${total}`;
    }
    if (el.btnFirstPage) el.btnFirstPage.disabled = state.currentPage <= 1;
    if (el.btnPrevPage) el.btnPrevPage.disabled = state.currentPage <= 1;
    if (el.btnNextPage) el.btnNextPage.disabled = state.currentPage >= totalPages;
    if (el.btnLastPage) el.btnLastPage.disabled = state.currentPage >= totalPages;

    if (el.paginationPages) {
      const items = getPaginationItems(state.currentPage, totalPages);
      el.paginationPages.innerHTML = items
        .map((it) => {
          if (it === "...") {
            return `<span class="page-ellipsis" aria-hidden="true">…</span>`;
          }
          const isActive = it === state.currentPage;
          return `<button type="button" class="page-btn${isActive ? " is-active" : ""}" data-page-num="${it}" ${
            isActive ? 'aria-current="page"' : ""
          } aria-label="Page ${it}">${it}</button>`;
        })
        .join("");
    }

    if (el.paginationJumpInput) {
      el.paginationJumpInput.max = String(totalPages);
      el.paginationJumpInput.value = String(state.currentPage);
    }
    if (el.paginationJumpMax) {
      el.paginationJumpMax.textContent = `/ ${totalPages}`;
    }
  }

  function renderResults() {
    renderLatexNote();

    const filtered = getFilteredRecords();
    const total = filtered.length;
    const perPage = getEffectivePageSize(total);
    const totalPages = state.pageSize === "all" ? 1 : Math.max(1, Math.ceil(total / perPage));
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    const start = (state.currentPage - 1) * perPage;
    const slice = state.pdfMode || state.pageSize === "all" ? filtered : filtered.slice(start, start + perPage);

    renderPdfSheetHeader(total);

    const selectedFile = getSelectedFile();
    const trimmedQ = state.searchQuery.trim();
    const qNote = trimmedQ ? ` · "${trimmedQ.length > 32 ? trimmedQ.slice(0, 31) + "…" : trimmedQ}"` : "";
    if (total === 0) {
      el.resultsCount.textContent = `0 exercises shown${qNote}`;
    } else if (selectedFile) {
      el.resultsCount.textContent = `${total} exercise${total !== 1 ? "s" : ""} in ${selectedFile.fileName}${qNote}`;
    } else {
      el.resultsCount.textContent = `${total} exercise${total !== 1 ? "s" : ""} shown${qNote}`;
    }

    const allOpen =
      slice.length > 0 && slice.every((rec) => state.openSolutions.has(rec.key));
    el.btnToggleAllSolutions.textContent = allOpen ? "Hide all solutions" : "Show all solutions";
    el.btnToggleAllSolutions.disabled = slice.length === 0;

    if (total === 0) {
      el.exercisesList.innerHTML = "";
      renderPaginationBar(0, 1, 0, 0);
      if (el.pdfToc) {
        el.pdfToc.hidden = true;
        el.pdfToc.innerHTML = "";
      }

      if (state.isLoading) {
        el.emptyState.hidden = true;
        return;
      }

      el.emptyState.hidden = false;
      if (state.files.length === 0) {
        if (state.blockedByProtocol || state.fetchNetworkFailed) {
          el.emptyTitle.textContent = "Local loading blocked by the browser";
          el.emptyDescription.textContent = `The file:// protocol prevents fetch() from reading ${state.settings.manifestPath}. Start a local HTTP server in this folder and reload.`;
          el.emptyCommand.hidden = false;
        } else {
          el.emptyTitle.textContent = "Could not load manifest";
          el.emptyDescription.textContent = state.manifestError
            ? `${state.manifestError} Check the manifest path in Settings and ensure listed JSON files exist.`
            : `No exercise files were found in ${state.settings.manifestPath}.`;
          el.emptyCommand.hidden = false;
        }
        el.btnEmptyReset.hidden = true;
      } else {
        el.emptyTitle.textContent = "No exercises match the active filters";
        el.emptyDescription.textContent =
          "Try adjusting your search query or resetting the selected filters.";
        el.emptyCommand.hidden = true;
        el.btnEmptyReset.hidden = false;
      }
      return;
    }

    el.emptyState.hidden = true;
    if (state.pdfMode) {
      if (state.pdfShowToc) {
        const groups = groupRecordsByBiofChapter(slice);
        renderPdfToc(groups, total);
        let displayNum = 1;
        const parts = [];
        groups.forEach((g, idx) => {
          const numLabel = String(idx + 1).padStart(2, "0");
          const countLabel = `${g.records.length} ex.`;
          parts.push(`
            <div class="pdf-chapter-heading" id="pdf-chapter-${idx + 1}">
              <div class="pdf-chapter-heading-main">
                <span class="pdf-chapter-num tabular-nums">${numLabel}</span>
                <h2 class="pdf-chapter-title">${escapeHtml(g.chapter)}</h2>
              </div>
              <span class="pdf-chapter-count tabular-nums">${escapeHtml(countLabel)}</span>
            </div>
          `);
          for (const rec of g.records) {
            parts.push(buildPdfExerciseHtml(rec, displayNum));
            displayNum += 1;
          }
        });
        el.exercisesList.innerHTML = parts.join("");
      } else {
        renderPdfToc([], 0);
        el.exercisesList.innerHTML = slice.map((rec, i) => buildPdfExerciseHtml(rec, i + 1)).join("");
      }
      renderPaginationBar(total, 1, 0, slice.length);
    } else {
      renderPdfToc([], 0);
      el.exercisesList.innerHTML = slice.map(buildExerciseCardHtml).join("");
      renderPaginationBar(total, totalPages, start, slice.length);
    }
  }

  /* Sidebar Drawer (mobile) & Collapse Toggle (desktop) */
  const mobileMediaQuery = window.matchMedia ? window.matchMedia("(max-width: 820px)") : null;

  function isMobileViewport() {
    return mobileMediaQuery ? mobileMediaQuery.matches : window.innerWidth <= 820;
  }

  function syncSidebarState() {
    if (isMobileViewport()) {
      const isOpen = el.sidebar.classList.contains("is-open");
      el.btnSidebarToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    } else {
      document.body.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
      el.btnSidebarToggle.setAttribute("aria-expanded", state.sidebarCollapsed ? "false" : "true");
      el.sidebar.classList.remove("is-open");
      el.sidebarBackdrop.hidden = true;
    }
  }

  function toggleSidebar() {
    if (isMobileViewport()) {
      if (el.sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    } else {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      savePrefs();
      syncSidebarState();
    }
  }

  function openMobileSidebar() {
    el.sidebar.classList.add("is-open");
    el.sidebarBackdrop.hidden = false;
    el.btnSidebarToggle.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove("is-open");
    el.sidebarBackdrop.hidden = true;
    if (isMobileViewport()) {
      el.btnSidebarToggle.setAttribute("aria-expanded", "false");
    } else {
      syncSidebarState();
    }
  }

  /* Dialog Helpers */
  function openDialog(dialog) {
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  function openSettingsDialog() {
    el.settingManifestPath.value = state.settings.manifestPath;
    el.settingRenderKatex.checked = state.settings.renderKatex;
    if (el.settingPrintClassic) {
      el.settingPrintClassic.checked = state.pdfPalette === "print-classic";
    }
    openDialog(el.settingsDialog);
  }

  function openLightbox(recordKey, figIndex) {
    const rec = getAllRecords().find((r) => r.key === recordKey);
    if (!rec || !Array.isArray(rec.raw.figures)) return;
    const fig = rec.raw.figures[figIndex];
    if (!fig || !JPEG_DATA_URI_RE.test(fig.data_uri || "")) return;

    el.lightboxCaption.textContent = fig.label || "Figure";
    el.lightboxImg.src = fig.data_uri;
    el.lightboxImg.alt = fig.label || "Figure";
    el.lightboxMeta.textContent = `${rec.fileName} · ${rec.raw.exercise_id || ""} · ${fig.width} × ${fig.height} px`;
    openDialog(el.lightboxDialog);
  }

  function buildCopyLatexPayload(rec) {
    const raw = rec.raw;
    const stmtLangs = resolveLanguagesForSection({
      synEn: raw.statement_is_synthetic_en,
      synFr: raw.statement_is_synthetic_fr,
      allowTranslation: state.showStatementTranslations,
    }).langs;
    const solLangs = resolveLanguagesForSection({
      synEn: raw.solution_is_synthetic_en,
      synFr: raw.solution_is_synthetic_fr,
      allowTranslation: state.showSolutionTranslations,
    }).langs;

    const lines = [`% ${rec.fileName} — ${raw.exercise_id || ""}`];
    if (stmtLangs.includes("en")) {
      lines.push("", "## Statement (EN)", raw.statement_en || "");
    }
    if (stmtLangs.includes("fr")) {
      lines.push("", "## Énoncé (FR)", raw.statement_fr || "");
    }
    if (Array.isArray(raw.sub_questions) && raw.sub_questions.length > 0) {
      lines.push("", "## Sub-questions");
      for (const sq of raw.sub_questions) {
        if (!isPlainObject(sq)) continue;
        if (stmtLangs.includes("en")) {
          lines.push(`${sq.label} [EN] ${sq.statement_en || ""}`);
        }
        if (stmtLangs.includes("fr")) {
          lines.push(`${sq.label} [FR] ${sq.statement_fr || ""}`);
        }
      }
    }
    if (solLangs.includes("en")) {
      lines.push("", "## Solution (EN)", raw.solution_en || "");
    }
    if (solLangs.includes("fr")) {
      lines.push("", "## Solution (FR)", raw.solution_fr || "");
    }
    return lines.join("\n").trim();
  }

  function resetFilters() {
    state.searchQuery = "";
    state.selectedChapters = new Set(state.allChapters.map((c) => c.id));
    state.chapterFilterTouched = false;
    state.chapterSearchQuery = "";
    state.selectedProvenances = new Set(state.allProvenances.map((p) => p.id));
    state.provenanceFilterTouched = false;
    state.provenanceSearchQuery = "";
    state.filterDifficultyMin = "";
    state.filterDifficultyMax = "";
    state.selectedConcepts = new Set(state.allConcepts.map((c) => c.id));
    state.conceptFilterTouched = false;
    state.conceptSearchQuery = "";
    state.filterOriginalLang = "";
    state.filterAuthenticity = "";
    state.filterStmtEnOrigin = "";
    state.filterStmtFrOrigin = "";
    state.filterSolEnOrigin = "";
    state.filterSolFrOrigin = "";
    state.filterContent = "";
    state.filterStatuses.clear();
    state.currentPage = 1;
    el.searchInput.value = "";
    if (el.filterChapterSearch) el.filterChapterSearch.value = "";
    if (el.filterProvenanceSearch) el.filterProvenanceSearch.value = "";
    if (el.filterConceptSearch) el.filterConceptSearch.value = "";
    if (el.filterDifficultyMin) el.filterDifficultyMin.value = "";
    if (el.filterDifficultyMax) el.filterDifficultyMax.value = "";
    if (el.filterOriginalLang) el.filterOriginalLang.value = "";
    el.filterAuthenticity.value = "";
    if (el.filterStmtEnOrigin) el.filterStmtEnOrigin.value = "";
    if (el.filterStmtFrOrigin) el.filterStmtFrOrigin.value = "";
    if (el.filterSolEnOrigin) el.filterSolEnOrigin.value = "";
    if (el.filterSolFrOrigin) el.filterSolFrOrigin.value = "";
    if (el.filterContent) el.filterContent.value = "";
    syncSearchUi();
    syncOriginsPanelBadge();
    syncProgressPanel();
    renderChapterMultiSelect();
    renderProvenanceMultiSelect();
    renderAll();
  }

  function moveFocus(delta) {
    const filtered = getFilteredRecords();
    const perPage = getEffectivePageSize(filtered.length);
    const start = (state.currentPage - 1) * perPage;
    const slice = state.pageSize === "all" ? filtered : filtered.slice(start, start + perPage);
    if (slice.length === 0) return;

    let idx = slice.findIndex((r) => r.key === state.focusedRecordKey);
    if (idx === -1) {
      idx = delta > 0 ? 0 : slice.length - 1;
    } else {
      idx = Math.min(slice.length - 1, Math.max(0, idx + delta));
    }

    const next = slice[idx];
    state.focusedRecordKey = next.key;
    document.querySelectorAll(".exercise-card.is-focused").forEach((n) => n.classList.remove("is-focused"));
    const card = document.querySelector(`[data-record-key="${CSS.escape(next.key)}"]`);
    if (card) {
      card.classList.add("is-focused");
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  /* Event Bindings */
  function bindEvents() {
    el.brandLink.addEventListener("click", (e) => {
      e.preventDefault();
      state.selectedFileId = "";
      resetFilters();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    if (el.fileJumpSelect) {
      el.fileJumpSelect.addEventListener("change", () => {
        state.selectedFileId = el.fileJumpSelect.value;
        state.currentPage = 1;
        renderAll();
        scrollToResultsTop();
      });
    }

    el.btnReload.addEventListener("click", loadFromManifest);
    el.btnEmptyRetry.addEventListener("click", loadFromManifest);
    el.btnEmptyReset.addEventListener("click", resetFilters);
    el.btnResetFilters.addEventListener("click", resetFilters);

    el.btnTheme.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark", { fromUserToggle: true });
    });

    el.btnSettings.addEventListener("click", openSettingsDialog);
    el.btnSidebarToggle.addEventListener("click", toggleSidebar);
    el.btnSidebarClose.addEventListener("click", closeMobileSidebar);
    el.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    if (mobileMediaQuery) {
      const onViewportChange = () => syncSidebarState();
      if (typeof mobileMediaQuery.addEventListener === "function") {
        mobileMediaQuery.addEventListener("change", onViewportChange);
      } else if (typeof mobileMediaQuery.addListener === "function") {
        mobileMediaQuery.addListener(onViewportChange);
      }
    }

    el.btnSettingsDefaults.addEventListener("click", () => {
      el.settingManifestPath.value = DEFAULT_SETTINGS.manifestPath;
      el.settingRenderKatex.checked = DEFAULT_SETTINGS.renderKatex;
      if (el.settingPrintClassic) el.settingPrintClassic.checked = false;
    });

    el.settingsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const nextManifest = normalizeManifestPath(el.settingManifestPath.value);
      const nextKatex = el.settingRenderKatex.checked;
      const needReload =
        nextManifest !== state.settings.manifestPath || nextKatex !== state.settings.renderKatex;

      state.settings = {
        manifestPath: nextManifest,
        renderKatex: nextKatex,
      };
      saveSettings();

      if (el.settingPrintClassic) {
        const wantPrintClassic = el.settingPrintClassic.checked;
        if (wantPrintClassic) {
          state.pdfPalette = "print-classic";
          state.pdfPrintColor = "bw";
          if (!state.pdfMode) state.pdfStyleOutside = true;
        } else if (state.pdfPalette === "print-classic") {
          state.pdfPalette = "classic";
        }
        savePrefs();
        syncLanguageAndPdfControls();
      }

      closeDialog(el.settingsDialog);
      if (needReload) {
        loadFromManifest();
      } else {
        showToast(
          state.pdfPalette === "print-classic" ? "Print Classic mode enabled" : "Settings updated"
        );
      }
    });

    document.addEventListener("click", (e) => {
      const closeTarget = e.target.closest("[data-close-dialog]");
      if (closeTarget) {
        const dlg = document.getElementById(closeTarget.getAttribute("data-close-dialog"));
        if (dlg) closeDialog(dlg);
        return;
      }

      const copyBtn = e.target.closest("[data-copy-text]");
      if (copyBtn) {
        copyText(copyBtn.getAttribute("data-copy-text"), "Command copied");
        return;
      }

      const fileBtn = e.target.closest("[data-select-file]");
      if (fileBtn) {
        state.selectedFileId = fileBtn.getAttribute("data-select-file") || "";
        state.currentPage = 1;
        renderAll();
        closeMobileSidebar();
        scrollToResultsTop();
        return;
      }

      const toggleSolBtn = e.target.closest("[data-toggle-solution]");
      if (toggleSolBtn) {
        const key = toggleSolBtn.getAttribute("data-toggle-solution");
        const isOpen = state.openSolutions.has(key);
        if (isOpen) {
          state.openSolutions.delete(key);
        } else {
          state.openSolutions.add(key);
        }
        const solPanel = document.getElementById(toggleSolBtn.getAttribute("aria-controls"));
        if (solPanel) solPanel.hidden = isOpen;
        toggleSolBtn.setAttribute("aria-expanded", isOpen ? "false" : "true");
        const labelSpan = toggleSolBtn.querySelector("span");
        if (labelSpan) labelSpan.textContent = isOpen ? "Show solution" : "Hide solution";
        return;
      }

      const toggleHintsBtn = e.target.closest("[data-toggle-hints]");
      if (toggleHintsBtn) {
        const key = toggleHintsBtn.getAttribute("data-toggle-hints");
        const isOpen = state.openHints.has(key);
        if (isOpen) {
          state.openHints.delete(key);
        } else {
          state.openHints.add(key);
        }
        const hintsPanel = document.getElementById(toggleHintsBtn.getAttribute("aria-controls"));
        if (hintsPanel) hintsPanel.hidden = isOpen;
        toggleHintsBtn.setAttribute("aria-expanded", isOpen ? "false" : "true");
        const count =
          toggleHintsBtn.getAttribute("data-hints-count") ||
          (hintsPanel ? String(hintsPanel.querySelectorAll(".hint-theorem-item").length) : "0");
        const ui = getTheoremUiStrings(count);
        const labelSpan = toggleHintsBtn.querySelector("span");
        if (labelSpan) labelSpan.textContent = isOpen ? ui.toggleShow : ui.toggleHide;
        return;
      }

      const copyIdBtn = e.target.closest("[data-copy-id]");
      if (copyIdBtn) {
        copyText(copyIdBtn.getAttribute("data-copy-id"), "Exercise ID copied");
        return;
      }

      const copyLatexBtn = e.target.closest("[data-copy-latex]");
      if (copyLatexBtn) {
        const key = copyLatexBtn.getAttribute("data-copy-latex");
        const rec = getAllRecords().find((r) => r.key === key);
        if (rec) copyText(buildCopyLatexPayload(rec), "LaTeX copied");
        return;
      }

      const statusBtn = e.target.closest("[data-set-status]");
      if (statusBtn) {
        const exId = statusBtn.getAttribute("data-status-ex-id") || "";
        const nextSt = statusBtn.getAttribute("data-set-status") || "none";
        setExerciseStatus(exId, nextSt);
        return;
      }

      const figBtn = e.target.closest("[data-open-figure]");
      if (figBtn) {
        const key = figBtn.getAttribute("data-open-figure");
        const idx = Number.parseInt(figBtn.getAttribute("data-figure-index"), 10);
        openLightbox(key, idx);
      }
    });

    for (const dlg of [el.settingsDialog, el.lightboxDialog]) {
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg) closeDialog(dlg);
      });
    }

    el.searchInput.addEventListener("input", () => {
      state.searchQuery = el.searchInput.value;
      state.currentPage = 1;
      syncSearchUi();
      renderFileSelectors();
      renderResults();
    });

    el.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (state.searchTipsOpen) {
          state.searchTipsOpen = false;
          syncLanguageAndPdfControls();
        } else if (el.searchInput.value) {
          state.searchQuery = "";
          el.searchInput.value = "";
          state.currentPage = 1;
          syncSearchUi();
          renderFileSelectors();
          renderResults();
        } else {
          el.searchInput.blur();
        }
      }
    });

    if (el.btnClearSearch) {
      el.btnClearSearch.addEventListener("click", () => {
        state.searchQuery = "";
        el.searchInput.value = "";
        state.currentPage = 1;
        syncSearchUi();
        renderFileSelectors();
        renderResults();
        el.searchInput.focus();
      });
    }

    if (el.btnSearchTips) {
      el.btnSearchTips.addEventListener("click", (e) => {
        e.stopPropagation();
        state.searchTipsOpen = !state.searchTipsOpen;
        if (state.searchTipsOpen) state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
      });
    }

    for (const chip of el.searchTipChips) {
      chip.addEventListener("click", () => {
        const sample = chip.getAttribute("data-search-sample") || "";
        if (!sample) return;
        const cur = el.searchInput.value.trim();
        if (!cur) {
          el.searchInput.value = sample;
        } else if (!cur.includes(sample)) {
          el.searchInput.value = `${cur} ${sample}`;
        }
        state.searchQuery = el.searchInput.value;
        state.searchTipsOpen = false;
        state.currentPage = 1;
        syncSearchUi();
        syncLanguageAndPdfControls();
        renderFileSelectors();
        renderResults();
        el.searchInput.focus();
      });
    }

    if (el.btnFilterChapter) {
      el.btnFilterChapter.addEventListener("click", (e) => {
        e.stopPropagation();
        state.chapterMenuOpen = !state.chapterMenuOpen;
        if (state.chapterMenuOpen) {
          state.provenanceMenuOpen = false;
          state.conceptMenuOpen = false;
          renderProvenanceMultiSelect();
          renderConceptMultiSelect();
        }
        renderChapterMultiSelect();
        if (state.chapterMenuOpen) {
          window.requestAnimationFrame(() => {
            if (el.filterChapterMenu) el.filterChapterMenu.scrollIntoView({ block: "nearest", behavior: "smooth" });
            if (el.filterChapterSearch) el.filterChapterSearch.focus();
          });
        }
      });
    }

    if (el.filterChapterSearch) {
      el.filterChapterSearch.addEventListener("input", () => {
        state.chapterSearchQuery = el.filterChapterSearch.value;
        renderChapterMultiSelect();
      });
    }

    if (el.btnFilterProvenance) {
      el.btnFilterProvenance.addEventListener("click", (e) => {
        e.stopPropagation();
        state.provenanceMenuOpen = !state.provenanceMenuOpen;
        if (state.provenanceMenuOpen) {
          state.chapterMenuOpen = false;
          state.conceptMenuOpen = false;
          renderChapterMultiSelect();
          renderConceptMultiSelect();
        }
        renderProvenanceMultiSelect();
        if (state.provenanceMenuOpen) {
          window.requestAnimationFrame(() => {
            if (el.filterProvenanceMenu) el.filterProvenanceMenu.scrollIntoView({ block: "nearest", behavior: "smooth" });
            if (el.filterProvenanceSearch) el.filterProvenanceSearch.focus();
          });
        }
      });
    }

    if (el.filterProvenanceSearch) {
      el.filterProvenanceSearch.addEventListener("input", () => {
        state.provenanceSearchQuery = el.filterProvenanceSearch.value;
        renderProvenanceMultiSelect();
      });
    }

    if (el.btnFilterConcept) {
      el.btnFilterConcept.addEventListener("click", (e) => {
        e.stopPropagation();
        state.conceptMenuOpen = !state.conceptMenuOpen;
        if (state.conceptMenuOpen) {
          state.chapterMenuOpen = false;
          state.provenanceMenuOpen = false;
          renderChapterMultiSelect();
          renderProvenanceMultiSelect();
        }
        renderConceptMultiSelect();
        if (state.conceptMenuOpen) {
          window.requestAnimationFrame(() => {
            if (el.filterConceptMenu) el.filterConceptMenu.scrollIntoView({ block: "nearest", behavior: "smooth" });
            if (el.filterConceptSearch) el.filterConceptSearch.focus();
          });
        }
      });
    }

    if (el.filterConceptSearch) {
      el.filterConceptSearch.addEventListener("input", () => {
        state.conceptSearchQuery = el.filterConceptSearch.value;
        renderConceptMultiSelect();
      });
    }

    const handleBulkMsAction = (targetKey, action) => {
      const isChapter = targetKey === "chapter";
      const isProvenance = targetKey === "provenance";
      const items = isChapter
        ? state.allChapters
        : isProvenance
          ? state.allProvenances
          : state.allConcepts;
      const selectedSet = isChapter
        ? state.selectedChapters
        : isProvenance
          ? state.selectedProvenances
          : state.selectedConcepts;
      const q = normalizeSearchText(
        isChapter
          ? state.chapterSearchQuery
          : isProvenance
            ? state.provenanceSearchQuery
            : state.conceptSearchQuery
      );
      const getLabel = isChapter || isProvenance ? (id) => id : (id) => getTheoremTitle(id);
      const targets = q
        ? items.filter((it) => normalizeSearchText(`${getLabel(it.id)} ${it.id}`).includes(q))
        : items;

      for (const it of targets) {
        if (action === "all") selectedSet.add(it.id);
        else selectedSet.delete(it.id);
      }

      if (isChapter) {
        state.chapterFilterTouched = selectedSet.size < items.length;
        renderChapterMultiSelect();
      } else if (isProvenance) {
        state.provenanceFilterTouched = selectedSet.size < items.length;
        renderProvenanceMultiSelect();
      } else {
        state.conceptFilterTouched = selectedSet.size < items.length;
        renderConceptMultiSelect();
      }
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    };

    for (const btn of [
      el.btnMsChapterAll,
      el.btnMsChapterNone,
      el.btnMsProvenanceAll,
      el.btnMsProvenanceNone,
      el.btnMsConceptAll,
      el.btnMsConceptNone,
    ]) {
      if (!btn) continue;
      btn.addEventListener("click", () => {
        handleBulkMsAction(btn.getAttribute("data-ms-target"), btn.getAttribute("data-ms-action"));
      });
    }

    const handleMsListChange = (e) => {
      const cb = e.target.closest('input[type="checkbox"][data-ms-item]');
      if (!cb) return;
      const targetKey = cb.getAttribute("data-ms-target");
      const itemId = cb.getAttribute("data-ms-item");
      const isChapter = targetKey === "chapter";
      const isProvenance = targetKey === "provenance";
      const items = isChapter
        ? state.allChapters
        : isProvenance
          ? state.allProvenances
          : state.allConcepts;
      const selectedSet = isChapter
        ? state.selectedChapters
        : isProvenance
          ? state.selectedProvenances
          : state.selectedConcepts;

      if (cb.checked) selectedSet.add(itemId);
      else selectedSet.delete(itemId);

      if (isChapter) {
        state.chapterFilterTouched = selectedSet.size < items.length;
        renderChapterMultiSelect();
      } else if (isProvenance) {
        state.provenanceFilterTouched = selectedSet.size < items.length;
        renderProvenanceMultiSelect();
      } else {
        state.conceptFilterTouched = selectedSet.size < items.length;
        renderConceptMultiSelect();
      }
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    };

    if (el.filterChapterList) el.filterChapterList.addEventListener("change", handleMsListChange);
    if (el.filterProvenanceList) el.filterProvenanceList.addEventListener("change", handleMsListChange);
    if (el.filterConceptList) el.filterConceptList.addEventListener("change", handleMsListChange);

    const onDiffInput = () => {
      state.filterDifficultyMin = el.filterDifficultyMin ? el.filterDifficultyMin.value : "";
      state.filterDifficultyMax = el.filterDifficultyMax ? el.filterDifficultyMax.value : "";
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    };

    if (el.filterDifficultyMin) {
      el.filterDifficultyMin.addEventListener("input", onDiffInput);
      el.filterDifficultyMin.addEventListener("change", onDiffInput);
    }

    if (el.filterDifficultyMax) {
      el.filterDifficultyMax.addEventListener("input", onDiffInput);
      el.filterDifficultyMax.addEventListener("change", onDiffInput);
    }

    for (const btn of el.diffPresetButtons || []) {
      btn.addEventListener("click", () => {
        const [loStr, hiStr] = String(btn.getAttribute("data-diff-range") || "").split("..");
        const isAlready = btn.classList.contains("is-active");
        const nextMin = isAlready ? "" : loStr;
        const nextMax = isAlready ? "" : hiStr;
        state.filterDifficultyMin = nextMin;
        state.filterDifficultyMax = nextMax;
        if (el.filterDifficultyMin) el.filterDifficultyMin.value = nextMin;
        if (el.filterDifficultyMax) el.filterDifficultyMax.value = nextMax;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterOriginalLang) {
      el.filterOriginalLang.addEventListener("change", () => {
        state.filterOriginalLang = el.filterOriginalLang.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    el.filterAuthenticity.addEventListener("change", () => {
      state.filterAuthenticity = el.filterAuthenticity.value;
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    });

    if (el.filterStmtEnOrigin) {
      el.filterStmtEnOrigin.addEventListener("change", () => {
        state.filterStmtEnOrigin = el.filterStmtEnOrigin.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterStmtFrOrigin) {
      el.filterStmtFrOrigin.addEventListener("change", () => {
        state.filterStmtFrOrigin = el.filterStmtFrOrigin.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterSolEnOrigin) {
      el.filterSolEnOrigin.addEventListener("change", () => {
        state.filterSolEnOrigin = el.filterSolEnOrigin.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterSolFrOrigin) {
      el.filterSolFrOrigin.addEventListener("change", () => {
        state.filterSolFrOrigin = el.filterSolFrOrigin.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterContent) {
      el.filterContent.addEventListener("change", () => {
        state.filterContent = el.filterContent.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    for (const btn of el.quickStatusButtons || []) {
      btn.addEventListener("click", () => {
        const targetStatus = btn.getAttribute("data-quick-status") || "";
        if (!targetStatus) {
          state.filterStatuses.clear();
        } else {
          if (state.filterStatuses.has(targetStatus)) {
            state.filterStatuses.delete(targetStatus);
          } else {
            state.filterStatuses.add(targetStatus);
          }
          // If all 3 specific statuses are checked, collapse cleanly back to All
          if (state.filterStatuses.size >= 3) {
            state.filterStatuses.clear();
          }
        }
        state.currentPage = 1;
        syncProgressPanel();
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.btnProgressLink) {
      el.btnProgressLink.addEventListener("click", linkProgressJsonFile);
    }
    if (el.btnProgressImport && el.progressFileInput) {
      el.btnProgressImport.addEventListener("click", () => {
        el.progressFileInput.value = "";
        el.progressFileInput.click();
      });
      el.progressFileInput.addEventListener("change", () => {
        const f = el.progressFileInput.files && el.progressFileInput.files[0];
        if (f) importProgressJson(f);
      });
    }
    if (el.btnProgressExport) {
      el.btnProgressExport.addEventListener("click", exportProgressJson);
    }
    if (el.btnProgressClear) {
      el.btnProgressClear.addEventListener("click", clearAllProgress);
    }

    for (const input of el.comfortInputs) {
      input.addEventListener("input", () => {
        const key = input.getAttribute("data-comfort");
        const val = Number.parseInt(input.value, 10);
        if (!Number.isFinite(val)) return;
        if (key === "brightness") state.comfortBrightness = val;
        else if (key === "contrast") state.comfortContrast = val;
        else if (key === "warmth") state.comfortWarmth = val;
        else if (key === "fontScale") state.comfortFontScale = val;
        applyComfort();
        savePrefs();
      });
    }

    for (const toggle of el.comfortToggles) {
      toggle.addEventListener("change", () => {
        const key = toggle.getAttribute("data-comfort-toggle");
        if (key === "figuresKeepColor") state.figuresKeepColor = toggle.checked;
        else if (key === "figuresKeepBrightness") state.figuresKeepBrightness = toggle.checked;
        applyComfort();
        savePrefs();
      });
    }

    for (const btn of el.comfortPresetButtons) {
      btn.addEventListener("click", () => {
        const preset = btn.getAttribute("data-comfort-preset");
        if (preset === "soft") {
          state.comfortBrightness = 94;
          state.comfortContrast = 95;
          state.comfortWarmth = 14;
          state.comfortFontScale = 100;
        } else if (preset === "night") {
          applyTheme("dark");
          state.comfortBrightness = 88;
          state.comfortContrast = 96;
          state.comfortWarmth = 30;
          state.comfortFontScale = 102;
        } else {
          state.comfortBrightness = 100;
          state.comfortContrast = 100;
          state.comfortWarmth = 0;
          state.comfortFontScale = 100;
          state.figuresKeepColor = false;
          state.figuresKeepBrightness = false;
        }
        applyComfort();
        savePrefs();
      });
    }

    function setPdfMode(enabled) {
      state.pdfMode = Boolean(enabled);
      state.toolbarExportMenuOpen = false;
      state.searchTipsOpen = false;
      if (!state.pdfMode) {
        state.pdfSettingsOpen = false;
        state.pdfPrintMenuOpen = false;
        if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = true;
      }
      closeMobileSidebar();
      syncLanguageAndPdfControls();
      renderResults();
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    for (const btn of el.langButtons) {
      btn.addEventListener("click", () => {
        state.langMode = btn.getAttribute("data-lang");
        safeStorageSet(STORAGE_KEY_LANG, state.langMode);
        syncLanguageAndPdfControls();
        populateConceptFilter();
        renderResults();
      });
    }

    if (el.optStmtTranslations) {
      el.optStmtTranslations.addEventListener("change", () => {
        state.showStatementTranslations = el.optStmtTranslations.checked;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.optSolTranslations) {
      el.optSolTranslations.addEventListener("change", () => {
        state.showSolutionTranslations = el.optSolTranslations.checked;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.optOriginLabels) {
      el.optOriginLabels.addEventListener("change", () => {
        state.showOriginLabels = el.optOriginLabels.checked;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.btnPaperStyle) {
      el.btnPaperStyle.addEventListener("click", () => {
        state.pdfStyleOutside = !state.pdfStyleOutside;
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    if (el.readerPaletteSelect) {
      el.readerPaletteSelect.addEventListener("change", () => {
        const chosen = el.readerPaletteSelect.value || "classic";
        state.pdfPalette = chosen;
        if (chosen === "print-classic") {
          state.pdfPrintColor = "bw";
        }
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    window.addEventListener("resize", syncAllOpenPopovers, { passive: true });

    if (el.btnPdfExit) {
      el.btnPdfExit.addEventListener("click", () => setPdfMode(false));
    }

    if (el.btnPdfToc) {
      el.btnPdfToc.addEventListener("click", () => {
        state.pdfShowToc = !state.pdfShowToc;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.btnPdfSolutions) {
      el.btnPdfSolutions.addEventListener("click", () => {
        state.pdfShowSolutions = !state.pdfShowSolutions;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.btnPdfMeta) {
      el.btnPdfMeta.addEventListener("click", () => {
        state.pdfShowMeta = !state.pdfShowMeta;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    for (const btn of el.pdfColButtons) {
      btn.addEventListener("click", () => {
        state.pdfColumns = Number.parseInt(btn.getAttribute("data-pdf-col"), 10) === 2 ? 2 : 1;
        savePrefs();
        syncLanguageAndPdfControls();
        renderResults();
      });
    }

    if (el.btnPdfSettings) {
      el.btnPdfSettings.addEventListener("click", () => {
        state.pdfSettingsOpen = !state.pdfSettingsOpen;
        if (state.pdfSettingsOpen) state.pdfPrintMenuOpen = false;
        syncLanguageAndPdfControls();
      });
    }

    if (el.btnPdfTheme) {
      el.btnPdfTheme.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark", { fromUserToggle: true });
      });
    }

    for (const btn of el.pdfPaletteButtons) {
      btn.addEventListener("click", () => {
        const chosen = btn.getAttribute("data-pdf-palette") || "classic";
        state.pdfPalette = chosen;
        if (chosen === "print-classic") {
          state.pdfPrintColor = "bw";
        }
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    for (const btn of el.pdfPrintSizeButtons) {
      btn.addEventListener("click", () => {
        state.pdfPageSize = btn.getAttribute("data-print-size") === "letter" ? "letter" : "a4";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    for (const btn of el.pdfPrintMarginButtons) {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-print-margin");
        state.pdfMargins = val === "compact" || val === "wide" ? val : "standard";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    for (const btn of el.pdfPrintColorButtons) {
      btn.addEventListener("click", () => {
        state.pdfPrintColor = btn.getAttribute("data-print-color") === "palette" ? "palette" : "bw";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    for (const btn of el.pdfPrintHintsButtons) {
      btn.addEventListener("click", () => {
        state.pdfPrintHints = btn.getAttribute("data-print-hints") === "show";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    async function inlineKatexFonts(rawKatex, katexPrefix, baseHref) {
      const fontMap = new Map();
      const woff2Re = /url\((['"]?)(fonts\/[^)'"]+\.woff2)\1\)/g;
      let match;
      while ((match = woff2Re.exec(rawKatex)) !== null) {
        if (!fontMap.has(match[2])) fontMap.set(match[2], null);
      }

      const bufferToBase64 = (buf) => {
        const bytes = new Uint8Array(buf);
        const chunkSize = 0x8000;
        let bin = "";
        for (let i = 0; i < bytes.length; i += chunkSize) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        return btoa(bin);
      };

      await Promise.all(
        Array.from(fontMap.keys()).map(async (relFontPath) => {
          try {
            const res = await fetch(`./${katexPrefix}${relFontPath}`, { cache: "no-store" });
            if (res.ok) {
              const b64 = bufferToBase64(await res.arrayBuffer());
              fontMap.set(relFontPath, `data:font/woff2;base64,${b64}`);
            }
          } catch (_err) {
            /* Leave fallback path if offline fetch fails */
          }
        })
      );

      let embeddedCount = 0;
      let processed = rawKatex.replace(woff2Re, (_full, _q, relFontPath) => {
        const dataUri = fontMap.get(relFontPath);
        if (dataUri) {
          embeddedCount += 1;
          return `url(${dataUri})`;
        }
        return `url(${baseHref}${katexPrefix}${relFontPath})`;
      });

      if (embeddedCount === fontMap.size && fontMap.size > 0) {
        processed = processed
          .replace(/,\s*url\((['"]?)fonts\/[^)]+\.woff\1\)\s*format\(["']woff["']\)/g, "")
          .replace(/,\s*url\((['"]?)fonts\/[^)]+\.ttf\1\)\s*format\(["']truetype["']\)/g, "");
      } else {
        processed = processed.replace(/url\((['"]?)fonts\//g, `url($1${baseHref}${katexPrefix}fonts/`);
      }

      return processed;
    }

    function exportFilteredJson(triggerBtn) {
      const filtered = getFilteredRecords();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }

      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : null;
      if (btn) btn.disabled = true;

      try {
        const payload = JSON.stringify(
          filtered.map((rec) => rec.raw),
          null,
          2
        );
        const selectedFile = getSelectedFile();
        const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "kestrel-exercises";
        const suffix = hasActiveFilters() ? "-filtered" : "";
        const fileName = `${rawName.replace(/[^a-zA-Z0-9_-]+/g, "_")}${suffix}.json`;
        const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        state.pdfPrintMenuOpen = false;
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
        showToast(`Downloaded ${fileName} (${filtered.length} ex.)`);
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    async function exportPrintableHtml(triggerBtn) {
      const filtered = getFilteredRecords();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }

      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : el.btnPdfExportHtml;
      const labelEl = btn ? btn.querySelector("span") || btn : null;
      const origText = labelEl ? labelEl.textContent : "";
      if (btn && labelEl) {
        btn.classList.add("is-busy");
        btn.disabled = true;
        labelEl.textContent = "Preparing HTML…";
      }

      try {
        const baseHref = window.location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
        const styleLinkHref = document.querySelector('link[href$="style.css"]')?.getAttribute("href") || "./public/style.css";
        const publicPrefix = styleLinkHref.startsWith("./public/") || styleLinkHref.startsWith("public/") ? "public/" : "";
        let styleCss = "";
        let katexCss = "";
        for (const candidate of [`./${publicPrefix}style.css`, "./public/style.css", "./style.css"]) {
          try {
            const res = await fetch(candidate, { cache: "no-store" });
            if (res.ok) {
              styleCss = await res.text();
              break;
            }
          } catch (_err) {
            /* Try next candidate */
          }
        }
        for (const candidate of [
          `./${publicPrefix}assets/katex/katex.min.css`,
          "./public/assets/katex/katex.min.css",
          "./assets/katex/katex.min.css",
        ]) {
          try {
            const res = await fetch(candidate, { cache: "no-store" });
            if (res.ok) {
              const rawKatex = await res.text();
              const katexPrefix = candidate.replace(/^\.\//, "").replace(/katex\.min\.css$/, "");
              katexCss = await inlineKatexFonts(rawKatex, katexPrefix, baseHref);
              break;
            }
          } catch (_err) {
            /* Try next candidate */
          }
        }

        const bodyClasses = ["is-pdf-mode"];
        if (state.pdfColumns === 2) bodyClasses.push("pdf-2col");
        if (!state.pdfShowSolutions) bodyClasses.push("pdf-hide-solutions");
        if (state.pdfPrintColor === "palette") bodyClasses.push("print-keep-palette");
        if (!state.pdfPrintHints) bodyClasses.push("print-hide-hints");

        const themeAttr = state.theme === "dark" ? ' data-theme="dark"' : "";
        const { scopeLabel, html: headerInnerHtml } = buildPdfSheetHeaderInnerHtml(filtered.length);
        const safeTitle = escapeHtml(`${scopeLabel} · ${filtered.length} ex.`);
        const headerHtml = `<header id="pdf-sheet-header" class="pdf-sheet-header">${headerInnerHtml}</header>`;

        let tocHtml = "";
        const listParts = [];
        if (state.pdfShowToc) {
          const groups = groupRecordsByBiofChapter(filtered);
          if (groups.length > 0) {
            tocHtml = `<nav id="pdf-toc" class="pdf-toc" aria-label="Table of contents">${buildPdfTocInnerHtml(groups, filtered.length)}</nav>`;
          }
          let displayNum = 1;
          groups.forEach((g, idx) => {
            const sectionId = `pdf-chapter-${idx + 1}`;
            const numLabel = String(idx + 1).padStart(2, "0");
            const countLabel = `${g.records.length} ex.`;
            listParts.push(`
              <div class="pdf-chapter-heading" id="${sectionId}">
                <div class="pdf-chapter-heading-main">
                  <span class="pdf-chapter-num tabular-nums">${numLabel}</span>
                  <h2 class="pdf-chapter-title">${escapeHtml(g.chapter)}</h2>
                </div>
                <span class="pdf-chapter-count tabular-nums">${escapeHtml(countLabel)}</span>
              </div>
            `);
            for (const rec of g.records) {
              listParts.push(buildPdfExerciseHtml(rec, displayNum));
              displayNum += 1;
            }
          });
        } else {
          for (let idx = 0; idx < filtered.length; idx += 1) {
            listParts.push(buildPdfExerciseHtml(filtered[idx], idx + 1));
          }
        }
        const listHtml = `<section id="exercises-list" class="exercises-list" aria-label="Exercise list">${listParts.join("")}</section>`;
        const printBtnLabel = state.langMode === "fr" ? "Imprimer / Enregistrer en PDF" : "Print / Save as PDF";

        const pageRuleCss = buildDynamicPageCss();
        const cssBlock =
          (katexCss ? `<style>${katexCss}</style>` : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}assets/katex/katex.min.css" />`) +
          (styleCss ? `<style>${styleCss}</style>` : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}style.css" />`) +
          `<style id="axiom-dynamic-print-style">${pageRuleCss}</style>`;

        const standaloneDoc = `<!doctype html>
<html lang="${state.langMode === "fr" ? "fr" : "en"}"${themeAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  ${cssBlock}
</head>
<body class="${bodyClasses.join(" ")}" data-pdf-palette="${escapeHtml(state.pdfPalette)}">
  <div class="pdf-toolbar">
    <div class="pdf-toolbar-inner">
      <div class="pdf-toolbar-left">
        <span class="pdf-doc-meta">${safeTitle}</span>
      </div>
      <div class="pdf-toolbar-right">
        <button type="button" class="pdf-btn pdf-btn-primary" onclick="window.print()">${escapeHtml(printBtnLabel)}</button>
      </div>
    </div>
  </div>
  <div class="app-shell">
    <main class="main-content">
      ${headerHtml}
      ${tocHtml}
      ${listHtml}
    </main>
  </div>
</body>
</html>`;

        const selectedFile = getSelectedFile();
        const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "kestrel-exercises";
        const fileName = `${rawName.replace(/[^a-zA-Z0-9_-]+/g, "_")}-printable.html`;
        const blob = new Blob([standaloneDoc], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        state.pdfPrintMenuOpen = false;
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
        showToast(`Downloaded ${fileName} (${filtered.length} ex.)`);
      } finally {
        if (btn && labelEl) {
          btn.classList.remove("is-busy");
          btn.disabled = false;
          labelEl.textContent = origText;
        }
      }
    }

    const PDF_PT_TO_MM = 25.4 / 72;

    const PDF_PALETTES = {
      classic: {
        paper: [255, 255, 255],
        paperSubtle: [246, 247, 248],
        ink: [19, 22, 25],
        inkSecondary: [56, 62, 70],
        inkMuted: [100, 108, 118],
        rule: [215, 220, 226],
        ruleStrong: [19, 22, 25],
        accent: [184, 50, 39],
        accentSoft: [250, 238, 237],
        solBg: [247, 248, 250],
        solBorder: [208, 213, 220],
        solHeading: [184, 50, 39],
        hintBg: [253, 248, 236],
        hintBorder: [224, 204, 162],
        hintAccent: [148, 86, 12],
        bw: false,
      },
      "print-classic": {
        paper: [255, 255, 255],
        paperSubtle: [249, 249, 249],
        ink: [0, 0, 0],
        inkSecondary: [28, 28, 30],
        inkMuted: [78, 82, 88],
        rule: [204, 208, 214],
        ruleStrong: [0, 0, 0],
        accent: [18, 18, 20],
        accentSoft: [240, 241, 243],
        solBg: [248, 248, 248],
        solBorder: [178, 182, 188],
        solHeading: [0, 0, 0],
        hintBg: [248, 248, 248],
        hintBorder: [178, 182, 188],
        hintAccent: [18, 18, 20],
        bw: true,
      },
      cotton: {
        paper: [249, 248, 244],
        paperSubtle: [240, 238, 231],
        ink: [26, 26, 24],
        inkSecondary: [66, 65, 60],
        inkMuted: [112, 110, 102],
        rule: [216, 213, 204],
        ruleStrong: [38, 37, 33],
        accent: [158, 52, 34],
        accentSoft: [242, 231, 227],
        solBg: [241, 239, 233],
        solBorder: [208, 204, 194],
        solHeading: [158, 52, 34],
        hintBg: [246, 241, 226],
        hintBorder: [214, 201, 168],
        hintAccent: [130, 84, 18],
        bw: false,
      },
      mineral: {
        paper: [242, 245, 248],
        paperSubtle: [228, 234, 241],
        ink: [17, 29, 43],
        inkSecondary: [46, 65, 88],
        inkMuted: [90, 109, 130],
        rule: [199, 210, 222],
        ruleStrong: [20, 42, 68],
        accent: [29, 79, 138],
        accentSoft: [221, 232, 246],
        solBg: [232, 238, 245],
        solBorder: [191, 204, 219],
        solHeading: [29, 79, 138],
        hintBg: [241, 242, 235],
        hintBorder: [205, 208, 188],
        hintAccent: [118, 82, 22],
        bw: false,
      },
      linen: {
        paper: [244, 245, 241],
        paperSubtle: [231, 234, 227],
        ink: [24, 34, 29],
        inkSecondary: [54, 71, 62],
        inkMuted: [96, 111, 102],
        rule: [205, 213, 205],
        ruleStrong: [28, 49, 39],
        accent: [28, 101, 77],
        accentSoft: [221, 237, 230],
        solBg: [233, 238, 233],
        solBorder: [193, 206, 196],
        solHeading: [28, 101, 77],
        hintBg: [241, 240, 228],
        hintBorder: [206, 201, 174],
        hintAccent: [116, 86, 24],
        bw: false,
      },
      vellum: {
        paper: [242, 235, 220],
        paperSubtle: [231, 221, 201],
        ink: [43, 33, 24],
        inkSecondary: [78, 62, 47],
        inkMuted: [120, 102, 82],
        rule: [212, 198, 173],
        ruleStrong: [58, 42, 27],
        accent: [148, 56, 30],
        accentSoft: [235, 219, 206],
        solBg: [233, 224, 205],
        solBorder: [204, 188, 160],
        solHeading: [148, 56, 30],
        hintBg: [239, 228, 202],
        hintBorder: [206, 186, 146],
        hintAccent: [128, 72, 18],
        bw: false,
      },
      blueprint: {
        paper: [236, 242, 246],
        paperSubtle: [220, 231, 239],
        ink: [14, 34, 48],
        inkSecondary: [42, 68, 86],
        inkMuted: [84, 111, 129],
        rule: [188, 208, 222],
        ruleStrong: [12, 62, 94],
        accent: [12, 100, 155],
        accentSoft: [212, 231, 243],
        solBg: [224, 234, 241],
        solBorder: [182, 203, 218],
        solHeading: [12, 100, 155],
        hintBg: [238, 239, 230],
        hintBorder: [198, 203, 178],
        hintAccent: [126, 82, 20],
        bw: false,
      },
      obsidian: {
        paper: [17, 19, 23],
        paperSubtle: [25, 29, 35],
        ink: [232, 235, 240],
        inkSecondary: [190, 197, 207],
        inkMuted: [130, 139, 152],
        rule: [46, 52, 62],
        ruleStrong: [220, 225, 232],
        accent: [226, 98, 82],
        accentSoft: [48, 29, 27],
        solBg: [22, 26, 32],
        solBorder: [52, 59, 70],
        solHeading: [226, 98, 82],
        hintBg: [34, 30, 22],
        hintBorder: [82, 68, 42],
        hintAccent: [226, 174, 88],
        bw: false,
      },
    };

    /* Standard Adobe Type1 Symbol glyph widths in 1/1000 em units */
    const PDF_SYMBOL_AFM = {
      0x22: 713, // forall
      0x24: 549, // exists
      0x27: 500, // suchthat
      0x44: 612, // Delta
      0x57: 768, // Omega
      0x61: 631, // alpha
      0x62: 549, // beta
      0x63: 549, // chi
      0x64: 494, // delta
      0x65: 439, // epsilon
      0x66: 521, // phi
      0x67: 411, // gamma
      0x68: 603, // eta
      0x69: 329, // iota
      0x6B: 549, // kappa
      0x6C: 549, // lambda
      0x6D: 576, // mu
      0x6E: 521, // nu
      0x70: 549, // pi
      0x71: 521, // theta
      0x72: 549, // rho
      0x73: 603, // sigma
      0x74: 439, // tau
      0x75: 576, // upsilon
      0x77: 686, // omega
      0x78: 493, // xi
      0x79: 686, // psi
      0x7A: 494, // zeta
      0x7E: 549, // sim
      0xA2: 247, // prime
      0xA3: 549, // leq
      0xA5: 713, // infty
      0xAB: 1042, // leftrightarrow
      0xAC: 987, // leftarrow
      0xAE: 987, // rightarrow
      0xB0: 400, // degree
      0xB1: 549, // pm
      0xB3: 549, // geq
      0xB4: 549, // times
      0xB8: 549, // div
      0xB9: 549, // neq
      0xBA: 549, // equiv
      0xBB: 549, // approx
      0xBC: 1000, // ellipsis
      0xC6: 823, // emptyset
      0xC7: 768, // cap
      0xC8: 768, // cup
      0xCC: 713, // subset
      0xCE: 713, // in
      0xCF: 713, // notin
      0xD0: 768, // angle
      0xD5: 823, // prod
      0xD6: 549, // radical
      0xD7: 250, // cdot
      0xD8: 713, // neg
      0xD9: 603, // wedge / land
      0xDA: 603, // vee / lor
      0xDB: 1042, // Leftrightarrow / iff
      0xDC: 987, // Leftarrow
      0xDE: 987, // Rightarrow / implies
      0xE5: 713, // sum
      0xF2: 360, // integral
    };

    const PDF_UNICODE_TO_SYM = {
      "\u0394": 0x44,
      "\u03A9": 0x57,
      "\u03B1": 0x61,
      "\u03B2": 0x62,
      "\u03B3": 0x67,
      "\u03B4": 0x64,
      "\u03B5": 0x65,
      "\u03B8": 0x71,
      "\u03BB": 0x6C,
      "\u03BC": 0x6D,
      "\u03C0": 0x70,
      "\u03C3": 0x73,
      "\u03C9": 0x77,
      "\u2200": 0x22,
      "\u2203": 0x24,
      "\u2205": 0xC6,
      "\u2208": 0xCE,
      "\u2209": 0xCF,
      "\u2211": 0xE5,
      "\u221E": 0xA5,
      "\u2220": 0xD0,
      "\u2227": 0xD9,
      "\u2228": 0xDA,
      "\u2229": 0xC7,
      "\u222A": 0xC8,
      "\u222B": 0xF2,
      "\u2248": 0xBB,
      "\u2260": 0xB9,
      "\u2261": 0xBA,
      "\u2264": 0xA3,
      "\u2265": 0xB3,
      "\u2190": 0xAC,
      "\u2192": 0xAE,
      "\u2194": 0xAB,
      "\u21D2": 0xDE,
      "\u21D4": 0xDB,
      "\u22C5": 0xD7,
      "\u221A": 0xD6,
      "\u00AC": 0xD8,
    };

    const TEX_SYMBOL_MAP = {
      alpha: { sym: 0x61, kind: "ord" },
      beta: { sym: 0x62, kind: "ord" },
      gamma: { sym: 0x67, kind: "ord" },
      delta: { sym: 0x64, kind: "ord" },
      epsilon: { sym: 0x65, kind: "ord" },
      varepsilon: { sym: 0x65, kind: "ord" },
      zeta: { sym: 0x7A, kind: "ord" },
      eta: { sym: 0x68, kind: "ord" },
      theta: { sym: 0x71, kind: "ord" },
      vartheta: { sym: 0x71, kind: "ord" },
      iota: { sym: 0x69, kind: "ord" },
      kappa: { sym: 0x6B, kind: "ord" },
      lambda: { sym: 0x6C, kind: "ord" },
      mu: { sym: 0x6D, kind: "ord" },
      nu: { sym: 0x6E, kind: "ord" },
      xi: { sym: 0x78, kind: "ord" },
      pi: { sym: 0x70, kind: "ord" },
      rho: { sym: 0x72, kind: "ord" },
      sigma: { sym: 0x73, kind: "ord" },
      tau: { sym: 0x74, kind: "ord" },
      upsilon: { sym: 0x75, kind: "ord" },
      phi: { sym: 0x66, kind: "ord" },
      varphi: { sym: 0x66, kind: "ord" },
      chi: { sym: 0x63, kind: "ord" },
      psi: { sym: 0x79, kind: "ord" },
      omega: { sym: 0x77, kind: "ord" },
      Delta: { sym: 0x44, kind: "ord" },
      Omega: { sym: 0x57, kind: "ord" },
      Sigma: { sym: 0xE5, kind: "ord" },
      Pi: { sym: 0xD5, kind: "ord" },
      Gamma: { text: "G", kind: "ord" },
      infty: { sym: 0xA5, kind: "ord" },
      emptyset: { sym: 0xC6, kind: "ord" },
      varnothing: { sym: 0xC6, kind: "ord" },
      forall: { sym: 0x22, kind: "ord", padR: 0.14 },
      exists: { sym: 0x24, kind: "ord", padR: 0.14 },
      neg: { sym: 0xD8, kind: "ord" },
      angle: { sym: 0xD0, kind: "ord", padR: 0.08 },
      prime: { sym: 0xA2, kind: "ord" },
      ldots: { text: "...", kind: "ord" },
      dots: { text: "...", kind: "ord" },
      cdots: { text: "...", kind: "ord" },
      ell: { text: "l", italic: true, kind: "ord" },
      partial: { sym: 0xB6, kind: "ord" },
      leq: { sym: 0xA3, kind: "rel" },
      le: { sym: 0xA3, kind: "rel" },
      geq: { sym: 0xB3, kind: "rel" },
      ge: { sym: 0xB3, kind: "rel" },
      neq: { sym: 0xB9, kind: "rel" },
      ne: { sym: 0xB9, kind: "rel" },
      approx: { sym: 0xBB, kind: "rel" },
      simeq: { sym: 0xBB, kind: "rel" },
      equiv: { sym: 0xBA, kind: "rel" },
      sim: { sym: 0x7E, kind: "rel" },
      in: { sym: 0xCE, kind: "rel" },
      notin: { sym: 0xCF, kind: "rel" },
      subset: { sym: 0xCC, kind: "rel" },
      subseteq: { sym: 0xCD, kind: "rel" },
      to: { sym: 0xAE, kind: "rel" },
      rightarrow: { sym: 0xAE, kind: "rel" },
      longrightarrow: { sym: 0xAE, kind: "rel" },
      leftarrow: { sym: 0xAC, kind: "rel" },
      leftrightarrow: { sym: 0xAB, kind: "rel" },
      implies: { sym: 0xDE, kind: "rel" },
      Rightarrow: { sym: 0xDE, kind: "rel" },
      Leftarrow: { sym: 0xDC, kind: "rel" },
      iff: { sym: 0xDB, kind: "rel" },
      Leftrightarrow: { sym: 0xDB, kind: "rel" },
      times: { sym: 0xB4, kind: "op" },
      div: { sym: 0xB8, kind: "op" },
      pm: { sym: 0xB1, kind: "op" },
      mp: { sym: 0xB1, kind: "op" },
      cdot: { sym: 0xD7, kind: "op" },
      cup: { sym: 0xC8, kind: "op" },
      cap: { sym: 0xC7, kind: "op" },
      land: { sym: 0xD9, kind: "op" },
      lor: { sym: 0xDA, kind: "op" },
      setminus: { text: "\\", kind: "op" },
      sum: { sym: 0xE5, kind: "large", scale: 1.32 },
      prod: { sym: 0xD5, kind: "large", scale: 1.3 },
      int: { sym: 0xF2, kind: "large", scale: 1.36 },
      bigcup: { sym: 0xC8, kind: "large", scale: 1.25 },
      bigcap: { sym: 0xC7, kind: "large", scale: 1.25 },
    };

    const TEX_NAMED_FUNCS = new Set([
      "lim", "ln", "log", "exp", "sin", "cos", "tan", "cot", "sec", "csc",
      "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh",
      "sup", "inf", "max", "min", "arg", "det", "gcd", "lcm", "deg", "dim", "ker", "mod",
      "Re", "Im", "Card", "card",
    ]);

    const TEX_LIMIT_OPS = new Set(["sum", "prod", "bigcup", "bigcap", "lim", "sup", "inf", "max", "min"]);

    function normalizePdfWinAnsi(str) {
      if (!str) return "";
      let out = String(str)
        .replace(/\u2212/g, "-")
        .replace(/\u2013/g, "-")
        .replace(/\u2014/g, "--")
        .replace(/[\u2018\u2019\u2032]/g, "'")
        .replace(/[\u201C\u201D\u2033]/g, '"')
        .replace(/\u2026/g, "...")
        .replace(/[\u2009\u200A\u200B\uFEFF]/g, "")
        .replace(/[\u2002\u2003\u202F]/g, "\u00A0");
      return out;
    }

    function splitUnicodeRuns(str) {
      const clean = normalizePdfWinAnsi(str);
      const runs = [];
      let textBuf = "";
      const flush = () => {
        if (textBuf) {
          runs.push({ kind: "text", value: textBuf });
          textBuf = "";
        }
      };
      for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i];
        const cp = ch.charCodeAt(0);
        const symCode = PDF_UNICODE_TO_SYM[ch];
        if (symCode !== undefined) {
          flush();
          runs.push({ kind: "sym", code: symCode });
        } else if (
          (cp >= 0x20 && cp <= 0xff) ||
          cp === 0x0152 ||
          cp === 0x0153 ||
          cp === 0x0160 ||
          cp === 0x0161 ||
          cp === 0x0178 ||
          cp === 0x017d ||
          cp === 0x017e ||
          cp === 0x0192 ||
          cp === 0x02c6 ||
          cp === 0x02dc ||
          cp === 0x20ac ||
          cp === 0x2122
        ) {
          textBuf += ch;
        } else if (ch === "\t" || ch === "\n" || ch === "\r") {
          textBuf += " ";
        }
      }
      flush();
      return runs;
    }

    function measureSymbolMm(symCode, sizePt) {
      const afm = PDF_SYMBOL_AFM[symCode] || 560;
      return (afm / 1000) * sizePt * PDF_PT_TO_MM;
    }

    function measureTextRunMm(doc, str, font, style, sizePt) {
      if (!str) return 0;
      const runs = splitUnicodeRuns(str);
      let w = 0;
      for (const r of runs) {
        if (r.kind === "sym") {
          w += measureSymbolMm(r.code, sizePt);
        } else {
          doc.setFont(font, style);
          doc.setFontSize(sizePt);
          w += doc.getTextWidth(r.value.replace(/\u00A0/g, " "));
        }
      }
      return w;
    }

    function drawTextRunMm(doc, str, x, y, font, style, sizePt, colorRgb) {
      if (!str) return;
      const runs = splitUnicodeRuns(str);
      let cx = x;
      doc.setTextColor(colorRgb[0], colorRgb[1], colorRgb[2]);
      for (const r of runs) {
        if (r.kind === "sym") {
          doc.setFont("symbol", "normal");
          doc.setFontSize(sizePt);
          doc.text(String.fromCharCode(r.code), cx, y, { baseline: "alphabetic", charSpace: 0 });
          cx += measureSymbolMm(r.code, sizePt);
        } else {
          const safe = r.value.replace(/\u00A0/g, " ");
          doc.setFont(font, style);
          doc.setFontSize(sizePt);
          doc.text(safe, cx, y, { baseline: "alphabetic", charSpace: 0 });
          cx += doc.getTextWidth(safe);
        }
      }
    }

    /* ---------------- Recursive LaTeX AST Parser & Vector Box Renderer ---------------- */

    function parseTexAst(rawTex) {
      const src = String(rawTex || "").trim();
      let pos = 0;

      const skipWs = () => {
        while (pos < src.length && /\s/.test(src[pos])) pos += 1;
      };

      const readRawBraceGroup = () => {
        skipWs();
        if (pos >= src.length) return "";
        if (src[pos] !== "{") {
          if (src[pos] === "\\") {
            const start = pos;
            pos += 1;
            if (pos < src.length && /[a-zA-Z]/.test(src[pos])) {
              while (pos < src.length && /[a-zA-Z]/.test(src[pos])) pos += 1;
            } else if (pos < src.length) {
              pos += 1;
            }
            return src.slice(start, pos);
          }
          const ch = src[pos];
          pos += 1;
          return ch;
        }
        pos += 1;
        let depth = 1;
        const start = pos;
        while (pos < src.length && depth > 0) {
          if (src[pos] === "\\" && pos + 1 < src.length) {
            pos += 2;
            continue;
          }
          if (src[pos] === "{") depth += 1;
          else if (src[pos] === "}") {
            depth -= 1;
            if (depth === 0) {
              const inner = src.slice(start, pos);
              pos += 1;
              return inner;
            }
          }
          pos += 1;
        }
        return src.slice(start);
      };

      const readBracketOpt = () => {
        skipWs();
        if (src[pos] !== "[") return null;
        pos += 1;
        let depth = 1;
        const start = pos;
        while (pos < src.length && depth > 0) {
          if (src[pos] === "[") depth += 1;
          else if (src[pos] === "]") {
            depth -= 1;
            if (depth === 0) {
              const inner = src.slice(start, pos);
              pos += 1;
              return inner;
            }
          }
          pos += 1;
        }
        return src.slice(start);
      };

      const readDelimToken = () => {
        skipWs();
        if (pos >= src.length) return ".";
        if (src[pos] === "\\") {
          pos += 1;
          if (pos < src.length && /[a-zA-Z]/.test(src[pos])) {
            const start = pos;
            while (pos < src.length && /[a-zA-Z]/.test(src[pos])) pos += 1;
            return "\\" + src.slice(start, pos);
          }
          const ch = src[pos] || ".";
          pos += 1;
          return ch;
        }
        const ch = src[pos];
        pos += 1;
        return ch;
      };

      const parseSequence = (stopCheck) => {
        const items = [];
        while (pos < src.length) {
          skipWs();
          if (pos >= src.length) break;
          if (stopCheck && stopCheck()) break;

          let atom = readAtom(stopCheck);
          if (!atom) break;

          // Attach any trailing _ and ^ in either order
          while (pos < src.length) {
            skipWs();
            const ch = src[pos];
            if (ch !== "_" && ch !== "^") break;
            pos += 1;
            const scriptNode = readAtom(stopCheck) || { type: "row", children: [] };
            if (atom.type !== "script") {
              atom = { type: "script", base: atom, sub: null, sup: null };
            }
            if (ch === "_") atom.sub = scriptNode;
            else atom.sup = scriptNode;
          }
          items.push(atom);
        }
        return items.length === 1 ? items[0] : { type: "row", children: items };
      };

      const readAtom = (stopCheck) => {
        skipWs();
        if (pos >= src.length) return null;
        if (stopCheck && stopCheck()) return null;

        const ch = src[pos];
        if (ch === "}") return null;

        if (ch === "{") {
          pos += 1;
          const inner = parseSequence(() => src[pos] === "}");
          if (src[pos] === "}") pos += 1;
          return inner;
        }

        if (ch === "\\") {
          pos += 1;
          if (pos >= src.length) return null;
          const next = src[pos];

          // Escaped punctuation / spacing
          if (!/[a-zA-Z]/.test(next)) {
            pos += 1;
            if (next === "," || next === "!" || next === ":" || next === ";") {
              const widthMap = { ",": 0.16, "!": -0.08, ":": 0.22, ";": 0.27 };
              return { type: "space", em: widthMap[next] || 0.18 };
            }
            if (next === " ") return { type: "space", em: 0.28 };
            if (next === "\\" ) return { type: "linebreak" };
            if (next === "{" || next === "}") return { type: "ord", text: next, font: "times", style: "normal" };
            if (next === "|" ) return { type: "custom", glyph: "parallel" };
            return { type: "ord", text: next, font: "times", style: "normal" };
          }

          const start = pos;
          while (pos < src.length && /[a-zA-Z]/.test(src[pos])) pos += 1;
          const cmd = src.slice(start, pos);

          if (cmd === "quad") return { type: "space", em: 0.9 };
          if (cmd === "qquad") return { type: "space", em: 1.7 };
          if (cmd === "limits" || cmd === "nolimits" || cmd === "displaystyle" || cmd === "textstyle") {
            return readAtom(stopCheck);
          }

          if (cmd === "big" || cmd === "Big" || cmd === "bigg" || cmd === "Bigg") {
            const d = readDelimToken();
            return { type: "ord", text: d === "." ? "" : d.replace(/^\\/, ""), font: "times", style: "normal" };
          }

          if (cmd === "left") {
            const lDelim = readDelimToken();
            const body = parseSequence(() => src.slice(pos).startsWith("\\right"));
            let rDelim = ".";
            if (src.slice(pos).startsWith("\\right")) {
              pos += 6;
              rDelim = readDelimToken();
            }
            return { type: "delim", left: lDelim, right: rDelim, body };
          }

          if (cmd === "right") {
            pos -= 6; // backtrack so outer \left loop stops cleanly
            return null;
          }

          if (cmd === "begin") {
            const env = readRawBraceGroup().trim();
            const endMarker = `\\end{${env}}`;
            const endIdx = findMatchingEndEnv(src, pos, env);
            const rawInner = endIdx >= 0 ? src.slice(pos, endIdx) : src.slice(pos);
            pos = endIdx >= 0 ? endIdx + endMarker.length : src.length;
            const rows = splitEnvRowsAndCols(rawInner).map((row) => row.map((cell) => parseTexAst(cell)));
            return { type: "env", env, rows };
          }

          if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac" || cmd === "cfrac") {
            const num = parseTexAst(readRawBraceGroup());
            const den = parseTexAst(readRawBraceGroup());
            return { type: "frac", num, den, display: cmd === "dfrac" };
          }

          if (cmd === "binom" || cmd === "dbinom" || cmd === "tbinom") {
            const num = parseTexAst(readRawBraceGroup());
            const den = parseTexAst(readRawBraceGroup());
            return { type: "binom", num, den };
          }

          if (cmd === "sqrt") {
            const optRaw = readBracketOpt();
            const body = parseTexAst(readRawBraceGroup());
            return { type: "sqrt", index: optRaw ? parseTexAst(optRaw) : null, body };
          }

          if (cmd === "overline" || cmd === "bar" || cmd === "hat" || cmd === "widehat" || cmd === "tilde" || cmd === "vec") {
            const body = parseTexAst(readRawBraceGroup());
            return { type: "accent", accent: cmd, body };
          }

          if (cmd === "text" || cmd === "mbox" || cmd === "textrm") {
            const txt = readRawBraceGroup();
            return { type: "text", text: txt, font: "helvetica", style: "normal" };
          }

          if (cmd === "mathrm" || cmd === "operatorname") {
            const txt = readRawBraceGroup();
            return { type: "text", text: txt, font: "times", style: "normal" };
          }

          if (cmd === "mathbf" || cmd === "mathbb") {
            const txt = readRawBraceGroup();
            return { type: "text", text: txt, font: "times", style: "bold", blackboard: cmd === "mathbb" };
          }

          if (cmd === "mathcal") {
            const txt = readRawBraceGroup();
            return { type: "text", text: txt, font: "times", style: "bolditalic" };
          }

          if (cmd === "mathit") {
            const txt = readRawBraceGroup();
            return { type: "text", text: txt, font: "times", style: "italic" };
          }

          if (TEX_NAMED_FUNCS.has(cmd)) {
            return { type: "func", name: cmd, isLimitOp: TEX_LIMIT_OPS.has(cmd) };
          }

          if (
            cmd === "circ" ||
            cmd === "mapsto" ||
            cmd === "parallel" ||
            cmd === "triangle" ||
            cmd === "lfloor" ||
            cmd === "rfloor" ||
            cmd === "lceil" ||
            cmd === "rceil"
          ) {
            return { type: "custom", glyph: cmd };
          }

          if (TEX_SYMBOL_MAP[cmd]) {
            return { type: "sym", cmd, ...TEX_SYMBOL_MAP[cmd] };
          }

          return { type: "ord", text: cmd, font: "times", style: "normal" };
        }

        // Single non-backslash character
        pos += 1;
        if (ch === "+" || ch === "-" || ch === "*" ) {
          return { type: "op", text: ch };
        }
        if (ch === "=" || ch === "<" || ch === ">") {
          return { type: "rel", text: ch };
        }
        if (ch === "," || ch === ";" || ch === ":") {
          return { type: "punct", text: ch };
        }
        if (/[a-zA-Z]/.test(ch)) {
          return { type: "ord", text: ch, font: "times", style: "italic" };
        }
        if (/[0-9.]/.test(ch)) {
          let num = ch;
          while (pos < src.length && /[0-9]/.test(src[pos])) {
            num += src[pos];
            pos += 1;
          }
          return { type: "ord", text: num, font: "times", style: "normal" };
        }
        return { type: "ord", text: ch, font: "times", style: "normal" };
      };

      return parseSequence(null);
    }

    function findMatchingEndEnv(src, startPos, envName) {
      const beginTok = `\\begin{${envName}}`;
      const endTok = `\\end{${envName}}`;
      let depth = 1;
      let i = startPos;
      while (i < src.length) {
        if (src.startsWith(beginTok, i)) {
          depth += 1;
          i += beginTok.length;
        } else if (src.startsWith(endTok, i)) {
          depth -= 1;
          if (depth === 0) return i;
          i += endTok.length;
        } else {
          i += 1;
        }
      }
      return -1;
    }

    function splitEnvRowsAndCols(inner) {
      const rows = [];
      let curRow = [];
      let curCell = "";
      let braceDepth = 0;
      let i = 0;
      while (i < inner.length) {
        if (inner[i] === "\\" && inner[i + 1] === "\\") {
          if (braceDepth === 0) {
            curRow.push(curCell.trim());
            rows.push(curRow);
            curRow = [];
            curCell = "";
            i += 2;
            continue;
          }
        }
        if (inner[i] === "\\") {
          curCell += inner.slice(i, i + 2);
          i += 2;
          continue;
        }
        if (inner[i] === "{") braceDepth += 1;
        else if (inner[i] === "}") braceDepth = Math.max(0, braceDepth - 1);
        if (inner[i] === "&" && braceDepth === 0) {
          curRow.push(curCell.trim());
          curCell = "";
          i += 1;
          continue;
        }
        curCell += inner[i];
        i += 1;
      }
      if (curCell.trim() || curRow.length > 0) {
        curRow.push(curCell.trim());
        rows.push(curRow);
      }
      return rows;
    }

    function drawScaledDelimVector(doc, kind, x, yTop, yBot, sizePt, colorRgb) {
      const h = Math.max(0.5, yBot - yTop);
      const em = sizePt * PDF_PT_TO_MM;
      const lw = Math.max(0.14, Math.min(0.42, em * 0.055));
      doc.setDrawColor(colorRgb[0], colorRgb[1], colorRgb[2]);
      doc.setLineWidth(lw);

      if (kind === "(" || kind === ")") {
        const dir = kind === "(" ? 1 : -1;
        const w = Math.max(0.55, Math.min(1.8, h * 0.22));
        const xEdge = kind === "(" ? x + w : x;
        const xMid = kind === "(" ? x + lw * 0.8 : x + w - lw * 0.8;
        const steps = 8;
        const pts = [];
        for (let s = 0; s <= steps; s += 1) {
          const t = s / steps;
          const yy = yTop + t * h;
          const arc = Math.sin(t * Math.PI);
          const xx = xEdge - dir * arc * (xEdge - xMid);
          pts.push([xx, yy]);
        }
        for (let s = 0; s < pts.length - 1; s += 1) {
          doc.line(pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]);
        }
        return w;
      }

      if (kind === "[" || kind === "]" || kind === "\\lfloor" || kind === "\\rfloor" || kind === "\\lceil" || kind === "\\rceil") {
        const w = Math.max(0.45, em * 0.26);
        const isLeft = kind === "[" || kind === "\\lfloor" || kind === "\\lceil";
        const xBar = isLeft ? x + lw * 0.6 : x + w - lw * 0.6;
        const xTip = isLeft ? x + w : x;
        doc.line(xBar, yTop, xBar, yBot);
        if (kind === "[" || kind === "]" || kind === "\\lceil" || kind === "\\rceil") {
          doc.line(xBar, yTop, xTip, yTop);
        }
        if (kind === "[" || kind === "]" || kind === "\\lfloor" || kind === "\\rfloor") {
          doc.line(xBar, yBot, xTip, yBot);
        }
        return w;
      }

      if (kind === "|" || kind === "\\|") {
        const x1 = x + lw * 1.1;
        doc.line(x1, yTop, x1, yBot);
        if (kind === "\\|") {
          doc.line(x1 + lw * 2.2, yTop, x1 + lw * 2.2, yBot);
          return lw * 4.4;
        }
        return lw * 2.4;
      }

      if (kind === "{" || kind === "\\{" || kind === "}" || kind === "\\}") {
        const isLeft = kind === "{" || kind === "\\{";
        const w = Math.max(0.75, Math.min(2.1, em * 0.42));
        const yMid = (yTop + yBot) * 0.5;
        const xOuter = isLeft ? x + w : x;
        const xStem = isLeft ? x + w * 0.5 : x + w * 0.5;
        const xPoint = isLeft ? x : x + w;
        const r = Math.min(w * 0.48, h * 0.14);
        doc.line(xOuter, yTop, xStem + (isLeft ? r * 0.5 : -r * 0.5), yTop + r * 0.5);
        doc.line(xStem + (isLeft ? r * 0.5 : -r * 0.5), yTop + r * 0.5, xStem, yTop + r * 1.4);
        doc.line(xStem, yTop + r * 1.4, xStem, yMid - r * 0.9);
        doc.line(xStem, yMid - r * 0.9, xPoint, yMid);
        doc.line(xPoint, yMid, xStem, yMid + r * 0.9);
        doc.line(xStem, yMid + r * 0.9, xStem, yBot - r * 1.4);
        doc.line(xStem, yBot - r * 1.4, xStem + (isLeft ? r * 0.5 : -r * 0.5), yBot - r * 0.5);
        doc.line(xStem + (isLeft ? r * 0.5 : -r * 0.5), yBot - r * 0.5, xOuter, yBot);
        return w;
      }

      return 0;
    }

    function getDelimWidthMm(kind, h, sizePt) {
      if (!kind || kind === ".") return 0;
      const em = sizePt * PDF_PT_TO_MM;
      const lw = Math.max(0.14, Math.min(0.42, em * 0.055));
      if (kind === "(" || kind === ")") return Math.max(0.55, Math.min(1.8, h * 0.22));
      if (kind === "[" || kind === "]" || kind === "\\lfloor" || kind === "\\rfloor" || kind === "\\lceil" || kind === "\\rceil") {
        return Math.max(0.45, em * 0.26);
      }
      if (kind === "|") return lw * 2.4;
      if (kind === "\\|") return lw * 4.4;
      if (kind === "{" || kind === "\\{" || kind === "}" || kind === "\\}") return Math.max(0.75, Math.min(2.1, em * 0.42));
      return 0;
    }

    function buildMathBox(node, sizePt, isDisplay, doc) {
      const em = sizePt * PDF_PT_TO_MM;
      const axis = 0.27 * em;
      const baseAsc = 0.74 * em;
      const baseDesc = 0.24 * em;
      const thin = 0.14 * em;

      if (!node) {
        return { w: 0, ascent: baseAsc, descent: baseDesc, draw() {} };
      }

      if (node.type === "space") {
        const w = Math.max(0, (node.em || 0.2) * em);
        return { w, ascent: baseAsc, descent: baseDesc, draw() {} };
      }

      if (node.type === "linebreak") {
        return { w: thin, ascent: baseAsc, descent: baseDesc, draw() {} };
      }

      if (node.type === "ord" || node.type === "text") {
        const txt = node.text || "";
        const font = node.font || "times";
        const style = node.style || "normal";
        const w = measureTextRunMm(doc, txt, font, style, sizePt);
        return {
          w,
          ascent: baseAsc,
          descent: baseDesc,
          draw(x, y, col) {
            drawTextRunMm(doc, txt, x, y, font, style, sizePt, col);
          },
        };
      }

      if (node.type === "func") {
        const txt = node.name || "";
        const padR = 0.14 * em;
        const w = measureTextRunMm(doc, txt, "times", "normal", sizePt) + padR;
        return {
          w,
          ascent: baseAsc,
          descent: baseDesc,
          draw(x, y, col) {
            drawTextRunMm(doc, txt, x, y, "times", "normal", sizePt, col);
          },
        };
      }

      if (node.type === "op" || node.type === "rel" || node.type === "punct") {
        const padL = node.type === "rel" ? 0.2 * em : node.type === "op" ? 0.14 * em : 0;
        const padR = node.type === "rel" ? 0.2 * em : node.type === "op" ? 0.14 * em : 0.14 * em;
        const txt = node.text || "";
        const tw = measureTextRunMm(doc, txt, "times", "normal", sizePt);
        return {
          w: padL + tw + padR,
          ascent: baseAsc,
          descent: baseDesc,
          draw(x, y, col) {
            drawTextRunMm(doc, txt, x + padL, y, "times", "normal", sizePt, col);
          },
        };
      }

      if (node.type === "sym") {
        const padL =
          node.padL !== undefined
            ? node.padL * em
            : node.kind === "rel"
              ? 0.2 * em
              : node.kind === "op"
                ? 0.14 * em
                : 0;
        const padR =
          node.padR !== undefined
            ? node.padR * em
            : node.kind === "rel"
              ? 0.2 * em
              : node.kind === "op" || node.kind === "large"
                ? 0.16 * em
                : 0;
        const symSize = node.scale ? sizePt * (isDisplay ? node.scale : Math.min(1.16, node.scale * 0.88)) : sizePt;
        const symEm = symSize * PDF_PT_TO_MM;
        const w = node.sym ? measureSymbolMm(node.sym, symSize) : measureTextRunMm(doc, node.text || "", "times", node.italic ? "italic" : "normal", symSize);
        const asc = node.scale ? 0.88 * symEm : baseAsc;
        const desc = node.scale ? 0.36 * symEm : baseDesc;
        const shiftY = node.scale ? 0.12 * symEm : 0;
        return {
          w: padL + w + padR,
          ascent: asc,
          descent: desc,
          draw(x, y, col) {
            if (node.sym) {
              doc.setFont("symbol", "normal");
              doc.setFontSize(symSize);
              doc.setTextColor(col[0], col[1], col[2]);
              doc.text(String.fromCharCode(node.sym), x + padL, y + shiftY, { baseline: "alphabetic", charSpace: 0 });
            } else {
              drawTextRunMm(doc, node.text || "", x + padL, y, "times", node.italic ? "italic" : "normal", symSize, col);
            }
          },
        };
      }

      if (node.type === "custom") {
        const g = node.glyph;
        if (g === "circ") {
          const r = 0.13 * em;
          const w = 0.44 * em;
          return {
            w,
            ascent: baseAsc,
            descent: baseDesc,
            draw(x, y, col) {
              doc.setDrawColor(col[0], col[1], col[2]);
              doc.setLineWidth(Math.max(0.14, 0.055 * em));
              doc.circle(x + w * 0.5, y - axis, r, "S");
            },
          };
        }
        if (g === "parallel") {
          const w = 0.48 * em;
          return {
            w,
            ascent: baseAsc,
            descent: baseDesc,
            draw(x, y, col) {
              doc.setDrawColor(col[0], col[1], col[2]);
              doc.setLineWidth(Math.max(0.14, 0.055 * em));
              doc.line(x + 0.16 * em, y + 0.12 * em, x + 0.16 * em, y - 0.72 * em);
              doc.line(x + 0.32 * em, y + 0.12 * em, x + 0.32 * em, y - 0.72 * em);
            },
          };
        }
        if (g === "triangle") {
          const w = 0.72 * em;
          return {
            w,
            ascent: baseAsc,
            descent: baseDesc,
            draw(x, y, col) {
              const x1 = x + 0.1 * em;
              const x2 = x + 0.62 * em;
              const xm = (x1 + x2) * 0.5;
              const yb = y - 0.04 * em;
              const yt = y - 0.66 * em;
              doc.setDrawColor(col[0], col[1], col[2]);
              doc.setLineWidth(Math.max(0.14, 0.055 * em));
              doc.line(x1, yb, x2, yb);
              doc.line(x2, yb, xm, yt);
              doc.line(xm, yt, x1, yb);
            },
          };
        }
        if (g === "mapsto") {
          const w = 1.15 * em;
          return {
            w,
            ascent: baseAsc,
            descent: baseDesc,
            draw(x, y, col) {
              const cy = y - axis;
              const x0 = x + 0.16 * em;
              const x1 = x + w - 0.16 * em;
              doc.setDrawColor(col[0], col[1], col[2]);
              doc.setLineWidth(Math.max(0.14, 0.055 * em));
              doc.line(x0, cy - 0.14 * em, x0, cy + 0.14 * em);
              doc.line(x0, cy, x1, cy);
              doc.line(x1 - 0.18 * em, cy - 0.14 * em, x1, cy);
              doc.line(x1 - 0.18 * em, cy + 0.14 * em, x1, cy);
            },
          };
        }
        // Floor / ceiling fallback
        const w = 0.36 * em;
        return {
          w,
          ascent: baseAsc,
          descent: baseDesc,
          draw(x, y, col) {
            drawScaledDelimVector(doc, "\\" + g, x, y - baseAsc * 0.9, y + baseDesc * 0.7, sizePt, col);
          },
        };
      }

      if (node.type === "row") {
        const children = (node.children || []).map((c) => buildMathBox(c, sizePt, isDisplay, doc));
        let w = 0;
        let ascent = baseAsc;
        let descent = baseDesc;
        for (const cb of children) {
          w += cb.w;
          if (cb.ascent > ascent) ascent = cb.ascent;
          if (cb.descent > descent) descent = cb.descent;
        }
        return {
          w,
          ascent,
          descent,
          draw(x, y, col) {
            let cx = x;
            for (const cb of children) {
              cb.draw(cx, y, col);
              cx += cb.w;
            }
          },
        };
      }

      if (node.type === "frac") {
        const subPt = Math.max(5.5, sizePt * (isDisplay || node.display ? 0.84 : 0.74));
        const numBox = buildMathBox(node.num, subPt, false, doc);
        const denBox = buildMathBox(node.den, subPt, false, doc);
        const padX = 0.12 * em;
        const barW = Math.max(numBox.w, denBox.w) + padX * 2;
        const lw = Math.max(0.14, 0.055 * em);
        const gap = Math.max(0.32, 0.15 * em);
        const asc = axis + gap + numBox.descent + numBox.ascent;
        const desc = Math.max(baseDesc, gap + denBox.ascent + denBox.descent - axis);
        return {
          w: barW + 0.16 * em,
          ascent: asc,
          descent: desc,
          draw(x, y, col) {
            const x0 = x + 0.08 * em;
            const yBar = y - axis;
            doc.setDrawColor(col[0], col[1], col[2]);
            doc.setLineWidth(lw);
            doc.line(x0, yBar, x0 + barW, yBar);
            numBox.draw(x0 + (barW - numBox.w) * 0.5, yBar - gap - numBox.descent, col);
            denBox.draw(x0 + (barW - denBox.w) * 0.5, yBar + gap + denBox.ascent, col);
          },
        };
      }

      if (node.type === "binom") {
        const subPt = Math.max(5.5, sizePt * 0.78);
        const topBox = buildMathBox(node.num, subPt, false, doc);
        const botBox = buildMathBox(node.den, subPt, false, doc);
        const innerW = Math.max(topBox.w, botBox.w);
        const gap = 0.16 * em;
        const asc = axis + gap + topBox.descent + topBox.ascent;
        const desc = Math.max(baseDesc, gap + botBox.ascent + botBox.descent - axis);
        const delimW = getDelimWidthMm("(", asc + desc, sizePt);
        const totalW = delimW * 2 + innerW + 0.24 * em;
        return {
          w: totalW,
          ascent: asc,
          descent: desc,
          draw(x, y, col) {
            drawScaledDelimVector(doc, "(", x, y - asc, y + desc, sizePt, col);
            topBox.draw(x + delimW + 0.12 * em + (innerW - topBox.w) * 0.5, y - axis - gap - topBox.descent, col);
            botBox.draw(x + delimW + 0.12 * em + (innerW - botBox.w) * 0.5, y - axis + gap + botBox.ascent, col);
            drawScaledDelimVector(doc, ")", x + delimW + 0.24 * em + innerW, y - asc, y + desc, sizePt, col);
          },
        };
      }

      if (node.type === "sqrt") {
        const bodyBox = buildMathBox(node.body, sizePt, isDisplay, doc);
        const lw = Math.max(0.14, 0.055 * em);
        const padTop = 0.16 * em;
        const asc = bodyBox.ascent + padTop;
        const desc = bodyBox.descent;
        const hookW = Math.max(1.3, 0.52 * em);
        let idxBox = null;
        let idxExtraW = 0;
        if (node.index) {
          idxBox = buildMathBox(node.index, Math.max(4.8, sizePt * 0.58), false, doc);
          idxExtraW = Math.max(0, idxBox.w - hookW * 0.36);
        }
        const totalW = idxExtraW + hookW + bodyBox.w + 0.18 * em;
        return {
          w: totalW,
          ascent: Math.max(asc, idxBox ? idxBox.ascent + asc * 0.35 : 0),
          descent: desc,
          draw(x, y, col) {
            const hx = x + idxExtraW;
            const yTop = y - asc + lw;
            const yBot = y + desc * 0.65;
            const yMid = y - (asc - lw) * 0.38;
            doc.setDrawColor(col[0], col[1], col[2]);
            doc.setLineWidth(lw);
            doc.line(hx, yMid, hx + hookW * 0.24, yMid - 0.06 * em);
            doc.line(hx + hookW * 0.24, yMid - 0.06 * em, hx + hookW * 0.54, yBot);
            doc.line(hx + hookW * 0.54, yBot, hx + hookW, yTop);
            doc.line(hx + hookW, yTop, hx + hookW + bodyBox.w + 0.12 * em, yTop);
            if (idxBox) {
              idxBox.draw(hx + hookW * 0.28 - idxBox.w, yMid - 0.16 * em, col);
            }
            bodyBox.draw(hx + hookW + 0.06 * em, y, col);
          },
        };
      }

      if (node.type === "accent") {
        const bodyBox = buildMathBox(node.body, sizePt, isDisplay, doc);
        const lw = Math.max(0.14, 0.055 * em);
        const extraAsc = 0.24 * em;
        return {
          w: bodyBox.w,
          ascent: bodyBox.ascent + extraAsc,
          descent: bodyBox.descent,
          draw(x, y, col) {
            bodyBox.draw(x, y, col);
            const yLine = y - bodyBox.ascent - 0.12 * em;
            doc.setDrawColor(col[0], col[1], col[2]);
            doc.setLineWidth(lw);
            if (node.accent === "hat" || node.accent === "widehat") {
              const xm = x + bodyBox.w * 0.5;
              const yPeak = yLine - 0.16 * em;
              doc.line(x + 0.06 * em, yLine, xm, yPeak);
              doc.line(xm, yPeak, x + bodyBox.w - 0.06 * em, yLine);
            } else if (node.accent === "tilde") {
              const q = bodyBox.w * 0.25;
              doc.line(x + 0.04 * em, yLine, x + q, yLine - 0.1 * em);
              doc.line(x + q, yLine - 0.1 * em, x + q * 3, yLine + 0.06 * em);
              doc.line(x + q * 3, yLine + 0.06 * em, x + bodyBox.w - 0.04 * em, yLine - 0.04 * em);
            } else if (node.accent === "vec") {
              doc.line(x + 0.04 * em, yLine, x + bodyBox.w - 0.04 * em, yLine);
              doc.line(x + bodyBox.w - 0.2 * em, yLine - 0.1 * em, x + bodyBox.w - 0.04 * em, yLine);
            } else {
              doc.line(x + 0.03 * em, yLine, x + bodyBox.w - 0.03 * em, yLine);
            }
          },
        };
      }

      if (node.type === "delim") {
        const bodyBox = buildMathBox(node.body, sizePt, isDisplay, doc);
        const h = bodyBox.ascent + bodyBox.descent;
        const lwW = getDelimWidthMm(node.left, h, sizePt);
        const rwW = getDelimWidthMm(node.right, h, sizePt);
        const pad = 0.08 * em;
        return {
          w: lwW + rwW + bodyBox.w + (lwW > 0 ? pad : 0) + (rwW > 0 ? pad : 0),
          ascent: bodyBox.ascent,
          descent: bodyBox.descent,
          draw(x, y, col) {
            let cx = x;
            if (lwW > 0) {
              drawScaledDelimVector(doc, node.left, cx, y - bodyBox.ascent, y + bodyBox.descent, sizePt, col);
              cx += lwW + pad;
            }
            bodyBox.draw(cx, y, col);
            cx += bodyBox.w;
            if (rwW > 0) {
              drawScaledDelimVector(doc, node.right, cx + pad, y - bodyBox.ascent, y + bodyBox.descent, sizePt, col);
            }
          },
        };
      }

      if (node.type === "env") {
        const rowsBoxes = (node.rows || []).map((row) => row.map((cell) => buildMathBox(cell, sizePt, false, doc)));
        const maxCols = rowsBoxes.reduce((m, r) => Math.max(m, r.length), 0);
        const colWidths = new Array(maxCols).fill(0);
        const rowMetrics = rowsBoxes.map((row) => {
          let asc = baseAsc;
          let desc = baseDesc;
          row.forEach((cb, cIdx) => {
            if (cb.w > colWidths[cIdx]) colWidths[cIdx] = cb.w;
            if (cb.ascent > asc) asc = cb.ascent;
            if (cb.descent > desc) desc = cb.descent;
          });
          return { asc, desc };
        });
        const colGap = 0.55 * em;
        const rowGap = 0.24 * em;
        const innerW = colWidths.reduce((s, w) => s + w, 0) + Math.max(0, maxCols - 1) * colGap;
        const totalH = rowMetrics.reduce((s, m) => s + m.asc + m.desc, 0) + Math.max(0, rowMetrics.length - 1) * rowGap;
        const asc = totalH * 0.5 + axis;
        const desc = totalH * 0.5 - axis;

        const isCases = node.env === "cases";
        const isPmat = node.env === "pmatrix";
        const isBmat = node.env === "bmatrix";
        const lDelim = isCases ? "{" : isPmat ? "(" : isBmat ? "[" : ".";
        const rDelim = isPmat ? ")" : isBmat ? "]" : ".";
        const lW = getDelimWidthMm(lDelim, totalH, sizePt);
        const rW = getDelimWidthMm(rDelim, totalH, sizePt);
        const pad = lW > 0 ? 0.14 * em : 0;

        return {
          w: lW + pad + innerW + (rW > 0 ? pad + rW : 0),
          ascent: asc,
          descent: desc,
          draw(x, y, col) {
            const yTop = y - asc;
            const yBot = y + desc;
            if (lW > 0) {
              drawScaledDelimVector(doc, lDelim, x, yTop, yBot, sizePt, col);
            }
            const startX = x + lW + pad;
            let ry = yTop;
            rowsBoxes.forEach((row, rIdx) => {
              const rm = rowMetrics[rIdx];
              const rowBaseY = ry + rm.asc;
              let cx = startX;
              row.forEach((cb, cIdx) => {
                cb.draw(cx, rowBaseY, col);
                cx += colWidths[cIdx] + colGap;
              });
              ry += rm.asc + rm.desc + rowGap;
            });
            if (rW > 0) {
              drawScaledDelimVector(doc, rDelim, startX + innerW + pad, yTop, yBot, sizePt, col);
            }
          },
        };
      }

      if (node.type === "script") {
        const baseBox = buildMathBox(node.base, sizePt, isDisplay, doc);
        const subPt = Math.max(5, sizePt * 0.68);
        const subBox = node.sub ? buildMathBox(node.sub, subPt, false, doc) : null;
        const supBox = node.sup ? buildMathBox(node.sup, subPt, false, doc) : null;

        const baseIsLimitOp =
          isDisplay &&
          ((node.base.type === "func" && node.base.isLimitOp) ||
            (node.base.type === "sym" && TEX_LIMIT_OPS.has(node.base.cmd)));

        if (baseIsLimitOp) {
          const maxW = Math.max(baseBox.w, subBox ? subBox.w : 0, supBox ? supBox.w : 0);
          const vGap = 0.14 * em;
          const asc = baseBox.ascent + (supBox ? vGap + supBox.descent + supBox.ascent : 0);
          const desc = baseBox.descent + (subBox ? vGap + subBox.ascent + subBox.descent : 0);
          return {
            w: maxW + 0.12 * em,
            ascent: asc,
            descent: desc,
            draw(x, y, col) {
              baseBox.draw(x + (maxW - baseBox.w) * 0.5, y, col);
              if (supBox) supBox.draw(x + (maxW - supBox.w) * 0.5, y - baseBox.ascent - vGap - supBox.descent, col);
              if (subBox) subBox.draw(x + (maxW - subBox.w) * 0.5, y + baseBox.descent + vGap + subBox.ascent, col);
            },
          };
        }

        const subShift = 0.25 * em;
        const supShift = Math.max(0.36 * em, baseBox.ascent * 0.58);
        const scriptW = Math.max(subBox ? subBox.w : 0, supBox ? supBox.w : 0);
        const asc = Math.max(baseBox.ascent, supBox ? supShift + supBox.ascent : 0);
        const desc = Math.max(baseBox.descent, subBox ? subShift + subBox.descent : 0);

        return {
          w: baseBox.w + scriptW,
          ascent: asc,
          descent: desc,
          draw(x, y, col) {
            baseBox.draw(x, y, col);
            const sx = x + baseBox.w;
            if (subBox) subBox.draw(sx, y + subShift, col);
            if (supBox) supBox.draw(sx, y - supShift, col);
          },
        };
      }

      return { w: 0, ascent: baseAsc, descent: baseDesc, draw() {} };
    }

    function layoutDisplayMathLines(rawTex, maxWidthMm, basePt, doc) {
      const ast = parseTexAst(rawTex);
      const box = buildMathBox(ast, basePt, true, doc);
      if (box.w <= maxWidthMm || maxWidthMm <= 0) {
        return {
          lines: [{ width: box.w, ascent: box.ascent, descent: box.descent, items: [{ box, xOffset: 0 }] }],
          scale: 1,
        };
      }
      // If slightly too wide for column, scale font cleanly down to fit without overflow (min 64%)
      const ratio = Math.max(0.64, maxWidthMm / box.w);
      const scaledBox = buildMathBox(ast, basePt * ratio, true, doc);
      return {
        lines: [{ width: scaledBox.w, ascent: scaledBox.ascent, descent: scaledBox.descent, items: [{ box: scaledBox, xOffset: 0 }] }],
        scale: ratio,
      };
    }

    /* ---------------- Rich Prose + Inline Math Paragraph Wrapper ---------------- */

    function buildInlineAtomsFromText(text, tokensHandled, sizePt, font, style, doc) {
      return tokenizeMath(String(text || "").replace(/\r\n/g, "\n"));
    }

    function layoutRichParagraphs(rawText, maxWidthMm, basePt, doc, opts = {}) {
      const text = String(rawText ?? "").replace(/\r\n/g, "\n");
      if (!text.trim()) return [];

      const proseFont = opts.font || "helvetica";
      const proseStyle = opts.style || "normal";
      const spaceW = measureTextRunMm(doc, " ", proseFont, proseStyle, basePt);
      const em = basePt * PDF_PT_TO_MM;
      const defaultAsc = 0.78 * em;
      const defaultDesc = 0.24 * em;

      const tokens = tokenizeMath(text);
      const blocks = [];
      let currentInlineItems = [];

      const flushInlineParagraph = () => {
        if (currentInlineItems.length === 0) return;
        const lines = [];
        let curLine = { items: [], w: 0, ascent: defaultAsc, descent: defaultDesc };

        const pushLine = () => {
          while (curLine.items.length > 0 && curLine.items[curLine.items.length - 1].isSpace) {
            const popped = curLine.items.pop();
            curLine.w -= popped.w;
          }
          if (curLine.items.length > 0) {
            lines.push(curLine);
          }
          curLine = { items: [], w: 0, ascent: defaultAsc, descent: defaultDesc };
        };

        for (const item of currentInlineItems) {
          if (item.kind === "br") {
            pushLine();
            continue;
          }
          if (item.isSpace && curLine.items.length === 0) continue;

          if (curLine.items.length > 0 && !item.isSpace && curLine.w + item.w > maxWidthMm + 0.05) {
            pushLine();
          }

          curLine.items.push(item);
          curLine.w += item.w;
          if (item.ascent > curLine.ascent) curLine.ascent = item.ascent;
          if (item.descent > curLine.descent) curLine.descent = item.descent;
        }
        pushLine();

        if (lines.length > 0) {
          blocks.push({ type: "para", lines });
        }
        currentInlineItems = [];
      };

      const pushWordSegment = (wordStr) => {
        const w = measureTextRunMm(doc, wordStr, proseFont, proseStyle, basePt);
        currentInlineItems.push({
          kind: "text",
          text: wordStr,
          font: proseFont,
          style: proseStyle,
          sizePt: basePt,
          w,
          ascent: defaultAsc,
          descent: defaultDesc,
          isSpace: false,
        });
      };

      const pushSpaceSegment = () => {
        currentInlineItems.push({
          kind: "space",
          w: spaceW,
          ascent: defaultAsc,
          descent: defaultDesc,
          isSpace: true,
        });
      };

      for (let idx = 0; idx < tokens.length; idx += 1) {
        const tok = tokens[idx];
        if (tok.type === "display") {
          flushInlineParagraph();
          const disp = layoutDisplayMathLines(tok.value, maxWidthMm, basePt * 1.03, doc);
          blocks.push({ type: "display", lines: disp.lines });
        } else if (tok.type === "inline") {
          const ast = parseTexAst(tok.value);
          let box = buildMathBox(ast, basePt, false, doc);
          let gluePunct = "";
          const nextTok = tokens[idx + 1];
          if (nextTok && nextTok.type === "text") {
            const pm = nextTok.value.match(/^([.,;:!?)\]]+)/);
            if (pm) {
              gluePunct = pm[1];
              nextTok.value = nextTok.value.slice(pm[1].length);
            }
          }
          // If an inline equation is wider than a full column (e.g. long chain), break top-level row pieces
          if (box.w > maxWidthMm && ast && ast.type === "row" && Array.isArray(ast.children) && ast.children.length > 2) {
            let chunkNodes = [];
            const flushChunk = (trailing) => {
              if (chunkNodes.length === 0) return;
              const subAst = chunkNodes.length === 1 ? chunkNodes[0] : { type: "row", children: chunkNodes };
              let subBox = buildMathBox(subAst, basePt, false, doc);
              if (subBox.w > maxWidthMm) {
                const ratio = Math.max(0.7, maxWidthMm / subBox.w);
                subBox = buildMathBox(subAst, basePt * ratio, false, doc);
              }
              const pw = trailing ? measureTextRunMm(doc, trailing, proseFont, proseStyle, basePt) : 0;
              currentInlineItems.push({
                kind: "math",
                box: subBox,
                glue: trailing,
                glueFont: proseFont,
                glueStyle: proseStyle,
                sizePt: basePt,
                w: subBox.w + pw,
                ascent: Math.max(defaultAsc, subBox.ascent),
                descent: Math.max(defaultDesc, subBox.descent),
                isSpace: false,
              });
              chunkNodes = [];
            };
            let estW = 0;
            for (let ci = 0; ci < ast.children.length; ci += 1) {
              const chNode = ast.children[ci];
              const chBox = buildMathBox(chNode, basePt, false, doc);
              if (chunkNodes.length > 0 && estW + chBox.w > maxWidthMm * 0.85 && (chNode.type === "rel" || chNode.type === "op" || chNode.type === "sym" || chNode.type === "punct")) {
                flushChunk("");
                estW = 0;
              }
              chunkNodes.push(chNode);
              estW += chBox.w;
            }
            flushChunk(gluePunct);
          } else {
            if (box.w > maxWidthMm) {
              const ratio = Math.max(0.68, maxWidthMm / box.w);
              box = buildMathBox(ast, basePt * ratio, false, doc);
            }
            const pw = gluePunct ? measureTextRunMm(doc, gluePunct, proseFont, proseStyle, basePt) : 0;
            currentInlineItems.push({
              kind: "math",
              box,
              glue: gluePunct,
              glueFont: proseFont,
              glueStyle: proseStyle,
              sizePt: basePt,
              w: box.w + pw,
              ascent: Math.max(defaultAsc, box.ascent),
              descent: Math.max(defaultDesc, box.descent),
              isSpace: false,
            });
          }
        } else {
          const paraChunks = tok.value.split(/\n{2,}/);
          paraChunks.forEach((chunk, chunkIdx) => {
            if (chunkIdx > 0) flushInlineParagraph();
            if (!chunk) return;
            const withNb = chunk
              .replace(/ ([;:?!])/g, "\u00A0$1")
              .replace(/\b([A-D]\)) $/g, "$1\u00A0");
            const subLines = withNb.split("\n");
            subLines.forEach((subLine, sIdx) => {
              if (sIdx > 0) {
                currentInlineItems.push({ kind: "br" });
              }
              const parts = subLine.split(/( +)/);
              for (const p of parts) {
                if (!p) continue;
                if (/^ +$/.test(p)) {
                  pushSpaceSegment();
                } else {
                  pushWordSegment(p);
                }
              }
            });
          });
        }
      }
      flushInlineParagraph();
      return blocks;
    }

    function measureRichBlocksHeight(blocks, basePt, paraGapMm, lineLeadingRatio = 1.32) {
      if (!blocks || blocks.length === 0) return 0;
      const minLineH = basePt * PDF_PT_TO_MM * lineLeadingRatio;
      let total = 0;
      blocks.forEach((blk, bIdx) => {
        if (bIdx > 0) total += paraGapMm;
        if (blk.type === "display") {
          blk.lines.forEach((ln, lIdx) => {
            if (lIdx > 0) total += 1.0;
            total += Math.max(minLineH, ln.ascent + ln.descent + 1.0);
          });
        } else {
          blk.lines.forEach((ln) => {
            total += Math.max(minLineH, ln.ascent + ln.descent + 0.55);
          });
        }
      });
      return total;
    }

    function drawRichBlocks(doc, blocks, x, yStart, maxW, basePt, paraGapMm, colorRgb, lineLeadingRatio = 1.32) {
      if (!blocks || blocks.length === 0) return yStart;
      const minLineH = basePt * PDF_PT_TO_MM * lineLeadingRatio;
      let y = yStart;
      blocks.forEach((blk, bIdx) => {
        if (bIdx > 0) y += paraGapMm;
        if (blk.type === "display") {
          blk.lines.forEach((ln, lIdx) => {
            if (lIdx > 0) y += 1.0;
            const lineH = Math.max(minLineH, ln.ascent + ln.descent + 1.0);
            const baselineY = y + Math.max(ln.ascent + 0.3, (lineH + ln.ascent - ln.descent) * 0.5);
            const startX = x + Math.max(0, (maxW - ln.width) * 0.5);
            for (const it of ln.items) {
              it.box.draw(startX + (it.xOffset || 0), baselineY, colorRgb);
            }
            y += lineH;
          });
        } else {
          blk.lines.forEach((ln) => {
            const contentH = ln.ascent + ln.descent;
            const lineH = Math.max(minLineH, contentH + 0.55);
            const baselineY = y + ln.ascent + (lineH - contentH) * 0.38;
            let cx = x;
            for (const it of ln.items) {
              if (it.isSpace) {
                cx += it.w;
              } else if (it.kind === "text") {
                drawTextRunMm(doc, it.text, cx, baselineY, it.font, it.style, it.sizePt, colorRgb);
                cx += it.w;
              } else if (it.kind === "math") {
                it.box.draw(cx, baselineY, colorRgb);
                if (it.glue) {
                  drawTextRunMm(doc, it.glue, cx + it.box.w, baselineY, it.glueFont, it.glueStyle, it.sizePt, colorRgb);
                }
                cx += it.w;
              }
            }
            y += lineH;
          });
        }
      });
      return y;
    }

    function getProvenanceBadgeColors(rawProv, pal) {
      const key = String(rawProv || "").trim().toLowerCase();
      let label = rawProv || (state.langMode === "fr" ? "Autre" : "Other");
      let kind = "other";
      if (key.includes("moroccan")) {
        label = state.langMode === "fr" ? "Maroc" : "Moroccan";
        kind = "moroccan";
      } else if (key.includes("sat")) {
        label = "SAT";
        kind = "sat";
      } else if (key.includes("opendoors")) {
        label = "OpenDoors";
        kind = "opendoors";
      } else if (key.includes("imo")) {
        label = "IMO Shortlist";
        kind = "imo";
      } else {
        label = state.langMode === "fr" ? "Autre" : "Other";
      }

      if (pal.bw) {
        if (kind === "moroccan") return { label, bg: [15, 23, 42], fg: [255, 255, 255], border: [15, 23, 42] };
        if (kind === "other") return { label, bg: [226, 232, 240], fg: [0, 0, 0], border: [15, 23, 42] };
        return { label, bg: [255, 255, 255], fg: [0, 0, 0], border: [0, 0, 0] };
      }
      if (kind === "moroccan") return { label, bg: [220, 252, 231], fg: [20, 83, 45], border: [134, 239, 172] };
      if (kind === "sat") return { label, bg: [219, 234, 254], fg: [30, 58, 138], border: [147, 197, 253] };
      if (kind === "opendoors") return { label, bg: [243, 232, 255], fg: [88, 28, 135], border: [216, 180, 254] };
      if (kind === "imo") return { label, bg: [254, 243, 199], fg: [120, 53, 15], border: [252, 211, 77] };
      return { label, bg: [226, 232, 240], fg: [30, 41, 59], border: [148, 163, 184] };
    }

    function getDifficultyBadgeColors(difficulty, pal) {
      if (typeof difficulty !== "number" || !Number.isFinite(difficulty)) return null;
      const label = `AoPS ${formatAopsRating(difficulty)}`;
      if (pal.bw) {
        if (difficulty >= 2.5) return { label, bg: [255, 255, 255], fg: [0, 0, 0], border: [0, 0, 0] };
        return { label, bg: [241, 245, 249], fg: [0, 0, 0], border: [71, 85, 105] };
      }
      if (difficulty >= 3.5) return { label, bg: [254, 226, 226], fg: [153, 27, 27], border: [252, 165, 165] };
      if (difficulty >= 2.5) return { label, bg: [255, 237, 213], fg: [154, 52, 18], border: [253, 186, 116] };
      if (difficulty >= 1.75) return { label, bg: [254, 243, 199], fg: [146, 64, 14], border: [252, 211, 77] };
      if (difficulty >= 1.0) return { label, bg: [219, 234, 254], fg: [30, 64, 175], border: [147, 197, 253] };
      return { label, bg: [220, 252, 231], fg: [22, 101, 52], border: [134, 239, 172] };
    }

    function drawVectorBadge(doc, x, yBase, label, badgeSpec, fontSizePt) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(fontSizePt);
      const padX = 1.6;
      const w = doc.getTextWidth(label) + padX * 2;
      const h = fontSizePt * PDF_PT_TO_MM * 1.48;
      const yTop = yBase - h * 0.77;
      doc.setFillColor(badgeSpec.bg[0], badgeSpec.bg[1], badgeSpec.bg[2]);
      doc.setDrawColor(badgeSpec.border[0], badgeSpec.border[1], badgeSpec.border[2]);
      doc.setLineWidth(0.24);
      doc.roundedRect(x, yTop, w, h, 0.9, 0.9, "FD");
      doc.setTextColor(badgeSpec.fg[0], badgeSpec.fg[1], badgeSpec.fg[2]);
      doc.text(label, x + padX, yBase, { baseline: "alphabetic", charSpace: 0 });
      return w;
    }

    function drawBilingualColumnPlan(doc, colPlan, x, yStart, colW, basePt, pal, labelSizePt) {
      if (!colPlan) return yStart;
      if (colPlan.mode === "single") {
        let y = yStart;
        if (colPlan.note) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(labelSizePt);
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          doc.text(colPlan.note, x, y + 2.4, { baseline: "alphabetic", charSpace: 0 });
          y += 3.8;
        }
        return drawRichBlocks(doc, colPlan.cols[0].blocks, x, y, colW, basePt, colPlan.paraGap, pal.ink);
      }
      // Side-by-side EN | FR
      let y = yStart;
      if (colPlan.showHeaders) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(labelSizePt);
        doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
        doc.text("ENGLISH", x, y + 2.5, { baseline: "alphabetic", charSpace: 0 });
        doc.text("FRANÇAIS", x + colPlan.subW + colPlan.divGap, y + 2.5, { baseline: "alphabetic", charSpace: 0 });
        y += 3.8;
      }
      const leftYEnd = drawRichBlocks(doc, colPlan.cols[0].blocks, x, y, colPlan.subW, basePt, colPlan.paraGap, pal.ink);
      const rightYEnd = drawRichBlocks(doc, colPlan.cols[1].blocks, x + colPlan.subW + colPlan.divGap, y, colPlan.subW, basePt, colPlan.paraGap, pal.ink);
      const divX = x + colPlan.subW + colPlan.divGap * 0.5;
      const yBot = Math.max(leftYEnd, rightYEnd);
      doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
      doc.setLineWidth(0.2);
      doc.line(divX, y, divX, yBot);
      return yBot;
    }

    function planBilingualBlock(enText, frText, opts, availW, basePt, doc, labelSizePt) {
      const resolved = resolveLanguagesForSection({
        synEn: opts.synEn,
        synFr: opts.synFr,
        allowTranslation: opts.allowTranslation,
      });
      const paraGap = basePt * PDF_PT_TO_MM * 0.42;
      if (resolved.langs.length === 1) {
        const lang = resolved.langs[0];
        const rawTxt = lang === "fr" ? frText : enText;
        const blocks = layoutRichParagraphs(rawTxt, availW, basePt, doc);
        const h = measureRichBlocksHeight(blocks, basePt, paraGap) + (resolved.fallbackNote && !opts.hideHeaders ? 3.8 : 0);
        return {
          mode: "single",
          note: resolved.fallbackNote && !opts.hideHeaders ? resolved.fallbackNote : "",
          cols: [{ lang, blocks }],
          paraGap,
          h,
        };
      }
      const divGap = Math.max(3.6, availW * 0.032);
      const subW = (availW - divGap) * 0.5;
      const leftBlocks = layoutRichParagraphs(enText, subW, basePt, doc);
      const rightBlocks = layoutRichParagraphs(frText, subW, basePt, doc);
      const leftH = measureRichBlocksHeight(leftBlocks, basePt, paraGap);
      const rightH = measureRichBlocksHeight(rightBlocks, basePt, paraGap);
      const showHeaders = !opts.hideHeaders;
      return {
        mode: "both",
        showHeaders,
        divGap,
        subW,
        cols: [
          { lang: "en", blocks: leftBlocks },
          { lang: "fr", blocks: rightBlocks },
        ],
        paraGap,
        h: Math.max(leftH, rightH) + (showHeaders ? 3.8 : 0),
      };
    }

    function buildVectorExerciseModel(rec, displayNum, colW, basePt, doc, pal) {
      const raw = rec.raw;
      const id = typeof raw.exercise_id === "string" ? raw.exercise_id : `(index ${rec.indexInFile})`;
      const isCompactCol = colW < 105;
      const labelSizePt = Math.max(6.2, basePt * 0.72);
      const headSizePt = Math.max(8.5, basePt * 1.12);
      const badgePt = Math.max(6.2, basePt * 0.7);
      const metaPt = Math.max(6.2, basePt * 0.72);

      const exHeading = state.langMode === "fr" ? `Exercice ${displayNum}` : `Exercise ${displayNum}`;
      const solHeading = state.langMode === "fr" ? "Corrigé" : "Solution";
      const provBadge = getProvenanceBadgeColors(raw.source_provenance, pal);
      const diffBadge = getDifficultyBadgeColors(raw.difficulty, pal);

      // Metadata line on header
      const metaParts = [];
      if (state.pdfShowMeta) {
        metaParts.push(id);
        if (raw.best_matching_chapter) metaParts.push(raw.best_matching_chapter);
      }
      if (state.showOriginLabels && typeof raw.statement_is_synthetic_en === "boolean") {
        const f = (v) => (v === true ? "syn" : "orig");
        metaParts.push(`Q EN:${f(raw.statement_is_synthetic_en)} FR:${f(raw.statement_is_synthetic_fr)} | A EN:${f(raw.solution_is_synthetic_en)} FR:${f(raw.solution_is_synthetic_fr)}`);
      }
      const metaText = metaParts.join(" · ");

      // Measure header height (can wrap metadata onto a second line in narrow 2-col layout)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(headSizePt);
      const titleW = doc.getTextWidth(exHeading);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(badgePt);
      const provW = doc.getTextWidth(provBadge.label) + 3.2;
      const diffW = diffBadge ? doc.getTextWidth(diffBadge.label) + 3.2 : 0;
      const leftRowW = titleW + 2.2 + provW + (diffW > 0 ? 1.6 + diffW : 0);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(metaPt);
      const metaW = metaText ? doc.getTextWidth(metaText) : 0;
      const metaOnSecondLine = Boolean(metaText && leftRowW + 4 + metaW > colW);
      const headerH = metaOnSecondLine ? 8.8 : 5.4;

      const subqArr = Array.isArray(raw.sub_questions) ? raw.sub_questions : [];
      const activeLang = state.langMode === "fr" ? "fr" : "en";
      const stmtPrimary =
        (activeLang === "fr" ? raw.statement_fr : raw.statement_en) || raw.statement_en || raw.statement_fr || "";
      const solPrimary =
        (activeLang === "fr" ? raw.solution_fr : raw.solution_en) || raw.solution_en || raw.solution_fr || "";
      const subqTextLen = subqArr.reduce((acc, sq) => {
        if (!isPlainObject(sq)) return acc;
        const t = (activeLang === "fr" ? sq.statement_fr : sq.statement_en) || sq.statement_en || sq.statement_fr || "";
        return acc + t.length;
      }, 0);
      const validFigs = Array.isArray(raw.figures)
        ? raw.figures.filter((f) => isPlainObject(f) && typeof f.data_uri === "string" && JPEG_DATA_URI_RE.test(f.data_uri))
        : [];
      const stmtDisplayEqs = (stmtPrimary.match(/\$\$|\\\[/g) || []).length;
      const solDisplayEqs = (solPrimary.match(/\$\$|\\\[/g) || []).length;

      const canSideBySideSolution =
        state.pdfShowSolutions &&
        state.pdfColumns === 1 &&
        state.langMode !== "both" &&
        validFigs.length <= 1 &&
        subqArr.length <= 2 &&
        stmtPrimary.length + subqTextLen <= 520 &&
        solPrimary.length <= 620 &&
        stmtDisplayEqs <= 2 &&
        solDisplayEqs <= 3;

      const buildQuestionColumnBlocks = (qWidth) => {
        const qBlocks = [];
        const canFloatFig =
          !canSideBySideSolution &&
          state.langMode !== "both" &&
          state.pdfColumns !== 2 &&
          validFigs.length === 1;

        if (canFloatFig) {
          const fig = validFigs[0];
          const aspect = Number.isInteger(fig.width) && Number.isInteger(fig.height) && fig.height > 0 ? fig.width / fig.height : 1.35;
          const figW = Math.min(qWidth * 0.34, 52);
          const figH = Math.min(48, figW / Math.max(0.4, aspect));
          const drawFigW = figH * Math.max(0.4, aspect);
          const textW = qWidth - drawFigW - 4;
          const stmtPlan = planBilingualBlock(
            raw.statement_en,
            raw.statement_fr,
            { synEn: raw.statement_is_synthetic_en, synFr: raw.statement_is_synthetic_fr, allowTranslation: state.showStatementTranslations },
            textW,
            basePt,
            doc,
            labelSizePt
          );
          const figLabel = typeof fig.label === "string" ? fig.label : "Figure 1";
          const totalFigBoxH = figH + 5.2;
          qBlocks.push({
            type: "stmtFloatFig",
            stmtPlan,
            textW,
            fig,
            drawFigW,
            figH,
            figLabel,
            h: Math.max(stmtPlan.h, totalFigBoxH),
          });
        } else {
          const stmtPlan = planBilingualBlock(
            raw.statement_en,
            raw.statement_fr,
            { synEn: raw.statement_is_synthetic_en, synFr: raw.statement_is_synthetic_fr, allowTranslation: state.showStatementTranslations },
            qWidth,
            basePt,
            doc,
            labelSizePt
          );
          qBlocks.push({ type: "stmt", stmtPlan, h: stmtPlan.h });
        }

        // Sub-questions
        if (subqArr.length > 0) {
          const labelW = 6.8;
          const sqPlanItems = [];
          let sqTotalH = 0;
          subqArr.forEach((sq, idx) => {
            if (!isPlainObject(sq)) return;
            const plan = planBilingualBlock(
              sq.statement_en,
              sq.statement_fr,
              {
                hideHeaders: true,
                synEn: raw.statement_is_synthetic_en,
                synFr: raw.statement_is_synthetic_fr,
                allowTranslation: state.showStatementTranslations,
              },
              qWidth - labelW,
              basePt,
              doc,
              labelSizePt
            );
            sqPlanItems.push({ label: sq.label || "•", plan });
            sqTotalH += Math.max(4.5, plan.h) + (idx > 0 ? 1.8 : 0);
          });
          if (sqPlanItems.length > 0) {
            qBlocks.push({ type: "subq", labelW, items: sqPlanItems, h: sqTotalH });
          }
        }

        // Non-floated figures
        if (!canFloatFig && validFigs.length > 0) {
          const perRow = validFigs.length === 1 ? 1 : Math.min(2, validFigs.length);
          const figGap = 3.5;
          const cellW = (qWidth - (perRow - 1) * figGap) / perRow;
          const maxFigH = validFigs.length === 1 ? (isCompactCol ? 42 : 52) : 38;
          const rows = [];
          let figsTotalH = 0;
          for (let i = 0; i < validFigs.length; i += perRow) {
            const slice = validFigs.slice(i, i + perRow).map((fig, idxOffset) => {
              const aspect = Number.isInteger(fig.width) && Number.isInteger(fig.height) && fig.height > 0 ? fig.width / fig.height : 1.35;
              let drawW = Math.min(cellW - 3, isCompactCol ? cellW - 2 : 76);
              let drawH = drawW / Math.max(0.4, aspect);
              if (drawH > maxFigH) {
                drawH = maxFigH;
                drawW = drawH * Math.max(0.4, aspect);
              }
              return {
                fig,
                label: typeof fig.label === "string" ? fig.label : `Figure ${i + idxOffset + 1}`,
                drawW,
                drawH,
              };
            });
            const rowH = slice.reduce((m, f) => Math.max(m, f.drawH), 0) + 5.2;
            rows.push({ slice, rowH });
            figsTotalH += rowH + (rows.length > 1 ? 2.5 : 0);
          }
          qBlocks.push({ type: "figures", rows, perRow, cellW, figGap, h: figsTotalH });
        }

        // Open theorem hints (one block per theorem card so multi-theorem panels break cleanly across pages)
        const isHintsOpen = state.pdfPrintHints && state.openHints.has(rec.key);
        const theorems = Array.isArray(raw.recommended_theorems)
          ? raw.recommended_theorems.filter((t) => typeof t === "string" && t.trim())
          : [];
        if (theorems.length > 0 && isHintsOpen) {
          const thUi = getTheoremUiStrings(theorems.length);
          const hintPt = Math.max(6.8, basePt * 0.9);
          const innerW = qWidth - 5.2;
          theorems.forEach((thId, thIdx) => {
            const th = state.theoremsById.get(thId);
            if (!th) {
              qBlocks.push({
                type: "hintCard",
                headerLabel: thIdx === 0 ? thUi.panelLabel : "",
                title: thId,
                entries: [],
                hintPt,
                h: thIdx === 0 ? 10.5 : 7.0,
              });
              return;
            }
            const isBoth = state.langMode === "both";
            const title =
              state.langMode === "fr"
                ? th.name_fr || th.name_en
                : isBoth && th.name_fr && th.name_fr !== th.name_en
                  ? `${th.name_en} / ${th.name_fr}`
                  : th.name_en || th.name_fr;
            const entries = [];
            const addEntry = (tag, enT, frT) => {
              const showEn = state.langMode !== "fr";
              const showFr = state.langMode === "fr" || state.langMode === "both";
              const enContent = enT || (state.langMode === "en" ? frT : "");
              const frContent = frT || (state.langMode === "fr" ? enT : "");
              const chunks = [];
              if (showEn && enContent) {
                chunks.push({ prefix: isBoth ? "EN: " : "", blocks: layoutRichParagraphs(enContent, innerW - (isBoth ? 6 : 0), hintPt, doc) });
              }
              if (showFr && frContent) {
                chunks.push({ prefix: isBoth ? "FR: " : "", blocks: layoutRichParagraphs(frContent, innerW - (isBoth ? 6 : 0), hintPt, doc) });
              }
              if (chunks.length > 0) {
                let chH = 3.2;
                chunks.forEach((c) => {
                  chH += measureRichBlocksHeight(c.blocks, hintPt, 1.0) + 0.8;
                });
                entries.push({ tag, chunks, h: chH });
              }
            };
            addEntry(thUi.defTag, th.definition_en, th.definition_fr);
            addEntry(thUi.formulaTag, th.formula_en || th.formula, th.formula_fr || th.formula);
            addEntry(thUi.hintTag, th.general_hint_en, th.general_hint_fr);
            const topHeaderH = thIdx === 0 ? 4.2 : 0;
            const cardH = 3.6 + topHeaderH + 4.4 + entries.reduce((s, e) => s + e.h, 0);
            qBlocks.push({
              type: "hintCard",
              headerLabel: thIdx === 0 ? thUi.panelLabel : "",
              title,
              entries,
              hintPt,
              h: cardH,
            });
          });
        }

        return qBlocks;
      };

      const bodyBlocks = [];
      if (canSideBySideSolution) {
        const qW = colW * 0.51;
        const gapW = 5.0;
        const sW = colW - qW - gapW;
        const qBlocks = buildQuestionColumnBlocks(qW);
        const solPt = Math.max(7.2, basePt * 0.94);
        const solInnerW = sW - 5.2;
        const solPlan = planBilingualBlock(
          raw.solution_en,
          raw.solution_fr,
          { synEn: raw.solution_is_synthetic_en, synFr: raw.solution_is_synthetic_fr, allowTranslation: state.showSolutionTranslations },
          solInnerW,
          solPt,
          doc,
          labelSizePt
        );
        const qH = qBlocks.reduce((s, b, i) => s + b.h + (i > 0 ? 2.4 : 0), 0);
        const solBoxH = solPlan.h + 8.6;
        bodyBlocks.push({
          type: "split",
          qW,
          gapW,
          sW,
          qBlocks,
          solHeading,
          solPlan,
          solPt,
          h: Math.max(qH, solBoxH),
        });
      } else {
        const qBlocks = buildQuestionColumnBlocks(colW);
        bodyBlocks.push(...qBlocks);
        if (state.pdfShowSolutions) {
          const solPt = Math.max(7.2, basePt * 0.95);
          const solInnerW = colW - 5.6;
          const solPlan = planBilingualBlock(
            raw.solution_en,
            raw.solution_fr,
            { synEn: raw.solution_is_synthetic_en, synFr: raw.solution_is_synthetic_fr, allowTranslation: state.showSolutionTranslations },
            solInnerW,
            solPt,
            doc,
            labelSizePt
          );
          bodyBlocks.push({
            type: "solution",
            solHeading,
            solPlan,
            solPt,
            h: solPlan.h + 8.8,
          });
        }
      }

      const bodyH = bodyBlocks.reduce((s, b, i) => s + b.h + (i > 0 ? 2.4 : 0), 0);
      const totalH = headerH + 2.2 + bodyH + 3.2;

      const drawHeader = (x, y) => {
        const baselineY = y + 3.6;
        let cx = x;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(headSizePt);
        doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
        doc.text(exHeading, cx, baselineY, { baseline: "alphabetic", charSpace: 0 });
        cx += doc.getTextWidth(exHeading) + 2.2;

        cx += drawVectorBadge(doc, cx, baselineY, provBadge.label, provBadge, badgePt) + 1.6;
        if (diffBadge) {
          cx += drawVectorBadge(doc, cx, baselineY, diffBadge.label, diffBadge, badgePt) + 1.6;
        }
        if (metaText) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(metaPt);
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          if (metaOnSecondLine) {
            doc.text(metaText, x, y + 7.2, { baseline: "alphabetic", charSpace: 0 });
          } else {
            doc.text(metaText, x + colW, baselineY, { align: "right", baseline: "alphabetic", charSpace: 0 });
          }
        }
        doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
        doc.setLineWidth(0.22);
        doc.line(x, y + headerH, x + colW, y + headerH);
        return y + headerH + 2.0;
      };

      const drawSingleBlock = (blk, x, y, blockW) => {
        if (blk.type === "stmt") {
          drawBilingualColumnPlan(doc, blk.stmtPlan, x, y, blockW, basePt, pal, labelSizePt);
          return y + blk.h;
        }
        if (blk.type === "stmtFloatFig") {
          drawBilingualColumnPlan(doc, blk.stmtPlan, x, y, blk.textW, basePt, pal, labelSizePt);
          const fx = x + blockW - blk.drawFigW - 1.2;
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
          doc.setLineWidth(0.2);
          doc.roundedRect(fx - 1.0, y, blk.drawFigW + 2.0, blk.figH + 1.6, 0.8, 0.8, "FD");
          doc.addImage(blk.fig.data_uri, "JPEG", fx, y + 0.8, blk.drawFigW, blk.figH, undefined, "FAST");
          doc.setFont("helvetica", "italic");
          doc.setFontSize(Math.max(6.2, basePt * 0.74));
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          doc.text(blk.figLabel, fx + blk.drawFigW * 0.5, y + blk.figH + 4.4, { align: "center", baseline: "alphabetic", charSpace: 0 });
          return y + blk.h;
        }
        if (blk.type === "subq") {
          let sy = y;
          blk.items.forEach((sq, idx) => {
            if (idx > 0) sy += 1.8;
            const sqLbl = String(sq.label || "•");
            doc.setFillColor(pal.accentSoft[0], pal.accentSoft[1], pal.accentSoft[2]);
            doc.roundedRect(x, sy + 0.2, 5.2, 3.8, 0.7, 0.7, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(Math.max(6.8, basePt * 0.82));
            doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
            doc.text(sqLbl, x + 2.6, sy + 2.9, { align: "center", baseline: "alphabetic", charSpace: 0 });
            drawBilingualColumnPlan(doc, sq.plan, x + blk.labelW, sy, blockW - blk.labelW, basePt, pal, labelSizePt);
            sy += Math.max(4.5, sq.plan.h);
          });
          return y + blk.h;
        }
        if (blk.type === "figures") {
          let fy = y;
          blk.rows.forEach((row, rIdx) => {
            if (rIdx > 0) fy += 2.5;
            row.slice.forEach((fItem, cIdx) => {
              const cellX = x + cIdx * (blk.cellW + blk.figGap);
              const drawX = blk.perRow === 1 ? x + (blockW - fItem.drawW) * 0.5 : cellX + (blk.cellW - fItem.drawW) * 0.5;
              doc.setFillColor(255, 255, 255);
              doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
              doc.setLineWidth(0.2);
              doc.roundedRect(drawX - 1.2, fy, fItem.drawW + 2.4, fItem.drawH + 1.8, 0.8, 0.8, "FD");
              doc.addImage(fItem.fig.data_uri, "JPEG", drawX, fy + 0.9, fItem.drawW, fItem.drawH, undefined, "FAST");
              doc.setFont("helvetica", "italic");
              doc.setFontSize(Math.max(6.2, basePt * 0.74));
              doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
              doc.text(fItem.label, drawX + fItem.drawW * 0.5, fy + fItem.drawH + 4.4, { align: "center", baseline: "alphabetic", charSpace: 0 });
            });
            fy += row.rowH;
          });
          return y + blk.h;
        }
        if (blk.type === "hintCard") {
          doc.setFillColor(pal.hintBg[0], pal.hintBg[1], pal.hintBg[2]);
          doc.setDrawColor(pal.hintBorder[0], pal.hintBorder[1], pal.hintBorder[2]);
          doc.setLineWidth(0.22);
          doc.roundedRect(x, y, blockW, blk.h, 1.0, 1.0, "FD");
          doc.setFillColor(pal.hintAccent[0], pal.hintAccent[1], pal.hintAccent[2]);
          doc.rect(x, y + 0.8, 0.85, blk.h - 1.6, "F");
          let hy = y + 3.4;
          if (blk.headerLabel) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(labelSizePt);
            doc.setTextColor(pal.hintAccent[0], pal.hintAccent[1], pal.hintAccent[2]);
            doc.text(blk.headerLabel.toUpperCase(), x + 2.8, hy + 0.8, { baseline: "alphabetic", charSpace: 0 });
            hy += 4.2;
          }
          doc.setFont("helvetica", "bold");
          doc.setFontSize(blk.hintPt);
          doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
          doc.text(blk.title, x + 2.8, hy + 2.2, { baseline: "alphabetic", charSpace: 0 });
          hy += 4.2;
          blk.entries.forEach((e) => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(labelSizePt);
            doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
            doc.text(e.tag, x + 2.8, hy + 2.2, { baseline: "alphabetic", charSpace: 0 });
            hy += 3.2;
            e.chunks.forEach((ch) => {
              let cx = x + 2.8;
              if (ch.prefix) {
                doc.setFont("helvetica", "bold");
                doc.setFontSize(labelSizePt);
                doc.setTextColor(pal.hintAccent[0], pal.hintAccent[1], pal.hintAccent[2]);
                doc.text(ch.prefix, cx, hy + 2.4, { baseline: "alphabetic", charSpace: 0 });
                cx += 6.0;
              }
              hy = drawRichBlocks(doc, ch.blocks, cx, hy, blockW - 5.6 - (ch.prefix ? 6.0 : 0), blk.hintPt, 1.0, pal.inkSecondary) + 0.8;
            });
          });
          return y + blk.h;
        }
        if (blk.type === "solution") {
          doc.setFillColor(pal.solBg[0], pal.solBg[1], pal.solBg[2]);
          doc.setDrawColor(pal.solBorder[0], pal.solBorder[1], pal.solBorder[2]);
          doc.setLineWidth(0.22);
          doc.roundedRect(x, y, blockW, blk.h, 1.0, 1.0, "FD");
          doc.setFillColor(pal.solHeading[0], pal.solHeading[1], pal.solHeading[2]);
          doc.rect(x, y + 0.8, 0.9, blk.h - 1.6, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(labelSizePt + 0.4);
          doc.setTextColor(pal.solHeading[0], pal.solHeading[1], pal.solHeading[2]);
          doc.text(blk.solHeading.toUpperCase(), x + 3.0, y + 4.3, { baseline: "alphabetic", charSpace: 0 });
          drawBilingualColumnPlan(doc, blk.solPlan, x + 3.0, y + 6.2, blockW - 5.6, blk.solPt, pal, labelSizePt);
          return y + blk.h;
        }
        if (blk.type === "split") {
          let qy = y;
          blk.qBlocks.forEach((qb, qi) => {
            if (qi > 0) qy += 2.4;
            drawSingleBlock(qb, x, qy, blk.qW);
            qy += qb.h;
          });
          const sx = x + blk.qW + blk.gapW;
          doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
          doc.setLineWidth(0.22);
          doc.line(x + blk.qW + blk.gapW * 0.5, y, x + blk.qW + blk.gapW * 0.5, y + blk.h);

          const solBoxH = blk.solPlan.h + 8.6;
          doc.setFillColor(pal.solBg[0], pal.solBg[1], pal.solBg[2]);
          doc.setDrawColor(pal.solBorder[0], pal.solBorder[1], pal.solBorder[2]);
          doc.setLineWidth(0.22);
          doc.roundedRect(sx, y, blk.sW, solBoxH, 1.0, 1.0, "FD");
          doc.setFillColor(pal.solHeading[0], pal.solHeading[1], pal.solHeading[2]);
          doc.rect(sx, y + 0.8, 0.85, solBoxH - 1.6, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(labelSizePt + 0.4);
          doc.setTextColor(pal.solHeading[0], pal.solHeading[1], pal.solHeading[2]);
          doc.text(blk.solHeading.toUpperCase(), sx + 2.8, y + 4.3, { baseline: "alphabetic", charSpace: 0 });
          drawBilingualColumnPlan(doc, blk.solPlan, sx + 2.8, y + 6.2, blk.sW - 5.2, blk.solPt, pal, labelSizePt);
          return y + blk.h;
        }
        return y + (blk.h || 0);
      };

      return {
        totalH,
        headerH,
        bodyBlocks,
        drawFull(x, y) {
          let cy = drawHeader(x, y);
          bodyBlocks.forEach((blk, idx) => {
            if (idx > 0) cy += 2.4;
            drawSingleBlock(blk, x, cy, colW);
            cy += blk.h;
          });
          return y + totalH;
        },
        drawHeader,
        drawSingleBlock,
      };
    }

    const PDF_SYM_TO_UNICODE = (() => {
      const map = {
        0x63: "\u03C7", // chi
        0x66: "\u03C6", // phi
        0x68: "\u03B7", // eta
        0x69: "\u03B9", // iota
        0x6B: "\u03BA", // kappa
        0x6E: "\u03BD", // nu
        0x72: "\u03C1", // rho
        0x74: "\u03C4", // tau
        0x75: "\u03C5", // upsilon
        0x78: "\u03BE", // xi
        0x79: "\u03C8", // psi
        0x7A: "\u03B6", // zeta
        0xA2: "\u2032", // prime
        0xB1: "\u00B1", // pm
        0xB4: "\u00D7", // times
        0xB6: "\u2202", // partial
        0xB8: "\u00F7", // div
        0xCC: "\u2282", // subset
        0xCD: "\u2286", // subseteq
        0xD5: "\u220F", // prod
        0xDC: "\u21D0", // Leftarrow
      };
      for (const [uni, code] of Object.entries(PDF_UNICODE_TO_SYM)) {
        map[code] = uni;
      }
      return map;
    })();

    function decodePdfSymbolText(str) {
      let out = "";
      for (let i = 0; i < str.length; i += 1) {
        const code = str.charCodeAt(i);
        out += PDF_SYM_TO_UNICODE[code] || str[i];
      }
      return out;
    }

    function createPdfPreviewRecorder(realDoc, pageW, pageH) {
      const pages = [[]];
      let currentPage = 1;
      const g = {
        fill: "rgb(0,0,0)",
        draw: "rgb(0,0,0)",
        textColor: "rgb(0,0,0)",
        lineWidth: 0.2,
        fontFamily: "helvetica",
        fontStyle: "normal",
        fontSizePt: 10,
      };
      const toCssColor = (a, b, c) => {
        if (b === undefined && c === undefined) {
          if (typeof a === "string") return a;
          const v = Math.max(0, Math.min(255, Math.round(Number(a) || 0)));
          return `rgb(${v},${v},${v})`;
        }
        const r = Math.max(0, Math.min(255, Math.round(Number(a) || 0)));
        const gr = Math.max(0, Math.min(255, Math.round(Number(b) || 0)));
        const bl = Math.max(0, Math.min(255, Math.round(Number(c) || 0)));
        return `rgb(${r},${gr},${bl})`;
      };
      const pushOp = (op) => {
        if (!pages[currentPage - 1]) pages[currentPage - 1] = [];
        pages[currentPage - 1].push(op);
      };

      const proxy = {
        get internal() {
          return realDoc.internal;
        },
        getNumberOfPages() {
          return pages.length;
        },
        addPage() {
          pages.push([]);
          currentPage = pages.length;
          return proxy;
        },
        setPage(n) {
          const idx = Math.max(1, Math.min(pages.length, Number(n) || 1));
          currentPage = idx;
          return proxy;
        },
        setFillColor(a, b, c) {
          g.fill = toCssColor(a, b, c);
          realDoc.setFillColor(a, b, c);
          return proxy;
        },
        setDrawColor(a, b, c) {
          g.draw = toCssColor(a, b, c);
          realDoc.setDrawColor(a, b, c);
          return proxy;
        },
        setTextColor(a, b, c) {
          g.textColor = toCssColor(a, b, c);
          realDoc.setTextColor(a, b, c);
          return proxy;
        },
        setLineWidth(w) {
          g.lineWidth = Number(w) || 0.2;
          realDoc.setLineWidth(w);
          return proxy;
        },
        setFont(family, style) {
          if (family !== undefined && family !== null) g.fontFamily = String(family).toLowerCase();
          if (style !== undefined && style !== null) g.fontStyle = String(style).toLowerCase();
          realDoc.setFont(family, style);
          return proxy;
        },
        setFontSize(pt) {
          g.fontSizePt = Number(pt) || 10;
          realDoc.setFontSize(pt);
          return proxy;
        },
        getTextWidth(txt) {
          return realDoc.getTextWidth(txt);
        },
        splitTextToSize(txt, maxW, opts) {
          return realDoc.splitTextToSize(txt, maxW, opts);
        },
        line(x1, y1, x2, y2) {
          pushOp({ op: "line", x1, y1, x2, y2, stroke: g.draw, lw: g.lineWidth });
          return proxy;
        },
        rect(x, y, w, h, style = "S") {
          pushOp({ op: "rect", x, y, w, h, style, fill: g.fill, stroke: g.draw, lw: g.lineWidth });
          return proxy;
        },
        roundedRect(x, y, w, h, rx, ry, style = "S") {
          pushOp({ op: "roundedRect", x, y, w, h, rx: rx || 0, ry: ry || rx || 0, style, fill: g.fill, stroke: g.draw, lw: g.lineWidth });
          return proxy;
        },
        circle(x, y, r, style = "S") {
          pushOp({ op: "circle", x, y, r, style, fill: g.fill, stroke: g.draw, lw: g.lineWidth });
          return proxy;
        },
        text(txt, x, y, opts = {}) {
          pushOp({
            op: "text",
            txt,
            x,
            y,
            align: opts && opts.align ? opts.align : "left",
            baseline: opts && opts.baseline ? opts.baseline : "alphabetic",
            color: g.textColor,
            fontFamily: g.fontFamily,
            fontStyle: g.fontStyle,
            fontSizePt: g.fontSizePt,
          });
          return proxy;
        },
        addImage(src, _fmt, x, y, w, h) {
          if (typeof src === "string" && src) {
            pushOp({ op: "image", src, x, y, w, h });
          }
          return proxy;
        },
        link() {
          return proxy;
        },
      };

      const loadImg = (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const strokeAndFill = (ctx, style) => {
        const s = String(style || "S").toUpperCase();
        if (s === "F" || s === "FD" || s === "DF") ctx.fill();
        if (s === "S" || s === "D" || s === "FD" || s === "DF") ctx.stroke();
      };

      const traceRoundedRect = (ctx, x, y, w, h, rx, ry) => {
        const crx = Math.min(Math.max(0, rx), w * 0.5);
        const cry = Math.min(Math.max(0, ry), h * 0.5);
        ctx.beginPath();
        ctx.moveTo(x + crx, y);
        ctx.lineTo(x + w - crx, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + cry);
        ctx.lineTo(x + w, y + h - cry);
        ctx.quadraticCurveTo(x + w, y + h, x + w - crx, y + h);
        ctx.lineTo(x + crx, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - cry);
        ctx.lineTo(x, y + cry);
        ctx.quadraticCurveTo(x, y, x + crx, y);
        ctx.closePath();
      };

      const buildCanvasFont = (fontFamily, fontStyle, fontSizeMm) => {
        const isBold = fontStyle.includes("bold");
        const isItalic = fontStyle.includes("italic") || fontStyle.includes("oblique");
        const familyCss =
          fontFamily === "times"
            ? '"Times New Roman", "Source Serif 4", Georgia, serif'
            : fontFamily === "symbol"
              ? '"STIX Two Math", "Cambria Math", "DejaVu Sans", "Liberation Sans", sans-serif'
              : 'Helvetica, Arial, "Liberation Sans", sans-serif';
        return `${isItalic ? "italic " : ""}${isBold ? "bold " : ""}${fontSizeMm}px ${familyCss}`;
      };

      async function renderToContainer(containerEl, isStale) {
        if (!containerEl) return;
        const imgCache = new Map();
        const uniqueSrcs = new Set();
        for (const ops of pages) {
          for (const op of ops) {
            if (op.op === "image" && op.src) uniqueSrcs.add(op.src);
          }
        }
        if (uniqueSrcs.size > 0) {
          await Promise.all(
            Array.from(uniqueSrcs).map(async (src) => {
              const img = await loadImg(src);
              imgCache.set(src, img);
            })
          );
        }
        if (typeof isStale === "function" && isStale()) return;

        const targetW = Math.min(820, Math.max(320, (containerEl.clientWidth || 780) - 40));
        const dpr = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1.5));
        const pxPerMm = (targetW / pageW) * dpr;

        const frag = document.createDocumentFragment();
        pages.forEach((ops, pageIdx) => {
          const sheet = document.createElement("div");
          sheet.className = "export-preview-pdf-sheet";
          sheet.setAttribute("data-page", String(pageIdx + 1));
          const canvas = document.createElement("canvas");
          canvas.className = "export-preview-pdf-canvas";
          canvas.width = Math.round(pageW * pxPerMm);
          canvas.height = Math.round(pageH * pxPerMm);
          canvas.setAttribute("aria-label", `PDF preview page ${pageIdx + 1}`);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(pxPerMm, 0, 0, pxPerMm, 0, 0);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, pageW, pageH);
            for (const cmd of ops) {
              if (cmd.op === "line") {
                ctx.strokeStyle = cmd.stroke;
                ctx.lineWidth = cmd.lw;
                ctx.lineCap = "butt";
                ctx.beginPath();
                ctx.moveTo(cmd.x1, cmd.y1);
                ctx.lineTo(cmd.x2, cmd.y2);
                ctx.stroke();
              } else if (cmd.op === "rect") {
                ctx.fillStyle = cmd.fill;
                ctx.strokeStyle = cmd.stroke;
                ctx.lineWidth = cmd.lw;
                ctx.beginPath();
                ctx.rect(cmd.x, cmd.y, cmd.w, cmd.h);
                strokeAndFill(ctx, cmd.style);
              } else if (cmd.op === "roundedRect") {
                ctx.fillStyle = cmd.fill;
                ctx.strokeStyle = cmd.stroke;
                ctx.lineWidth = cmd.lw;
                traceRoundedRect(ctx, cmd.x, cmd.y, cmd.w, cmd.h, cmd.rx, cmd.ry);
                strokeAndFill(ctx, cmd.style);
              } else if (cmd.op === "circle") {
                ctx.fillStyle = cmd.fill;
                ctx.strokeStyle = cmd.stroke;
                ctx.lineWidth = cmd.lw;
                ctx.beginPath();
                ctx.arc(cmd.x, cmd.y, cmd.r, 0, Math.PI * 2);
                strokeAndFill(ctx, cmd.style);
              } else if (cmd.op === "text") {
                const sizeMm = cmd.fontSizePt * 0.3527778;
                ctx.fillStyle = cmd.color;
                ctx.font = buildCanvasFont(cmd.fontFamily, cmd.fontStyle, sizeMm);
                ctx.textAlign = cmd.align === "right" ? "right" : cmd.align === "center" ? "center" : "left";
                ctx.textBaseline = cmd.baseline === "top" ? "top" : cmd.baseline === "middle" ? "middle" : "alphabetic";
                const rawLines = Array.isArray(cmd.txt) ? cmd.txt : String(cmd.txt ?? "").split(/\r?\n/);
                const lineStep = sizeMm * 1.15;
                for (let li = 0; li < rawLines.length; li += 1) {
                  const lineStr = cmd.fontFamily === "symbol" ? decodePdfSymbolText(rawLines[li]) : rawLines[li];
                  ctx.fillText(lineStr, cmd.x, cmd.y + li * lineStep);
                }
              } else if (cmd.op === "image") {
                const img = imgCache.get(cmd.src);
                if (img) {
                  ctx.drawImage(img, cmd.x, cmd.y, cmd.w, cmd.h);
                }
              }
            }
          }
          sheet.appendChild(canvas);
          frag.appendChild(sheet);
        });
        containerEl.innerHTML = "";
        containerEl.appendChild(frag);
        containerEl.scrollTop = 0;
      }

      return { proxy, renderToContainer, pageW, pageH };
    }

    async function generatePdfWithJs(triggerBtn, options = {}) {
      const isPreview = Boolean(options && options.isPreview);
      const maxPages = isPreview ? Math.max(1, Number(options.maxPages) || 3) : Infinity;
      let previewLimitReached = false;

      const filtered = getFilteredRecords();
      if (filtered.length === 0) {
        if (!isPreview) showToast("No exercises to generate into PDF");
        return { ok: false, error: "empty" };
      }

      const jsPdfNs = window.jspdf;
      if (!jsPdfNs || typeof jsPdfNs.jsPDF !== "function") {
        if (!isPreview) showToast("PDF generator library is still loading — please retry");
        return { ok: false, error: "no-jspdf" };
      }

      if (!isPreview) {
        state.pdfSettingsOpen = false;
        state.pdfPrintMenuOpen = false;
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
      }

      const btn = !isPreview && triggerBtn instanceof HTMLElement ? triggerBtn : (!isPreview ? el.btnPdfPrint : null);
      const labelEl = btn ? btn.querySelector(".pdf-print-label") || btn.querySelector("span") || btn : null;
      const origText = labelEl ? labelEl.textContent : "";
      const setStatus = (txt) => {
        if (labelEl) labelEl.textContent = txt;
      };
      if (btn) {
        btn.classList.add("is-busy");
        btn.disabled = true;
      }
      if (!isPreview && el.btnPdfPrint && el.btnPdfPrint !== btn) {
        el.btnPdfPrint.disabled = true;
      }
      if (!isPreview) {
        setStatus("Building vector PDF…");
      }

      try {
        const isLetter = state.pdfPageSize === "letter";
        const pageW = isLetter ? 215.9 : 210;
        const pageH = isLetter ? 279.4 : 297;
        const [mTop, mRight, mBottom, mLeft] =
          state.pdfMargins === "compact"
            ? [8, 9, 11, 9]
            : state.pdfMargins === "wide"
              ? [17, 18, 19, 18]
              : [12, 13, 15, 13];
        const contentW = pageW - mLeft - mRight;
        const contentBottom = pageH - mBottom;
        const contentH = contentBottom - mTop;

        const effectivePalette =
          state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic"
            ? "print-classic"
            : state.pdfPalette;
        const pal = PDF_PALETTES[effectivePalette] || PDF_PALETTES.classic;

        const { jsPDF } = jsPdfNs;
        const realDoc = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: isLetter ? "letter" : "a4",
          compress: true,
        });
        const previewRecorder = isPreview ? createPdfPreviewRecorder(realDoc, pageW, pageH) : null;
        const doc = previewRecorder ? previewRecorder.proxy : realDoc;

        const paintPageBackground = () => {
          if (pal.paper[0] !== 255 || pal.paper[1] !== 255 || pal.paper[2] !== 255) {
            doc.setFillColor(pal.paper[0], pal.paper[1], pal.paper[2]);
            doc.rect(0, 0, pageW, pageH, "F");
          }
        };
        paintPageBackground();

        const fontScale = (Number.isFinite(state.comfortFontScale) ? state.comfortFontScale : 100) / 100;
        const basePt = (state.pdfColumns === 2 ? 8.3 : 9.4) * fontScale;

        // 1. Sheet header on Page 1
        const selectedFile = getSelectedFile();
        const scopeLabel = selectedFile
          ? selectedFile.fileName
          : state.files.length > 1
            ? `${state.files.length} files`
            : state.files.length === 1
              ? state.files[0].fileName
              : "Exercise library";
        const singleSelectedChapter =
          state.chapterFilterTouched && state.selectedChapters.size === 1
            ? Array.from(state.selectedChapters)[0]
            : "";
        const docTitle = singleSelectedChapter
          ? singleSelectedChapter
          : selectedFile
            ? selectedFile.title
            : state.manifestTitle || "Bilingual Mathematics Exercises";
        const langLabels = { en: "English", both: "Bilingual EN / FR", fr: "Français" };
        const dateStr = new Intl.DateTimeFormat("en-US", { month: "long", day: "2-digit", year: "numeric" }).format(new Date());
        const metaLine = [
          `${filtered.length} exercise${filtered.length !== 1 ? "s" : ""}`,
          langLabels[state.langMode] || "English",
          state.pdfShowSolutions ? "With solutions" : "Without solutions",
          dateStr,
        ].join("  ·  ");

        let cursorY = mTop;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
        doc.text(scopeLabel.toUpperCase(), mLeft, cursorY + 2.8, { baseline: "alphabetic", charSpace: 0 });
        cursorY += 4.8;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(14.5);
        doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
        const titleLines = doc.splitTextToSize(normalizePdfWinAnsi(docTitle), contentW);
        titleLines.forEach((tl) => {
          doc.text(tl, mLeft, cursorY + 4.4, { baseline: "alphabetic", charSpace: 0 });
          cursorY += 5.8;
        });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
        doc.text(metaLine, mLeft, cursorY + 2.2, { baseline: "alphabetic", charSpace: 0 });
        cursorY += 4.2;

        doc.setDrawColor(pal.ruleStrong[0], pal.ruleStrong[1], pal.ruleStrong[2]);
        doc.setLineWidth(0.45);
        doc.line(mLeft, cursorY, mLeft + contentW, cursorY);
        cursorY += 4.5;

        // 2. Reserve exact space for Table of Contents (drawn at the end once real page numbers are known!)
        const isTocEnabled = state.pdfShowToc;
        const groups = isTocEnabled ? groupRecordsByBiofChapter(filtered) : [];
        let tocBoxStartY = cursorY;
        const tocRowH = 4.5;
        const tocBoxH = isTocEnabled && groups.length > 0 ? 9.0 + groups.length * tocRowH + 2.2 : 0;
        if (tocBoxH > 0) {
          if (cursorY + tocBoxH > contentBottom) {
            if (isPreview && doc.getNumberOfPages() >= maxPages) {
              previewLimitReached = true;
            } else {
              doc.addPage();
              paintPageBackground();
              tocBoxStartY = mTop;
              cursorY = mTop;
            }
          }
          cursorY += tocBoxH + 4.5;
        }

        const tocRecorded = [];
        const addNewPdfPage = () => {
          if (isPreview && doc.getNumberOfPages() >= maxPages) {
            previewLimitReached = true;
            return contentBottom + 1;
          }
          doc.addPage();
          paintPageBackground();
          return mTop;
        };

        const drawChapterBanner = (idx, chapterName, count, x, y, w) => {
          const h = 7.4;
          const numLabel = String(idx + 1).padStart(2, "0");
          const countLabel = `${count} ex.`;
          doc.setFillColor(pal.paperSubtle[0], pal.paperSubtle[1], pal.paperSubtle[2]);
          doc.setDrawColor(pal.ruleStrong[0], pal.ruleStrong[1], pal.ruleStrong[2]);
          doc.setLineWidth(0.28);
          doc.roundedRect(x, y, w, h, 1.0, 1.0, "FD");
          doc.setFillColor(pal.accent[0], pal.accent[1], pal.accent[2]);
          doc.rect(x, y + 0.6, 1.1, h - 1.2, "F");

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
          doc.text(numLabel, x + 3.0, y + 4.9, { baseline: "alphabetic", charSpace: 0 });

          doc.setFont("helvetica", "bold");
          doc.setFontSize(9.5);
          doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
          doc.text(normalizePdfWinAnsi(chapterName), x + 9.2, y + 5.0, { baseline: "alphabetic", charSpace: 0 });

          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.8);
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          doc.text(countLabel, x + w - 2.6, y + 4.9, { align: "right", baseline: "alphabetic", charSpace: 0 });
          return y + h + 3.2;
        };

        const isTwoCol = state.pdfColumns === 2;
        const colGap = isTwoCol ? 6.0 : 0;
        const colW = isTwoCol ? (contentW - colGap) * 0.5 : contentW;
        const colX = isTwoCol ? [mLeft, mLeft + colW + colGap] : [mLeft];
        let activeCol = 0;

        const advanceColumnOrPage = () => {
          if (isTwoCol && activeCol === 0) {
            activeCol = 1;
            cursorY = colTopY;
          } else {
            activeCol = 0;
            cursorY = addNewPdfPage();
            colTopY = cursorY;
          }
        };

        let colTopY = cursorY;

        const placeExercise = (rec, displayNum) => {
          if (previewLimitReached) return;
          const model = buildVectorExerciseModel(rec, displayNum, colW, basePt, doc, pal);
          if (model.totalH <= contentH) {
            if (cursorY > colTopY && cursorY + model.totalH > contentBottom) {
              advanceColumnOrPage();
              if (previewLimitReached) return;
            }
            if (cursorY + model.totalH > contentBottom) {
              advanceColumnOrPage();
              if (previewLimitReached) return;
            }
            cursorY = model.drawFull(colX[activeCol], cursorY);
          } else {
            // Very long exercise (> 1 column height): split cleanly across columns/pages by sub-blocks
            const minStartH = model.headerH + 2.2 + (model.bodyBlocks[0] ? Math.min(28, model.bodyBlocks[0].h) : 12);
            if (cursorY > colTopY && cursorY + minStartH > contentBottom) {
              advanceColumnOrPage();
              if (previewLimitReached) return;
            }
            cursorY = model.drawHeader(colX[activeCol], cursorY);
            for (let bIdx = 0; bIdx < model.bodyBlocks.length; bIdx += 1) {
              const blk = model.bodyBlocks[bIdx];
              const gap = bIdx > 0 ? 2.4 : 0;
              if (cursorY > colTopY && cursorY + gap + blk.h > contentBottom) {
                advanceColumnOrPage();
                if (previewLimitReached) return;
              } else {
                cursorY += gap;
              }
              cursorY = model.drawSingleBlock(blk, colX[activeCol], cursorY, colW);
            }
            cursorY += 3.0;
          }
        };

        if (isTocEnabled) {
          let displayNum = 1;
          for (let idx = 0; idx < groups.length; idx += 1) {
            if (previewLimitReached) break;
            const g = groups[idx];
            if (isTwoCol && activeCol === 1) {
              activeCol = 0;
              cursorY = addNewPdfPage();
              if (previewLimitReached) break;
            }
            if (cursorY + 26 > contentBottom) {
              activeCol = 0;
              cursorY = addNewPdfPage();
              if (previewLimitReached) break;
            }
            const startPage = doc.getNumberOfPages();
            const startEx = displayNum;
            const endEx = displayNum + g.records.length - 1;
            tocRecorded.push({
              numLabel: String(idx + 1).padStart(2, "0"),
              chapter: g.chapter,
              startEx,
              endEx,
              count: g.records.length,
              pageNum: startPage,
              yPos: cursorY,
            });
            cursorY = drawChapterBanner(idx, g.chapter, g.records.length, mLeft, cursorY, contentW);
            colTopY = cursorY;
            activeCol = 0;

            for (const rec of g.records) {
              if (previewLimitReached) break;
              placeExercise(rec, displayNum);
              displayNum += 1;
            }
            if (previewLimitReached) break;
            if (isTwoCol && idx < groups.length - 1) {
              activeCol = 0;
              cursorY = Math.max(cursorY, colTopY) + 3.0;
            } else {
              cursorY += 2.0;
            }
          }
        } else {
          for (let i = 0; i < filtered.length; i += 1) {
            if (previewLimitReached) break;
            placeExercise(filtered[i], i + 1);
          }
        }

        // 3. Backfill crisp Table of Contents on Page 1 with real page numbers & clickable links
        if (tocBoxH > 0 && tocRecorded.length > 0) {
          doc.setPage(1);
          doc.setFillColor(pal.paperSubtle[0], pal.paperSubtle[1], pal.paperSubtle[2]);
          doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
          doc.setLineWidth(0.24);
          doc.roundedRect(mLeft, tocBoxStartY, contentW, tocBoxH, 1.2, 1.2, "FD");

          const isFr = state.langMode === "fr";
          const tocHeading = isFr ? "Table des matières" : "Table of Contents";
          const tocSub = isFr
            ? `${tocRecorded.length} chapitre${tocRecorded.length > 1 ? "s" : ""} BIOF · ${filtered.length} ex.`
            : `${tocRecorded.length} BIOF chapter${tocRecorded.length > 1 ? "s" : ""} · ${filtered.length} ex.`;

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
          doc.text(tocHeading.toUpperCase(), mLeft + 3.2, tocBoxStartY + 5.0, { baseline: "alphabetic", charSpace: 0 });

          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.4);
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          doc.text(tocSub, mLeft + contentW - 3.2, tocBoxStartY + 5.0, { align: "right", baseline: "alphabetic", charSpace: 0 });

          doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
          doc.setLineWidth(0.18);
          doc.line(mLeft + 3.0, tocBoxStartY + 6.8, mLeft + contentW - 3.0, tocBoxStartY + 6.8);

          tocRecorded.forEach((tr, idx) => {
            const rowBaseY = tocBoxStartY + 10.6 + idx * tocRowH;
            const rangeStr = tr.startEx === tr.endEx ? `Ex. ${tr.startEx}` : `Ex. ${tr.startEx}-${tr.endEx}`;
            const rightLabel = `${rangeStr} (${tr.count})  ·  p. ${tr.pageNum}`;

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.6);
            doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
            doc.text(tr.numLabel, mLeft + 3.2, rowBaseY, { baseline: "alphabetic", charSpace: 0 });

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.0);
            doc.setTextColor(pal.ink[0], pal.ink[1], pal.ink[2]);
            const chTitle = normalizePdfWinAnsi(tr.chapter);
            doc.text(chTitle, mLeft + 9.0, rowBaseY, { baseline: "alphabetic", charSpace: 0 });
            const titleW = doc.getTextWidth(chTitle);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.4);
            doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
            doc.text(rightLabel, mLeft + contentW - 3.2, rowBaseY, { align: "right", baseline: "alphabetic", charSpace: 0 });
            const rightW = doc.getTextWidth(rightLabel);

            const dotStart = mLeft + 11.0 + titleW;
            const dotEnd = mLeft + contentW - 5.2 - rightW;
            if (dotEnd > dotStart + 4) {
              doc.setDrawColor(pal.rule[0], pal.rule[1], pal.rule[2]);
              doc.setLineWidth(0.18);
              for (let dx = dotStart; dx < dotEnd; dx += 1.4) {
                doc.line(dx, rowBaseY - 0.3, dx + 0.3, rowBaseY - 0.3);
              }
            }

            if (typeof doc.link === "function") {
              doc.link(mLeft + 2.5, rowBaseY - 3.2, contentW - 5.0, tocRowH, { pageNumber: tr.pageNum, top: tr.yPos });
            }
          });
        }

        // 4. Crisp footers on all pages
        const totalPdfPages = doc.getNumberOfPages();
        const footerY = pageH - Math.max(4.5, mBottom * 0.42);
        for (let pNum = 1; pNum <= totalPdfPages; pNum += 1) {
          doc.setPage(pNum);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(pal.inkMuted[0], pal.inkMuted[1], pal.inkMuted[2]);
          doc.text("Kestrel", mLeft, footerY, { baseline: "alphabetic", charSpace: 0 });
          const footerLabel = previewLimitReached
            ? `${pNum} / ${totalPdfPages}+ (preview)`
            : `${pNum} / ${totalPdfPages}`;
          doc.text(footerLabel, pageW - mRight, footerY, {
            align: "right",
            baseline: "alphabetic",
            charSpace: 0,
          });
        }

        if (isPreview) {
          return {
            ok: true,
            recorder: previewRecorder,
            pageCount: totalPdfPages,
            truncated: previewLimitReached,
            totalExercises: filtered.length,
          };
        }

        const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "kestrel-exercises";
        const suffix = effectivePalette === "print-classic" ? "-print-classic" : "";
        const fileName = `${rawName.replace(/[^a-zA-Z0-9_-]+/g, "_")}${suffix}.pdf`;
        doc.save(fileName);
        showToast(`Downloaded ${fileName} (${totalPdfPages} page${totalPdfPages > 1 ? "s" : ""})`);
        return { ok: true, fileName, pageCount: totalPdfPages };
      } catch (err) {
        const msg = err && err.message ? err.message : "unknown error";
        if (!isPreview) showToast(`PDF generation failed: ${msg}`);
        return { ok: false, error: msg };
      } finally {
        if (btn) {
          btn.classList.remove("is-busy");
          btn.disabled = false;
        }
        if (!isPreview && el.btnPdfPrint && el.btnPdfPrint !== btn) {
          el.btnPdfPrint.disabled = false;
        }
        if (!isPreview) {
          setStatus(origText || "Generate PDF");
        }
      }
    }

    function triggerPrintWithFallback() {
      state.pdfSettingsOpen = false;
      state.pdfPrintMenuOpen = false;
      syncLanguageAndPdfControls();

      let inIframe = false;
      try {
        inIframe = window.self !== window.top;
      } catch (_err) {
        inIframe = true;
      }

      let printEventFired = false;
      const onBeforePrint = () => {
        printEventFired = true;
        if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = true;
      };
      const onAfterPrint = () => {
        printEventFired = true;
      };
      window.addEventListener("beforeprint", onBeforePrint, { once: true });
      window.addEventListener("afterprint", onAfterPrint, { once: true });

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const startTime = Date.now();
          try {
            window.print();
          } catch (_err) {
            printEventFired = false;
          }
          const elapsed = Date.now() - startTime;

          window.setTimeout(() => {
            window.removeEventListener("beforeprint", onBeforePrint);
            window.removeEventListener("afterprint", onAfterPrint);
            if (!printEventFired && elapsed < 120 && inIframe) {
              if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = false;
              showToast("Browser print blocked in preview frame — use Generate PDF");
            }
          }, 380);
        });
      });
    }

    window.addEventListener("beforeprint", () => {
      applyDynamicPrintRules();
    });

    if (el.btnPdfPrint) {
      el.btnPdfPrint.addEventListener("click", () => generatePdfWithJs(el.btnPdfPrint));
    }

    if (el.btnPdfPrintMenuBtn) {
      el.btnPdfPrintMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.pdfPrintMenuOpen = !state.pdfPrintMenuOpen;
        if (state.pdfPrintMenuOpen) state.pdfSettingsOpen = false;
        syncLanguageAndPdfControls();
      });
    }

    if (el.btnPdfPopoverPrint) {
      el.btnPdfPopoverPrint.addEventListener("click", () => generatePdfWithJs(el.btnPdfPopoverPrint));
    }

    function getBaseHrefAndPrefix() {
      const baseHref = window.location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
      const styleLinkHref = document.querySelector('link[href$="style.css"]')?.getAttribute("href") || "./public/style.css";
      const publicPrefix = styleLinkHref.startsWith("./public/") || styleLinkHref.startsWith("public/") ? "public/" : "";
      return { baseHref, publicPrefix };
    }

    const exportAssetCache = {
      styleCss: null,
      rawKatex: null,
      katexPrefix: "",
      previewKatexCss: null,
      inlinedKatexCss: null,
    };

    function rewriteKatexFontUrls(rawKatex, katexPrefix, baseHref) {
      if (!rawKatex) return "";
      return rawKatex.replace(/url\((['"]?)fonts\//g, `url($1${baseHref}${katexPrefix}fonts/`);
    }

    async function ensureExportAssets(opts = {}) {
      const inlineFonts = Boolean(opts.inlineFonts);
      const { baseHref, publicPrefix } = getBaseHrefAndPrefix();

      if (exportAssetCache.styleCss === null) {
        for (const candidate of [`./${publicPrefix}style.css`, "./public/style.css", "./style.css"]) {
          try {
            const res = await fetch(candidate, { cache: "no-store" });
            if (res.ok) {
              exportAssetCache.styleCss = await res.text();
              break;
            }
          } catch (_err) { /* Try next candidate */ }
        }
      }

      if (exportAssetCache.rawKatex === null) {
        for (const candidate of [
          `./${publicPrefix}assets/katex/katex.min.css`,
          "./public/assets/katex/katex.min.css",
          "./assets/katex/katex.min.css",
        ]) {
          try {
            const res = await fetch(candidate, { cache: "no-store" });
            if (res.ok) {
              exportAssetCache.rawKatex = await res.text();
              exportAssetCache.katexPrefix = candidate.replace(/^\.\//, "").replace(/katex\.min\.css$/, "");
              break;
            }
          } catch (_err) { /* Try next candidate */ }
        }
      }

      const rawKatex = exportAssetCache.rawKatex || "";
      let katexCss = "";
      if (rawKatex) {
        if (inlineFonts) {
          if (!exportAssetCache.inlinedKatexCss) {
            exportAssetCache.inlinedKatexCss = await inlineKatexFonts(rawKatex, exportAssetCache.katexPrefix, baseHref);
          }
          katexCss = exportAssetCache.inlinedKatexCss;
        } else {
          if (!exportAssetCache.previewKatexCss) {
            exportAssetCache.previewKatexCss = rewriteKatexFontUrls(rawKatex, exportAssetCache.katexPrefix, baseHref);
          }
          katexCss = exportAssetCache.previewKatexCss;
        }
      }

      return {
        styleCss: exportAssetCache.styleCss || "",
        katexCss,
      };
    }

    function safeInlineStyle(css) {
      return String(css || "").replace(/<\/style/gi, "<\\/style");
    }

    function buildPdfPreviewDocument(filtered, opts = {}) {
      const { baseHref, publicPrefix } = getBaseHrefAndPrefix();
      const isPreview = Boolean(opts.isPreview);
      const previewItems =
        isPreview && !opts.showAll && filtered.length > PREVIEW_INITIAL_LIMIT
          ? filtered.slice(0, PREVIEW_INITIAL_LIMIT)
          : filtered;
      const truncated = previewItems.length < filtered.length;
      const isFr = state.langMode === "fr";

      const bodyClasses = ["is-pdf-mode"];
      if (state.pdfColumns === 2) bodyClasses.push("pdf-2col");
      if (!state.pdfShowSolutions) bodyClasses.push("pdf-hide-solutions");
      if (state.pdfPrintColor === "palette") bodyClasses.push("print-keep-palette");
      if (!state.pdfPrintHints) bodyClasses.push("print-hide-hints");

      const effectivePalette =
        state.pdfPrintColor === "bw" && state.pdfPalette !== "print-classic"
          ? "print-classic"
          : state.pdfPalette;
      const themeAttr = state.theme === "dark" && effectivePalette !== "print-classic" ? ' data-theme="dark"' : "";
      const { scopeLabel, html: headerInnerHtml } = buildPdfSheetHeaderInnerHtml(filtered.length);
      const safeTitle = escapeHtml(`${scopeLabel} · ${filtered.length} ex.`);
      const headerHtml = `<header id="pdf-sheet-header" class="pdf-sheet-header">${headerInnerHtml}</header>`;

      const savedShowStmtTrans = state.showStatementTranslations;
      const savedShowSolTrans = state.showSolutionTranslations;
      let tocHtml = "";
      const listParts = [];
      try {
        if (state.langMode === "both") {
          state.showStatementTranslations = true;
          state.showSolutionTranslations = true;
        }
        if (state.pdfShowToc) {
          const groups = groupRecordsByBiofChapter(previewItems);
          if (groups.length > 0) {
            tocHtml = `<nav id="pdf-toc" class="pdf-toc" aria-label="Table of contents">${buildPdfTocInnerHtml(groups, previewItems.length)}</nav>`;
          }
          let displayNum = 1;
          groups.forEach((g, idx) => {
            const sectionId = `pdf-chapter-${idx + 1}`;
            const numLabel = String(idx + 1).padStart(2, "0");
            const countLabel = `${g.records.length} ex.`;
            listParts.push(`
              <div class="pdf-chapter-heading" id="${sectionId}">
                <div class="pdf-chapter-heading-main">
                  <span class="pdf-chapter-num tabular-nums">${numLabel}</span>
                  <h2 class="pdf-chapter-title">${escapeHtml(g.chapter)}</h2>
                </div>
                <span class="pdf-chapter-count tabular-nums">${escapeHtml(countLabel)}</span>
              </div>
            `);
            for (const rec of g.records) {
              listParts.push(buildPdfExerciseHtml(rec, displayNum));
              displayNum += 1;
            }
          });
        } else {
          for (let idx = 0; idx < previewItems.length; idx += 1) {
            listParts.push(buildPdfExerciseHtml(previewItems[idx], idx + 1));
          }
        }
      } finally {
        state.showStatementTranslations = savedShowStmtTrans;
        state.showSolutionTranslations = savedShowSolTrans;
      }

      const rawList = listParts.join("");
      const optimizedList = isPreview ? rawList : rawList.replace(/loading="lazy"/g, 'loading="eager"');
      const noticeHtml = truncated
        ? `<div class="kestrel-preview-cap" role="status">
             <span>${isFr ? `Aperçu rapide : ${previewItems.length} sur ${filtered.length} exercices — l'export inclut tout.` : `Fast preview: ${previewItems.length} of ${filtered.length} exercises — download includes all.`}</span>
             <button type="button" onclick="parent.postMessage({type:'kestrel-preview-show-all'},'*')">${isFr ? `Afficher les ${filtered.length}` : `Show all ${filtered.length}`}</button>
           </div>`
        : "";
      const listHtml = `<section id="exercises-list" class="exercises-list" aria-label="Exercise list">${optimizedList}</section>${noticeHtml}`;
      const pageRuleCss = buildDynamicPageCss();
      const baseTag = isPreview ? `<base href="${escapeHtml(baseHref)}" />` : "";
      const katexLink = !isPreview && opts.katexCss
        ? `<style>${safeInlineStyle(opts.katexCss)}</style>`
        : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}assets/katex/katex.min.css" />`;
      const styleLink = !isPreview && opts.styleCss
        ? `<style>${safeInlineStyle(opts.styleCss)}</style>`
        : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}style.css" />`;
      const cssBlock =
        katexLink +
        styleLink +
        `<style id="axiom-dynamic-print-style">${safeInlineStyle(pageRuleCss)}</style>
         <style>
           body.is-pdf-mode { background: var(--pdf-desk); padding: 1.15rem 0 2rem; }
           body.is-pdf-mode .main-content { margin: 0 auto !important; }
           body.is-pdf-mode .pdf-toolbar { display: none !important; }
           body.is-pdf-mode .exercise-card { content-visibility: auto; contain-intrinsic-size: auto 320px; }
           .kestrel-preview-cap {
             max-width: 900px; margin: 1.25rem auto 0; padding: 0.75rem 1rem;
             display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
             border: 1px dashed var(--border-strong); border-radius: 4px;
             background: var(--surface); color: var(--text-secondary); font: 500 0.8rem/1.3 var(--font-sans, sans-serif);
           }
           .kestrel-preview-cap button {
             padding: 0.32rem 0.7rem; border: 1px solid var(--border-strong); border-radius: 3px;
             background: var(--bg); color: var(--text); font: 600 0.76rem/1 var(--font-sans, sans-serif); cursor: pointer;
           }
           .kestrel-preview-cap button:hover { background: var(--surface-subtle); }
           @media print { body.is-pdf-mode { padding: 0; background: #fff; } .kestrel-preview-cap { display: none !important; } }
         </style>`;

      return `<!doctype html>
<html lang="${state.langMode === "fr" ? "fr" : "en"}"${themeAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${baseTag}
  <title>${safeTitle}</title>
  ${cssBlock}
</head>
<body class="${bodyClasses.join(" ")}" data-pdf-palette="${escapeHtml(effectivePalette)}">
  <div class="app-shell">
    <main class="main-content">
      ${headerHtml}
      ${tocHtml}
      ${listHtml}
    </main>
  </div>
</body>
</html>`;
    }

    function buildEditorialHtmlDocument(filtered, opts = {}) {
      const { baseHref, publicPrefix } = getBaseHrefAndPrefix();
      const lang = opts.lang || state.htmlExportLang || state.langMode;
      const theme = opts.theme || state.htmlExportTheme || state.theme;
      const showSolutions = opts.showSolutions !== undefined ? opts.showSolutions : state.htmlExportSolutions;
      const showHints = opts.showHints !== undefined ? opts.showHints : state.htmlExportHints;
      const showOrigins = opts.showOrigins !== undefined ? opts.showOrigins : state.htmlExportOrigins;
      const isFr = lang === "fr";
      const isBoth = lang === "both";

      const selectedFile = getSelectedFile();
      const scopeLabel = selectedFile
        ? selectedFile.title || selectedFile.fileName.replace(/\.json$/i, "")
        : isFr
          ? "Kestrel — Exercices de mathématiques"
          : "Kestrel — Bilingual Math Exercises";
      const safeTitle = escapeHtml(`${scopeLabel} · ${filtered.length} ex.`);
      const langBadgeText = isBoth ? "EN | FR" : lang.toUpperCase();
      const todayStr = new Date().toLocaleDateString(isFr ? "fr-FR" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });

      const isPreview = Boolean(opts.isPreview);
      const previewItems =
        isPreview && !opts.showAll && filtered.length > PREVIEW_INITIAL_LIMIT
          ? filtered.slice(0, PREVIEW_INITIAL_LIMIT)
          : filtered;
      const truncated = previewItems.length < filtered.length;

      // Render exercise cards using the editorial markup, isolated from live reader state
      const savedLang = state.langMode;
      const savedOrigins = state.showOriginLabels;
      const savedOpenSol = state.openSolutions;
      const savedOpenHints = state.openHints;
      const savedFocused = state.focusedRecordKey;
      const savedStmtTrans = state.showStatementTranslations;
      const savedSolTrans = state.showSolutionTranslations;
      let cardsHtml = "";
      let hasAnyHints = false;
      try {
        state.langMode = lang;
        state.showOriginLabels = showOrigins;
        state.openSolutions = showSolutions ? new Set(previewItems.map((r) => r.key)) : new Set();
        state.openHints = showHints ? new Set(previewItems.map((r) => r.key)) : new Set();
        state.focusedRecordKey = null;
        state.showStatementTranslations = true;
        state.showSolutionTranslations = true;
        hasAnyHints = previewItems.some(
          (r) => Array.isArray(r.raw.recommended_theorems) && r.raw.recommended_theorems.some((t) => typeof t === "string" && t.trim())
        );
        const joinedCards = previewItems.map((rec) => buildExerciseCardHtml(rec)).join("\n");
        cardsHtml = isPreview ? joinedCards : joinedCards.replace(/loading="lazy"/g, 'loading="eager"');
      } finally {
        state.langMode = savedLang;
        state.showOriginLabels = savedOrigins;
        state.openSolutions = savedOpenSol;
        state.openHints = savedOpenHints;
        state.focusedRecordKey = savedFocused;
        state.showStatementTranslations = savedStmtTrans;
        state.showSolutionTranslations = savedSolTrans;
      }

      const previewCapHtml = truncated
        ? `<div class="kestrel-preview-cap" role="status">
             <span>${isFr ? `Aperçu rapide : ${previewItems.length} sur ${filtered.length} exercices — l'export HTML inclut tout.` : `Fast preview: ${previewItems.length} of ${filtered.length} exercises — HTML export includes all.`}</span>
             <button type="button" onclick="parent.postMessage({type:'kestrel-preview-show-all'},'*')">${isFr ? `Afficher les ${filtered.length}` : `Show all ${filtered.length}`}</button>
           </div>`
        : "";
      const emptyStateHtml = `<div class="export-web-empty">${isFr ? "Aucun exercice ne correspond aux filtres sélectionnés." : "No exercises match the active filters."}</div>`;
      const baseTag = isPreview ? `<base href="${escapeHtml(baseHref)}" />` : "";
      const katexBlock = !isPreview && opts.katexCss
        ? `<style>${safeInlineStyle(opts.katexCss)}</style>`
        : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}assets/katex/katex.min.css" />`;
      const styleBlock = !isPreview && opts.styleCss
        ? `<style>${safeInlineStyle(opts.styleCss)}</style>`
        : `<link rel="stylesheet" href="${escapeHtml(baseHref + publicPrefix)}style.css" />`;
      const themeAttr = theme === "dark" ? ' data-theme="dark"' : ' data-theme="light"';
      const previewPerfCss = isPreview
        ? `<style>
             .exercise-card { content-visibility: auto; contain-intrinsic-size: auto 320px; }
             .kestrel-preview-cap {
               margin: 1.25rem 0 0; padding: 0.75rem 1rem;
               display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
               border: 1px dashed var(--border-strong); border-radius: 4px;
               background: var(--surface); color: var(--text-secondary); font-size: 0.8rem;
             }
             .kestrel-preview-cap button {
               padding: 0.32rem 0.7rem; border: 1px solid var(--border-strong); border-radius: 3px;
               background: var(--bg); color: var(--text); font-size: 0.76rem; font-weight: 600; cursor: pointer;
             }
             .kestrel-preview-cap button:hover { background: var(--surface-subtle); }
           </style>`
        : "";

      const editorialExtraCss = `
        <style>
          body { background: var(--bg); color: var(--text); }
          .export-web-header {
            position: sticky; top: 0; z-index: 100;
            background: color-mix(in srgb, var(--surface) 88%, transparent);
            backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
            border-bottom: 1px solid var(--border);
          }
          .export-web-header-inner {
            max-width: 1040px; margin: 0 auto; padding: 0.7rem 1.35rem;
            display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem;
          }
          .export-web-brand { display: flex; align-items: center; gap: 0.58rem; min-width: 0; }
          .export-web-dot { width: 9px; height: 9px; border-radius: 3px; background: var(--accent); flex-shrink: 0; }
          .export-web-title { font-size: 0.94rem; font-weight: 700; letter-spacing: -0.02em; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .export-web-meta { font-family: var(--font-mono); font-size: 0.71rem; color: var(--text-muted); white-space: nowrap; }
          .export-web-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
          .export-web-main { max-width: 1040px; margin: 0 auto; padding: 1.65rem 1.35rem 3.2rem; }
          .export-web-intro { margin-bottom: 1.35rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border); }
          .export-web-intro h1 { margin: 0 0 0.28rem; font-size: clamp(1.4rem, 2.5vw, 1.85rem); font-weight: 700; letter-spacing: -0.028em; line-height: 1.2; color: var(--text); }
          .export-web-intro p { margin: 0; font-size: 0.86rem; color: var(--text-muted); font-family: var(--font-mono); }
          .export-web-empty { padding: 2.5rem 1.25rem; text-align: center; color: var(--text-muted); border: 1px dashed var(--border-strong); border-radius: var(--r-lg); background: var(--surface); }
          /* Ensure clean, uniform exported cards without reader progress/focus artifacts */
          .exercise-card { content-visibility: visible !important; contain-intrinsic-size: auto !important; }
          .exercise-card.is-status-solved,
          .exercise-card.is-status-todo,
          .exercise-card.is-focused {
            border-color: var(--border) !important;
            box-shadow: var(--shadow-xs) !important;
          }
          .exercise-card.is-status-solved::before,
          .exercise-card.is-status-todo::before {
            display: none !important;
          }
          .ex-header { align-items: center; }
          .ex-header-right:empty { display: none; }
          .ex-status-group, .ex-solved-at, .ex-actions { display: none !important; }
          .ex-head-sep::before { content: "·"; }
          /* Self-contained figure lightbox */
          .ew-lightbox {
            position: fixed; inset: 0; z-index: 9999;
            display: flex; align-items: center; justify-content: center;
            padding: 1.5rem;
            background: rgba(15, 23, 42, 0.78);
            backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
          }
          .ew-lightbox[hidden] { display: none !important; }
          .ew-lightbox-card {
            max-width: min(960px, 94vw); max-height: 92vh;
            display: flex; flex-direction: column; overflow: hidden;
            background: var(--surface); border: 1px solid var(--border-strong);
            border-radius: var(--r-lg); box-shadow: var(--shadow-lg);
          }
          .ew-lightbox-head {
            display: flex; align-items: center; justify-content: space-between; gap: 1rem;
            padding: 0.65rem 1rem; border-bottom: 1px solid var(--border);
          }
          .ew-lightbox-caption { font-size: 0.84rem; font-weight: 600; color: var(--text); }
          .ew-lightbox-body {
            padding: 1rem; overflow: auto; display: flex; align-items: center; justify-content: center;
            background: var(--bg);
          }
          .ew-lightbox-body img {
            max-width: 100%; max-height: 76vh; width: auto; height: auto;
            border-radius: var(--r-sm); background: #fff;
          }
          @media print {
            .export-web-header, .ew-lightbox { display: none !important; }
            .export-web-main { max-width: none; padding: 0; }
            .exercise-card { box-shadow: none !important; border: 1px solid #cbd5e1 !important; break-inside: auto; }
            body[data-ew-hide-solutions="true"] .solution-body { display: none !important; }
            body[data-ew-hide-solutions="false"] .solution-body[hidden] { display: block !important; }
            body[data-ew-hide-hints="true"] .hints-panel { display: none !important; }
            body[data-ew-hide-hints="false"] .hints-panel[hidden] { display: block !important; }
          }
        </style>
      `;

      const uiLabels = {
        themeLight: isFr ? "Clair" : "Light",
        themeDark: isFr ? "Sombre" : "Dark",
        solShow: isFr ? "Afficher la solution" : "Show solution",
        solHide: isFr ? "Masquer la solution" : "Hide solution",
        solAllShow: isFr ? "Afficher les solutions" : "Show solutions",
        solAllHide: isFr ? "Masquer les solutions" : "Hide solutions",
        hintsShowPrefix: isFr ? "Indices & théorèmes" : "Hints & Theorems",
        hintsHide: isFr ? "Masquer les indices" : "Hide hints",
        hintsAllShow: isFr ? "Afficher les indices" : "Show hints",
        hintsAllHide: isFr ? "Masquer les indices" : "Hide hints",
        close: isFr ? "Fermer" : "Close",
      };

      const interactiveScript = `
        <script>
          (function() {
            const L = ${JSON.stringify(uiLabels)};
            const root = document.documentElement;
            const body = document.body;
            const themeBtn = document.getElementById('ew-theme-btn');
            const solBtn = document.getElementById('ew-sol-all-btn');
            const hintsBtn = document.getElementById('ew-hints-all-btn');
            const lightbox = document.getElementById('ew-lightbox');
            const lightboxImg = document.getElementById('ew-lightbox-img');
            const lightboxCap = document.getElementById('ew-lightbox-caption');
            const lightboxClose = document.getElementById('ew-lightbox-close');

            function syncThemeBtn() {
              if (!themeBtn) return;
              const isDark = root.getAttribute('data-theme') === 'dark';
              themeBtn.textContent = isDark ? L.themeLight : L.themeDark;
            }
            function syncSolButton(btn, isOpen) {
              btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
              btn.classList.toggle('is-open', isOpen);
              const span = btn.querySelector('span');
              if (span) span.textContent = isOpen ? L.solHide : L.solShow;
            }
            function syncHintButton(btn, isOpen) {
              btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
              btn.classList.toggle('is-open', isOpen);
              const span = btn.querySelector('span');
              const count = btn.getAttribute('data-hints-count') || '';
              if (span) span.textContent = isOpen ? L.hintsHide : (count ? L.hintsShowPrefix + ' (' + count + ')' : L.hintsShowPrefix);
            }
            function refreshAllSolState() {
              const panels = Array.from(document.querySelectorAll('.solution-body'));
              const anyOpen = panels.some(function(p) { return !p.hidden; });
              const allOpen = panels.length > 0 && panels.every(function(p) { return !p.hidden; });
              body.setAttribute('data-ew-hide-solutions', anyOpen ? 'false' : 'true');
              if (solBtn) {
                solBtn.textContent = allOpen ? L.solAllHide : L.solAllShow;
                solBtn.setAttribute('data-all-open', allOpen ? '1' : '0');
              }
            }
            function refreshAllHintsState() {
              const panels = Array.from(document.querySelectorAll('.hints-panel'));
              if (panels.length === 0) return;
              const anyOpen = panels.some(function(p) { return !p.hidden; });
              const allOpen = panels.every(function(p) { return !p.hidden; });
              body.setAttribute('data-ew-hide-hints', anyOpen ? 'false' : 'true');
              if (hintsBtn) {
                hintsBtn.textContent = allOpen ? L.hintsAllHide : L.hintsAllShow;
                hintsBtn.setAttribute('data-all-open', allOpen ? '1' : '0');
              }
            }
            function closeLightbox() {
              if (!lightbox) return;
              lightbox.hidden = true;
              if (lightboxImg) lightboxImg.removeAttribute('src');
            }

            if (themeBtn) {
              themeBtn.addEventListener('click', function() {
                const nextTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
                root.setAttribute('data-theme', nextTheme);
                syncThemeBtn();
                try {
                  if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ type: 'kestrel-preview-theme', theme: nextTheme }, '*');
                  }
                } catch (_e) {}
              });
              syncThemeBtn();
            }

            document.querySelectorAll('[data-toggle-solution]').forEach(function(btn) {
              const panel = document.getElementById(btn.getAttribute('aria-controls'));
              if (panel) syncSolButton(btn, !panel.hidden);
            });
            document.querySelectorAll('[data-toggle-hints]').forEach(function(btn) {
              const panel = document.getElementById(btn.getAttribute('aria-controls'));
              if (panel) syncHintButton(btn, !panel.hidden);
            });
            refreshAllSolState();
            refreshAllHintsState();

            document.addEventListener('click', function(e) {
              const sBtn = e.target.closest('[data-toggle-solution]');
              if (sBtn) {
                const panel = document.getElementById(sBtn.getAttribute('aria-controls'));
                if (panel) {
                  const open = panel.hidden;
                  panel.hidden = !open;
                  syncSolButton(sBtn, open);
                  refreshAllSolState();
                }
                return;
              }
              const hBtn = e.target.closest('[data-toggle-hints]');
              if (hBtn) {
                const panel = document.getElementById(hBtn.getAttribute('aria-controls'));
                if (panel) {
                  const open = panel.hidden;
                  panel.hidden = !open;
                  syncHintButton(hBtn, open);
                  refreshAllHintsState();
                }
                return;
              }
              const figBtn = e.target.closest('.figure-btn');
              if (figBtn && lightbox && lightboxImg) {
                const img = figBtn.querySelector('img');
                if (img && img.src) {
                  lightboxImg.src = img.src;
                  lightboxImg.alt = img.alt || '';
                  if (lightboxCap) lightboxCap.textContent = img.alt || 'Figure';
                  lightbox.hidden = false;
                }
              }
            });

            if (solBtn) {
              solBtn.addEventListener('click', function() {
                const nextOpen = solBtn.getAttribute('data-all-open') !== '1';
                document.querySelectorAll('.solution-body').forEach(function(p) { p.hidden = !nextOpen; });
                document.querySelectorAll('[data-toggle-solution]').forEach(function(b) { syncSolButton(b, nextOpen); });
                refreshAllSolState();
              });
            }
            if (hintsBtn) {
              hintsBtn.addEventListener('click', function() {
                const nextOpen = hintsBtn.getAttribute('data-all-open') !== '1';
                document.querySelectorAll('.hints-panel').forEach(function(p) { p.hidden = !nextOpen; });
                document.querySelectorAll('[data-toggle-hints]').forEach(function(b) { syncHintButton(b, nextOpen); });
                refreshAllHintsState();
              });
            }
            if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
            if (lightbox) {
              lightbox.addEventListener('click', function(e) {
                if (e.target === lightbox) closeLightbox();
              });
            }
            document.addEventListener('keydown', function(e) {
              if (e.key === 'Escape' && lightbox && !lightbox.hidden) closeLightbox();
            });
          })();
        <\/script>
      `;

      return `<!doctype html>
<html lang="${isFr ? "fr" : "en"}"${themeAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${baseTag}
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet" />
  ${katexBlock}
  ${styleBlock}
  ${editorialExtraCss}
  ${previewPerfCss}
</head>
<body data-ew-hide-solutions="${showSolutions ? "false" : "true"}" data-ew-hide-hints="${showHints ? "false" : "true"}">
  <header class="export-web-header">
    <div class="export-web-header-inner">
      <div class="export-web-brand">
        <span class="export-web-dot" aria-hidden="true"></span>
        <span class="export-web-title">${escapeHtml(scopeLabel)}</span>
        <span class="export-web-meta tabular-nums">· ${filtered.length} ex. · ${escapeHtml(langBadgeText)}</span>
      </div>
      <div class="export-web-actions">
        ${hasAnyHints ? `<button type="button" id="ew-hints-all-btn" class="btn btn-secondary btn-compact"></button>` : ""}
        <button type="button" id="ew-sol-all-btn" class="btn btn-secondary btn-compact"></button>
        <button type="button" id="ew-theme-btn" class="btn btn-secondary btn-compact">${theme === "dark" ? uiLabels.themeLight : uiLabels.themeDark}</button>
      </div>
    </div>
  </header>
  <main class="export-web-main">
    <div class="export-web-intro">
      <h1>${escapeHtml(scopeLabel)}</h1>
      <p>${filtered.length} ${isFr ? "exercices" : "exercises"} · ${escapeHtml(langBadgeText)} · ${escapeHtml(todayStr)}</p>
    </div>
    <section class="exercises-list" aria-label="Exercise list">
      ${cardsHtml || emptyStateHtml}
    </section>
    ${previewCapHtml}
    <footer class="footer">
      <p>${isFr ? "Kestrel — Atelier bilingue d'exercices de mathématiques." : "Kestrel — Bilingual Mathematics Exercise Workbench."}</p>
    </footer>
  </main>
  <div id="ew-lightbox" class="ew-lightbox" role="dialog" aria-modal="true" aria-label="Figure" hidden>
    <div class="ew-lightbox-card">
      <div class="ew-lightbox-head">
        <span id="ew-lightbox-caption" class="ew-lightbox-caption">Figure</span>
        <button type="button" id="ew-lightbox-close" class="btn btn-secondary btn-compact">${uiLabels.close}</button>
      </div>
      <div class="ew-lightbox-body">
        <img id="ew-lightbox-img" alt="" />
      </div>
    </div>
  </div>
  ${interactiveScript}
</body>
</html>`;
    }

    async function downloadEditorialHtml(triggerBtn) {
      const filtered = getFilteredRecords();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }
      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : el.btnExportPreviewDownload;
      const labelEl = btn ? btn.querySelector("span") || btn : null;
      const origText = labelEl ? labelEl.textContent : "";
      if (btn) btn.disabled = true;
      if (labelEl) labelEl.textContent = "Preparing HTML…";

      try {
        const { styleCss, katexCss } = await ensureExportAssets({ inlineFonts: true });
        const standaloneDoc = buildEditorialHtmlDocument(filtered, {
          isPreview: false,
          styleCss,
          katexCss,
        });
        const selectedFile = getSelectedFile();
        const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "kestrel-exercises";
        const fileName = `${rawName.replace(/[^a-zA-Z0-9_-]+/g, "_")}.html`;
        const blob = new Blob([standaloneDoc], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Downloaded ${fileName} (${filtered.length} ex.)`);
      } finally {
        if (btn) btn.disabled = false;
        if (labelEl) labelEl.textContent = origText;
      }
    }

    function syncExportPreviewControls() {
      const mode = state.exportPreviewMode;
      const isPdf = mode === "pdf";
      const filtered = getFilteredRecords();

      if (el.exportPreviewFmtBadge) {
        el.exportPreviewFmtBadge.textContent = isPdf ? "PDF" : "HTML";
        el.exportPreviewFmtBadge.classList.toggle("is-pdf", isPdf);
        el.exportPreviewFmtBadge.classList.toggle("is-html", !isPdf);
      }
      if (el.exportPreviewTitle) {
        el.exportPreviewTitle.textContent = isPdf ? "PDF Export Preview" : "HTML Export Preview";
      }
      if (el.exportPreviewDownloadLabel) {
        el.exportPreviewDownloadLabel.textContent = isPdf ? "Download PDF (.pdf)" : "Download HTML (.html)";
      }
      if (el.btnExportPreviewPrint) {
        el.btnExportPreviewPrint.hidden = !isPdf;
      }
      if (el.exportPreviewControlsPdf) el.exportPreviewControlsPdf.hidden = !isPdf;
      if (el.exportPreviewControlsHtml) el.exportPreviewControlsHtml.hidden = isPdf;

      if (isPdf) {
        const sizeLbl = state.pdfPageSize === "letter" ? "US Letter" : "A4";
        const marginLbl = state.pdfMargins === "compact" ? "Compact" : state.pdfMargins === "wide" ? "Wide" : "Standard";
        const colorLbl = state.pdfPrintColor === "bw" ? "Print Classic" : `Palette (${state.pdfPalette})`;
        if (el.exportPreviewMeta) {
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
        }
        for (const b of el.epLangButtons) {
          const active = b.getAttribute("data-ep-lang") === state.langMode;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epColButtons) {
          const active = Number(b.getAttribute("data-ep-col")) === state.pdfColumns;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epSizeButtons) {
          const active = b.getAttribute("data-ep-size") === state.pdfPageSize;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epMarginButtons) {
          const active = b.getAttribute("data-ep-margin") === state.pdfMargins;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epColorButtons) {
          const active = b.getAttribute("data-ep-color") === state.pdfPrintColor;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        if (el.epPaletteSelect) {
          el.epPaletteSelect.value = state.pdfPalette;
        }
        if (el.btnEpToc) el.btnEpToc.setAttribute("aria-pressed", state.pdfShowToc ? "true" : "false");
        if (el.btnEpSolutions) el.btnEpSolutions.setAttribute("aria-pressed", state.pdfShowSolutions ? "true" : "false");
        if (el.btnEpHints) el.btnEpHints.setAttribute("aria-pressed", state.pdfPrintHints ? "true" : "false");
        if (el.btnEpMeta) el.btnEpMeta.setAttribute("aria-pressed", state.pdfShowMeta ? "true" : "false");
      } else {
        const langLbl = state.htmlExportLang === "both" ? "EN | FR" : state.htmlExportLang.toUpperCase();
        const themeLbl = state.htmlExportTheme === "dark" ? "Dark" : "Light";
        if (el.exportPreviewMeta) {
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${langLbl} · ${themeLbl} · Editorial style`;
        }
        for (const b of el.epHtmlLangButtons) {
          const active = b.getAttribute("data-ep-html-lang") === state.htmlExportLang;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlThemeButtons) {
          const active = b.getAttribute("data-ep-html-theme") === state.htmlExportTheme;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        if (el.btnEpHtmlSolutions) el.btnEpHtmlSolutions.setAttribute("aria-pressed", state.htmlExportSolutions ? "true" : "false");
        if (el.btnEpHtmlHints) el.btnEpHtmlHints.setAttribute("aria-pressed", state.htmlExportHints ? "true" : "false");
        if (el.btnEpHtmlOrigins) el.btnEpHtmlOrigins.setAttribute("aria-pressed", state.htmlExportOrigins ? "true" : "false");
      }
    }

    const PREVIEW_INITIAL_LIMIT = 12;
    const PREVIEW_PDF_MAX_PAGES = 3;
    let previewRenderToken = 0;
    let previewShowAll = false;
    let previewPdfBlobUrl = "";
    let previewPdfDebounceTimer = null;

    function revokePreviewPdfUrl() {
      if (previewPdfBlobUrl) {
        try {
          URL.revokeObjectURL(previewPdfBlobUrl);
        } catch (_err) {}
        previewPdfBlobUrl = "";
      }
    }

    function setExportPreviewStatus(message, visible) {
      if (!el.exportPreviewStatus) return;
      if (message) el.exportPreviewStatus.textContent = message;
      el.exportPreviewStatus.hidden = !visible;
    }

    function updatePdfPreviewMeta(result) {
      if (!el.exportPreviewMeta || state.exportPreviewMode !== "pdf") return;
      const filtered = getFilteredRecords();
      const sizeLbl = state.pdfPageSize === "letter" ? "US Letter" : "A4";
      const marginLbl = state.pdfMargins === "compact" ? "Compact" : state.pdfMargins === "wide" ? "Wide" : "Standard";
      const colorLbl = state.pdfPrintColor === "bw" ? "Print Classic" : `Palette (${state.pdfPalette})`;
      const total = result && Number.isFinite(result.totalExercises) ? result.totalExercises : filtered.length;
      if (result && result.ok) {
        const pagePrefix = result.truncated
          ? `Preview: first ${result.pageCount} page${result.pageCount > 1 ? "s" : ""}`
          : `Full preview: ${result.pageCount} page${result.pageCount > 1 ? "s" : ""}`;
        el.exportPreviewMeta.textContent = `${pagePrefix} · ${total} ex. · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
      } else {
        el.exportPreviewMeta.textContent = `${total} ex. · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
      }
    }

    function patchExportPreviewInPlace() {
      const iframe = el.exportPreviewFrame;
      if (!iframe || !state.exportPreviewMode) return false;
      if (state.exportPreviewMode === "pdf") {
        // Real PDF preview renders as a jsPDF Blob — never patch as HTML
        return false;
      }
      let doc;
      try {
        doc = iframe.contentDocument;
      } catch (_err) {
        return false;
      }
      if (!doc || !doc.body || !doc.documentElement) return false;
      if (state.exportPreviewMode === "html") {
        if (!doc.querySelector(".export-web-header")) return false;
        const nextTheme = state.htmlExportTheme === "dark" ? "dark" : "light";
        doc.documentElement.setAttribute("data-theme", nextTheme);
        const isFr = state.htmlExportLang === "fr";
        const themeBtn = doc.getElementById("ew-theme-btn");
        if (themeBtn) {
          themeBtn.textContent =
            nextTheme === "dark"
              ? (isFr ? "Mode clair" : "Light mode")
              : (isFr ? "Mode sombre" : "Dark mode");
        }
        syncExportPreviewControls();
        return true;
      }
      return false;
    }

    function refreshExportPreview(opts = {}) {
      if (!el.exportPreviewFrame || !state.exportPreviewMode) return;
      if (previewPdfDebounceTimer) {
        window.clearTimeout(previewPdfDebounceTimer);
        previewPdfDebounceTimer = null;
      }
      const token = ++previewRenderToken;
      syncExportPreviewControls();
      const filtered = getFilteredRecords();
      const modeSnapshot = state.exportPreviewMode;
      const showAllSnapshot = previewShowAll;

      if (modeSnapshot === "pdf") {
        // Render real jsPDF pages directly onto canvases — never load a PDF blob in an iframe (which triggers a download)
        el.exportPreviewFrame.hidden = true;
        el.exportPreviewFrame.removeAttribute("src");
        el.exportPreviewFrame.removeAttribute("srcdoc");
        if (el.exportPreviewPdfPages) el.exportPreviewPdfPages.hidden = false;
        revokePreviewPdfUrl();
        setExportPreviewStatus("Generating 3-page PDF preview…", true);
        const delayMs = opts && opts.immediate ? 0 : 90;
        previewPdfDebounceTimer = window.setTimeout(async () => {
          previewPdfDebounceTimer = null;
          if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
          const res = await generatePdfWithJs(null, { isPreview: true, maxPages: PREVIEW_PDF_MAX_PAGES });
          if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
          if (!res || !res.ok || !res.recorder) {
            const msg =
              res && res.error === "no-jspdf"
                ? "PDF generator is still loading — please retry in a moment."
                : res && res.error === "empty"
                  ? "No exercises match the active filters."
                  : `Could not generate PDF preview${res && res.error ? `: ${res.error}` : "."}`;
            setExportPreviewStatus(msg, true);
            return;
          }
          await res.recorder.renderToContainer(
            el.exportPreviewPdfPages,
            () => token !== previewRenderToken || state.exportPreviewMode !== "pdf"
          );
          if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
          setExportPreviewStatus("", false);
          updatePdfPreviewMeta(res);
        }, delayMs);
        return;
      }

      setExportPreviewStatus("", false);
      revokePreviewPdfUrl();
      if (el.exportPreviewPdfPages) {
        el.exportPreviewPdfPages.hidden = true;
        el.exportPreviewPdfPages.innerHTML = "";
      }
      el.exportPreviewFrame.hidden = false;
      window.requestAnimationFrame(() => {
        if (token !== previewRenderToken || state.exportPreviewMode !== "html") return;
        const docHtml = buildEditorialHtmlDocument(filtered, { isPreview: true, showAll: showAllSnapshot });
        el.exportPreviewFrame.removeAttribute("src");
        el.exportPreviewFrame.srcdoc = docHtml;
      });
    }

    window.addEventListener("message", (e) => {
      if (!el.exportPreviewFrame || e.source !== el.exportPreviewFrame.contentWindow) return;
      if (e.data && e.data.type === "kestrel-preview-show-all" && !previewShowAll) {
        previewShowAll = true;
        refreshExportPreview();
      } else if (e.data && e.data.type === "kestrel-preview-theme" && state.exportPreviewMode === "html") {
        const nextTheme = e.data.theme === "dark" ? "dark" : "light";
        if (state.htmlExportTheme !== nextTheme) {
          state.htmlExportTheme = nextTheme;
          syncExportPreviewControls();
        }
      }
    });

    function openExportPreview(mode) {
      const filtered = getFilteredRecords();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }
      if (!el.exportPreviewDialog) return;
      previewShowAll = false;
      state.exportPreviewMode = mode === "html" ? "html" : "pdf";
      if (state.exportPreviewMode === "html") {
        state.htmlExportLang = state.langMode;
        state.htmlExportTheme = state.theme;
        state.htmlExportOrigins = state.showOriginLabels;
      }
      state.toolbarExportMenuOpen = false;
      syncLanguageAndPdfControls();
      if (!el.exportPreviewDialog.open) {
        el.exportPreviewDialog.showModal();
      }
      refreshExportPreview({ immediate: true });
    }

    if (el.exportPreviewDialog) {
      el.exportPreviewDialog.addEventListener("close", () => {
        state.exportPreviewMode = "";
        previewShowAll = false;
        previewRenderToken += 1;
        if (previewPdfDebounceTimer) {
          window.clearTimeout(previewPdfDebounceTimer);
          previewPdfDebounceTimer = null;
        }
        setExportPreviewStatus("", false);
        revokePreviewPdfUrl();
        if (el.exportPreviewPdfPages) {
          el.exportPreviewPdfPages.hidden = true;
          el.exportPreviewPdfPages.innerHTML = "";
        }
        if (el.exportPreviewFrame) {
          el.exportPreviewFrame.hidden = false;
          el.exportPreviewFrame.removeAttribute("src");
          el.exportPreviewFrame.srcdoc = "";
        }
      });
      el.exportPreviewDialog.addEventListener("click", (e) => {
        if (e.target === el.exportPreviewDialog) {
          el.exportPreviewDialog.close();
        }
      });
    }

    if (el.btnExportPreviewDownload) {
      el.btnExportPreviewDownload.addEventListener("click", () => {
        if (state.exportPreviewMode === "pdf") {
          generatePdfWithJs(el.btnExportPreviewDownload);
        } else if (state.exportPreviewMode === "html") {
          downloadEditorialHtml(el.btnExportPreviewDownload);
        }
      });
    }

    if (el.btnExportPreviewPrint) {
      el.btnExportPreviewPrint.addEventListener("click", () => {
        if (state.exportPreviewMode === "pdf" && el.exportPreviewPdfPages) {
          const canvases = Array.from(el.exportPreviewPdfPages.querySelectorAll("canvas"));
          if (canvases.length === 0) {
            showToast("Preview is still loading — please wait");
            return;
          }
          try {
            const pageCss = state.pdfPageSize === "letter" ? "letter" : "A4";
            const imgs = canvases
              .map((c) => `<div class="p"><img src="${c.toDataURL("image/png")}" alt="" /></div>`)
              .join("");
            const printFrame = document.createElement("iframe");
            printFrame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
            printFrame.srcdoc = `<!doctype html><html><head><style>@page{size:${pageCss};margin:0}html,body{margin:0;padding:0;background:#fff}.p{page-break-after:always}.p:last-child{page-break-after:auto}img{display:block;width:100%;height:auto}</style></head><body>${imgs}</body></html>`;
            document.body.appendChild(printFrame);
            printFrame.onload = () => {
              try {
                printFrame.contentWindow.focus();
                printFrame.contentWindow.print();
              } catch (_err) {
                showToast("Printing blocked in preview — use Download PDF");
              } finally {
                window.setTimeout(() => printFrame.remove(), 1200);
              }
            };
          } catch (_err) {
            showToast("Printing blocked in preview — use Download PDF");
          }
          return;
        }
        try {
          if (el.exportPreviewFrame && el.exportPreviewFrame.contentWindow) {
            el.exportPreviewFrame.contentWindow.focus();
            el.exportPreviewFrame.contentWindow.print();
          }
        } catch (_err) {
          showToast("Printing blocked in preview — use Download PDF");
        }
      });
    }

    for (const b of el.epLangButtons) {
      b.addEventListener("click", () => {
        state.langMode = b.getAttribute("data-ep-lang") || "en";
        safeStorageSet(STORAGE_KEY_LANG, state.langMode);
        syncLanguageAndPdfControls();
        renderResults();
        refreshExportPreview();
      });
    }
    for (const b of el.epColButtons) {
      b.addEventListener("click", () => {
        state.pdfColumns = Number(b.getAttribute("data-ep-col")) === 2 ? 2 : 1;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    for (const b of el.epSizeButtons) {
      b.addEventListener("click", () => {
        state.pdfPageSize = b.getAttribute("data-ep-size") === "letter" ? "letter" : "a4";
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    for (const b of el.epMarginButtons) {
      b.addEventListener("click", () => {
        state.pdfMargins = b.getAttribute("data-ep-margin") || "standard";
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    for (const b of el.epColorButtons) {
      b.addEventListener("click", () => {
        state.pdfPrintColor = b.getAttribute("data-ep-color") === "palette" ? "palette" : "bw";
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.epPaletteSelect) {
      el.epPaletteSelect.addEventListener("change", () => {
        const chosen = el.epPaletteSelect.value;
        state.pdfPalette = chosen;
        state.pdfPrintColor = chosen === "print-classic" ? "bw" : "palette";
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.btnEpToc) {
      el.btnEpToc.addEventListener("click", () => {
        state.pdfShowToc = !state.pdfShowToc;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.btnEpSolutions) {
      el.btnEpSolutions.addEventListener("click", () => {
        state.pdfShowSolutions = !state.pdfShowSolutions;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.btnEpHints) {
      el.btnEpHints.addEventListener("click", () => {
        state.pdfPrintHints = !state.pdfPrintHints;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.btnEpMeta) {
      el.btnEpMeta.addEventListener("click", () => {
        state.pdfShowMeta = !state.pdfShowMeta;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }

    for (const b of el.epHtmlLangButtons) {
      b.addEventListener("click", () => {
        state.htmlExportLang = b.getAttribute("data-ep-html-lang") || "both";
        refreshExportPreview();
      });
    }
    for (const b of el.epHtmlThemeButtons) {
      b.addEventListener("click", () => {
        state.htmlExportTheme = b.getAttribute("data-ep-html-theme") === "dark" ? "dark" : "light";
        if (!patchExportPreviewInPlace()) refreshExportPreview();
      });
    }
    if (el.btnEpHtmlSolutions) {
      el.btnEpHtmlSolutions.addEventListener("click", () => {
        state.htmlExportSolutions = !state.htmlExportSolutions;
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlHints) {
      el.btnEpHtmlHints.addEventListener("click", () => {
        state.htmlExportHints = !state.htmlExportHints;
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlOrigins) {
      el.btnEpHtmlOrigins.addEventListener("click", () => {
        state.htmlExportOrigins = !state.htmlExportOrigins;
        refreshExportPreview();
      });
    }

    if (el.btnPdfPopoverBrowserPrint) {
      el.btnPdfPopoverBrowserPrint.addEventListener("click", triggerPrintWithFallback);
    }

    if (el.btnPdfPopoverExport) {
      el.btnPdfPopoverExport.addEventListener("click", () => openExportPreview("html"));
    }

    if (el.btnPdfPopoverExportJson) {
      el.btnPdfPopoverExportJson.addEventListener("click", () => exportFilteredJson(el.btnPdfPopoverExportJson));
    }

    if (el.btnPdfExportHtml) {
      el.btnPdfExportHtml.addEventListener("click", () => openExportPreview("html"));
    }

    if (el.btnPdfExportJson) {
      el.btnPdfExportJson.addEventListener("click", () => exportFilteredJson(el.btnPdfExportJson));
    }

    if (el.btnToolbarExport) {
      el.btnToolbarExport.addEventListener("click", (e) => {
        e.stopPropagation();
        state.toolbarExportMenuOpen = !state.toolbarExportMenuOpen;
        if (state.toolbarExportMenuOpen) state.searchTipsOpen = false;
        syncLanguageAndPdfControls();
      });
    }

    if (el.btnToolbarExportPdf) {
      el.btnToolbarExportPdf.addEventListener("click", () => {
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
        openExportPreview("pdf");
      });
    }

    if (el.btnToolbarExportHtml) {
      el.btnToolbarExportHtml.addEventListener("click", () => {
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
        openExportPreview("html");
      });
    }

    if (el.btnToolbarExportJson) {
      el.btnToolbarExportJson.addEventListener("click", () => {
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
        exportFilteredJson(el.btnToolbarExport);
      });
    }

    if (el.btnPdfHelpExport) {
      el.btnPdfHelpExport.addEventListener("click", () => openExportPreview("html"));
    }

    document.addEventListener("click", (e) => {
      if (state.toolbarExportMenuOpen && el.toolbarExportWrap && !el.toolbarExportWrap.contains(e.target)) {
        state.toolbarExportMenuOpen = false;
        syncLanguageAndPdfControls();
      }
      if (state.searchTipsOpen && el.searchWrap && !el.searchWrap.contains(e.target)) {
        state.searchTipsOpen = false;
        syncLanguageAndPdfControls();
      }
      if (state.pdfPrintMenuOpen && el.pdfPrintSplit && !el.pdfPrintSplit.contains(e.target)) {
        state.pdfPrintMenuOpen = false;
        syncLanguageAndPdfControls();
      }
      if (state.chapterMenuOpen && el.filterChapterMs && !el.filterChapterMs.contains(e.target)) {
        state.chapterMenuOpen = false;
        renderChapterMultiSelect();
      }
      if (state.provenanceMenuOpen && el.filterProvenanceMs && !el.filterProvenanceMs.contains(e.target)) {
        state.provenanceMenuOpen = false;
        renderProvenanceMultiSelect();
      }
      if (state.conceptMenuOpen && el.filterConceptMs && !el.filterConceptMs.contains(e.target)) {
        state.conceptMenuOpen = false;
        renderConceptMultiSelect();
      }
    });

    if (el.btnPdfHelpClose) {
      el.btnPdfHelpClose.addEventListener("click", () => {
        if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = true;
      });
    }

    el.btnToggleAllSolutions.addEventListener("click", () => {
      const filtered = getFilteredRecords();
      const perPage = getEffectivePageSize(filtered.length);
      const start = (state.currentPage - 1) * perPage;
      const slice = state.pageSize === "all" ? filtered : filtered.slice(start, start + perPage);
      const allOpen = slice.length > 0 && slice.every((r) => state.openSolutions.has(r.key));
      for (const r of slice) {
        if (allOpen) state.openSolutions.delete(r.key);
        else state.openSolutions.add(r.key);
      }
      renderResults();
    });

    if (el.resultsPageSize) {
      el.resultsPageSize.addEventListener("change", () => {
        const raw = el.resultsPageSize.value;
        state.pageSize = raw === "all" ? "all" : Number(raw) || 20;
        state.currentPage = 1;
        savePrefs();
        renderResults();
      });
    }

    const goToPage = (pageNum) => {
      const total = getFilteredRecords().length;
      const perPage = getEffectivePageSize(total);
      const totalPages = state.pageSize === "all" ? 1 : Math.max(1, Math.ceil(total / perPage));
      const target = Math.min(totalPages, Math.max(1, Math.round(Number(pageNum) || 1)));
      if (target !== state.currentPage) {
        state.currentPage = target;
        renderResults();
        scrollToResultsTop();
      } else if (el.paginationJumpInput) {
        el.paginationJumpInput.value = String(state.currentPage);
      }
    };

    if (el.btnFirstPage) el.btnFirstPage.addEventListener("click", () => goToPage(1));
    el.btnPrevPage.addEventListener("click", () => goToPage(state.currentPage - 1));
    el.btnNextPage.addEventListener("click", () => goToPage(state.currentPage + 1));
    if (el.btnLastPage) {
      el.btnLastPage.addEventListener("click", () => {
        const total = getFilteredRecords().length;
        const perPage = getEffectivePageSize(total);
        const totalPages = state.pageSize === "all" ? 1 : Math.max(1, Math.ceil(total / perPage));
        goToPage(totalPages);
      });
    }
    if (el.paginationPages) {
      el.paginationPages.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-page-num]");
        if (btn) goToPage(Number(btn.getAttribute("data-page-num")));
      });
    }
    if (el.paginationJumpForm && el.paginationJumpInput) {
      el.paginationJumpForm.addEventListener("submit", (e) => {
        e.preventDefault();
        goToPage(el.paginationJumpInput.value);
      });
    }

    // Activity Calendar, Daily Goal & GitHub Contribution Graph
    if (el.btnOpenActivity) {
      el.btnOpenActivity.addEventListener("click", () => openActivityDialog());
    }
    if (el.btnOpenActivitySidebar) {
      el.btnOpenActivitySidebar.addEventListener("click", () => {
        closeMobileSidebar();
        openActivityDialog();
      });
    }
    if (el.activityDialog) {
      el.activityDialog.addEventListener("click", (e) => {
        if (e.target === el.activityDialog) {
          hideHeatmapTooltip();
          closeDialog(el.activityDialog);
          return;
        }
        const hmYearBtn = e.target.closest("[data-hm-year]");
        if (hmYearBtn) {
          const raw = hmYearBtn.getAttribute("data-hm-year");
          state.heatmapYearMode = raw === "rolling" ? "rolling" : Number(raw) || "rolling";
          hideHeatmapTooltip();
          renderActivityDialog();
          if (state.heatmapYearMode === "rolling" && el.heatmapScrollWrap) {
            window.requestAnimationFrame(() => {
              el.heatmapScrollWrap.scrollLeft = el.heatmapScrollWrap.scrollWidth;
            });
          } else if (el.heatmapScrollWrap) {
            window.requestAnimationFrame(() => {
              el.heatmapScrollWrap.scrollLeft = 0;
            });
          }
          return;
        }
        const jumpMonthBtn = e.target.closest("[data-cal-jump-month]");
        if (jumpMonthBtn) {
          state.activityCalMonth = Number(jumpMonthBtn.getAttribute("data-cal-jump-month")) || 0;
          state.activityCalYear = Number(jumpMonthBtn.getAttribute("data-cal-jump-year")) || state.activityCalYear;
          state.calViewMode = "month";
          renderActivityDialog();
          return;
        }
        const dateBtn = e.target.closest("[data-cal-date]");
        if (dateBtn) {
          const key = dateBtn.getAttribute("data-cal-date");
          if (key) {
            state.activitySelectedDate = key;
            const d = parseDateKey(key);
            if (d) {
              state.activityCalYear = d.getFullYear();
              state.activityCalMonth = d.getMonth();
            }
            renderActivityDialog();
          }
          return;
        }
        const jumpBtn = e.target.closest("[data-jump-ex-id]");
        if (jumpBtn) {
          jumpToExerciseById(jumpBtn.getAttribute("data-jump-ex-id"));
        }
      });
      el.activityDialog.addEventListener("close", hideHeatmapTooltip);
      const actBody = el.activityDialog.querySelector(".activity-body");
      if (actBody) actBody.addEventListener("scroll", hideHeatmapTooltip, { passive: true });
    }
    if (el.heatmapScrollWrap) {
      el.heatmapScrollWrap.addEventListener("scroll", hideHeatmapTooltip, { passive: true });
    }
    window.addEventListener("scroll", hideHeatmapTooltip, { passive: true });

    if (el.activityHeatmapGrid) {
      el.activityHeatmapGrid.addEventListener("mouseover", (e) => {
        const cell = e.target.closest(".hm-cell[data-tip]");
        if (cell) showHeatmapTooltip(cell);
      });
      el.activityHeatmapGrid.addEventListener("focusin", (e) => {
        const cell = e.target.closest(".hm-cell[data-tip]");
        if (cell) showHeatmapTooltip(cell);
      });
      el.activityHeatmapGrid.addEventListener("mouseleave", hideHeatmapTooltip);
      el.activityHeatmapGrid.addEventListener("focusout", hideHeatmapTooltip);
    }
    if (el.btnGoalDec) {
      el.btnGoalDec.addEventListener("click", () => setDailyGoal(state.dailyGoal - 1));
    }
    if (el.btnGoalInc) {
      el.btnGoalInc.addEventListener("click", () => setDailyGoal(state.dailyGoal + 1));
    }
    if (el.activityGoalInput) {
      el.activityGoalInput.addEventListener("change", () => setDailyGoal(el.activityGoalInput.value));
    }

    // Daily Goal Calculator controls
    const onGoalCalcChange = () => renderGoalCalculator();
    if (el.goalCalcScope) el.goalCalcScope.addEventListener("change", onGoalCalcChange);
    if (el.goalCalcCount) el.goalCalcCount.addEventListener("input", onGoalCalcChange);
    if (el.goalCalcDuration) {
      el.goalCalcDuration.addEventListener("input", () => {
        if (el.goalCalcDeadline) el.goalCalcDeadline.value = "";
        onGoalCalcChange();
      });
    }
    if (el.goalCalcUnit) {
      el.goalCalcUnit.addEventListener("change", () => {
        if (el.goalCalcDeadline) el.goalCalcDeadline.value = "";
        onGoalCalcChange();
      });
    }
    if (el.goalCalcDayswk) el.goalCalcDayswk.addEventListener("change", onGoalCalcChange);
    if (el.goalCalcDeadline) el.goalCalcDeadline.addEventListener("change", onGoalCalcChange);
    if (el.btnGoalCalcApply) {
      el.btnGoalCalcApply.addEventListener("click", () => {
        const nextGoal = Number(el.btnGoalCalcApply.getAttribute("data-apply-goal"));
        if (Number.isFinite(nextGoal) && nextGoal >= 1) {
          setDailyGoal(nextGoal);
        }
      });
    }

    // Calendar navigation, dropdowns & Month/Year view toggle
    if (el.calMonthSelect) {
      el.calMonthSelect.addEventListener("change", () => {
        state.activityCalMonth = Number(el.calMonthSelect.value) || 0;
        renderActivityDialog();
      });
    }
    if (el.calYearSelect) {
      el.calYearSelect.addEventListener("change", () => {
        state.activityCalYear = Number(el.calYearSelect.value) || new Date().getFullYear();
        renderActivityDialog();
      });
    }
    if (el.btnCalViewMonth) {
      el.btnCalViewMonth.addEventListener("click", () => {
        state.calViewMode = "month";
        renderActivityDialog();
      });
    }
    if (el.btnCalViewYear) {
      el.btnCalViewYear.addEventListener("click", () => {
        state.calViewMode = "year";
        renderActivityDialog();
      });
    }
    if (el.btnCalPrev) {
      el.btnCalPrev.addEventListener("click", () => {
        if (state.calViewMode === "year") {
          state.activityCalYear -= 1;
        } else {
          state.activityCalMonth -= 1;
          if (state.activityCalMonth < 0) {
            state.activityCalMonth = 11;
            state.activityCalYear -= 1;
          }
        }
        renderActivityDialog();
      });
    }
    if (el.btnCalNext) {
      el.btnCalNext.addEventListener("click", () => {
        if (state.calViewMode === "year") {
          state.activityCalYear += 1;
        } else {
          state.activityCalMonth += 1;
          if (state.activityCalMonth > 11) {
            state.activityCalMonth = 0;
            state.activityCalYear += 1;
          }
        }
        renderActivityDialog();
      });
    }
    if (el.btnCalToday) {
      el.btnCalToday.addEventListener("click", () => {
        const today = new Date();
        state.activityCalYear = today.getFullYear();
        state.activityCalMonth = today.getMonth();
        state.activitySelectedDate = toLocalDateKey(today);
        renderActivityDialog();
      });
    }

    // ---------- Local Library, Exercises JSON Upload & Theorem Compare/Merge ----------
    function setLibNotice(node, message, tone) {
      if (!node) return;
      if (!message) {
        node.hidden = true;
        node.textContent = "";
        node.classList.remove("is-ok", "is-warn", "is-err");
        return;
      }
      node.hidden = false;
      node.textContent = message;
      node.classList.remove("is-ok", "is-warn", "is-err");
      if (tone) node.classList.add(tone);
    }

    function formatBytes(bytes) {
      const n = Number(bytes) || 0;
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
      return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    }

    function switchLibTab(tabId) {
      state.libActiveTab = tabId;
      for (const btn of el.libTabButtons || []) {
        const active = btn.getAttribute("data-lib-tab") === tabId;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      }
      for (const [key, panel] of Object.entries(el.libPanels || {})) {
        if (panel) panel.hidden = key !== tabId;
      }
      if (tabId === "manage") {
        refreshLibFilesList();
      }
    }

    async function refreshLibFilesList() {
      if (!el.libFilesTable) return;
      if (!state.serverWritable) {
        if (el.libManageMeta) el.libManageMeta.textContent = "Local server unavailable";
        el.libFilesTable.innerHTML = `<div class="lib-file-row"><div class="lib-file-info"><span class="lib-file-title">Start with <code>node server.mjs</code> to manage files on disk.</span></div></div>`;
        return;
      }
      if (el.libManageMeta) el.libManageMeta.textContent = "Refreshing…";
      try {
        const res = await fetch("/api/files", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const files = Array.isArray(data.files) ? data.files : [];
        const totalEx = files.reduce((acc, f) => acc + (Number(f.exerciseCount) || 0), 0);
        if (el.libManageMeta) {
          el.libManageMeta.textContent = `${files.length} files · ${totalEx} exercises · ${Number(data.theoremsCount) || 0} theorems`;
        }
        if (files.length === 0) {
          el.libFilesTable.innerHTML = `<div class="lib-file-row"><div class="lib-file-info"><span class="lib-file-meta">No exercise JSON files registered yet.</span></div></div>`;
          return;
        }
        el.libFilesTable.innerHTML = files
          .map((f) => {
            const name = escapeHtml(f.file || "");
            const title = escapeHtml(f.title || f.file || "");
            const meta = f.exists
              ? `${escapeHtml(f.file)} · ${Number(f.exerciseCount) || 0} ex. · ${formatBytes(f.bytes)}`
              : `${escapeHtml(f.file)} · missing on disk`;
            return `
              <div class="lib-file-row">
                <div class="lib-file-info">
                  <span class="lib-file-title">${title}</span>
                  <span class="lib-file-meta tabular-nums">${meta}</span>
                </div>
                <button type="button" class="btn btn-danger btn-compact" data-lib-delete-file="${name}">Delete</button>
              </div>
            `;
          })
          .join("");
      } catch (err) {
        if (el.libManageMeta) el.libManageMeta.textContent = "Failed to load files";
        el.libFilesTable.innerHTML = `<div class="lib-file-row"><div class="lib-file-info"><span class="lib-file-meta">${escapeHtml(err.message || "Error")}</span></div></div>`;
      }
    }

    async function handleExercisesFileSelected(file) {
      if (!file) return;
      setLibNotice(el.libExFeedback, "", "");
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const arr = Array.isArray(data)
          ? data
          : isPlainObject(data) && Array.isArray(data.exercises)
            ? data.exercises
            : isPlainObject(data) && Array.isArray(data.items)
              ? data.items
              : null;
        if (!arr || arr.length === 0) {
          throw new Error("Expected a non-empty JSON array of exercises (or { exercises: [...] }).");
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^[^a-zA-Z0-9]+/, "");
        const finalName = /\.json$/i.test(safeName) ? safeName : `${safeName || "exercises"}.json`;
        const niceTitle =
          (isPlainObject(data) && typeof data.title === "string" && data.title.trim()) ||
          finalName.replace(/\.json$/i, "").replace(/[_-]+/g, " ");

        let bilingualCount = 0;
        let figureCount = 0;
        const theoremRefs = new Set();
        for (const item of arr) {
          if (!isPlainObject(item)) continue;
          if (item.statement_en && item.statement_fr) bilingualCount += 1;
          if (Array.isArray(item.figures)) figureCount += item.figures.length;
          if (Array.isArray(item.recommended_theorems)) {
            for (const tid of item.recommended_theorems) {
              if (typeof tid === "string" && tid.trim()) theoremRefs.add(tid.trim());
            }
          }
        }
        const remapCount = Object.keys(state.libLastIdRemap || {}).length;
        state.libPendingExercises = { fileName: finalName, title: niceTitle, data, count: arr.length };
        if (el.libExFilename) el.libExFilename.value = finalName;
        if (el.libExTitle) el.libExTitle.value = niceTitle;
        if (el.libExMeta) el.libExMeta.hidden = false;
        if (el.libExSummary) {
          el.libExSummary.innerHTML =
            `<strong>${arr.length}</strong> exercises · <strong>${Math.round((bilingualCount / arr.length) * 100)}%</strong> bilingual · <strong>${figureCount}</strong> figures · <strong>${theoremRefs.size}</strong> theorem refs` +
            (remapCount > 0 ? `<br/>Auto-remap ready for <strong>${remapCount}</strong> merged theorem ID(s).` : "");
        }
      } catch (err) {
        state.libPendingExercises = null;
        if (el.libExMeta) el.libExMeta.hidden = true;
        setLibNotice(el.libExFeedback, err.message || "Invalid JSON file", "is-err");
      }
    }

    async function saveUploadedExercises() {
      if (!state.libPendingExercises) return;
      if (!state.serverWritable) {
        setLibNotice(el.libExFeedback, "Start with node server.mjs to save files to disk.", "is-warn");
        return;
      }
      const fileName = ((el.libExFilename && el.libExFilename.value) || state.libPendingExercises.fileName).trim();
      const title = ((el.libExTitle && el.libExTitle.value) || state.libPendingExercises.title).trim();
      const overwrite = Boolean(el.libExOverwrite && el.libExOverwrite.checked);
      if (el.btnLibExSave) el.btnLibExSave.disabled = true;
      setLibNotice(el.libExFeedback, "", "");
      try {
        const res = await fetch("/api/exercises", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName,
            title,
            overwrite,
            data: state.libPendingExercises.data,
            idRemap: state.libLastIdRemap || {},
          }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || `Save failed (HTTP ${res.status})`);
        const remapNote = result.remappedTheoremRefs > 0
          ? ` · ${result.remappedTheoremRefs} theorem ref(s) remapped`
          : "";
        setLibNotice(
          el.libExFeedback,
          `Saved ${result.fileName} (${result.exerciseCount} exercises)${remapNote}. Library reloaded.`,
          "is-ok"
        );
        state.libPendingExercises = null;
        if (el.libExMeta) el.libExMeta.hidden = true;
        if (el.libExFileInput) el.libExFileInput.value = "";
        await loadFromManifest();
        showToast(`Added ${result.fileName} (${result.exerciseCount} ex.)`);
      } catch (err) {
        setLibNotice(el.libExFeedback, err.message || "Could not save file", "is-err");
      } finally {
        if (el.btnLibExSave) el.btnLibExSave.disabled = false;
      }
    }

    async function handleTheoremsFileSelected(file) {
      if (!file) return;
      setLibNotice(el.libThFeedback, "", "");
      if (el.libThReport) el.libThReport.hidden = true;
      if (!state.serverWritable) {
        setLibNotice(el.libThFeedback, "Start with node server.mjs to compare and merge theorems.", "is-warn");
        return;
      }
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const res = await fetch("/api/theorems/preview-merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data }),
        });
        const report = await res.json();
        if (!res.ok) throw new Error(report.error || `Compare failed (HTTP ${res.status})`);
        state.libPendingTheorems = { fileName: file.name, data };
        state.libTheoremPreview = report;
        renderTheoremMergeReport(report);
      } catch (err) {
        state.libPendingTheorems = null;
        state.libTheoremPreview = null;
        setLibNotice(el.libThFeedback, err.message || "Invalid theorems JSON", "is-err");
      }
    }

    function renderTheoremMergeReport(report) {
      if (!el.libThReport || !el.libThStats || !el.libThLists) return;
      el.libThReport.hidden = false;
      el.libThStats.innerHTML = `
        <div class="lib-stat-card"><span class="lib-stat-val tabular-nums">${report.existingCount}</span><span class="lib-stat-lbl">Existing kept</span></div>
        <div class="lib-stat-card"><span class="lib-stat-val tabular-nums">${report.exactMatches.length}</span><span class="lib-stat-lbl">Exact matches</span></div>
        <div class="lib-stat-card"><span class="lib-stat-val tabular-nums">${report.nearDuplicates.length}</span><span class="lib-stat-lbl">Near duplicates</span></div>
        <div class="lib-stat-card"><span class="lib-stat-val tabular-nums">${report.newToAdd.length}</span><span class="lib-stat-lbl">New theorems</span></div>
      `;

      const groups = [];
      if (report.newToAdd.length > 0) {
        groups.push(`
          <div class="lib-diff-group">
            <div class="lib-diff-head"><span>New theorems to add</span><span class="tabular-nums">${report.newToAdd.length}</span></div>
            ${report.newToAdd
              .map(
                (t) => `
                <div class="lib-diff-row">
                  <label>
                    <input type="checkbox" data-merge-id="${escapeHtml(t.id)}" checked />
                    <span><span class="lib-diff-id">${escapeHtml(t.id)}</span> · ${escapeHtml(t.name_en || t.name_fr || "")}</span>
                  </label>
                </div>`
              )
              .join("")}
          </div>
        `);
      }
      if (report.nearDuplicates.length > 0) {
        groups.push(`
          <div class="lib-diff-group">
            <div class="lib-diff-head"><span>Possible duplicates (unchecked = keep existing &amp; remap)</span><span class="tabular-nums">${report.nearDuplicates.length}</span></div>
            ${report.nearDuplicates
              .map(
                (d) => `
                <div class="lib-diff-row">
                  <label>
                    <input type="checkbox" data-merge-id="${escapeHtml(d.incomingId)}" />
                    <span><span class="lib-diff-id">${escapeHtml(d.incomingId)}</span> → similar to <span class="lib-diff-id">${escapeHtml(d.existingId)}</span> (${Math.round(d.similarity * 100)}%)</span>
                  </label>
                </div>`
              )
              .join("")}
          </div>
        `);
      }
      if (report.exactMatches.length > 0) {
        groups.push(`
          <div class="lib-diff-group">
            <div class="lib-diff-head"><span>Preserved exact matches (existing kept untouched)</span><span class="tabular-nums">${report.exactMatches.length}</span></div>
            ${report.exactMatches
              .map(
                (m) => `
                <div class="lib-diff-row">
                  <span><span class="lib-diff-id">${escapeHtml(m.incomingId)}</span> matched <span class="lib-diff-id">${escapeHtml(m.existingId)}</span> (${escapeHtml(m.reason)})</span>
                </div>`
              )
              .join("")}
          </div>
        `);
      }
      el.libThLists.innerHTML = groups.join("") || `<div class="lib-diff-group"><div class="lib-diff-row"><span>All uploaded theorems already exist in theorems.json.</span></div></div>`;
      if (el.btnLibThApply) {
        el.btnLibThApply.disabled = report.newToAdd.length === 0 && report.nearDuplicates.length === 0;
      }
    }

    async function applyTheoremMerge() {
      if (!state.libPendingTheorems || !state.serverWritable) return;
      const includeIds = Array.from(el.libThLists.querySelectorAll("input[data-merge-id]:checked"))
        .map((inp) => inp.getAttribute("data-merge-id"))
        .filter(Boolean);
      if (el.btnLibThApply) el.btnLibThApply.disabled = true;
      setLibNotice(el.libThFeedback, "", "");
      try {
        const res = await fetch("/api/theorems/apply-merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: state.libPendingTheorems.data,
            includeIds,
          }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || `Merge failed (HTTP ${res.status})`);
        state.libLastIdRemap = { ...(state.libLastIdRemap || {}), ...(result.idRemap || {}) };
        const remapCount = Object.keys(state.libLastIdRemap).length;
        setLibNotice(
          el.libThFeedback,
          `Merged: kept ${result.keptExisting} existing, skipped ${result.exactSkipped} exact matches, added ${result.addedCount} new (total ${result.totalCount}).` +
            (remapCount > 0 ? ` ${remapCount} ID remap(s) saved for next exercise upload.` : ""),
          "is-ok"
        );
        state.libPendingTheorems = null;
        state.libTheoremPreview = null;
        if (el.libThFileInput) el.libThFileInput.value = "";
        await loadFromManifest();
        showToast(`Theorems merged: +${result.addedCount} new (${result.totalCount} total)`);
      } catch (err) {
        setLibNotice(el.libThFeedback, err.message || "Merge failed", "is-err");
      } finally {
        if (el.btnLibThApply) el.btnLibThApply.disabled = false;
      }
    }

    function wireDropzone(zone, onFile) {
      if (!zone) return;
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("is-dragover");
      });
      zone.addEventListener("dragleave", () => zone.classList.remove("is-dragover"));
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("is-dragover");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) onFile(f);
      });
    }

    if (el.btnOpenLibrary && el.libraryDialog) {
      el.btnOpenLibrary.addEventListener("click", async () => {
        await checkLocalServerHealth();
        switchLibTab(state.libActiveTab || "exercises");
        openDialog(el.libraryDialog);
      });
    }
    if (el.libraryDialog) {
      el.libraryDialog.addEventListener("click", async (e) => {
        if (e.target === el.libraryDialog) {
          closeDialog(el.libraryDialog);
          return;
        }
        const delBtn = e.target.closest("[data-lib-delete-file]");
        if (delBtn) {
          const fileName = delBtn.getAttribute("data-lib-delete-file");
          if (!fileName) return;
          if (!delBtn.getAttribute("data-armed")) {
            delBtn.setAttribute("data-armed", "1");
            delBtn.textContent = "Confirm?";
            window.setTimeout(() => {
              if (delBtn.isConnected) {
                delBtn.removeAttribute("data-armed");
                delBtn.textContent = "Delete";
              }
            }, 3500);
            return;
          }
          delBtn.disabled = true;
          try {
            const res = await fetch(`/api/exercises/${encodeURIComponent(fileName)}`, { method: "DELETE" });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error || `Delete failed`);
            showToast(`Deleted ${fileName}`);
            await loadFromManifest();
            await refreshLibFilesList();
          } catch (err) {
            showToast(err.message || "Delete failed");
            delBtn.disabled = false;
          }
        }
      });
    }
    for (const btn of el.libTabButtons || []) {
      btn.addEventListener("click", () => switchLibTab(btn.getAttribute("data-lib-tab") || "exercises"));
    }
    if (el.libExFileInput) {
      el.libExFileInput.addEventListener("change", () => {
        const f = el.libExFileInput.files && el.libExFileInput.files[0];
        if (f) handleExercisesFileSelected(f);
      });
    }
    if (el.libThFileInput) {
      el.libThFileInput.addEventListener("change", () => {
        const f = el.libThFileInput.files && el.libThFileInput.files[0];
        if (f) handleTheoremsFileSelected(f);
      });
    }
    wireDropzone(el.libExDropzone, handleExercisesFileSelected);
    wireDropzone(el.libThDropzone, handleTheoremsFileSelected);
    if (el.btnLibExSave) el.btnLibExSave.addEventListener("click", saveUploadedExercises);
    if (el.btnLibThApply) el.btnLibThApply.addEventListener("click", applyTheoremMerge);
    if (el.btnLibRefresh) el.btnLibRefresh.addEventListener("click", refreshLibFilesList);

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (e.target && e.target.isContentEditable);

      if (e.key === "Escape") {
        if (state.toolbarExportMenuOpen) {
          state.toolbarExportMenuOpen = false;
          syncLanguageAndPdfControls();
          return;
        }
        if (state.searchTipsOpen) {
          state.searchTipsOpen = false;
          syncLanguageAndPdfControls();
          return;
        }
        if (state.chapterMenuOpen) {
          state.chapterMenuOpen = false;
          renderChapterMultiSelect();
          return;
        }
        if (state.provenanceMenuOpen) {
          state.provenanceMenuOpen = false;
          renderProvenanceMultiSelect();
          return;
        }
        if (state.conceptMenuOpen) {
          state.conceptMenuOpen = false;
          renderConceptMultiSelect();
          return;
        }
        if (el.sidebar.classList.contains("is-open")) {
          closeMobileSidebar();
          return;
        }
        const anyDialogOpen =
          el.settingsDialog.open ||
          el.lightboxDialog.open ||
          Boolean(el.activityDialog && el.activityDialog.open) ||
          Boolean(el.libraryDialog && el.libraryDialog.open) ||
          Boolean(el.exportPreviewDialog && el.exportPreviewDialog.open);
        if (!anyDialogOpen && state.pdfMode) {
          if (state.pdfPrintMenuOpen) {
            state.pdfPrintMenuOpen = false;
            syncLanguageAndPdfControls();
          } else if (state.pdfSettingsOpen) {
            state.pdfSettingsOpen = false;
            syncLanguageAndPdfControls();
          } else {
            setPdfMode(false);
          }
        }
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || state.pdfMode) return;

      if (e.key === "/") {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key === "j" || e.key === "ArrowDown") {
        moveFocus(1);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        moveFocus(-1);
      } else if (e.key === "s" && state.focusedRecordKey) {
        const btn = document.querySelector(`[data-toggle-solution="${CSS.escape(state.focusedRecordKey)}"]`);
        if (btn) btn.click();
      } else if ((e.key === "d" || e.key === "t" || e.key === "x") && state.focusedRecordKey) {
        const rec = getAllRecords().find((r) => r.key === state.focusedRecordKey);
        const exId = rec && rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id : "";
        if (exId) {
          const map = { d: "solved", t: "todo", x: "none" };
          setExerciseStatus(exId, map[e.key]);
        }
      }
    });
  }

  /* Initialization */
  applyTheme(state.theme);
  applyComfort();
  syncSidebarState();
  bindEvents();
  el.sidebarManifestLabel.textContent = state.settings.manifestPath.split("/").pop() || "manifest.json";
  checkLocalServerHealth();
  loadFromManifest();
})();

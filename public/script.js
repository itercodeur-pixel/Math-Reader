/* Starmath — Pure Vanilla JS bilingual math exercise workbench (manifest-indexed, local Node server capable, zero frameworks) */
(function () {
  "use strict";

  const STORAGE_KEY_SETTINGS = "axiom_settings_v2";
  const STORAGE_KEY_THEME = "axiom_theme_v1";
  const STORAGE_KEY_LANG = "axiom_lang_v2";
  const STORAGE_KEY_PREFS = "axiom_prefs_v2";
  const STORAGE_KEY_EXPORT_PRESETS = "starmath_export_presets_v1";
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
    showSolutions: savedPrefs.showSolutions,
    showHints: savedPrefs.showHints,
    blockOrder: savedPrefs.blockOrder === "solution-first" ? "solution-first" : "hint-first",
    langOrder: savedPrefs.langOrder === "fr-en" ? "fr-en" : "en-fr",
    separateLangBlocks: savedPrefs.separateLangBlocks === true,
    hideBorders: savedPrefs.hideBorders,
    pdfMode: false,
    readerColumns: savedPrefs.readerColumns, // "auto" | 1 | 2 | 3 | 4 | 5
    readerColumnsLinked: savedPrefs.readerColumnsLinked,
    pdfColumns: savedPrefs.pdfColumns,
    pdfShowMeta: savedPrefs.pdfShowMeta,
    pdfShowToc: savedPrefs.pdfShowToc,
    pdfPalette: savedPrefs.pdfPalette,
    pdfStyleOutside: savedPrefs.pdfStyleOutside,
    pdfPageSize: savedPrefs.pdfPageSize,
    pdfMargins: savedPrefs.pdfMargins,
    pdfPrintColor: savedPrefs.pdfPrintColor,
    pdfBodyFont: savedPrefs.pdfBodyFont,
    pdfMathFont: savedPrefs.pdfMathFont,
    pdfFontSize: savedPrefs.pdfFontSize,
    pdfLineHeight: savedPrefs.pdfLineHeight,
    pdfExGap: savedPrefs.pdfExGap,
    pdfFigureAlign: savedPrefs.pdfFigureAlign,
    pdfFigureSize: savedPrefs.pdfFigureSize,
    pdfFigureFit: savedPrefs.pdfFigureFit,
    pdfFigureBorder: savedPrefs.pdfFigureBorder,
    pdfFigureCaptions: savedPrefs.pdfFigureCaptions,
    pdfShowHeader: savedPrefs.pdfShowHeader,
    pdfShowFooter: savedPrefs.pdfShowFooter,
    pdfShowPageNumbers: savedPrefs.pdfShowPageNumbers,
    pdfNormalBorder: savedPrefs.pdfNormalBorder,
    pdfLisiere: savedPrefs.pdfLisiere,
    pdfHideBorders: !savedPrefs.pdfNormalBorder,
    exportPreviewZoom: 1,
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
    collections: [],
    solvedSpans: [],
    selectedCollectionId: "",
    collectionPickerExId: "",
    collectionExportId: "",
    exportCollectionId: "",
    exportSelectedOnly: false,
    selectedExerciseIds: new Set(),
    lastSelectedCardId: "",
    pdfCustomBg: savedPrefs.pdfCustomBg,
    pdfCustomText: savedPrefs.pdfCustomText,
    pdfCustomAccent: savedPrefs.pdfCustomAccent,
    pdfCustomCardBg: savedPrefs.pdfCustomCardBg,
    pdfCustomBorder: savedPrefs.pdfCustomBorder,
    pdfCustomLisiere: savedPrefs.pdfCustomLisiere,
    pdfMarginTopMm: savedPrefs.pdfMarginTopMm,
    pdfMarginRightMm: savedPrefs.pdfMarginRightMm,
    pdfMarginBottomMm: savedPrefs.pdfMarginBottomMm,
    pdfMarginLeftMm: savedPrefs.pdfMarginLeftMm,
    pdfCardPaddingMm: savedPrefs.pdfCardPaddingMm,
    pdfBlockMarginMm: savedPrefs.pdfBlockMarginMm,
    pdfSolutionMarginMm: savedPrefs.pdfSolutionMarginMm,
    pdfColGapMm: 5,
    pdfBorderWidthMm: savedPrefs.pdfBorderWidthMm,
    pdfLisiereWidthMm: savedPrefs.pdfLisiereWidthMm,
    pdfSubqStyle: savedPrefs.pdfSubqStyle,
    pdfSubqLabels: savedPrefs.pdfSubqLabels,
    pdfSubqGapMm: savedPrefs.pdfSubqGapMm,
    pdfShadow: savedPrefs.pdfShadow,
    pdfEffect: savedPrefs.pdfEffect,
    pdfGroupBy: savedPrefs.pdfGroupBy,
    pdfShowProvSubtitles: savedPrefs.pdfShowProvSubtitles,
    pdfMetaOrder: savedPrefs.pdfMetaOrder,
    pdfMetaVisible: savedPrefs.pdfMetaVisible,
    pdfHeaderAlign: "left",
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
    activeExportPresetId: "",
    htmlExportTheme: "light",
    htmlExportCols: 1,
    htmlExportFont: "sans",
    htmlExportFigSize: "medium",
    htmlExportToc: true,
    htmlExportBg: savedPrefs.htmlExportBg,
    htmlExportText: savedPrefs.htmlExportText,
    htmlExportAccent: savedPrefs.htmlExportAccent,
    htmlExportCardBg: savedPrefs.htmlExportCardBg,
    htmlExportBorderColor: savedPrefs.htmlExportBorderColor,
    htmlExportLisiereColor: savedPrefs.htmlExportLisiereColor,
    htmlExportMargin: 22,
    htmlExportCardPad: 20,
    htmlExportBlockMargin: savedPrefs.htmlExportBlockMargin,
    htmlExportSolutionMargin: savedPrefs.htmlExportSolutionMargin,
    htmlExportCardGap: 18,
    htmlExportFontSize: 15,
    htmlExportLineHeight: 1.55,
    htmlExportRadius: 0,
    htmlExportMaxWidth: 1240,
    htmlExportBorder: "thin",
    htmlExportLisiere: savedPrefs.htmlExportLisiere,
    htmlExportLisiereWidth: savedPrefs.htmlExportLisiereWidth,
    htmlExportSubqStyle: savedPrefs.htmlExportSubqStyle,
    htmlExportSubqLabels: savedPrefs.htmlExportSubqLabels,
    htmlExportSubqGap: savedPrefs.htmlExportSubqGap,
    htmlExportShadow: savedPrefs.htmlExportShadow,
    htmlExportEffect: savedPrefs.htmlExportEffect,
    htmlExportGroupBy: savedPrefs.htmlExportGroupBy,
    htmlExportProvSubtitles: savedPrefs.htmlExportProvSubtitles,
    htmlExportMetaOrder: savedPrefs.htmlExportMetaOrder,
    htmlExportMetaVisible: savedPrefs.htmlExportMetaVisible,
    presetGalleryOpen: false,
    presetGalleryFormat: "all",
    presetGallerySearch: "",
    selectedPresetIds: new Set(),
    lastSelectedPresetId: "",
    jsonExportLang: "both",
    jsonExportIndent: 2,
    jsonExportMeta: true,
    jsonExportSolutions: true,
    jsonExportHints: true,
    jsonExportFigures: true,
    jsonExportStatus: false,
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
    epZoomGroup: document.getElementById("ep-zoom-group"),
    btnEpZoomOut: document.getElementById("btn-ep-zoom-out"),
    btnEpZoomReset: document.getElementById("btn-ep-zoom-reset"),
    btnEpZoomIn: document.getElementById("btn-ep-zoom-in"),
    btnEpZoomFit: document.getElementById("btn-ep-zoom-fit"),
    btnExportPreviewFullscreen: document.getElementById("btn-export-preview-fullscreen"),
    exportPreviewResizer: document.getElementById("export-preview-resizer"),
    btnExportPreviewDownload: document.getElementById("btn-export-preview-download"),
    exportPreviewDownloadLabel: document.getElementById("export-preview-download-label"),
    exportPreviewControlsPdf: document.getElementById("export-preview-controls-pdf"),
    exportPreviewControlsHtml: document.getElementById("export-preview-controls-html"),
    exportPreviewControlsJson: document.getElementById("export-preview-controls-json"),
    exportScopePill: document.getElementById("export-scope-pill"),
    exportScopePillText: document.getElementById("export-scope-pill-text"),
    btnExportScopeClear: document.getElementById("btn-export-scope-clear"),
    epModeButtons: Array.from(document.querySelectorAll("[data-ep-mode]")),
    exportCommonControls: document.getElementById("ep-common-controls"),
    epCommonLangButtons: Array.from(document.querySelectorAll("[data-common-lang]")),
    epCommonBlockButtons: Array.from(document.querySelectorAll("[data-common-block]")),
    epCommonLangOrderButtons: Array.from(document.querySelectorAll("[data-common-langorder]")),
    epCommonSeparationButtons: Array.from(document.querySelectorAll("[data-common-separation]")),
    epCommonColumnsButtons: Array.from(document.querySelectorAll("[data-common-columns]")),
    epCommonMarginButtons: Array.from(document.querySelectorAll("[data-common-margin]")),
    epCommonMarginInputs: Array.from(document.querySelectorAll("[data-common-margin-side]")),
    epCommonMarginOutputs: Array.from(document.querySelectorAll("[data-common-margin-out]")),
    epCommonBodyFontSelect: document.getElementById("common-body-font"),
    epCommonMathFontSelect: document.getElementById("common-math-font"),
    epCommonFontSizeInput: document.getElementById("common-font-size"),
    epCommonFontSizeOutput: document.getElementById("common-font-size-out"),
    epCommonBoolButtons: Array.from(document.querySelectorAll("[data-common-bool]")),
    epPresetSelect: document.getElementById("ep-preset-select"),
    btnEpPresetSave: document.getElementById("btn-ep-preset-save"),
    btnEpPresetUpdate: document.getElementById("btn-ep-preset-update"),
    btnEpPresetDelete: document.getElementById("btn-ep-preset-delete"),
    btnEpPresetGallery: document.getElementById("btn-ep-preset-gallery"),
    epPresetGallery: document.getElementById("ep-preset-gallery"),
    epPresetGalleryGrid: document.getElementById("ep-preset-gallery-grid"),
    epGallerySearch: document.getElementById("ep-gallery-search"),
    epGalleryFmtButtons: Array.from(document.querySelectorAll("[data-gallery-fmt]")),
    epGalCntAll: document.getElementById("ep-gal-cnt-all"),
    epGalCntPdf: document.getElementById("ep-gal-cnt-pdf"),
    epGalCntHtml: document.getElementById("ep-gal-cnt-html"),
    epGalCntJson: document.getElementById("ep-gal-cnt-json"),
    btnEpGalSelAll: document.getElementById("btn-ep-gal-sel-all"),
    btnEpGalSelNone: document.getElementById("btn-ep-gal-sel-none"),
    epGalSelCount: document.getElementById("ep-gal-sel-count"),
    btnEpGalClose: document.getElementById("btn-ep-gal-close"),
    epGalleryBulkBar: document.getElementById("ep-gallery-bulk-bar"),
    epBulkShadow: document.getElementById("ep-bulk-shadow"),
    epBulkEffect: document.getElementById("ep-bulk-effect"),
    btnEpBulkBorder: document.getElementById("btn-ep-bulk-border"),
    btnEpBulkLisiere: document.getElementById("btn-ep-bulk-lisiere"),
    btnEpBulkDuplicate: document.getElementById("btn-ep-bulk-duplicate"),
    btnEpBulkExport: document.getElementById("btn-ep-bulk-export"),
    btnEpBulkDelete: document.getElementById("btn-ep-bulk-delete"),
    epPdfMetaOrderList: document.getElementById("ep-pdf-meta-order-list"),
    epHtmlMetaOrderList: document.getElementById("ep-html-meta-order-list"),
    epPresetForm: document.getElementById("ep-preset-form"),
    epPresetName: document.getElementById("ep-preset-name"),
    btnEpPresetCancel: document.getElementById("btn-ep-preset-cancel"),
    exportPreviewFrame: document.getElementById("export-preview-frame"),
    pdfPreviewViewer: document.getElementById("pdf-preview-viewer"),
    pdfPreviewPages: document.getElementById("pdf-preview-pages"),
    jsonPreviewViewer: document.getElementById("json-preview-viewer"),
    jsonPreviewCode: document.getElementById("json-preview-code"),
    exportPreviewStatus: document.getElementById("export-preview-status"),
    exportPreviewStatusText: document.getElementById("export-preview-status-text"),
    epColButtons: Array.from(document.querySelectorAll("[data-ep-col]")),
    epSizeButtons: Array.from(document.querySelectorAll("[data-ep-size]")),
    epMarginButtons: Array.from(document.querySelectorAll("[data-ep-margin]")),
    epColorButtons: Array.from(document.querySelectorAll("[data-ep-color]")),
    epPaletteSelect: document.getElementById("ep-palette-select"),
    btnEpToc: document.getElementById("btn-ep-toc"),
    btnEpSolutions: document.getElementById("btn-ep-solutions"),
    btnEpHints: document.getElementById("btn-ep-hints"),
    btnEpMeta: document.getElementById("btn-ep-meta"),
    epTabButtons: Array.from(document.querySelectorAll("[data-ep-tab]")),
    epPanels: Array.from(document.querySelectorAll("[data-ep-panel]")),
    pdfOptSelects: Array.from(document.querySelectorAll("[data-pdf-opt]")),
    pdfRangeInputs: Array.from(document.querySelectorAll("[data-pdf-range]")),
    pdfRangeOutputs: Array.from(document.querySelectorAll("[data-pdf-out]")),
    colorSwatchButtons: Array.from(document.querySelectorAll("[data-color-picker]")),
    btnEpPdfResetColors: document.getElementById("btn-ep-pdf-reset-colors"),
    pdfSegButtons: Array.from(document.querySelectorAll("[data-pdf-seg]")),
    pdfBoolButtons: Array.from(document.querySelectorAll("[data-pdf-bool]")),
    epHtmlThemeButtons: Array.from(document.querySelectorAll("[data-ep-html-theme]")),
    epHtmlColButtons: Array.from(document.querySelectorAll("[data-ep-html-col]")),
    epHtmlFontButtons: Array.from(document.querySelectorAll("[data-ep-html-font]")),
    epHtmlFigSizeButtons: Array.from(document.querySelectorAll("[data-ep-html-figsize]")),
    epHtmlBorderButtons: Array.from(document.querySelectorAll("[data-ep-html-border]")),
    epHtmlSubqStyleButtons: Array.from(document.querySelectorAll("[data-ep-html-subq-style]")),
    epHtmlSubqLabelButtons: Array.from(document.querySelectorAll("[data-ep-html-subq-labels]")),
    epHtmlShadowButtons: Array.from(document.querySelectorAll("[data-ep-html-shadow]")),
    epHtmlEffectButtons: Array.from(document.querySelectorAll("[data-ep-html-effect]")),
    epHtmlGroupByButtons: Array.from(document.querySelectorAll("[data-ep-html-groupby]")),
    btnEpHtmlProvSub: document.getElementById("btn-ep-html-prov-sub"),
    btnEpHtmlLisiere: document.getElementById("btn-ep-html-lisiere"),
    btnEpHtmlResetColors: document.getElementById("btn-ep-html-reset-colors"),
    htmlRangeInputs: Array.from(document.querySelectorAll("[data-html-range]")),
    htmlRangeOutputs: Array.from(document.querySelectorAll("[data-html-out]")),
    epJsonLangButtons: Array.from(document.querySelectorAll("[data-ep-json-lang]")),
    epJsonIndentButtons: Array.from(document.querySelectorAll("[data-ep-json-indent]")),
    btnEpJsonMeta: document.getElementById("btn-ep-json-meta"),
    btnEpJsonSolutions: document.getElementById("btn-ep-json-solutions"),
    btnEpJsonHints: document.getElementById("btn-ep-json-hints"),
    btnEpJsonFigures: document.getElementById("btn-ep-json-figures"),
    btnEpJsonStatus: document.getElementById("btn-ep-json-status"),
    btnEpHtmlToc: document.getElementById("btn-ep-html-toc"),
    btnEpHtmlSolutions: document.getElementById("btn-ep-html-solutions"),
    btnEpHtmlHints: document.getElementById("btn-ep-html-hints"),
    btnEpHtmlKeepFigColors: document.getElementById("btn-ep-html-keep-fig-colors"),
    stColorPickerPopover: document.getElementById("st-color-picker-popover"),
    stCpPreviewSwatch: document.getElementById("st-cp-preview-swatch"),
    stCpTitle: document.getElementById("st-cp-title"),
    stCpClose: document.getElementById("st-cp-close"),
    stCpSvCanvas: document.getElementById("st-cp-sv-canvas"),
    stCpSvCursor: document.getElementById("st-cp-sv-cursor"),
    stCpHueCanvas: document.getElementById("st-cp-hue-canvas"),
    stCpHueThumb: document.getElementById("st-cp-hue-thumb"),
    stCpHexInput: document.getElementById("st-cp-hex-input"),
    stCpRgbReadout: document.getElementById("st-cp-rgb-readout"),
    stCpSwatches: document.getElementById("st-cp-swatches"),
    stCpReset: document.getElementById("st-cp-reset"),
    stCpDone: document.getElementById("st-cp-done"),
    bulkSelectionBar: document.getElementById("bulk-selection-bar"),
    btnSelAllFiltered: document.getElementById("btn-sel-all-filtered"),
    selAllFilteredCount: document.getElementById("sel-all-filtered-count"),
    btnSelPage: document.getElementById("btn-sel-page"),
    selCountBadge: document.getElementById("sel-count-badge"),
    btnSelClear: document.getElementById("btn-sel-clear"),
    bulkSelActions: document.getElementById("bulk-sel-actions"),
    btnSelMarkSolved: document.getElementById("btn-sel-mark-solved"),
    btnSelMarkTodo: document.getElementById("btn-sel-mark-todo"),
    btnSelExportPdf: document.getElementById("btn-sel-export-pdf"),
    btnSelExportHtml: document.getElementById("btn-sel-export-html"),
    btnSelExportJson: document.getElementById("btn-sel-export-json"),
    optStmtTranslations: document.getElementById("opt-stmt-translations"),
    optSolTranslations: document.getElementById("opt-sol-translations"),
    optOriginLabels: document.getElementById("opt-origin-labels"),
    optHideBorders: document.getElementById("opt-hide-borders"),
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
    btnPdfPopoverExport: document.getElementById("btn-pdf-popover-export"),
    btnPdfPopoverExportJson: document.getElementById("btn-pdf-popover-export-json"),
    pdfSheetHeader: document.getElementById("pdf-sheet-header"),
    pdfToc: document.getElementById("pdf-toc"),
    loadProgress: document.getElementById("load-progress"),
    loadProgressText: document.getElementById("load-progress-text"),
    readerPreviewLoader: document.getElementById("reader-preview-loader"),
    readerPreviewLoaderText: document.getElementById("reader-preview-loader-text"),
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
    settingStmtTranslations: document.getElementById("setting-stmt-translations"),
    settingSolTranslations: document.getElementById("setting-sol-translations"),
    settingOriginLabels: document.getElementById("setting-origin-labels"),
    settingHideBorders: document.getElementById("setting-hide-borders"),
    btnSettingsDefaults: document.getElementById("btn-settings-defaults"),
    lightboxDialog: document.getElementById("lightbox-dialog"),
    lightboxCaption: document.getElementById("lightbox-caption"),
    lightboxLoader: document.getElementById("lightbox-loader"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxMeta: document.getElementById("lightbox-meta"),
    readerColButtons: Array.from(document.querySelectorAll("[data-reader-col]")),
    mainContent: document.getElementById("main-content"),
    btnOpenGenPrompt: document.getElementById("btn-open-gen-prompt"),
    btnQuickCopyPrompt: document.getElementById("btn-quick-copy-prompt"),
    genPromptDialog: document.getElementById("gen-prompt-dialog"),
    gpChapterSelect: document.getElementById("gp-chapter-select"),
    gpChapterCustomWrap: document.getElementById("gp-chapter-custom-wrap"),
    gpChapterCustom: document.getElementById("gp-chapter-custom"),
    gpCount: document.getElementById("gp-count"),
    gpCountAuto: document.getElementById("gp-count-auto"),
    gpLang: document.getElementById("gp-lang"),
    gpProvenance: document.getElementById("gp-provenance"),
    gpDifficulty: document.getElementById("gp-difficulty"),
    gpAuthenticity: document.getElementById("gp-authenticity"),
    gpSubquestions: document.getElementById("gp-subquestions"),
    gpSynthetic: document.getElementById("gp-synthetic"),
    gpNotes: document.getElementById("gp-notes"),
    gpIncludeTheorems: document.getElementById("gp-include-theorems"),
    gpIncludeThDetails: document.getElementById("gp-include-th-details"),
    gpIncludeFigures: document.getElementById("gp-include-figures"),
    gpIncludeSchema: document.getElementById("gp-include-schema"),
    gpThCount: document.getElementById("gp-th-count"),
    gpMeta: document.getElementById("gp-meta"),
    gpTextarea: document.getElementById("gp-textarea"),
    btnGpCopyTheorems: document.getElementById("btn-gp-copy-theorems"),
    btnGpCopy: document.getElementById("btn-gp-copy"),
    btnExportCollections: document.getElementById("btn-export-collections"),
    btnNewCollection: document.getElementById("btn-new-collection"),
    newCollectionForm: document.getElementById("new-collection-form"),
    newCollectionInput: document.getElementById("new-collection-input"),
    collectionsList: document.getElementById("collections-list"),
    activeCollectionChip: document.getElementById("active-collection-chip"),
    activeCollectionChipName: document.getElementById("active-collection-chip-name"),
    btnClearActiveCollection: document.getElementById("btn-clear-active-collection"),
    collectionPickerPopover: document.getElementById("collection-picker-popover"),
    cpExId: document.getElementById("cp-ex-id"),
    cpList: document.getElementById("cp-list"),
    cpCreateForm: document.getElementById("cp-create-form"),
    cpCreateInput: document.getElementById("cp-create-input"),
    collectionExportPopover: document.getElementById("collection-export-popover"),
    ceColName: document.getElementById("ce-col-name"),
    ceColCount: document.getElementById("ce-col-count"),
    toast: document.getElementById("toast"),
    toastMsg: document.getElementById("toast-msg"),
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
        const legacyHtmlMarginPx = Number(saved.htmlExportMargin);
        const legacyHtmlMarginMm = Number.isFinite(legacyHtmlMarginPx)
          ? Math.min(30, Math.max(5, Math.round(legacyHtmlMarginPx / 2.835)))
          : 12;
        const legacyBodyFont = saved.htmlExportFont === "serif" ? "serif"
          : saved.htmlExportFont === "mono" ? "mono"
          : saved.htmlExportFont === "sans" ? "sans" : "serif";
        const legacyColumns = saved.htmlExportCols === 3 ? 3 : saved.htmlExportCols === 2 ? 2 : 1;
        const legacyFontPt = Number.isFinite(Number(saved.htmlExportFontSize))
          ? Math.min(13.5, Math.max(8, Math.round(Number(saved.htmlExportFontSize) * 0.75 * 2) / 2))
          : 10;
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

  let diskPrefsSaveTimer = null;
  let diskPrefsHydrated = false;

  function buildDiskPrefsPayload() {
    return {
      theme: state.theme === "dark" ? "dark" : "light",
      langMode: state.langMode === "fr" || state.langMode === "both" ? state.langMode : "en",
      settings: state.settings,
      prefs: {
        showStatementTranslations: state.showStatementTranslations,
        showSolutionTranslations: state.showSolutionTranslations,
        showOriginLabels: state.showOriginLabels,
        showSolutions: state.showSolutions,
        showHints: state.showHints,
        blockOrder: state.blockOrder,
        langOrder: state.langOrder,
        separateLangBlocks: state.separateLangBlocks,
        hideBorders: state.hideBorders,
        readerColumns: state.readerColumns,
        readerColumnsLinked: state.readerColumnsLinked,
        pdfColumns: state.pdfColumns,
        pdfShowMeta: state.pdfShowMeta,
        pdfShowToc: state.pdfShowToc,
        pdfPalette: state.pdfPalette,
        pdfStyleOutside: state.pdfStyleOutside,
        pdfPageSize: state.pdfPageSize,
        pdfMargins: state.pdfMargins,
        pdfPrintColor: state.pdfPrintColor,
        pdfBodyFont: state.pdfBodyFont,
        pdfMathFont: state.pdfMathFont,
        pdfFontSize: state.pdfFontSize,
        pdfLineHeight: state.pdfLineHeight,
        pdfExGap: state.pdfExGap,
        pdfFigureAlign: state.pdfFigureAlign,
        pdfFigureSize: state.pdfFigureSize,
        pdfFigureFit: state.pdfFigureFit,
        pdfFigureBorder: state.pdfFigureBorder,
        pdfFigureCaptions: state.pdfFigureCaptions,
        pdfShowHeader: state.pdfShowHeader,
        pdfShowFooter: state.pdfShowFooter,
        pdfShowPageNumbers: state.pdfShowPageNumbers,
        pdfNormalBorder: state.pdfNormalBorder,
        pdfLisiere: state.pdfLisiere,
        pdfHideBorders: !state.pdfNormalBorder,
        pdfCustomBg: state.pdfCustomBg,
        pdfCustomText: state.pdfCustomText,
        pdfCustomAccent: state.pdfCustomAccent,
        pdfCustomCardBg: state.pdfCustomCardBg,
        pdfCustomBorder: state.pdfCustomBorder,
        pdfCustomLisiere: state.pdfCustomLisiere,
        pdfMarginTopMm: state.pdfMarginTopMm,
        pdfMarginRightMm: state.pdfMarginRightMm,
        pdfMarginBottomMm: state.pdfMarginBottomMm,
        pdfMarginLeftMm: state.pdfMarginLeftMm,
        pdfCardPaddingMm: state.pdfCardPaddingMm,
        pdfBlockMarginMm: state.pdfBlockMarginMm,
        pdfSolutionMarginMm: state.pdfSolutionMarginMm,
        pdfColGapMm: state.pdfColGapMm,
        pdfBorderWidthMm: state.pdfBorderWidthMm,
        pdfLisiereWidthMm: state.pdfLisiereWidthMm,
        pdfSubqStyle: state.pdfSubqStyle,
        pdfSubqLabels: state.pdfSubqLabels,
        pdfSubqGapMm: state.pdfSubqGapMm,
        pdfShadow: state.pdfShadow,
        pdfEffect: state.pdfEffect,
        pdfGroupBy: state.pdfGroupBy,
        pdfShowProvSubtitles: state.pdfShowProvSubtitles,
        pdfMetaOrder: state.pdfMetaOrder,
        pdfMetaVisible: state.pdfMetaVisible,
        pdfHeaderAlign: state.pdfHeaderAlign,
        htmlExportTheme: state.htmlExportTheme,
        htmlExportCols: state.htmlExportCols,
        htmlExportFont: state.htmlExportFont,
        htmlExportFigSize: state.htmlExportFigSize,
        htmlExportBorder: state.htmlExportBorder,
        htmlExportLisiere: state.htmlExportLisiere,
        htmlExportLisiereWidth: state.htmlExportLisiereWidth,
        htmlExportSubqStyle: state.htmlExportSubqStyle,
        htmlExportSubqLabels: state.htmlExportSubqLabels,
        htmlExportSubqGap: state.htmlExportSubqGap,
        htmlExportShadow: state.htmlExportShadow,
        htmlExportEffect: state.htmlExportEffect,
        htmlExportGroupBy: state.htmlExportGroupBy,
        htmlExportProvSubtitles: state.htmlExportProvSubtitles,
        htmlExportMetaOrder: state.htmlExportMetaOrder,
        htmlExportMetaVisible: state.htmlExportMetaVisible,
        htmlExportBg: state.htmlExportBg,
        htmlExportText: state.htmlExportText,
        htmlExportAccent: state.htmlExportAccent,
        htmlExportCardBg: state.htmlExportCardBg,
        htmlExportBorderColor: state.htmlExportBorderColor,
        htmlExportLisiereColor: state.htmlExportLisiereColor,
        htmlExportMargin: state.htmlExportMargin,
        htmlExportCardPad: state.htmlExportCardPad,
        htmlExportBlockMargin: state.htmlExportBlockMargin,
        htmlExportSolutionMargin: state.htmlExportSolutionMargin,
        htmlExportCardGap: state.htmlExportCardGap,
        htmlExportFontSize: state.htmlExportFontSize,
        htmlExportLineHeight: state.htmlExportLineHeight,
        htmlExportRadius: state.htmlExportRadius,
        htmlExportMaxWidth: state.htmlExportMaxWidth,
        htmlExportToc: state.htmlExportToc,
        htmlExportSolutions: state.showSolutions,
        htmlExportHints: state.showHints,
        jsonExportLang: state.jsonExportLang,
        jsonExportIndent: state.jsonExportIndent,
        jsonExportMeta: state.jsonExportMeta,
        jsonExportSolutions: state.jsonExportSolutions,
        jsonExportHints: state.jsonExportHints,
        jsonExportFigures: state.jsonExportFigures,
        jsonExportStatus: state.jsonExportStatus,
        comfortBrightness: state.comfortBrightness,
        comfortContrast: state.comfortContrast,
        comfortWarmth: state.comfortWarmth,
        comfortFontScale: state.comfortFontScale,
        figuresKeepColor: state.figuresKeepColor,
        figuresKeepColorDefaultV2: true,
        figuresKeepBrightness: state.figuresKeepBrightness,
        sidebarCollapsed: state.sidebarCollapsed,
        pageSize: state.pageSize,
      },
    };
  }

  function scheduleDiskPrefsSave() {
    if (!diskPrefsHydrated || typeof window.fetch !== "function") return;
    if (diskPrefsSaveTimer) window.clearTimeout(diskPrefsSaveTimer);
    diskPrefsSaveTimer = window.setTimeout(() => {
      diskPrefsSaveTimer = null;
      window
        .fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildDiskPrefsPayload()),
        })
        .catch(() => {});
    }, 180);
  }

  function saveSettings() {
    safeStorageSet(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
    scheduleDiskPrefsSave();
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

  function parseCollectionsArray(rawList) {
    const out = [];
    if (!Array.isArray(rawList)) return out;
    const seen = new Set();
    for (const rawCol of rawList) {
      if (!isPlainObject(rawCol)) continue;
      const id = String(rawCol.id || "").trim().slice(0, 80);
      const name = String(rawCol.name || "").trim().slice(0, 120);
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      const exSet = new Set();
      if (Array.isArray(rawCol.exercise_ids)) {
        for (const exId of rawCol.exercise_ids) {
          const clean = String(exId || "").trim();
          if (clean) exSet.add(clean);
        }
      }
      const createdAt =
        typeof rawCol.created_at === "string" && !Number.isNaN(Date.parse(rawCol.created_at))
          ? new Date(rawCol.created_at).toISOString()
          : new Date().toISOString();
      out.push({
        id,
        name,
        exercise_ids: Array.from(exSet),
        created_at: createdAt,
        solved_once: Boolean(rawCol.solved_once),
      });
    }
    return out;
  }

  function parseSolvedSpansArray(rawList) {
    const out = [];
    if (!Array.isArray(rawList)) return out;
    const seen = new Set();
    const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
    for (const rawSpan of rawList) {
      if (!isPlainObject(rawSpan)) continue;
      const id = String(rawSpan.id || "").trim().slice(0, 80);
      const startDate = String(rawSpan.start_date || "").trim();
      const endDate = String(rawSpan.end_date || "").trim();
      if (!id || seen.has(id) || !DATE_KEY_RE.test(startDate) || !DATE_KEY_RE.test(endDate)) continue;
      if (startDate > endDate) continue;
      seen.add(id);
      const exSet = new Set();
      if (Array.isArray(rawSpan.exercise_ids)) {
        for (const exId of rawSpan.exercise_ids) {
          const clean = String(exId || "").trim();
          if (clean) exSet.add(clean);
        }
      }
      if (exSet.size === 0) continue;
      out.push({
        id,
        start_date: startDate,
        end_date: endDate,
        exercise_ids: Array.from(exSet),
      });
    }
    return out;
  }

  function parseProgressPayload(data) {
    const statuses = {};
    const solvedAt = {};
    let updatedAt = null;
    let dailyGoal = 3;
    let collections = [];
    let solvedSpans = [];
    if (!isPlainObject(data)) return { statuses, solvedAt, updatedAt, dailyGoal, collections, solvedSpans };

    const isWrapped = isPlainObject(data.statuses);
    const sourceMap = isWrapped ? data.statuses : data;
    if (isWrapped) {
      if (typeof data.updated_at === "string" && data.updated_at.trim()) {
        updatedAt = data.updated_at.trim();
      }
      if (data.daily_goal !== undefined && data.daily_goal !== null) {
        dailyGoal = clampDailyGoal(data.daily_goal);
      }
      if (Array.isArray(data.collections)) {
        collections = parseCollectionsArray(data.collections);
      }
      if (Array.isArray(data.solved_spans)) {
        solvedSpans = parseSolvedSpansArray(data.solved_spans);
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
          id === "daily_goal" ||
          id === "collections" ||
          id === "solved_spans")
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

    return { statuses, solvedAt, updatedAt, dailyGoal, collections, solvedSpans };
  }

  function loadLocalProgress() {
    try {
      const raw = safeStorageGet(STORAGE_KEY_PROGRESS);
      if (!raw) return { statuses: {}, solvedAt: {}, updatedAt: null, dailyGoal: 3, collections: [], solvedSpans: [] };
      const parsed = JSON.parse(raw);
      return parseProgressPayload(parsed);
    } catch (_err) {
      return { statuses: {}, solvedAt: {}, updatedAt: null, dailyGoal: 3, collections: [], solvedSpans: [] };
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
    const activeSolvedSpans = parseSolvedSpansArray(state.solvedSpans)
      .map((sp) => ({
        ...sp,
        exercise_ids: sp.exercise_ids.filter((id) => sortedStatuses[id] === "solved"),
      }))
      .filter((sp) => sp.exercise_ids.length > 0);
    return {
      version: 2,
      updated_at: state.progressUpdatedAt || null,
      daily_goal: clampDailyGoal(state.dailyGoal),
      statuses: sortedStatuses,
      solved_at: sortedSolvedAt,
      collections: parseCollectionsArray(state.collections),
      solved_spans: activeSolvedSpans,
    };
  }

  function saveLocalProgress() {
    safeStorageSet(STORAGE_KEY_PROGRESS, JSON.stringify(buildProgressPayload()));
  }

  async function persistCollectionsChange() {
    state.progressUpdatedAt = new Date().toISOString();
    saveLocalProgress();
    if (state.serverWritable) {
      await writeProgressToServer();
    } else if (state.progressFileHandle) {
      await writeProgressToLinkedFile();
    }
    syncProgressPanel();
  }

  function getCollectionsContainingExercise(exerciseId) {
    if (!exerciseId) return [];
    return (state.collections || []).filter((c) => c.exercise_ids.includes(exerciseId));
  }

  function getCollectionById(colId) {
    if (!colId) return null;
    return (state.collections || []).find((c) => c.id === colId) || null;
  }

  function getActiveCollection() {
    return getCollectionById(state.selectedCollectionId);
  }

  function getCollectionRecords(col) {
    if (!col || !Array.isArray(col.exercise_ids) || col.exercise_ids.length === 0) return [];
    const byId = new Map();
    for (const rec of getAllRecords()) {
      const id = rec && rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id.trim() : "";
      if (id && !byId.has(id)) {
        byId.set(id, rec);
      }
    }
    const out = [];
    for (const exId of col.exercise_ids) {
      const rec = byId.get(exId);
      if (rec) out.push(rec);
    }
    return out;
  }

  function getSelectedRecords() {
    if (!state.selectedExerciseIds || state.selectedExerciseIds.size === 0) return [];
    const seen = new Set();
    const out = [];
    for (const rec of getAllRecords()) {
      const id = rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id.trim() : "";
      if (id && state.selectedExerciseIds.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(rec);
      }
    }
    return out;
  }

  function syncBulkSelectionBar() {
    if (!el.bulkSelectionBar) return;
    const isFr = state.langMode === "fr";
    const filtered = getFilteredRecords();
    const total = filtered.length;
    const selCount = state.selectedExerciseIds ? state.selectedExerciseIds.size : 0;
    el.bulkSelectionBar.hidden = total === 0 && selCount === 0;
    if (el.selAllFilteredCount) el.selAllFilteredCount.textContent = String(total);
    if (el.btnSelAllFiltered) {
      el.btnSelAllFiltered.disabled = total === 0;
      const filteredIds = Array.from(new Set(
        filtered
          .map((r) => r.raw && typeof r.raw.exercise_id === "string" ? r.raw.exercise_id.trim() : "")
          .filter(Boolean)
      ));
      const allFilteredSelected =
        filteredIds.length > 0 && filteredIds.every((id) => state.selectedExerciseIds.has(id));
      el.btnSelAllFiltered.classList.toggle("is-active", allFilteredSelected);
      el.btnSelAllFiltered.setAttribute("aria-pressed", allFilteredSelected ? "true" : "false");
      el.btnSelAllFiltered.setAttribute(
        "aria-label",
        allFilteredSelected
          ? (isFr ? "Désélectionner les exercices filtrés" : "Deselect filtered exercises")
          : (isFr ? "Sélectionner tous les exercices filtrés" : "Select all filtered exercises")
      );
      el.btnSelAllFiltered.title = allFilteredSelected
        ? (isFr ? "Désélectionner uniquement les exercices filtrés" : "Deselect only the filtered exercises")
        : (isFr ? "Sélectionner tous les exercices filtrés" : "Select all filtered exercises");
      if (el.btnSelAllFiltered.firstChild && el.btnSelAllFiltered.firstChild.nodeType === Node.TEXT_NODE) {
        el.btnSelAllFiltered.firstChild.textContent = allFilteredSelected
          ? (isFr ? "Tout désélectionner (" : "Deselect filtered (")
          : (isFr ? "Tout sélectionner (" : "Select all (");
      }
    }
    if (el.btnSelPage) {
      el.btnSelPage.disabled = total === 0;
      el.btnSelPage.textContent = isFr ? "Page" : "Page";
    }
    if (el.selCountBadge) {
      el.selCountBadge.hidden = selCount === 0;
      el.selCountBadge.textContent = isFr
        ? `${selCount} sélectionné${selCount > 1 ? "s" : ""}`
        : `${selCount} selected`;
    }
    if (el.btnSelClear) {
      el.btnSelClear.hidden = selCount === 0;
      el.btnSelClear.textContent = isFr ? "Tout désélectionner" : "Deselect";
    }
    if (el.bulkSelActions) {
      el.bulkSelActions.hidden = selCount === 0;
    }
    if (el.btnSelMarkSolved) {
      el.btnSelMarkSolved.textContent = isFr ? "Marquer résolus" : "Mark solved";
    }
    if (el.btnSelMarkTodo) {
      el.btnSelMarkTodo.textContent = isFr ? "À faire" : "To do";
    }
  }

  async function applyBulkStatus(rawNextStatus, anchorEl) {
    const ids = Array.from(state.selectedExerciseIds || []).filter((s) => typeof s === "string" && s.trim());
    if (ids.length === 0) return;
    const isFr = state.langMode === "fr";
    const nextStatus = normalizeStatusValue(rawNextStatus);
    const nowIso = new Date().toISOString();
    for (const id of ids) {
      if (nextStatus === "solved") {
        state.exerciseStatuses[id] = "solved";
        state.exerciseSolvedAt[id] = nowIso;
      } else if (nextStatus === "none") {
        delete state.exerciseStatuses[id];
        delete state.exerciseSolvedAt[id];
      } else {
        state.exerciseStatuses[id] = nextStatus;
        delete state.exerciseSolvedAt[id];
      }
    }
    state.progressUpdatedAt = nowIso;
    saveLocalProgress();
    const wroteServer = state.serverWritable ? await writeProgressToServer() : false;
    const wroteDisk = !wroteServer && state.progressFileHandle ? await writeProgressToLinkedFile() : false;
    syncProgressPanel();
    renderResults();
    if (el.activityDialog && el.activityDialog.open) renderActivityDialog();
    if (nextStatus === "solved") {
      triggerMiterSnap(document.querySelector('[data-miter="topbar"]'));
      triggerMiterSnap(document.querySelector('[data-miter="sidebar"]'));
      spawnMiterMiniEffect(anchorEl || document.getElementById("results-mini-mark"));
    }
    const saveSuffix = wroteServer ? " · saved" : wroteDisk ? " · JSON saved" : "";
    showToast(
      isFr
        ? `${ids.length} ex. marqués « ${statusLabel(nextStatus)} »${saveSuffix}`
        : `${ids.length} ex. marked "${statusLabel(nextStatus)}"${saveSuffix}`
    );
  }

  function getExportScope() {
    if (state.exportSelectedOnly) {
      const selRecs = getSelectedRecords();
      if (selRecs.length > 0) {
        return {
          records: selRecs,
          collection: null,
          isCollectionOverride: false,
          isSelectedOverride: true,
        };
      }
      state.exportSelectedOnly = false;
    }
    if (state.exportCollectionId) {
      const col = getCollectionById(state.exportCollectionId);
      if (col) {
        return {
          records: getCollectionRecords(col),
          collection: col,
          isCollectionOverride: true,
          isSelectedOverride: false,
        };
      }
      state.exportCollectionId = "";
    }
    return {
      records: getFilteredRecords(),
      collection: getActiveCollection(),
      isCollectionOverride: false,
      isSelectedOverride: false,
    };
  }

  function sanitizeExportFileSlug(rawName) {
    const cleaned = String(rawName || "miter-exercises")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    return cleaned || "miter-exercises";
  }

  function getExportFileBaseName(collection) {
    if (collection && collection.name) {
      return sanitizeExportFileSlug(collection.name);
    }
    const selectedFile = getSelectedFile();
    const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "miter-exercises";
    return sanitizeExportFileSlug(rawName);
  }

  function triggerJsonDownload(payloadObj, fileName) {
    const payload = JSON.stringify(payloadObj, null, 2) + "\n";
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportSingleCollectionJson(colId) {
    const col = getCollectionById(colId);
    if (!col) return;
    const records = getCollectionRecords(col);
    if (records.length === 0) {
      showToast(`Collection "${col.name}" has no loaded exercises to export`);
      return;
    }
    const fileName = `${sanitizeExportFileSlug(col.name)}.json`;
    triggerJsonDownload(
      {
        title: col.name,
        type: "miter-collection",
        exported_at: new Date().toISOString(),
        collection: {
          id: col.id,
          name: col.name,
          created_at: col.created_at,
          exercise_ids: [...col.exercise_ids],
        },
        exercises: records.map((rec) => rec.raw),
      },
      fileName
    );
    showToast(`Exported ${fileName} (${records.length} ex.)`);
  }

  function exportAllCollectionsJson() {
    const list = state.collections || [];
    if (list.length === 0) {
      showToast("No collections to export yet");
      return;
    }
    const byId = new Map();
    for (const rec of getAllRecords()) {
      const id = rec && rec.raw && typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id.trim() : "";
      if (id && !byId.has(id)) {
        byId.set(id, rec.raw);
      }
    }
    const exportedExercises = {};
    const colsPayload = list.map((col) => {
      for (const exId of col.exercise_ids || []) {
        const raw = byId.get(exId);
        if (raw && !exportedExercises[exId]) exportedExercises[exId] = raw;
      }
      return {
        id: col.id,
        name: col.name,
        created_at: col.created_at,
        exercise_ids: [...(col.exercise_ids || [])],
      };
    });
    const fileName = "miter-collections.json";
    triggerJsonDownload(
      {
        version: 1,
        type: "miter-collections-bundle",
        exported_at: new Date().toISOString(),
        collections: colsPayload,
        exercises_by_id: exportedExercises,
      },
      fileName
    );
    showToast(`Exported ${list.length} collection${list.length > 1 ? "s" : ""} (${fileName})`);
  }

  function createCollection(rawName, initialExId = "") {
    const name = String(rawName || "").trim().slice(0, 80);
    if (!name) return null;
    const id = `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const col = {
      id,
      name,
      exercise_ids: initialExId ? [initialExId] : [],
      created_at: new Date().toISOString(),
      solved_once: false,
    };
    state.collections = [...(state.collections || []), col];
    persistCollectionsChange();
    return col;
  }

  function toggleExerciseInCollection(colId, exerciseId) {
    const col = (state.collections || []).find((c) => c.id === colId);
    if (!col || !exerciseId) return false;
    const idx = col.exercise_ids.indexOf(exerciseId);
    let added = false;
    if (idx >= 0) {
      col.exercise_ids.splice(idx, 1);
    } else {
      col.exercise_ids.push(exerciseId);
      added = true;
    }
    persistCollectionsChange();
    return added;
  }

  function renderActiveCollectionChip() {
    if (!el.activeCollectionChip || !el.activeCollectionChipName) return;
    const col = getActiveCollection();
    if (!col) {
      el.activeCollectionChip.hidden = true;
      return;
    }
    el.activeCollectionChip.hidden = false;
    el.activeCollectionChipName.textContent = `${col.name} (${col.exercise_ids.length})`;
  }

  function diffDaysInclusive(startKey, endKey) {
    const d1 = parseDateKey(startKey);
    const d2 = parseDateKey(endKey);
    if (!d1 || !d2) return 1;
    const diff = Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1;
    return Math.max(1, diff);
  }

  async function solveCollectionSinceCreation(colId, anchorEl) {
    const col = getCollectionById(colId);
    const isFr = state.langMode === "fr";
    if (!col) return;
    if (col.solved_once) {
      showToast(
        isFr
          ? `« ${col.name} » a déjà été entièrement résolue (une seule fois par collection).`
          : `"${col.name}" has already been solved once.`
      );
      return;
    }
    const seen = new Set();
    const ids = [];
    for (const rawId of col.exercise_ids || []) {
      const id = typeof rawId === "string" ? rawId.trim() : "";
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    if (ids.length === 0) {
      showToast(isFr ? `La collection « ${col.name} » est vide.` : `Collection "${col.name}" is empty.`);
      return;
    }
    const allAlreadySolved = ids.every((id) => getExerciseStatus(id) === "solved");
    if (allAlreadySolved) {
      col.solved_once = true;
      state.progressUpdatedAt = new Date().toISOString();
      saveLocalProgress();
      if (state.serverWritable) await writeProgressToServer();
      else if (state.progressFileHandle) await writeProgressToLinkedFile();
      renderCollectionsList();
      showToast(
        isFr
          ? `« ${col.name} » est déjà entièrement résolue.`
          : `"${col.name}" is already completely solved.`
      );
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    let newlySolved = 0;
    for (const id of ids) {
      const wasSolved = getExerciseStatus(id) === "solved";
      state.exerciseStatuses[id] = "solved";
      if (!wasSolved || !state.exerciseSolvedAt[id]) {
        state.exerciseSolvedAt[id] = nowIso;
        newlySolved += 1;
      }
    }
    col.solved_once = true;
    state.progressUpdatedAt = nowIso;
    saveLocalProgress();

    const wroteServer = state.serverWritable ? await writeProgressToServer() : false;
    const wroteDisk = !wroteServer && state.progressFileHandle ? await writeProgressToLinkedFile() : false;

    syncProgressPanel();
    renderCollectionsList();
    renderResults();
    if (el.activityDialog && el.activityDialog.open) {
      renderActivityDialog();
    }

    triggerMiterSnap(document.querySelector('[data-miter="topbar"]'));
    triggerMiterSnap(document.querySelector('[data-miter="sidebar"]'));
    triggerMiterSnap(el.activityMascot);
    spawnMiterMiniEffect(anchorEl || document.getElementById("results-mini-mark"));

    const startKey = col.created_at ? toLocalDateKey(new Date(col.created_at)) : toLocalDateKey(new Date(nowMs));
    const endKey = toLocalDateKey(new Date(nowMs));
    const spanDays = diffDaysInclusive(startKey, endKey);
    const rate = ids.length / spanDays;
    const saveSuffix = wroteServer ? " · saved" : wroteDisk ? " · JSON saved" : "";
    showToast(
      isFr
        ? `« ${col.name} » : ${ids.length} ex. résolu${ids.length > 1 ? "s" : ""} (+${newlySolved}, ${rate.toFixed(2)} ex/j sur ${spanDays}j)${saveSuffix}`
        : `"${col.name}": ${ids.length} solved (+${newlySolved}, ${rate.toFixed(2)} ex/d over ${spanDays}d)${saveSuffix}`
    );
  }

  function getCollectionActiveSpans(todayKey = toLocalDateKey(new Date())) {
    const spans = [];
    for (const col of state.collections || []) {
      const ids = Array.isArray(col.exercise_ids) ? col.exercise_ids : [];
      if (ids.length === 0 || !col.created_at) continue;
      const d = new Date(col.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const startKey = toLocalDateKey(d);
      if (!startKey || startKey > todayKey) continue;
      const solvedIds = [];
      const seenSolved = new Set();
      for (const rawId of ids) {
        const clean = String(rawId || "").trim();
        if (clean && !seenSolved.has(clean) && getExerciseStatus(clean) === "solved") {
          seenSolved.add(clean);
          solvedIds.push(clean);
        }
      }
      const days = diffDaysInclusive(startKey, todayKey);
      const solvedCount = solvedIds.length;
      spans.push({
        start: startKey,
        end: todayKey,
        days,
        totalCount: ids.length,
        solvedCount,
        rate: solvedCount > 0 ? solvedCount / days : 0,
        isArchived: false,
      });
    }
    for (const sp of state.solvedSpans || []) {
      if (!sp || !sp.start_date || !sp.end_date) continue;
      const startKey = sp.start_date;
      const endKey = sp.end_date <= todayKey ? sp.end_date : todayKey;
      if (startKey > endKey) continue;
      const solvedIds = [];
      const seenSolved = new Set();
      for (const rawId of sp.exercise_ids || []) {
        const clean = String(rawId || "").trim();
        if (clean && !seenSolved.has(clean) && getExerciseStatus(clean) === "solved") {
          seenSolved.add(clean);
          solvedIds.push(clean);
        }
      }
      const solvedCount = solvedIds.length;
      if (solvedCount === 0) continue;
      const days = diffDaysInclusive(startKey, endKey);
      spans.push({
        start: startKey,
        end: endKey,
        days,
        totalCount: solvedCount,
        solvedCount,
        rate: solvedCount / days,
        isArchived: true,
      });
    }
    return spans;
  }

  function getDurationTintForDate(dateKey, spans, dailyGoal = state.dailyGoal) {
    if (!dateKey || !spans || spans.length === 0) {
      return { active: false, rate: 0, solvedCount: 0, tintPct: 0, borderPct: 0, summary: "" };
    }
    const covering = [];
    let totalRate = 0;
    let totalSolved = 0;
    let hasActiveUnsolved = false;
    for (let i = 0; i < spans.length; i++) {
      const sp = spans[i];
      if (sp.start <= dateKey && dateKey <= sp.end) {
        covering.push(sp);
        totalRate += sp.rate;
        totalSolved += sp.solvedCount;
        if (!sp.isArchived && sp.totalCount > 0) {
          hasActiveUnsolved = true;
        }
      }
    }
    if (covering.length === 0) {
      return { active: false, rate: 0, solvedCount: 0, tintPct: 0, borderPct: 0, summary: "" };
    }
    if (totalRate <= 0) {
      if (!hasActiveUnsolved) {
        return { active: false, rate: 0, solvedCount: 0, tintPct: 0, borderPct: 0, summary: "" };
      }
      return { active: true, rate: 0, solvedCount: 0, tintPct: 7, borderPct: 16, summary: "" };
    }
    const goal = clampDailyGoal(dailyGoal);
    const normalized = Math.min(1, totalRate / Math.max(1, goal));
    const tintPct = Math.round(Math.min(88, Math.max(10, 10 + 78 * normalized)));
    const borderPct = Math.round(Math.min(72, Math.max(20, 20 + 52 * normalized)));
    const isFr = state.langMode === "fr";
    const solvedSpans = covering.filter((s) => s.solvedCount > 0);
    const summary =
      solvedSpans.length === 1
        ? `${solvedSpans[0].solvedCount}/${solvedSpans[0].days}${isFr ? "j" : "d"}`
        : `${totalRate.toFixed(2)} ex/${isFr ? "j" : "d"}`;
    return {
      active: true,
      rate: totalRate,
      solvedCount: totalSolved,
      tintPct,
      borderPct,
      summary,
    };
  }

  function renderCollectionsList() {
    if (!el.collectionsList) return;
    const isFr = state.langMode === "fr";
    const list = state.collections || [];
    if (el.btnExportCollections) {
      el.btnExportCollections.disabled = list.length === 0;
    }
    if (state.selectedCollectionId && !list.some((c) => c.id === state.selectedCollectionId)) {
      state.selectedCollectionId = "";
    }
    if (list.length === 0) {
      el.collectionsList.innerHTML = `<p class="collections-empty">No collections yet. Click <strong>+ New</strong> or bookmark any exercise.</p>`;
      renderActiveCollectionChip();
      return;
    }
    const solveTitleDefault = isFr
      ? "Résoudre toute la collection (une seule fois)"
      : "Solve entire collection (once)";
    const solveTitleDone = isFr
      ? "Collection déjà entièrement résolue"
      : "Collection already solved";
    el.collectionsList.innerHTML = list
      .map((col) => {
        const active = col.id === state.selectedCollectionId;
        const ids = col.exercise_ids || [];
        const empty = ids.length === 0;
        const allSolved = !empty && ids.every((id) => getExerciseStatus(id) === "solved");
        const solvedOnce = Boolean(col.solved_once) || allSolved;
        const solveDisabled = empty || solvedOnce;
        const solveTitle = solvedOnce ? solveTitleDone : solveTitleDefault;
        return `
          <div class="col-item ${active ? "is-active" : ""}" data-col-row="${escapeHtml(col.id)}">
            <button type="button" class="col-item-main" data-select-collection="${escapeHtml(col.id)}" aria-pressed="${active ? "true" : "false"}">
              <span class="col-item-name">${escapeHtml(col.name)}</span>
              <span class="col-item-count tabular-nums">${ids.length}</span>
            </button>
            <div class="col-item-actions">
              <button type="button" class="col-mini-btn is-solve${solvedOnce ? " is-done" : ""}" data-solve-collection="${escapeHtml(col.id)}" title="${escapeHtml(solveTitle)}" aria-label="${escapeHtml(solveTitle)}: ${escapeHtml(col.name)}" ${solveDisabled ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="2 12 7 17 17 7" />
                  <polyline points="11 17 14 20 22 9" />
                </svg>
              </button>
              <button type="button" class="col-mini-btn" data-export-collection="${escapeHtml(col.id)}" title="Export collection (PDF, HTML, JSON)" aria-label="Export ${escapeHtml(col.name)}">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </button>
              <button type="button" class="col-mini-btn" data-rename-collection="${escapeHtml(col.id)}" title="Rename collection" aria-label="Rename ${escapeHtml(col.name)}">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
              <button type="button" class="col-mini-btn is-danger" data-delete-collection="${escapeHtml(col.id)}" title="Delete collection" aria-label="Delete ${escapeHtml(col.name)}">&times;</button>
            </div>
          </div>
        `;
      })
      .join("");
    renderActiveCollectionChip();
  }

  function closeCollectionPicker() {
    state.collectionPickerExId = "";
    if (el.collectionPickerPopover) el.collectionPickerPopover.hidden = true;
  }

  function closeCollectionExportPopover() {
    state.collectionExportId = "";
    if (el.collectionExportPopover) el.collectionExportPopover.hidden = true;
  }

  function openCollectionExportPopover(colId, anchorBtn) {
    const col = getCollectionById(colId);
    if (!el.collectionExportPopover || !col || !anchorBtn) return;
    if (state.collectionExportId === colId && !el.collectionExportPopover.hidden) {
      closeCollectionExportPopover();
      return;
    }
    closeCollectionPicker();
    state.collectionExportId = colId;
    const resolvedCount = getCollectionRecords(col).length;
    if (el.ceColName) el.ceColName.textContent = col.name;
    if (el.ceColCount) el.ceColCount.textContent = `${resolvedCount} ex.`;
    el.collectionExportPopover.hidden = false;

    const rect = anchorBtn.getBoundingClientRect();
    const popW = 244;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    const left = Math.min(vw - popW - 10, Math.max(10, rect.right + 8 <= vw - popW ? rect.right + 8 : rect.left));
    let top = rect.top;
    const popH = el.collectionExportPopover.offsetHeight || 195;
    if (top + popH > vh - 10) {
      top = Math.max(10, vh - popH - 10);
    }
    el.collectionExportPopover.style.left = `${Math.round(left)}px`;
    el.collectionExportPopover.style.top = `${Math.round(top)}px`;
  }

  function renderCollectionPickerList(exId) {
    if (!el.cpList) return;
    const list = state.collections || [];
    if (list.length === 0) {
      el.cpList.innerHTML = `<p class="cp-empty">Create your first collection below to save this exercise.</p>`;
      return;
    }
    el.cpList.innerHTML = list
      .map((col) => {
        const checked = col.exercise_ids.includes(exId);
        return `
          <label class="cp-row">
            <span class="cp-row-left">
              <input type="checkbox" data-cp-toggle="${escapeHtml(col.id)}" ${checked ? "checked" : ""} />
              <span class="cp-row-name">${escapeHtml(col.name)}</span>
            </span>
            <span class="cp-row-count tabular-nums">${col.exercise_ids.length}</span>
          </label>
        `;
      })
      .join("");
  }

  function openCollectionPicker(exId, anchorBtn) {
    if (!el.collectionPickerPopover || !exId || !anchorBtn) return;
    if (state.collectionPickerExId === exId && !el.collectionPickerPopover.hidden) {
      closeCollectionPicker();
      return;
    }
    closeCollectionExportPopover();
    state.collectionPickerExId = exId;
    if (el.cpExId) el.cpExId.textContent = exId;
    renderCollectionPickerList(exId);
    el.collectionPickerPopover.hidden = false;

    const rect = anchorBtn.getBoundingClientRect();
    const popW = 248;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    let left = Math.min(vw - popW - 10, Math.max(10, rect.right - popW));
    let top = rect.bottom + 6;
    const popH = el.collectionPickerPopover.offsetHeight || 190;
    if (top + popH > vh - 10) {
      top = Math.max(10, rect.top - popH - 6);
    }
    el.collectionPickerPopover.style.left = `${Math.round(left)}px`;
    el.collectionPickerPopover.style.top = `${Math.round(top)}px`;
  }

  function syncCardCollectionButtonDom(exId) {
    const count = getCollectionsContainingExercise(exId).length;
    const btns = document.querySelectorAll(`[data-open-collections="${CSS.escape(exId)}"]`);
    for (const btn of btns) {
      btn.classList.toggle("is-in-collection", count > 0);
      btn.title = count > 0 ? `In ${count} collection${count > 1 ? "s" : ""} — edit` : "Add to collection";
    }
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

    if (nextStatus === "solved") {
      triggerMiterSnap(document.querySelector('[data-miter="topbar"]'));
      triggerMiterSnap(document.querySelector('[data-miter="sidebar"]'));
      triggerMiterSnap(el.activityMascot);
      spawnMiterMiniEffect(options.anchorEl || document.getElementById("results-mini-mark"));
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

    const colSpans = getCollectionActiveSpans(stats.todayKey);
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
        const tintInfo = !isFuture ? getDurationTintForDate(key, colSpans, stats.goal) : null;
        const isColTinted = Boolean(tintInfo && tintInfo.active);
        const colStyle = isColTinted
          ? ` style="--col-tint:${tintInfo.tintPct}%;--col-border-tint:${tintInfo.borderPct}%"`
          : "";
        const dateNice = formatDateKeyHeading(key);
        const goalNote =
          count >= stats.goal
            ? isFr
              ? " · Objectif atteint ✓"
              : " · Goal met ✓"
            : "";
        const spanNote =
          isColTinted && tintInfo.rate > 0
            ? isFr
              ? ` · Durée : ${tintInfo.rate.toFixed(2)} ex/j (${tintInfo.summary})`
              : ` · Span: ${tintInfo.rate.toFixed(2)} ex/d (${tintInfo.summary})`
            : isColTinted
              ? isFr
                ? " · Collection active"
                : " · Active collection"
              : "";
        const tip = isFuture
          ? `${dateNice}`
          : count === 0
            ? isFr
              ? `Aucun exercice résolu · ${dateNice}${spanNote}`
              : `No exercises solved · ${dateNice}${spanNote}`
            : isFr
              ? `${count} exercice${count > 1 ? "s" : ""} résolu${count > 1 ? "s" : ""} · ${dateNice}${goalNote}${spanNote}`
              : `${count} exercise${count > 1 ? "s" : ""} solved · ${dateNice}${goalNote}${spanNote}`;

        cellsHtml.push(
          `<button type="button" class="hm-cell lv-${isFuture ? 0 : lv}${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}${isFuture ? " is-outside" : ""}${isColTinted ? " is-col-tinted" : ""}"${colStyle} data-cal-date="${key}" data-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`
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

    const colSpans = getCollectionActiveSpans(stats.todayKey);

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
          const tintInfo = k <= stats.todayKey ? getDurationTintForDate(k, colSpans, stats.goal) : null;
          const isColTinted = Boolean(tintInfo && tintInfo.active);
          const colStyle = isColTinted
            ? ` style="--col-tint:${tintInfo.tintPct}%;--col-border-tint:${tintInfo.borderPct}%"`
            : "";
          const spanTip =
            isColTinted && tintInfo.rate > 0
              ? ` · ${tintInfo.rate.toFixed(2)} ex/${isFr ? "j" : "d"}`
              : "";
          miniCells.push(
            `<span class="cal-mini-cell lv-${lv}${isToday ? " is-today" : ""}${isSel ? " is-selected" : ""}${isColTinted ? " is-col-tinted" : ""}"${colStyle} title="${escapeHtml(`${k}: ${count}${spanTip}`)}"></span>`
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
      const tintInfo =
        !isOutside && key <= stats.todayKey ? getDurationTintForDate(key, colSpans, stats.goal) : null;
      const isColTinted = Boolean(tintInfo && tintInfo.active);
      const colStyle = isColTinted
        ? ` style="--col-tint:${tintInfo.tintPct}%;--col-border-tint:${tintInfo.borderPct}%"`
        : "";
      const pct = Math.min(100, stats.goal > 0 ? Math.round((count / stats.goal) * 100) : 0);
      const spanTip =
        isColTinted && tintInfo.rate > 0
          ? ` · ${tintInfo.rate.toFixed(2)} ex/${isFr ? "j" : "d"} (${tintInfo.summary})`
          : "";
      cells.push(`
        <button
          type="button"
          class="cal-day lv-${lv}${goalMet ? " is-goal-met" : ""}${isOutside ? " is-outside" : ""}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}${isColTinted ? " is-col-tinted" : ""}"${colStyle}
          data-cal-date="${key}"
          aria-pressed="${isSelected ? "true" : "false"}"
          title="${escapeHtml(`${formatDateKeyHeading(key)} · ${count} / ${stats.goal}${spanTip}`)}"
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
      el.activityMascot.classList.toggle("miter-lift", stats.todayCount >= stats.goal);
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
          if (loadedCount > 0 || (parsed.collections && parsed.collections.length > 0) || (parsed.solvedSpans && parsed.solvedSpans.length > 0)) {
            state.exerciseStatuses = parsed.statuses;
            state.exerciseSolvedAt = parsed.solvedAt;
            state.collections = parsed.collections || [];
            state.solvedSpans = parsed.solvedSpans || [];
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
      state.collections = parsed.collections || [];
      state.solvedSpans = parsed.solvedSpans || [];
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
    state.solvedSpans = [];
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
    state.collections = initial.collections || [];
    state.solvedSpans = initial.solvedSpans || [];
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
    scheduleDiskPrefsSave();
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
      showSolutions: true,
      showHints: true,
      blockOrder: "hint-first",
      langOrder: "en-fr",
      separateLangBlocks: false,
      hideBorders: false,
      readerColumns: "auto",
      readerColumnsLinked: true,
      pdfColumns: 1,
      pdfShowMeta: true,
      pdfShowToc: true,
      pdfPalette: "classic",
      pdfStyleOutside: false,
      pdfPageSize: "a4",
      pdfMargins: "standard",
      pdfMarginTopMm: 12,
      pdfMarginRightMm: 13,
      pdfMarginBottomMm: 15,
      pdfMarginLeftMm: 13,
      pdfPrintColor: "palette",
      pdfBodyFont: "serif",
      pdfMathFont: "katex",
      pdfFontSize: 10,
      pdfLineHeight: "normal",
      pdfExGap: "normal",
      pdfFigureAlign: "center",
      pdfFigureSize: "medium",
      pdfFigureFit: "contain",
      pdfFigureBorder: true,
      pdfFigureCaptions: true,
      pdfShowHeader: true,
      pdfShowFooter: true,
      pdfShowPageNumbers: true,
      pdfNormalBorder: true,
      pdfLisiere: true,
      pdfHideBorders: false,
      pdfCardPaddingMm: 2.5,
      pdfBlockMarginMm: 2.5,
      pdfSolutionMarginMm: 2.5,
      pdfBorderWidthMm: 0.2,
      pdfLisiereWidthMm: 0.7,
      pdfSubqStyle: "plain",
      pdfSubqLabels: "default",
      pdfSubqGapMm: 1.8,
      pdfShadow: "none",
      pdfEffect: "none",
      pdfGroupBy: "chapter",
      pdfShowProvSubtitles: false,
      pdfMetaOrder: ["title", "provenance", "difficulty", "id", "chapter", "origin"],
      pdfMetaVisible: { title: true, provenance: true, difficulty: true, id: true, chapter: true, origin: true },
      pdfCustomBg: "",
      pdfCustomText: "",
      pdfCustomAccent: "",
      pdfCustomCardBg: "",
      pdfCustomBorder: "",
      pdfCustomLisiere: "",
      htmlExportBg: "",
      htmlExportText: "",
      htmlExportAccent: "",
      htmlExportCardBg: "",
      htmlExportBorderColor: "",
      htmlExportLisiereColor: "",
      htmlExportLisiere: true,
      htmlExportLisiereWidth: 3.5,
      htmlExportBlockMargin: 12,
      htmlExportSolutionMargin: 12,
      htmlExportSubqStyle: "plain",
      htmlExportSubqLabels: "default",
      htmlExportSubqGap: 10,
      htmlExportShadow: "none",
      htmlExportEffect: "none",
      htmlExportGroupBy: "chapter",
      htmlExportProvSubtitles: false,
      htmlExportMetaOrder: ["title", "provenance", "chapter", "id", "difficulty", "origin"],
      htmlExportMetaVisible: { title: true, provenance: true, chapter: true, id: true, difficulty: true, origin: true },
      comfortBrightness: 100,
      comfortContrast: 100,
      comfortWarmth: 0,
      comfortFontScale: 100,
      figuresKeepColor: true,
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
      if (raw === "print-classic") return "classic";
      if (validPalettes.has(raw)) return raw;
      if (raw && legacyPaletteMap[raw]) return legacyPaletteMap[raw];
      return "classic";
    };
    const validPageSizes = new Set(["a4", "letter"]);
    const validMargins = new Set(["compact", "standard", "wide", "custom"]);
    const validPrintColors = new Set(["bw", "palette"]);
    const validBodyFonts = new Set(["serif", "sans", "editorial", "mono"]);
    const validMathFonts = new Set(["katex", "match", "serif", "sans", "mono"]);
    const validLineHeights = new Set(["compact", "normal", "relaxed"]);
    const validExGaps = new Set(["tight", "normal", "spacious"]);
    const validFigAligns = new Set(["left", "center", "right", "float"]);
    const validFigSizes = new Set(["small", "medium", "full"]);
    const validFigFits = new Set(["contain", "cover"]);
    const validResultsPageSizes = new Set([10, 20, 30, 50, "all"]);
    const clamp = (val, min, max, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
    };
    const clampHalf = (val, min, max, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 2) / 2)) : fallback;
    };
    const validSubqStyles = new Set(["plain", "indented", "boxed", "lisiere"]);
    const validSubqLabels = new Set(["default", "alpha", "numeric", "roman", "pill"]);
    const validShadows = new Set(["none", "soft", "hard", "accent"]);
    const validEffects = new Set(["none", "top-bar", "double-frame", "tinted-head"]);
    const validGroupBys = new Set(["chapter", "provenance", "chapter_provenance", "none"]);
    const META_CAT_KEYS = ["title", "provenance", "difficulty", "id", "chapter", "origin"];
    const normMetaOrder = (arr, fb) => {
      const list = Array.isArray(arr) ? arr.filter((k) => META_CAT_KEYS.includes(k)) : [];
      const seen = new Set(list);
      for (const k of fb) if (!seen.has(k)) { list.push(k); seen.add(k); }
      return list;
    };
    const normMetaVis = (obj) => {
      const out = {};
      for (const k of META_CAT_KEYS) out[k] = obj && typeof obj === "object" && k in obj ? obj[k] !== false : true;
      return out;
    };
    try {
      const saved = JSON.parse(safeStorageGet(STORAGE_KEY_PREFS) || "null");
      if (saved && typeof saved === "object") {
        return {
          showStatementTranslations: saved.showStatementTranslations !== false,
          showSolutionTranslations: saved.showSolutionTranslations !== false,
          showOriginLabels: saved.showOriginLabels !== false,
          showSolutions: saved.showSolutions !== undefined ? saved.showSolutions !== false : (saved.pdfShowSolutions !== false && saved.htmlExportSolutions !== false),
          showHints: saved.showHints !== undefined ? saved.showHints !== false : (saved.pdfPrintHints !== false && saved.htmlExportHints !== false),
          blockOrder: saved.blockOrder === "solution-first" || saved.pdfBlockOrder === "solution-first" ? "solution-first" : "hint-first",
          langOrder: saved.langOrder === "fr-en" || saved.pdfLangOrder === "fr-en" ? "fr-en" : "en-fr",
          separateLangBlocks: saved.separateLangBlocks === true,
          hideBorders: saved.hideBorders === true,
          readerColumns: [1, 2, 3, 4, 5].includes(saved.readerColumns) ? saved.readerColumns : "auto",
          readerColumnsLinked: saved.readerColumnsLinked !== false,
          pdfColumns: [1, 2, 3].includes(saved.pdfColumns) ? saved.pdfColumns : (saved.htmlExportCols === 3 ? 3 : saved.htmlExportCols === 2 ? 2 : 1),
          pdfShowMeta: saved.pdfShowMeta !== false,
          pdfShowToc: saved.pdfShowToc !== false,
          pdfPalette: resolvePalette(saved.pdfPalette),
          pdfStyleOutside: saved.pdfStyleOutside === true,
          pdfPageSize: validPageSizes.has(saved.pdfPageSize) ? saved.pdfPageSize : "a4",
          pdfMargins: validMargins.has(saved.pdfMargins) ? saved.pdfMargins : (Number.isFinite(legacyHtmlMarginPx) ? "custom" : "standard"),
          pdfMarginTopMm: clamp(saved.pdfMarginTopMm, 5, 30, legacyHtmlMarginMm),
          pdfMarginRightMm: clamp(saved.pdfMarginRightMm, 5, 30, legacyHtmlMarginMm),
          pdfMarginBottomMm: clamp(saved.pdfMarginBottomMm, 5, 30, legacyHtmlMarginMm),
          pdfMarginLeftMm: clamp(saved.pdfMarginLeftMm, 5, 30, legacyHtmlMarginMm),
          pdfPrintColor: "palette",
          pdfBodyFont: validBodyFonts.has(saved.pdfBodyFont) ? saved.pdfBodyFont : legacyBodyFont,
          pdfMathFont: validMathFonts.has(saved.pdfMathFont) ? saved.pdfMathFont : "katex",
          pdfFontSize: clampHalf(saved.pdfFontSize, 8, 13.5, legacyFontPt),
          pdfLineHeight: validLineHeights.has(saved.pdfLineHeight) ? saved.pdfLineHeight : "normal",
          pdfExGap: validExGaps.has(saved.pdfExGap) ? saved.pdfExGap : "normal",
          pdfFigureAlign: validFigAligns.has(saved.pdfFigureAlign) ? saved.pdfFigureAlign : "center",
          pdfFigureSize: validFigSizes.has(saved.pdfFigureSize) ? saved.pdfFigureSize : "medium",
          pdfFigureFit: validFigFits.has(saved.pdfFigureFit) ? saved.pdfFigureFit : "contain",
          pdfFigureBorder: saved.pdfFigureBorder !== false,
          pdfFigureCaptions: saved.pdfFigureCaptions !== false,
          pdfShowHeader: saved.pdfShowHeader !== false,
          pdfShowFooter: saved.pdfShowFooter !== false,
          pdfShowPageNumbers: saved.pdfShowPageNumbers !== false,
          pdfNormalBorder: saved.pdfNormalBorder !== undefined ? saved.pdfNormalBorder !== false : saved.pdfHideBorders !== true,
          pdfLisiere: saved.pdfLisiere !== false,
          pdfHideBorders: saved.pdfNormalBorder !== undefined ? saved.pdfNormalBorder === false : saved.pdfHideBorders === true,
          pdfCardPaddingMm: clampHalf(saved.pdfCardPaddingMm, 0.5, 8, 2.5),
          pdfBlockMarginMm: clampHalf(saved.pdfBlockMarginMm, 0, 8, 2.5),
          pdfSolutionMarginMm: clampHalf(saved.pdfSolutionMarginMm, 0, 12, 2.5),
          pdfBorderWidthMm: Number.isFinite(Number(saved.pdfBorderWidthMm)) ? Math.min(0.9, Math.max(0, Math.round(Number(saved.pdfBorderWidthMm) * 20) / 20)) : 0.2,
          pdfLisiereWidthMm: Number.isFinite(Number(saved.pdfLisiereWidthMm)) ? Math.min(2.5, Math.max(0.2, Math.round(Number(saved.pdfLisiereWidthMm) * 10) / 10)) : 0.7,
          pdfSubqStyle: validSubqStyles.has(saved.pdfSubqStyle) ? saved.pdfSubqStyle : "plain",
          pdfSubqLabels: validSubqLabels.has(saved.pdfSubqLabels) ? saved.pdfSubqLabels : "default",
          pdfSubqGapMm: clampHalf(saved.pdfSubqGapMm, 0.5, 6, 1.8),
          pdfShadow: validShadows.has(saved.pdfShadow) ? saved.pdfShadow : "none",
          pdfEffect: validEffects.has(saved.pdfEffect) ? saved.pdfEffect : "none",
          pdfGroupBy: validGroupBys.has(saved.pdfGroupBy) ? saved.pdfGroupBy : "chapter",
          pdfShowProvSubtitles: saved.pdfShowProvSubtitles === true,
          pdfMetaOrder: normMetaOrder(saved.pdfMetaOrder, defaults.pdfMetaOrder),
          pdfMetaVisible: normMetaVis(saved.pdfMetaVisible),
          pdfCustomBg: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomBg || "")) ? String(saved.pdfCustomBg) : "",
          pdfCustomText: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomText || "")) ? String(saved.pdfCustomText) : "",
          pdfCustomAccent: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomAccent || "")) ? String(saved.pdfCustomAccent) : "",
          pdfCustomCardBg: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomCardBg || "")) ? String(saved.pdfCustomCardBg) : "",
          pdfCustomBorder: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomBorder || "")) ? String(saved.pdfCustomBorder) : "",
          pdfCustomLisiere: /^#[0-9a-f]{6}$/i.test(String(saved.pdfCustomLisiere || "")) ? String(saved.pdfCustomLisiere) : "",
          htmlExportBg: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportBg || "")) ? String(saved.htmlExportBg) : "",
          htmlExportText: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportText || "")) ? String(saved.htmlExportText) : "",
          htmlExportAccent: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportAccent || "")) ? String(saved.htmlExportAccent) : "",
          htmlExportCardBg: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportCardBg || "")) ? String(saved.htmlExportCardBg) : "",
          htmlExportBorderColor: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportBorderColor || "")) ? String(saved.htmlExportBorderColor) : "",
          htmlExportLisiereColor: /^#[0-9a-f]{6}$/i.test(String(saved.htmlExportLisiereColor || "")) ? String(saved.htmlExportLisiereColor) : "",
          htmlExportLisiere: saved.htmlExportLisiere !== false,
          htmlExportLisiereWidth: clampHalf(saved.htmlExportLisiereWidth, 1, 10, 3.5),
          htmlExportBlockMargin: clamp(saved.htmlExportBlockMargin, 0, 36, 12),
          htmlExportSolutionMargin: clamp(saved.htmlExportSolutionMargin, 0, 40, 12),
          htmlExportSubqStyle: validSubqStyles.has(saved.htmlExportSubqStyle) ? saved.htmlExportSubqStyle : "plain",
          htmlExportSubqLabels: validSubqLabels.has(saved.htmlExportSubqLabels) ? saved.htmlExportSubqLabels : "default",
          htmlExportSubqGap: clamp(saved.htmlExportSubqGap, 4, 24, 10),
          htmlExportShadow: validShadows.has(saved.htmlExportShadow) ? saved.htmlExportShadow : "none",
          htmlExportEffect: validEffects.has(saved.htmlExportEffect) ? saved.htmlExportEffect : "none",
          htmlExportGroupBy: validGroupBys.has(saved.htmlExportGroupBy) ? saved.htmlExportGroupBy : "chapter",
          htmlExportProvSubtitles: saved.htmlExportProvSubtitles === true,
          htmlExportMetaOrder: normMetaOrder(saved.htmlExportMetaOrder, defaults.htmlExportMetaOrder),
          htmlExportMetaVisible: normMetaVis(saved.htmlExportMetaVisible),
          comfortBrightness: clamp(saved.comfortBrightness, 70, 115, 100),
          comfortContrast: clamp(saved.comfortContrast, 80, 125, 100),
          comfortWarmth: clamp(saved.comfortWarmth, 0, 60, 0),
          comfortFontScale: clamp(saved.comfortFontScale, 85, 120, 100),
          figuresKeepColor: saved.figuresKeepColorDefaultV2 ? saved.figuresKeepColor !== false : true,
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
        showSolutions: state.showSolutions,
        showHints: state.showHints,
        blockOrder: state.blockOrder,
        langOrder: state.langOrder,
        separateLangBlocks: state.separateLangBlocks,
        hideBorders: state.hideBorders,
        readerColumns: state.readerColumns,
        readerColumnsLinked: state.readerColumnsLinked,
        pdfColumns: state.pdfColumns,
        pdfShowMeta: state.pdfShowMeta,
        pdfShowToc: state.pdfShowToc,
        pdfPalette: state.pdfPalette,
        pdfStyleOutside: state.pdfStyleOutside,
        pdfPageSize: state.pdfPageSize,
        pdfMargins: state.pdfMargins,
        pdfMarginTopMm: state.pdfMarginTopMm,
        pdfMarginRightMm: state.pdfMarginRightMm,
        pdfMarginBottomMm: state.pdfMarginBottomMm,
        pdfMarginLeftMm: state.pdfMarginLeftMm,
        pdfPrintColor: state.pdfPrintColor,
        pdfBodyFont: state.pdfBodyFont,
        pdfMathFont: state.pdfMathFont,
        pdfFontSize: state.pdfFontSize,
        pdfLineHeight: state.pdfLineHeight,
        pdfExGap: state.pdfExGap,
        pdfFigureAlign: state.pdfFigureAlign,
        pdfFigureSize: state.pdfFigureSize,
        pdfFigureFit: state.pdfFigureFit,
        pdfFigureBorder: state.pdfFigureBorder,
        pdfFigureCaptions: state.pdfFigureCaptions,
        pdfShowHeader: state.pdfShowHeader,
        pdfShowFooter: state.pdfShowFooter,
        pdfShowPageNumbers: state.pdfShowPageNumbers,
        pdfNormalBorder: state.pdfNormalBorder,
        pdfLisiere: state.pdfLisiere,
        pdfHideBorders: !state.pdfNormalBorder,
        pdfCardPaddingMm: state.pdfCardPaddingMm,
        pdfBlockMarginMm: state.pdfBlockMarginMm,
        pdfSolutionMarginMm: state.pdfSolutionMarginMm,
        pdfBorderWidthMm: state.pdfBorderWidthMm,
        pdfLisiereWidthMm: state.pdfLisiereWidthMm,
        pdfSubqStyle: state.pdfSubqStyle,
        pdfSubqLabels: state.pdfSubqLabels,
        pdfSubqGapMm: state.pdfSubqGapMm,
        pdfShadow: state.pdfShadow,
        pdfEffect: state.pdfEffect,
        pdfGroupBy: state.pdfGroupBy,
        pdfShowProvSubtitles: state.pdfShowProvSubtitles,
        pdfMetaOrder: state.pdfMetaOrder,
        pdfMetaVisible: state.pdfMetaVisible,
        pdfCustomBg: state.pdfCustomBg,
        pdfCustomText: state.pdfCustomText,
        pdfCustomAccent: state.pdfCustomAccent,
        pdfCustomCardBg: state.pdfCustomCardBg,
        pdfCustomBorder: state.pdfCustomBorder,
        pdfCustomLisiere: state.pdfCustomLisiere,
        htmlExportBg: state.htmlExportBg,
        htmlExportText: state.htmlExportText,
        htmlExportAccent: state.htmlExportAccent,
        htmlExportCardBg: state.htmlExportCardBg,
        htmlExportBorderColor: state.htmlExportBorderColor,
        htmlExportLisiereColor: state.htmlExportLisiereColor,
        htmlExportLisiere: state.htmlExportLisiere,
        htmlExportLisiereWidth: state.htmlExportLisiereWidth,
        htmlExportBlockMargin: state.htmlExportBlockMargin,
        htmlExportSolutionMargin: state.htmlExportSolutionMargin,
        htmlExportSubqStyle: state.htmlExportSubqStyle,
        htmlExportSubqLabels: state.htmlExportSubqLabels,
        htmlExportSubqGap: state.htmlExportSubqGap,
        htmlExportShadow: state.htmlExportShadow,
        htmlExportEffect: state.htmlExportEffect,
        htmlExportGroupBy: state.htmlExportGroupBy,
        htmlExportProvSubtitles: state.htmlExportProvSubtitles,
        htmlExportMetaOrder: state.htmlExportMetaOrder,
        htmlExportMetaVisible: state.htmlExportMetaVisible,
        comfortBrightness: state.comfortBrightness,
        comfortContrast: state.comfortContrast,
        comfortWarmth: state.comfortWarmth,
        comfortFontScale: state.comfortFontScale,
        figuresKeepColor: state.figuresKeepColor,
        figuresKeepColorDefaultV2: true,
        figuresKeepBrightness: state.figuresKeepBrightness,
        sidebarCollapsed: state.sidebarCollapsed,
        pageSize: state.pageSize,
      })
    );
    scheduleDiskPrefsSave();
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
    document.body.classList.toggle("hide-borders", Boolean(state.hideBorders));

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
    if (typeof patchExportPreviewInPlace === "function" && state.exportPreviewMode === "html") {
      patchExportPreviewInPlace();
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
    if (el.toastMsg) {
      el.toastMsg.textContent = message;
    } else {
      el.toast.textContent = message;
    }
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
        const localCount = Object.keys(state.exerciseStatuses || {}).length + (state.collections || []).length + (state.solvedSpans || []).length;
        const remoteCount = Object.keys(remote.statuses || {}).length + (remote.collections || []).length + (remote.solvedSpans || []).length;
        const remoteTs = remote.updatedAt ? Date.parse(remote.updatedAt) : NaN;
        const localTs = state.progressUpdatedAt ? Date.parse(state.progressUpdatedAt) : NaN;
        const remoteIsNewer =
          Number.isFinite(remoteTs) && (!Number.isFinite(localTs) || remoteTs > localTs);
        if (remoteIsNewer || (localCount === 0 && !state.progressUpdatedAt && remoteCount > 0)) {
          state.exerciseStatuses = remote.statuses;
          state.exerciseSolvedAt = remote.solvedAt;
          state.collections = remote.collections || [];
          state.solvedSpans = remote.solvedSpans || [];
          state.dailyGoal = remote.dailyGoal;
          state.progressUpdatedAt = remote.updatedAt;
          saveLocalProgress();
        }
      }
    } catch (_prErr) {
      /* Fallback silently to localStorage progress if progress.json cannot be fetched */
    }

    // Hydrate preferences.json from disk as source of truth
    try {
      const prefResp = await window.fetch("/api/preferences", { cache: "no-store" });
      if (prefResp.ok) {
        const prefJson = await prefResp.json();
        const remote = prefJson && isPlainObject(prefJson.preferences) ? prefJson.preferences : null;
        if (remote) {
          if (remote.theme === "dark" || remote.theme === "light") state.theme = remote.theme;
          if (remote.langMode === "en" || remote.langMode === "fr" || remote.langMode === "both") {
            state.langMode = remote.langMode;
          }
          if (isPlainObject(remote.settings)) {
            state.settings = { ...state.settings, ...remote.settings };
          }
          if (isPlainObject(remote.prefs)) {
            for (const [k, v] of Object.entries(remote.prefs)) {
              if (k in state && v !== undefined) state[k] = v;
            }
            if (!("pdfNormalBorder" in remote.prefs) && "pdfHideBorders" in remote.prefs) {
              state.pdfNormalBorder = remote.prefs.pdfHideBorders !== true;
            }
            if (!("pdfLisiere" in remote.prefs)) {
              state.pdfLisiere = true;
            }
            state.pdfHideBorders = !state.pdfNormalBorder;
          }
          document.documentElement.setAttribute("data-theme", state.theme);
          safeStorageSet(STORAGE_KEY_THEME, state.theme);
          safeStorageSet(STORAGE_KEY_LANG, state.langMode);
          safeStorageSet(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
          applyComfort();
          syncLanguageAndPdfControls();
          diskPrefsHydrated = true;
        } else {
          diskPrefsHydrated = true;
          scheduleDiskPrefsSave();
        }
      } else {
        diskPrefsHydrated = true;
      }
    } catch (_err) {
      diskPrefsHydrated = true;
    }

    // Hydrate export_presets.json from disk as source of truth
    try {
      const epResp = await window.fetch("/api/export-presets", { cache: "no-store" });
      if (epResp.ok) {
        const epJson = await epResp.json();
        const rp = epJson && isPlainObject(epJson.presets) ? epJson.presets : null;
        if (rp) {
          const remoteTotal =
            (Array.isArray(rp.pdf) ? rp.pdf.length : 0) +
            (Array.isArray(rp.html) ? rp.html.length : 0) +
            (Array.isArray(rp.json) ? rp.json.length : 0);
          if (remoteTotal > 0) {
            state.exportPresets = {
              pdf: Array.isArray(rp.pdf) ? rp.pdf : [],
              html: Array.isArray(rp.html) ? rp.html : [],
              json: Array.isArray(rp.json) ? rp.json : [],
            };
            safeStorageSet(STORAGE_KEY_EXPORT_PRESETS, JSON.stringify(state.exportPresets));
            if (typeof renderExportPresetBar === "function") renderExportPresetBar();
          } else if (state.exportPresets) {
            const localTotal =
              (state.exportPresets.pdf || []).length +
              (state.exportPresets.html || []).length +
              (state.exportPresets.json || []).length;
            if (localTotal > 0) {
              window
                .fetch("/api/export-presets", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(state.exportPresets),
                })
                .catch(() => {});
            }
          }
        }
      }
    } catch (_err) {}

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
        state.filterStatuses.size > 0 ||
        Boolean(state.selectedCollectionId)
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

    const activeCollection = getActiveCollection();
    const activeColSet = activeCollection ? new Set(activeCollection.exercise_ids) : null;

    const filtered = getAllRecords().filter((rec) => {
      if (state.selectedFileId && rec.fileId !== state.selectedFileId) {
        return false;
      }

      if (activeColSet) {
        const recId = typeof rec.raw.exercise_id === "string" ? rec.raw.exercise_id.trim() : "";
        if (!recId || !activeColSet.has(recId)) return false;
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
      return state.langOrder === "fr-en" ? `${th.name_fr} / ${th.name_en}` : `${th.name_en} / ${th.name_fr}`;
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
        panelLabel: "Indices & théorèmes",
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
        panelLabel: "Hints & Theorems · Indices & théorèmes",
        defTag: "Definition / Définition",
        formulaTag: "Formula / Formule",
        hintTag: "General hint / Indice général",
        idTitle: "Canonical theorem ID / Identifiant canonique",
      };
    }
    return {
      toggleShow: `Hints & Theorems (${count})`,
      toggleHide: "Hide hints",
      panelLabel: "Hints & Theorems",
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
    renderCollectionsList();
    renderFileSelectors();
    renderResults();
  }

  const PDF_BODY_FONT_CSS = {
    serif: '"Source Serif 4", Georgia, "Times New Roman", serif',
    sans: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    editorial: 'Georgia, "Times New Roman", serif',
    mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  };

  function resolvePdfMathFontCss() {
    if (state.pdfMathFont === "match") return PDF_BODY_FONT_CSS[state.pdfBodyFont] || PDF_BODY_FONT_CSS.serif;
    if (state.pdfMathFont === "serif") return 'Georgia, "Times New Roman", serif';
    if (state.pdfMathFont === "sans") return '"Plus Jakarta Sans", -apple-system, sans-serif';
    if (state.pdfMathFont === "mono") return '"IBM Plex Mono", ui-monospace, monospace';
    return "";
  }

  function applySharedReaderSettings() {
    const rootStyle = document.documentElement.style;
    const bodyFont = PDF_BODY_FONT_CSS[state.pdfBodyFont] || PDF_BODY_FONT_CSS.serif;
    const mathFont = resolvePdfMathFontCss();
    rootStyle.setProperty("--reader-body-font", bodyFont);
    rootStyle.setProperty("--reader-font-size", `${Number.isFinite(state.pdfFontSize) ? state.pdfFontSize : 10}pt`);
    rootStyle.setProperty("--reader-margin-top", `${state.pdfMarginTopMm}mm`);
    rootStyle.setProperty("--reader-margin-right", `${state.pdfMarginRightMm}mm`);
    rootStyle.setProperty("--reader-margin-bottom", `${state.pdfMarginBottomMm}mm`);
    rootStyle.setProperty("--reader-margin-left", `${state.pdfMarginLeftMm}mm`);
    if (mathFont) rootStyle.setProperty("--reader-math-font", mathFont);
    else rootStyle.removeProperty("--reader-math-font");
  }

  function buildDynamicPageCss() {
    const sizeCss = state.pdfPageSize === "letter" ? "letter" : "A4";
    const paperWmm = sizeCss === "letter" ? "215.9mm" : "210mm";
    const paperHmm = sizeCss === "letter" ? "279.4mm" : "297mm";
    const mTopMm = state.pdfMarginTopMm;
    const mRightMm = state.pdfMarginRightMm;
    const mBottomMm = state.pdfMarginBottomMm;
    const mLeftMm = state.pdfMarginLeftMm;
    const marginCss = `${mTopMm}mm ${mRightMm}mm ${mBottomMm}mm ${mLeftMm}mm`;

    const bodyFontCss = PDF_BODY_FONT_CSS[state.pdfBodyFont] || PDF_BODY_FONT_CSS.serif;
    const mathFontCss = resolvePdfMathFontCss();
    const fontPt = Number.isFinite(state.pdfFontSize) ? state.pdfFontSize : 10;
    const comfortFactor = (Number.isFinite(state.comfortFontScale) ? state.comfortFontScale : 100) / 100;
    const colBasePt = state.pdfColumns === 3 ? 7.2 : state.pdfColumns === 2 ? 8.1 : 9.3;
    const effectiveFontPt = (colBasePt * (fontPt / 10) * comfortFactor).toFixed(2);
    const lineH = state.pdfLineHeight === "compact" ? "1.24" : state.pdfLineHeight === "relaxed" ? "1.62" : "1.4";
    const exGapMm = state.pdfExGap === "tight" ? 1.8 : state.pdfExGap === "spacious" ? 5.2 : 3.2;
    const exGapCss = `${exGapMm}mm`;
    const figSizeKey = state.pdfFigureSize === "small" || state.pdfFigureSize === "full" ? state.pdfFigureSize : "medium";
    const figMaxW = figSizeKey === "small" ? "55%" : figSizeKey === "full" ? "100%" : "80%";
    const figMaxH = figSizeKey === "small" ? "170px" : figSizeKey === "full" ? "540px" : "270px";
    const floatColW = figSizeKey === "small" ? "25%" : figSizeKey === "full" ? "46%" : "34%";
    const floatMaxH = figSizeKey === "small" ? "160px" : figSizeKey === "full" ? "380px" : "245px";
    const figJustify =
      state.pdfFigureAlign === "left"
        ? "flex-start"
        : state.pdfFigureAlign === "right"
          ? "flex-end"
          : "center";
    const figSelfAlign =
      state.pdfFigureAlign === "left"
        ? "flex-start"
        : state.pdfFigureAlign === "right"
          ? "flex-end"
          : "center";
    const brightness = ((Number.isFinite(state.comfortBrightness) ? state.comfortBrightness : 100) / 100).toFixed(3);
    const contrast = ((Number.isFinite(state.comfortContrast) ? state.comfortContrast : 100) / 100).toFixed(3);
    const warmthSepia = (((Number.isFinite(state.comfortWarmth) ? state.comfortWarmth : 0) / 100) * 0.65).toFixed(3);

    const mathFontRule = mathFontCss
      ? `body.is-pdf-mode .katex, body.is-pdf-mode .katex .mathnormal, body.is-pdf-mode .katex .mathit, body.is-pdf-mode .katex .mathrm, body.is-pdf-mode .katex .mathbf, body.is-pdf-mode .katex .text, body.is-pdf-mode .katex .mord.text { font-family: ${mathFontCss} !important; }`
      : "";
    const floatRule =
      state.pdfFigureAlign === "float"
        ? `body.is-pdf-mode:not(.pdf-2col):not(.pdf-3col) .ex-statement.has-float-fig {
             display: grid !important;
             grid-template-columns: minmax(0, 1fr) ${floatColW} !important;
             column-gap: 1.4rem !important;
             align-items: start !important;
           }
           body.is-pdf-mode:not(.pdf-2col):not(.pdf-3col) .figure-float-right {
             float: none !important;
             width: 100% !important;
             max-width: 100% !important;
             margin: 0 !important;
             justify-self: stretch !important;
           }
           body.is-pdf-mode:not(.pdf-2col):not(.pdf-3col) .figure-float-right .figure-btn,
           body.is-pdf-mode:not(.pdf-2col):not(.pdf-3col) .figure-float-right .figure-btn img {
             width: 100% !important;
             height: auto !important;
             max-height: ${floatMaxH} !important;
             object-fit: contain !important;
           }
           body.is-pdf-mode.pdf-2col .figure-float-right,
           body.is-pdf-mode.pdf-3col .figure-float-right {
             width: ${figMaxW} !important;
             max-width: ${figMaxW} !important;
             justify-self: center !important;
           }
           body.is-pdf-mode.pdf-2col .figure-float-right .figure-btn img,
           body.is-pdf-mode.pdf-3col .figure-float-right .figure-btn img {
             width: 100% !important;
             height: auto !important;
             max-height: ${figMaxH} !important;
             object-fit: contain !important;
           }`
        : `body.is-pdf-mode .ex-statement.has-float-fig { display: flex !important; flex-direction: column !important; gap: 0.55rem !important; }
           body.is-pdf-mode .figure-float-right {
             float: none !important;
             justify-self: ${figSelfAlign} !important;
             align-self: ${figSelfAlign} !important;
             margin: 0.45rem 0 !important;
             width: ${figMaxW} !important;
             max-width: ${figMaxW} !important;
           }`;
    const figBorderRule =
      state.pdfFigureBorder && state.pdfNormalBorder && state.pdfBorderWidthMm > 0
        ? ""
        : `body.is-pdf-mode .figure-btn { border-color: transparent !important; background: transparent !important; padding: 0 !important; box-shadow: none !important; }`;
    const figCaptionRule = state.pdfFigureCaptions ? "" : `body.is-pdf-mode .figure-caption, body.is-pdf-mode .figure-card figcaption { display: none !important; }`;
    const headerRule = state.pdfShowHeader ? "" : `body.is-pdf-mode #pdf-sheet-header, body.is-pdf-mode .pdf-sheet-header { display: none !important; }`;
    const footerRule = state.pdfShowFooter ? "" : `body.is-pdf-mode .pdf-preview-footer { display: none !important; }`;
    const pdfNoBorderRule =
      !state.pdfNormalBorder || state.pdfBorderWidthMm <= 0
        ? `body.is-pdf-mode .exercise-card, body.is-pdf-mode .solution-body, body.is-pdf-mode .hints-panel, body.is-pdf-mode .hint-theorem-item, body.is-pdf-mode .pdf-toc, body.is-pdf-mode .pdf-sheet-header, body.is-pdf-mode .pdf-chapter-banner, body.is-pdf-mode .ex-header, body.is-pdf-mode .ex-section, body.is-pdf-mode .figure-btn, body.is-pdf-mode .bilingual-divider, body.is-pdf-mode .ex-diff-pill, body.is-pdf-mode .ex-provenance-tag, body.is-pdf-mode .synth-badge { border-color: transparent !important; box-shadow: none !important; }
           body.is-pdf-mode .bilingual-divider { background: transparent !important; }`
        : "";
    const filterParts = [];
    if (brightness !== "1.000") filterParts.push(`brightness(${brightness})`);
    if (contrast !== "1.000") filterParts.push(`contrast(${contrast})`);
    if (Number(warmthSepia) > 0) filterParts.push(`sepia(${warmthSepia})`);
    const comfortFilterRule =
      filterParts.length > 0
        ? `body.is-pdf-mode .main-content { filter: ${filterParts.join(" ")}; }
           ${state.figuresKeepColor && Number(warmthSepia) > 0 ? `body.is-pdf-mode.figures-keep-color .figure-btn img { filter: sepia(0) !important; }` : ""}
           ${state.figuresKeepBrightness && brightness !== "1.000" ? `body.is-pdf-mode.figures-keep-brightness .figure-btn img { filter: brightness(${(1 / Number(brightness)).toFixed(3)}) !important; }` : ""}`
        : "";

    return `
      @page { size: ${sizeCss}; margin: ${marginCss}; }
      body.is-pdf-mode .main-content,
      body.is-pdf-mode.pdf-2col .main-content,
      body.is-pdf-mode.pdf-3col .main-content {
        --pdf-body-font: ${bodyFontCss};
        --pdf-ex-gap: ${exGapCss};
        --pdf-ex-gap-print: ${exGapCss};
        font-family: ${bodyFontCss};
        width: min(${paperWmm}, calc(100% - 2rem)) !important;
        max-width: ${paperWmm} !important;
        min-height: ${paperHmm};
        padding: ${marginCss} !important;
        box-sizing: border-box !important;
      }
      body.is-pdf-mode .exercise-card,
      body.is-pdf-mode .ex-statement,
      body.is-pdf-mode .ex-section,
      body.is-pdf-mode .lang-col,
      body.is-pdf-mode .lang-block,
      body.is-pdf-mode .math-prose,
      body.is-pdf-mode .math-prose p,
      body.is-pdf-mode .rich-text,
      body.is-pdf-mode .subq-cell,
      body.is-pdf-mode .subq-item,
      body.is-pdf-mode .pdf-solution-section,
      body.is-pdf-mode .solution-body,
      body.is-pdf-mode .hint-card,
      body.is-pdf-mode .hint-theorem-item,
      body.is-pdf-mode .hint-block-body,
      body.is-pdf-mode .hint-text,
      body.is-pdf-mode .hint-lang-row {
        font-family: ${bodyFontCss} !important;
        font-size: ${effectiveFontPt}pt !important;
        line-height: ${lineH} !important;
      }
      body.is-pdf-mode .pdf-ex-num,
      body.is-pdf-mode .pdf-sol-heading,
      body.is-pdf-mode .lang-label,
      body.is-pdf-mode .subq-label,
      body.is-pdf-mode .figure-caption,
      body.is-pdf-mode .hints-panel-label,
      body.is-pdf-mode .hint-theorem-title,
      body.is-pdf-mode .pdf-sheet-kicker,
      body.is-pdf-mode .pdf-sheet-meta {
        font-family: ${state.pdfBodyFont === "mono" ? 'var(--font-mono)' : 'var(--font-sans)'} !important;
      }
      body.is-pdf-mode .pdf-sheet-title,
      body.is-pdf-mode .pdf-toc-title,
      body.is-pdf-mode .pdf-chapter-title {
        font-family: ${state.pdfBodyFont === "mono" ? 'var(--font-mono)' : 'var(--font-serif)'} !important;
      }
      body.is-pdf-mode .main-content,
      body.is-pdf-mode .pdf-toc,
      body.is-pdf-mode .exercise-card,
      body.is-pdf-mode .solution-body,
      body.is-pdf-mode .figure-btn,
      body.is-pdf-mode .figure-btn img,
      body.is-pdf-mode .subq-label,
      body.is-pdf-mode .hints-panel,
      body.is-pdf-mode .hint-theorem-item,
      body.is-pdf-mode .ex-diff-pill,
      body.is-pdf-mode .ex-provenance-tag,
      body.is-pdf-mode .katex-display {
        border-radius: 0 !important;
      }
      body.is-pdf-mode .katex { font-size: 1.02em !important; }
      ${mathFontRule}
      body.is-pdf-mode:not(.pdf-2col):not(.pdf-3col) .exercises-list { gap: ${exGapCss} !important; }
      body.is-pdf-mode .figures-grid { justify-content: ${figJustify} !important; }
      body.is-pdf-mode .figures-grid > .figure-card:only-child {
        width: ${figMaxW} !important;
        max-width: ${figMaxW} !important;
        align-items: ${figSelfAlign} !important;
      }
      body.is-pdf-mode .figures-grid > .figure-card:not(:only-child) {
        flex: 0 1 calc((${figMaxW} - 0.85rem) / 2) !important;
        max-width: calc((${figMaxW} - 0.85rem) / 2) !important;
        align-items: ${figSelfAlign} !important;
      }
      body.is-pdf-mode .figure-btn { width: 100% !important; }
      body.is-pdf-mode .figure-btn img {
        width: 100% !important;
        height: auto !important;
        max-height: ${figMaxH} !important;
        object-fit: contain !important;
        margin: ${state.pdfFigureAlign === "left" ? "0 auto 0 0" : state.pdfFigureAlign === "right" ? "0 0 0 auto" : "0 auto"} !important;
      }
      ${floatRule}
      ${figBorderRule}
      ${figCaptionRule}
      ${headerRule}
      ${footerRule}
      ${pdfNoBorderRule}
      @media screen { ${comfortFilterRule} }
    `;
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
    document.body.classList.toggle("print-hide-hints", !state.showHints);
  }

  function syncCommonContentControls() {
    for (const b of el.epCommonLangButtons || []) {
      const active = b.getAttribute("data-common-lang") === state.langMode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const b of el.epCommonBlockButtons || []) {
      const active = b.getAttribute("data-common-block") === state.blockOrder;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const b of el.epCommonLangOrderButtons || []) {
      const active = b.getAttribute("data-common-langorder") === state.langOrder;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const b of el.epCommonSeparationButtons || []) {
      const active = b.getAttribute("data-common-separation") === (state.separateLangBlocks ? "separate" : "together");
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const b of el.epCommonColumnsButtons || []) {
      const active = Number(b.getAttribute("data-common-columns")) === state.pdfColumns;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const b of el.epCommonMarginButtons || []) {
      const active = b.getAttribute("data-common-margin") === state.pdfMargins;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
    if (el.epCommonBodyFontSelect) el.epCommonBodyFontSelect.value = state.pdfBodyFont;
    if (el.epCommonMathFontSelect) el.epCommonMathFontSelect.value = state.pdfMathFont;
    if (el.epCommonFontSizeInput) el.epCommonFontSizeInput.value = String(state.pdfFontSize);
    if (el.epCommonFontSizeOutput) el.epCommonFontSizeOutput.textContent = `${state.pdfFontSize} pt`;
    const commonMarginValues = { top: state.pdfMarginTopMm, right: state.pdfMarginRightMm, bottom: state.pdfMarginBottomMm, left: state.pdfMarginLeftMm };
    for (const inp of el.epCommonMarginInputs || []) {
      const side = inp.getAttribute("data-common-margin-side");
      if (side in commonMarginValues) inp.value = String(commonMarginValues[side]);
    }
    for (const out of el.epCommonMarginOutputs || []) {
      const side = out.getAttribute("data-common-margin-out");
      if (side in commonMarginValues) out.textContent = `${commonMarginValues[side]} mm`;
    }
    for (const b of el.epCommonBoolButtons || []) {
      const key = b.getAttribute("data-common-bool");
      const active = Boolean(key && state[key]);
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function syncLanguageAndPdfControls() {
    syncCommonContentControls();
    applySharedReaderSettings();
    for (const btn of el.langButtons) {
      const active = btn.getAttribute("data-lang") === state.langMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    if (el.optStmtTranslations) el.optStmtTranslations.checked = state.showStatementTranslations;
    if (el.optSolTranslations) el.optSolTranslations.checked = state.showSolutionTranslations;
    if (el.optOriginLabels) el.optOriginLabels.checked = state.showOriginLabels;
    if (el.optHideBorders) el.optHideBorders.checked = Boolean(state.hideBorders);
    document.body.classList.toggle("hide-borders", Boolean(state.hideBorders));

    if (el.btnPdfToc) {
      el.btnPdfToc.setAttribute("aria-pressed", state.pdfShowToc ? "true" : "false");
      el.btnPdfToc.textContent = state.pdfShowToc ? "Table of contents: ON" : "Table of contents: OFF";
    }

    for (const sel of el.pdfOptSelects) {
      const key = sel.getAttribute("data-pdf-opt");
      if (key === "bodyFont") sel.value = state.pdfBodyFont;
      else if (key === "mathFont") sel.value = state.pdfMathFont;
      else if (key === "lineHeight") sel.value = state.pdfLineHeight;
      else if (key === "exGap") sel.value = state.pdfExGap;
      else if (key === "figureAlign") sel.value = state.pdfFigureAlign;
      else if (key === "figureSize") sel.value = state.pdfFigureSize;
      else if (key === "figureFit") sel.value = state.pdfFigureFit;
    }
    for (const inp of el.pdfRangeInputs) {
      const key = inp.getAttribute("data-pdf-range");
      if (key === "fontSize") inp.value = String(state.pdfFontSize);
    }
    for (const out of el.pdfRangeOutputs) {
      const key = out.getAttribute("data-pdf-out");
      if (key === "fontSize") out.textContent = `${state.pdfFontSize}pt`;
    }
    for (const btn of el.pdfSegButtons) {
      const key = btn.getAttribute("data-pdf-seg");
      const val = btn.getAttribute("data-val");
      let active = false;
      if (key === "lineHeight") active = state.pdfLineHeight === val;
      else if (key === "exGap") active = state.pdfExGap === val;
      else if (key === "figureAlign") active = state.pdfFigureAlign === val;
      else if (key === "figureSize") active = state.pdfFigureSize === val;
      else if (key === "figureFit") active = state.pdfFigureFit === val;
      else if (key === "headerAlign") active = state.pdfHeaderAlign === val;
      else if (key === "subqStyle") active = state.pdfSubqStyle === val;
      else if (key === "subqLabels") active = state.pdfSubqLabels === val;
      else if (key === "shadow") active = state.pdfShadow === val;
      else if (key === "effect") active = state.pdfEffect === val;
      else if (key === "groupBy") active = state.pdfGroupBy === val;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }
    for (const btn of el.pdfBoolButtons) {
      const key = btn.getAttribute("data-pdf-bool");
      let on = false;
      if (key === "figureBorder") on = state.pdfFigureBorder;
      else if (key === "figureCaptions") on = state.pdfFigureCaptions;
      else if (key === "showHeader") on = state.pdfShowHeader;
      else if (key === "showFooter") on = state.pdfShowFooter;
      else if (key === "showPageNumbers") on = state.pdfShowPageNumbers;
      else if (key === "pdfNormalBorder") on = state.pdfNormalBorder;
      else if (key === "pdfLisiere") on = state.pdfLisiere;
      else if (key === "showProvSubtitles") on = state.pdfShowProvSubtitles;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }

    if (el.btnPdfSolutions) {
      el.btnPdfSolutions.setAttribute("aria-pressed", state.showSolutions ? "true" : "false");
      el.btnPdfSolutions.textContent = state.showSolutions ? "Solutions: ON" : "Solutions: OFF";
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
      const active = (btn.getAttribute("data-print-hints") === "show") === state.showHints;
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
    document.body.classList.toggle("pdf-3col", state.pdfMode && state.pdfColumns === 3);
    document.body.classList.toggle("pdf-hide-solutions", state.pdfMode && !state.showSolutions);
    document.body.setAttribute("data-pdf-palette", state.pdfPalette);
    syncReaderColumnsLayout();
    applyDynamicPrintRules();
    if (el.pdfToolbar) {
      el.pdfToolbar.hidden = !state.pdfMode;
    }
    syncAllOpenPopovers();
  }

  function computeEffectiveReaderColumns() {
    const preferredColumns = state.readerColumnsLinked ? state.pdfColumns : state.readerColumns;
    if ([1, 2, 3, 4, 5].includes(preferredColumns)) return preferredColumns;
    const mc = el.mainContent || document.querySelector(".main-content");
    const availW = mc && mc.clientWidth ? mc.clientWidth : (window.innerWidth || 1024);
    if (availW >= 1880) return 4;
    if (availW >= 1460) return 3;
    if (availW >= 1040) return 2;
    return 1;
  }

  let _lastAppliedReaderCols = null;
  let _lastAppliedReaderPdf = null;
  let _lastAppliedReaderPref = null;

  function syncReaderColumnsLayout() {
    const effective = computeEffectiveReaderColumns();
    const isMulti = !state.pdfMode && effective >= 2;
    const colSig = `${isMulti ? effective : 1}:${state.pdfMode ? 1 : 0}`;
    if (_lastAppliedReaderCols !== colSig || _lastAppliedReaderPdf !== state.pdfMode) {
      _lastAppliedReaderCols = colSig;
      _lastAppliedReaderPdf = state.pdfMode;
      document.body.classList.toggle("reader-multicol", isMulti);
      document.body.classList.toggle("reader-2col", !state.pdfMode && effective === 2);
      for (let c = 2; c <= 5; c += 1) {
        document.body.classList.toggle(`reader-cols-${c}`, !state.pdfMode && effective === c);
      }
      if (isMulti) {
        document.body.style.setProperty("--reader-cols", String(effective));
      } else {
        document.body.style.removeProperty("--reader-cols");
      }
    }

    const selectedReaderColumns = state.readerColumnsLinked ? state.pdfColumns : state.readerColumns;
    const prefSig = `${state.readerColumnsLinked ? "shared" : "reader"}:${selectedReaderColumns}:${effective}`;
    if (_lastAppliedReaderPref !== prefSig) {
      _lastAppliedReaderPref = prefSig;
      for (const btn of el.readerColButtons || []) {
        const val = btn.getAttribute("data-reader-col");
        const active =
          (val === "auto" && !state.readerColumnsLinked && state.readerColumns === "auto") ||
          (Number(val) === selectedReaderColumns);
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        if (val === "auto") {
          btn.title = `Automatic (${effective} column${effective > 1 ? "s" : ""} at current width)`;
        }
      }
    }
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

    const requested = mode === "fr" ? ["fr"] : mode === "en" ? ["en"] : state.langOrder === "fr-en" ? ["fr", "en"] : ["en", "fr"];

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

  function buildSynthBadgeHtml(tooltipText, inline = false) {
    const titleAttr = tooltipText ? ` title="${escapeHtml(tooltipText)}"` : "";
    const cls = inline ? "synth-badge synth-badge--inline" : "synth-badge";
    const badgeText = state.pdfMode
      ? (state.langMode === "fr" ? "Traduit" : "Translated")
      : "syn";
    return `<span class="${cls}"${titleAttr} aria-label="${escapeHtml(tooltipText || "Synthetic")}">${badgeText}</span>`;
  }

  function getSyntheticTooltip(raw) {
    const synParts = [];
    if (raw.statement_is_synthetic_en === true) synParts.push("statement EN");
    if (raw.statement_is_synthetic_fr === true) synParts.push("statement FR");
    if (raw.solution_is_synthetic_en === true) synParts.push("solution EN");
    if (raw.solution_is_synthetic_fr === true) synParts.push("solution FR");
    return synParts.length > 0 ? `Synthetic / translated: ${synParts.join(", ")}` : "";
  }

  function buildOriginFlagsHtml(raw) {
    if (!state.showOriginLabels || !isPlainObject(raw)) return "";
    const tooltip = getSyntheticTooltip(raw);
    if (!tooltip) return "";
    return buildSynthBadgeHtml(tooltip, false);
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
    const showSynBadge = Boolean(state.showOriginLabels) && !opts.hideHeaders;

    resolved.langs.forEach((lang, idx) => {
      if (idx > 0) {
        parts.push(`<div class="bilingual-divider" aria-hidden="true"></div>`);
      }

      if (lang === "en") {
        const synBadge =
          showSynBadge && opts.synEn === true
            ? buildSynthBadgeHtml("Synthetic / translated (EN)", true)
            : "";
        const header = showColHeaders
          ? `<div class="lang-col-header"><span class="lang-label">English</span>${synBadge}</div>`
          : synBadge
            ? `<div class="lang-col-header">${synBadge}</div>`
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
        const synBadge =
          showSynBadge && opts.synFr === true
            ? buildSynthBadgeHtml("Synthétique / traduit (FR)", true)
            : "";
        const header = showColHeaders
          ? `<div class="lang-col-header"><span class="lang-label">Français</span>${synBadge}</div>`
          : synBadge
            ? `<div class="lang-col-header">${synBadge}</div>`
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
    const cls = `bilingual-grid${resolved.langs.length === 1 ? " is-single" : ""}${state.separateLangBlocks ? " is-separated" : ""}`;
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
    const theorems = state.showHints && Array.isArray(raw.recommended_theorems)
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
            ? (state.langOrder === "fr-en" ? `${th.name_fr} / ${th.name_en}` : `${th.name_en} / ${th.name_fr}`)
            : th.name_en || th.name_fr;
      const categoryText = getTheoremCategoryLabel(th);

      const renderBilingualEntry = (textEn, textFr) => {
        const blocks = [];
        const enContent = textEn || (state.langMode === "en" ? textFr : "");
        const frContent = textFr || (state.langMode === "fr" ? textEn : "");

        const orderedLanguages = state.langOrder === "fr-en" ? ["fr", "en"] : ["en", "fr"];
        for (const language of orderedLanguages) {
          if (language === "en" && showEn && enContent) {
            const inner = `<div class="hint-text math-prose" lang="en">${renderMathText(enContent)}</div>`;
            blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">EN</span>${inner}</div>` : inner);
          } else if (language === "fr" && showFr && frContent) {
            const inner = `<div class="hint-text math-prose" lang="fr">${renderMathText(frContent)}</div>`;
            blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">FR</span>${inner}</div>` : inner);
          }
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
    const solutionBodyHtml = state.showSolutions ? `
      <div id="${solId}" class="solution-body" ${isSolOpen ? "" : "hidden"}>
        ${buildBilingualColumnsHtml(raw.solution_en, raw.solution_fr, {
          synEn: raw.solution_is_synthetic_en,
          synFr: raw.solution_is_synthetic_fr,
          allowTranslation: state.showSolutionTranslations,
        })}
      </div>
    ` : "";
    const orderedHintSolutionHtml = state.blockOrder === "solution-first"
      ? solutionBodyHtml + hintsPanelHtml
      : hintsPanelHtml + solutionBodyHtml;
    const solutionToggleHtml = state.showSolutions ? `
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
    ` : "";

    const isSelected = Boolean(id && state.selectedExerciseIds && state.selectedExerciseIds.has(id));
    return `
      <article
        class="exercise-card ${isFocused ? "is-focused" : ""} ${statusCardClass} ${isSelected ? "is-selected" : ""}"
        data-record-key="${escapeHtml(rec.key)}"
        data-ex-id="${escapeHtml(id)}"
        id="ex-${safeDomId}"
      >
        <header class="ex-header">
          <div class="ex-heading-inline" title="${escapeHtml(metaTooltip)}">
            <label class="ex-select-wrap" title="${isFrUi ? "Sélectionner (Maj+Clic pour une plage)" : "Select (Shift+Click for range)"}">
              <input type="checkbox" class="ex-select-cb" data-select-exercise="${escapeHtml(id)}" ${isSelected ? "checked" : ""} aria-label="Select ${escapeHtml(id)}" />
            </label>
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
                class="quiet-icon-action ${getCollectionsContainingExercise(id).length > 0 ? "is-in-collection" : ""}"
                data-open-collections="${escapeHtml(id)}"
                title="${getCollectionsContainingExercise(id).length > 0 ? `In ${getCollectionsContainingExercise(id).length} collection${getCollectionsContainingExercise(id).length > 1 ? "s" : ""} — edit` : "Add to collection"}"
                aria-label="Add to collection"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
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

        ${state.showSolutions || state.showHints ? `
          <section class="ex-section" aria-label="Hints and solution">
            <div class="solution-toggle-row">
              <div class="solution-actions-left">
                ${solutionToggleHtml}
                ${hintsToggleHtml}
              </div>
            </div>
            ${orderedHintSolutionHtml}
          </section>
        ` : ""}
      </article>
    `;
  }

  function compactPdfExerciseId(rawId) {
    const s = String(rawId || "").trim();
    if (!s) return "";
    const satMatch = s.match(/module[_-]?(\d+)[_-]?question[_-]?(\d+)/i);
    if (satMatch) return `Module ${satMatch[1]} · Q. ${satMatch[2]}`;
    if (s.length <= 20) return s;
    return `${s.slice(0, 18)}…`;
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
      state.showSolutions &&
      state.blockOrder !== "solution-first" &&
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
      state.pdfColumns === 1 &&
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

    const isMultiCol = state.pdfColumns >= 2;
    const isFr = state.langMode === "fr";
    const shortId = compactPdfExerciseId(id);
    const metaItems = [];
    if (state.pdfShowMeta) {
      metaItems.push(`
        <div class="pdf-meta-detail pdf-meta-id">
          <span class="pdf-meta-label">${isFr ? "Identifiant" : "Exercise ID"}</span>
          <code class="pdf-meta-value" title="${escapeHtml(id)}">${escapeHtml(shortId)}</code>
        </div>`);
      if (!isMultiCol && raw.best_matching_chapter) {
        metaItems.push(`
          <div class="pdf-meta-detail pdf-meta-chapter">
            <span class="pdf-meta-label">${isFr ? "Chapitre" : "Chapter"}</span>
            <span class="pdf-meta-value">${escapeHtml(raw.best_matching_chapter)}</span>
          </div>`);
      }
    }
    if (!isMultiCol && state.showOriginLabels) {
      const syntheticParts = [];
      if (raw.statement_is_synthetic_en === true) syntheticParts.push(isFr ? "énoncé EN" : "EN statement");
      if (raw.statement_is_synthetic_fr === true) syntheticParts.push(isFr ? "énoncé FR" : "FR statement");
      if (raw.solution_is_synthetic_en === true) syntheticParts.push(isFr ? "corrigé EN" : "EN solution");
      if (raw.solution_is_synthetic_fr === true) syntheticParts.push(isFr ? "corrigé FR" : "FR solution");
      if (syntheticParts.length > 0) {
        metaItems.push(`
          <div class="pdf-meta-detail pdf-meta-generated">
            <span class="pdf-meta-label">${isFr ? "Traduction générée" : "Generated translation"}</span>
            <span class="pdf-meta-value">${escapeHtml(syntheticParts.join(" · "))}</span>
          </div>`);
      }
    }

    const metaHtml = metaItems.length > 0
      ? `<div class="pdf-ex-meta">${metaItems.join("")}</div>`
      : "";

    const sourceRaw = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
    const sourceKey = sourceRaw.toLowerCase();
    const sourceLabel = sourceKey.includes("moroccan") ? (isFr ? "Maroc" : "Morocco")
      : sourceKey.includes("sat") ? "SAT"
      : sourceKey.includes("opendoors") ? "OpenDoors"
      : sourceKey.includes("imo") ? "IMO Shortlist"
      : sourceRaw;
    const sourceHtml = sourceLabel
      ? `<div class="pdf-meta-primary">
          <span class="pdf-meta-primary-label">${isFr ? "Source" : "Source"}</span>
          <strong class="pdf-meta-primary-value">${escapeHtml(sourceLabel)}</strong>
        </div>`
      : "";
    const difficultyInfo = typeof raw.difficulty === "number" && Number.isFinite(raw.difficulty)
      ? getAopsScaleInfo(raw.difficulty)
      : null;
    const difficultyHtml = difficultyInfo
      ? `<div class="pdf-meta-primary">
          <span class="pdf-meta-primary-label">${isFr ? "Difficulté AoPS" : "AoPS difficulty"}</span>
          <strong class="pdf-meta-primary-value">${escapeHtml(difficultyInfo.formatted)}/10</strong>
          <span class="pdf-meta-primary-note">${escapeHtml(isFr ? difficultyInfo.fr : difficultyInfo.en)}</span>
        </div>`
      : "";

    const exHeading = isFr ? `Exercice ${displayNum}` : `Exercise ${displayNum}`;
    const solHeading = isFr ? "Corrigé" : "Solution";

    const isHintsOpen = state.showHints && state.openHints.has(rec.key);
    const theorems = state.showHints && Array.isArray(raw.recommended_theorems)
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
                ? (state.langOrder === "fr-en" ? `${th.name_fr} / ${th.name_en}` : `${th.name_en} / ${th.name_fr}`)
                : th.name_en || th.name_fr;
          const renderEntry = (textEn, textFr) => {
            const blocks = [];
            const enContent = textEn || (state.langMode === "en" ? textFr : "");
            const frContent = textFr || (state.langMode === "fr" ? textEn : "");
            const orderedLanguages = state.langOrder === "fr-en" ? ["fr", "en"] : ["en", "fr"];
            for (const language of orderedLanguages) {
              if (language === "en" && showEn && enContent) {
                const inner = `<div class="hint-text math-prose" lang="en">${renderMathText(enContent)}</div>`;
                blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">EN</span>${inner}</div>` : inner);
              } else if (language === "fr" && showFr && frContent) {
                const inner = `<div class="hint-text math-prose" lang="fr">${renderMathText(frContent)}</div>`;
                blocks.push(isBoth ? `<div class="hint-lang-row"><span class="hint-lang-badge">FR</span>${inner}</div>` : inner);
              }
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
    `;

    const solutionBlockHtml = state.showSolutions ? `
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
    ` : "";

    const orderedHintSolutionHtml = state.blockOrder === "solution-first"
      ? `${solutionBlockHtml}${pdfHintsHtml}`
      : `${pdfHintsHtml}${solutionBlockHtml}`;
    const bodyHtml = canSideBySideSolution
      ? `<div class="pdf-ex-split"><div class="pdf-ex-question-col">${questionBlockHtml}${pdfHintsHtml}</div>${solutionBlockHtml}</div>`
      : `${questionBlockHtml}${orderedHintSolutionHtml}`;

    return `
      <article class="exercise-card ${canSideBySideSolution ? "is-pdf-split" : ""}" data-record-key="${escapeHtml(rec.key)}" id="ex-${safeDomId}">
        <header class="pdf-ex-head">
          <div class="pdf-ex-head-main">
            <h3 class="pdf-ex-num">${exHeading}</h3>
            <div class="pdf-ex-head-primary">
              ${sourceHtml}
              ${difficultyHtml}
            </div>
          </div>
          ${metaHtml}
        </header>
        ${bodyHtml}
      </article>
    `;
  }

  function buildPdfSheetHeaderInnerHtml(totalCount, collectionOverride = null) {
    const activeCol = collectionOverride || getActiveCollection();
    const selectedFile = getSelectedFile();
    const scopeLabel = activeCol
      ? "Collection"
      : selectedFile
        ? selectedFile.fileName
        : state.files.length > 1
          ? `${state.files.length} files`
          : state.files.length === 1
            ? state.files[0].fileName
            : "Exercise library";

    const singleSelectedChapter =
      !activeCol && state.chapterFilterTouched && state.selectedChapters.size === 1
        ? Array.from(state.selectedChapters)[0]
        : "";

    const titleText = activeCol
      ? activeCol.name
      : singleSelectedChapter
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
      state.showSolutions ? "With solutions" : "Without solutions",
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

  const EXPORT_META_CATS = ["title", "provenance", "difficulty", "id", "chapter", "origin"];
  const EXPORT_META_LABELS = {
    title: "Title",
    provenance: "Provenance",
    difficulty: "Difficulty",
    id: "ID",
    chapter: "Chapter",
    origin: "Origin",
  };

  function normalizeExportMetaOrder(arr, fallback) {
    const fb = Array.isArray(fallback) && fallback.length ? fallback : EXPORT_META_CATS;
    const out = [];
    const seen = new Set();
    if (Array.isArray(arr)) {
      for (const k of arr) {
        if (EXPORT_META_CATS.includes(k) && !seen.has(k)) {
          out.push(k);
          seen.add(k);
        }
      }
    }
    for (const k of fb) {
      if (EXPORT_META_CATS.includes(k) && !seen.has(k)) {
        out.push(k);
        seen.add(k);
      }
    }
    return out;
  }

  function normalizeExportMetaVisible(obj) {
    const out = {};
    for (const k of EXPORT_META_CATS) {
      out[k] = obj && typeof obj === "object" && k in obj ? obj[k] !== false : true;
    }
    return out;
  }

  function formatExportSubqLabel(rawLabel, idx, mode) {
    const clean = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel.trim() : "•";
    if (mode === "alpha") return `${String.fromCharCode(97 + (idx % 26))})`;
    if (mode === "numeric") return `${idx + 1}.`;
    if (mode === "roman") {
      const romans = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"];
      return `(${romans[idx] || String(idx + 1)})`;
    }
    if (mode === "pill") {
      if (clean === "•") return `${String.fromCharCode(97 + (idx % 26))}`;
      return clean.replace(/[().]+$/, "");
    }
    return clean;
  }

  function groupRecordsByExportMode(records, groupByMode, isFr) {
    const mode = groupByMode === "provenance" || groupByMode === "chapter_provenance" || groupByMode === "none" ? groupByMode : "chapter";
    if (mode === "none") return [];
    const getProv = (rec) => {
      const raw = rec && rec.raw ? rec.raw : {};
      const p = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
      return p || (isFr ? "Autre provenance" : "Other origin");
    };
    if (mode === "provenance") {
      const map = new Map();
      for (const rec of records) {
        const prov = getProv(rec);
        if (!map.has(prov)) map.set(prov, { chapter: prov, order: 0, records: [], subGroups: null });
        map.get(prov).records.push(rec);
      }
      return Array.from(map.values()).sort((a, b) => a.chapter.localeCompare(b.chapter, isFr ? "fr" : "en"));
    }
    const baseGroups = groupRecordsByBiofChapter(records);
    if (mode === "chapter") return baseGroups;
    return baseGroups.map((g) => {
      const subMap = new Map();
      for (const rec of g.records) {
        const prov = getProv(rec);
        if (!subMap.has(prov)) subMap.set(prov, { provenance: prov, records: [] });
        subMap.get(prov).records.push(rec);
      }
      const subGroups = Array.from(subMap.values()).sort((a, b) => a.provenance.localeCompare(b.provenance, isFr ? "fr" : "en"));
      return { ...g, subGroups };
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
    syncBulkSelectionBar();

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
    if (el.settingStmtTranslations) el.settingStmtTranslations.checked = state.showStatementTranslations;
    if (el.settingSolTranslations) el.settingSolTranslations.checked = state.showSolutionTranslations;
    if (el.settingOriginLabels) el.settingOriginLabels.checked = state.showOriginLabels;
    if (el.settingHideBorders) el.settingHideBorders.checked = Boolean(state.hideBorders);
    openDialog(el.settingsDialog);
  }

  function openLightbox(recordKey, figIndex) {
    const rec = getAllRecords().find((r) => r.key === recordKey);
    if (!rec || !Array.isArray(rec.raw.figures)) return;
    const fig = rec.raw.figures[figIndex];
    if (!fig || !JPEG_DATA_URI_RE.test(fig.data_uri || "")) return;

    el.lightboxCaption.textContent = fig.label || "Figure";
    el.lightboxMeta.textContent = `${rec.fileName} · ${rec.raw.exercise_id || ""} · ${fig.width} × ${fig.height} px`;
    if (el.lightboxLoader) el.lightboxLoader.hidden = false;
    el.lightboxImg.onload = () => {
      if (el.lightboxLoader) el.lightboxLoader.hidden = true;
    };
    el.lightboxImg.onerror = () => {
      if (el.lightboxLoader) el.lightboxLoader.hidden = true;
    };
    el.lightboxImg.src = fig.data_uri;
    el.lightboxImg.alt = fig.label || "Figure";
    openDialog(el.lightboxDialog);
    if (el.lightboxImg.complete) {
      window.setTimeout(() => {
        if (el.lightboxLoader) el.lightboxLoader.hidden = true;
      }, 140);
    }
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
    state.selectedCollectionId = "";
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
      if (el.settingStmtTranslations) el.settingStmtTranslations.checked = true;
      if (el.settingSolTranslations) el.settingSolTranslations.checked = true;
      if (el.settingOriginLabels) el.settingOriginLabels.checked = true;
      if (el.settingHideBorders) el.settingHideBorders.checked = false;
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

      let displayChanged = false;
      if (el.settingStmtTranslations && state.showStatementTranslations !== el.settingStmtTranslations.checked) {
        state.showStatementTranslations = el.settingStmtTranslations.checked;
        displayChanged = true;
      }
      if (el.settingSolTranslations && state.showSolutionTranslations !== el.settingSolTranslations.checked) {
        state.showSolutionTranslations = el.settingSolTranslations.checked;
        displayChanged = true;
      }
      if (el.settingOriginLabels && state.showOriginLabels !== el.settingOriginLabels.checked) {
        state.showOriginLabels = el.settingOriginLabels.checked;
        displayChanged = true;
      }
      if (el.settingHideBorders && Boolean(state.hideBorders) !== el.settingHideBorders.checked) {
        state.hideBorders = el.settingHideBorders.checked;
        applyComfort();
        displayChanged = true;
      }

      if (displayChanged) {
        savePrefs();
        syncLanguageAndPdfControls();
      }

      closeDialog(el.settingsDialog);
      if (needReload) {
        loadFromManifest();
      } else {
        if (displayChanged) renderResults();
        showToast("Options updated");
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

      const colPickerBtn = e.target.closest("[data-open-collections]");
      if (colPickerBtn) {
        const exId = colPickerBtn.getAttribute("data-open-collections");
        openCollectionPicker(exId, colPickerBtn);
        return;
      }

      if (
        el.collectionPickerPopover &&
        !el.collectionPickerPopover.hidden &&
        !e.target.closest("#collection-picker-popover") &&
        !e.target.closest("[data-open-collections]")
      ) {
        closeCollectionPicker();
      }

      const selectCb = e.target.closest("[data-select-exercise]");
      if (selectCb) {
        const exId = selectCb.getAttribute("data-select-exercise") || "";
        if (exId) {
          const checked = Boolean(selectCb.checked);
          if (e.shiftKey && state.lastSelectedCardId && state.lastSelectedCardId !== exId) {
            const visibleIds = Array.from(el.exercisesList.querySelectorAll("[data-select-exercise]"))
              .map((n) => n.getAttribute("data-select-exercise") || "")
              .filter(Boolean);
            const iA = visibleIds.indexOf(state.lastSelectedCardId);
            const iB = visibleIds.indexOf(exId);
            if (iA >= 0 && iB >= 0) {
              const [lo, hi] = iA < iB ? [iA, iB] : [iB, iA];
              for (let k = lo; k <= hi; k++) {
                if (checked) state.selectedExerciseIds.add(visibleIds[k]);
                else state.selectedExerciseIds.delete(visibleIds[k]);
              }
            }
          } else {
            if (checked) state.selectedExerciseIds.add(exId);
            else state.selectedExerciseIds.delete(exId);
          }
          state.lastSelectedCardId = exId;
          // Sync visible cards & bulk bar without losing scroll position
          el.exercisesList.querySelectorAll(".exercise-card[data-ex-id]").forEach((card) => {
            const cid = card.getAttribute("data-ex-id") || "";
            const isOn = state.selectedExerciseIds.has(cid);
            card.classList.toggle("is-selected", isOn);
            const cb = card.querySelector("[data-select-exercise]");
            if (cb && cb.checked !== isOn) cb.checked = isOn;
          });
          syncBulkSelectionBar();
        }
        return;
      }

      if (e.target.closest(".ex-select-wrap")) {
        return;
      }

      const copyIdBtn = e.target.closest("[data-copy-id]");
      if (copyIdBtn) {
        copyText(copyIdBtn.getAttribute("data-copy-id"), "Exercise ID copied");
        spawnMiterMiniEffect(copyIdBtn);
        return;
      }

      const copyLatexBtn = e.target.closest("[data-copy-latex]");
      if (copyLatexBtn) {
        const key = copyLatexBtn.getAttribute("data-copy-latex");
        const rec = getAllRecords().find((r) => r.key === key);
        if (rec) {
          copyText(buildCopyLatexPayload(rec), "LaTeX copied");
          spawnMiterMiniEffect(copyLatexBtn);
        }
        return;
      }

      const statusBtn = e.target.closest("[data-set-status]");
      if (statusBtn) {
        const exId = statusBtn.getAttribute("data-status-ex-id") || "";
        const nextSt = statusBtn.getAttribute("data-set-status") || "none";
        setExerciseStatus(exId, nextSt, { anchorEl: statusBtn });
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
        if (key === "figuresKeepColor" && state.exportPreviewMode === "pdf") {
          refreshExportPreview();
        }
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
          state.figuresKeepColor = true;
          state.figuresKeepBrightness = false;
        }
        applyComfort();
        savePrefs();
      });
    }

    let readerPreviewLoaderTimer = null;
    function showReaderPreviewLoader(label, autoHideAfterMs = 260) {
      if (!el.readerPreviewLoader) return;
      if (readerPreviewLoaderTimer) {
        window.clearTimeout(readerPreviewLoaderTimer);
        readerPreviewLoaderTimer = null;
      }
      if (el.readerPreviewLoaderText && label) {
        el.readerPreviewLoaderText.textContent = label;
      }
      el.readerPreviewLoader.hidden = false;
      if (autoHideAfterMs > 0) {
        readerPreviewLoaderTimer = window.setTimeout(() => {
          readerPreviewLoaderTimer = null;
          el.readerPreviewLoader.hidden = true;
        }, autoHideAfterMs);
      }
    }

    function setPdfMode(enabled) {
      const next = Boolean(enabled);
      showReaderPreviewLoader(next ? "Préparation de l’aperçu PDF Starmath…" : "Retour au lecteur Starmath…", 280);
      state.pdfMode = next;
      state.toolbarExportMenuOpen = false;
      state.searchTipsOpen = false;
      if (!state.pdfMode) {
        state.pdfSettingsOpen = false;
        state.pdfPrintMenuOpen = false;
      }
      closeMobileSidebar();
      window.requestAnimationFrame(() => {
        syncLanguageAndPdfControls();
        renderResults();
        window.scrollTo({ top: 0, behavior: "auto" });
      });
    }

    for (const btn of el.langButtons) {
      btn.addEventListener("click", () => {
        state.langMode = btn.getAttribute("data-lang");
        safeStorageSet(STORAGE_KEY_LANG, state.langMode);
        scheduleDiskPrefsSave();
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

    if (el.optHideBorders) {
      el.optHideBorders.addEventListener("change", () => {
        state.hideBorders = el.optHideBorders.checked;
        savePrefs();
        applyComfort();
        syncLanguageAndPdfControls();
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
        state.pdfPrintColor = "palette";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    let resizeSyncRaf = 0;
    const scheduleReaderColumnsSync = () => {
      if (resizeSyncRaf) return;
      resizeSyncRaf = window.requestAnimationFrame(() => {
        resizeSyncRaf = 0;
        syncReaderColumnsLayout();
      });
    };

    window.addEventListener("resize", () => {
      syncAllOpenPopovers();
      scheduleReaderColumnsSync();
    }, { passive: true });
    if (typeof ResizeObserver === "function" && (el.mainContent || document.querySelector(".main-content"))) {
      const roTarget = el.mainContent || document.querySelector(".main-content");
      let lastRoW = -1;
      const readerRo = new ResizeObserver((entries) => {
        const entry = entries && entries[0];
        const nextW = entry && entry.contentRect ? Math.round(entry.contentRect.width) : (roTarget.clientWidth || 0);
        if (nextW === lastRoW) return;
        lastRoW = nextW;
        scheduleReaderColumnsSync();
      });
      readerRo.observe(roTarget);
    }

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
        state.showSolutions = !state.showSolutions;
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
        const parsed = Number.parseInt(btn.getAttribute("data-pdf-col"), 10);
        state.pdfColumns = parsed === 3 ? 3 : parsed === 2 ? 2 : 1;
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
        state.pdfPrintColor = "palette";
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
        const nextColor = btn.getAttribute("data-print-color") === "palette" ? "palette" : "bw";
        state.pdfPrintColor = nextColor;
        if (nextColor === "palette" && state.pdfPalette === "print-classic") {
          state.pdfPalette = "classic";
        }
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    for (const btn of el.pdfPrintHintsButtons) {
      btn.addEventListener("click", () => {
        state.showHints = btn.getAttribute("data-print-hints") === "show";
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
      const { records: filtered, collection } = getExportScope();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }

      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : null;
      if (btn) btn.disabled = true;

      try {
        const payload = collection
          ? JSON.stringify(
              {
                title: collection.name,
                type: "miter-collection",
                exported_at: new Date().toISOString(),
                collection: {
                  id: collection.id,
                  name: collection.name,
                  created_at: collection.created_at,
                  exercise_ids: [...collection.exercise_ids],
                },
                exercises: filtered.map((rec) => rec.raw),
              },
              null,
              2
            )
          : JSON.stringify(
              filtered.map((rec) => rec.raw),
              null,
              2
            );
        const baseName = getExportFileBaseName(collection);
        const suffix = !collection && hasActiveFilters() ? "-filtered" : "";
        const fileName = `${baseName}${suffix}.json`;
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
        paperSubtle: [239, 236, 228],
        ink: [28, 29, 32],
        inkSecondary: [67, 69, 74],
        inkMuted: [112, 110, 103],
        rule: [220, 215, 204],
        ruleStrong: [35, 34, 31],
        accent: [139, 45, 38],
        accentSoft: [242, 231, 227],
        solBg: [239, 236, 228],
        solBorder: [214, 209, 198],
        solHeading: [112, 110, 103],
        hintBg: [246, 241, 226],
        hintBorder: [214, 201, 168],
        hintAccent: [130, 84, 18],
        bw: false,
      },
      mineral: {
        paper: [242, 244, 247],
        paperSubtle: [229, 233, 239],
        ink: [21, 29, 38],
        inkSecondary: [52, 64, 79],
        inkMuted: [96, 109, 126],
        rule: [203, 210, 220],
        ruleStrong: [25, 37, 52],
        accent: [29, 79, 138],
        accentSoft: [221, 232, 246],
        solBg: [229, 233, 239],
        solBorder: [195, 204, 216],
        solHeading: [96, 109, 126],
        hintBg: [241, 242, 235],
        hintBorder: [205, 208, 188],
        hintAccent: [118, 82, 22],
        bw: false,
      },
      linen: {
        paper: [242, 245, 242],
        paperSubtle: [228, 234, 229],
        ink: [22, 33, 29],
        inkSecondary: [53, 70, 63],
        inkMuted: [93, 111, 103],
        rule: [200, 211, 203],
        ruleStrong: [26, 44, 36],
        accent: [28, 101, 77],
        accentSoft: [221, 237, 230],
        solBg: [228, 234, 229],
        solBorder: [193, 206, 196],
        solHeading: [93, 111, 103],
        hintBg: [241, 240, 228],
        hintBorder: [206, 201, 174],
        hintAccent: [116, 86, 24],
        bw: false,
      },
      vellum: {
        paper: [246, 242, 234],
        paperSubtle: [235, 228, 214],
        ink: [35, 28, 21],
        inkSecondary: [77, 64, 52],
        inkMuted: [120, 105, 90],
        rule: [214, 203, 185],
        ruleStrong: [50, 38, 26],
        accent: [122, 63, 26],
        accentSoft: [235, 219, 206],
        solBg: [235, 228, 214],
        solBorder: [208, 196, 176],
        solHeading: [120, 105, 90],
        hintBg: [239, 228, 202],
        hintBorder: [206, 186, 146],
        hintAccent: [128, 72, 18],
        bw: false,
      },
      blueprint: {
        paper: [239, 243, 247],
        paperSubtle: [225, 232, 239],
        ink: [15, 26, 42],
        inkSecondary: [45, 63, 85],
        inkMuted: [89, 108, 130],
        rule: [196, 207, 220],
        ruleStrong: [16, 37, 63],
        accent: [12, 100, 155],
        accentSoft: [212, 231, 243],
        solBg: [225, 232, 239],
        solBorder: [188, 201, 216],
        solHeading: [89, 108, 130],
        hintBg: [238, 239, 230],
        hintBorder: [198, 203, 178],
        hintAccent: [126, 82, 20],
        bw: false,
      },
      obsidian: {
        paper: [17, 19, 23],
        paperSubtle: [25, 28, 34],
        ink: [232, 234, 238],
        inkSecondary: [188, 194, 204],
        inkMuted: [132, 141, 155],
        rule: [38, 43, 51],
        ruleStrong: [216, 220, 226],
        accent: [217, 155, 61],
        accentSoft: [44, 34, 20],
        solBg: [25, 28, 34],
        solBorder: [36, 41, 49],
        solHeading: [132, 141, 155],
        hintBg: [25, 28, 34],
        hintBorder: [58, 52, 38],
        hintAccent: [230, 184, 104],
        bw: false,
        dark: true,
      },
    };

    const __miterPdfFontBytesCache = new Map();

    // PDF libraries are large: load them only on first PDF generation.
    const pdfScriptPromises = new Map();
    function loadPdfScript(src) {
      if (!pdfScriptPromises.has(src)) {
        pdfScriptPromises.set(src, new Promise((resolve) => {
          const tag = document.createElement("script");
          tag.src = src;
          tag.onload = resolve;
          tag.onerror = () => {
            pdfScriptPromises.delete(src); // allow a retry
            tag.remove();
            resolve();
          };
          document.head.appendChild(tag);
        }));
      }
      return pdfScriptPromises.get(src);
    }

    async function generateCustomPdf(data, config = {}) {
      if (!window.PDFLib) await loadPdfScript("./public/assets/pdf/pdf-lib.min.js");
      if (!window.fontkit) await loadPdfScript("./public/assets/pdf/fontkit.umd.min.js");
      const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const PDFLib = (data && data.PDFLib) || (typeof window !== "undefined" ? window.PDFLib : null) || (typeof globalThis !== "undefined" ? globalThis.PDFLib : null);
      const fontkitLib = (data && data.fontkit) || (typeof window !== "undefined" ? window.fontkit : null) || (typeof globalThis !== "undefined" ? globalThis.fontkit : null);
      if (!PDFLib || typeof PDFLib.PDFDocument !== "function") {
        return { ok: false, error: "PDFLib is not loaded" };
      }
      if (!fontkitLib) {
        return { ok: false, error: "fontkit is not loaded" };
      }

      const MM_TO_PT = 2.83464567;
      const PT_TO_MM = 1 / MM_TO_PT;
      const { PDFDocument, PDFName, PDFArray, PDFString, StandardFonts, rgb, LineCapStyle } = PDFLib;

      const records = Array.isArray(data && data.records) ? data.records : [];
      if (records.length === 0) {
        return { ok: false, error: "empty" };
      }

      const rawTheorems = data && data.theoremsById;
      const theoremsMap =
        rawTheorems instanceof Map
          ? rawTheorems
          : new Map(isPlainObject(rawTheorems) ? Object.entries(rawTheorems) : []);

      const cfg = {
        pageSize: config.pageSize === "letter" ? "letter" : "a4",
        margins: config.margins === "compact" || config.margins === "wide" ? config.margins : "standard",
        printColor: config.printColor === "palette" ? "palette" : "bw",
        palette: typeof config.palette === "string" ? config.palette : "classic",
        columns: config.columns === 3 ? 3 : config.columns === 2 ? 2 : 1,
        langMode: config.langMode === "fr" || config.langMode === "both" ? config.langMode : "en",
        blockOrder: config.blockOrder === "solution-first" ? "solution-first" : "hint-first",
        langOrder: config.langOrder === "fr-en" ? "fr-en" : "en-fr",
        separateLangBlocks: config.separateLangBlocks === true,
        showStatementTranslations: config.showStatementTranslations !== false,
        showSolutionTranslations: config.showSolutionTranslations !== false,
        showOriginLabels: config.showOriginLabels !== false,
        bodyFont: ["serif", "sans", "editorial", "mono"].includes(config.bodyFont) ? config.bodyFont : "serif",
        mathFont: ["katex", "match", "serif", "sans", "mono"].includes(config.mathFont) ? config.mathFont : "katex",
        fontSize: Math.min(13.5, Math.max(8, Number(config.fontSize) || 10)),
        fontScale: Math.min(125, Math.max(75, Number(config.fontScale) || 100)),
        lineHeight: config.lineHeight === "compact" || config.lineHeight === "relaxed" ? config.lineHeight : "normal",
        exGap: config.exGap === "tight" || config.exGap === "spacious" ? config.exGap : "normal",
        figureAlign: ["left", "center", "right", "float"].includes(config.figureAlign) ? config.figureAlign : "center",
        figureSize: config.figureSize === "small" || config.figureSize === "full" ? config.figureSize : "medium",
        figureFit: config.figureFit === "cover" ? "cover" : "contain",
        figureBorder: config.figureBorder !== false,
        figureCaptions: config.figureCaptions !== false,
        figuresKeepColor: config.figuresKeepColor !== false,
        showHeader: config.showHeader !== false,
        showFooter: config.showFooter !== false,
        showPageNumbers: config.showPageNumbers !== false,
        showToc: config.showToc !== false,
        showSolutions: config.showSolutions !== false,
        showHints: config.showHints !== false,
        showMeta: config.showMeta !== false,
        customBgColor: typeof config.customBgColor === "string" ? config.customBgColor.trim() : "",
        customTextColor: typeof config.customTextColor === "string" ? config.customTextColor.trim() : "",
        customAccentColor: typeof config.customAccentColor === "string" ? config.customAccentColor.trim() : "",
        customCardBg: typeof config.customCardBg === "string" ? config.customCardBg.trim() : "",
        customBorderColor: typeof config.customBorderColor === "string" ? config.customBorderColor.trim() : "",
        customLisiereColor: typeof config.customLisiereColor === "string" ? config.customLisiereColor.trim() : "",
        marginTopMm: Number.isFinite(Number(config.marginTopMm)) ? Math.min(30, Math.max(5, Number(config.marginTopMm))) : null,
        marginRightMm: Number.isFinite(Number(config.marginRightMm)) ? Math.min(30, Math.max(5, Number(config.marginRightMm))) : null,
        marginBottomMm: Number.isFinite(Number(config.marginBottomMm)) ? Math.min(30, Math.max(5, Number(config.marginBottomMm))) : null,
        marginLeftMm: Number.isFinite(Number(config.marginLeftMm)) ? Math.min(30, Math.max(5, Number(config.marginLeftMm))) : null,
        cardPaddingMm: Number.isFinite(Number(config.cardPaddingMm)) ? Math.min(8, Math.max(0.5, Number(config.cardPaddingMm))) : 2.5,
        blockMarginMm: Number.isFinite(Number(config.blockMarginMm)) ? Math.min(8, Math.max(0, Number(config.blockMarginMm))) : 2.5,
        solutionMarginMm: Number.isFinite(Number(config.solutionMarginMm)) ? Math.min(12, Math.max(0, Number(config.solutionMarginMm))) : 2.5,
        colGapMm: Number.isFinite(Number(config.colGapMm)) ? Math.min(14, Math.max(2, Number(config.colGapMm))) : null,
        borderWidthMm: Number.isFinite(Number(config.borderWidthMm)) ? Math.min(0.9, Math.max(0, Number(config.borderWidthMm))) : 0.2,
        lisiereWidthMm: Number.isFinite(Number(config.lisiereWidthMm)) ? Math.min(2.5, Math.max(0.2, Number(config.lisiereWidthMm))) : 0.7,
        normalBorder: config.normalBorder !== undefined ? config.normalBorder !== false : config.hideBorders !== true,
        lisiere: config.lisiere !== false,
        hideBorders: config.hideBorders === true,
        headerAlign: config.headerAlign === "center" || config.headerAlign === "right" ? config.headerAlign : "left",
        subqStyle: ["plain", "indented", "boxed", "lisiere"].includes(config.subqStyle) ? config.subqStyle : "plain",
        subqLabels: ["default", "alpha", "numeric", "roman", "pill"].includes(config.subqLabels) ? config.subqLabels : "default",
        subqGapMm: Number.isFinite(Number(config.subqGapMm)) ? Math.min(6, Math.max(0.5, Number(config.subqGapMm))) : 1.8,
        shadow: ["none", "soft", "hard", "accent"].includes(config.shadow) ? config.shadow : "none",
        effect: ["none", "top-bar", "double-frame", "tinted-head"].includes(config.effect) ? config.effect : "none",
        groupBy: ["chapter", "provenance", "chapter_provenance", "none"].includes(config.groupBy) ? config.groupBy : "chapter",
        showProvSubtitles: config.showProvSubtitles === true,
        metaOrder: normalizeExportMetaOrder(config.metaOrder, ["title", "provenance", "difficulty", "id", "chapter", "origin"]),
        metaVisible: normalizeExportMetaVisible(config.metaVisible),
      };
      const noBorders = !cfg.normalBorder || cfg.borderWidthMm <= 0;
      const showLisiere = cfg.lisiere !== false;

      const isLetter = cfg.pageSize === "letter";
      const pageWPt = isLetter ? 612 : 595.28;
      const pageHPt = isLetter ? 792 : 841.89;
      const pageWMm = pageWPt * PT_TO_MM;
      const pageHMm = pageHPt * PT_TO_MM;
      const [presetTop, presetRight, presetBottom, presetLeft] =
        cfg.margins === "compact"
          ? [8, 9, 11, 9]
          : cfg.margins === "wide"
            ? [17, 18, 19, 18]
            : [12, 13, 15, 13];
      const mTop = cfg.marginTopMm !== null ? cfg.marginTopMm : presetTop;
      const mRight = cfg.marginRightMm !== null ? cfg.marginRightMm : presetRight;
      const mBottom = cfg.marginBottomMm !== null ? cfg.marginBottomMm : presetBottom;
      const mLeft = cfg.marginLeftMm !== null ? cfg.marginLeftMm : presetLeft;
      const contentW = pageWMm - mLeft - mRight;
      const contentBottom = pageHMm - mBottom;
      const contentH = contentBottom - mTop;

      const parseHexRgb = (hex) => {
        const m = String(hex || "").trim().match(/^#([0-9a-f]{6})$/i);
        if (!m) return null;
        const n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      };
      const effectivePalette =
        cfg.printColor === "bw" || cfg.palette === "print-classic" ? "print-classic" : cfg.palette;
      const basePal = PDF_PALETTES[effectivePalette] || PDF_PALETTES.classic;
      const pal = { ...basePal };
      const customBgRgb = parseHexRgb(cfg.customBgColor);
      const customTextRgb = parseHexRgb(cfg.customTextColor);
      const customAccentRgb = parseHexRgb(cfg.customAccentColor);
      const customCardBgRgb = parseHexRgb(cfg.customCardBg);
      const customBorderRgb = parseHexRgb(cfg.customBorderColor);
      const customLisiereRgb = parseHexRgb(cfg.customLisiereColor);
      if (customBgRgb) pal.paper = customBgRgb;
      if (customTextRgb) {
        pal.ink = customTextRgb;
        pal.inkSecondary = customTextRgb;
      }
      if (customAccentRgb) {
        pal.accent = customAccentRgb;
        pal.solHeading = customAccentRgb;
        const basePaper = pal.paper || [255, 255, 255];
        pal.accentSoft = [
          Math.round(basePaper[0] * 0.9 + customAccentRgb[0] * 0.1),
          Math.round(basePaper[1] * 0.9 + customAccentRgb[1] * 0.1),
          Math.round(basePaper[2] * 0.9 + customAccentRgb[2] * 0.1),
        ];
      }
      if (customCardBgRgb) {
        pal.solBg = customCardBgRgb;
        pal.hintBg = customCardBgRgb;
        pal.tocBg = customCardBgRgb;
        pal.paperSubtle = customCardBgRgb;
      }
      if (customBorderRgb) {
        pal.rule = customBorderRgb;
        pal.ruleStrong = customBorderRgb;
        pal.solBorder = customBorderRgb;
        pal.hintBorder = customBorderRgb;
      }
      const lisiereHintRgb = customLisiereRgb || pal.hintAccent;
      const lisiereSolRgb = customLisiereRgb || pal.solHeading;
      const isBw =
        Boolean(pal.bw) &&
        !customBgRgb &&
        !customTextRgb &&
        !customAccentRgb &&
        !customCardBgRgb &&
        !customBorderRgb &&
        !customLisiereRgb;

      const toRgb = (arr) => rgb((arr[0] || 0) / 255, (arr[1] || 0) / 255, (arr[2] || 0) / 255);
      const yBasePt = (yMm) => pageHPt - yMm * MM_TO_PT;
      const yRectPt = (yTopMm, hMm) => pageHPt - (yTopMm + hMm) * MM_TO_PT;

      const pdfDoc = await PDFDocument.create();
      pdfDoc.registerFontkit(fontkitLib);
      pdfDoc.setTitle((data && data.title) || "Starmath — Mathematics Exercises");
      pdfDoc.setCreator("Starmath");

      // 1. Load & embed TTF fonts via @pdf-lib/fontkit with per-codepoint fallback
      const providedFonts = (data && data.fontBytes) || null;
      const basePrefixes = [];
      if (data && typeof data.fontBaseUrl === "string" && data.fontBaseUrl) {
        basePrefixes.push(data.fontBaseUrl.replace(/\/$/, ""));
      }
      if (typeof window !== "undefined" && window.location) {
        const hrefBase = window.location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
        basePrefixes.push(`${hrefBase}public/assets/fonts`, `${hrefBase}assets/fonts`);
      }
      basePrefixes.push("./public/assets/fonts", "./assets/fonts");

      const loadFontBytes = async (fileName) => {
        if (providedFonts && providedFonts[fileName]) return providedFonts[fileName];
        if (__miterPdfFontBytesCache.has(fileName)) return __miterPdfFontBytesCache.get(fileName);
        for (const pfx of basePrefixes) {
          try {
            const res = await fetch(`${pfx}/${fileName}`);
            if (res && res.ok) {
              const u8 = new Uint8Array(await res.arrayBuffer());
              __miterPdfFontBytesCache.set(fileName, u8);
              return u8;
            }
          } catch (_e) {}
        }
        return null;
      };

      const embeddedFontMap = new Map();
      const getEmbeddedFont = async (fileName, stdFallback) => {
        if (embeddedFontMap.has(fileName)) return embeddedFontMap.get(fileName);
        const bytes = await loadFontBytes(fileName);
        let fontObj = null;
        if (bytes) {
          try {
            fontObj = await pdfDoc.embedFont(bytes, { subset: true });
          } catch (_err) {
            fontObj = await pdfDoc.embedFont(bytes);
          }
        } else {
          fontObj = await pdfDoc.embedFont(stdFallback || StandardFonts.Helvetica);
        }
        embeddedFontMap.set(fileName, fontObj);
        return fontObj;
      };

      const bodyFiles =
        cfg.bodyFont === "sans"
          ? { reg: "LiberationSans-Regular.ttf", bold: "LiberationSans-Bold.ttf", italic: "LiberationSerif-Italic.ttf", uiReg: "LiberationSans-Regular.ttf", uiBold: "LiberationSans-Bold.ttf" }
          : cfg.bodyFont === "mono"
            ? { reg: "JetBrainsMono-Regular.ttf", bold: "JetBrainsMono-SemiBold.ttf", italic: "DejaVuSansMono.ttf", uiReg: "JetBrainsMono-Regular.ttf", uiBold: "JetBrainsMono-SemiBold.ttf" }
            : cfg.bodyFont === "editorial"
              ? { reg: "LiberationSerif-Regular.ttf", bold: "LiberationSerif-Bold.ttf", italic: "LiberationSerif-Italic.ttf", uiReg: "LiberationSans-Regular.ttf", uiBold: "LiberationSans-Bold.ttf" }
              : { reg: "DejaVuSerif.ttf", bold: "DejaVuSerif-Bold.ttf", italic: "LiberationSerif-Italic.ttf", uiReg: "LiberationSans-Regular.ttf", uiBold: "LiberationSans-Bold.ttf" };

      const mathKey = cfg.mathFont === "match" ? cfg.bodyFont : cfg.mathFont;
      const mathFiles =
        mathKey === "sans"
          ? { reg: "LiberationSans-Regular.ttf", bold: "LiberationSans-Bold.ttf" }
          : mathKey === "mono"
            ? { reg: "DejaVuSansMono.ttf", bold: "DejaVuSansMono-Bold.ttf" }
            : mathKey === "editorial"
              ? { reg: "LiberationSerif-Regular.ttf", bold: "LiberationSerif-Bold.ttf" }
              : { reg: "DejaVuSerif.ttf", bold: "DejaVuSerif-Bold.ttf" };

      const [
        bodyReg,
        bodyBold,
        bodyItalic,
        uiReg,
        uiBold,
        monoReg,
        monoBold,
        mathReg,
        mathBold,
        symReg,
        symBold,
      ] = await Promise.all([
        getEmbeddedFont(bodyFiles.reg, StandardFonts.TimesRoman),
        getEmbeddedFont(bodyFiles.bold, StandardFonts.TimesRomanBold),
        getEmbeddedFont(bodyFiles.italic, StandardFonts.TimesRomanItalic),
        getEmbeddedFont(bodyFiles.uiReg, StandardFonts.Helvetica),
        getEmbeddedFont(bodyFiles.uiBold, StandardFonts.HelveticaBold),
        getEmbeddedFont("JetBrainsMono-Regular.ttf", StandardFonts.Courier),
        getEmbeddedFont("JetBrainsMono-SemiBold.ttf", StandardFonts.CourierBold),
        getEmbeddedFont(mathFiles.reg, StandardFonts.TimesRoman),
        getEmbeddedFont(mathFiles.bold, StandardFonts.TimesRomanBold),
        getEmbeddedFont("DejaVuSans.ttf", StandardFonts.Helvetica),
        getEmbeddedFont("DejaVuSans-Bold.ttf", StandardFonts.HelveticaBold),
      ]);

      const FONTS = { bodyReg, bodyBold, bodyItalic, uiReg, uiBold, monoReg, monoBold, mathReg, mathBold, symReg, symBold };
      const isBoldFont = (f) => f === bodyBold || f === uiBold || f === monoBold || f === mathBold || f === symBold;

      const hasGlyph = (fontObj, ch) => {
        if (!ch) return false;
        const cp = ch.codePointAt(0);
        if (cp === undefined || cp === 0xfe0e || cp === 0xfe0f || cp === 0x200b) return false;
        const fk = fontObj && fontObj.embedder && fontObj.embedder.font;
        if (fk && typeof fk.hasGlyphForCodePoint === "function") {
          return fk.hasGlyphForCodePoint(cp);
        }
        return cp >= 32 && cp <= 255;
      };

      const splitSafeRuns = (text, primaryFont) => {
        const clean = String(text ?? "").replace(/\r/g, "").replace(/\u00A0/g, " ");
        const fbFont = isBoldFont(primaryFont) ? symBold : symReg;
        const runs = [];
        let curFont = null;
        let buf = "";
        for (const rawCh of clean) {
          const ch = rawCh === "\u202F" || rawCh === "\u2009" ? " " : rawCh;
          let targetFont = null;
          if (hasGlyph(primaryFont, ch)) targetFont = primaryFont;
          else if (hasGlyph(fbFont, ch)) targetFont = fbFont;
          else if (hasGlyph(symReg, ch)) targetFont = symReg;
          else if (ch === "\u2212" && hasGlyph(primaryFont, "-")) {
            targetFont = primaryFont;
          } else {
            continue;
          }
          const outCh = targetFont === primaryFont && ch === "\u2212" && !hasGlyph(primaryFont, "\u2212") ? "-" : ch;
          if (curFont && targetFont !== curFont) {
            runs.push({ font: curFont, text: buf });
            buf = outCh;
          } else {
            buf += outCh;
          }
          curFont = targetFont;
        }
        if (buf && curFont) runs.push({ font: curFont, text: buf });
        return runs;
      };

      const measureMm = (text, fontObj, sizePt) => {
        let wPt = 0;
        for (const r of splitSafeRuns(text, fontObj)) {
          try {
            wPt += r.font.widthOfTextAtSize(r.text, sizePt);
          } catch (_e) {}
        }
        return wPt * PT_TO_MM;
      };

      const fitTextMm = (text, maxWMm, fontObj, sizePt) => {
        const s = String(text || "").replace(/\s+/g, " ").trim();
        if (!s || maxWMm <= 0) return "";
        if (measureMm(s, fontObj, sizePt) <= maxWMm) return s;
        const ell = "…";
        const ellW = measureMm(ell, fontObj, sizePt);
        if (ellW >= maxWMm) return "";
        let lo = 0;
        let hi = s.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (measureMm(s.slice(0, mid).trimEnd(), fontObj, sizePt) + ellW <= maxWMm) lo = mid;
          else hi = mid - 1;
        }
        return lo > 0 ? `${s.slice(0, lo).trimEnd()}${ell}` : "";
      };

      const wrapPlainLinesMm = (text, maxWMm, fontObj, sizePt, maxLines = 2) => {
        const s = String(text || "").replace(/\s+/g, " ").trim();
        if (!s || maxWMm <= 0) return [];
        const words = s.split(" ");
        const lines = [];
        let cur = "";
        for (let i = 0; i < words.length; i += 1) {
          const w = words[i];
          const test = cur ? `${cur} ${w}` : w;
          if (cur && measureMm(test, fontObj, sizePt) > maxWMm) {
            lines.push(cur);
            cur = w;
            if (lines.length === maxLines - 1) {
              const rest = [cur, ...words.slice(i + 1)].join(" ");
              lines.push(fitTextMm(rest, maxWMm, fontObj, sizePt));
              return lines.filter(Boolean);
            }
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(fitTextMm(cur, maxWMm, fontObj, sizePt));
        return lines.filter(Boolean);
      };

      const drawTextMm = (page, text, xMm, yBaseMm, fontObj, sizePt, colorArr, opts = {}) => {
        const runs = splitSafeRuns(text, fontObj);
        if (runs.length === 0) return;
        let totalW = 0;
        if (opts.align === "right" || opts.align === "center") {
          for (const r of runs) {
            totalW += r.font.widthOfTextAtSize(r.text, sizePt) * PT_TO_MM;
          }
        }
        let cursorX =
          opts.align === "right"
            ? xMm - totalW
            : opts.align === "center"
              ? xMm - totalW / 2
              : xMm;
        const yPt = yBasePt(yBaseMm);
        const col = toRgb(colorArr);
        for (const r of runs) {
          page.drawText(r.text, {
            x: cursorX * MM_TO_PT,
            y: yPt,
            size: sizePt,
            font: r.font,
            color: col,
          });
          cursorX += r.font.widthOfTextAtSize(r.text, sizePt) * PT_TO_MM;
        }
      };

      const fillRectMm = (page, xMm, yTopMm, wMm, hMm, fillArr, borderArr = null, borderWMm = 0.2) => {
        if (wMm <= 0 || hMm <= 0) return;
        const opt = {
          x: xMm * MM_TO_PT,
          y: yRectPt(yTopMm, hMm),
          width: wMm * MM_TO_PT,
          height: hMm * MM_TO_PT,
        };
        if (fillArr) opt.color = toRgb(fillArr);
        if (borderArr) {
          opt.borderColor = toRgb(borderArr);
          opt.borderWidth = borderWMm * MM_TO_PT;
        }
        page.drawRectangle(opt);
      };

      const drawLineMm = (page, x1Mm, y1Mm, x2Mm, y2Mm, colorArr, widthMm = 0.25) => {
        page.drawLine({
          start: { x: x1Mm * MM_TO_PT, y: yBasePt(y1Mm) },
          end: { x: x2Mm * MM_TO_PT, y: yBasePt(y2Mm) },
          thickness: widthMm * MM_TO_PT,
          color: toRgb(colorArr),
          lineCap: LineCapStyle.Butt,
        });
      };

      const drawShadowBoxMm = (page, xMm, yTopMm, wMm, hMm) => {
        if (cfg.shadow === "none" || wMm <= 0 || hMm <= 0) return;
        const basePaper = pal.paper || [255, 255, 255];
        if (cfg.shadow === "soft") {
          const outerCol = [
            Math.max(0, Math.round(basePaper[0] * 0.91)),
            Math.max(0, Math.round(basePaper[1] * 0.91)),
            Math.max(0, Math.round(basePaper[2] * 0.93)),
          ];
          const innerCol = [
            Math.max(0, Math.round(basePaper[0] * 0.82)),
            Math.max(0, Math.round(basePaper[1] * 0.82)),
            Math.max(0, Math.round(basePaper[2] * 0.85)),
          ];
          fillRectMm(page, xMm + 1.0, yTopMm + 1.1, wMm, hMm, outerCol, null, 0);
          fillRectMm(page, xMm + 0.5, yTopMm + 0.55, wMm, hMm, innerCol, null, 0);
        } else if (cfg.shadow === "hard") {
          fillRectMm(page, xMm + 1.05, yTopMm + 1.05, wMm, hMm, pal.ruleStrong || pal.inkMuted, null, 0);
        } else if (cfg.shadow === "accent") {
          fillRectMm(page, xMm + 1.0, yTopMm + 1.0, wMm, hMm, pal.accent, null, 0);
        }
      };

      const drawEffectDecorMm = (page, xMm, yTopMm, wMm, hMm) => {
        if (cfg.effect === "top-bar" && wMm > 0) {
          const barH = 0.85;
          drawLineMm(page, xMm, yTopMm + barH / 2, xMm + wMm, yTopMm + barH / 2, pal.accent, barH);
        } else if (cfg.effect === "double-frame" && wMm > 2.2 && hMm > 2.2) {
          fillRectMm(page, xMm + 0.85, yTopMm + 0.85, wMm - 1.7, hMm - 1.7, null, pal.accent, 0.16);
        }
      };

      const drawDashedMm = (page, x1Mm, yMm, x2Mm, colorArr, widthMm = 0.18, dashMm = 1.2, gapMm = 1.0) => {
        for (let x = x1Mm; x < x2Mm; x += dashMm + gapMm) {
          drawLineMm(page, x, yMm, Math.min(x + dashMm, x2Mm), yMm, colorArr, widthMm);
        }
      };

      // 2. Page list + helper to allocate & paint pages cleanly
      const pages = [];
      const addPage = () => {
        const pg = pdfDoc.addPage([pageWPt, pageHPt]);
        if (pal.paper[0] !== 255 || pal.paper[1] !== 255 || pal.paper[2] !== 255) {
          pg.drawRectangle({ x: 0, y: 0, width: pageWPt, height: pageHPt, color: toRgb(pal.paper) });
        }
        pages.push(pg);
        return pg;
      };
      addPage();

      // 3. Offscreen <canvas> 300 DPI image pipeline via createImageBitmap(blob, { imageOrientation: "from-image" })
      const figureEmbedCache = new Map();
      const srcToBlob = async (src) => {
        if (!src || typeof src !== "string") return null;
        if (src.startsWith("data:")) {
          const comma = src.indexOf(",");
          if (comma === -1) return null;
          const meta = src.slice(5, comma);
          const payload = src.slice(comma + 1);
          const mime = meta.split(";")[0] || "image/png";
          if (/;base64/i.test(meta)) {
            const bin = atob(payload);
            const u8 = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
            return new Blob([u8], { type: mime });
          }
          return new Blob([decodeURIComponent(payload)], { type: mime });
        }
        try {
          const res = await fetch(src);
          return res && res.ok ? await res.blob() : null;
        } catch (_e) {
          return null;
        }
      };

      const canvasToBytes = async (canvas, mime, quality) => {
        if (typeof canvas.convertToBlob === "function") {
          const b = await canvas.convertToBlob({ type: mime, quality });
          return new Uint8Array(await b.arrayBuffer());
        }
        if (typeof canvas.toBlob === "function") {
          const b = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
          if (b) return new Uint8Array(await b.arrayBuffer());
        }
        const dUrl = canvas.toDataURL(mime, quality);
        const raw = atob(dUrl.split(",")[1] || "");
        const u8 = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i += 1) u8[i] = raw.charCodeAt(i);
        return u8;
      };

      const createCanvas = (w, h) => {
        if (typeof document !== "undefined" && typeof document.createElement === "function") {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          return c;
        }
        if (typeof OffscreenCanvas !== "undefined") {
          return new OffscreenCanvas(w, h);
        }
        return null;
      };

      const prepareFigure = async (fig, maxWMm, maxHMm) => {
        const src = fig && typeof fig.data_uri === "string" ? fig.data_uri : "";
        if (!src) return null;
        const doGray = !cfg.figuresKeepColor && isBw;
        const cacheKey = `${src}|${maxWMm.toFixed(1)}|${maxHMm.toFixed(1)}|${cfg.figureFit}|${doGray ? 1 : 0}`;
        if (figureEmbedCache.has(cacheKey)) return figureEmbedCache.get(cacheKey);

        const blob = await srcToBlob(src);
        if (!blob || typeof createImageBitmap !== "function") return null;
        let bitmap = null;
        try {
          bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
          const natW = bitmap.width || 1;
          const natH = bitmap.height || 1;
          const natRatio = natW / natH;

          let drawWMm = maxWMm;
          let drawHMm = maxHMm;
          if (cfg.figureFit === "cover") {
            drawWMm = maxWMm;
            drawHMm = Math.min(maxHMm, Math.max(18, maxWMm * 0.62));
          } else {
            drawWMm = maxWMm;
            drawHMm = drawWMm / natRatio;
            if (drawHMm > maxHMm) {
              drawHMm = maxHMm;
              drawWMm = drawHMm * natRatio;
            }
          }

          const DPI = 300;
          const MAX_PX = 2400;
          let cw = Math.max(16, Math.round((drawWMm / 25.4) * DPI));
          let ch = Math.max(16, Math.round((drawHMm / 25.4) * DPI));
          if (cw > MAX_PX || ch > MAX_PX) {
            const down = Math.min(MAX_PX / cw, MAX_PX / ch);
            cw = Math.max(16, Math.round(cw * down));
            ch = Math.max(16, Math.round(ch * down));
          }

          const canvas = createCanvas(cw, ch);
          if (!canvas) return null;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return null;

          const scale = cfg.figureFit === "cover" ? Math.max(cw / natW, ch / natH) : Math.min(cw / natW, ch / natH);
          const sw = natW * scale;
          const sh = natH * scale;
          const dx = (cw - sw) / 2;
          const dy = (ch - sh) / 2;
          ctx.clearRect(0, 0, cw, ch);
          ctx.drawImage(bitmap, dx, dy, sw, sh);

          let hasAlpha = false;
          try {
            const imgData = ctx.getImageData(0, 0, cw, ch);
            const px = imgData.data;
            for (let i = 0; i < px.length; i += 4) {
              if (px[i + 3] < 252) hasAlpha = true;
              if (doGray) {
                const lum = Math.round(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
                px[i] = lum;
                px[i + 1] = lum;
                px[i + 2] = lum;
              }
            }
            if (doGray) ctx.putImageData(imgData, 0, 0);
          } catch (_e) {}

          const embedded = hasAlpha
            ? await pdfDoc.embedPng(await canvasToBytes(canvas, "image/png", 1))
            : await pdfDoc.embedJpg(await canvasToBytes(canvas, "image/jpeg", 0.92));

          const res = { image: embedded, drawWMm, drawHMm };
          figureEmbedCache.set(cacheKey, res);
          return res;
        } catch (_err) {
          return null;
        } finally {
          if (bitmap && typeof bitmap.close === "function") bitmap.close();
        }
      };

      // 4. LaTeX Math AST & Vector Box Engine
      const SYM_MAP = {
        alpha: "\u03B1", beta: "\u03B2", gamma: "\u03B3", delta: "\u03B4", epsilon: "\u03B5", varepsilon: "\u03B5",
        zeta: "\u03B6", eta: "\u03B7", theta: "\u03B8", vartheta: "\u03D1", iota: "\u03B9", kappa: "\u03BA",
        lambda: "\u03BB", mu: "\u03BC", nu: "\u03BD", xi: "\u03BE", pi: "\u03C0", varpi: "\u03D6",
        rho: "\u03C1", sigma: "\u03C3", varsigma: "\u03C2", tau: "\u03C4", upsilon: "\u03C5", phi: "\u03C6",
        varphi: "\u03C6", chi: "\u03C7", psi: "\u03C8", omega: "\u03C9",
        Gamma: "\u0393", Delta: "\u0394", Theta: "\u0398", Lambda: "\u039B", Xi: "\u039E", Pi: "\u03A0",
        Sigma: "\u03A3", Upsilon: "\u03A5", Phi: "\u03A6", Psi: "\u03A8", Omega: "\u03A9",
        times: "\u00D7", cdot: "\u00B7", div: "\u00F7", pm: "\u00B1", mp: "\u2213", ast: "*", star: "\u22C6",
        circ: "\u2218", bullet: "\u2022", le: "\u2264", leq: "\u2264", leqslant: "\u2264", ge: "\u2265",
        geq: "\u2265", geqslant: "\u2265", ne: "\u2260", neq: "\u2260", equiv: "\u2261", approx: "\u2248",
        sim: "\u223C", simeq: "\u2243", cong: "\u2245", prop: "\u221D", propto: "\u221D", in: "\u2208",
        notin: "\u2209", ni: "\u220B", subset: "\u2282", subseteq: "\u2286", supset: "\u2283", supseteq: "\u2287",
        cup: "\u222A", cap: "\u2229", bigcup: "\u22C3", bigcap: "\u22C2", emptyset: "\u2205", varnothing: "\u2205",
        infty: "\u221E", forall: "\u2200", exists: "\u2203", nexists: "\u2204", neg: "\u00AC", lnot: "\u00AC",
        land: "\u2227", lor: "\u2228", wedge: "\u2227", vee: "\u2228", sum: "\u2211", prod: "\u220F",
        int: "\u222B", iint: "\u222C", oint: "\u222E", partial: "\u2202", nabla: "\u2207",
        to: "\u2192", rightarrow: "\u2192", leftarrow: "\u2190", leftrightarrow: "\u2194",
        Rightarrow: "\u21D2", Leftarrow: "\u21D0", Leftrightarrow: "\u21D4", iff: "\u21D4", implies: "\u21D2",
        mapsto: "\u21A6", ldots: "\u2026", dots: "\u2026", cdots: "\u22EF", vdots: "\u22EE", ddots: "\u22F1",
        angle: "\u2220", measuredangle: "\u2221", triangle: "\u25B3", perp: "\u22A5", parallel: "\u2225",
        deg: "\u00B0", degree: "\u00B0", prime: "\u2032", langle: "\u27E8", rangle: "\u27E9",
        lfloor: "\u230A", rfloor: "\u230B", lceil: "\u2308", rceil: "\u2309", mid: "|", setminus: "\\",
        quad: "  ", qquad: "    ", ",": " ", ";": " ", ":": " ", "!": "", " ": " ", "%": "%", "$": "$", "&": "&", "#": "#", "{": "{", "}": "}",
        NN: "\u2115", ZZ: "\u2124", QQ: "\u211A", RR: "\u211D", CC: "\u2102",
      };
      const BLACKBOARD_MAP = { N: "\u2115", Z: "\u2124", Q: "\u211A", R: "\u211D", C: "\u2102", P: "\u2119" };
      const NAMED_FUNCS = new Set(["sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "ln", "log", "exp", "lim", "limsup", "liminf", "sup", "inf", "max", "min", "arg", "det", "deg", "dim", "ker", "gcd", "lcm", "mod", "bmod", "pmod", "card", "pgcd", "ppcm"]);

      const parseTex = (rawSrc) => {
        const s = String(rawSrc || "").trim();
        let pos = 0;
        const skipWs = () => { while (pos < s.length && /\s/.test(s[pos])) pos += 1; };
        const readGroupOrAtom = () => {
          skipWs();
          if (pos >= s.length) return [];
          if (s[pos] === "{") {
            pos += 1;
            const inner = parseSeq("}");
            if (s[pos] === "}") pos += 1;
            return inner;
          }
          const atom = parseAtom();
          return atom ? [atom] : [];
        };
        const readBracedText = () => {
          skipWs();
          if (s[pos] !== "{") {
            const c = s[pos] || "";
            pos += 1;
            return c;
          }
          pos += 1;
          let depth = 1;
          let out = "";
          while (pos < s.length && depth > 0) {
            if (s[pos] === "{") depth += 1;
            else if (s[pos] === "}") { depth -= 1; if (depth === 0) { pos += 1; break; } }
            out += s[pos];
            pos += 1;
          }
          return out;
        };
        const parseAtom = () => {
          skipWs();
          if (pos >= s.length) return null;
          if (s[pos] === "{") {
            pos += 1;
            const inner = parseSeq("}");
            if (s[pos] === "}") pos += 1;
            return { k: "group", items: inner };
          }
          if (s[pos] === "\\") {
            pos += 1;
            if (pos >= s.length) return null;
            let cmd = "";
            if (/[a-zA-Z]/.test(s[pos])) {
              while (pos < s.length && /[a-zA-Z]/.test(s[pos])) { cmd += s[pos]; pos += 1; }
            } else {
              cmd = s[pos];
              pos += 1;
            }
            if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
              return { k: "frac", num: readGroupOrAtom(), den: readGroupOrAtom(), bar: true };
            }
            if (cmd === "binom") {
              return { k: "delim", l: "(", r: ")", body: [{ k: "frac", num: readGroupOrAtom(), den: readGroupOrAtom(), bar: false }] };
            }
            if (cmd === "sqrt") {
              skipWs();
              let idx = null;
              if (s[pos] === "[") {
                pos += 1;
                let buf = "";
                while (pos < s.length && s[pos] !== "]") { buf += s[pos]; pos += 1; }
                if (s[pos] === "]") pos += 1;
                idx = parseTex(buf);
              }
              return { k: "sqrt", idx, body: readGroupOrAtom() };
            }
            if (cmd === "vec" || cmd === "bar" || cmd === "overline" || cmd === "hat" || cmd === "widehat" || cmd === "tilde" || cmd === "underline") {
              return { k: "accent", style: cmd, body: readGroupOrAtom() };
            }
            if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname" || cmd === "textbf" || cmd === "mathbf") {
              const txt = readBracedText();
              return { k: "txt", v: txt, bold: cmd === "textbf" || cmd === "mathbf", roman: true };
            }
            if (cmd === "mathbb") {
              const txt = readBracedText();
              return { k: "txt", v: txt.split("").map((c) => BLACKBOARD_MAP[c] || c).join(""), roman: false };
            }
            if (cmd === "left") {
              skipWs();
              let l = s[pos] || "(";
              if (l === "\\") { pos += 1; let dc = ""; while (pos < s.length && /[a-zA-Z]/.test(s[pos])) { dc += s[pos]; pos += 1; } l = SYM_MAP[dc] || (dc === "{" ? "{" : ""); }
              else { pos += 1; }
              if (l === ".") l = "";
              const inner = parseSeq("\\right");
              let r = "";
              if (s.slice(pos, pos + 6) === "\\right") {
                pos += 6;
                skipWs();
                const ch = s[pos] || ")";
                if (ch === "\\") { pos += 1; let rc = ""; while (pos < s.length && /[a-zA-Z]/.test(s[pos])) { rc += s[pos]; pos += 1; } r = SYM_MAP[rc] || (rc === "}" ? "}" : ""); }
                else { r = ch === "." ? "" : ch; pos += 1; }
              }
              return { k: "delim", l, r, body: inner };
            }
            if (cmd === "begin") {
              const env = readBracedText().trim();
              const endTag = `\\end{${env}}`;
              const endIdx = s.indexOf(endTag, pos);
              const rawBody = endIdx !== -1 ? s.slice(pos, endIdx) : s.slice(pos);
              pos = endIdx !== -1 ? endIdx + endTag.length : s.length;
              const rows = rawBody.split(/\\\\/).map((row) => row.split("&").map((cell) => parseTex(cell)));
              return { k: "env", env, rows };
            }
            if (NAMED_FUNCS.has(cmd)) return { k: "txt", v: cmd, roman: true };
            if (Object.prototype.hasOwnProperty.call(SYM_MAP, cmd)) {
              const sym = SYM_MAP[cmd];
              return { k: "sym", v: sym };
            }
            return { k: "txt", v: cmd, roman: true };
          }
          const ch = s[pos];
          pos += 1;
          return { k: "sym", v: ch };
        };
        const parseSeq = (stopTok) => {
          const items = [];
          while (pos < s.length) {
            skipWs();
            if (stopTok === "}" && s[pos] === "}") break;
            if (stopTok === "\\right" && s.slice(pos, pos + 6) === "\\right") break;
            let base = parseAtom();
            if (!base) break;
            let sub = null;
            let sup = null;
            for (let t = 0; t < 2; t += 1) {
              skipWs();
              if (s[pos] === "_" && !sub) { pos += 1; sub = readGroupOrAtom(); }
              else if (s[pos] === "^" && !sup) { pos += 1; sup = readGroupOrAtom(); }
              else break;
            }
            if (sub || sup) base = { k: "script", base, sub, sup };
            items.push(base);
          }
          return items;
        };
        return parseSeq("");
      };

      const buildMathBox = (nodes, pt) => {
        const ascent = pt * PT_TO_MM * 0.78;
        const descent = pt * PT_TO_MM * 0.24;
        const makeRow = (arr, rowPt) => {
          const boxes = arr.map((n) => nodeBox(n, rowPt));
          const w = boxes.reduce((a, b) => a + b.w, 0);
          const a = boxes.reduce((acc, b) => Math.max(acc, b.a), rowPt * PT_TO_MM * 0.65);
          const d = boxes.reduce((acc, b) => Math.max(acc, b.d), rowPt * PT_TO_MM * 0.18);
          return {
            w, a, d,
            draw: (page, x, yBase, col) => {
              let cx = x;
              for (const b of boxes) {
                b.draw(page, cx, yBase, col);
                cx += b.w;
              }
            },
          };
        };
        const nodeBox = (node, curPt) => {
          if (!node) return { w: 0, a: 0, d: 0, draw: () => {} };
          if (node.k === "group") return makeRow(node.items, curPt);
          if (node.k === "txt") {
            const fnt = node.bold ? FONTS.mathBold : (node.roman ? FONTS.bodyReg : FONTS.mathReg);
            const txt = node.v || "";
            const w = measureMm(txt, fnt, curPt);
            return {
              w, a: curPt * PT_TO_MM * 0.76, d: curPt * PT_TO_MM * 0.22,
              draw: (page, x, yBase, col) => drawTextMm(page, txt, x, yBase, fnt, curPt, col),
            };
          }
          if (node.k === "sym") {
            const ch = node.v || "";
            const spaced = ["=", "<", ">", "\u2264", "\u2265", "\u2260", "\u2248", "\u2261", "\u2208", "\u2209", "\u2192", "\u21D2", "\u21D4", "+", "-"].includes(ch)
              ? ` ${ch} `
              : ch;
            const fnt = FONTS.mathReg;
            const w = measureMm(spaced, fnt, curPt);
            return {
              w, a: curPt * PT_TO_MM * 0.76, d: curPt * PT_TO_MM * 0.22,
              draw: (page, x, yBase, col) => drawTextMm(page, spaced, x, yBase, fnt, curPt, col),
            };
          }
          if (node.k === "frac") {
            const subPt = Math.max(5.5, curPt * 0.76);
            const nBox = makeRow(node.num, subPt);
            const dBox = makeRow(node.den, subPt);
            const padX = 0.7;
            const w = Math.max(nBox.w, dBox.w) + padX * 2;
            const axisOffset = curPt * PT_TO_MM * 0.28;
            const gap = 0.55;
            const a = axisOffset + gap + nBox.a + nBox.d;
            const d = Math.max(descent, -axisOffset + gap + dBox.a + dBox.d);
            return {
              w, a, d,
              draw: (page, x, yBase, col) => {
                const axisY = yBase - axisOffset;
                if (node.bar !== false) drawLineMm(page, x + 0.2, axisY, x + w - 0.2, axisY, col, 0.22);
                nBox.draw(page, x + (w - nBox.w) / 2, axisY - gap - nBox.d, col);
                dBox.draw(page, x + (w - dBox.w) / 2, axisY + gap + dBox.a, col);
              },
            };
          }
          if (node.k === "sqrt") {
            const bBox = makeRow(node.body, curPt);
            const iBox = node.idx ? makeRow(node.idx, Math.max(5, curPt * 0.62)) : null;
            const hookW = Math.max(1.8, (iBox ? iBox.w + 0.5 : 1.8));
            const w = hookW + bBox.w + 0.6;
            const topGap = 0.5;
            const a = bBox.a + topGap + 0.3;
            const d = bBox.d;
            return {
              w, a, d,
              draw: (page, x, yBase, col) => {
                const topY = yBase - bBox.a - topGap;
                const botY = yBase + bBox.d * 0.6;
                drawLineMm(page, x + hookW * 0.15, yBase - 0.2, x + hookW * 0.5, botY, col, 0.22);
                drawLineMm(page, x + hookW * 0.5, botY, x + hookW * 0.92, topY, col, 0.24);
                drawLineMm(page, x + hookW * 0.92, topY, x + w - 0.2, topY, col, 0.22);
                if (iBox) iBox.draw(page, x, topY + iBox.a * 0.7, col);
                bBox.draw(page, x + hookW + 0.2, yBase, col);
              },
            };
          }
          if (node.k === "accent") {
            const bBox = makeRow(node.body, curPt);
            return {
              w: Math.max(bBox.w, 1.5), a: bBox.a + 0.9, d: bBox.d,
              draw: (page, x, yBase, col) => {
                bBox.draw(page, x, yBase, col);
                const topY = yBase - bBox.a - 0.35;
                if (node.style === "underline") {
                  drawLineMm(page, x, yBase + 0.45, x + bBox.w, yBase + 0.45, col, 0.22);
                } else if (node.style === "vec") {
                  drawLineMm(page, x, topY, x + bBox.w, topY, col, 0.2);
                  drawLineMm(page, x + bBox.w - 0.6, topY - 0.3, x + bBox.w, topY, col, 0.2);
                  drawLineMm(page, x + bBox.w - 0.6, topY + 0.3, x + bBox.w, topY, col, 0.2);
                } else {
                  drawLineMm(page, x, topY, x + bBox.w, topY, col, 0.2);
                }
              },
            };
          }
          if (node.k === "delim") {
            const bBox = makeRow(node.body, curPt);
            const dw = curPt * PT_TO_MM * 0.42;
            const lw = node.l ? dw : 0;
            const rw = node.r ? dw : 0;
            return {
              w: lw + bBox.w + rw + 0.4, a: Math.max(ascent, bBox.a + 0.2), d: Math.max(descent, bBox.d + 0.2),
              draw: (page, x, yBase, col) => {
                const scPt = Math.max(curPt, ((bBox.a + bBox.d) * MM_TO_PT) * 0.92);
                if (node.l) drawTextMm(page, node.l, x, yBase + (bBox.d - descent) * 0.25, FONTS.mathReg, scPt, col);
                bBox.draw(page, x + lw + 0.2, yBase, col);
                if (node.r) drawTextMm(page, node.r, x + lw + 0.2 + bBox.w, yBase + (bBox.d - descent) * 0.25, FONTS.mathReg, scPt, col);
              },
            };
          }
          if (node.k === "script") {
            const bBox = nodeBox(node.base, curPt);
            const sPt = Math.max(5.2, curPt * 0.66);
            const subBox = node.sub ? makeRow(node.sub, sPt) : null;
            const supBox = node.sup ? makeRow(node.sup, sPt) : null;
            const sw = Math.max(subBox ? subBox.w : 0, supBox ? supBox.w : 0);
            const a = Math.max(bBox.a, supBox ? bBox.a * 0.55 + supBox.a + 0.3 : 0);
            const d = Math.max(bBox.d, subBox ? curPt * PT_TO_MM * 0.22 + subBox.d : 0);
            return {
              w: bBox.w + sw + (sw > 0 ? 0.2 : 0), a, d,
              draw: (page, x, yBase, col) => {
                bBox.draw(page, x, yBase, col);
                if (supBox) supBox.draw(page, x + bBox.w + 0.1, yBase - bBox.a * 0.55, col);
                if (subBox) subBox.draw(page, x + bBox.w + 0.1, yBase + curPt * PT_TO_MM * 0.26, col);
              },
            };
          }
          if (node.k === "env") {
            const rowPt = Math.max(6, curPt * 0.9);
            const rowBoxes = node.rows.map((r) => r.map((cell) => makeRow(cell, rowPt)));
            const colCount = Math.max(1, ...rowBoxes.map((r) => r.length));
            const colWidths = Array.from({ length: colCount }, (_, c) => Math.max(2, ...rowBoxes.map((r) => (r[c] ? r[c].w : 0))));
            const rowGap = 1.1;
            const colGap = 2.4;
            const innerW = colWidths.reduce((a, b) => a + b, 0) + colGap * Math.max(0, colCount - 1);
            const rowHeights = rowBoxes.map((r) => Math.max(rowPt * PT_TO_MM * 1.1, ...r.map((b) => b.a + b.d)));
            const totalH = rowHeights.reduce((a, b) => a + b, 0) + rowGap * Math.max(0, rowBoxes.length - 1);
            const hasLeftBrace = node.env === "cases" || node.env === "pmatrix" || node.env === "bmatrix" || node.env === "vmatrix";
            const braceW = hasLeftBrace ? 2.2 : 0;
            const rightBraceW = node.env === "pmatrix" || node.env === "bmatrix" || node.env === "vmatrix" ? 2.2 : 0;
            const a = totalH * 0.5 + curPt * PT_TO_MM * 0.25;
            const d = totalH - a;
            return {
              w: braceW + innerW + rightBraceW + 0.6, a, d,
              draw: (page, x, yBase, col) => {
                const topY = yBase - a;
                const botY = topY + totalH;
                const midY = (topY + botY) / 2;
                if (hasLeftBrace) {
                  if (node.env === "cases") {
                    const bx = x + 1.0;
                    drawLineMm(page, bx, topY + 0.8, bx, midY - 0.8, col, 0.24);
                    drawLineMm(page, bx, midY + 0.8, bx, botY - 0.8, col, 0.24);
                    drawLineMm(page, bx, midY - 0.8, bx - 0.7, midY, col, 0.24);
                    drawLineMm(page, bx - 0.7, midY, bx, midY + 0.8, col, 0.24);
                    drawLineMm(page, bx, topY + 0.8, bx + 0.65, topY + 0.35, col, 0.24);
                    drawLineMm(page, bx, botY - 0.8, bx + 0.65, botY - 0.35, col, 0.24);
                  } else if (node.env === "bmatrix") {
                    const bx = x + 0.7;
                    drawLineMm(page, bx, topY + 0.2, bx, botY - 0.2, col, 0.26);
                    drawLineMm(page, bx, topY + 0.2, bx + 1.0, topY + 0.2, col, 0.26);
                    drawLineMm(page, bx, botY - 0.2, bx + 1.0, botY - 0.2, col, 0.26);
                  } else if (node.env === "vmatrix") {
                    drawLineMm(page, x + 0.9, topY + 0.2, x + 0.9, botY - 0.2, col, 0.26);
                  } else {
                    const bx = x + 1.1;
                    drawLineMm(page, bx, topY + 0.4, bx - 0.6, midY, col, 0.24);
                    drawLineMm(page, bx - 0.6, midY, bx, botY - 0.4, col, 0.24);
                  }
                }
                if (rightBraceW > 0) {
                  const rx = x + braceW + innerW + 0.6;
                  if (node.env === "bmatrix") {
                    drawLineMm(page, rx + 0.9, topY + 0.2, rx + 0.9, botY - 0.2, col, 0.26);
                    drawLineMm(page, rx - 0.1, topY + 0.2, rx + 0.9, topY + 0.2, col, 0.26);
                    drawLineMm(page, rx - 0.1, botY - 0.2, rx + 0.9, botY - 0.2, col, 0.26);
                  } else if (node.env === "vmatrix") {
                    drawLineMm(page, rx + 0.5, topY + 0.2, rx + 0.5, botY - 0.2, col, 0.26);
                  } else {
                    drawLineMm(page, rx, topY + 0.4, rx + 0.6, midY, col, 0.24);
                    drawLineMm(page, rx + 0.6, midY, rx, botY - 0.4, col, 0.24);
                  }
                }
                let ry = topY;
                rowBoxes.forEach((r, rIdx) => {
                  const rh = rowHeights[rIdx];
                  const cellBaseY = ry + rh * 0.72;
                  let cx = x + braceW + 0.3;
                  for (let c = 0; c < colCount; c += 1) {
                    if (r[c]) r[c].draw(page, cx, cellBaseY, col);
                    cx += colWidths[c] + colGap;
                  }
                  ry += rh + rowGap;
                });
              },
            };
          }
          return { w: 0, a: 0, d: 0, draw: () => {} };
        };
        return makeRow(nodes, pt);
      };

      // 5. Rich Paragraph & Bilingual Block Planner (100% config-driven, zero state reads)
      const lhFactor = cfg.lineHeight === "compact" ? 1.26 : cfg.lineHeight === "relaxed" ? 1.62 : 1.44;
      const fontSizeFactor = cfg.fontSize / 10;
      const scaleFactor = (cfg.fontScale / 100) * fontSizeFactor;
      const basePt = (cfg.columns === 3 ? 7.2 : cfg.columns === 2 ? 8.1 : 9.3) * scaleFactor;
      const exGapMm = cfg.exGap === "tight" ? 1.8 : cfg.exGap === "spacious" ? 5.6 : 3.3;

      const wrapRichText = (rawText, availWMm, fontObj, pt) => {
        const src = String(rawText || "").replace(/\r\n/g, "\n").trim();
        if (!src) return { blocks: [], h: 0 };
        const tokens = tokenizeMath(src);
        const outBlocks = [];
        let inlineItems = [];
        const baseLineMm = pt * PT_TO_MM * lhFactor;

        const flushInline = () => {
          if (inlineItems.length === 0) return;
          const lines = [];
          let line = [];
          let lineW = 0;
          let maxA = pt * PT_TO_MM * 0.76;
          let maxD = pt * PT_TO_MM * 0.24;

          const pushLine = () => {
            if (line.length === 0) return;
            while (line.length > 0 && line[0].kind === "space") line.shift();
            while (line.length > 0 && line[line.length - 1].kind === "space") line.pop();
            if (line.length === 0) return;
            const lh = Math.max(baseLineMm, maxA + maxD + 0.55);
            lines.push({ runs: line, a: maxA, d: maxD, lh });
            line = [];
            lineW = 0;
            maxA = pt * PT_TO_MM * 0.76;
            maxD = pt * PT_TO_MM * 0.24;
          };

          for (const it of inlineItems) {
            if (it.kind === "br") {
              pushLine();
              continue;
            }
            if (it.kind === "space") {
              if (line.length > 0 && lineW + it.w <= availWMm) {
                line.push(it);
                lineW += it.w;
              }
              continue;
            }
            if (line.length > 0 && lineW + it.w > availWMm) {
              pushLine();
            }
            if (it.kind === "word" && it.w > availWMm) {
              let chunk = "";
              for (const ch of it.text) {
                const nextW = measureMm(chunk + ch, fontObj, pt);
                if (chunk && lineW + nextW > availWMm) {
                  line.push({ kind: "word", text: chunk, w: measureMm(chunk, fontObj, pt) });
                  pushLine();
                  chunk = ch;
                } else {
                  chunk += ch;
                }
              }
              if (chunk) {
                const cw = measureMm(chunk, fontObj, pt);
                line.push({ kind: "word", text: chunk, w: cw });
                lineW += cw;
              }
            } else {
              line.push(it);
              lineW += it.w;
              if (it.kind === "math") {
                maxA = Math.max(maxA, it.box.a);
                maxD = Math.max(maxD, it.box.d);
              }
            }
          }
          pushLine();
          if (lines.length > 0) {
            const h = lines.reduce((acc, ln) => acc + ln.lh, 0);
            outBlocks.push({ kind: "para", lines, h });
          }
          inlineItems = [];
        };

        const spaceW = measureMm(" ", fontObj, pt);
        for (const tok of tokens) {
          if (tok.type === "display") {
            flushInline();
            let mathPt = pt;
            let box = buildMathBox(parseTex(tok.value), mathPt);
            if (box.w > availWMm && box.w > 0) {
              mathPt = Math.max(5.8, mathPt * (availWMm / box.w) * 0.96);
              box = buildMathBox(parseTex(tok.value), mathPt);
            }
            const h = box.a + box.d + 2.4;
            outBlocks.push({ kind: "display", box, h });
          } else if (tok.type === "inline") {
            let mathPt = pt;
            let box = buildMathBox(parseTex(tok.value), mathPt);
            if (box.w > availWMm && box.w > 0) {
              mathPt = Math.max(5.8, mathPt * (availWMm / box.w) * 0.96);
              box = buildMathBox(parseTex(tok.value), mathPt);
            }
            inlineItems.push({ kind: "math", box, w: box.w });
          } else {
            const parts = String(tok.value || "").split(/(\n{2,}|\n|[ \t]+)/);
            for (const p of parts) {
              if (!p) continue;
              if (/^\n{2,}$/.test(p)) {
                flushInline();
              } else if (p === "\n") {
                inlineItems.push({ kind: "br", w: 0 });
              } else if (/^[ \t]+$/.test(p)) {
                inlineItems.push({ kind: "space", w: spaceW });
              } else {
                inlineItems.push({ kind: "word", text: p, w: measureMm(p, fontObj, pt) });
              }
            }
          }
        }
        flushInline();

        const paraGap = pt * PT_TO_MM * 0.48;
        const totalH = outBlocks.reduce((acc, b, idx) => acc + b.h + (idx > 0 ? paraGap : 0), 0);
        return {
          blocks: outBlocks,
          paraGap,
          h: totalH,
          draw: (page, xMm, yTopMm, textRgb) => {
            let cy = yTopMm;
            outBlocks.forEach((b, idx) => {
              if (idx > 0) cy += paraGap;
              if (b.kind === "display") {
                const dx = xMm + Math.max(0, (availWMm - b.box.w) / 2);
                b.box.draw(page, dx, cy + 1.0 + b.box.a, textRgb);
                cy += b.h;
              } else {
                for (const ln of b.lines) {
                  const baseLineY = cy + Math.max(ln.a + 0.2, ln.lh * 0.72);
                  let lx = xMm;
                  for (const r of ln.runs) {
                    if (r.kind === "space") {
                      lx += r.w;
                    } else if (r.kind === "word") {
                      drawTextMm(page, r.text, lx, baseLineY, fontObj, pt, textRgb);
                      lx += r.w;
                    } else if (r.kind === "math") {
                      r.box.draw(page, lx, baseLineY, textRgb);
                      lx += r.w;
                    }
                  }
                  cy += ln.lh;
                }
              }
            });
            return cy;
          },
        };
      };

      const resolveLangCols = (enText, frText, synEn, synFr, allowTrans) => {
        const en = typeof enText === "string" ? enText.trim() : "";
        const fr = typeof frText === "string" ? frText.trim() : "";
        if (cfg.langMode === "fr") {
          const val = fr || en;
          const isSyn = fr ? synFr === true : synEn === true;
          return val ? [{ lang: "fr", label: "", text: val, isSyn }] : [];
        }
        if (cfg.langMode === "en") {
          const val = en || fr;
          const isSyn = en ? synEn === true : synFr === true;
          return val ? [{ lang: "en", label: "", text: val, isSyn }] : [];
        }
        if (!allowTrans) {
          if (en && fr && synEn !== synFr) {
            return synEn === false
              ? [{ lang: "en", label: "ENGLISH", text: en, isSyn: false }]
              : [{ lang: "fr", label: "FRANÇAIS", text: fr, isSyn: false }];
          }
          return en
            ? [{ lang: "en", label: "ENGLISH", text: en, isSyn: synEn === true }]
            : fr
              ? [{ lang: "fr", label: "FRANÇAIS", text: fr, isSyn: synFr === true }]
              : [];
        }
        const cols = [];
        if (cfg.langOrder === "fr-en") {
          if (fr) cols.push({ lang: "fr", label: "FRANÇAIS", text: fr, isSyn: synFr === true });
          if (en) cols.push({ lang: "en", label: "ENGLISH", text: en, isSyn: synEn === true });
        } else {
          if (en) cols.push({ lang: "en", label: "ENGLISH", text: en, isSyn: synEn === true });
          if (fr) cols.push({ lang: "fr", label: "FRANÇAIS", text: fr, isSyn: synFr === true });
        }
        return cols;
      };

      const drawPdfSynthTag = (page, xMm, yBaseMm) => {
        const tag = "SYN";
        const tagPt = 5.4;
        const tw = measureMm(tag, FONTS.monoBold, tagPt) + 1.8;
        const th = 2.6;
        fillRectMm(page, xMm, yBaseMm - 2.05, tw, th, pal.hintBg, pal.hintBorder, 0.16);
        drawTextMm(page, tag, xMm + tw / 2, yBaseMm - 0.15, FONTS.monoBold, tagPt, pal.hintAccent, { align: "center" });
        return tw;
      };

      const planBilingualBlock = (enText, frText, availWMm, pt, textRgb, opts = {}) => {
        const cols = resolveLangCols(enText, frText, opts.synEn, opts.synFr, opts.allowTrans !== false);
        if (cols.length === 0) return { h: 0, draw: (_p, _x, y) => y };
        const showSynOnCols = Boolean(cfg.showOriginLabels) && !opts.hideHeaders;
        const anyColSyn = showSynOnCols && cols.some((c) => c.isSyn);
        const showHeaders = cols.length === 2 || (cfg.langMode === "both" && !opts.hideHeaders) || anyColSyn;
        const headH = showHeaders ? 3.2 : 0;
        const sideBySide = cols.length === 2 && !cfg.separateLangBlocks && cfg.columns === 1 && availWMm >= 100;
        const fontObj = FONTS.bodyReg;

        if (sideBySide) {
          const colGap = 5.5;
          const halfW = (availWMm - colGap) / 2;
          const leftPlan = wrapRichText(cols[0].text, halfW, fontObj, pt);
          const rightPlan = wrapRichText(cols[1].text, halfW, fontObj, pt);
          const h = headH + Math.max(leftPlan.h, rightPlan.h);
          return {
            h,
            draw: (page, xMm, yMm) => {
              if (showHeaders) {
                const lblPt = Math.max(6.2, pt * 0.72);
                drawTextMm(page, cols[0].label, xMm, yMm + 2.2, FONTS.uiBold, lblPt, pal.inkMuted);
                if (showSynOnCols && cols[0].isSyn) {
                  drawPdfSynthTag(page, xMm + measureMm(cols[0].label, FONTS.uiBold, lblPt) + 1.4, yMm + 2.2);
                }
                const rx = xMm + halfW + colGap;
                drawTextMm(page, cols[1].label, rx, yMm + 2.2, FONTS.uiBold, lblPt, pal.inkMuted);
                if (showSynOnCols && cols[1].isSyn) {
                  drawPdfSynthTag(page, rx + measureMm(cols[1].label, FONTS.uiBold, lblPt) + 1.4, yMm + 2.2);
                }
              }
              if (!noBorders) {
                drawLineMm(page, xMm + halfW + colGap / 2, yMm + 0.6, xMm + halfW + colGap / 2, yMm + h - 0.6, pal.rule, 0.2);
              }
              leftPlan.draw(page, xMm, yMm + headH, textRgb);
              rightPlan.draw(page, xMm + halfW + colGap, yMm + headH, textRgb);
              return yMm + h;
            },
          };
        }

        const stackGap = 2.6;
        const plans = cols.map((c) => ({ label: c.label, isSyn: c.isSyn, plan: wrapRichText(c.text, availWMm, fontObj, pt) }));
        const h = plans.reduce((acc, p, idx) => acc + headH + p.plan.h + (idx > 0 ? stackGap : 0), 0);
        return {
          h,
          draw: (page, xMm, yMm) => {
            let cy = yMm;
            plans.forEach((p, idx) => {
              if (idx > 0) cy += stackGap;
              if (showHeaders && (p.label || (showSynOnCols && p.isSyn))) {
                const lblPt = Math.max(6.2, pt * 0.72);
                let tx = xMm;
                if (p.label) {
                  drawTextMm(page, p.label, xMm, cy + 2.2, FONTS.uiBold, lblPt, pal.inkMuted);
                  tx += measureMm(p.label, FONTS.uiBold, lblPt) + 1.4;
                }
                if (showSynOnCols && p.isSyn) {
                  drawPdfSynthTag(page, tx, cy + 2.2);
                }
                cy += headH;
              }
              cy = p.plan.draw(page, xMm, cy, textRgb);
            });
            return cy;
          },
        };
      };

      const figMaxWFrac = cfg.figureSize === "small" ? 0.55 : cfg.figureSize === "full" ? 1.0 : 0.80;
      const figMaxHMm = cfg.figureSize === "small" ? 40 : cfg.figureSize === "full" ? 88 : 62;
      const floatWFrac = cfg.figureSize === "small" ? 0.26 : cfg.figureSize === "full" ? 0.44 : 0.34;
      const floatMaxHMm = cfg.figureSize === "small" ? 36 : cfg.figureSize === "full" ? 68 : 50;

      const buildExerciseModel = async (rec, displayNum, availWMm) => {
        const raw = rec.raw || {};
        const isMulti = cfg.columns >= 2;
        const isFr = cfg.langMode === "fr";
        const prov = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
        const rating = formatAopsRating(raw.difficulty);
        const exLabel = isFr ? `Exercice ${displayNum}` : `Exercise ${displayNum}`;
        const headPt = isMulti ? Math.max(8.2, basePt * 1.06) : Math.max(9.6, basePt * 1.15);
        const isSyntheticAny =
          raw.statement_is_synthetic_en === true ||
          raw.statement_is_synthetic_fr === true ||
          raw.solution_is_synthetic_en === true ||
          raw.solution_is_synthetic_fr === true;

        const headerTokens = [];
        for (const cat of cfg.metaOrder) {
          if (!cfg.metaVisible[cat]) continue;
          if (cat !== "title" && !cfg.showMeta) continue;
          if (cat === "title") {
            headerTokens.push({
              kind: "title",
              text: exLabel,
              w: measureMm(exLabel, FONTS.uiBold, headPt),
            });
          } else if (cat === "provenance" && prov) {
            headerTokens.push({
              kind: "chip",
              text: prov,
              font: FONTS.uiBold,
              pt: 6.4,
              bg: pal.accentSoft,
              border: noBorders ? null : pal.accent,
              fg: pal.accent,
              w: measureMm(prov, FONTS.uiBold, 6.4) + 3.2,
            });
          } else if (cat === "difficulty" && rating) {
            headerTokens.push({
              kind: "chip",
              text: rating,
              font: FONTS.monoBold,
              pt: 6.4,
              bg: pal.paperSubtle,
              border: noBorders ? null : pal.rule,
              fg: pal.inkSecondary,
              w: measureMm(rating, FONTS.monoBold, 6.4) + 3.0,
            });
          } else if (cat === "id" && raw.exercise_id) {
            const idTxt = compactPdfExerciseId(raw.exercise_id);
            headerTokens.push({
              kind: "mono",
              text: idTxt,
              w: measureMm(idTxt, FONTS.monoReg, 6.5),
            });
          } else if (cat === "chapter" && raw.best_matching_chapter) {
            const chTxt = fitTextMm(raw.best_matching_chapter, Math.max(24, availWMm * 0.45), FONTS.monoReg, 6.4);
            if (chTxt) {
              headerTokens.push({
                kind: "mono",
                text: chTxt,
                w: measureMm(chTxt, FONTS.monoReg, 6.4),
              });
            }
          } else if (cat === "origin" && cfg.showOriginLabels && isSyntheticAny) {
            headerTokens.push({
              kind: "syn",
              w: measureMm("SYN", FONTS.monoBold, 5.4) + 1.8,
            });
          }
        }

        const headerLines = [[]];
        let curLineW = 0;
        for (const tok of headerTokens) {
          const itemW = Math.min(availWMm, tok.w);
          const gap = headerLines[headerLines.length - 1].length > 0 ? 2.0 : 0;
          if (headerLines[headerLines.length - 1].length > 0 && curLineW + gap + itemW > availWMm) {
            headerLines.push([tok]);
            curLineW = itemW;
          } else {
            headerLines[headerLines.length - 1].push(tok);
            curLineW += gap + itemW;
          }
        }
        const hasProvSub = Boolean(cfg.showProvSubtitles && prov);
        const lineStep = 4.6;
        const baseHeaderH = Math.max(isMulti ? 6.2 : 7.4, headerLines.length * lineStep + 1.8);
        const headerH = baseHeaderH + (hasProvSub ? 4.0 : 0);

        const drawExHeader = (page, xMm, yMm) => {
          if (cfg.effect === "tinted-head") {
            fillRectMm(page, xMm, yMm, availWMm, headerH - 1.1, pal.accentSoft, null, 0);
          }
          if (cfg.columns === 1 && cfg.effect === "top-bar") {
            drawLineMm(page, xMm, yMm + 0.4, xMm + availWMm, yMm + 0.4, pal.accent, 0.8);
          }
          const padX = cfg.effect === "tinted-head" ? 1.5 : 0;
          headerLines.forEach((line, lIdx) => {
            let bx = xMm + padX;
            const rowTop = yMm + (cfg.effect === "tinted-head" ? 0.8 : 0.3) + lIdx * lineStep;
            for (const tok of line) {
              if (tok.kind === "title") {
                drawTextMm(page, tok.text, bx, rowTop + 3.6, FONTS.uiBold, headPt, pal.ink);
                bx += tok.w + 2.4;
              } else if (tok.kind === "chip") {
                const cw = Math.min(tok.w, xMm + availWMm - bx);
                if (cw > 4) {
                  fillRectMm(page, bx, rowTop + 0.4, cw, 3.8, tok.bg, tok.border, 0.2);
                  drawTextMm(page, fitTextMm(tok.text, cw - 1.6, tok.font, tok.pt), bx + cw / 2, rowTop + 3.05, tok.font, tok.pt, tok.fg, { align: "center" });
                  bx += cw + 1.8;
                }
              } else if (tok.kind === "mono") {
                const maxW = xMm + availWMm - bx;
                if (maxW > 6) {
                  const txt = fitTextMm(tok.text, maxW, FONTS.monoReg, 6.5);
                  drawTextMm(page, txt, bx, rowTop + 3.2, FONTS.monoReg, 6.5, pal.inkMuted);
                  bx += measureMm(txt, FONTS.monoReg, 6.5) + 2.0;
                }
              } else if (tok.kind === "syn") {
                bx += drawPdfSynthTag(page, bx, rowTop + 3.15) + 1.8;
              }
            }
          });
          if (hasProvSub) {
            const subTxt = fitTextMm(prov, availWMm - padX * 2, FONTS.bodyItalic, 7.2);
            drawTextMm(page, subTxt, xMm + padX, yMm + baseHeaderH + 1.6, FONTS.bodyItalic, 7.2, pal.accent);
          }
          if (!noBorders) {
            drawLineMm(page, xMm, yMm + headerH - 1.1, xMm + availWMm, yMm + headerH - 1.1, pal.rule, Math.max(0.15, cfg.borderWidthMm));
          }
          return yMm + headerH;
        };

        const bodyBlocks = [];
        const rawFigs = Array.isArray(raw.figures) ? raw.figures.filter((f) => isPlainObject(f) && typeof f.data_uri === "string") : [];
        const canFloat = cfg.figureAlign === "float" && !isMulti && cfg.langMode !== "both" && rawFigs.length === 1;

        if (canFloat) {
          const pad = cfg.figureBorder && !noBorders ? 0.6 : 0;
          const flW = availWMm * floatWFrac - pad * 2;
          const figAsset = await prepareFigure(rawFigs[0], flW, floatMaxHMm);
          const stmtW = figAsset ? availWMm - (figAsset.drawWMm + pad * 2) - 4.5 : availWMm;
          const stmtPlan = planBilingualBlock(raw.statement_en, raw.statement_fr, stmtW, basePt, pal.ink, {
            synEn: raw.statement_is_synthetic_en,
            synFr: raw.statement_is_synthetic_fr,
            allowTrans: cfg.showStatementTranslations,
          });
          const capLines = cfg.figureCaptions && figAsset
            ? wrapPlainLinesMm(rawFigs[0].label || "Figure 1", Math.max(figAsset.drawWMm + pad * 2, 24), FONTS.bodyItalic, 7.0, 2)
            : [];
          const capH = capLines.length > 0 ? capLines.length * 3.1 + 1.0 : 0;
          const figTotalH = figAsset ? figAsset.drawHMm + pad * 2 + capH : 0;
          const blockH = Math.max(stmtPlan.h, figTotalH);
          bodyBlocks.push({
            h: blockH,
            draw: (page, xMm, yMm) => {
              stmtPlan.draw(page, xMm, yMm);
              if (figAsset) {
                const outerW = figAsset.drawWMm + pad * 2;
                const fx = xMm + availWMm - outerW;
                if (cfg.figureBorder && !noBorders) fillRectMm(page, fx, yMm, outerW, figAsset.drawHMm + pad * 2, null, pal.rule, 0.22);
                page.drawImage(figAsset.image, {
                  x: (fx + pad) * MM_TO_PT,
                  y: yRectPt(yMm + pad, figAsset.drawHMm),
                  width: figAsset.drawWMm * MM_TO_PT,
                  height: figAsset.drawHMm * MM_TO_PT,
                });
                let cyCap = yMm + figAsset.drawHMm + pad * 2 + 2.8;
                for (const ln of capLines) {
                  drawTextMm(page, ln, fx + outerW / 2, cyCap, FONTS.bodyItalic, 7.0, pal.inkMuted, { align: "center" });
                  cyCap += 3.1;
                }
              }
              return yMm + blockH;
            },
          });
        } else {
          const stmtPlan = planBilingualBlock(raw.statement_en, raw.statement_fr, availWMm, basePt, pal.ink, {
            synEn: raw.statement_is_synthetic_en,
            synFr: raw.statement_is_synthetic_fr,
            allowTrans: cfg.showStatementTranslations,
          });
          if (stmtPlan.h > 0) bodyBlocks.push(stmtPlan);
        }

        const subqs = Array.isArray(raw.sub_questions) ? raw.sub_questions : [];
        let sqCounter = 0;
        for (const sq of subqs) {
          if (!isPlainObject(sq)) continue;
          const lbl = formatExportSubqLabel(sq.label, sqCounter, cfg.subqLabels);
          sqCounter += 1;
          const isPillLbl = cfg.subqLabels === "pill";
          const lw = isPillLbl
            ? Math.max(6.2, measureMm(lbl, FONTS.uiBold, Math.max(6.4, basePt * 0.85)) + 3.4)
            : Math.max(5.5, measureMm(lbl, FONTS.uiBold, basePt) + 2.2);
          const sqIndent = cfg.subqStyle === "indented" ? 3.6 : cfg.subqStyle === "lisiere" ? 1.8 : 0;
          const sqPadX = cfg.subqStyle === "boxed" ? 2.0 : cfg.subqStyle === "lisiere" ? 2.2 : 0;
          const sqPadY = cfg.subqStyle === "boxed" ? 1.35 : cfg.subqStyle === "lisiere" ? 0.85 : 0;
          const sqOuterW = availWMm - sqIndent;
          const sqInnerW = Math.max(20, sqOuterW - sqPadX * 2 - lw);
          const sqPlan = planBilingualBlock(sq.statement_en, sq.statement_fr, sqInnerW, basePt, pal.ink, {
            hideHeaders: true,
            synEn: raw.statement_is_synthetic_en,
            synFr: raw.statement_is_synthetic_fr,
            allowTrans: cfg.showStatementTranslations,
          });
          if (sqPlan.h > 0) {
            const sqTotalH = sqPlan.h + sqPadY * 2;
            bodyBlocks.push({
              h: sqTotalH,
              marginBeforeMm: cfg.subqGapMm,
              draw: (page, xMm, yMm) => {
                const bx = xMm + sqIndent;
                if (cfg.subqStyle === "boxed") {
                  drawShadowBoxMm(page, bx, yMm, sqOuterW, sqTotalH);
                  fillRectMm(page, bx, yMm, sqOuterW, sqTotalH, pal.paperSubtle, noBorders ? null : pal.rule, Math.max(0.15, cfg.borderWidthMm));
                } else if (cfg.subqStyle === "lisiere") {
                  fillRectMm(page, bx, yMm, sqOuterW, sqTotalH, pal.paperSubtle, null, 0);
                  const lx = bx + Math.max(0.35, cfg.lisiereWidthMm * 0.4);
                  drawLineMm(page, lx, yMm, lx, yMm + sqTotalH, lisiereSolRgb, Math.max(0.5, cfg.lisiereWidthMm * 0.8));
                }
                const labelX = bx + sqPadX;
                const textTop = yMm + sqPadY;
                if (isPillLbl) {
                  const pillW = lw - 1.2;
                  const pillH = Math.max(3.4, basePt * PT_TO_MM * 1.15);
                  fillRectMm(page, labelX, textTop + 0.1, pillW, pillH, pal.accentSoft, noBorders ? null : pal.accent, 0.18);
                  drawTextMm(page, lbl, labelX + pillW / 2, textTop + pillH * 0.78, FONTS.uiBold, Math.max(6.2, basePt * 0.82), pal.accent, { align: "center" });
                } else {
                  drawTextMm(page, lbl, labelX, textTop + basePt * PT_TO_MM * 0.95, FONTS.uiBold, basePt, pal.accent);
                }
                sqPlan.draw(page, labelX + lw, textTop);
                return yMm + sqTotalH;
              },
            });
          }
        }

        if (!canFloat && rawFigs.length > 0) {
          const pad = cfg.figureBorder && !noBorders ? 0.7 : 0;
          const gapX = 4.0;
          const maxBoxW = Math.max(12, availWMm * figMaxWFrac - pad * 2);
          const preparedFigs = [];
          for (let i = 0; i < rawFigs.length; i += 1) {
            const perW = rawFigs.length > 1
              ? Math.max(12, Math.min(maxBoxW, (availWMm - gapX - pad * 4) / 2))
              : maxBoxW;
            const asset = await prepareFigure(rawFigs[i], perW, figMaxHMm);
            if (asset) {
              const capLines = cfg.figureCaptions
                ? wrapPlainLinesMm(rawFigs[i].label || `Figure ${i + 1}`, Math.max(asset.drawWMm + pad * 2, perW), FONTS.bodyItalic, 7.0, 2)
                : [];
              preparedFigs.push({ asset, capLines });
            }
          }
          if (preparedFigs.length > 0) {
            const rows = [];
            if (
              preparedFigs.length > 1 &&
              preparedFigs[0].asset.drawWMm + preparedFigs[1].asset.drawWMm + pad * 4 + gapX <= availWMm
            ) {
              for (let i = 0; i < preparedFigs.length; i += 2) {
                rows.push(preparedFigs.slice(i, i + 2));
              }
            } else {
              for (const pf of preparedFigs) rows.push([pf]);
            }
            for (const row of rows) {
              const rowImgH = Math.max(...row.map((r) => r.asset.drawHMm));
              const maxCapLines = Math.max(0, ...row.map((r) => r.capLines.length));
              const capH = maxCapLines > 0 ? maxCapLines * 3.1 + 1.1 : 0;
              const rowTotalW = row.reduce((a, r) => a + r.asset.drawWMm + pad * 2, 0) + gapX * (row.length - 1);
              const rowH = rowImgH + pad * 2 + capH + 0.8;
              bodyBlocks.push({
                h: rowH,
                draw: (page, xMm, yMm) => {
                  let startX =
                    cfg.figureAlign === "left"
                      ? xMm
                      : cfg.figureAlign === "right"
                        ? xMm + availWMm - rowTotalW
                        : xMm + (availWMm - rowTotalW) / 2;
                  for (const item of row) {
                    const outerW = item.asset.drawWMm + pad * 2;
                    if (cfg.figureBorder && !noBorders) {
                      fillRectMm(page, startX, yMm, outerW, item.asset.drawHMm + pad * 2, null, pal.rule, 0.22);
                    }
                    page.drawImage(item.asset.image, {
                      x: (startX + pad) * MM_TO_PT,
                      y: yRectPt(yMm + pad, item.asset.drawHMm),
                      width: item.asset.drawWMm * MM_TO_PT,
                      height: item.asset.drawHMm * MM_TO_PT,
                    });
                    if (item.capLines.length > 0) {
                      let cyCap = yMm + pad * 2 + item.asset.drawHMm + 2.8;
                      for (const ln of item.capLines) {
                        drawTextMm(page, ln, startX + outerW / 2, cyCap, FONTS.bodyItalic, 7.0, pal.inkMuted, { align: "center" });
                        cyCap += 3.1;
                      }
                    }
                    startX += outerW + gapX;
                  }
                  return yMm + rowH;
                },
              });
            }
          }
        }

        const thIds = cfg.showHints && Array.isArray(raw.recommended_theorems)
          ? raw.recommended_theorems.filter((id) => typeof id === "string" && id.trim().length > 0)
          : [];
        if (thIds.length > 0) {
          const hintPadX = Math.max(1.4, 1.4 + cfg.blockMarginMm * 0.48 + (showLisiere ? cfg.lisiereWidthMm * 0.55 : 0));
          const hintPadY = Math.max(1.0, 1.0 + cfg.blockMarginMm * 0.48);
          const hintInnerW = availWMm - hintPadX * 2;
          const hintPt = Math.max(6.8, basePt * 0.9);
          const hintPlans = [];
          for (const thId of thIds) {
            const th = theoremsMap.get(thId);
            if (!th) {
              hintPlans.push({ title: thId, parts: [] });
              continue;
            }
            const thTitle = isFr
              ? th.name_fr || th.name_en || thId
              : cfg.langMode === "both" && th.name_fr && th.name_fr !== th.name_en
                ? cfg.langOrder === "fr-en"
                  ? `${th.name_fr} / ${th.name_en}`
                  : `${th.name_en} / ${th.name_fr}`
                : th.name_en || th.name_fr || thId;
            const parts = [];
            const defP = planBilingualBlock(th.definition_en, th.definition_fr, hintInnerW, hintPt, pal.inkSecondary, { hideHeaders: true });
            if (defP.h > 0) parts.push({ tag: isFr ? "Définition" : "Definition", plan: defP });
            const frmP = planBilingualBlock(th.formula_en || th.formula, th.formula_fr || th.formula, hintInnerW, hintPt, pal.ink, { hideHeaders: true });
            if (frmP.h > 0) parts.push({ tag: isFr ? "Formule" : "Formula", plan: frmP });
            const strP = planBilingualBlock(th.general_hint_en, th.general_hint_fr, hintInnerW, hintPt, pal.inkSecondary, { hideHeaders: true });
            if (strP.h > 0) parts.push({ tag: isFr ? "Stratégie" : "Hint", plan: strP });
            hintPlans.push({ title: thTitle, parts });
          }
          const hintHeadLabel = isFr ? "INDICES & THÉORÈMES" : "HINTS & THEOREMS";
          let hTotal = hintPadY * 2 + 3.6;
          hintPlans.forEach((hp, idx) => {
            if (idx > 0) hTotal += 2.0;
            hTotal += 3.5;
            for (const p of hp.parts) hTotal += 3.0 + p.plan.h + 1.0;
          });
          bodyBlocks.push({
            kind: "hints",
            h: hTotal,
            marginBeforeMm: cfg.blockMarginMm,
            draw: (page, xMm, yMm) => {
              drawShadowBoxMm(page, xMm, yMm, availWMm, hTotal);
              fillRectMm(page, xMm, yMm, availWMm, hTotal, pal.hintBg, noBorders ? null : pal.hintBorder, Math.max(0.15, cfg.borderWidthMm));
              drawEffectDecorMm(page, xMm, yMm, availWMm, hTotal);
              if (showLisiere) {
                const lx = xMm + cfg.lisiereWidthMm / 2;
                drawLineMm(page, lx, yMm, lx, yMm + hTotal, lisiereHintRgb, cfg.lisiereWidthMm);
              }
              let cy = yMm + hintPadY;
              drawTextMm(page, hintHeadLabel, xMm + hintPadX, cy + 2.4, FONTS.uiBold, 6.8, pal.hintAccent);
              cy += 3.6;
              hintPlans.forEach((hp, idx) => {
                if (idx > 0) cy += 2.0;
                drawTextMm(page, fitTextMm(hp.title, hintInnerW, FONTS.uiBold, hintPt), xMm + hintPadX, cy + 2.5, FONTS.uiBold, hintPt, pal.ink);
                cy += 3.5;
                for (const p of hp.parts) {
                  drawTextMm(page, p.tag.toUpperCase(), xMm + hintPadX, cy + 2.1, FONTS.uiBold, 6.0, pal.hintAccent);
                  cy += 3.0;
                  cy = p.plan.draw(page, xMm + hintPadX, cy);
                  cy += 1.0;
                }
              });
              return yMm + hTotal;
            },
          });
        }

        if (cfg.showSolutions) {
          const solPadX = Math.max(1.4, 1.5 + cfg.solutionMarginMm * 0.52 + (showLisiere ? cfg.lisiereWidthMm * 0.55 : 0));
          const solPadY = Math.max(1.0, 1.1 + cfg.solutionMarginMm * 0.52);
          const solPt = Math.max(6.8, basePt * 0.94);
          const solPlan = planBilingualBlock(raw.solution_en, raw.solution_fr, availWMm - solPadX * 2, solPt, pal.inkSecondary, {
            synEn: raw.solution_is_synthetic_en,
            synFr: raw.solution_is_synthetic_fr,
            allowTrans: cfg.showSolutionTranslations,
          });
          if (solPlan.h > 0) {
            const solLabel = isFr ? "CORRIGÉ" : "SOLUTION";
            const solH = solPadY * 2 + 3.6 + solPlan.h;
            const solMarginAfter = cfg.solutionMarginMm * 0.3;
            bodyBlocks.push({
              kind: "solution",
              h: solH,
              marginBeforeMm: cfg.solutionMarginMm,
              marginAfterMm: solMarginAfter,
              draw: (page, xMm, yMm) => {
                drawShadowBoxMm(page, xMm, yMm, availWMm, solH);
                fillRectMm(page, xMm, yMm, availWMm, solH, pal.solBg, noBorders ? null : pal.solBorder, Math.max(0.15, cfg.borderWidthMm));
                drawEffectDecorMm(page, xMm, yMm, availWMm, solH);
                if (showLisiere) {
                  const lx = xMm + cfg.lisiereWidthMm / 2;
                  drawLineMm(page, lx, yMm, lx, yMm + solH, lisiereSolRgb, cfg.lisiereWidthMm);
                }
                drawTextMm(page, solLabel, xMm + solPadX, yMm + solPadY + 2.4, FONTS.uiBold, 6.8, pal.solHeading);
                solPlan.draw(page, xMm + solPadX, yMm + solPadY + 3.6);
                return yMm + solH + solMarginAfter;
              },
            });
          }
        }

        if (cfg.blockOrder === "solution-first") {
          const hi = bodyBlocks.findIndex((b) => b.kind === "hints");
          const si = bodyBlocks.findIndex((b) => b.kind === "solution");
          if (hi !== -1 && si !== -1) {
            const hb = bodyBlocks[hi];
            bodyBlocks[hi] = bodyBlocks[si];
            bodyBlocks[si] = hb;
          }
        }

        const blockGap = cfg.blockMarginMm;
        const bodyH = bodyBlocks.reduce((acc, b, idx) => {
          const gap = idx > 0 ? (b.marginBeforeMm !== undefined ? b.marginBeforeMm : blockGap) : 0;
          return acc + gap + b.h + (b.marginAfterMm || 0);
        }, 0);
        const totalH = headerH + bodyH + 1.8;
        return {
          headerH,
          bodyBlocks,
          totalH,
          drawHeader: drawExHeader,
          drawSingleBlock: (blk, page, xMm, yMm) => blk.draw(page, xMm, yMm),
          drawFull: (page, xMm, yMm) => {
            let cy = drawExHeader(page, xMm, yMm);
            bodyBlocks.forEach((b, idx) => {
              if (idx > 0) cy += b.marginBeforeMm !== undefined ? b.marginBeforeMm : blockGap;
              cy = b.draw(page, xMm, cy);
            });
            return cy + 1.8;
          },
        };
      };

      // 6. Sheet Header on Page 1
      let curPageIdx = 0;
      let cursorY = mTop;
      const curPage = () => pages[curPageIdx];
      const nextPage = () => {
        addPage();
        curPageIdx = pages.length - 1;
        cursorY = mTop;
        return curPage();
      };

      if (cfg.showHeader) {
        const kicker = (data && data.scopeLabel) || "Exercise library";
        const titleStr = (data && data.title) || "Bilingual Mathematics Exercises";
        const langLbl = { en: "English", both: "Bilingual EN / FR", fr: "Français" }[cfg.langMode] || "English";
        const dateStr = new Intl.DateTimeFormat("en-US", { month: "long", day: "2-digit", year: "numeric" }).format(new Date());
        const metaStr = [
          `${records.length} exercise${records.length !== 1 ? "s" : ""}`,
          langLbl,
          cfg.showSolutions ? "With solutions" : "Without solutions",
          dateStr,
        ].join("  ·  ");

        const hAlignX =
          cfg.headerAlign === "center"
            ? mLeft + contentW / 2
            : cfg.headerAlign === "right"
              ? mLeft + contentW
              : mLeft;
        const hAlignOpt = { align: cfg.headerAlign };
        drawTextMm(curPage(), kicker.toUpperCase(), hAlignX, cursorY + 2.8, FONTS.uiBold, 7.4, pal.accent, hAlignOpt);
        cursorY += 4.6;
        const titlePt = 14.5 * Math.min(1.18, fontSizeFactor);
        const titleWords = String(titleStr).split(/\s+/);
        let tLine = "";
        for (const w of titleWords) {
          const test = tLine ? `${tLine} ${w}` : w;
          if (tLine && measureMm(test, FONTS.uiBold, titlePt) > contentW) {
            drawTextMm(curPage(), tLine, hAlignX, cursorY + 4.4, FONTS.uiBold, titlePt, pal.ink, hAlignOpt);
            cursorY += 5.8;
            tLine = w;
          } else {
            tLine = test;
          }
        }
        if (tLine) {
          drawTextMm(curPage(), tLine, hAlignX, cursorY + 4.4, FONTS.uiBold, titlePt, pal.ink, hAlignOpt);
          cursorY += 5.8;
        }
        drawTextMm(curPage(), metaStr, hAlignX, cursorY + 2.4, FONTS.uiReg, 8, pal.inkMuted, hAlignOpt);
        cursorY += 4.2;
        if (!noBorders && cfg.borderWidthMm > 0) {
          drawLineMm(curPage(), mLeft, cursorY, mLeft + contentW, cursorY, pal.ruleStrong, Math.max(0.18, cfg.borderWidthMm * 1.8));
        }
        cursorY += 4.5;
      }

      // 7. Reserve Table of Contents space on its target page
      const isFrPdfDoc = cfg.langMode === "fr";
      const groups = cfg.groupBy === "none" ? [] : groupRecordsByExportMode(records, cfg.groupBy, isFrPdfDoc);
      let tocPageIdx = curPageIdx;
      let tocBoxStartY = cursorY;
      const tocPadV = Math.max(1.2, cfg.blockMarginMm * 0.6);
      const tocRowH = 4.8;
      const tocBoxH = cfg.showToc && groups.length > 0 ? 9.6 + tocPadV + groups.length * tocRowH + 2.6 : 0;
      if (tocBoxH > 0) {
        if (cursorY + tocBoxH > contentBottom) {
          nextPage();
          tocPageIdx = curPageIdx;
          tocBoxStartY = mTop;
        }
        cursorY += tocBoxH + 2.3 + cfg.blockMarginMm;
      }

      // 8. Paginate chapters & exercises (1-col or 2/3-col masonry)
      const tocRecorded = [];
      const colGap = cfg.colGapMm !== null ? cfg.colGapMm : cfg.columns === 3 ? 4.2 : cfg.columns === 2 ? 5.0 : 0;
      const colPadX = cfg.columns >= 2 ? cfg.cardPaddingMm : 0;
      const colPadY = cfg.columns >= 2 ? Math.max(1, cfg.cardPaddingMm * 0.9) : 0;
      const ruleW = noBorders ? 0 : cfg.borderWidthMm;
      const colW = cfg.columns > 1 ? (contentW - colGap * (cfg.columns - 1)) / cfg.columns : contentW;
      const colX = Array.from({ length: cfg.columns }, (_, i) => mLeft + i * (colW + colGap));

      const drawChapterBanner = (idx, name, count, page, x, y, w) => {
        const h = 7.2;
        const countStr = `${count} ex.`;
        const countW = measureMm(countStr, FONTS.monoReg, 7.6);
        drawTextMm(page, String(idx + 1).padStart(2, "0"), x, y + 4.6, FONTS.monoBold, 8.2, pal.accent);
        drawTextMm(page, fitTextMm(name, w - 7.2 - countW - 4.0, FONTS.uiBold, 10.4), x + 7.2, y + 4.6, FONTS.uiBold, 10.4, pal.ink);
        drawTextMm(page, countStr, x + w, y + 4.6, FONTS.monoReg, 7.6, pal.inkMuted, { align: "right" });
        if (ruleW > 0) drawLineMm(page, x, y + h, x + w, y + h, pal.ruleStrong, Math.max(0.15, ruleW * 1.4));
        return y + h + 3.4;
      };

      const drawProvenanceSubBanner = (provName, count, page, x, y, w) => {
        const h = 5.4;
        fillRectMm(page, x, y, w, h, pal.paperSubtle, noBorders ? null : pal.rule, 0.16);
        drawLineMm(page, x + 0.45, y, x + 0.45, y + h, lisiereSolRgb, 0.9);
        drawTextMm(page, fitTextMm(provName, w - 18, FONTS.uiBold, 8.2), x + 2.4, y + 3.7, FONTS.uiBold, 8.2, pal.accent);
        drawTextMm(page, `${count} ex.`, x + w - 2.0, y + 3.7, FONTS.monoReg, 7.0, pal.inkMuted, { align: "right" });
        return y + h + 2.4;
      };

      const placeSingleCol = async (rec, displayNum) => {
        const model = await buildExerciseModel(rec, displayNum, colW);
        if (model.totalH <= contentH) {
          if (cursorY > mTop && cursorY + model.totalH > contentBottom) nextPage();
          if (cfg.shadow !== "none" || cfg.effect === "double-frame" || customCardBgRgb) {
            drawShadowBoxMm(curPage(), mLeft - 1.2, cursorY - 0.8, colW + 2.4, model.totalH + 0.8);
            fillRectMm(curPage(), mLeft - 1.2, cursorY - 0.8, colW + 2.4, model.totalH + 0.8, customCardBgRgb ? pal.solBg : pal.paper, ruleW > 0 ? pal.rule : null, ruleW);
            drawEffectDecorMm(curPage(), mLeft - 1.2, cursorY - 0.8, colW + 2.4, model.totalH + 0.8);
          }
          cursorY = model.drawFull(curPage(), mLeft, cursorY);
          if (ruleW > 0 && cfg.shadow === "none") drawLineMm(curPage(), mLeft, cursorY - 0.8, mLeft + colW, cursorY - 0.8, pal.rule, ruleW);
          cursorY += exGapMm;
        } else {
          const minH = model.headerH + 2.4 + (model.bodyBlocks[0] ? Math.min(26, model.bodyBlocks[0].h) : 12);
          if (cursorY > mTop && cursorY + minH > contentBottom) nextPage();
          cursorY = model.drawHeader(curPage(), mLeft, cursorY);
          for (let b = 0; b < model.bodyBlocks.length; b += 1) {
            const blk = model.bodyBlocks[b];
            const gap = b > 0 ? (blk.marginBeforeMm !== undefined ? blk.marginBeforeMm : cfg.blockMarginMm) : 0;
            if (cursorY > mTop && cursorY + gap + blk.h > contentBottom) nextPage();
            else cursorY += gap;
            cursorY = model.drawSingleBlock(blk, curPage(), mLeft, cursorY);
          }
          if (ruleW > 0) drawLineMm(curPage(), mLeft, cursorY + 1.4, mLeft + colW, cursorY + 1.4, pal.rule, ruleW);
          cursorY += 2.2 + exGapMm;
        }
      };

      const placeMasonry = async (items, startNum) => {
        let displayNum = startNum;
        const innerW = colW - colPadX * 2;
        let colY = Array.from({ length: cfg.columns }, () => cursorY);
        for (let i = 0; i < items.length; i += 1) {
          const model = await buildExerciseModel(items[i], displayNum, innerW);
          const cardH = model.totalH + colPadY * 2;
          let minIdx = 0;
          for (let c = 1; c < cfg.columns; c += 1) {
            if (colY[c] < colY[minIdx] - 0.5) minIdx = c;
          }
          if (colY[minIdx] > mTop && colY[minIdx] + cardH > contentBottom) {
            nextPage();
            colY = Array.from({ length: cfg.columns }, () => mTop);
            minIdx = 0;
          }
          const cx = colX[minIdx];
          const cy = colY[minIdx];
          drawShadowBoxMm(curPage(), cx, cy, colW, cardH);
          if (ruleW > 0 || customCardBgRgb || cfg.shadow !== "none") {
            fillRectMm(curPage(), cx, cy, colW, cardH, customCardBgRgb ? pal.solBg : pal.paper, ruleW > 0 ? pal.rule : null, ruleW);
          }
          drawEffectDecorMm(curPage(), cx, cy, colW, cardH);
          model.drawFull(curPage(), cx + colPadX, cy + colPadY);
          colY[minIdx] = cy + cardH + exGapMm;
          displayNum += 1;
        }
        cursorY = Math.max(...colY);
        return displayNum;
      };

      if (groups.length > 0) {
        let displayNum = 1;
        for (let idx = 0; idx < groups.length; idx += 1) {
          const g = groups[idx];
          if (cursorY + 26 > contentBottom) nextPage();
          tocRecorded.push({
            numLabel: String(idx + 1).padStart(2, "0"),
            chapter: g.chapter,
            startEx: displayNum,
            endEx: displayNum + g.records.length - 1,
            count: g.records.length,
            pageIdx: curPageIdx,
            yMm: cursorY,
          });
          cursorY = drawChapterBanner(idx, g.chapter, g.records.length, curPage(), mLeft, cursorY, contentW);
          if (Array.isArray(g.subGroups) && g.subGroups.length > 0) {
            for (const sg of g.subGroups) {
              if (cursorY + 18 > contentBottom) nextPage();
              cursorY = drawProvenanceSubBanner(sg.provenance, sg.records.length, curPage(), mLeft, cursorY, contentW);
              if (cfg.columns === 1) {
                for (const rec of sg.records) {
                  await placeSingleCol(rec, displayNum);
                  displayNum += 1;
                }
              } else {
                displayNum = await placeMasonry(sg.records, displayNum);
              }
            }
          } else if (cfg.columns === 1) {
            for (const rec of g.records) {
              await placeSingleCol(rec, displayNum);
              displayNum += 1;
            }
          } else {
            displayNum = await placeMasonry(g.records, displayNum);
          }
          cursorY += 2.2;
        }
      } else if (cfg.columns === 1) {
        for (let i = 0; i < records.length; i += 1) {
          await placeSingleCol(records[i], i + 1);
        }
      } else {
        await placeMasonry(records, 1);
      }

      // 9. Backfill Table of Contents on its reserved page with clickable Link annotations
      if (tocBoxH > 0 && tocRecorded.length > 0 && pages[tocPageIdx]) {
        const tocPage = pages[tocPageIdx];
        drawShadowBoxMm(tocPage, mLeft, tocBoxStartY, contentW, tocBoxH);
        fillRectMm(tocPage, mLeft, tocBoxStartY, contentW, tocBoxH, pal.paperSubtle, noBorders ? null : pal.rule, 0.24);
        drawEffectDecorMm(tocPage, mLeft, tocBoxStartY, contentW, tocBoxH);
        const isFr = cfg.langMode === "fr";
        const tocHeading = isFr ? "TABLE DES MATIÈRES" : "TABLE OF CONTENTS";
        const groupUnitFr = cfg.groupBy === "provenance" ? "provenance" : "chapitre";
        const groupUnitEn = cfg.groupBy === "provenance" ? "source" : "chapter";
        const tocSub = isFr
          ? `${tocRecorded.length} ${groupUnitFr}${tocRecorded.length > 1 ? "s" : ""} · ${records.length} ex.`
          : `${tocRecorded.length} ${groupUnitEn}${tocRecorded.length > 1 ? "s" : ""} · ${records.length} ex.`;
        drawTextMm(tocPage, tocHeading, mLeft + 3.2, tocBoxStartY + 5.0, FONTS.uiBold, 8.2, pal.ink);
        drawTextMm(tocPage, tocSub, mLeft + contentW - 3.2, tocBoxStartY + 5.0, FONTS.uiReg, 7.4, pal.inkMuted, { align: "right" });
        if (!noBorders) {
          drawLineMm(tocPage, mLeft + 3.0, tocBoxStartY + 6.9, mLeft + contentW - 3.0, tocBoxStartY + 6.9, pal.rule, 0.18);
        }

        const linkRefs = [];
        tocRecorded.forEach((tr, idx) => {
          const rowBaseY = tocBoxStartY + 11.0 + idx * tocRowH;
          const rangeStr = tr.startEx === tr.endEx ? `Ex. ${tr.startEx}` : `Ex. ${tr.startEx}-${tr.endEx}`;
          const rightLbl = `${rangeStr} (${tr.count})  ·  p. ${tr.pageIdx + 1}`;
          const rightW = measureMm(rightLbl, FONTS.uiReg, 7.4);
          const maxChW = Math.max(20, contentW - 9.4 - rightW - 6.0);
          const chLabel = fitTextMm(tr.chapter, maxChW, FONTS.uiReg, 8.0);
          drawTextMm(tocPage, tr.numLabel, mLeft + 3.2, rowBaseY, FONTS.monoBold, 7.6, pal.accent);
          drawTextMm(tocPage, chLabel, mLeft + 9.4, rowBaseY, FONTS.uiReg, 8.0, pal.ink);
          drawTextMm(tocPage, rightLbl, mLeft + contentW - 3.2, rowBaseY, FONTS.uiReg, 7.4, pal.inkMuted, { align: "right" });

          const titleW = measureMm(chLabel, FONTS.uiReg, 8.0);
          const dotStart = mLeft + 11.4 + titleW;
          const dotEnd = mLeft + contentW - 5.2 - rightW;
          if (dotEnd > dotStart + 4) drawDashedMm(tocPage, dotStart, rowBaseY - 0.4, dotEnd, pal.rule, 0.18, 0.4, 1.0);

          const targetPage = pages[tr.pageIdx];
          if (targetPage && typeof pdfDoc.context.register === "function") {
            const x1 = (mLeft + 2.5) * MM_TO_PT;
            const x2 = (mLeft + contentW - 2.5) * MM_TO_PT;
            const y1 = yRectPt(rowBaseY + 1.0, tocRowH);
            const y2 = y1 + tocRowH * MM_TO_PT;
            const destArr = pdfDoc.context.obj([targetPage.ref, PDFName.of("XYZ"), null, yBasePt(Math.max(0, tr.yMm - 4)), null]);
            const annot = pdfDoc.context.obj({
              Type: PDFName.of("Annot"),
              Subtype: PDFName.of("Link"),
              Rect: [x1, y1, x2, y2],
              Border: [0, 0, 0],
              Dest: destArr,
              T: PDFString.of(tr.chapter),
            });
            linkRefs.push(pdfDoc.context.register(annot));
          }
        });
        if (linkRefs.length > 0) {
          const existing = tocPage.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
          const annotsArr = existing || pdfDoc.context.obj([]);
          for (const ref of linkRefs) annotsArr.push(ref);
          if (!existing) tocPage.node.set(PDFName.of("Annots"), annotsArr);
        }
      }

      // 10. Crisp footers & page numbers on every page
      const totalPages = pages.length;
      if (cfg.showFooter || cfg.showPageNumbers) {
        const footerY = pageHMm - Math.max(4.5, mBottom * 0.42);
        const ruleY = footerY - 3.6;
        for (let p = 0; p < totalPages; p += 1) {
          if (!noBorders) {
            drawLineMm(pages[p], mLeft, ruleY, pageWMm - mRight, ruleY, pal.rule, 0.16);
          }
          if (cfg.showFooter) {
            drawTextMm(pages[p], "Starmath", mLeft, footerY, FONTS.uiReg, 8, pal.inkMuted);
          }
          if (cfg.showPageNumbers) {
            drawTextMm(pages[p], `${p + 1} / ${totalPages}`, pageWMm - mRight, footerY, FONTS.uiReg, 8, pal.inkMuted, { align: "right" });
          }
        }
      }

      const bytes = await pdfDoc.save({ useObjectStreams: true });
      const blob = new Blob([bytes], { type: "application/pdf" });
      const elapsedMs = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startMs));
      return { ok: true, bytes, blob, pageCount: totalPages, sizeBytes: bytes.byteLength, elapsedMs, totalExercises: records.length };
    }

    function buildCurrentPdfData() {
      const { records: filtered, collection: exportCollection } = getExportScope();
      const selectedFile = getSelectedFile();
      const scopeLabel = exportCollection
        ? "Collection"
        : selectedFile
          ? selectedFile.fileName
          : state.files.length > 1
            ? `${state.files.length} files`
            : state.files.length === 1
              ? state.files[0].fileName
              : "Exercise library";
      const singleSelectedChapter =
        !exportCollection && state.chapterFilterTouched && state.selectedChapters.size === 1
          ? Array.from(state.selectedChapters)[0]
          : "";
      const title = exportCollection
        ? exportCollection.name
        : singleSelectedChapter
          ? singleSelectedChapter
          : selectedFile
            ? selectedFile.title
            : state.manifestTitle || "Bilingual Mathematics Exercises";
      return {
        records: filtered,
        collection: exportCollection,
        scopeLabel,
        title,
        theoremsById: state.theoremsById,
      };
    }

    function buildCurrentPdfConfig() {
      return {
        pageSize: state.pdfPageSize,
        margins: state.pdfMargins,
        printColor: state.pdfPrintColor,
        palette: state.pdfPalette,
        columns: state.pdfColumns,
        langMode: state.langMode,
        pdfColumns: state.pdfColumns,
        pdfMargins: state.pdfMargins,
        pdfMarginTopMm: state.pdfMarginTopMm,
        pdfMarginRightMm: state.pdfMarginRightMm,
        pdfMarginBottomMm: state.pdfMarginBottomMm,
        pdfMarginLeftMm: state.pdfMarginLeftMm,
        pdfBodyFont: state.pdfBodyFont,
        pdfMathFont: state.pdfMathFont,
        pdfFontSize: state.pdfFontSize,
        blockOrder: state.blockOrder,
        langOrder: state.langOrder,
        separateLangBlocks: state.separateLangBlocks,
        showStatementTranslations: state.showStatementTranslations,
        showSolutionTranslations: state.showSolutionTranslations,
        showOriginLabels: state.showOriginLabels,
        bodyFont: state.pdfBodyFont,
        mathFont: state.pdfMathFont,
        fontSize: state.pdfFontSize,
        fontScale: state.comfortFontScale,
        lineHeight: state.pdfLineHeight,
        exGap: state.pdfExGap,
        figureAlign: state.pdfFigureAlign,
        figureSize: state.pdfFigureSize,
        figureFit: state.pdfFigureFit,
        figureBorder: state.pdfFigureBorder,
        figureCaptions: state.pdfFigureCaptions,
        figuresKeepColor: state.figuresKeepColor,
        showHeader: state.pdfShowHeader,
        showFooter: state.pdfShowFooter,
        showPageNumbers: state.pdfShowPageNumbers,
        showToc: state.pdfShowToc,
        showSolutions: state.showSolutions,
        showHints: state.showHints,
        showMeta: state.pdfShowMeta,
        customBgColor: state.pdfCustomBg,
        customTextColor: state.pdfCustomText,
        customAccentColor: state.pdfCustomAccent,
        customCardBg: state.pdfCustomCardBg,
        customBorderColor: state.pdfCustomBorder,
        customLisiereColor: state.pdfCustomLisiere,
        marginTopMm: state.pdfMarginTopMm,
        marginRightMm: state.pdfMarginRightMm,
        marginBottomMm: state.pdfMarginBottomMm,
        marginLeftMm: state.pdfMarginLeftMm,
        cardPaddingMm: state.pdfCardPaddingMm,
        blockMarginMm: state.pdfBlockMarginMm,
        solutionMarginMm: state.pdfSolutionMarginMm,
        colGapMm: state.pdfColGapMm,
        borderWidthMm: state.pdfBorderWidthMm,
        lisiereWidthMm: state.pdfLisiereWidthMm,
        normalBorder: state.pdfNormalBorder,
        lisiere: state.pdfLisiere,
        hideBorders: !state.pdfNormalBorder,
        headerAlign: state.pdfHeaderAlign,
        subqStyle: state.pdfSubqStyle,
        subqLabels: state.pdfSubqLabels,
        subqGapMm: state.pdfSubqGapMm,
        shadow: state.pdfShadow,
        effect: state.pdfEffect,
        groupBy: state.pdfGroupBy,
        showProvSubtitles: state.pdfShowProvSubtitles,
        metaOrder: state.pdfMetaOrder,
        metaVisible: state.pdfMetaVisible,
      };
    }

    let cachedPreviewPdf = { signature: "", result: null };

    async function downloadPdfDirect(triggerBtn) {
      const pdfData = buildCurrentPdfData();
      if (pdfData.records.length === 0) {
        showToast("No exercises to generate into PDF");
        return { ok: false, error: "empty" };
      }
      state.pdfSettingsOpen = false;
      state.pdfPrintMenuOpen = false;
      state.toolbarExportMenuOpen = false;
      syncLanguageAndPdfControls();

      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : el.btnPdfPrint;
      const labelEl = btn ? btn.querySelector(".pdf-print-label") || btn.querySelector("span") || btn : null;
      const origText = labelEl ? labelEl.textContent : "";
      if (btn) {
        btn.classList.add("is-busy");
        btn.disabled = true;
      }
      if (labelEl) labelEl.textContent = "Generating PDF…";

      try {
        const pdfConfig = buildCurrentPdfConfig();
        const sig = `${pdfData.records.map((r) => r.key).join(",")}::${JSON.stringify(pdfConfig)}`;
        const result =
          cachedPreviewPdf.signature === sig && cachedPreviewPdf.result && cachedPreviewPdf.result.ok
            ? cachedPreviewPdf.result
            : await generateCustomPdf(pdfData, pdfConfig);
        if (!result || !result.ok) {
          showToast(`PDF generation failed: ${(result && result.error) || "unknown error"}`);
          return result || { ok: false };
        }
        const effectivePalette =
          pdfConfig.printColor === "bw" || pdfConfig.palette === "print-classic" ? "print-classic" : pdfConfig.palette;
        const rawName = getExportFileBaseName(pdfData.collection);
        const fileName = `${rawName}${effectivePalette === "print-classic" ? "-print-classic" : ""}.pdf`;
        revokePreviewPdfUrl();
        previewPdfBlobUrl = URL.createObjectURL(result.blob);
        const a = document.createElement("a");
        a.href = previewPdfBlobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        const urlToRevoke = previewPdfBlobUrl;
        window.setTimeout(() => {
          if (previewPdfBlobUrl === urlToRevoke) {
            revokePreviewPdfUrl();
          } else {
            try { URL.revokeObjectURL(urlToRevoke); } catch (_e) {}
          }
        }, 1500);
        const sizeLabel =
          result.sizeBytes >= 1024 * 1024
            ? `${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
            : `${Math.max(1, Math.round(result.sizeBytes / 1024))} KB`;
        showToast(`Downloaded ${fileName} (${result.pageCount} page${result.pageCount > 1 ? "s" : ""} · ${sizeLabel} · ${result.elapsedMs} ms)`);
        return { ...result, fileName };
      } finally {
        if (btn) {
          btn.classList.remove("is-busy");
          btn.disabled = false;
        }
        if (labelEl) labelEl.textContent = origText || "Download PDF";
      }
    }

    if (el.btnPdfPrint) {
      el.btnPdfPrint.addEventListener("click", () => downloadPdfDirect(el.btnPdfPrint));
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
      el.btnPdfPopoverPrint.addEventListener("click", () => downloadPdfDirect(el.btnPdfPopoverPrint));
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
      miniLogoDataUrl: null,
    };

    function rewriteKatexFontUrls(rawKatex, katexPrefix, baseHref) {
      if (!rawKatex) return "";
      return rawKatex.replace(/url\((['"]?)fonts\//g, `url($1${baseHref}${katexPrefix}fonts/`);
    }

    async function inlineMinifiedLogo(_publicPrefix) {
      return "";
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

      if (inlineFonts && exportAssetCache.miniLogoDataUrl === null) {
        exportAssetCache.miniLogoDataUrl = await inlineMinifiedLogo(publicPrefix);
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
        miniLogoDataUrl: exportAssetCache.miniLogoDataUrl || "",
      };
    }

    function safeInlineStyle(css) {
      return String(css || "").replace(/<\/style/gi, "<\\/style");
    }

    function buildEditorialHtmlDocument(filtered, opts = {}) {
      const { baseHref, publicPrefix } = getBaseHrefAndPrefix();
      const lang = opts.lang || state.langMode;
      const theme = opts.theme || state.htmlExportTheme || state.theme;
      const cols = [1, 2, 3].includes(Number(opts.cols)) ? Number(opts.cols) : (state.pdfColumns === 3 ? 3 : state.pdfColumns === 2 ? 2 : 1);
      const fontStyle = opts.font || state.pdfBodyFont || "serif";
      const bodyFontCss = PDF_BODY_FONT_CSS[fontStyle] || PDF_BODY_FONT_CSS.serif;
      const mathFontCss = resolvePdfMathFontCss();
      const fontSizePt = Number.isFinite(state.pdfFontSize) ? state.pdfFontSize : 10;
      const fontColumnBasePt = cols === 3 ? 7.2 : cols === 2 ? 8.1 : 9.3;
      const comfortFactor = (Number.isFinite(state.comfortFontScale) ? state.comfortFontScale : 100) / 100;
      const effectiveFontPx = fontColumnBasePt * (fontSizePt / 10) * comfortFactor * (4 / 3);
      const marginTopMm = state.pdfMarginTopMm;
      const marginRightMm = state.pdfMarginRightMm;
      const marginBottomMm = state.pdfMarginBottomMm;
      const marginLeftMm = state.pdfMarginLeftMm;
      const pageSize = state.pdfPageSize === "letter" ? "letter" : "A4";
      const pageMarginCss = `${marginTopMm}mm ${marginRightMm}mm ${marginBottomMm}mm ${marginLeftMm}mm`;
      const screenMarginCss = `${Math.max(18, Math.round(marginTopMm * 2.25))}px ${Math.max(18, Math.round(marginRightMm * 2.25))}px ${Math.max(28, Math.round(marginBottomMm * 2.25))}px ${Math.max(18, Math.round(marginLeftMm * 2.25))}px`;
      const figSize = opts.figSize || state.htmlExportFigSize || "medium";
      const showToc = opts.showToc !== undefined ? opts.showToc : state.htmlExportToc;
      const showSolutions = opts.showSolutions !== undefined ? opts.showSolutions : state.showSolutions;
      const showHints = opts.showHints !== undefined ? opts.showHints : state.showHints;
      const showOrigins = opts.showOrigins !== undefined ? opts.showOrigins : state.showOriginLabels;
      const subqStyle = opts.subqStyle || state.htmlExportSubqStyle || "plain";
      const subqLabels = opts.subqLabels || state.htmlExportSubqLabels || "default";
      const subqGap = Number.isFinite(Number(opts.subqGap ?? state.htmlExportSubqGap)) ? Number(opts.subqGap ?? state.htmlExportSubqGap) : 10;
      const shadowMode = opts.shadow || state.htmlExportShadow || "none";
      const effectMode = opts.effect || state.htmlExportEffect || "none";
      const groupByMode = opts.groupBy || state.htmlExportGroupBy || "chapter";
      const provSubtitles = opts.provSubtitles !== undefined ? opts.provSubtitles : state.htmlExportProvSubtitles;
      const metaOrder = normalizeExportMetaOrder(opts.metaOrder || state.htmlExportMetaOrder, ["title", "provenance", "chapter", "id", "difficulty", "origin"]);
      const metaVisible = normalizeExportMetaVisible(opts.metaVisible || state.htmlExportMetaVisible);
      const isFr = lang === "fr";
      const isBoth = lang === "both";

      const exportCollection = opts.collection || (state.exportCollectionId ? getCollectionById(state.exportCollectionId) : getActiveCollection());
      const selectedFile = getSelectedFile();
      const scopeLabel = exportCollection
        ? exportCollection.name
        : selectedFile
          ? selectedFile.title || selectedFile.fileName.replace(/\.json$/i, "")
          : isFr
            ? "Starmath — Exercices de mathématiques"
            : "Starmath — Bilingual Math Exercises";
      const safeTitle = escapeHtml(`${scopeLabel} · ${filtered.length} ex.`);
      const langBadgeText = isBoth ? "EN | FR" : lang.toUpperCase();
      const todayStr = new Date().toLocaleDateString(isFr ? "fr-FR" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });

      const isPreview = Boolean(opts.isPreview);
      const previewLimit = getPreviewInitialLimit();
      const previewItems =
        isPreview && !opts.showAll && filtered.length > previewLimit
          ? filtered.slice(0, previewLimit)
          : filtered;
      const truncated = previewItems.length < filtered.length;

      const savedLang = state.langMode;
      const savedOrigins = state.showOriginLabels;
      const savedOpenSol = state.openSolutions;
      const savedOpenHints = state.openHints;
      const savedFocused = state.focusedRecordKey;
      const savedStmtTrans = state.showStatementTranslations;
      const savedSolTrans = state.showSolutionTranslations;
      let bodySectionsHtml = "";
      let tocRailHtml = "";
      let hasAnyHints = false;
      const groups = groupByMode === "none" ? [] : groupRecordsByExportMode(previewItems, groupByMode, isFr);
      const hasChapters = showToc && groups.length > 0;
      const hasSectionGroups = groups.length > 0;

      try {
        state.langMode = lang;
        state.showOriginLabels = showOrigins;
        state.openSolutions = showSolutions ? new Set(previewItems.map((r) => r.key)) : new Set();
        state.openHints = showHints ? new Set(previewItems.map((r) => r.key)) : new Set();
        state.focusedRecordKey = null;
        // Preserve shared translation visibility preferences in the HTML export.
        hasAnyHints = previewItems.some(
          (r) => Array.isArray(r.raw.recommended_theorems) && r.raw.recommended_theorems.some((t) => typeof t === "string" && t.trim())
        );

        const enhanceCardHtml = (rec, idxNum) => {
          let cardMarkup = buildExerciseCardHtml(rec);
          const raw = rec.raw || {};
          const exId = typeof raw.exercise_id === "string" ? raw.exercise_id : `(index ${rec.indexInFile})`;
          const primaryChapter = raw.best_matching_chapter || "";
          const provenance = typeof raw.source_provenance === "string" ? raw.source_provenance.trim() : "";
          const searchBlob = [
            raw.exercise_id || "",
            raw.best_matching_chapter || "",
            raw.source_provenance || "",
            Array.isArray(raw.concepts) ? raw.concepts.join(" ") : "",
            raw.statement_en || "",
            raw.statement_fr || "",
          ]
            .join(" ")
            .replace(/\s+/g, " ")
            .slice(0, 480)
            .toLowerCase();
          const checkBtn = `<button type="button" class="ew-done-btn" data-ew-done-key="${escapeHtml(rec.key)}" aria-pressed="false" title="${isFr ? "Marquer comme fait" : "Mark as studied"}"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3.2 8.4 6.5 11.6 12.8 4.8"/></svg><span>${isFr ? "Fait" : "Done"}</span></button>`;

          const numStr = String(idxNum).padStart(2, "0");
          const diffPillHtml = buildDifficultyPillHtml(raw);
          const provTagHtml = buildProvenanceTagHtml(raw);
          const originFlagsHtml = showOrigins ? buildOriginFlagsHtml(raw) : "";
          const orderedParts = [];
          for (const cat of metaOrder) {
            if (!metaVisible[cat]) continue;
            if (cat === "title") orderedParts.push(`<span class="ex-num tabular-nums">${numStr}</span>`);
            else if (cat === "provenance" && provTagHtml) orderedParts.push(provTagHtml);
            else if (cat === "difficulty" && diffPillHtml) orderedParts.push(diffPillHtml);
            else if (cat === "id") orderedParts.push(`<span class="ex-id-quiet">${escapeHtml(exId)}</span>`);
            else if (cat === "chapter" && primaryChapter) orderedParts.push(`<h3 class="ex-chapter-inline">${escapeHtml(primaryChapter)}</h3>`);
            else if (cat === "origin" && originFlagsHtml) orderedParts.push(originFlagsHtml);
          }
          const provSubHtml = provSubtitles && provenance
            ? `<div class="ew-prov-subtitle">${escapeHtml(provenance)}</div>`
            : "";
          const newHeaderHtml = `<header class="ex-header">
            <div class="ex-heading-inline">${orderedParts.join('<span class="ex-head-sep" aria-hidden="true"></span>')}</div>
            <div class="ex-header-right">${checkBtn}</div>
            ${provSubHtml}
          </header>`;
          cardMarkup = cardMarkup.replace(/<header class="ex-header">[\s\S]*?<\/header>/, newHeaderHtml);

          if (subqLabels !== "default") {
            let sqIdx = 0;
            cardMarkup = cardMarkup.replace(/<span class="subq-label">([^<]*)<\/span>/g, (_m, rawLbl) => {
              const formatted = formatExportSubqLabel(rawLbl, sqIdx, subqLabels);
              sqIdx += 1;
              return `<span class="subq-label">${escapeHtml(formatted)}</span>`;
            });
          }

          return cardMarkup.replace(
            /^<article\s+class="/,
            `<article data-ew-idx="${idxNum}" data-ew-search="${escapeHtml(searchBlob)}" class="ew-card `
          );
        };

        if (hasSectionGroups) {
          let runningIdx = 1;
          const tocLinks = [];
          const groupBlocks = [];
          groups.forEach((g, gIdx) => {
            const secId = `ew-ch-${gIdx + 1}`;
            const numLabel = String(gIdx + 1).padStart(2, "0");
            let innerContentHtml = "";
            if (Array.isArray(g.subGroups) && g.subGroups.length > 0) {
              innerContentHtml = g.subGroups
                .map((sg) => {
                  const subCards = sg.records.map((rec) => enhanceCardHtml(rec, runningIdx++)).join("\n");
                  return `
                    <div class="ew-prov-group-banner">
                      <span>${escapeHtml(sg.provenance)}</span>
                      <span class="tabular-nums">${sg.records.length} ex.</span>
                    </div>
                    <div class="ew-cards-grid">${subCards}</div>
                  `;
                })
                .join("\n");
            } else {
              const chapterCards = g.records
                .map((rec) => enhanceCardHtml(rec, runningIdx++))
                .join("\n");
              innerContentHtml = `<div class="ew-cards-grid">${chapterCards}</div>`;
            }
            tocLinks.push(
              `<a class="ew-toc-link" href="#${secId}" data-ew-toc-target="${secId}"><span class="ew-toc-num tabular-nums">${numLabel}</span><span class="ew-toc-name">${escapeHtml(g.chapter)}</span><span class="ew-toc-cnt tabular-nums">${g.records.length}</span></a>`
            );
            groupBlocks.push(`
              <section class="ew-chapter-group" id="${secId}" data-ew-chapter-group="${secId}">
                <div class="ew-chapter-banner">
                  <div class="ew-chapter-banner-main">
                    <span class="ew-chapter-num tabular-nums">${numLabel}</span>
                    <h2 class="ew-chapter-title">${escapeHtml(g.chapter)}</h2>
                  </div>
                  <span class="ew-chapter-count tabular-nums">${g.records.length} ex.</span>
                </div>
                ${innerContentHtml}
              </section>
            `);
          });
          bodySectionsHtml = groupBlocks.join("\n");
          if (hasChapters) {
            tocRailHtml = `
              <aside id="ew-toc-rail" class="ew-toc-rail" aria-label="${isFr ? "Sommaire des sections" : "Sections index"}">
                <div class="ew-toc-head">
                  <span class="ew-toc-label">${groupByMode === "provenance" ? (isFr ? "Provenances" : "Sources") : (isFr ? "Chapitres" : "Chapters")}</span>
                  <span class="ew-toc-total tabular-nums">${groups.length}</span>
                </div>
                <nav class="ew-toc-nav">${tocLinks.join("")}</nav>
              </aside>
            `;
          }
        } else {
          const rawCards = previewItems
            .map((rec, idx) => enhanceCardHtml(rec, idx + 1))
            .join("\n");
          bodySectionsHtml = `<div class="ew-cards-grid">${rawCards}</div>`;
        }

        if (!isPreview) {
          bodySectionsHtml = bodySectionsHtml.replace(/loading="lazy"/g, 'loading="eager"');
        }
      } finally {
        state.langMode = savedLang;
        state.showOriginLabels = savedOrigins;
        state.openSolutions = savedOpenSol;
        state.openHints = savedOpenHints;
        state.focusedRecordKey = savedFocused;
        state.showStatementTranslations = savedStmtTrans;
        state.showSolutionTranslations = savedSolTrans;
      }

      const figW = figSize === "small" ? "55%" : figSize === "full" ? "100%" : "80%";
      const figMaxH = figSize === "small" ? "170px" : figSize === "full" ? "520px" : "270px";
      const floatW = figSize === "small" ? "24%" : figSize === "full" ? "44%" : "34%";
      const floatMaxH = figSize === "small" ? "160px" : figSize === "full" ? "380px" : "245px";
      const htmlBorderRule =
        state.htmlExportBorder === "none"
          ? "0"
          : state.htmlExportBorder === "strong"
            ? "2px solid var(--border-strong)"
            : "1px solid var(--border)";
      const htmlColorOverrides = [
        state.htmlExportBg ? `--bg: ${state.htmlExportBg};` : "",
        state.htmlExportText ? `--text: ${state.htmlExportText};` : "",
        state.htmlExportAccent ? `--accent: ${state.htmlExportAccent};` : "",
        state.htmlExportCardBg ? `--surface: ${state.htmlExportCardBg};` : "",
        state.htmlExportBorderColor
          ? `--border: ${state.htmlExportBorderColor}; --border-strong: ${state.htmlExportBorderColor}; --border-subtle: color-mix(in srgb, ${state.htmlExportBorderColor} 65%, transparent);`
          : "",
      ].filter(Boolean).join(" ");
      const htmlLisiereCol = state.htmlExportLisiereColor || "var(--accent)";
      const scopeStorageKey = `miter_ew_done_${escapeHtml(scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 48))}`;

      const previewCapHtml = truncated
        ? `<div class="kestrel-preview-cap" role="status">
             <span>${isFr ? `Aperçu rapide : ${previewItems.length} sur ${filtered.length} exercices — l'export HTML inclut tout.` : `Fast preview: ${previewItems.length} of ${filtered.length} exercises — HTML export includes all.`}</span>
             <button type="button" onclick="parent.postMessage({type:'kestrel-preview-show-all'},'*')">${isFr ? `Afficher les ${filtered.length}` : `Show all ${filtered.length}`}</button>
           </div>`
        : "";
      const emptyStateHtml = `<div class="export-web-empty">${isFr ? "Aucun exercice ne correspond aux filtres sélectionnés." : "No exercises match the active filters."}</div>`;
      const searchEmptyHtml = `<div id="ew-search-empty" class="export-web-empty" hidden>${isFr ? "Aucun exercice ne correspond à votre recherche." : "No exercises match your search query."}</div>`;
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
               margin: 1.35rem 0 0; padding: 0.75rem 1rem;
               display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
               border: 1px dashed var(--border-strong); border-radius: 0;
               background: var(--surface); color: var(--text-secondary); font-size: 0.8rem;
             }
             .kestrel-preview-cap button {
               padding: 0.34rem 0.75rem; border: 1px solid var(--border-strong); border-radius: 0;
               background: var(--bg); color: var(--text); font-size: 0.76rem; font-weight: 600; cursor: pointer;
             }
             .kestrel-preview-cap button:hover { background: var(--surface-subtle); }
           </style>`
        : "";

      const editorialExtraCss = `
        <style>
          :root {
            ${htmlColorOverrides}
            --ew-font-body: ${bodyFontCss};
            --ew-math-font: ${mathFontCss || "inherit"};
            --ew-font-size: ${effectiveFontPx.toFixed(2)}px;
            --ew-page-margin: ${screenMarginCss};
            --ew-fig-w: ${figW};
            --ew-fig-maxh: ${figMaxH};
            --ew-float-w: ${floatW};
            --ew-float-maxh: ${floatMaxH};
            --ew-card-pad: ${Math.min(state.htmlExportCardPad, cols === 3 ? 12 : cols === 2 ? 16 : 24)}px;
            --ew-block-margin: ${state.htmlExportBlockMargin}px;
            --ew-sol-margin: ${state.htmlExportSolutionMargin}px;
            --ew-lisiere-w: ${state.htmlExportLisiereWidth}px;
            --ew-card-gap: ${state.htmlExportCardGap}px;
            --ew-line-h: ${state.pdfLineHeight === "compact" ? "1.24" : state.pdfLineHeight === "relaxed" ? "1.62" : "1.4"};
            --ew-card-radius: ${state.htmlExportRadius}px;
            --ew-max-w: ${state.htmlExportMaxWidth}px;
            --ew-card-border: ${htmlBorderRule};
          }
          @page { size: ${pageSize}; margin: ${pageMarginCss}; }
          html { scroll-behavior: smooth; font-size: var(--ew-font-size); }
          body { background: var(--bg); color: var(--text); font-family: var(--ew-font-body); font-size: var(--ew-font-size); line-height: var(--ew-line-h); }
          .katex, .katex .mathnormal, .katex .mathit, .katex .mathrm, .katex .mathbf, .katex .text, .katex .mord.text {
            ${mathFontCss ? `font-family: ${mathFontCss} !important;` : ""}
          }
          .export-web-header {
            position: sticky; top: 0; z-index: 100;
            background: color-mix(in srgb, var(--surface) 90%, transparent);
            backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
            border-bottom: 1px solid var(--border);
          }
          .export-web-header-inner {
            max-width: ${hasChapters ? "1320px" : "1080px"}; margin: 0 auto; padding: 0.62rem 1.35rem;
            display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.65rem 1rem;
          }
          .export-web-brand { display: flex; align-items: center; gap: 0.55rem; min-width: 0; }
          .export-web-logo {
            flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
            width: 30px; height: 30px; padding: 2px; border: 1px solid transparent; background: transparent;
          }
          [data-theme="dark"] .export-web-logo { background: transparent; border-color: transparent; }
          .export-web-logo img,
          .export-web-logo svg {
            display: block; width: 100%; height: 100%; color: var(--text); background: transparent;
          }
          [data-theme="dark"] .export-web-logo img,
          [data-theme="dark"] .export-web-logo svg {
            color: var(--text); filter: none;
          }
          .export-web-title { font-size: 0.92rem; font-weight: 700; letter-spacing: -0.02em; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 280px; }
          .export-web-meta { font-family: var(--font-mono); font-size: 0.7rem; color: var(--text-muted); white-space: nowrap; }
          .export-web-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; flex: 1 1 auto; justify-content: flex-end; }
          .ew-search-box {
            position: relative; display: inline-flex; align-items: center;
            min-width: 190px; max-width: 270px; flex: 1 1 200px;
          }
          .ew-search-icon {
            position: absolute; left: 0.58rem; color: var(--text-muted); pointer-events: none;
          }
          .ew-search-input {
            width: 100%; height: 30px; padding: 0 1.75rem 0 1.8rem;
            border: 1px solid var(--border); border-radius: var(--r-sm);
            background: var(--bg); color: var(--text);
            font-family: var(--font-sans); font-size: 0.76rem;
            transition: border-color 140ms var(--ease);
          }
          .ew-search-input:focus { outline: none; border-color: var(--accent); }
          .ew-search-clear {
            position: absolute; right: 0.32rem; width: 20px; height: 20px; border: 0;
            background: transparent; color: var(--text-muted); font-size: 0.9rem; cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center; border-radius: 3px;
          }
          .ew-search-clear[hidden] { display: none; }
          .ew-search-clear:hover { color: var(--text); background: var(--surface-subtle); }
          .ew-progress-readout {
            font-family: var(--font-mono); font-size: 0.7rem; font-weight: 600;
            color: var(--accent); padding: 0 0.25rem; white-space: nowrap;
          }
          .export-web-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.36rem; }
          .export-web-shell {
            max-width: ${hasChapters ? "1320px" : "1080px"}; margin: 0 auto;
            padding: 1.45rem 1.35rem 3.5rem;
            display: ${hasChapters ? "grid" : "block"};
            grid-template-columns: ${hasChapters ? "236px minmax(0, 1fr)" : "1fr"};
            gap: 1.75rem; align-items: start;
          }
          .ew-toc-rail {
            position: sticky; top: 4.3rem;
            max-height: calc(100vh - 5.4rem); overflow-y: auto;
            padding: 0.75rem 0.7rem; border: 1px solid var(--border); border-radius: var(--r-md);
            background: var(--surface);
          }
          .ew-toc-rail.is-collapsed-mobile { display: none; }
          .ew-toc-head {
            display: flex; align-items: center; justify-content: space-between;
            padding: 0 0.35rem 0.5rem; margin-bottom: 0.45rem;
            border-bottom: 1px solid var(--border-subtle);
          }
          .ew-toc-label {
            font-family: var(--font-mono); font-size: 0.65rem; font-weight: 700;
            text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted);
          }
          .ew-toc-total { font-family: var(--font-mono); font-size: 0.68rem; color: var(--accent); font-weight: 600; }
          .ew-toc-nav { display: flex; flex-direction: column; gap: 0.14rem; }
          .ew-toc-link {
            display: grid; grid-template-columns: 1.55rem minmax(0, 1fr) auto; align-items: baseline; gap: 0.4rem;
            padding: 0.36rem 0.45rem; border-radius: 4px; text-decoration: none;
            color: var(--text-secondary); font-size: 0.75rem; line-height: 1.3;
            transition: background-color 120ms var(--ease), color 120ms var(--ease);
          }
          .ew-toc-link:hover { background: var(--surface-subtle); color: var(--text); }
          .ew-toc-link.is-active { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
          .ew-toc-num { font-family: var(--font-mono); font-size: 0.66rem; color: var(--accent); font-weight: 600; }
          .ew-toc-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .ew-toc-cnt { font-family: var(--font-mono); font-size: 0.66rem; color: var(--text-muted); }
          .export-web-main { min-width: 0; }
          .export-web-intro { margin-bottom: 1.35rem; padding-bottom: 0.95rem; border-bottom: 1px solid var(--border); }
          .export-web-intro h1 {
            margin: 0 0 0.3rem; font-family: var(--font-serif);
            font-size: clamp(1.45rem, 2.5vw, 1.95rem); font-weight: 600;
            letter-spacing: -0.025em; line-height: 1.18; color: var(--text);
          }
          .export-web-intro p { margin: 0; font-size: 0.8rem; color: var(--text-muted); font-family: var(--font-mono); }
          .ew-chapter-group { margin-bottom: 1.8rem; scroll-margin-top: 4.5rem; }
          .ew-chapter-group[hidden] { display: none; }
          .ew-chapter-banner {
            display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem;
            padding: 0.35rem 0 0.45rem; margin-bottom: 0.9rem;
            border-bottom: 1.25px solid var(--border-strong);
          }
          .ew-chapter-banner-main { display: flex; align-items: baseline; gap: 0.55rem; min-width: 0; }
          .ew-chapter-num { font-family: var(--font-mono); font-size: 0.78rem; font-weight: 600; color: var(--accent); }
          .ew-chapter-title { margin: 0; font-family: var(--font-serif); font-size: 1.15rem; font-weight: 600; color: var(--text); }
          .ew-chapter-count { font-family: var(--font-mono); font-size: 0.72rem; color: var(--text-muted); white-space: nowrap; }
          .ew-cards-grid {
            display: block;
            column-count: ${cols};
            column-gap: ${cols === 3 ? "1.15rem" : cols === 2 ? "1.35rem" : "0"};
            column-fill: balance;
            align-items: start;
          }
          .ew-cards-grid > .exercise-card {
            display: inline-block;
            width: 100%;
            margin: 0 0 var(--ew-card-gap, 18px);
            vertical-align: top;
            break-inside: avoid-column;
            -webkit-column-break-inside: avoid;
            page-break-inside: avoid;
          }
          .export-web-empty { padding: 2.5rem 1.25rem; text-align: center; color: var(--text-muted); border: 1px dashed var(--border-strong); border-radius: var(--r-lg); background: var(--surface); }
          .exercise-card {
            content-visibility: visible !important; contain-intrinsic-size: auto !important;
            font-family: var(--ew-font-body);
          }
          .exercise-card[hidden] { display: none !important; }
          .exercise-card.is-status-solved,
          .exercise-card.is-status-todo,
          .exercise-card.is-focused {
            border-color: var(--border) !important;
            box-shadow: var(--shadow-xs) !important;
          }
          .exercise-card.is-status-solved::before,
          .exercise-card.is-status-todo::before { display: none !important; }
          .exercise-card.is-ew-done { border-color: color-mix(in srgb, var(--ok-text, #16a34a) 42%, var(--border)) !important; }
          .ew-done-btn {
            display: inline-flex; align-items: center; gap: 0.25rem;
            height: 22px; padding: 0 0.48rem; border: 1px solid var(--border); border-radius: var(--r-sm);
            background: var(--bg); color: var(--text-muted);
            font-family: var(--font-mono); font-size: 0.66rem; font-weight: 600; cursor: pointer;
            transition: background-color 120ms var(--ease), border-color 120ms var(--ease), color 120ms var(--ease);
          }
          .ew-done-btn:hover { border-color: var(--border-strong); color: var(--text); }
          .ew-done-btn.is-done {
            background: color-mix(in srgb, var(--ok-text, #16a34a) 14%, transparent);
            border-color: color-mix(in srgb, var(--ok-text, #16a34a) 45%, transparent);
            color: var(--ok-text, #16a34a);
          }
          .ex-header { align-items: center; }
          .ex-header-right:empty { display: none; }
          .ex-status-group, .ex-solved-at, .ex-actions { display: none !important; }
          .ex-head-sep::before { content: "·"; }
          /* Apply responsive figure sizing & typography inside HTML preview/export */
          body[data-ew-cols="2"] .bilingual-grid { grid-template-columns: minmax(0, 1fr); row-gap: 0.55rem; }
          body[data-ew-cols="2"] .bilingual-divider { width: 100%; height: 1px; }
          body[data-ew-cols="2"] .ex-statement.has-float-fig { grid-template-columns: minmax(0, 1fr); row-gap: 0.65rem; }
          body:not([data-ew-cols="2"]) .ex-statement.has-float-fig {
            grid-template-columns: minmax(0, 1fr) var(--ew-float-w);
          }
          .figure-float-right { width: 100%; max-width: 100%; }
          .figure-float-right .figure-btn,
          .figure-float-right .figure-btn img {
            width: 100%; max-height: var(--ew-float-maxh); object-fit: contain;
          }
          .figures-grid { justify-content: center; }
          .figures-grid > .figure-card:only-child { width: var(--ew-fig-w); max-width: var(--ew-fig-w); }
          .figures-grid > .figure-card:not(:only-child) {
            flex: 0 1 calc((var(--ew-fig-w) - 0.85rem) / 2);
            max-width: calc((var(--ew-fig-w) - 0.85rem) / 2);
          }
          .figure-btn { width: 100%; }
          .figure-btn img { width: 100%; height: auto; max-height: var(--ew-fig-maxh); object-fit: contain; }
          .ew-top-btn {
            position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 90;
            width: 36px; height: 36px; border: 1px solid var(--border-strong); border-radius: var(--r-md);
            background: var(--surface); color: var(--text); box-shadow: var(--shadow-md);
            display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
            transition: transform 140ms var(--ease), background-color 140ms var(--ease);
          }
          .ew-top-btn[hidden] { display: none; }
          .ew-top-btn:hover { background: var(--surface-subtle); transform: translateY(-2px); }
          /* Self-contained interactive figure lightbox */
          .ew-lightbox {
            position: fixed; inset: 0; z-index: 9999;
            display: flex; align-items: center; justify-content: center; padding: 1.25rem;
            background: rgba(12, 15, 22, 0.82);
            backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
          }
          .ew-lightbox[hidden] { display: none !important; }
          .ew-lightbox-card {
            width: min(980px, 95vw); max-height: 92vh;
            display: flex; flex-direction: column; overflow: hidden;
            background: var(--surface); border: 1px solid var(--border-strong);
            border-radius: var(--r-lg); box-shadow: var(--shadow-lg);
          }
          .ew-lightbox-head {
            display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.65rem;
            padding: 0.62rem 0.95rem; border-bottom: 1px solid var(--border);
          }
          .ew-lightbox-meta { display: flex; align-items: center; gap: 0.55rem; min-width: 0; }
          .ew-lightbox-caption { font-size: 0.84rem; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .ew-lightbox-idx { font-family: var(--font-mono); font-size: 0.7rem; color: var(--text-muted); }
          .ew-lightbox-ctrls { display: flex; align-items: center; gap: 0.32rem; }
          .ew-lightbox-body {
            padding: 1rem; overflow: auto; display: flex; align-items: center; justify-content: center;
            background: var(--bg); min-height: 260px; max-height: 78vh;
          }
          .ew-lightbox-body img {
            max-width: 100%; max-height: 74vh; width: auto; height: auto;
            border-radius: 0; background: #fff; transform-origin: center center;
            transition: transform 120ms ease-out;
          }
          body:not(.figures-keep-color) .figure-btn img {
            filter: grayscale(1) contrast(1.06);
          }
          .synth-badge {
            display: inline-flex; align-items: center; height: 17px; padding: 0 0.32rem;
            font-family: var(--font-mono); font-size: 0.57rem; font-weight: 600;
            letter-spacing: 0.05em; text-transform: uppercase; line-height: 1;
            color: var(--warn-text, #b45309);
            background: color-mix(in srgb, var(--warn-text, #b45309) 9%, transparent);
            border: 1px solid color-mix(in srgb, var(--warn-text, #b45309) 28%, transparent);
            border-radius: 0 !important; vertical-align: middle; opacity: 0.88;
          }
          .synth-badge--inline { height: 15px; padding: 0 0.28rem; font-size: 0.54rem; }
          .export-web-shell { max-width: var(--ew-max-w, 1240px) !important; padding: var(--ew-page-margin) !important; box-sizing: border-box; }
          .ew-cards-grid {
            display: block !important;
            column-count: ${cols} !important;
            column-gap: ${cols === 3 ? "1.15rem" : cols === 2 ? "1.35rem" : "0"} !important;
            column-fill: balance;
          }
          .ew-cards-grid > .exercise-card {
            display: inline-block !important;
            width: 100% !important;
            margin: 0 0 var(--ew-card-gap, 18px) !important;
            vertical-align: top;
            break-inside: avoid-column;
            -webkit-column-break-inside: avoid;
            page-break-inside: avoid;
          }
          .ew-card, .exercise-card {
            padding: var(--ew-card-pad, 20px) !important;
            border: var(--ew-card-border, 1px solid var(--border)) !important;
            border-radius: var(--ew-card-radius, 0px) !important;
            background: var(--surface) !important;
            line-height: var(--ew-line-h, 1.55) !important;
          }
          .exercise-card .ex-statement, .exercise-card .solution-body { font-size: var(--ew-font-size, 15px); line-height: var(--ew-line-h, 1.55); }
          .exercise-card .ex-select-wrap { display: none !important; }
          body, body * {
            border-radius: 0;
          }
          .ew-card, .exercise-card { border-radius: var(--ew-card-radius, 0px) !important; }
          ${
            state.htmlExportBorder === "none"
              ? `.exercise-card, .ew-card, .ex-header, .ex-section, .solution-body, .hint-theorem-item, .hints-panel,
                 .bilingual-divider, .figure-btn, .ew-toc-rail, .ew-chapter-banner, .export-web-intro,
                 .export-web-header, .synth-badge, .ex-diff-pill, .ex-provenance-tag, .ew-done-btn {
                   border-color: transparent !important;
                   box-shadow: none !important;
                 }
                 .bilingual-divider { background-color: transparent !important; }`
              : ""
          }
          .ew-toc-rail {
            padding: ${Math.max(6, Math.round(6 + state.htmlExportBlockMargin * 0.55))}px !important;
          }
          .hints-panel {
            margin-top: var(--ew-block-margin, 12px) !important;
            margin-bottom: calc(var(--ew-block-margin, 12px) * 0.25) !important;
            padding: ${Math.max(6, Math.round(6 + state.htmlExportBlockMargin * 0.65))}px ${Math.max(8, Math.round(8 + state.htmlExportBlockMargin * 0.85))}px !important;
          }
          .solution-body {
            margin-top: var(--ew-sol-margin, 12px) !important;
            margin-bottom: calc(var(--ew-sol-margin, 12px) * 0.35) !important;
            padding: ${Math.max(6, Math.round(6 + state.htmlExportSolutionMargin * 0.68))}px ${Math.max(8, Math.round(8 + state.htmlExportSolutionMargin * 0.9))}px !important;
          }
          ${
            state.htmlExportLisiere !== false
              ? `.solution-body, .hints-panel { border-left: ${state.htmlExportLisiereWidth}px solid ${htmlLisiereCol} !important; }`
              : `.solution-body, .hints-panel { border-left-width: ${state.htmlExportBorder === "none" ? "0" : state.htmlExportBorder === "strong" ? "2px" : "1px"} !important; }`
          }
          .ex-header { flex-wrap: wrap; gap: 0.35rem 0.65rem; }
          .ew-card, .exercise-card {
            box-sizing: border-box !important;
            min-width: 0;
            text-align: left;
            break-inside: avoid-column;
          }
          .exercise-card .ex-header {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto;
            align-items: start !important;
            gap: 0.45rem 0.7rem !important;
            width: 100%;
            margin-bottom: 0.7rem;
            padding-bottom: 0.55rem;
            border-bottom: 1px solid var(--border);
          }
          .exercise-card .ex-heading-inline {
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            min-width: 0;
            gap: 0.25rem 0.45rem;
          }
          .exercise-card .ex-header-right { display: flex; justify-content: flex-end; align-items: center; min-width: 0; }
          .exercise-card .ex-chapter-inline {
            margin: 0;
            min-width: 0;
            font-family: var(--ew-font-body);
            font-size: 1.02em;
            line-height: 1.25;
            overflow-wrap: anywhere;
          }
          .exercise-card .ex-statement,
          .exercise-card .solution-body,
          .exercise-card .hints-panel,
          .exercise-card .math-prose {
            min-width: 0;
            font-size: var(--ew-font-size) !important;
            line-height: var(--ew-line-h) !important;
            overflow-wrap: anywhere;
          }
          .exercise-card .math-prose p { margin: 0 0 0.55em; }
          .exercise-card .ex-section { margin-top: var(--ew-block-margin, 12px); }
          .exercise-card .bilingual-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.75rem;
            align-items: start;
          }
          body[data-ew-cols="2"] .exercise-card .bilingual-grid,
          body[data-ew-cols="3"] .exercise-card .bilingual-grid { grid-template-columns: minmax(0, 1fr); }
          body[data-ew-cols="2"] .exercise-card .bilingual-divider,
          body[data-ew-cols="3"] .exercise-card .bilingual-divider { width: 100%; height: 1px; }
          .exercise-card .ex-statement.has-float-fig {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) minmax(105px, var(--ew-float-w)) !important;
            gap: 0.7rem;
            align-items: start;
          }
          body[data-ew-cols="2"] .exercise-card .ex-statement.has-float-fig,
          body[data-ew-cols="3"] .exercise-card .ex-statement.has-float-fig { grid-template-columns: minmax(0, 1fr) !important; }
          .exercise-card img, .exercise-card svg, .exercise-card table { max-width: 100%; }
          .exercise-card table { display: block; overflow-x: auto; }
          .ew-chapter-banner { break-after: avoid; }
          @media (max-width: 1020px) {
            .export-web-shell { grid-template-columns: 1fr; gap: 1rem; }
            .ew-toc-rail { position: static; max-height: none; }
            .ew-toc-nav { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
            body[data-ew-cols="3"] .ew-cards-grid { column-count: 2 !important; }
          }
          @media (max-width: 720px) {
            .ew-cards-grid { column-count: 1 !important; }
            .export-web-header-inner { padding-inline: 1rem; }
            .export-web-shell { padding: 1.1rem !important; }
            .exercise-card { padding: 0.85rem !important; }
            .exercise-card .ex-statement.has-float-fig { grid-template-columns: minmax(0, 1fr) !important; }
            .exercise-card .bilingual-grid { grid-template-columns: minmax(0, 1fr); }
          }
          .ew-prov-subtitle { flex-basis: 100%; font-size: 0.76rem; font-style: italic; color: var(--accent); margin-top: 0.1rem; }
          .ew-prov-group-banner {
            display: flex; align-items: center; justify-content: space-between;
            margin: 0.95rem 0 0.65rem; padding: 0.28rem 0.65rem;
            border-left: 3px solid var(--accent); background: var(--surface);
            font-family: var(--font-mono); font-size: 0.74rem; font-weight: 600; color: var(--text-secondary);
          }
          .subq-list { display: flex !important; flex-direction: column !important; gap: ${subqGap}px !important; margin: 0 !important; padding: 0 !important; list-style: none !important; }
          .subq-item { margin: 0 !important; }
          ${subqStyle === "indented" ? `.subq-list { padding-left: 1.25rem !important; }` : ""}
          ${subqStyle === "boxed" ? `.subq-item { padding: 0.52rem 0.75rem !important; border: 1px solid var(--border) !important; background: var(--bg) !important; }` : ""}
          ${subqStyle === "lisiere" ? `.subq-item { padding: 0.45rem 0.7rem !important; border-left: ${Math.max(2, state.htmlExportLisiereWidth)}px solid ${htmlLisiereCol} !important; background: var(--bg) !important; }` : ""}
          ${subqLabels === "pill" ? `.subq-label { display: inline-flex !important; align-items: center; justify-content: center; min-width: 22px; padding: 1px 6px !important; border: 1px solid var(--accent) !important; background: color-mix(in srgb, var(--accent) 12%, transparent) !important; color: var(--accent) !important; font-weight: 700 !important; font-size: 0.74em !important; }` : ""}
          ${shadowMode === "soft" ? `.ew-card, .exercise-card { box-shadow: 0 8px 22px -6px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08) !important; }` : ""}
          ${shadowMode === "hard" ? `.ew-card, .exercise-card { box-shadow: 5px 5px 0 var(--border-strong) !important; }` : ""}
          ${shadowMode === "accent" ? `.ew-card, .exercise-card { box-shadow: 5px 5px 0 var(--accent) !important; }` : ""}
          ${effectMode === "top-bar" ? `.ew-card, .exercise-card { border-top: 4px solid var(--accent) !important; }` : ""}
          ${effectMode === "double-frame" ? `.ew-card, .exercise-card { outline: 1px solid var(--accent) !important; outline-offset: -5px !important; }` : ""}
          ${effectMode === "tinted-head" ? `.ew-card .ex-header, .exercise-card .ex-header { background: color-mix(in srgb, var(--accent) 10%, transparent) !important; padding: 0.52rem 0.72rem !important; margin: calc(var(--ew-card-pad, 20px) * -0.45) calc(var(--ew-card-pad, 20px) * -0.45) 0.72rem !important; border-bottom: 1px solid color-mix(in srgb, var(--accent) 28%, var(--border)) !important; }` : ""}
          @media print {
            html { zoom: 1 !important; }
            .export-web-header, .ew-lightbox, .ew-toc-rail, .ew-done-btn, .ew-top-btn, .ew-search-box { display: none !important; }
            .export-web-shell { display: block; max-width: none; padding: 0; }
            .export-web-main { max-width: none; padding: 0; }
            .exercise-card { box-shadow: none !important; border: ${state.htmlExportBorder === "none" ? "0" : `1px solid ${state.htmlExportBorderColor || "#cbd5e1"}`} !important; break-inside: auto; }
            ${
              state.htmlExportLisiere !== false
                ? `.solution-body, .hints-panel { border-left: ${state.htmlExportLisiereWidth}px solid ${state.htmlExportLisiereColor || state.htmlExportAccent || "#c43626"} !important; }`
                : `.solution-body, .hints-panel { border-left-width: ${state.htmlExportBorder === "none" ? "0" : "1px"} !important; }`
            }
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
        solAllShow: isFr ? "Tout résoudre" : "All solutions",
        solAllHide: isFr ? "Masquer sol." : "Hide solutions",
        hintsShowPrefix: isFr ? "Indices & théorèmes" : "Hints & Theorems",
        hintsHide: isFr ? "Masquer les indices" : "Hide hints",
        hintsAllShow: isFr ? "Indices" : "All hints",
        hintsAllHide: isFr ? "Masquer ind." : "Hide hints",
        doneLabel: isFr ? "Fait" : "Done",
        close: isFr ? "Fermer" : "Close",
      };

      const interactiveScript = `
        <script>
          (function() {
            const L = ${JSON.stringify(uiLabels)};
            const DONE_KEY = ${JSON.stringify(scopeStorageKey)};
            const TOTAL_EX = ${previewItems.length};
            const root = document.documentElement;
            const body = document.body;
            const themeBtn = document.getElementById('ew-theme-btn');
            const solBtn = document.getElementById('ew-sol-all-btn');
            const hintsBtn = document.getElementById('ew-hints-all-btn');
            const tocToggleBtn = document.getElementById('ew-toc-toggle-btn');
            const tocRail = document.getElementById('ew-toc-rail');
            const searchInput = document.getElementById('ew-search-input');
            const searchClear = document.getElementById('ew-search-clear');
            const searchEmpty = document.getElementById('ew-search-empty');
            const progressReadout = document.getElementById('ew-progress-readout');
            const topBtn = document.getElementById('ew-top-btn');
            const lightbox = document.getElementById('ew-lightbox');
            const lightboxImg = document.getElementById('ew-lightbox-img');
            const lightboxCap = document.getElementById('ew-lightbox-caption');
            const lightboxIdx = document.getElementById('ew-lightbox-idx');
            const lightboxZoomVal = document.getElementById('ew-lb-zoom-val');
            const lightboxClose = document.getElementById('ew-lightbox-close');
            const lbPrevBtn = document.getElementById('ew-lb-prev');
            const lbNextBtn = document.getElementById('ew-lb-next');
            const lbZoomIn = document.getElementById('ew-lb-zoom-in');
            const lbZoomOut = document.getElementById('ew-lb-zoom-out');
            const lbZoomReset = document.getElementById('ew-lb-zoom-reset');

            let doneSet = new Set();
            try {
              const saved = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
              if (Array.isArray(saved)) doneSet = new Set(saved);
            } catch (_e) {}

            function persistDone() {
              try { localStorage.setItem(DONE_KEY, JSON.stringify(Array.from(doneSet))); } catch (_e) {}
            }
            function syncDoneUi() {
              let doneCount = 0;
              document.querySelectorAll('[data-ew-done-key]').forEach(function(btn) {
                const k = btn.getAttribute('data-ew-done-key');
                const isDone = doneSet.has(k);
                if (isDone) doneCount += 1;
                btn.classList.toggle('is-done', isDone);
                btn.setAttribute('aria-pressed', isDone ? 'true' : 'false');
                const card = btn.closest('.exercise-card');
                if (card) card.classList.toggle('is-ew-done', isDone);
              });
              if (progressReadout) {
                progressReadout.textContent = doneCount + '/' + TOTAL_EX + ' ' + L.doneLabel.toLowerCase();
              }
            }
            syncDoneUi();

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

            // Lightbox with zoom + prev/next navigation
            const figImgs = Array.from(document.querySelectorAll('.figure-btn img'));
            let lbIndex = 0;
            let lbZoom = 1;
            function applyLbZoom() {
              if (!lightboxImg) return;
              lightboxImg.style.transform = lbZoom === 1 ? '' : 'scale(' + lbZoom.toFixed(2) + ')';
              if (lightboxZoomVal) lightboxZoomVal.textContent = Math.round(lbZoom * 100) + '%';
            }
            function openLbAt(idx) {
              if (!lightbox || !lightboxImg || figImgs.length === 0) return;
              lbIndex = ((idx % figImgs.length) + figImgs.length) % figImgs.length;
              lbZoom = 1;
              const img = figImgs[lbIndex];
              lightboxImg.src = img.src;
              lightboxImg.alt = img.alt || '';
              if (lightboxCap) lightboxCap.textContent = img.alt || 'Figure';
              if (lightboxIdx) lightboxIdx.textContent = figImgs.length > 1 ? (lbIndex + 1) + ' / ' + figImgs.length : '';
              if (lbPrevBtn) lbPrevBtn.disabled = figImgs.length <= 1;
              if (lbNextBtn) lbNextBtn.disabled = figImgs.length <= 1;
              applyLbZoom();
              lightbox.hidden = false;
            }
            function closeLightbox() {
              if (!lightbox) return;
              lightbox.hidden = true;
              lbZoom = 1;
              applyLbZoom();
              if (lightboxImg) lightboxImg.removeAttribute('src');
            }
            if (lbPrevBtn) lbPrevBtn.addEventListener('click', function() { openLbAt(lbIndex - 1); });
            if (lbNextBtn) lbNextBtn.addEventListener('click', function() { openLbAt(lbIndex + 1); });
            if (lbZoomIn) lbZoomIn.addEventListener('click', function() { lbZoom = Math.min(3, lbZoom + 0.25); applyLbZoom(); });
            if (lbZoomOut) lbZoomOut.addEventListener('click', function() { lbZoom = Math.max(0.5, lbZoom - 0.25); applyLbZoom(); });
            if (lbZoomReset) lbZoomReset.addEventListener('click', function() { lbZoom = 1; applyLbZoom(); });

            // Search filtering
            function applySearchFilter() {
              if (!searchInput) return;
              const q = searchInput.value.trim().toLowerCase();
              if (searchClear) searchClear.hidden = q.length === 0;
              const cards = Array.from(document.querySelectorAll('.exercise-card'));
              let visibleCount = 0;
              cards.forEach(function(card) {
                const hay = (card.getAttribute('data-ew-search') || '') + ' ' + (card.textContent || '').toLowerCase();
                const hit = !q || hay.indexOf(q) !== -1;
                card.hidden = !hit;
                if (hit) visibleCount += 1;
              });
              document.querySelectorAll('[data-ew-chapter-group]').forEach(function(sec) {
                const anyVis = Array.from(sec.querySelectorAll('.exercise-card')).some(function(c) { return !c.hidden; });
                sec.hidden = !anyVis;
              });
              if (searchEmpty) searchEmpty.hidden = visibleCount > 0 || cards.length === 0;
            }
            if (searchInput) {
              searchInput.addEventListener('input', applySearchFilter);
            }
            if (searchClear) {
              searchClear.addEventListener('click', function() {
                searchInput.value = '';
                applySearchFilter();
                searchInput.focus();
              });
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
            if (tocToggleBtn && tocRail) {
              tocToggleBtn.addEventListener('click', function() {
                const hidden = tocRail.classList.toggle('is-collapsed-mobile');
                tocToggleBtn.setAttribute('aria-pressed', hidden ? 'false' : 'true');
              });
            }

            // Active chapter observer
            const tocLinks = Array.from(document.querySelectorAll('.ew-toc-link'));
            if (tocLinks.length > 0 && typeof IntersectionObserver === 'function') {
              const io = new IntersectionObserver(function(entries) {
                entries.forEach(function(en) {
                  if (en.isIntersecting) {
                    const id = en.target.getAttribute('id');
                    tocLinks.forEach(function(lnk) {
                      lnk.classList.toggle('is-active', lnk.getAttribute('data-ew-toc-target') === id);
                    });
                  }
                });
              }, { rootMargin: '-18% 0px -68% 0px', threshold: 0 });
              document.querySelectorAll('[data-ew-chapter-group]').forEach(function(g) { io.observe(g); });
            }

            // Back to top button
            if (topBtn) {
              window.addEventListener('scroll', function() {
                topBtn.hidden = window.scrollY < 320;
              }, { passive: true });
              topBtn.addEventListener('click', function() {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              });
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
              const dBtn = e.target.closest('[data-ew-done-key]');
              if (dBtn) {
                const k = dBtn.getAttribute('data-ew-done-key');
                if (doneSet.has(k)) doneSet.delete(k);
                else doneSet.add(k);
                persistDone();
                syncDoneUi();
                return;
              }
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
              if (figBtn) {
                const img = figBtn.querySelector('img');
                const idx = img ? figImgs.indexOf(img) : -1;
                if (idx >= 0) openLbAt(idx);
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
              if (lightbox && !lightbox.hidden) {
                if (e.key === 'Escape') { closeLightbox(); return; }
                if (e.key === 'ArrowLeft') { openLbAt(lbIndex - 1); return; }
                if (e.key === 'ArrowRight') { openLbAt(lbIndex + 1); return; }
              }
              if (e.key === '/' && searchInput && document.activeElement !== searchInput && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                searchInput.focus();
              } else if (e.key === 'Escape' && searchInput && document.activeElement === searchInput && searchInput.value) {
                searchInput.value = '';
                applySearchFilter();
              }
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
<body class="${state.figuresKeepColor ? "figures-keep-color" : ""}${state.figuresKeepBrightness ? " figures-keep-brightness" : ""}" data-ew-hide-solutions="${showSolutions ? "false" : "true"}" data-ew-hide-hints="${showHints ? "false" : "true"}" data-ew-cols="${cols}">
  <header class="export-web-header">
    <div class="export-web-header-inner">
      <div class="export-web-brand">
        <span class="export-web-logo" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" aria-hidden="true"><path d="M16 4L19.4 12.6L28 16L19.4 19.4L16 28L12.6 19.4L4 16L12.6 12.6Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="miter" fill="none"/><circle cx="16" cy="16" r="2.2" fill="var(--accent, #c43626)"/></svg>
        </span>
        <span class="export-web-title">${escapeHtml(scopeLabel)}</span>
        <span class="export-web-meta tabular-nums">· ${filtered.length} ex. · ${escapeHtml(langBadgeText)}</span>
      </div>
      <div class="export-web-tools">
        <div class="ew-search-box">
          <svg class="ew-search-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="ew-search-input" class="ew-search-input" type="search" placeholder="${isFr ? "Filtrer (chapitre, ID, texte)… (/)" : "Filter (chapter, ID, text)… (/)"}" aria-label="${isFr ? "Filtrer les exercices" : "Filter exercises"}" />
          <button type="button" id="ew-search-clear" class="ew-search-clear" hidden aria-label="${isFr ? "Effacer" : "Clear"}">&times;</button>
        </div>
        <span id="ew-progress-readout" class="ew-progress-readout tabular-nums">0/${previewItems.length}</span>
        <div class="export-web-actions">
          ${hasChapters ? `<button type="button" id="ew-toc-toggle-btn" class="btn btn-secondary btn-compact" aria-pressed="true">${isFr ? "Sommaire" : "Chapters"}</button>` : ""}
          ${hasAnyHints ? `<button type="button" id="ew-hints-all-btn" class="btn btn-secondary btn-compact"></button>` : ""}
          <button type="button" id="ew-sol-all-btn" class="btn btn-secondary btn-compact"></button>
          <button type="button" id="ew-theme-btn" class="btn btn-secondary btn-compact">${theme === "dark" ? uiLabels.themeLight : uiLabels.themeDark}</button>
        </div>
      </div>
    </div>
  </header>
  <div class="export-web-shell">
    ${tocRailHtml}
    <main class="export-web-main">
      <div class="export-web-intro">
        <h1>${escapeHtml(scopeLabel)}</h1>
        <p>${filtered.length} ${isFr ? "exercices" : "exercises"} · ${escapeHtml(langBadgeText)} · ${cols} col · ${escapeHtml(todayStr)}</p>
      </div>
      <section class="exercises-list" aria-label="Exercise list">
        ${bodySectionsHtml || emptyStateHtml}
        ${searchEmptyHtml}
      </section>
      ${previewCapHtml}
      <footer class="footer">
        <p>${isFr ? "Starmath — Atelier bilingue d'exercices de mathématiques." : "Starmath — Bilingual Mathematics Exercise Workbench."}</p>
      </footer>
    </main>
  </div>
  <button type="button" id="ew-top-btn" class="ew-top-btn" hidden title="${isFr ? "Haut de page" : "Back to top"}" aria-label="${isFr ? "Haut de page" : "Back to top"}">↑</button>
  <div id="ew-lightbox" class="ew-lightbox" role="dialog" aria-modal="true" aria-label="Figure" hidden>
    <div class="ew-lightbox-card">
      <div class="ew-lightbox-head">
        <div class="ew-lightbox-meta">
          <span id="ew-lightbox-caption" class="ew-lightbox-caption">Figure</span>
          <span id="ew-lightbox-idx" class="ew-lightbox-idx tabular-nums"></span>
        </div>
        <div class="ew-lightbox-ctrls">
          <button type="button" id="ew-lb-prev" class="btn btn-secondary btn-compact" aria-label="Previous figure">&larr;</button>
          <button type="button" id="ew-lb-next" class="btn btn-secondary btn-compact" aria-label="Next figure">&rarr;</button>
          <button type="button" id="ew-lb-zoom-out" class="btn btn-secondary btn-compact" aria-label="Zoom out">&minus;</button>
          <button type="button" id="ew-lb-zoom-reset" class="btn btn-secondary btn-compact tabular-nums"><span id="ew-lb-zoom-val">100%</span></button>
          <button type="button" id="ew-lb-zoom-in" class="btn btn-secondary btn-compact" aria-label="Zoom in">+</button>
          <button type="button" id="ew-lightbox-close" class="btn btn-secondary btn-compact">${uiLabels.close}</button>
        </div>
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
      const { records: filtered, collection } = getExportScope();
      if (filtered.length === 0) {
        showToast("No exercises match the active filters");
        return;
      }
      const btn = triggerBtn instanceof HTMLElement ? triggerBtn : el.btnExportPreviewDownload;
      const labelEl = btn ? btn.querySelector("span") || btn : null;
      const origText = labelEl ? labelEl.textContent : "";
      if (btn) btn.disabled = true;
      if (labelEl) labelEl.textContent = "Preparing HTML…";
      const showModalLoader = Boolean(el.exportPreviewDialog && el.exportPreviewDialog.open);
      if (showModalLoader) {
        setExportPreviewStatus("Génération du fichier HTML Starmath…", true);
      }

      try {
        const { styleCss, katexCss, miniLogoDataUrl } = await ensureExportAssets({ inlineFonts: true });
        const standaloneDoc = buildEditorialHtmlDocument(filtered, {
          isPreview: false,
          collection,
          styleCss,
          katexCss,
          miniLogoDataUrl,
        });
        const fileName = `${getExportFileBaseName(collection)}.html`;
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
        if (showModalLoader) setExportPreviewStatus("", false);
        if (btn) btn.disabled = false;
        if (labelEl) labelEl.textContent = origText;
      }
    }

    function buildCustomizedJsonString(records, collection) {
      const lang = state.jsonExportLang || "both";
      const mapped = records.map((rec) => {
        const src = rec && rec.raw ? rec.raw : {};
        const obj = { ...src };
        if (lang === "en") {
          delete obj.statement_fr;
          delete obj.solution_fr;
          delete obj.statement_is_synthetic_fr;
          delete obj.solution_is_synthetic_fr;
          if (Array.isArray(obj.sub_questions)) {
            obj.sub_questions = obj.sub_questions.map((sq) => {
              const c = { ...sq };
              delete c.statement_fr;
              return c;
            });
          }
        } else if (lang === "fr") {
          delete obj.statement_en;
          delete obj.solution_en;
          delete obj.statement_is_synthetic_en;
          delete obj.solution_is_synthetic_en;
          if (Array.isArray(obj.sub_questions)) {
            obj.sub_questions = obj.sub_questions.map((sq) => {
              const c = { ...sq };
              delete c.statement_en;
              return c;
            });
          }
        }
        if (!state.jsonExportSolutions) {
          delete obj.solution_en;
          delete obj.solution_fr;
          delete obj.solution_is_synthetic_en;
          delete obj.solution_is_synthetic_fr;
        }
        if (!state.jsonExportHints) {
          delete obj.recommended_theorems;
        }
        if (!state.jsonExportFigures) {
          delete obj.figures;
        }
        if (state.jsonExportStatus && obj.exercise_id) {
          obj.progress = {
            status: getExerciseStatus(obj.exercise_id),
            solved_at: state.exerciseSolvedAt[obj.exercise_id] || null,
          };
        }
        return obj;
      });
      const payload = state.jsonExportMeta
        ? {
            generator: "Starmath",
            title: collection ? collection.name : getExportFileBaseName(collection),
            exported_at: new Date().toISOString(),
            count: mapped.length,
            lang,
            ...(collection
              ? {
                  collection: {
                    id: collection.id,
                    name: collection.name,
                    created_at: collection.created_at,
                  },
                }
              : {}),
            exercises: mapped,
          }
        : mapped;
      const indent = Number(state.jsonExportIndent) || 0;
      return JSON.stringify(payload, null, indent > 0 ? indent : undefined) + "\n";
    }

    function downloadCustomizedJson(triggerBtn) {
      const { records: filtered, collection, isSelectedOverride } = getExportScope();
      if (filtered.length === 0) {
        showToast("No exercises to export");
        return;
      }
      const payload = buildCustomizedJsonString(filtered, collection);
      const base = isSelectedOverride
        ? `${getExportFileBaseName(null)}-selection`
        : getExportFileBaseName(collection);
      const fileName = `${base}.json`;
      const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported ${fileName} (${filtered.length} ex.)`);
    }

    function syncExportPreviewControls() {
      const mode = state.exportPreviewMode;
      const isPdf = mode === "pdf";
      const isHtml = mode === "html";
      const isJson = mode === "json";
      const { records: filtered, collection, isSelectedOverride } = getExportScope();

      if (el.exportPreviewFmtBadge) {
        el.exportPreviewFmtBadge.textContent = isPdf ? "PDF" : isJson ? "JSON" : "HTML";
        el.exportPreviewFmtBadge.classList.toggle("is-pdf", isPdf);
        el.exportPreviewFmtBadge.classList.toggle("is-html", isHtml);
        el.exportPreviewFmtBadge.classList.toggle("is-json", isJson);
      }
      for (const b of el.epModeButtons || []) {
        const active = b.getAttribute("data-ep-mode") === mode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      }
      if (el.exportScopePill) {
        el.exportScopePill.hidden = !isSelectedOverride;
        if (el.exportScopePillText) {
          el.exportScopePillText.textContent = `${filtered.length} selected`;
        }
      }
      if (el.exportPreviewTitle) {
        const baseTitle = isPdf ? "PDF Export Preview" : isJson ? "JSON Export Preview" : "HTML Export Preview";
        el.exportPreviewTitle.textContent = collection ? `${baseTitle} — ${collection.name}` : baseTitle;
      }
      if (el.exportPreviewDownloadLabel) {
        el.exportPreviewDownloadLabel.textContent = isPdf
          ? "Download PDF (.pdf)"
          : isJson
            ? "Download JSON (.json)"
            : "Download HTML (.html)";
      }
      if (el.epZoomGroup) {
        el.epZoomGroup.hidden = isJson;
      }
      if (el.exportPreviewControlsPdf) el.exportPreviewControlsPdf.hidden = !isPdf;
      if (el.exportPreviewControlsHtml) el.exportPreviewControlsHtml.hidden = !isHtml;
      if (el.exportPreviewControlsJson) el.exportPreviewControlsJson.hidden = !isJson;
      if (el.exportCommonControls) el.exportCommonControls.hidden = isJson;
      syncCommonContentControls();
      if (typeof renderExportPresetBar === "function") renderExportPresetBar();

      if (isPdf) {
        const sizeLbl = state.pdfPageSize === "letter" ? "US Letter" : "A4";
        const marginLbl = state.pdfMargins === "custom" ? "Custom" : state.pdfMargins === "compact" ? "Compact" : state.pdfMargins === "wide" ? "Wide" : "Standard";
        const colorLbl =
          state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic"
            ? "Print Classic"
            : `Palette (${state.pdfPalette})`;
        if (el.exportPreviewMeta) {
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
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
        for (const inp of el.pdfRangeInputs || []) {
          const k = inp.getAttribute("data-pdf-range");
          if (k === "marginTopMm") inp.value = String(state.pdfMarginTopMm);
          else if (k === "marginRightMm") inp.value = String(state.pdfMarginRightMm);
          else if (k === "marginBottomMm") inp.value = String(state.pdfMarginBottomMm);
          else if (k === "marginLeftMm") inp.value = String(state.pdfMarginLeftMm);
          else if (k === "cardPaddingMm") inp.value = String(state.pdfCardPaddingMm);
          else if (k === "blockMarginMm") inp.value = String(state.pdfBlockMarginMm);
          else if (k === "solutionMarginMm") inp.value = String(state.pdfSolutionMarginMm);
          else if (k === "colGapMm") inp.value = String(state.pdfColGapMm);
          else if (k === "borderWidthMm") inp.value = String(state.pdfBorderWidthMm);
          else if (k === "lisiereWidthMm") inp.value = String(state.pdfLisiereWidthMm);
          else if (k === "subqGapMm") inp.value = String(state.pdfSubqGapMm);
        }
        for (const out of el.pdfRangeOutputs || []) {
          const k = out.getAttribute("data-pdf-out");
          if (k === "marginTopMm") out.textContent = `${state.pdfMarginTopMm}mm`;
          else if (k === "marginRightMm") out.textContent = `${state.pdfMarginRightMm}mm`;
          else if (k === "marginBottomMm") out.textContent = `${state.pdfMarginBottomMm}mm`;
          else if (k === "marginLeftMm") out.textContent = `${state.pdfMarginLeftMm}mm`;
          else if (k === "cardPaddingMm") out.textContent = `${state.pdfCardPaddingMm}mm`;
          else if (k === "blockMarginMm") out.textContent = `${state.pdfBlockMarginMm}mm`;
          else if (k === "solutionMarginMm") out.textContent = `${state.pdfSolutionMarginMm}mm`;
          else if (k === "colGapMm") out.textContent = `${state.pdfColGapMm}mm`;
          else if (k === "borderWidthMm") out.textContent = `${state.pdfBorderWidthMm}mm`;
          else if (k === "lisiereWidthMm") out.textContent = `${state.pdfLisiereWidthMm}mm`;
          else if (k === "subqGapMm") out.textContent = `${state.pdfSubqGapMm}mm`;
        }
        const rgbToHex = (arr) =>
          Array.isArray(arr) && arr.length === 3
            ? `#${arr.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("")}`
            : "#ffffff";
        const effPalKey =
          state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic" ? "print-classic" : state.pdfPalette;
        const effPal = PDF_PALETTES[effPalKey] || PDF_PALETTES.classic;
        const pdfSlotDefaults = {
          pdfCustomBg: rgbToHex(effPal.paper),
          pdfCustomText: rgbToHex(effPal.ink),
          pdfCustomAccent: rgbToHex(effPal.accent),
          pdfCustomCardBg: rgbToHex(effPal.solBg),
          pdfCustomBorder: rgbToHex(effPal.rule),
          pdfCustomLisiere: state.pdfCustomAccent || rgbToHex(effPal.solHeading),
        };
        for (const btn of el.colorSwatchButtons || []) {
          const spec = btn.getAttribute("data-color-picker") || "";
          if (!spec.startsWith("pdf:")) continue;
          const prop = spec.slice(4);
          const hex = state[prop] || pdfSlotDefaults[prop] || "#ffffff";
          const chip = btn.querySelector(".ep-color-chip");
          const hexEl = btn.querySelector(".ep-color-hex");
          if (chip) chip.style.backgroundColor = hex;
          if (hexEl) hexEl.textContent = hex.toUpperCase();
          btn.classList.toggle("is-custom", Boolean(state[prop]));
        }
        for (const btn of el.pdfSegButtons || []) {
          const sk = btn.getAttribute("data-pdf-seg");
          const sv = btn.getAttribute("data-val");
          let on = null;
          if (sk === "headerAlign") on = sv === state.pdfHeaderAlign;
          else if (sk === "subqStyle") on = sv === state.pdfSubqStyle;
          else if (sk === "subqLabels") on = sv === state.pdfSubqLabels;
          else if (sk === "shadow") on = sv === state.pdfShadow;
          else if (sk === "effect") on = sv === state.pdfEffect;
          else if (sk === "groupBy") on = sv === state.pdfGroupBy;
          if (on !== null) {
            btn.classList.toggle("is-active", on);
            btn.setAttribute("aria-pressed", on ? "true" : "false");
          }
        }
        for (const btn of el.pdfBoolButtons || []) {
          if (btn.getAttribute("data-pdf-bool") === "showProvSubtitles") {
            const on = Boolean(state.pdfShowProvSubtitles);
            btn.classList.toggle("is-active", on);
            btn.setAttribute("aria-pressed", on ? "true" : "false");
          }
        }
        if (typeof renderMetaOrderChips === "function") renderMetaOrderChips("pdf");
        if (el.btnEpToc) el.btnEpToc.setAttribute("aria-pressed", state.pdfShowToc ? "true" : "false");
        if (el.btnEpSolutions) el.btnEpSolutions.setAttribute("aria-pressed", state.showSolutions ? "true" : "false");
        if (el.btnEpHints) el.btnEpHints.setAttribute("aria-pressed", state.showHints ? "true" : "false");
        if (el.btnEpMeta) el.btnEpMeta.setAttribute("aria-pressed", state.pdfShowMeta ? "true" : "false");
      } else if (isHtml) {
        const langLbl = state.langMode === "both" ? "EN | FR" : state.langMode.toUpperCase();
        const themeLbl = state.htmlExportTheme === "dark" ? "Dark" : "Light";
        const colLbl = `${state.pdfColumns} col`;
        const fontLbl = state.pdfBodyFont === "mono" ? "Mono" : state.pdfBodyFont === "serif" || state.pdfBodyFont === "editorial" ? "Serif" : "Sans";
        const marginLbl = state.pdfMargins === "custom" ? "Custom margins"
          : state.pdfMargins === "compact" ? "Compact margins"
          : state.pdfMargins === "wide" ? "Wide margins" : "Standard margins";
        if (el.exportPreviewMeta) {
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${langLbl} · ${themeLbl} · ${colLbl} · ${marginLbl} · ${fontLbl} · ${state.pdfFontSize}pt`;
        }
        for (const b of el.epHtmlThemeButtons) {
          const active = b.getAttribute("data-ep-html-theme") === state.htmlExportTheme;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlColButtons) {
          const active = Number(b.getAttribute("data-ep-html-col")) === state.htmlExportCols;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlFontButtons) {
          const active = b.getAttribute("data-ep-html-font") === state.htmlExportFont;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlFigSizeButtons) {
          const active = b.getAttribute("data-ep-html-figsize") === state.htmlExportFigSize;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlBorderButtons || []) {
          const active = b.getAttribute("data-ep-html-border") === state.htmlExportBorder;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlSubqStyleButtons || []) {
          const active = b.getAttribute("data-ep-html-subq-style") === state.htmlExportSubqStyle;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlSubqLabelButtons || []) {
          const active = b.getAttribute("data-ep-html-subq-labels") === state.htmlExportSubqLabels;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlShadowButtons || []) {
          const active = b.getAttribute("data-ep-html-shadow") === state.htmlExportShadow;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlEffectButtons || []) {
          const active = b.getAttribute("data-ep-html-effect") === state.htmlExportEffect;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epHtmlGroupByButtons || []) {
          const active = b.getAttribute("data-ep-html-groupby") === state.htmlExportGroupBy;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const inp of el.htmlRangeInputs || []) {
          const k = inp.getAttribute("data-html-range");
          if (k === "margin") inp.value = String(state.htmlExportMargin);
          else if (k === "cardPad") inp.value = String(state.htmlExportCardPad);
          else if (k === "blockMargin") inp.value = String(state.htmlExportBlockMargin);
          else if (k === "solutionMargin") inp.value = String(state.htmlExportSolutionMargin);
          else if (k === "cardGap") inp.value = String(state.htmlExportCardGap);
          else if (k === "fontSize") inp.value = String(state.htmlExportFontSize);
          else if (k === "lineHeight") inp.value = String(state.htmlExportLineHeight);
          else if (k === "radius") inp.value = String(state.htmlExportRadius);
          else if (k === "maxWidth") inp.value = String(state.htmlExportMaxWidth);
          else if (k === "lisiereWidth") inp.value = String(state.htmlExportLisiereWidth);
          else if (k === "subqGap") inp.value = String(state.htmlExportSubqGap);
        }
        for (const out of el.htmlRangeOutputs || []) {
          const k = out.getAttribute("data-html-out");
          if (k === "margin") out.textContent = `${state.htmlExportMargin}px`;
          else if (k === "cardPad") out.textContent = `${state.htmlExportCardPad}px`;
          else if (k === "blockMargin") out.textContent = `${state.htmlExportBlockMargin}px`;
          else if (k === "solutionMargin") out.textContent = `${state.htmlExportSolutionMargin}px`;
          else if (k === "cardGap") out.textContent = `${state.htmlExportCardGap}px`;
          else if (k === "fontSize") out.textContent = `${state.htmlExportFontSize}px`;
          else if (k === "lineHeight") out.textContent = `${state.htmlExportLineHeight}`;
          else if (k === "radius") out.textContent = `${state.htmlExportRadius}px`;
          else if (k === "maxWidth") out.textContent = `${state.htmlExportMaxWidth}px`;
          else if (k === "lisiereWidth") out.textContent = `${state.htmlExportLisiereWidth}px`;
          else if (k === "subqGap") out.textContent = `${state.htmlExportSubqGap}px`;
        }
        const isDarkHtml = state.htmlExportTheme === "dark";
        const htmlSlotDefaults = {
          htmlExportBg: isDarkHtml ? "#111419" : "#ffffff",
          htmlExportText: isDarkHtml ? "#e8edf3" : "#15181e",
          htmlExportAccent: isDarkHtml ? "#e05a47" : "#c43626",
          htmlExportCardBg: isDarkHtml ? "#171b22" : "#f6f7f9",
          htmlExportBorderColor: isDarkHtml ? "#2c3340" : "#d5dae1",
          htmlExportLisiereColor: state.htmlExportAccent || (isDarkHtml ? "#e05a47" : "#c43626"),
        };
        for (const btn of el.colorSwatchButtons || []) {
          const spec = btn.getAttribute("data-color-picker") || "";
          if (!spec.startsWith("html:")) continue;
          const prop = spec.slice(5);
          const hex = state[prop] || htmlSlotDefaults[prop] || "#ffffff";
          const chip = btn.querySelector(".ep-color-chip");
          const hexEl = btn.querySelector(".ep-color-hex");
          if (chip) chip.style.backgroundColor = hex;
          if (hexEl) hexEl.textContent = hex.toUpperCase();
          btn.classList.toggle("is-custom", Boolean(state[prop]));
        }
        if (el.btnEpHtmlLisiere) {
          const lisOn = state.htmlExportLisiere !== false;
          el.btnEpHtmlLisiere.classList.toggle("is-active", lisOn);
          el.btnEpHtmlLisiere.setAttribute("aria-pressed", lisOn ? "true" : "false");
        }
        if (el.btnEpHtmlProvSub) {
          const psOn = Boolean(state.htmlExportProvSubtitles);
          el.btnEpHtmlProvSub.classList.toggle("is-active", psOn);
          el.btnEpHtmlProvSub.setAttribute("aria-pressed", psOn ? "true" : "false");
        }
        if (typeof renderMetaOrderChips === "function") renderMetaOrderChips("html");
        if (el.btnEpHtmlToc) el.btnEpHtmlToc.setAttribute("aria-pressed", state.htmlExportToc ? "true" : "false");
        if (el.btnEpHtmlSolutions) el.btnEpHtmlSolutions.setAttribute("aria-pressed", state.showSolutions ? "true" : "false");
        if (el.btnEpHtmlHints) el.btnEpHtmlHints.setAttribute("aria-pressed", state.showHints ? "true" : "false");
        if (el.btnEpHtmlKeepFigColors) el.btnEpHtmlKeepFigColors.setAttribute("aria-pressed", state.figuresKeepColor ? "true" : "false");
      } else if (isJson) {
        const langLbl = state.jsonExportLang === "both" ? "EN | FR" : state.jsonExportLang.toUpperCase();
        const fmtLbl = state.jsonExportIndent === 0 ? "Minified" : `${state.jsonExportIndent} sp`;
        for (const b of el.epJsonLangButtons || []) {
          const active = b.getAttribute("data-ep-json-lang") === state.jsonExportLang;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        for (const b of el.epJsonIndentButtons || []) {
          const active = Number(b.getAttribute("data-ep-json-indent")) === state.jsonExportIndent;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        }
        if (el.btnEpJsonMeta) el.btnEpJsonMeta.setAttribute("aria-pressed", state.jsonExportMeta ? "true" : "false");
        if (el.btnEpJsonSolutions) el.btnEpJsonSolutions.setAttribute("aria-pressed", state.jsonExportSolutions ? "true" : "false");
        if (el.btnEpJsonHints) el.btnEpJsonHints.setAttribute("aria-pressed", state.jsonExportHints ? "true" : "false");
        if (el.btnEpJsonFigures) el.btnEpJsonFigures.setAttribute("aria-pressed", state.jsonExportFigures ? "true" : "false");
        if (el.btnEpJsonStatus) el.btnEpJsonStatus.setAttribute("aria-pressed", state.jsonExportStatus ? "true" : "false");
        if (el.exportPreviewMeta) {
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${langLbl} · ${fmtLbl}`;
        }
      }
    }

    function getPreviewInitialLimit() {
      const cols = state.pdfColumns === 3 ? 3 : state.pdfColumns === 2 ? 2 : 1;
      const base = 14;
      const langFactor = state.langMode === "both" ? 0.6 : 1;
      const sizeFactor = state.pdfFontSize >= 12 ? 0.8 : state.pdfFontSize <= 9 ? 1.2 : 1;
      return Math.max(4, Math.min(48, Math.round(base * cols * langFactor * sizeFactor)));
    }
    let previewRenderToken = 0;
    let previewShowAll = false;
    let previewPdfBlobUrl = "";
    let previewPdfDebounceTimer = null;
    let previewLoaderHideTimer = null;
    let activePdfJsDoc = null;
    let activePdfJsTask = null;
    let activePdfJsSig = "";
    let pdfCanvasRenderToken = 0;

    function revokePreviewPdfUrl() {
      if (previewPdfBlobUrl) {
        try {
          URL.revokeObjectURL(previewPdfBlobUrl);
        } catch (_err) {}
        previewPdfBlobUrl = "";
      }
    }

    async function destroyActivePdfJsDoc() {
      const taskToDestroy = activePdfJsTask;
      const docToDestroy = activePdfJsDoc;
      activePdfJsTask = null;
      activePdfJsDoc = null;
      activePdfJsSig = "";
      if (taskToDestroy && typeof taskToDestroy.destroy === "function") {
        try {
          await taskToDestroy.destroy();
        } catch (_err) {}
      } else if (docToDestroy && typeof docToDestroy.destroy === "function") {
        try {
          await docToDestroy.destroy();
        } catch (_err) {}
      }
    }

    async function ensurePdfJsLib() {
      if (typeof window !== "undefined" && window.pdfjsLib && typeof window.pdfjsLib.getDocument === "function") {
        return window.pdfjsLib;
      }
      const mod = await import("./assets/pdf/pdf.min.mjs").catch(() =>
        import("./public/assets/pdf/pdf.min.mjs")
      );
      if (mod && mod.GlobalWorkerOptions && !mod.GlobalWorkerOptions.workerSrc) {
        const base = window.location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
        mod.GlobalWorkerOptions.workerSrc = `${base}public/assets/pdf/pdf.worker.min.mjs`;
      }
      if (typeof window !== "undefined") window.pdfjsLib = mod;
      return mod;
    }

    async function renderPdfJsPages(pdfDocProxy, token) {
      const container = el.pdfPreviewPages;
      if (!container || !pdfDocProxy) return;
      const myRenderToken = ++pdfCanvasRenderToken;
      const zoom = Math.min(2.5, Math.max(0.4, Number(state.exportPreviewZoom) || 1));
      const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
      const total = pdfDocProxy.numPages || 0;
      const frag = document.createDocumentFragment();
      const pageCanvases = [];

      for (let pageNum = 1; pageNum <= total; pageNum += 1) {
        const page = await pdfDocProxy.getPage(pageNum);
        if (token !== previewRenderToken || myRenderToken !== pdfCanvasRenderToken || state.exportPreviewMode !== "pdf") {
          return;
        }
        const cssScale = zoom * 1.2;
        const viewport = page.getViewport({ scale: cssScale });
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        const wrap = document.createElement("div");
        wrap.className = "pdf-preview-page-wrap";
        wrap.style.width = `${Math.round(viewport.width)}px`;
        wrap.style.height = `${Math.round(viewport.height)}px`;

        const canvas = document.createElement("canvas");
        canvas.className = "pdf-preview-page-canvas";
        canvas.width = Math.max(1, Math.round(renderViewport.width));
        canvas.height = Math.max(1, Math.round(renderViewport.height));
        canvas.style.width = `${Math.round(viewport.width)}px`;
        canvas.style.height = `${Math.round(viewport.height)}px`;
        canvas.setAttribute("aria-label", `PDF page ${pageNum} of ${total}`);

        const badge = document.createElement("span");
        badge.className = "pdf-preview-page-badge tabular-nums";
        badge.textContent = `${pageNum} / ${total}`;

        wrap.appendChild(canvas);
        wrap.appendChild(badge);
        frag.appendChild(wrap);
        pageCanvases.push({ page, canvas, renderViewport });
      }

      container.innerHTML = "";
      container.appendChild(frag);

      for (const item of pageCanvases) {
        if (token !== previewRenderToken || myRenderToken !== pdfCanvasRenderToken || state.exportPreviewMode !== "pdf") {
          return;
        }
        const ctx = item.canvas.getContext("2d");
        if (!ctx) continue;
        await item.page.render({
          canvasContext: ctx,
          viewport: item.renderViewport,
        }).promise;
      }
    }

    function setExportPreviewStatus(message, visible) {
      if (!el.exportPreviewStatus) return;
      if (el.exportPreviewStatusText && message) {
        el.exportPreviewStatusText.textContent = message;
      } else if (!el.exportPreviewStatusText && message) {
        el.exportPreviewStatus.textContent = message;
      }
      const isErr = Boolean(visible && typeof message === "string" && /^Erreur\b/i.test(message));
      el.exportPreviewStatus.classList.toggle("is-error", isErr);
      el.exportPreviewStatus.hidden = !visible;
    }

    function updatePdfPreviewMeta(result) {
      if (!el.exportPreviewMeta || state.exportPreviewMode !== "pdf") return;
      const { records: filtered } = getExportScope();
      const sizeLbl = state.pdfPageSize === "letter" ? "US Letter" : "A4";
      const marginLbl = state.pdfMargins === "custom" ? "Custom" : state.pdfMargins === "compact" ? "Compact" : state.pdfMargins === "wide" ? "Wide" : "Standard";
      const colorLbl =
        state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic"
          ? "Print Classic"
          : `Palette (${state.pdfPalette})`;
      const total = result && Number.isFinite(result.totalExercises) ? result.totalExercises : filtered.length;
      const fullTotal = result && Number.isFinite(result.fullTotalExercises) ? result.fullTotalExercises : filtered.length;
      const countLbl = total < fullTotal ? `Aperçu ${total}/${fullTotal} ex.` : `${total} ex.`;
      if (result && result.ok) {
        const sizeLabel =
          result.sizeBytes >= 1024 * 1024
            ? `${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
            : `${Math.max(1, Math.round(result.sizeBytes / 1024))} KB`;
        el.exportPreviewMeta.textContent = `${result.pageCount} page${result.pageCount > 1 ? "s" : ""} · ${sizeLabel} · ${result.elapsedMs} ms · ${countLbl} · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
      } else {
        el.exportPreviewMeta.textContent = `${countLbl} · ${sizeLbl} · ${marginLbl} · ${colorLbl}`;
      }
    }

    function patchExportPreviewInPlace(opts = {}) {
      const iframe = el.exportPreviewFrame;
      if (!iframe || !state.exportPreviewMode) return false;
      if (state.exportPreviewMode === "pdf") {
        // Real PDF preview renders as an application/pdf Blob — never patch as HTML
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
        doc.body.classList.toggle("figures-keep-color", Boolean(state.figuresKeepColor));
        doc.body.classList.toggle("figures-keep-brightness", Boolean(state.figuresKeepBrightness));
        const isFr = state.langMode === "fr";
        const themeBtn = doc.getElementById("ew-theme-btn");
        if (themeBtn) {
          themeBtn.textContent = nextTheme === "dark" ? (isFr ? "Clair" : "Light") : (isFr ? "Sombre" : "Dark");
        }
        if (opts.updateVars) {
          const figSz = state.htmlExportFigSize;
          doc.documentElement.style.setProperty("--ew-fig-w", figSz === "small" ? "55%" : figSz === "full" ? "100%" : "80%");
          doc.documentElement.style.setProperty("--ew-fig-maxh", figSz === "small" ? "170px" : figSz === "full" ? "520px" : "270px");
          doc.documentElement.style.setProperty("--ew-float-w", figSz === "small" ? "24%" : figSz === "full" ? "44%" : "34%");
          doc.documentElement.style.setProperty("--ew-float-maxh", figSz === "small" ? "160px" : figSz === "full" ? "380px" : "245px");
          const colCount = state.pdfColumns === 3 ? 3 : state.pdfColumns === 2 ? 2 : 1;
          doc.body.setAttribute("data-ew-cols", String(colCount));
          doc.documentElement.style.setProperty("--ew-font-body", PDF_BODY_FONT_CSS[state.pdfBodyFont] || PDF_BODY_FONT_CSS.serif);
          doc.documentElement.style.setProperty("--ew-math-font", resolvePdfMathFontCss() || "inherit");
          const basePt = colCount === 3 ? 7.2 : colCount === 2 ? 8.1 : 9.3;
          const previewPx = basePt * ((Number(state.pdfFontSize) || 10) / 10) *
            ((Number(state.comfortFontScale) || 100) / 100) * (4 / 3);
          doc.documentElement.style.setProperty("--ew-font-size", previewPx.toFixed(2) + "px");
          doc.querySelectorAll(".ew-cards-grid").forEach((g) => {
            g.style.display = "block";
            g.style.columnCount = String(colCount);
            g.style.gridTemplateColumns = "";
          });
        }
        syncExportPreviewControls();
        return true;
      }
      return false;
    }

    function syncExportPreviewZoomUi() {
      const z = Math.min(2.5, Math.max(0.4, Number(state.exportPreviewZoom) || 1));
      state.exportPreviewZoom = z;
      if (el.btnEpZoomReset) el.btnEpZoomReset.textContent = `${Math.round(z * 100)}%`;
      if (el.btnEpZoomOut) el.btnEpZoomOut.disabled = z <= 0.41;
      if (el.btnEpZoomIn) el.btnEpZoomIn.disabled = z >= 2.49;
    }

    function applyExportPreviewZoom() {
      syncExportPreviewZoomUi();
      if (state.exportPreviewMode === "pdf") {
        if (activePdfJsDoc) {
          renderPdfJsPages(activePdfJsDoc, previewRenderToken).catch(() => {});
        }
        return;
      }
      const iframe = el.exportPreviewFrame;
      if (!iframe) return;
      let doc;
      try {
        doc = iframe.contentDocument;
      } catch (_err) {
        return;
      }
      if (!doc || !doc.documentElement) return;
      doc.documentElement.style.zoom = Math.abs(state.exportPreviewZoom - 1) < 0.005 ? "" : String(state.exportPreviewZoom);
    }

    function setExportPreviewZoom(nextZoom) {
      const clamped = Math.min(2.5, Math.max(0.4, Math.round(Number(nextZoom) * 100) / 100));
      if (!Number.isFinite(clamped)) return;
      state.exportPreviewZoom = clamped;
      applyExportPreviewZoom();
    }

    function fitExportPreviewZoom() {
      if (state.exportPreviewMode === "pdf") {
        const viewer = el.pdfPreviewViewer;
        const pageWPx = (state.pdfPageSize === "letter" ? 612 : 595.28) * 1.2;
        const avail = Math.max(240, ((viewer && viewer.clientWidth) || 720) - 56);
        setExportPreviewZoom(avail / pageWPx);
        return;
      }
      const iframe = el.exportPreviewFrame;
      if (!iframe) return;
      let targetW = state.htmlExportToc ? 1240 : 1040;
      try {
        const doc = iframe.contentDocument;
        const sheet = doc ? doc.querySelector(".main-content, .export-web-shell") : null;
        if (sheet && sheet.offsetWidth > 100) {
          targetW = sheet.offsetWidth;
        }
      } catch (_err) {}
      const avail = Math.max(240, (iframe.clientWidth || 720) - 36);
      setExportPreviewZoom(avail / targetW);
    }

    function getPreviewPdfMaxExercises() {
      const baseRows = state.pdfPageSize === "letter" ? 24 : 26;
      const colFactor = state.pdfColumns === 3 ? 2.8 : state.pdfColumns === 2 ? 1.7 : 1;
      const langFactor = state.langMode === "both" ? 0.55 : 1;
      const marginFactor = state.pdfMargins === "compact" ? 1.15 : state.pdfMargins === "wide" ? 0.85 : 1;
      const solFactor = state.showSolutions ? 0.6 : 1;
      return Math.max(1, Math.min(24, Math.round(baseRows * colFactor * langFactor * marginFactor * solFactor)));
    }

    async function renderPdfPreviewNow(token) {
      if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
      const fullPdfData = buildCurrentPdfData();
      const previewRecords = fullPdfData.records.slice(0, getPreviewPdfMaxExercises());
      const pdfData = { ...fullPdfData, records: previewRecords };
      const pdfConfig = buildCurrentPdfConfig();
      const sig = `preview3::${pdfData.records.map((r) => r.key).join(",")}::${JSON.stringify(pdfConfig)}`;
      let result =
        cachedPreviewPdf.signature === sig && cachedPreviewPdf.result && cachedPreviewPdf.result.ok
          ? cachedPreviewPdf.result
          : null;
      if (!result) {
        const generated = await generateCustomPdf(pdfData, pdfConfig);
        if (generated && generated.ok) {
          result = { ...generated, fullTotalExercises: fullPdfData.records.length };
          cachedPreviewPdf = { signature: sig, result };
        } else {
          result = generated;
        }
      }
      if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
      if (!result || !result.ok || !result.bytes) {
        setExportPreviewStatus(
          `Erreur PDF : ${(result && result.error) || "génération impossible"}`,
          true
        );
        return;
      }

      if (el.exportPreviewFrame) {
        el.exportPreviewFrame.hidden = true;
        el.exportPreviewFrame.removeAttribute("src");
        el.exportPreviewFrame.removeAttribute("srcdoc");
      }
      if (el.pdfPreviewViewer) {
        el.pdfPreviewViewer.hidden = false;
      }

      const pdfjsLib = await ensurePdfJsLib();
      if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;

      if (!activePdfJsDoc || activePdfJsSig !== sig) {
        await destroyActivePdfJsDoc();
        if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
        const loadingTask = pdfjsLib.getDocument({ data: result.bytes.slice() });
        activePdfJsTask = loadingTask;
        activePdfJsDoc = await loadingTask.promise;
        activePdfJsSig = sig;
      }
      await renderPdfJsPages(activePdfJsDoc, token);
      if (token !== previewRenderToken || state.exportPreviewMode !== "pdf") return;
      updatePdfPreviewMeta(result);
      setExportPreviewStatus("", false);
    }

    function refreshExportPreview(opts = {}) {
      if (!el.exportPreviewFrame || !state.exportPreviewMode) return;
      if (previewPdfDebounceTimer) {
        window.clearTimeout(previewPdfDebounceTimer);
        previewPdfDebounceTimer = null;
      }
      if (previewLoaderHideTimer) {
        window.clearTimeout(previewLoaderHideTimer);
        previewLoaderHideTimer = null;
      }
      const token = ++previewRenderToken;
      syncExportPreviewControls();
      syncExportPreviewZoomUi();
      const { records: filtered, collection } = getExportScope();
      const modeSnapshot = state.exportPreviewMode;
      const showAllSnapshot = previewShowAll;

      setExportPreviewStatus(
        modeSnapshot === "pdf"
          ? "Génération du PDF vectoriel Starmath…"
          : modeSnapshot === "json"
            ? "Préparation de l’aperçu JSON…"
            : "Préparation de l’aperçu HTML Starmath…",
        modeSnapshot !== "json"
      );

      if (modeSnapshot === "json") {
        destroyActivePdfJsDoc();
        if (el.pdfPreviewViewer) el.pdfPreviewViewer.hidden = true;
        if (el.pdfPreviewPages) el.pdfPreviewPages.innerHTML = "";
        if (el.exportPreviewFrame) {
          el.exportPreviewFrame.hidden = true;
          el.exportPreviewFrame.removeAttribute("src");
          el.exportPreviewFrame.removeAttribute("srcdoc");
        }
        if (el.jsonPreviewViewer) el.jsonPreviewViewer.hidden = false;
        const jsonText = buildCustomizedJsonString(filtered, collection);
        const kb = Math.max(1, Math.round((new Blob([jsonText]).size) / 1024));
        if (el.jsonPreviewCode) {
          el.jsonPreviewCode.textContent = jsonText.length > 180000
            ? jsonText.slice(0, 180000) + "\n… (preview truncated — download includes full JSON)"
            : jsonText;
        }
        if (el.exportPreviewMeta) {
          const langLbl = state.jsonExportLang === "both" ? "EN | FR" : state.jsonExportLang.toUpperCase();
          el.exportPreviewMeta.textContent = `${filtered.length} ex. · ${kb} KB · ${langLbl}`;
        }
        setExportPreviewStatus("", false);
        return;
      }

      if (el.jsonPreviewViewer) el.jsonPreviewViewer.hidden = true;

      if (modeSnapshot === "pdf") {
        if (el.exportPreviewFrame) {
          el.exportPreviewFrame.hidden = true;
          el.exportPreviewFrame.removeAttribute("src");
          el.exportPreviewFrame.removeAttribute("srcdoc");
        }
        if (el.pdfPreviewViewer) {
          el.pdfPreviewViewer.hidden = false;
        }
        const run = () => {
          renderPdfPreviewNow(token).catch((err) => {
            if (token !== previewRenderToken) return;
            setExportPreviewStatus(
              `Erreur PDF : ${err && err.message ? err.message : String(err)}`,
              true
            );
          });
        };
        if (opts.debounce) {
          previewPdfDebounceTimer = window.setTimeout(() => {
            previewPdfDebounceTimer = null;
            run();
          }, 140);
        } else {
          window.requestAnimationFrame(run);
        }
        return;
      }

      destroyActivePdfJsDoc();
      if (el.pdfPreviewViewer) el.pdfPreviewViewer.hidden = true;
      if (el.pdfPreviewPages) el.pdfPreviewPages.innerHTML = "";
      if (el.exportPreviewFrame) el.exportPreviewFrame.hidden = false;
      window.requestAnimationFrame(() => {
        if (token !== previewRenderToken || state.exportPreviewMode !== "html") return;
        const docHtml = buildEditorialHtmlDocument(filtered, { isPreview: true, showAll: showAllSnapshot, collection });
        el.exportPreviewFrame.removeAttribute("src");
        el.exportPreviewFrame.setAttribute("type", "text/html");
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

    function openExportPreview(mode, collectionId = "", selectedOnly = false) {
      state.exportSelectedOnly = Boolean(selectedOnly);
      state.exportCollectionId = !selectedOnly && typeof collectionId === "string" ? collectionId : "";
      const { records: filtered, collection } = getExportScope();
      if (filtered.length === 0) {
        state.exportCollectionId = "";
        state.exportSelectedOnly = false;
        showToast(
          collection
            ? `Collection "${collection.name}" has no loaded exercises to export`
            : "No exercises match the active filters"
        );
        return;
      }
      if (!el.exportPreviewDialog) return;
      previewShowAll = false;
      state.exportPreviewMode = mode === "html" ? "html" : mode === "json" ? "json" : "pdf";
      if (state.exportPreviewMode === "html") {
        state.htmlExportTheme = state.theme;
        state.htmlExportFigSize = state.pdfFigureSize || "medium";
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
        state.exportCollectionId = "";
        state.exportSelectedOnly = false;
        previewShowAll = false;
        previewRenderToken += 1;
        if (previewPdfDebounceTimer) {
          window.clearTimeout(previewPdfDebounceTimer);
          previewPdfDebounceTimer = null;
        }
        if (previewLoaderHideTimer) {
          window.clearTimeout(previewLoaderHideTimer);
          previewLoaderHideTimer = null;
        }
        setExportPreviewStatus("", false);
        revokePreviewPdfUrl();
        destroyActivePdfJsDoc();
        pdfCanvasRenderToken += 1;
        if (el.pdfPreviewPages) el.pdfPreviewPages.innerHTML = "";
        if (el.pdfPreviewViewer) el.pdfPreviewViewer.hidden = true;
        if (el.jsonPreviewViewer) el.jsonPreviewViewer.hidden = true;
        if (el.exportPreviewFrame) {
          el.exportPreviewFrame.hidden = true;
          el.exportPreviewFrame.removeAttribute("src");
          el.exportPreviewFrame.removeAttribute("srcdoc");
        }
      });
      el.exportPreviewDialog.addEventListener("click", (e) => {
        if (e.target === el.exportPreviewDialog) {
          el.exportPreviewDialog.close();
        }
      });

      // Resize the settings pane, not the rendered document.
      // The preview stage fills the remaining space and keeps its zoom.
      if (el.exportPreviewResizer) {
        const settingsPane = el.exportPreviewDialog.querySelector("#export-preview-settings");
        const previewStage = el.exportPreviewDialog.querySelector("#export-preview-stage");
        const minSettingsHeight = 84;
        const minPreviewHeight = 120;

        const getResizeBounds = () => {
          const card = el.exportPreviewDialog.querySelector(".export-preview-card");
          const header = el.exportPreviewDialog.querySelector(".export-preview-header");
          if (!card || !header || !settingsPane || !previewStage) return null;
          const fixedHeight = header.offsetHeight + el.exportPreviewResizer.offsetHeight;
          const maxSettingsHeight = Math.max(
            minSettingsHeight,
            card.clientHeight - fixedHeight - minPreviewHeight
          );
          return { card, min: minSettingsHeight, max: maxSettingsHeight };
        };

        const currentSettingsHeight = () => settingsPane
          ? settingsPane.getBoundingClientRect().height
          : minSettingsHeight;

        const setSettingsHeight = (nextHeight) => {
          const bounds = getResizeBounds();
          if (!bounds) return;
          const height = Math.round(Math.max(bounds.min, Math.min(bounds.max, nextHeight)));
          settingsPane.style.flex = "0 0 " + height + "px";
          settingsPane.style.height = height + "px";
          settingsPane.style.maxHeight = height + "px";
          settingsPane.style.overflowY = "auto";
          el.exportPreviewResizer.setAttribute("aria-valuenow", String(
            Math.round((height / Math.max(1, bounds.card.clientHeight)) * 100)
          ));
          el.exportPreviewResizer.setAttribute("aria-valuetext", height + " pixels of settings");
          el.exportPreviewDialog.classList.add("is-preview-resized");
          return height;
        };

        let resizePointerId = null;
        let resizeStartY = 0;
        let resizeStartHeight = 0;

        el.exportPreviewResizer.addEventListener("pointerdown", (event) => {
          if (event.button !== undefined && event.button !== 0) return;
          if (!event.isPrimary) return;
          const bounds = getResizeBounds();
          if (!bounds) return;
          resizePointerId = event.pointerId;
          resizeStartY = event.clientY;
          resizeStartHeight = Math.max(
            bounds.min,
            Math.min(bounds.max, currentSettingsHeight())
          );
          el.exportPreviewDialog.classList.add("is-resizing-preview");
          try { el.exportPreviewResizer.setPointerCapture(event.pointerId); } catch (_err) {}
          event.preventDefault();
        });

        const onPreviewResizeMove = (event) => {
          if (resizePointerId === null || event.pointerId !== resizePointerId) return;
          event.preventDefault();
          // Drag down = settings pane grows = divider and preview move down.
          setSettingsHeight(resizeStartHeight + event.clientY - resizeStartY);
        };

        const finishPreviewResize = (event) => {
          if (resizePointerId === null || (event && event.pointerId !== resizePointerId)) return;
          const pointerId = resizePointerId;
          resizePointerId = null;
          try {
            if (el.exportPreviewResizer.hasPointerCapture(pointerId)) {
              el.exportPreviewResizer.releasePointerCapture(pointerId);
            }
          } catch (_err) {}
          el.exportPreviewDialog.classList.remove("is-resizing-preview");
        };

        window.addEventListener("pointermove", onPreviewResizeMove, { passive: false });
        window.addEventListener("pointerup", finishPreviewResize);
        window.addEventListener("pointercancel", finishPreviewResize);
        el.exportPreviewResizer.addEventListener("lostpointercapture", finishPreviewResize);

        el.exportPreviewResizer.addEventListener("keydown", (event) => {
          const bounds = getResizeBounds();
          if (!bounds) return;
          let next = currentSettingsHeight();
          if (event.key === "ArrowDown" || event.key === "ArrowRight") next += event.shiftKey ? 80 : 28;
          else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next -= event.shiftKey ? 80 : 28;
          else if (event.key === "Home") next = bounds.min;
          else if (event.key === "End") next = bounds.max;
          else return;
          event.preventDefault();
          setSettingsHeight(next);
        });
      }

      const setPreviewFullscreen = (enabled) => {
        const active = Boolean(enabled);
        el.exportPreviewDialog.classList.toggle("is-fullscreen", active);
        if (el.btnExportPreviewFullscreen) {
          el.btnExportPreviewFullscreen.setAttribute("aria-pressed", active ? "true" : "false");
          const label = el.btnExportPreviewFullscreen.querySelector("[data-fullscreen-label]");
          if (label) label.textContent = active
            ? (state.langMode === "fr" ? "Réduire" : "Exit fullscreen")
            : (state.langMode === "fr" ? "Plein écran" : "Fullscreen");
          el.btnExportPreviewFullscreen.title = active
            ? (state.langMode === "fr" ? "Quitter le plein écran" : "Exit fullscreen")
            : (state.langMode === "fr" ? "Agrandir l’aperçu" : "Expand preview to fill the screen");
        }
        if (active && state.exportPreviewMode === "pdf") {
          window.requestAnimationFrame(() => fitExportPreviewZoom());
        }
      };

      if (el.btnExportPreviewFullscreen) {
        el.btnExportPreviewFullscreen.addEventListener("click", () => {
          setPreviewFullscreen(!el.exportPreviewDialog.classList.contains("is-fullscreen"));
        });
      }

      el.exportPreviewDialog.addEventListener("cancel", (e) => {
        if (el.exportPreviewDialog.classList.contains("is-fullscreen")) {
          e.preventDefault();
          setPreviewFullscreen(false);
        }
      });
      el.exportPreviewDialog.addEventListener("close", () => setPreviewFullscreen(false));
    }

    if (el.btnExportPreviewDownload) {
      el.btnExportPreviewDownload.addEventListener("click", () => {
        if (state.exportPreviewMode === "pdf") {
          downloadPdfDirect(el.btnExportPreviewDownload);
        } else if (state.exportPreviewMode === "html") {
          downloadEditorialHtml(el.btnExportPreviewDownload);
        } else if (state.exportPreviewMode === "json") {
          downloadCustomizedJson(el.btnExportPreviewDownload);
        }
      });
    }

    if (el.exportPreviewFrame) {
      el.exportPreviewFrame.addEventListener("load", () => {
        if (state.exportPreviewMode === "html") {
          applyExportPreviewZoom();
        }
        const hideWhenReady = () => {
          if (previewLoaderHideTimer) window.clearTimeout(previewLoaderHideTimer);
          previewLoaderHideTimer = window.setTimeout(() => {
            previewLoaderHideTimer = null;
            setExportPreviewStatus("", false);
          }, 140);
        };
        if (state.exportPreviewMode === "pdf") {
          hideWhenReady();
          return;
        }
        try {
          const fDoc = el.exportPreviewFrame.contentDocument;
          if (fDoc && !fDoc.__miterZoomWired) {
            fDoc.__miterZoomWired = true;
            fDoc.addEventListener(
              "wheel",
              (e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  const step = e.deltaY < 0 ? 0.1 : -0.1;
                  setExportPreviewZoom(state.exportPreviewZoom + step);
                }
              },
              { passive: false }
            );
          }
          if (fDoc && fDoc.fonts && fDoc.fonts.ready) {
            Promise.race([fDoc.fonts.ready, new Promise((r) => window.setTimeout(r, 900))]).then(hideWhenReady);
          } else {
            hideWhenReady();
          }
        } catch (_err) {
          hideWhenReady();
        }
      });
    }

    if (el.pdfPreviewViewer) {
      el.pdfPreviewViewer.addEventListener(
        "wheel",
        (e) => {
          if (state.exportPreviewMode === "pdf" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            const step = e.deltaY < 0 ? 0.1 : -0.1;
            setExportPreviewZoom(state.exportPreviewZoom + step);
          }
        },
        { passive: false }
      );
    }

    if (el.btnEpZoomOut) {
      el.btnEpZoomOut.addEventListener("click", () => setExportPreviewZoom(state.exportPreviewZoom - 0.15));
    }
    if (el.btnEpZoomIn) {
      el.btnEpZoomIn.addEventListener("click", () => setExportPreviewZoom(state.exportPreviewZoom + 0.15));
    }
    if (el.btnEpZoomReset) {
      el.btnEpZoomReset.addEventListener("click", () => setExportPreviewZoom(1));
    }
    if (el.btnEpZoomFit) {
      el.btnEpZoomFit.addEventListener("click", () => fitExportPreviewZoom());
    }

    for (const b of el.epColButtons) {
      b.addEventListener("click", () => {
        const parsed = Number(b.getAttribute("data-ep-col"));
        state.pdfColumns = parsed === 3 ? 3 : parsed === 2 ? 2 : 1;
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
        const preset = b.getAttribute("data-ep-margin") || "standard";
        state.pdfMargins = preset;
        const [mt, mr, mb, ml] =
          preset === "compact"
            ? [8, 9, 11, 9]
            : preset === "wide"
              ? [17, 18, 19, 18]
              : [12, 13, 15, 13];
        state.pdfMarginTopMm = mt;
        state.pdfMarginRightMm = mr;
        state.pdfMarginBottomMm = mb;
        state.pdfMarginLeftMm = ml;
        savePrefs();
        syncLanguageAndPdfControls();
        syncExportPreviewControls();
        refreshExportPreview();
      });
    }
    for (const b of el.epColorButtons) {
      b.addEventListener("click", () => {
        const nextColor = b.getAttribute("data-ep-color") === "palette" ? "palette" : "bw";
        state.pdfPrintColor = nextColor;
        if (nextColor === "palette" && state.pdfPalette === "print-classic") {
          state.pdfPalette = "classic";
        }
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    const commitSharedContentChange = () => {
      savePrefs();
      safeStorageSet(STORAGE_KEY_LANG, state.langMode);
      scheduleDiskPrefsSave();
      syncLanguageAndPdfControls();
      applyDynamicPrintRules();
      syncExportPreviewControls();
      renderResults();
      if (state.exportPreviewMode === "pdf" || state.exportPreviewMode === "html") {
        refreshExportPreview({ immediate: true });
      }
    };
    for (const b of el.epCommonLangButtons || []) {
      b.addEventListener("click", () => {
        const next = b.getAttribute("data-common-lang");
        state.langMode = ["en", "fr", "both"].includes(next) ? next : "en";
        commitSharedContentChange();
      });
    }
    for (const b of el.epCommonBlockButtons || []) {
      b.addEventListener("click", () => {
        state.blockOrder = b.getAttribute("data-common-block") === "solution-first" ? "solution-first" : "hint-first";
        commitSharedContentChange();
      });
    }
    for (const b of el.epCommonLangOrderButtons || []) {
      b.addEventListener("click", () => {
        state.langOrder = b.getAttribute("data-common-langorder") === "fr-en" ? "fr-en" : "en-fr";
        commitSharedContentChange();
      });
    }
    for (const b of el.epCommonSeparationButtons || []) {
      b.addEventListener("click", () => {
        state.separateLangBlocks = b.getAttribute("data-common-separation") === "separate";
        commitSharedContentChange();
      });
    }
    for (const b of el.epCommonColumnsButtons || []) {
      b.addEventListener("click", () => {
        const value = Number(b.getAttribute("data-common-columns"));
        state.pdfColumns = value === 3 ? 3 : value === 2 ? 2 : 1;
        state.htmlExportCols = state.pdfColumns;
        state.readerColumnsLinked = true;
        state.readerColumns = state.pdfColumns;
        commitSharedContentChange();
      });
    }
    const setSharedMarginPreset = (preset) => {
      state.pdfMargins = preset;
      const values = preset === "compact" ? [8, 9, 11, 9] : preset === "wide" ? [17, 18, 19, 18] : [12, 13, 15, 13];
      [state.pdfMarginTopMm, state.pdfMarginRightMm, state.pdfMarginBottomMm, state.pdfMarginLeftMm] = values;
      commitSharedContentChange();
    };
    for (const b of el.epCommonMarginButtons || []) {
      b.addEventListener("click", () => setSharedMarginPreset(b.getAttribute("data-common-margin") || "standard"));
    }
    const commonMarginStateKeys = { top: "pdfMarginTopMm", right: "pdfMarginRightMm", bottom: "pdfMarginBottomMm", left: "pdfMarginLeftMm" };
    for (const inp of el.epCommonMarginInputs || []) {
      inp.addEventListener("input", () => {
        const key = commonMarginStateKeys[inp.getAttribute("data-common-margin-side")];
        if (!key) return;
        const value = Number(inp.value);
        if (!Number.isFinite(value)) return;
        state[key] = Math.min(30, Math.max(5, Math.round(value)));
        state.pdfMargins = "custom";
        commitSharedContentChange();
      });
    }
    if (el.epCommonBodyFontSelect) {
      el.epCommonBodyFontSelect.addEventListener("change", () => {
        const value = el.epCommonBodyFontSelect.value;
        state.pdfBodyFont = ["serif", "sans", "editorial", "mono"].includes(value) ? value : "serif";
        state.htmlExportFont = state.pdfBodyFont;
        commitSharedContentChange();
      });
    }
    if (el.epCommonMathFontSelect) {
      el.epCommonMathFontSelect.addEventListener("change", () => {
        const value = el.epCommonMathFontSelect.value;
        state.pdfMathFont = ["katex", "match", "serif", "sans", "mono"].includes(value) ? value : "katex";
        commitSharedContentChange();
      });
    }
    if (el.epCommonFontSizeInput) {
      el.epCommonFontSizeInput.addEventListener("input", () => {
        const value = Number.parseFloat(el.epCommonFontSizeInput.value);
        if (!Number.isFinite(value)) return;
        state.pdfFontSize = Math.min(13.5, Math.max(8, Math.round(value * 2) / 2));
        commitSharedContentChange();
      });
    }
    for (const b of el.epCommonBoolButtons || []) {
      b.addEventListener("click", () => {
        const key = b.getAttribute("data-common-bool");
        if (!["showStatementTranslations", "showSolutionTranslations", "showOriginLabels", "showSolutions", "showHints", "figuresKeepColor"].includes(key)) return;
        state[key] = !state[key];
        if (key === "figuresKeepColor") applyComfort();
        commitSharedContentChange();
      });
    }
    if (el.epPaletteSelect) {
      el.epPaletteSelect.addEventListener("change", () => {
        const chosen = el.epPaletteSelect.value;
        state.pdfPalette = chosen;
        state.pdfPrintColor = "palette";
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
        state.showSolutions = !state.showSolutions;
        savePrefs();
        syncLanguageAndPdfControls();
        refreshExportPreview();
      });
    }
    if (el.btnEpHints) {
      el.btnEpHints.addEventListener("click", () => {
        state.showHints = !state.showHints;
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

    // Export preview drawer tabs (Typography / Figures / Content / Reading comfort)
    for (const tabBtn of el.epTabButtons) {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.getAttribute("data-ep-tab");
        const alreadyActive = tabBtn.classList.contains("is-active");
        const nextActive = alreadyActive ? "" : target;
        for (const t of el.epTabButtons) {
          const isOn = t.getAttribute("data-ep-tab") === nextActive;
          t.classList.toggle("is-active", isOn);
          t.setAttribute("aria-selected", isOn ? "true" : "false");
        }
        const drawer = document.getElementById("ep-drawer-panels");
        if (drawer) drawer.hidden = !nextActive;
        for (const panel of el.epPanels) {
          panel.hidden = panel.getAttribute("data-ep-panel") !== nextActive;
        }
      });
    }

    // Shared PDF typography, spacing, figure alignment/size & content handlers
    for (const sel of el.pdfOptSelects) {
      sel.addEventListener("change", () => {
        const key = sel.getAttribute("data-pdf-opt");
        const val = sel.value;
        if (key === "bodyFont") state.pdfBodyFont = val;
        else if (key === "mathFont") state.pdfMathFont = val;
        else if (key === "lineHeight") state.pdfLineHeight = val;
        else if (key === "exGap") state.pdfExGap = val;
        else if (key === "figureAlign") state.pdfFigureAlign = val;
        else if (key === "figureSize") state.pdfFigureSize = val;
        else if (key === "figureFit") state.pdfFigureFit = val === "cover" ? "cover" : "contain";
        savePrefs();
        syncLanguageAndPdfControls();
        if (state.exportPreviewMode === "pdf") {
          refreshExportPreview();
        }
      });
    }

    for (const inp of el.pdfRangeInputs) {
      inp.addEventListener("input", () => {
        const key = inp.getAttribute("data-pdf-range");
        const val = Number.parseFloat(inp.value);
        if (!Number.isFinite(val)) return;
        if (key === "fontSize") state.pdfFontSize = Math.min(13.5, Math.max(8, Math.round(val * 2) / 2));
        else if (key === "marginTopMm") state.pdfMarginTopMm = Math.min(30, Math.max(5, Math.round(val)));
        else if (key === "marginRightMm") state.pdfMarginRightMm = Math.min(30, Math.max(5, Math.round(val)));
        else if (key === "marginBottomMm") state.pdfMarginBottomMm = Math.min(30, Math.max(5, Math.round(val)));
        else if (key === "marginLeftMm") state.pdfMarginLeftMm = Math.min(30, Math.max(5, Math.round(val)));
        else if (key === "cardPaddingMm") state.pdfCardPaddingMm = Math.min(8, Math.max(0.5, Math.round(val * 2) / 2));
        else if (key === "blockMarginMm") state.pdfBlockMarginMm = Math.min(8, Math.max(0, Math.round(val * 2) / 2));
        else if (key === "solutionMarginMm") state.pdfSolutionMarginMm = Math.min(12, Math.max(0, Math.round(val * 2) / 2));
        else if (key === "colGapMm") state.pdfColGapMm = Math.min(14, Math.max(2, Math.round(val * 2) / 2));
        else if (key === "borderWidthMm") state.pdfBorderWidthMm = Math.min(0.9, Math.max(0, Math.round(val * 20) / 20));
        else if (key === "lisiereWidthMm") state.pdfLisiereWidthMm = Math.min(2.5, Math.max(0.2, Math.round(val * 10) / 10));
        else if (key === "subqGapMm") state.pdfSubqGapMm = Math.min(6, Math.max(0.5, Math.round(val * 2) / 2));
        savePrefs();
        syncLanguageAndPdfControls();
        if (state.exportPreviewMode === "pdf") {
          refreshExportPreview({ debounce: true });
        }
      });
    }

    // Integrated Starmath Color Picker Controller (PDF & HTML slots)
    const cpHexToRgb = (hex) => {
      const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const cpRgbToHex = (r, g, b) =>
      `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
    const cpRgbToHsv = (r, g, b) => {
      const rn = r / 255;
      const gn = g / 255;
      const bn = b / 255;
      const max = Math.max(rn, gn, bn);
      const min = Math.min(rn, gn, bn);
      const d = max - min;
      let h = 0;
      if (d !== 0) {
        if (max === rn) h = ((gn - bn) / d) % 6;
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
      }
      const s = max === 0 ? 0 : d / max;
      return { h, s, v: max };
    };
    const cpHsvToRgb = (h, s, v) => {
      const c = v * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = v - c;
      let r1 = 0;
      let g1 = 0;
      let b1 = 0;
      if (h < 60) [r1, g1, b1] = [c, x, 0];
      else if (h < 120) [r1, g1, b1] = [x, c, 0];
      else if (h < 180) [r1, g1, b1] = [0, c, x];
      else if (h < 240) [r1, g1, b1] = [0, x, c];
      else if (h < 300) [r1, g1, b1] = [x, 0, c];
      else [r1, g1, b1] = [c, 0, x];
      return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
    };

    const ST_CP_SWATCHES = [
      "#ffffff", "#faf8f4", "#f3efe6", "#eef2f6", "#e2e8f0", "#cbd5e1", "#64748b", "#334155", "#0f1117",
      "#c43626", "#9f1239", "#b45309", "#15803d", "#0f766e", "#1d4ed8", "#3730a3", "#7c3aed", "#000000",
    ];
    let cpActiveSlot = null; // { spec, mode, prop, triggerBtn }
    let cpHsv = { h: 6, s: 0.81, v: 0.77 };

    const getCpSlotEffectiveHex = (spec) => {
      const [mode, prop] = String(spec || "").split(":");
      if (state[prop]) return state[prop];
      if (mode === "pdf") {
        const rgbArrToHex = (arr) =>
          Array.isArray(arr) && arr.length === 3
            ? cpRgbToHex(arr[0], arr[1], arr[2])
            : "#ffffff";
        const effPalKey =
          state.pdfPrintColor === "bw" || state.pdfPalette === "print-classic" ? "print-classic" : state.pdfPalette;
        const effPal = PDF_PALETTES[effPalKey] || PDF_PALETTES.classic;
        if (prop === "pdfCustomBg") return rgbArrToHex(effPal.paper);
        if (prop === "pdfCustomText") return rgbArrToHex(effPal.ink);
        if (prop === "pdfCustomAccent") return rgbArrToHex(effPal.accent);
        if (prop === "pdfCustomCardBg") return rgbArrToHex(effPal.solBg);
        if (prop === "pdfCustomBorder") return rgbArrToHex(effPal.rule);
        if (prop === "pdfCustomLisiere") return state.pdfCustomAccent || rgbArrToHex(effPal.solHeading);
      } else if (mode === "html") {
        const dark = state.htmlExportTheme === "dark";
        if (prop === "htmlExportBg") return dark ? "#111419" : "#ffffff";
        if (prop === "htmlExportText") return dark ? "#e8edf3" : "#15181e";
        if (prop === "htmlExportAccent") return dark ? "#e05a47" : "#c43626";
        if (prop === "htmlExportCardBg") return dark ? "#171b22" : "#f6f7f9";
        if (prop === "htmlExportBorderColor") return dark ? "#2c3340" : "#d5dae1";
        if (prop === "htmlExportLisiereColor") return state.htmlExportAccent || (dark ? "#e05a47" : "#c43626");
      }
      return "#ffffff";
    };

    const drawCpHueBar = () => {
      const cvs = el.stCpHueCanvas;
      if (!cvs) return;
      const ctx = cvs.getContext("2d");
      if (!ctx) return;
      const grad = ctx.createLinearGradient(0, 0, cvs.width, 0);
      grad.addColorStop(0, "#ff0000");
      grad.addColorStop(1 / 6, "#ffff00");
      grad.addColorStop(2 / 6, "#00ff00");
      grad.addColorStop(3 / 6, "#00ffff");
      grad.addColorStop(4 / 6, "#0000ff");
      grad.addColorStop(5 / 6, "#ff00ff");
      grad.addColorStop(1, "#ff0000");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cvs.width, cvs.height);
    };

    const drawCpSvSquare = () => {
      const cvs = el.stCpSvCanvas;
      if (!cvs) return;
      const ctx = cvs.getContext("2d");
      if (!ctx) return;
      const [hr, hg, hb] = cpHsvToRgb(cpHsv.h, 1, 1);
      ctx.fillStyle = `rgb(${hr}, ${hg}, ${hb})`;
      ctx.fillRect(0, 0, cvs.width, cvs.height);

      const whiteGrad = ctx.createLinearGradient(0, 0, cvs.width, 0);
      whiteGrad.addColorStop(0, "rgba(255,255,255,1)");
      whiteGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = whiteGrad;
      ctx.fillRect(0, 0, cvs.width, cvs.height);

      const blackGrad = ctx.createLinearGradient(0, 0, 0, cvs.height);
      blackGrad.addColorStop(0, "rgba(0,0,0,0)");
      blackGrad.addColorStop(1, "rgba(0,0,0,1)");
      ctx.fillStyle = blackGrad;
      ctx.fillRect(0, 0, cvs.width, cvs.height);
    };

    const renderCpUi = () => {
      const [r, g, b] = cpHsvToRgb(cpHsv.h, cpHsv.s, cpHsv.v);
      const hex = cpRgbToHex(r, g, b).toUpperCase();
      drawCpSvSquare();
      if (el.stCpSvCursor && el.stCpSvCanvas) {
        el.stCpSvCursor.style.left = `${(cpHsv.s * 100).toFixed(2)}%`;
        el.stCpSvCursor.style.top = `${((1 - cpHsv.v) * 100).toFixed(2)}%`;
      }
      if (el.stCpHueThumb) {
        el.stCpHueThumb.style.left = `${((cpHsv.h / 360) * 100).toFixed(2)}%`;
      }
      if (el.stCpPreviewSwatch) el.stCpPreviewSwatch.style.backgroundColor = hex;
      if (el.stCpHexInput && document.activeElement !== el.stCpHexInput) {
        el.stCpHexInput.value = hex;
      }
      if (el.stCpRgbReadout) el.stCpRgbReadout.textContent = `${r}, ${g}, ${b}`;
      if (el.stCpSwatches) {
        for (const sw of el.stCpSwatches.querySelectorAll(".st-cp-swatch-cell")) {
          const swHex = (sw.getAttribute("data-swatch-hex") || "").toUpperCase();
          sw.classList.toggle("is-active", swHex === hex);
        }
      }
    };

    const commitCpColor = (hex) => {
      if (!cpActiveSlot) return;
      state[cpActiveSlot.prop] = hex.toLowerCase();
      savePrefs();
      syncExportPreviewControls();
      if (cpActiveSlot.mode === "pdf" && state.exportPreviewMode === "pdf") {
        refreshExportPreview({ debounce: true });
      } else if (cpActiveSlot.mode === "html" && state.exportPreviewMode === "html") {
        refreshExportPreview();
      }
    };

    const closeIntegratedColorPicker = () => {
      if (el.stColorPickerPopover) el.stColorPickerPopover.hidden = true;
      for (const b of el.colorSwatchButtons || []) b.classList.remove("is-open");
      cpActiveSlot = null;
    };

    const openIntegratedColorPicker = (triggerBtn) => {
      const pop = el.stColorPickerPopover;
      if (!pop || !triggerBtn) return;
      const spec = triggerBtn.getAttribute("data-color-picker") || "";
      const [mode, prop] = spec.split(":");
      if (!mode || !prop) return;
      if (cpActiveSlot && cpActiveSlot.spec === spec && !pop.hidden) {
        closeIntegratedColorPicker();
        return;
      }
      closeIntegratedColorPicker();
      cpActiveSlot = { spec, mode, prop, triggerBtn };
      triggerBtn.classList.add("is-open");

      const currentHex = getCpSlotEffectiveHex(spec);
      const rgbArr = cpHexToRgb(currentHex) || [255, 255, 255];
      cpHsv = cpRgbToHsv(rgbArr[0], rgbArr[1], rgbArr[2]);
      if (el.stCpTitle) {
        el.stCpTitle.textContent = triggerBtn.getAttribute("data-picker-label") || "Pick color";
      }
      drawCpHueBar();
      renderCpUi();

      pop.hidden = false;
      const rect = triggerBtn.getBoundingClientRect();
      const popW = pop.offsetWidth || 248;
      const popH = pop.offsetHeight || 310;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = Math.min(vw - popW - 12, Math.max(12, rect.left));
      let top = rect.bottom + 6;
      if (top + popH > vh - 12) {
        top = Math.max(12, rect.top - popH - 6);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    };

    if (el.stCpSwatches && el.stCpSwatches.children.length === 0) {
      for (const swHex of ST_CP_SWATCHES) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "st-cp-swatch-cell";
        cell.setAttribute("data-swatch-hex", swHex);
        cell.setAttribute("aria-label", `Select color ${swHex}`);
        cell.title = swHex.toUpperCase();
        cell.style.backgroundColor = swHex;
        cell.addEventListener("click", () => {
          const rgbArr = cpHexToRgb(swHex);
          if (!rgbArr) return;
          cpHsv = cpRgbToHsv(rgbArr[0], rgbArr[1], rgbArr[2]);
          renderCpUi();
          if (el.stCpHexInput) el.stCpHexInput.value = swHex.toUpperCase();
          commitCpColor(swHex);
        });
        el.stCpSwatches.appendChild(cell);
      }
    }

    for (const btn of el.colorSwatchButtons || []) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openIntegratedColorPicker(btn);
      });
    }

    if (el.stCpSvCanvas) {
      const updateFromSvPointer = (e) => {
        const rect = el.stCpSvCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
        cpHsv = { h: cpHsv.h, s, v };
        renderCpUi();
        const [r, g, b] = cpHsvToRgb(cpHsv.h, cpHsv.s, cpHsv.v);
        commitCpColor(cpRgbToHex(r, g, b));
      };
      el.stCpSvCanvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (typeof el.stCpSvCanvas.setPointerCapture === "function") {
          try { el.stCpSvCanvas.setPointerCapture(e.pointerId); } catch (_err) {}
        }
        updateFromSvPointer(e);
        const onMove = (ev) => updateFromSvPointer(ev);
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
    }

    if (el.stCpHueCanvas) {
      const updateFromHuePointer = (e) => {
        const rect = el.stCpHueCanvas.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        cpHsv = { h: ratio * 359.9, s: cpHsv.s, v: cpHsv.v };
        renderCpUi();
        const [r, g, b] = cpHsvToRgb(cpHsv.h, cpHsv.s, cpHsv.v);
        commitCpColor(cpRgbToHex(r, g, b));
      };
      el.stCpHueCanvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (typeof el.stCpHueCanvas.setPointerCapture === "function") {
          try { el.stCpHueCanvas.setPointerCapture(e.pointerId); } catch (_err) {}
        }
        updateFromHuePointer(e);
        const onMove = (ev) => updateFromHuePointer(ev);
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
    }

    if (el.stCpHexInput) {
      el.stCpHexInput.addEventListener("input", () => {
        let raw = el.stCpHexInput.value.trim();
        if (raw && !raw.startsWith("#")) raw = `#${raw}`;
        const rgbArr = cpHexToRgb(raw);
        if (!rgbArr) return;
        cpHsv = cpRgbToHsv(rgbArr[0], rgbArr[1], rgbArr[2]);
        renderCpUi();
        commitCpColor(raw);
      });
    }

    if (el.stCpReset) {
      el.stCpReset.addEventListener("click", () => {
        if (!cpActiveSlot) return;
        const { spec, mode, prop } = cpActiveSlot;
        state[prop] = "";
        savePrefs();
        syncExportPreviewControls();
        const fallbackHex = getCpSlotEffectiveHex(spec);
        const rgbArr = cpHexToRgb(fallbackHex) || [255, 255, 255];
        cpHsv = cpRgbToHsv(rgbArr[0], rgbArr[1], rgbArr[2]);
        renderCpUi();
        if (mode === "pdf" && state.exportPreviewMode === "pdf") {
          refreshExportPreview();
        } else if (mode === "html" && state.exportPreviewMode === "html") {
          refreshExportPreview();
        }
      });
    }

    if (el.stCpClose) el.stCpClose.addEventListener("click", closeIntegratedColorPicker);
    if (el.stCpDone) el.stCpDone.addEventListener("click", closeIntegratedColorPicker);

    if (el.exportPreviewDialog) {
      el.exportPreviewDialog.addEventListener("close", closeIntegratedColorPicker);
      el.exportPreviewDialog.addEventListener("click", (e) => {
        if (!el.stColorPickerPopover || el.stColorPickerPopover.hidden) return;
        if (e.target.closest && (e.target.closest("#st-color-picker-popover") || e.target.closest("[data-color-picker]"))) {
          return;
        }
        closeIntegratedColorPicker();
      });
      el.exportPreviewDialog.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && el.stColorPickerPopover && !el.stColorPickerPopover.hidden) {
          e.preventDefault();
          e.stopPropagation();
          closeIntegratedColorPicker();
        }
      });
    }

    if (el.btnEpPdfResetColors) {
      el.btnEpPdfResetColors.addEventListener("click", () => {
        state.pdfCustomBg = "";
        state.pdfCustomText = "";
        state.pdfCustomAccent = "";
        state.pdfCustomCardBg = "";
        state.pdfCustomBorder = "";
        state.pdfCustomLisiere = "";
        savePrefs();
        closeIntegratedColorPicker();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "pdf") refreshExportPreview();
      });
    }

    for (const btn of el.pdfSegButtons) {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-pdf-seg");
        const val = btn.getAttribute("data-val");
        if (key === "lineHeight") state.pdfLineHeight = val;
        else if (key === "exGap") state.pdfExGap = val;
        else if (key === "figureAlign") state.pdfFigureAlign = val;
        else if (key === "figureSize") state.pdfFigureSize = val;
        else if (key === "figureFit") state.pdfFigureFit = val === "cover" ? "cover" : "contain";
        else if (key === "headerAlign") state.pdfHeaderAlign = val === "center" || val === "right" ? val : "left";
        else if (key === "subqStyle") state.pdfSubqStyle = val;
        else if (key === "subqLabels") state.pdfSubqLabels = val;
        else if (key === "shadow") state.pdfShadow = val;
        else if (key === "effect") state.pdfEffect = val;
        else if (key === "groupBy") state.pdfGroupBy = val;
        savePrefs();
        syncLanguageAndPdfControls();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "pdf") {
          refreshExportPreview();
        }
      });
    }

    for (const btn of el.pdfBoolButtons) {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-pdf-bool");
        if (key === "figureBorder") state.pdfFigureBorder = !state.pdfFigureBorder;
        else if (key === "figureCaptions") state.pdfFigureCaptions = !state.pdfFigureCaptions;
        else if (key === "showHeader") state.pdfShowHeader = !state.pdfShowHeader;
        else if (key === "showFooter") state.pdfShowFooter = !state.pdfShowFooter;
        else if (key === "showPageNumbers") state.pdfShowPageNumbers = !state.pdfShowPageNumbers;
        else if (key === "pdfNormalBorder") {
          state.pdfNormalBorder = !state.pdfNormalBorder;
          state.pdfHideBorders = !state.pdfNormalBorder;
        } else if (key === "pdfLisiere") {
          state.pdfLisiere = !state.pdfLisiere;
        } else if (key === "showProvSubtitles") {
          state.pdfShowProvSubtitles = !state.pdfShowProvSubtitles;
        }
        savePrefs();
        syncLanguageAndPdfControls();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "pdf") {
          refreshExportPreview();
        }
      });
    }

    let dragMetaState = null;
    function renderMetaOrderChips(mode) {
      const container = mode === "pdf" ? el.epPdfMetaOrderList : el.epHtmlMetaOrderList;
      if (!container) return;
      const orderProp = mode === "pdf" ? "pdfMetaOrder" : "htmlExportMetaOrder";
      const visProp = mode === "pdf" ? "pdfMetaVisible" : "htmlExportMetaVisible";
      const order = normalizeExportMetaOrder(state[orderProp], EXPORT_META_CATS);
      const vis = normalizeExportMetaVisible(state[visProp]);
      state[orderProp] = order;
      state[visProp] = vis;
      container.innerHTML = "";
      order.forEach((cat, idx) => {
        const isOn = vis[cat] !== false;
        const chip = document.createElement("div");
        chip.className = `ep-meta-chip${isOn ? "" : " is-off"}`;
        chip.draggable = true;
        chip.setAttribute("role", "listitem");
        chip.setAttribute("data-meta-cat", cat);

        const visBtn = document.createElement("button");
        visBtn.type = "button";
        visBtn.className = "ep-meta-chip-vis";
        visBtn.textContent = EXPORT_META_LABELS[cat] || cat;
        visBtn.title = isOn ? `Hide ${EXPORT_META_LABELS[cat] || cat}` : `Show ${EXPORT_META_LABELS[cat] || cat}`;
        visBtn.addEventListener("click", () => {
          state[visProp] = { ...vis, [cat]: !isOn };
          savePrefs();
          renderMetaOrderChips(mode);
          if (state.exportPreviewMode === mode) refreshExportPreview();
        });
        chip.appendChild(visBtn);

        const moveLeft = document.createElement("button");
        moveLeft.type = "button";
        moveLeft.className = "ep-meta-chip-move";
        moveLeft.textContent = "◀";
        moveLeft.disabled = idx === 0;
        moveLeft.title = "Move left";
        moveLeft.addEventListener("click", () => {
          if (idx <= 0) return;
          const next = [...order];
          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
          state[orderProp] = next;
          savePrefs();
          renderMetaOrderChips(mode);
          if (state.exportPreviewMode === mode) refreshExportPreview();
        });
        chip.appendChild(moveLeft);

        const moveRight = document.createElement("button");
        moveRight.type = "button";
        moveRight.className = "ep-meta-chip-move";
        moveRight.textContent = "▶";
        moveRight.disabled = idx === order.length - 1;
        moveRight.title = "Move right";
        moveRight.addEventListener("click", () => {
          if (idx >= order.length - 1) return;
          const next = [...order];
          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
          state[orderProp] = next;
          savePrefs();
          renderMetaOrderChips(mode);
          if (state.exportPreviewMode === mode) refreshExportPreview();
        });
        chip.appendChild(moveRight);

        chip.addEventListener("dragstart", (e) => {
          dragMetaState = { mode, cat };
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", cat);
          }
        });
        chip.addEventListener("dragover", (e) => {
          if (!dragMetaState || dragMetaState.mode !== mode || dragMetaState.cat === cat) return;
          e.preventDefault();
          chip.classList.add("is-drag-over");
        });
        chip.addEventListener("dragleave", () => chip.classList.remove("is-drag-over"));
        chip.addEventListener("drop", (e) => {
          chip.classList.remove("is-drag-over");
          if (!dragMetaState || dragMetaState.mode !== mode || dragMetaState.cat === cat) return;
          e.preventDefault();
          const next = order.filter((k) => k !== dragMetaState.cat);
          const targetIdx = next.indexOf(cat);
          next.splice(targetIdx >= 0 ? targetIdx : next.length, 0, dragMetaState.cat);
          dragMetaState = null;
          state[orderProp] = next;
          savePrefs();
          renderMetaOrderChips(mode);
          if (state.exportPreviewMode === mode) refreshExportPreview();
        });
        chip.addEventListener("dragend", () => {
          dragMetaState = null;
          for (const c of container.querySelectorAll(".ep-meta-chip")) c.classList.remove("is-drag-over");
        });

        container.appendChild(chip);
      });
    }

    // Saveable export style presets (PDF / HTML / JSON — persisted to public/export_presets.json)
    const loadExportPresets = () => {
      try {
        const raw = JSON.parse(safeStorageGet(STORAGE_KEY_EXPORT_PRESETS) || "null");
        if (raw && typeof raw === "object") {
          return {
            pdf: Array.isArray(raw.pdf) ? raw.pdf : [],
            html: Array.isArray(raw.html) ? raw.html : [],
            json: Array.isArray(raw.json) ? raw.json : [],
          };
        }
      } catch (_err) {}
      return { pdf: [], html: [], json: [] };
    };

    state.exportPresets = state.exportPresets || loadExportPresets();
    const saveExportPresets = () => {
      safeStorageSet(STORAGE_KEY_EXPORT_PRESETS, JSON.stringify(state.exportPresets));
      if (typeof window.fetch === "function") {
        window
          .fetch("/api/export-presets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(state.exportPresets),
          })
          .catch(() => {});
      }
    };

    const captureExportPresetSettings = (mode) => {
      const sharedSettings = {
        langMode: state.langMode,
        pdfColumns: state.pdfColumns,
        pdfMargins: state.pdfMargins,
        pdfMarginTopMm: state.pdfMarginTopMm,
        pdfMarginRightMm: state.pdfMarginRightMm,
        pdfMarginBottomMm: state.pdfMarginBottomMm,
        pdfMarginLeftMm: state.pdfMarginLeftMm,
        pdfBodyFont: state.pdfBodyFont,
        pdfMathFont: state.pdfMathFont,
        pdfFontSize: state.pdfFontSize,
        blockOrder: state.blockOrder,
        langOrder: state.langOrder,
        separateLangBlocks: state.separateLangBlocks,
        showSolutions: state.showSolutions,
        showHints: state.showHints,
        showStatementTranslations: state.showStatementTranslations,
        showSolutionTranslations: state.showSolutionTranslations,
        showOriginLabels: state.showOriginLabels,
        figuresKeepColor: state.figuresKeepColor,
      };
      if (mode === "pdf") {
        return {
          ...sharedSettings,
          pdfColumns: state.pdfColumns,
          pdfPageSize: state.pdfPageSize,
          pdfMargins: state.pdfMargins,
          pdfPrintColor: state.pdfPrintColor,
          pdfPalette: state.pdfPalette,
          pdfBodyFont: state.pdfBodyFont,
          pdfMathFont: state.pdfMathFont,
          pdfFontSize: state.pdfFontSize,
          pdfLineHeight: state.pdfLineHeight,
          pdfExGap: state.pdfExGap,
          pdfFigureAlign: state.pdfFigureAlign,
          pdfFigureSize: state.pdfFigureSize,
          pdfFigureFit: state.pdfFigureFit,
          pdfFigureBorder: state.pdfFigureBorder,
          pdfFigureCaptions: state.pdfFigureCaptions,
          pdfShowHeader: state.pdfShowHeader,
          pdfShowFooter: state.pdfShowFooter,
          pdfShowPageNumbers: state.pdfShowPageNumbers,
          pdfShowToc: state.pdfShowToc,
              pdfShowMeta: state.pdfShowMeta,
          pdfCustomBg: state.pdfCustomBg,
          pdfCustomText: state.pdfCustomText,
          pdfCustomAccent: state.pdfCustomAccent,
          pdfCustomCardBg: state.pdfCustomCardBg,
          pdfCustomBorder: state.pdfCustomBorder,
          pdfCustomLisiere: state.pdfCustomLisiere,
          pdfMarginTopMm: state.pdfMarginTopMm,
          pdfMarginRightMm: state.pdfMarginRightMm,
          pdfMarginBottomMm: state.pdfMarginBottomMm,
          pdfMarginLeftMm: state.pdfMarginLeftMm,
          pdfCardPaddingMm: state.pdfCardPaddingMm,
          pdfBlockMarginMm: state.pdfBlockMarginMm,
          pdfSolutionMarginMm: state.pdfSolutionMarginMm,
          pdfColGapMm: state.pdfColGapMm,
          pdfBorderWidthMm: state.pdfBorderWidthMm,
          pdfLisiereWidthMm: state.pdfLisiereWidthMm,
          pdfNormalBorder: state.pdfNormalBorder,
          pdfLisiere: state.pdfLisiere,
          pdfHideBorders: !state.pdfNormalBorder,
          pdfHeaderAlign: state.pdfHeaderAlign,
          pdfSubqStyle: state.pdfSubqStyle,
          pdfSubqLabels: state.pdfSubqLabels,
          pdfSubqGapMm: state.pdfSubqGapMm,
          pdfShadow: state.pdfShadow,
          pdfEffect: state.pdfEffect,
          pdfGroupBy: state.pdfGroupBy,
          pdfShowProvSubtitles: state.pdfShowProvSubtitles,
          pdfMetaOrder: [...state.pdfMetaOrder],
          pdfMetaVisible: { ...state.pdfMetaVisible },
        };
      }
      if (mode === "html") {
        return {
          ...sharedSettings,
          htmlExportTheme: state.htmlExportTheme,
          htmlExportCols: state.htmlExportCols,
          htmlExportFont: state.htmlExportFont,
          htmlExportFigSize: state.htmlExportFigSize,
          htmlExportBorder: state.htmlExportBorder,
          htmlExportLisiere: state.htmlExportLisiere,
          htmlExportLisiereWidth: state.htmlExportLisiereWidth,
          htmlExportBg: state.htmlExportBg,
          htmlExportText: state.htmlExportText,
          htmlExportAccent: state.htmlExportAccent,
          htmlExportCardBg: state.htmlExportCardBg,
          htmlExportBorderColor: state.htmlExportBorderColor,
          htmlExportLisiereColor: state.htmlExportLisiereColor,
          htmlExportMargin: state.htmlExportMargin,
          htmlExportCardPad: state.htmlExportCardPad,
          htmlExportBlockMargin: state.htmlExportBlockMargin,
          htmlExportSolutionMargin: state.htmlExportSolutionMargin,
          htmlExportCardGap: state.htmlExportCardGap,
          htmlExportFontSize: state.htmlExportFontSize,
          htmlExportLineHeight: state.htmlExportLineHeight,
          htmlExportRadius: state.htmlExportRadius,
          htmlExportMaxWidth: state.htmlExportMaxWidth,
          htmlExportToc: state.htmlExportToc,
            htmlExportSubqStyle: state.htmlExportSubqStyle,
          htmlExportSubqLabels: state.htmlExportSubqLabels,
          htmlExportSubqGap: state.htmlExportSubqGap,
          htmlExportShadow: state.htmlExportShadow,
          htmlExportEffect: state.htmlExportEffect,
          htmlExportGroupBy: state.htmlExportGroupBy,
          htmlExportProvSubtitles: state.htmlExportProvSubtitles,
          htmlExportMetaOrder: [...state.htmlExportMetaOrder],
          htmlExportMetaVisible: { ...state.htmlExportMetaVisible },
        };
      }
      return {
        jsonExportLang: state.jsonExportLang,
        jsonExportIndent: state.jsonExportIndent,
        jsonExportMeta: state.jsonExportMeta,
        jsonExportSolutions: state.jsonExportSolutions,
        jsonExportHints: state.jsonExportHints,
        jsonExportFigures: state.jsonExportFigures,
        jsonExportStatus: state.jsonExportStatus,
      };
    };

    const applyExportPresetSettings = (mode, settings) => {
      if (!settings || typeof settings !== "object") return;
      for (const [k, v] of Object.entries(settings)) {
        if (k === "pdfBlockOrder") {
          state.blockOrder = v === "solution-first" ? "solution-first" : "hint-first";
          continue;
        }
        if (k === "pdfLangOrder") {
          state.langOrder = v === "fr-en" ? "fr-en" : "en-fr";
          continue;
        }
        if (k === "htmlExportLang") {
          state.langMode = ["en", "fr", "both"].includes(v) ? v : state.langMode;
          continue;
        }
        if (k === "htmlExportOrigins") {
          state.showOriginLabels = v !== false;
          continue;
        }
        if (k === "pdfShowSolutions" || k === "htmlExportSolutions") {
          state.showSolutions = v !== false;
          continue;
        }
        if (k === "pdfPrintHints" || k === "htmlExportHints") {
          state.showHints = v !== false;
          continue;
        }
        if (k === "blockOrder") {
          state.blockOrder = v === "solution-first" ? "solution-first" : "hint-first";
          continue;
        }
        if (k === "langOrder") {
          state.langOrder = v === "fr-en" ? "fr-en" : "en-fr";
          continue;
        }
        if (k === "separateLangBlocks") {
          state.separateLangBlocks = v === true;
          continue;
        }
        if (k in state) state[k] = v;
      }
      if (mode === "pdf") {
        if (!("pdfNormalBorder" in settings)) {
          state.pdfNormalBorder = settings.pdfHideBorders !== true;
        }
        if (!("pdfLisiere" in settings)) state.pdfLisiere = true;
        if (!("pdfLisiereWidthMm" in settings)) state.pdfLisiereWidthMm = 0.7;
        if (!("pdfBlockMarginMm" in settings)) state.pdfBlockMarginMm = 2.5;
        if (!("pdfSolutionMarginMm" in settings)) state.pdfSolutionMarginMm = 2.5;
        if (!("pdfCustomBorder" in settings)) state.pdfCustomBorder = "";
        if (!("pdfCustomLisiere" in settings)) state.pdfCustomLisiere = "";
        if (!("pdfSubqStyle" in settings)) state.pdfSubqStyle = "plain";
        if (!("pdfSubqLabels" in settings)) state.pdfSubqLabels = "default";
        if (!("pdfSubqGapMm" in settings)) state.pdfSubqGapMm = 1.8;
        if (!("pdfShadow" in settings)) state.pdfShadow = "none";
        if (!("pdfEffect" in settings)) state.pdfEffect = "none";
        if (!("pdfGroupBy" in settings)) state.pdfGroupBy = "chapter";
        if (!("pdfShowProvSubtitles" in settings)) state.pdfShowProvSubtitles = false;
        state.pdfMetaOrder = normalizeExportMetaOrder(settings.pdfMetaOrder, ["title", "provenance", "difficulty", "id", "chapter", "origin"]);
        state.pdfMetaVisible = normalizeExportMetaVisible(settings.pdfMetaVisible);
        state.pdfHideBorders = !state.pdfNormalBorder;
      } else if (mode === "html") {
        if (!("pdfColumns" in settings) && Number.isFinite(Number(settings.htmlExportCols))) {
          state.pdfColumns = settings.htmlExportCols === 3 ? 3 : settings.htmlExportCols === 2 ? 2 : 1;
        }
        if (!("pdfBodyFont" in settings) && ["serif", "sans", "mono"].includes(settings.htmlExportFont)) {
          state.pdfBodyFont = settings.htmlExportFont;
        }
        if (!("pdfFontSize" in settings) && Number.isFinite(Number(settings.htmlExportFontSize))) {
          state.pdfFontSize = Math.min(13.5, Math.max(8, Math.round(Number(settings.htmlExportFontSize) * 0.75 * 2) / 2));
        }
        const hasSharedMargins = ["pdfMarginTopMm", "pdfMarginRightMm", "pdfMarginBottomMm", "pdfMarginLeftMm"].some((key) => key in settings);
        if (!hasSharedMargins && Number.isFinite(Number(settings.htmlExportMargin))) {
          const legacyMargin = Math.min(30, Math.max(5, Math.round(Number(settings.htmlExportMargin) / 2.835)));
          state.pdfMarginTopMm = legacyMargin;
          state.pdfMarginRightMm = legacyMargin;
          state.pdfMarginBottomMm = legacyMargin;
          state.pdfMarginLeftMm = legacyMargin;
          state.pdfMargins = "custom";
        }
        if (!("htmlExportLisiere" in settings)) state.htmlExportLisiere = true;
        if (!("htmlExportLisiereWidth" in settings)) state.htmlExportLisiereWidth = 3.5;
        if (!("htmlExportBlockMargin" in settings)) state.htmlExportBlockMargin = 12;
        if (!("htmlExportSolutionMargin" in settings)) state.htmlExportSolutionMargin = 12;
        if (!("htmlExportBorderColor" in settings)) state.htmlExportBorderColor = "";
        if (!("htmlExportLisiereColor" in settings)) state.htmlExportLisiereColor = "";
        if (!("htmlExportSubqStyle" in settings)) state.htmlExportSubqStyle = "plain";
        if (!("htmlExportSubqLabels" in settings)) state.htmlExportSubqLabels = "default";
        if (!("htmlExportSubqGap" in settings)) state.htmlExportSubqGap = 10;
        if (!("htmlExportShadow" in settings)) state.htmlExportShadow = "none";
        if (!("htmlExportEffect" in settings)) state.htmlExportEffect = "none";
        if (!("htmlExportGroupBy" in settings)) state.htmlExportGroupBy = "chapter";
        if (!("htmlExportProvSubtitles" in settings)) state.htmlExportProvSubtitles = false;
        state.htmlExportMetaOrder = normalizeExportMetaOrder(settings.htmlExportMetaOrder, ["title", "provenance", "chapter", "id", "difficulty", "origin"]);
        state.htmlExportMetaVisible = normalizeExportMetaVisible(settings.htmlExportMetaVisible);
      }
      if (mode === "pdf" || mode === "html" || "figuresKeepColor" in settings) {
        savePrefs();
        applyComfort();
      }
      closeIntegratedColorPicker();
      syncLanguageAndPdfControls();
      syncExportPreviewControls();
      refreshExportPreview({ immediate: true });
    };

    function getAllGalleryEntries() {
      const ep = state.exportPresets || { pdf: [], html: [], json: [] };
      const out = [];
      for (const fmt of ["pdf", "html", "json"]) {
        for (const preset of ep[fmt] || []) {
          out.push({ fmt, preset, uid: `${fmt}::${preset.id}` });
        }
      }
      return out;
    }

    function getFilteredGalleryEntries() {
      const q = (state.presetGallerySearch || "").trim().toLowerCase();
      const fmt = state.presetGalleryFormat || "all";
      return getAllGalleryEntries().filter((entry) => {
        if (fmt !== "all" && entry.fmt !== fmt) return false;
        if (!q) return true;
        const s = entry.preset.settings || {};
        const hay = [
          entry.preset.name,
          entry.preset.description,
          entry.preset.purpose,
          entry.preset.specs ? Object.values(entry.preset.specs).join(" ") : "",
          entry.fmt,
          s.pdfPalette,
          s.pdfShadow || s.htmlExportShadow,
          s.pdfEffect || s.htmlExportEffect,
          s.pdfSubqStyle || s.htmlExportSubqStyle,
          s.pdfGroupBy || s.htmlExportGroupBy,
        ].filter(Boolean).join(" ").toLowerCase();
        return hay.includes(q);
      });
    }

    function renderPresetGallery() {
      const allEntries = getAllGalleryEntries();
      const counts = { all: allEntries.length, pdf: 0, html: 0, json: 0 };
      for (const e of allEntries) counts[e.fmt] += 1;

      if (el.btnEpPresetGallery) {
        el.btnEpPresetGallery.textContent = `Gallery (${counts.all})`;
        el.btnEpPresetGallery.classList.toggle("is-active", Boolean(state.presetGalleryOpen));
        el.btnEpPresetGallery.setAttribute("aria-expanded", state.presetGalleryOpen ? "true" : "false");
      }
      if (el.epPresetGallery) el.epPresetGallery.hidden = !state.presetGalleryOpen;
      if (el.epGalCntAll) el.epGalCntAll.textContent = `(${counts.all})`;
      if (el.epGalCntPdf) el.epGalCntPdf.textContent = `(${counts.pdf})`;
      if (el.epGalCntHtml) el.epGalCntHtml.textContent = `(${counts.html})`;
      if (el.epGalCntJson) el.epGalCntJson.textContent = `(${counts.json})`;

      for (const b of el.epGalleryFmtButtons || []) {
        const active = b.getAttribute("data-gallery-fmt") === state.presetGalleryFormat;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      }

      if (!state.presetGalleryOpen || !el.epPresetGalleryGrid) return;

      const validUids = new Set(allEntries.map((e) => e.uid));
      for (const uid of Array.from(state.selectedPresetIds)) {
        if (!validUids.has(uid)) state.selectedPresetIds.delete(uid);
      }

      const selCount = state.selectedPresetIds.size;
      if (el.epGalSelCount) el.epGalSelCount.textContent = `${selCount} selected`;
      if (el.epGalleryBulkBar) el.epGalleryBulkBar.hidden = selCount === 0;

      const rgbArrToCss = (arr) => Array.isArray(arr) ? `rgb(${arr[0]}, ${arr[1]}, ${arr[2]})` : "#ffffff";
      const filtered = getFilteredGalleryEntries();
      el.epPresetGalleryGrid.innerHTML = "";
      const frag = document.createDocumentFragment();

      for (const entry of filtered) {
        const { fmt, preset, uid } = entry;
        const s = preset.settings || {};
        const isSelected = state.selectedPresetIds.has(uid);
        const isActive = fmt === state.exportPreviewMode && preset.id === state.activeExportPresetId;

        const card = document.createElement("div");
        card.className = `ep-gallery-card${isActive ? " is-active" : ""}${isSelected ? " is-selected" : ""}`;
        card.setAttribute("role", "listitem");
        card.setAttribute("data-preset-uid", uid);

        let bg = "#ffffff";
        let ink = "#111827";
        let accent = "#c43626";
        let cardBg = "#f6f7f9";
        let borderCol = "#d5dae1";
        let lisiereCol = "#c43626";
        let hasBorder = true;
        let hasLisiere = true;
        let cols = 1;
        let shadow = "none";
        let effect = "none";
        let subqStyle = "plain";
        let groupBy = "chapter";

        if (fmt === "pdf") {
          const palKey = s.pdfPrintColor === "bw" || s.pdfPalette === "print-classic" ? "print-classic" : (s.pdfPalette || "classic");
          const p = PDF_PALETTES[palKey] || PDF_PALETTES.classic;
          bg = s.pdfCustomBg || rgbArrToCss(p.paper);
          ink = s.pdfCustomText || rgbArrToCss(p.ink);
          accent = s.pdfCustomAccent || rgbArrToCss(p.accent);
          cardBg = s.pdfCustomCardBg || rgbArrToCss(p.solBg);
          borderCol = s.pdfCustomBorder || rgbArrToCss(p.rule);
          lisiereCol = s.pdfCustomLisiere || s.pdfCustomAccent || rgbArrToCss(p.solHeading);
          hasBorder = s.pdfNormalBorder !== undefined ? s.pdfNormalBorder !== false : s.pdfHideBorders !== true;
          hasLisiere = s.pdfLisiere !== false;
          cols = s.pdfColumns || 1;
          shadow = s.pdfShadow || "none";
          effect = s.pdfEffect || "none";
          subqStyle = s.pdfSubqStyle || "plain";
          groupBy = s.pdfGroupBy || "chapter";
        } else if (fmt === "html") {
          const dark = s.htmlExportTheme === "dark";
          bg = s.htmlExportBg || (dark ? "#111419" : "#ffffff");
          ink = s.htmlExportText || (dark ? "#e8edf3" : "#15181e");
          accent = s.htmlExportAccent || (dark ? "#e05a47" : "#c43626");
          cardBg = s.htmlExportCardBg || (dark ? "#171b22" : "#f6f7f9");
          borderCol = s.htmlExportBorderColor || (dark ? "#2c3340" : "#d5dae1");
          lisiereCol = s.htmlExportLisiereColor || accent;
          hasBorder = s.htmlExportBorder !== "none";
          hasLisiere = s.htmlExportLisiere !== false;
          cols = s.htmlExportCols || 1;
          shadow = s.htmlExportShadow || "none";
          effect = s.htmlExportEffect || "none";
          subqStyle = s.htmlExportSubqStyle || "plain";
          groupBy = s.htmlExportGroupBy || "chapter";
        } else {
          bg = "#0f172a";
          ink = "#e2e8f0";
          accent = "#14b8a6";
          cardBg = "#1e293b";
          borderCol = "#334155";
          lisiereCol = "#14b8a6";
          hasBorder = true;
          hasLisiere = false;
        }

        const shadowCss =
          shadow === "soft" ? "0 3px 6px rgba(15,23,42,0.22)"
            : shadow === "hard" ? `3px 3px 0 ${borderCol}`
              : shadow === "accent" ? `3px 3px 0 ${accent}`
                : "none";
        const effectTop = effect === "top-bar" ? `border-top: 3px solid ${accent};` : "";
        const effectOutline = effect === "double-frame" ? `outline: 1px solid ${accent}; outline-offset: -3px;` : "";
        const effectHead = effect === "tinted-head" ? `background: color-mix(in srgb, ${accent} 18%, transparent);` : "";

        const tagParts = [];
        if (fmt === "json") {
          tagParts.push((s.jsonExportLang || "both").toUpperCase());
          tagParts.push(s.jsonExportIndent === 0 ? "Min" : `${s.jsonExportIndent || 2}sp`);
        } else {
          tagParts.push(`${cols}col`);
          if (subqStyle !== "plain") tagParts.push(subqStyle);
          if (shadow !== "none") tagParts.push(`sh:${shadow}`);
          if (effect !== "none") tagParts.push(effect);
          if (groupBy !== "chapter") tagParts.push(`grp:${groupBy}`);
        }

        const isPdfFmt = fmt === "pdf";
        const thumbPageSize = isPdfFmt ? (s.pdfPageSize || "a4") : "a4";
        const thumbFont = isPdfFmt ? (s.pdfBodyFont || "editorial") : (s.htmlExportFont || "sans");
        const thumbFontFam =
          thumbFont === "mono" ? "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
            : thumbFont === "serif" ? "Georgia, 'Times New Roman', serif"
              : thumbFont === "editorial" ? "'Iowan Old Style', Georgia, serif"
                : "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
        const thumbShowHeader = isPdfFmt ? s.pdfShowHeader !== false : true;
        const thumbHeadAlign = isPdfFmt ? (s.pdfHeaderAlign || "left") : "left";
        const thumbShowSol = s.showSolutions !== undefined ? s.showSolutions !== false : (s.pdfShowSolutions !== false && s.htmlExportSolutions !== false);
        const thumbShowHints = s.showHints !== undefined ? s.showHints !== false : (s.pdfPrintHints !== false && s.htmlExportHints !== false);
        const thumbLangBoth = (s.langMode || s.htmlExportLang || "en") === "both";
        const thumbCols = Math.max(1, Math.min(3, cols));
        const thumbAspect = thumbPageSize === "letter" ? "1.294" : "1.414";

        const thumbPageWidth = 98;
        const thumbPageHeight = thumbPageSize === "letter" ? 126 : 138;
        const thumbFontPt = isPdfFmt ? (Number(s.pdfFontSize) || 10) : 10;
        const thumbBlock = (kind, label, tone, edge) =>
          '<div class="epgt-block epgt-' + kind + '" style="background:' + tone + ';border-left:' + (hasLisiere ? "2px solid " + edge : "0") + ';border-top:' + (hasBorder ? "0.5px solid " + borderCol : "0") + ';">' +
            '<b style="color:' + edge + ';">' + label + '</b>' +
            '<i style="width:91%;background:' + ink + ';"></i><i style="width:72%;background:' + ink + ';"></i>' +
          '</div>';
        const thumbExercise = (n) => {
          const hint = isPdfFmt ? s.pdfPrintHints === true : false;
          const solution = isPdfFmt ? s.pdfShowSolutions !== false : true;
          const hintMarkup = hint ? thumbBlock("hint", "HINT · THEOREM", "color-mix(in srgb, " + accent + " 9%, " + bg + ")", accent) : "";
          const solutionMarkup = solution ? thumbBlock("solution", "SOLUTION", cardBg, lisiereCol) : "";
          const optionalMarkup = (s.blockOrder || s.pdfBlockOrder) === "solution-first"
            ? solutionMarkup + hintMarkup
            : hintMarkup + solutionMarkup;
          return '<div class="epgt-ex">' +
            '<div class="epgt-ex-head"><b style="color:' + accent + ';">0' + n + ' · EXERCISE</b><span style="color:' + ink + ';">2.5 pts</span></div>' +
            '<div class="epgt-meta"><i style="width:31%;background:' + ink + ';"></i><i style="width:21%;background:' + ink + ';"></i></div>' +
            '<div class="epgt-statement"><i style="width:95%;background:' + ink + ';"></i><i style="width:82%;background:' + ink + ';"></i><i style="width:67%;background:' + ink + ';"></i></div>' +
            '<div class="epgt-subq"><i style="width:80%;background:' + ink + ';"></i><i style="width:58%;background:' + ink + ';"></i></div>' +
            optionalMarkup + '</div>';
        };
        const thumbColumn = (col) =>
          '<div class="epgt-col">' + thumbExercise(col * 2 + 1) + thumbExercise(col * 2 + 2) + '</div>';
        const thumbLangLabel = s.langMode === "both"
          ? ((s.langOrder || s.pdfLangOrder) === "fr-en" ? "FR / EN" : "EN / FR")
          : (s.langMode || "en").toUpperCase();
        const thumbHeader = thumbShowHeader
          ? '<header class="epgt-head" style="text-align:' + thumbHeadAlign + ';' + effectHead + '">' +
              '<span class="epgt-kicker" style="color:' + accent + ';">MATH READER · ' + thumbLangLabel + '</span>' +
              '<b class="epgt-title" style="color:' + ink + ';">Problem Collection</b>' +
              '<span class="epgt-sub" style="color:' + ink + ';">12 EXERCISES · ' + thumbPageSize.toUpperCase() + '</span>' +
              '<i class="epgt-head-rule" style="background:' + borderCol + ';"></i></header>'
          : "";
        const thumbInner = fmt === "json"
          ? '<div class="epgt-page epgt-json" style="width:' + thumbPageWidth + 'px;height:' + thumbPageHeight + 'px;background:' + bg + ';color:' + ink + ';border-color:' + borderCol + ';">' +
              '<b style="color:' + accent + ';">MATH READER · JSON</b>' +
              '<span><strong>"exercise_id"</strong> : <i></i></span><span><strong>"statement_en"</strong> : <i></i></span>' +
              '<span><strong>"solution"</strong> : <i></i></span><span><strong>"theorems"</strong> : <i></i></span>' +
              '<span><strong>"difficulty"</strong> : <i></i></span><span><strong>"figures"</strong> : <i></i></span></div>'
          : '<div class="epgt-page" style="width:' + thumbPageWidth + 'px;height:' + thumbPageHeight + 'px;background:' + bg + ';color:' + ink + ';border-color:' + (hasBorder ? borderCol : "transparent") + ';font-family:' + thumbFontFam + ';box-shadow:' + shadowCss + ';' + effectTop + effectOutline + '">' +
              thumbHeader +
              '<div class="epgt-cols" style="grid-template-columns:repeat(' + thumbCols + ',minmax(0,1fr));">' +
                Array.from({ length: thumbCols }, (_, i) => thumbColumn(i)).join("") +
              '</div><footer class="epgt-footer" style="color:' + ink + ';border-top:' + (hasBorder ? "0.5px solid " + borderCol : "0") + ';">MATH READER <span>01 / 04</span></footer></div>';
        const description = preset.description || preset.purpose || (fmt.toUpperCase() + " export preset.");
        const purposeLabel = preset.purpose || "";
        const specSummary = preset.specs
          ? Object.values(preset.specs).filter(Boolean).join(" · ")
          : (thumbPageSize.toUpperCase() + " · " + thumbCols + " column" + (thumbCols > 1 ? "s" : ""));
        if (isPdfFmt) {
          tagParts.push(thumbPageSize.toUpperCase());
          tagParts.push(thumbFont + " " + thumbFontPt + "pt");
          if (thumbLangBoth) tagParts.push((s.langOrder || s.pdfLangOrder) === "fr-en" ? "FR → EN" : "EN → FR");
          if ((s.blockOrder || s.pdfBlockOrder) === "solution-first") tagParts.push("Solution first");
        }
        card.innerHTML =
          '<div class="ep-gallery-card-head"><label class="ep-gallery-cb-wrap">' +
            '<input type="checkbox" class="ep-gallery-cb" ' + (isSelected ? "checked" : "") + ' aria-label="Select preset ' + escapeHtml(preset.name) + '" />' +
            '<span>Select</span></label><span class="ep-gallery-fmt is-' + fmt + '">' + fmt + '</span></div>' +
          '<div class="ep-gallery-thumb" style="background:var(--surface-2, #edf0f3);border-color:transparent;">' + thumbInner + '</div>' +
          '<div class="ep-gallery-name" title="' + escapeHtml(preset.name) + '">' + escapeHtml(preset.name) + '</div>' +
          '<div class="ep-gallery-description" title="' + escapeHtml(purposeLabel) + '">' + escapeHtml(description) + '</div>' +
          '<div class="ep-gallery-tags" title="' + escapeHtml(specSummary) + '">' + escapeHtml(specSummary || tagParts.join(" · ") || "Custom layout") + '</div>';

        const cb = card.querySelector(".ep-gallery-cb");
        const cbWrap = card.querySelector(".ep-gallery-cb-wrap");
        if (cbWrap) {
          cbWrap.addEventListener("click", (ev) => ev.stopPropagation());
        }
        if (cb) {
          cb.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (ev.shiftKey && state.lastSelectedPresetId) {
              const uids = filtered.map((x) => x.uid);
              const a = uids.indexOf(state.lastSelectedPresetId);
              const b = uids.indexOf(uid);
              if (a !== -1 && b !== -1) {
                const [lo, hi] = a < b ? [a, b] : [b, a];
                for (let k = lo; k <= hi; k += 1) {
                  if (cb.checked) state.selectedPresetIds.add(uids[k]);
                  else state.selectedPresetIds.delete(uids[k]);
                }
              }
            } else if (cb.checked) {
              state.selectedPresetIds.add(uid);
            } else {
              state.selectedPresetIds.delete(uid);
            }
            state.lastSelectedPresetId = uid;
            renderPresetGallery();
          });
        }

        card.addEventListener("click", () => {
          state.exportPreviewMode = fmt;
          state.activeExportPresetId = preset.id;
          applyExportPresetSettings(fmt, preset.settings);
          renderExportPresetBar();
          showToast(`Preset "${preset.name}" applied`);
        });

        frag.appendChild(card);
      }

      el.epPresetGalleryGrid.appendChild(frag);
    }

    function renderExportPresetBar() {
      const mode = state.exportPreviewMode;
      renderPresetGallery();
      if (!el.epPresetSelect || (mode !== "pdf" && mode !== "html" && mode !== "json")) return;
      const list = (state.exportPresets && state.exportPresets[mode]) || [];
      if (!list.some((p) => p.id === state.activeExportPresetId)) {
        state.activeExportPresetId = "";
      }
      el.epPresetSelect.innerHTML = "";
      const emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = list.length > 0 ? `— Saved ${mode.toUpperCase()} presets (${list.length}) —` : `— No saved ${mode.toUpperCase()} presets —`;
      el.epPresetSelect.appendChild(emptyOpt);
      for (const p of list) {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = p.name;
        el.epPresetSelect.appendChild(opt);
      }
      el.epPresetSelect.value = state.activeExportPresetId;
      const hasSel = Boolean(state.activeExportPresetId);
      if (el.btnEpPresetUpdate) el.btnEpPresetUpdate.disabled = !hasSel;
      if (el.btnEpPresetDelete) el.btnEpPresetDelete.disabled = !hasSel;
    }

    if (el.btnEpPresetGallery) {
      el.btnEpPresetGallery.addEventListener("click", () => {
        state.presetGalleryOpen = !state.presetGalleryOpen;
        renderPresetGallery();
      });
    }
    if (el.btnEpGalClose) {
      el.btnEpGalClose.addEventListener("click", () => {
        state.presetGalleryOpen = false;
        renderPresetGallery();
      });
    }
    for (const b of el.epGalleryFmtButtons || []) {
      b.addEventListener("click", () => {
        state.presetGalleryFormat = b.getAttribute("data-gallery-fmt") || "all";
        renderPresetGallery();
      });
    }
    if (el.epGallerySearch) {
      el.epGallerySearch.addEventListener("input", () => {
        state.presetGallerySearch = el.epGallerySearch.value || "";
        renderPresetGallery();
      });
    }
    if (el.btnEpGalSelAll) {
      el.btnEpGalSelAll.addEventListener("click", () => {
        for (const e of getFilteredGalleryEntries()) state.selectedPresetIds.add(e.uid);
        renderPresetGallery();
      });
    }
    if (el.btnEpGalSelNone) {
      el.btnEpGalSelNone.addEventListener("click", () => {
        state.selectedPresetIds.clear();
        state.lastSelectedPresetId = "";
        renderPresetGallery();
      });
    }

    const mutateSelectedPresets = (mutator, toastMsg) => {
      const entries = getAllGalleryEntries().filter((e) => state.selectedPresetIds.has(e.uid));
      if (entries.length === 0) return;
      for (const e of entries) mutator(e);
      saveExportPresets();
      renderExportPresetBar();
      if (toastMsg) showToast(toastMsg(entries.length));
    };

    if (el.epBulkShadow) {
      el.epBulkShadow.addEventListener("change", () => {
        const val = el.epBulkShadow.value;
        if (!val) return;
        mutateSelectedPresets((e) => {
          if (e.fmt === "pdf") e.preset.settings.pdfShadow = val;
          else if (e.fmt === "html") e.preset.settings.htmlExportShadow = val;
        }, (n) => `Shadow "${val}" applied to ${n} preset(s)`);
        el.epBulkShadow.value = "";
      });
    }
    if (el.epBulkEffect) {
      el.epBulkEffect.addEventListener("change", () => {
        const val = el.epBulkEffect.value;
        if (!val) return;
        mutateSelectedPresets((e) => {
          if (e.fmt === "pdf") e.preset.settings.pdfEffect = val;
          else if (e.fmt === "html") e.preset.settings.htmlExportEffect = val;
        }, (n) => `Effect "${val}" applied to ${n} preset(s)`);
        el.epBulkEffect.value = "";
      });
    }
    if (el.btnEpBulkBorder) {
      el.btnEpBulkBorder.addEventListener("click", () => {
        mutateSelectedPresets((e) => {
          if (e.fmt === "pdf") {
            const next = e.preset.settings.pdfNormalBorder === false;
            e.preset.settings.pdfNormalBorder = next;
            e.preset.settings.pdfHideBorders = !next;
          } else if (e.fmt === "html") {
            e.preset.settings.htmlExportBorder = e.preset.settings.htmlExportBorder === "none" ? "thin" : "none";
          }
        }, (n) => `Toggled border on ${n} preset(s)`);
      });
    }
    if (el.btnEpBulkLisiere) {
      el.btnEpBulkLisiere.addEventListener("click", () => {
        mutateSelectedPresets((e) => {
          if (e.fmt === "pdf") e.preset.settings.pdfLisiere = e.preset.settings.pdfLisiere === false;
          else if (e.fmt === "html") e.preset.settings.htmlExportLisiere = e.preset.settings.htmlExportLisiere === false;
        }, (n) => `Toggled lisière on ${n} preset(s)`);
      });
    }
    if (el.btnEpBulkDuplicate) {
      el.btnEpBulkDuplicate.addEventListener("click", () => {
        const entries = getAllGalleryEntries().filter((e) => state.selectedPresetIds.has(e.uid));
        if (entries.length === 0) return;
        for (const e of entries) {
          const copyId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const copyName = `${e.preset.name} (Copy)`.slice(0, 60);
          state.exportPresets[e.fmt].push({
            id: copyId,
            name: copyName,
            settings: JSON.parse(JSON.stringify(e.preset.settings)),
          });
        }
        saveExportPresets();
        renderExportPresetBar();
        showToast(`Duplicated ${entries.length} preset(s)`);
      });
    }
    if (el.btnEpBulkExport) {
      el.btnEpBulkExport.addEventListener("click", () => {
        const entries = getAllGalleryEntries().filter((e) => state.selectedPresetIds.has(e.uid));
        if (entries.length === 0) return;
        const payload = { pdf: [], html: [], json: [] };
        for (const e of entries) payload[e.fmt].push(e.preset);
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `starmath-presets-${entries.length}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Exported ${entries.length} preset(s)`);
      });
    }
    if (el.btnEpBulkDelete) {
      el.btnEpBulkDelete.addEventListener("click", () => {
        const selectedUids = new Set(state.selectedPresetIds);
        if (selectedUids.size === 0) return;
        let removedCount = 0;
        for (const fmt of ["pdf", "html", "json"]) {
          const before = (state.exportPresets[fmt] || []).length;
          state.exportPresets[fmt] = (state.exportPresets[fmt] || []).filter((p) => !selectedUids.has(`${fmt}::${p.id}`));
          removedCount += before - state.exportPresets[fmt].length;
        }
        state.selectedPresetIds.clear();
        state.lastSelectedPresetId = "";
        saveExportPresets();
        renderExportPresetBar();
        showToast(`Deleted ${removedCount} preset(s)`);
      });
    }

    if (el.epPresetSelect) {
      el.epPresetSelect.addEventListener("change", () => {
        const mode = state.exportPreviewMode;
        const id = el.epPresetSelect.value;
        state.activeExportPresetId = id;
        const preset = ((state.exportPresets && state.exportPresets[mode]) || []).find((p) => p.id === id);
        if (preset) {
          applyExportPresetSettings(mode, preset.settings);
          showToast(`Preset "${preset.name}" applied`);
        }
        renderExportPresetBar();
      });
    }

    if (el.btnEpPresetSave) {
      el.btnEpPresetSave.addEventListener("click", () => {
        if (!el.epPresetForm) return;
        el.epPresetForm.hidden = false;
        if (el.epPresetName) {
          el.epPresetName.value = "";
          el.epPresetName.focus();
        }
      });
    }

    if (el.btnEpPresetCancel) {
      el.btnEpPresetCancel.addEventListener("click", () => {
        if (el.epPresetForm) el.epPresetForm.hidden = true;
      });
    }

    if (el.epPresetForm) {
      el.epPresetForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const mode = state.exportPreviewMode;
        if (mode !== "pdf" && mode !== "html" && mode !== "json") return;
        const name = (el.epPresetName && el.epPresetName.value.trim()) || "";
        if (!name) return;
        const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        state.exportPresets = state.exportPresets || { pdf: [], html: [], json: [] };
        state.exportPresets[mode] = state.exportPresets[mode] || [];
        state.exportPresets[mode].push({ id, name, settings: captureExportPresetSettings(mode) });
        state.activeExportPresetId = id;
        saveExportPresets();
        el.epPresetForm.hidden = true;
        renderExportPresetBar();
        showToast(`Saved ${mode.toUpperCase()} preset "${name}"`);
      });
    }

    if (el.btnEpPresetUpdate) {
      el.btnEpPresetUpdate.addEventListener("click", () => {
        const mode = state.exportPreviewMode;
        const list = (state.exportPresets && state.exportPresets[mode]) || [];
        const preset = list.find((p) => p.id === state.activeExportPresetId);
        if (!preset) return;
        preset.settings = captureExportPresetSettings(mode);
        saveExportPresets();
        renderExportPresetBar();
        showToast(`Updated preset "${preset.name}"`);
      });
    }

    if (el.btnEpPresetDelete) {
      el.btnEpPresetDelete.addEventListener("click", () => {
        const mode = state.exportPreviewMode;
        const list = (state.exportPresets && state.exportPresets[mode]) || [];
        const idx = list.findIndex((p) => p.id === state.activeExportPresetId);
        if (idx === -1) return;
        const [removed] = list.splice(idx, 1);
        state.activeExportPresetId = "";
        saveExportPresets();
        renderExportPresetBar();
        showToast(`Deleted preset "${removed.name}"`);
      });
    }

    for (const b of el.epModeButtons || []) {
      b.addEventListener("click", () => {
        const m = b.getAttribute("data-ep-mode");
        if (m === "pdf" || m === "html" || m === "json") {
          state.exportPreviewMode = m;
          state.activeExportPresetId = "";
          if (el.epPresetForm) el.epPresetForm.hidden = true;
          refreshExportPreview({ immediate: true });
        }
      });
    }

    if (el.btnExportScopeClear) {
      el.btnExportScopeClear.addEventListener("click", () => {
        state.exportSelectedOnly = false;
        refreshExportPreview({ immediate: true });
      });
    }

    // Bulk selection bar handlers
    if (el.btnSelAllFiltered) {
      el.btnSelAllFiltered.addEventListener("click", () => {
        const filteredIds = Array.from(new Set(
          getFilteredRecords()
            .map((r) => r.raw && typeof r.raw.exercise_id === "string" ? r.raw.exercise_id.trim() : "")
            .filter(Boolean)
        ));
        if (filteredIds.length === 0) return;
        const allSelected = filteredIds.every((id) => state.selectedExerciseIds.has(id));
        // Toggle only the current filtered set; keep selections outside the filter intact.
        for (const id of filteredIds) {
          if (allSelected) state.selectedExerciseIds.delete(id);
          else state.selectedExerciseIds.add(id);
        }
        renderResults();
      });
    }
    if (el.btnSelPage) {
      el.btnSelPage.addEventListener("click", () => {
        const visibleIds = Array.from(el.exercisesList.querySelectorAll("[data-select-exercise]"))
          .map((n) => n.getAttribute("data-select-exercise") || "")
          .filter(Boolean);
        const allPageSelected = visibleIds.length > 0 && visibleIds.every((id) => state.selectedExerciseIds.has(id));
        for (const id of visibleIds) {
          if (allPageSelected) state.selectedExerciseIds.delete(id);
          else state.selectedExerciseIds.add(id);
        }
        renderResults();
      });
    }
    if (el.btnSelClear) {
      el.btnSelClear.addEventListener("click", () => {
        state.selectedExerciseIds.clear();
        state.lastSelectedCardId = "";
        renderResults();
      });
    }
    if (el.btnSelMarkSolved) {
      el.btnSelMarkSolved.addEventListener("click", () => applyBulkStatus("solved", el.btnSelMarkSolved));
    }
    if (el.btnSelMarkTodo) {
      el.btnSelMarkTodo.addEventListener("click", () => applyBulkStatus("todo", el.btnSelMarkTodo));
    }
    if (el.btnSelExportPdf) {
      el.btnSelExportPdf.addEventListener("click", () => openExportPreview("pdf", "", true));
    }
    if (el.btnSelExportHtml) {
      el.btnSelExportHtml.addEventListener("click", () => openExportPreview("html", "", true));
    }
    if (el.btnSelExportJson) {
      el.btnSelExportJson.addEventListener("click", () => openExportPreview("json", "", true));
    }

    // HTML export customization handlers
    for (const b of el.epHtmlThemeButtons) {
      b.addEventListener("click", () => {
        state.htmlExportTheme = b.getAttribute("data-ep-html-theme") === "dark" ? "dark" : "light";
        if (!patchExportPreviewInPlace()) refreshExportPreview();
      });
    }
    for (const b of el.epHtmlColButtons) {
      b.addEventListener("click", () => {
        const n = Number(b.getAttribute("data-ep-html-col"));
        state.htmlExportCols = n === 3 ? 3 : n === 2 ? 2 : 1;
        refreshExportPreview();
      });
    }
    for (const b of el.epHtmlFontButtons) {
      b.addEventListener("click", () => {
        const f = b.getAttribute("data-ep-html-font");
        state.htmlExportFont = f === "serif" ? "serif" : f === "mono" ? "mono" : "sans";
        refreshExportPreview();
      });
    }
    for (const b of el.epHtmlFigSizeButtons) {
      b.addEventListener("click", () => {
        const v = b.getAttribute("data-ep-html-figsize");
        state.htmlExportFigSize = v === "small" || v === "full" ? v : "medium";
        state.pdfFigureSize = state.htmlExportFigSize;
        savePrefs();
        syncLanguageAndPdfControls();
        if (!patchExportPreviewInPlace({ updateVars: true })) refreshExportPreview();
      });
    }
    for (const b of el.epHtmlBorderButtons || []) {
      b.addEventListener("click", () => {
        const v = b.getAttribute("data-ep-html-border");
        state.htmlExportBorder = v === "none" || v === "strong" ? v : "thin";
        savePrefs();
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlLisiere) {
      el.btnEpHtmlLisiere.addEventListener("click", () => {
        state.htmlExportLisiere = state.htmlExportLisiere === false;
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    if (el.btnEpHtmlResetColors) {
      el.btnEpHtmlResetColors.addEventListener("click", () => {
        state.htmlExportBg = "";
        state.htmlExportText = "";
        state.htmlExportAccent = "";
        state.htmlExportCardBg = "";
        state.htmlExportBorderColor = "";
        state.htmlExportLisiereColor = "";
        savePrefs();
        closeIntegratedColorPicker();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    for (const inp of el.htmlRangeInputs || []) {
      inp.addEventListener("input", () => {
        const k = inp.getAttribute("data-html-range");
        const val = Number.parseFloat(inp.value);
        if (!Number.isFinite(val)) return;
        if (k === "margin") state.htmlExportMargin = val;
        else if (k === "cardPad") state.htmlExportCardPad = val;
        else if (k === "blockMargin") state.htmlExportBlockMargin = Math.min(36, Math.max(0, Math.round(val)));
        else if (k === "solutionMargin") state.htmlExportSolutionMargin = Math.min(40, Math.max(0, Math.round(val)));
        else if (k === "cardGap") state.htmlExportCardGap = val;
        else if (k === "fontSize") state.htmlExportFontSize = val;
        else if (k === "lineHeight") state.htmlExportLineHeight = Math.round(val * 20) / 20;
        else if (k === "radius") state.htmlExportRadius = val;
        else if (k === "maxWidth") state.htmlExportMaxWidth = val;
        else if (k === "lisiereWidth") state.htmlExportLisiereWidth = Math.min(10, Math.max(1, Math.round(val * 2) / 2));
        else if (k === "subqGap") state.htmlExportSubqGap = Math.min(24, Math.max(4, Math.round(val)));
        savePrefs();
        if (state.exportPreviewMode === "html") {
          syncExportPreviewControls();
          refreshExportPreview();
        }
      });
    }

    for (const b of el.epHtmlSubqStyleButtons || []) {
      b.addEventListener("click", () => {
        state.htmlExportSubqStyle = b.getAttribute("data-ep-html-subq-style") || "plain";
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    for (const b of el.epHtmlSubqLabelButtons || []) {
      b.addEventListener("click", () => {
        state.htmlExportSubqLabels = b.getAttribute("data-ep-html-subq-labels") || "default";
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    for (const b of el.epHtmlShadowButtons || []) {
      b.addEventListener("click", () => {
        state.htmlExportShadow = b.getAttribute("data-ep-html-shadow") || "none";
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    for (const b of el.epHtmlEffectButtons || []) {
      b.addEventListener("click", () => {
        state.htmlExportEffect = b.getAttribute("data-ep-html-effect") || "none";
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    for (const b of el.epHtmlGroupByButtons || []) {
      b.addEventListener("click", () => {
        state.htmlExportGroupBy = b.getAttribute("data-ep-html-groupby") || "chapter";
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }
    if (el.btnEpHtmlProvSub) {
      el.btnEpHtmlProvSub.addEventListener("click", () => {
        state.htmlExportProvSubtitles = !state.htmlExportProvSubtitles;
        savePrefs();
        syncExportPreviewControls();
        if (state.exportPreviewMode === "html") refreshExportPreview();
      });
    }

    // JSON export customization handlers
    for (const b of el.epJsonLangButtons || []) {
      b.addEventListener("click", () => {
        const v = b.getAttribute("data-ep-json-lang");
        state.jsonExportLang = v === "en" || v === "fr" ? v : "both";
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    for (const b of el.epJsonIndentButtons || []) {
      b.addEventListener("click", () => {
        state.jsonExportIndent = Number(b.getAttribute("data-ep-json-indent")) || 0;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpJsonMeta) {
      el.btnEpJsonMeta.addEventListener("click", () => {
        state.jsonExportMeta = !state.jsonExportMeta;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpJsonSolutions) {
      el.btnEpJsonSolutions.addEventListener("click", () => {
        state.jsonExportSolutions = !state.jsonExportSolutions;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpJsonHints) {
      el.btnEpJsonHints.addEventListener("click", () => {
        state.jsonExportHints = !state.jsonExportHints;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpJsonFigures) {
      el.btnEpJsonFigures.addEventListener("click", () => {
        state.jsonExportFigures = !state.jsonExportFigures;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpJsonStatus) {
      el.btnEpJsonStatus.addEventListener("click", () => {
        state.jsonExportStatus = !state.jsonExportStatus;
        if (state.exportPreviewMode === "json") refreshExportPreview();
      });
    }
    if (el.btnEpHtmlToc) {
      el.btnEpHtmlToc.addEventListener("click", () => {
        state.htmlExportToc = !state.htmlExportToc;
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlSolutions) {
      el.btnEpHtmlSolutions.addEventListener("click", () => {
        state.showSolutions = !state.showSolutions;
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlHints) {
      el.btnEpHtmlHints.addEventListener("click", () => {
        state.showHints = !state.showHints;
        refreshExportPreview();
      });
    }
    if (el.btnEpHtmlKeepFigColors) {
      el.btnEpHtmlKeepFigColors.addEventListener("click", () => {
        state.figuresKeepColor = !state.figuresKeepColor;
        applyComfort();
        savePrefs();
        syncExportPreviewControls();
      });
    }

    if (el.btnPdfPopoverExport) {
      el.btnPdfPopoverExport.addEventListener("click", () => openExportPreview("html"));
    }

    if (el.btnPdfPopoverExportJson) {
      el.btnPdfPopoverExportJson.addEventListener("click", () => openExportPreview("json"));
    }

    if (el.btnPdfExportHtml) {
      el.btnPdfExportHtml.addEventListener("click", () => openExportPreview("html"));
    }

    if (el.btnPdfExportJson) {
      el.btnPdfExportJson.addEventListener("click", () => openExportPreview("json"));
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
        openExportPreview("json");
      });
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
          triggerMiterSnap(document.getElementById("goal-calc-mascot"));
          triggerMiterSnap(el.activityMascot);
          spawnMiterMiniEffect(el.btnGoalCalcApply);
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

    /* Interactive 2-Column Layout Controls (Auto / 1 / 2) */
    for (const btn of el.readerColButtons || []) {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-reader-col");
        const parsed = Number(val);
        state.readerColumns = [1, 2, 3, 4, 5].includes(parsed) ? parsed : "auto";
        state.readerColumnsLinked = false;
        savePrefs();
        scheduleDiskPrefsSave();
        syncReaderColumnsLayout();
      });
    }

    /* Exercise Collections Sidebar & Picker Event Listeners */
    if (el.btnNewCollection && el.newCollectionForm && el.newCollectionInput) {
      el.btnNewCollection.addEventListener("click", () => {
        const willShow = el.newCollectionForm.hidden;
        el.newCollectionForm.hidden = !willShow;
        if (willShow) {
          el.newCollectionInput.value = "";
          el.newCollectionInput.focus();
        }
      });
      el.newCollectionForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = el.newCollectionInput.value.trim();
        if (!name) return;
        const col = createCollection(name);
        el.newCollectionInput.value = "";
        el.newCollectionForm.hidden = true;
        renderCollectionsList();
        if (col) showToast(`Collection "${col.name}" created`);
      });
      el.newCollectionInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          el.newCollectionForm.hidden = true;
        }
      });
    }

    if (el.btnClearActiveCollection) {
      el.btnClearActiveCollection.addEventListener("click", () => {
        state.selectedCollectionId = "";
        state.currentPage = 1;
        renderCollectionsList();
        renderResults();
      });
    }

    if (el.btnExportCollections) {
      el.btnExportCollections.addEventListener("click", () => {
        exportAllCollectionsJson();
      });
    }

    if (el.collectionsList) {
      el.collectionsList.addEventListener("click", (e) => {
        const solveBtn = e.target.closest("[data-solve-collection]");
        if (solveBtn) {
          const cid = solveBtn.getAttribute("data-solve-collection") || "";
          if (cid) solveCollectionSinceCreation(cid, solveBtn);
          return;
        }

        const expBtn = e.target.closest("[data-export-collection]");
        if (expBtn) {
          const cid = expBtn.getAttribute("data-export-collection") || "";
          openCollectionExportPopover(cid, expBtn);
          return;
        }

        const selBtn = e.target.closest("[data-select-collection]");
        if (selBtn) {
          const cid = selBtn.getAttribute("data-select-collection") || "";
          state.selectedCollectionId = state.selectedCollectionId === cid ? "" : cid;
          state.currentPage = 1;
          renderCollectionsList();
          renderResults();
          closeMobileSidebar();
          scrollToResultsTop();
          return;
        }

        const renBtn = e.target.closest("[data-rename-collection]");
        if (renBtn) {
          const cid = renBtn.getAttribute("data-rename-collection");
          const col = (state.collections || []).find((c) => c.id === cid);
          const row = el.collectionsList.querySelector(`[data-col-row="${CSS.escape(cid)}"]`);
          if (!col || !row) return;
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "col-create-input";
          inp.value = col.name;
          inp.maxLength = 80;
          inp.setAttribute("aria-label", "Rename collection");
          row.innerHTML = "";
          row.appendChild(inp);
          inp.focus();
          inp.select();
          let renameDone = false;
          const onBlur = () => finishRename(true);
          const finishRename = (save) => {
            if (renameDone) return;
            renameDone = true;
            inp.removeEventListener("blur", onBlur);
            if (save) {
              const next = inp.value.trim();
              if (next && next !== col.name) {
                col.name = next.slice(0, 80);
                persistCollectionsChange();
                showToast(`Renamed to "${col.name}"`);
              }
            }
            renderCollectionsList();
          };
          inp.addEventListener("keydown", (ke) => {
            if (ke.key === "Enter") {
              ke.preventDefault();
              finishRename(true);
            } else if (ke.key === "Escape") {
              ke.preventDefault();
              finishRename(false);
            }
          });
          inp.addEventListener("blur", onBlur);
          return;
        }

        const delBtn = e.target.closest("[data-delete-collection]");
        if (delBtn) {
          const cid = delBtn.getAttribute("data-delete-collection");
          const col = (state.collections || []).find((c) => c.id === cid);
          if (!col) return;
          if (!delBtn.getAttribute("data-armed")) {
            delBtn.setAttribute("data-armed", "1");
            delBtn.classList.add("is-armed");
            delBtn.textContent = "OK?";
            window.setTimeout(() => {
              if (delBtn.isConnected) {
                delBtn.removeAttribute("data-armed");
                delBtn.classList.remove("is-armed");
                delBtn.textContent = "×";
              }
            }, 3000);
            return;
          }
          const solvedIds = [];
          const seenSolved = new Set();
          for (const rawId of col.exercise_ids || []) {
            const cleanId = String(rawId || "").trim();
            if (cleanId && !seenSolved.has(cleanId) && getExerciseStatus(cleanId) === "solved") {
              seenSolved.add(cleanId);
              solvedIds.push(cleanId);
            }
          }
          if (solvedIds.length > 0 && col.created_at) {
            const dStart = new Date(col.created_at);
            const todayKey = toLocalDateKey(new Date());
            const startKey = !Number.isNaN(dStart.getTime()) ? toLocalDateKey(dStart) : "";
            if (startKey && todayKey && startKey <= todayKey) {
              const filteredSpans = (state.solvedSpans || []).filter((sp) => sp.id !== col.id);
              filteredSpans.push({
                id: col.id,
                start_date: startKey,
                end_date: todayKey,
                exercise_ids: solvedIds,
              });
              state.solvedSpans = filteredSpans;
            }
          }
          state.collections = (state.collections || []).filter((c) => c.id !== cid);
          if (state.selectedCollectionId === cid) state.selectedCollectionId = "";
          if (state.collectionExportId === cid) closeCollectionExportPopover();
          if (state.exportCollectionId === cid) state.exportCollectionId = "";
          persistCollectionsChange();
          renderCollectionsList();
          renderResults();
          if (el.activityDialog && el.activityDialog.open) renderActivityDialog();
          showToast(`Deleted "${col.name}"`);
        }
      });
    }

    if (el.collectionExportPopover) {
      el.collectionExportPopover.addEventListener("click", (e) => {
        const fmtBtn = e.target.closest("[data-ce-format]");
        if (!fmtBtn || !state.collectionExportId) return;
        const cid = state.collectionExportId;
        const fmt = fmtBtn.getAttribute("data-ce-format");
        closeCollectionExportPopover();
        if (fmt === "pdf") {
          openExportPreview("pdf", cid);
        } else if (fmt === "html") {
          openExportPreview("html", cid);
        } else if (fmt === "json") {
          exportSingleCollectionJson(cid);
        }
      });
    }

    document.addEventListener("click", (e) => {
      if (
        el.collectionExportPopover &&
        !el.collectionExportPopover.hidden &&
        !e.target.closest("#collection-export-popover") &&
        !e.target.closest("[data-export-collection]")
      ) {
        closeCollectionExportPopover();
      }
    });

    if (el.collectionPickerPopover) {
      el.collectionPickerPopover.addEventListener("change", (e) => {
        const cb = e.target.closest("[data-cp-toggle]");
        if (!cb || !state.collectionPickerExId) return;
        const cid = cb.getAttribute("data-cp-toggle");
        const exId = state.collectionPickerExId;
        const added = toggleExerciseInCollection(cid, exId);
        const col = (state.collections || []).find((c) => c.id === cid);
        renderCollectionsList();
        renderCollectionPickerList(exId);
        syncCardCollectionButtonDom(exId);
        if (state.selectedCollectionId === cid && !added) {
          renderResults();
        }
        if (col) showToast(added ? `Added to "${col.name}"` : `Removed from "${col.name}"`);
      });
    }

    if (el.cpCreateForm && el.cpCreateInput) {
      el.cpCreateForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = el.cpCreateInput.value.trim();
        const exId = state.collectionPickerExId;
        if (!name || !exId) return;
        const col = createCollection(name, exId);
        el.cpCreateInput.value = "";
        renderCollectionsList();
        renderCollectionPickerList(exId);
        syncCardCollectionButtonDom(exId);
        if (col) showToast(`Added to "${col.name}"`);
      });
    }

    /* Generator Prompt Modal (with canonical theorems & fixed chapter option) */
    const getAllLoadedTheorems = () => Array.from(state.theoremsById.values());

    const buildTheoremsCopyText = (includeDetails) => {
      const list = getAllLoadedTheorems();
      if (list.length === 0) return "// No theorems loaded in theorems.json yet.";
      if (!includeDetails) {
        const compact = list.map((t) => ({
          id: t.id,
          name_en: t.name_en || "",
          name_fr: t.name_fr || "",
          category: t.category || "",
        }));
        return JSON.stringify(compact, null, 2);
      }
      return JSON.stringify({ theorems: list }, null, 2);
    };

    const getAllPossibleChapters = () => {
      const names = new Set(BIOF_CHAPTERS);
      for (const ch of state.allChapters || []) {
        const label = typeof ch === "string" ? ch : ch.id || ch.label || "";
        if (label && label.trim()) names.add(label.trim());
      }
      return Array.from(names).sort((a, b) => a.localeCompare(b, "fr"));
    };

    const populateGenPromptChapters = () => {
      if (!el.gpChapterSelect) return;
      const prev = el.gpChapterSelect.value;
      const sorted = getAllPossibleChapters();
      el.gpChapterSelect.innerHTML = "";
      const autoOpt = document.createElement("option");
      autoOpt.value = "";
      autoOpt.textContent = "Auto (assign per exercise)";
      el.gpChapterSelect.appendChild(autoOpt);
      for (const chName of sorted) {
        const opt = document.createElement("option");
        opt.value = chName;
        opt.textContent = chName;
        el.gpChapterSelect.appendChild(opt);
      }
      const customOpt = document.createElement("option");
      customOpt.value = "__custom__";
      customOpt.textContent = "Custom chapter…";
      el.gpChapterSelect.appendChild(customOpt);
      if (prev && Array.from(el.gpChapterSelect.options).some((o) => o.value === prev)) {
        el.gpChapterSelect.value = prev;
      }
      if (el.gpChapterCustomWrap) {
        el.gpChapterCustomWrap.hidden = el.gpChapterSelect.value !== "__custom__";
      }
    };

    const getChosenFixedChapter = () => {
      if (!el.gpChapterSelect) return "";
      if (el.gpChapterSelect.value === "__custom__") {
        return el.gpChapterCustom ? el.gpChapterCustom.value.trim() : "";
      }
      return el.gpChapterSelect.value.trim();
    };

    const buildGeneratorPromptText = () => {
      const isCountAuto = el.gpCountAuto ? el.gpCountAuto.checked : true;
      const count = Math.max(1, Math.min(100, Number(el.gpCount && el.gpCount.value) || 10));
      const lang = (el.gpLang && el.gpLang.value) || "auto";
      const prov = (el.gpProvenance && el.gpProvenance.value) || "auto";
      const diff = (el.gpDifficulty && el.gpDifficulty.value) || "auto";
      const auth = (el.gpAuthenticity && el.gpAuthenticity.value) || "auto";
      const subq = (el.gpSubquestions && el.gpSubquestions.value) || "auto";
      const synth = (el.gpSynthetic && el.gpSynthetic.value) || "auto";
      const notes = (el.gpNotes && el.gpNotes.value.trim()) || "";
      const fixedChapter = getChosenFixedChapter();
      const includeTh = el.gpIncludeTheorems ? el.gpIncludeTheorems.checked : true;
      const includeDetails = el.gpIncludeThDetails ? el.gpIncludeThDetails.checked : false;
      const includeFigures = el.gpIncludeFigures ? el.gpIncludeFigures.checked : true;
      const includeSchema = el.gpIncludeSchema ? el.gpIncludeSchema.checked : true;
      const thList = getAllLoadedTheorems();

      const chapterChoices = getAllPossibleChapters();

      const canonicalProvenances = [
        "Moroccan exercises",
        "SAT sample",
        "OpenDoors tasks",
        "IMO shortlist",
        "OTHER",
      ];
      const loadedProvChoices = (state.allProvenances || [])
        .map((p) => (typeof p === "string" ? p : p.id || p.label || "").trim())
        .filter(Boolean);
      const provChoices = Array.from(new Set([...canonicalProvenances, ...loadedProvChoices]));

      const langRule =
        lang === "auto"
          ? `AUTO (choose per exercise from all possible modes): "both" (bilingual EN + FR statements & solutions), "fr" (French primary: *_is_synthetic_fr false when verbatim + English translation synthetic: true), or "en" (English primary: *_is_synthetic_en false when verbatim + French translation synthetic: true). ALWAYS populate both EN and FR fields.`
          : lang === "fr"
            ? "FR primary (statement_is_synthetic_fr: false, solution_is_synthetic_fr: false when verbatim); provide academic English translations (synthetic: true)."
            : lang === "en"
              ? "EN primary (statement_is_synthetic_en: false, solution_is_synthetic_en: false when verbatim); provide academic French translations (synthetic: true)."
              : "Bilingual EN + FR: provide complete, rigorous statements and step-by-step solutions in both English and French.";

      const provRule =
        prov === "auto"
          ? `AUTO (choose strictly one exact case-sensitive value per exercise for "source_provenance" from: ${provChoices.map((p) => `"${p}"`).join(", ")}).`
          : `Set "source_provenance" to "${prov}" (exact case-sensitive enum value) for EVERY exercise.`;

      const diffMap = {
        foundational: "0.1 to 0.9 (Foundational — direct definition or single-step exercise)",
        easy: "0.5 to 1.5 (Easy — introductory / standard application)",
        medium: "1.5 to 2.5 (Medium — multi-step Bac / standard exam problem)",
        hard: "2.5 to 3.5 (Hard — challenging / synthesis problem)",
        olympiad: "3.5 to 10.0 (Olympiad — competition / proof-heavy)",
        mixed: "0.5 to 3.5 (varied progression across difficulty tiers)",
      };
      const diffRule =
        diff === "auto"
          ? `AUTO (calibrate every exercise rigorously on the AoPS 0.0–10.0 scale with exact 1 decimal place / multipleOf 0.1, e.g. 0.8, 1.4, 2.3, 3.4, 6.7, across tiers: Foundational < 1.0, Easy 0.5–1.5, Medium 1.5–2.5, Hard 2.5–3.5, Olympiad 3.5–10.0).`
          : `${diffMap[diff] || diffMap.mixed}, rounded to exact 1 decimal place (multipleOf: 0.1).`;

      const authRule =
        auth === "auto"
          ? `AUTO (choose strictly one exact enum per exercise from all 4 allowed values: ${AUTHENTICITY_ENUM.map((a) => `"${a}"`).join(" | ")}).`
          : `Set "authenticity" to "${auth}" for EVERY exercise (unless a verbatim fidelity rule forces a stricter classification when extracting from source).`;

      const subqRule =
        subq === "auto"
          ? `AUTO (choose per exercise): [] when standalone, or an ordered array of { "label", "statement_en", "statement_fr" } (e.g. "1)", "a)", "b)", "a.1)") preserving original order and hierarchy.`
          : subq === "with"
            ? `Include numbered/lettered parts in "sub_questions" as an ordered array of { "label", "statement_en", "statement_fr" } for EVERY exercise (never empty).`
            : `Use standalone exercises with "sub_questions": [] for EVERY exercise.`;

      const synthRule =
        synth === "auto"
          ? `AUTO (set the 4 booleans accurately per exercise): false = directly extracted from the source in that language; true = translated, independently solved/authored, or substantially reconstructed in that language.`
          : synth === "both_orig"
            ? `Both EN and FR statements & solutions are directly extracted from the source: set statement_is_synthetic_en, statement_is_synthetic_fr, solution_is_synthetic_en, solution_is_synthetic_fr to false.`
            : synth === "synthetic"
              ? `Synthetic / independently authored: set statement_is_synthetic_en, statement_is_synthetic_fr, solution_is_synthetic_en, solution_is_synthetic_fr to true.`
              : `Primary source language is directly extracted (*_is_synthetic_<primary>: false) and the target translation is marked true (*_is_synthetic_<target>: true).`;

      const chapterRule = fixedChapter
        ? `FIXED CHAPTER — Set "best_matching_chapter" to EXACTLY "${fixedChapter}" for EVERY exercise. Do not alter or vary the chapter string.`
        : `AUTO — Assign exactly one "best_matching_chapter" per exercise matching the mathematical knowledge principally assessed (exact spelling from the ${chapterChoices.length} allowed chapters in Section 7).`;

      const sampleChapter = fixedChapter || chapterChoices[0] || "Limite d'une fonction numérique";
      const sampleProv = prov === "auto" ? provChoices[0] || "Moroccan exercises" : prov;
      const sampleAuth = auth === "auto" ? AUTHENTICITY_ENUM[0] : auth;
      const theoremCategories = Object.entries(THEOREM_CATEGORY_FR)
        .map(([en, fr]) => `"${en}" (FR: "${fr}")`)
        .join(", ");

      const lines = [
        `# Complete Bilingual Mathematics Exercise Extraction & Generation — Starmath Architecture (Strict JSON)`,
        ``,
        `You are an expert bilingual (French & English) mathematics curriculum editor and LaTeX formatter.`,
        `You may receive attached **PDF/source documents** (containing mathematics exercises and possibly solutions/answer keys) and/or the current centralized **\`theorems.json\`** catalog.`,
        ``,
        isCountAuto
          ? `Extract or generate **ALL applicable mathematics exercises** (Exercises count: **AUTO** — if source PDFs/texts are provided, extract EVERY exercise from the first page to the last page without skipping; otherwise author a cohesive, non-redundant set of 8–15 exercises matching the configuration below) and return:`
          : `Extract or generate **EXACTLY ${count} mathematics exercises** matching the configuration below and return:`,
        `1. The **complete updated \`theorems.json\`** (all original entries preserved unchanged in their exact order + any newly needed theorems or variants appended strictly **after the last existing theorem ID**, with zero duplicate IDs).`,
        `2. The **new exercises JSON array** (\`exercises.json\` or \`<dataset_name>.json\`) referencing valid canonical IDs present in that complete \`theorems.json\`.`,
        ``,
        `Return ONLY strictly valid JSON (no conversational text, commentary, or prose outside the required JSON deliverables). If emitting both files in one reply, output strictly two fenced JSON blocks labeled \`theorems.json\` and \`<dataset_name>.json\`.`,
        ``,
        `---`,
        ``,
        `## Configuration Summary`,
        `- **Count**: ${isCountAuto ? "AUTO (extract every exercise from source, or 8–15 if authoring)" : `EXACTLY ${count} exercises`}`,
        `- **Language policy**: ${langRule}`,
        `- **Source provenance**: ${provRule}`,
        `- **Difficulty (AoPS 0.0–10.0)**: ${diffRule}`,
        `- **Authenticity**: ${authRule}`,
        `- **Sub-questions**: ${subqRule}`,
        `- **Synthetic flags**: ${synthRule}`,
        `- **Chapter classification**: ${chapterRule}`,
      ];

      if (notes) {
        lines.push(``, `### Topic Focus / Source Material / Custom Instructions`, notes);
      }

      lines.push(
        ``,
        `---`,
        ``,
        `## 1. Completeness & Structure`,
        `- Process every page of every attached document from start to finish (including supplementary tests, exams, homework, and appendices).`,
        `- Never skip, merge, or silently omit exercises, and never combine two distinct exercises merely because they share a topic.`,
        `- Treat every independently numbered exercise as a separate JSON object and preserve original numbering, hypotheses, definitions, domains, and quantifiers.`,
        `- Omit purely administrative text (dates, school headers, point totals, motivational notes) unless mathematically relevant.`,
        ``,
        `## 2. Document-Wide Solution Search & Mandatory Solution Policy`,
        `**Never assume a solution immediately follows its exercise.** Perform a two-pass search across the entire document:`,
        `1. Extract all exercises first.`,
        `2. Re-scan the entire PDF/document specifically for answer keys, correction sections at the end, appendices, worked examples, or separate derivation pages. Match strictly by exercise number, exact wording, expressions, and given values—never by proximity or topic alone.`,
        ``,
        `**Every exercise MUST have both \`solution_en\` and \`solution_fr\` populated (NEVER \`""\`):**`,
        `- **Case A — Solution exists in the source**: Extract it faithfully, preserving its reasoning, intermediate steps, and final answers; translate accurately if monolingual.`,
        `- **Case B — No solution exists in the source (or newly authored problem)**: Independently solve completely step-by-step with rigorous derivations (never just a bare final answer), verify consistency, and mark \`solution_is_synthetic_en\` / \`solution_is_synthetic_fr\` as \`true\`.`,
        `- **Partial solution**: Preserve the extracted part and complete only missing steps/sub-questions (marking the completed solution synthetic as \`true\`).`,
        ``,
        `## 3. Fidelity, KaTeX & Symbolic Line Breaks`,
        `- Use **KaTeX-compatible LaTeX**: inline math \`$...$\` (compact) and standalone display equations \`$$...$$\`. Never emit raw HTML tags.`,
        `- **Intentional line breaks**: Encode symbolic \`\\n\` or \`\\n\\n\` inside JSON strings between hypotheses, distinct conditions, sub-question blocks, and proof steps. Never insert raw physical newlines inside JSON strings; double-escape every backslash (\`\\\\frac{a}{b}\`, \`\\\\mathbb{R}\`) and quote (\`\\"\`).`,
        `- Verify scanned/ambiguous characters carefully (\`1\` vs \`l\`, \`0\` vs \`O\`, \`x\` vs \`×\`, \`-\` vs \`=\`). Never invent unreadable symbols.`,
        `- **Authenticity rule (applies to statements)**:`,
        `  - \`"directly extracted"\`: Faithful verbatim reproduction. Adding symbolic \`\\n\` / \`\\n\\n\` line breaks for readability **keeps** \`"directly extracted"\` as long as zero characters, symbols, or mathematical tokens change.`,
        `  - \`"minimal change not affecting the statement"\`: At least one non-line-break character/normalization changed without altering the math.`,
        `  - \`"correction of an error or typo in the statement"\`: Demonstrable typo/error fixed while preserving intended problem.`,
        `  - \`"statement altered"\`: Substantive wording/problem modification (avoid unless necessary).`,
        ``,
        `## 4. Academic Translation & Locale-Strict Mathematical Notation`,
        `- Use recognized academic terminology (no literal word-for-word translation): e.g. *TAF ↔ Mean Value Theorem (MVT)*, *TVI ↔ Intermediate Value Theorem (IVT)*, *Théorème des gendarmes ↔ Squeeze Theorem*, *Tableau de variations ↔ Variation table*, *Primitive ↔ Antiderivative*, *Forme canonique / sommet $S(\\\\alpha; \\\\beta)$ ↔ Vertex form / vertex $(h, k)$*.`,
        `- Strictly adapt notation per language across statements, solutions, sub-questions, definitions, formulas, and hints:`,
        `  | French notation | English notation |`,
        `  |---|---|`,
        `  | \`]a; b[\` / \`[a; b[\` | \`(a, b)\` / \`[a, b)\` |`,
        `  | \`[0,5; 2]\` (decimal comma, \`;\`) | \`[0.5, 2]\` (decimal point, \`,\`) |`,
        `  | \`\\\\mathbb{R}^*\` | \`\\\\mathbb{R} \\\\setminus \\\\{0\\\\}\` |`,
        `  | \`\\\\operatorname{ch}(x)\`, \`\\\\operatorname{sh}(x)\` | \`\\\\cosh(x)\`, \`\\\\sinh(x)\` |`,
        `  | \`\\\\text{si}\`, \`\\\\text{et}\`, \`\\\\text{ou}\`, \`\\\\text{aucune solution}\` | \`\\\\text{if}\`, \`\\\\text{and}\`, \`\\\\text{or}\`, \`\\\\text{no solution}\` |`,
        `- Mandatory boolean flags on every exercise: \`statement_is_synthetic_en\`, \`statement_is_synthetic_fr\`, \`solution_is_synthetic_en\`, \`solution_is_synthetic_fr\` (\`false\` = directly extracted in that language; \`true\` = translated, authored, or reconstructed).`,
        ``,
        `## 5. Sub-Questions`,
        `- Store sub-questions in \`sub_questions\` as an ordered array of \`{ "label", "statement_en", "statement_fr" }\` preserving original labels and hierarchy (e.g. \`"1)"\`, \`"a)"\`, \`"a.1)"\`), or \`[]\` when none exist.`,
        ``,
        includeFigures
          ? [
              `## 6. Direct Figure Extraction (Optional \`figures\` Field)`,
              `- Extract figures ONLY when an actual mathematical diagram/graph exists in the source PDF—NEVER invent, redraw, or generate SVG/placeholders/URLs, and NEVER create a figure merely because an exercise asks the student to draw one.`,
              `- Crop cleanly, compress as JPEG, encode on a single Base64 line (\`data:image/jpeg;base64,...\` with integer \`width >= 1\`, \`height >= 1\`, and \`label\`).`,
              `- **If there is no existing figure, OMIT \`figures\` completely (do NOT emit \`[]\` or \`null\`).**`,
            ].join("\n")
          : `## 6. Figures\n- Do NOT include the \`figures\` property on exercise objects.`,
        ``,
        `## 7. Chapter Classification (\`best_matching_chapter\`)`,
        fixedChapter
          ? `- Use strictly: \`"${fixedChapter}"\` for every exercise.`
          : `- Must be strictly one of these ${chapterChoices.length} exact strings:\n  ${chapterChoices.map((c, idx) => `${idx + 1}. ${c}`).join("\n  ")}`,
        ``,
        `## 8. Exercise IDs, AoPS Difficulty & Source Provenance`,
        `- **\`exercise_id\`**: Unique, concise lowercase slug (e.g. \`bac_sm_2023_ex1\`, \`sat_pt8_m1_q12\`)—never just a page number and never duplicated.`,
        `- **\`difficulty\`**: Number in \`[0.0, 10.0]\` calibrated rigorously on AoPS scale to **1 decimal place** (\`multipleOf: 0.1\`, e.g. \`1.4\`, \`2.7\`, \`3.8\`) based strictly on mathematical depth and insight rather than arithmetic length.`,
        `- **\`source_provenance\`**: Strictly one case-sensitive enum from: ${provChoices.map((p) => `\`"${p}"\``).join(", ")}.`,
        ``,
        `## 9. Matching & Extending \`theorems.json\` (\`recommended_theorems\`)`,
        `- Reuse existing canonical theorem \`id\`s from \`theorems.json\` first. Keep every original theorem entry unchanged in exact order.`,
        `- Append new theorems strictly **after the last existing ID** using unique kebab-case \`id\`s and all 11 required fields: \`id\`, \`name_en\`, \`name_fr\`, \`category\`, \`category_fr\`, \`definition_en\`, \`definition_fr\`, \`formula_en\`, \`formula_fr\`, \`general_hint_en\`, \`general_hint_fr\`.`,
        `- Allowed theorem categories: ${theoremCategories}.`,
        `- Every exercise's \`recommended_theorems\` must be a non-empty, duplicate-free array of valid IDs present in the returned \`theorems.json\`.`,
        ``,
        `## 10. Example Exercise Output Structure`,
        `\`\`\`json`,
        `[`,
        `  {`,
        `    "exercise_id": "unique_slug_ex1",`,
        `    "statement_en": "First paragraph.\\n\\nLet $f(x) = \\\\frac{x^2}{x-1}$ on $(1, +\\\\infty)$.",`,
        `    "statement_fr": "Premier paragraphe.\\n\\nSoit $f(x) = \\\\frac{x^2}{x-1}$ sur $]1; +\\\\infty[$.",`,
        `    "solution_en": "Complete English mathematical derivation in LaTeX.",`,
        `    "solution_fr": "Corrigé mathématique complet en français avec LaTeX.",`,
        `    "authenticity": "${sampleAuth}",`,
        `    "statement_is_synthetic_en": true,`,
        `    "statement_is_synthetic_fr": false,`,
        `    "solution_is_synthetic_en": true,`,
        `    "solution_is_synthetic_fr": false,`,
        `    "sub_questions": [`,
        `      { "label": "1)", "statement_en": "...", "statement_fr": "..." }`,
        `    ],`,
        `    "best_matching_chapter": "${sampleChapter}",`,
        `    "difficulty": 2.4,`,
        `    "source_provenance": "${sampleProv}",`,
        `    "recommended_theorems": ["canonical-theorem-id"]`,
        `  }`,
        `]`,
        `\`\`\``,
      );

      if (includeSchema) {
        const schemaChapters = fixedChapter ? [fixedChapter] : chapterChoices;
        const schemaProvenances = prov === "auto" ? provChoices : [prov];
        const schemaAuths = auth === "auto" ? AUTHENTICITY_ENUM : [auth];
        const exercisesSchema = {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          $id: "starmath-bilingual-exercises.schema.json",
          type: "array",
          minItems: isCountAuto ? 1 : count,
          ...(isCountAuto ? {} : { maxItems: count }),
          items: {
            type: "object",
            additionalProperties: false,
            required: [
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
              "difficulty",
              "source_provenance",
              "recommended_theorems",
            ],
            properties: {
              exercise_id: { type: "string", minLength: 1 },
              statement_en: { type: "string", minLength: 1 },
              statement_fr: { type: "string", minLength: 1 },
              solution_en: { type: "string", minLength: 1 },
              solution_fr: { type: "string", minLength: 1 },
              authenticity: { type: "string", enum: schemaAuths },
              statement_is_synthetic_en: { type: "boolean" },
              statement_is_synthetic_fr: { type: "boolean" },
              solution_is_synthetic_en: { type: "boolean" },
              solution_is_synthetic_fr: { type: "boolean" },
              sub_questions: {
                type: "array",
                ...(subq === "with" ? { minItems: 1 } : subq === "none" ? { maxItems: 0 } : {}),
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["label", "statement_en", "statement_fr"],
                  properties: {
                    label: { type: "string", minLength: 1 },
                    statement_en: { type: "string", minLength: 1 },
                    statement_fr: { type: "string", minLength: 1 },
                  },
                },
              },
              ...(includeFigures
                ? {
                    figures: {
                      type: "array",
                      minItems: 1,
                      items: {
                        type: "object",
                        additionalProperties: false,
                        required: ["label", "width", "height", "data_uri"],
                        properties: {
                          label: { type: "string", minLength: 1 },
                          width: { type: "integer", minimum: 1 },
                          height: { type: "integer", minimum: 1 },
                          data_uri: {
                            type: "string",
                            pattern: "^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$",
                          },
                        },
                      },
                    },
                  }
                : {}),
              best_matching_chapter: { type: "string", enum: schemaChapters },
              difficulty: { type: "number", minimum: 0, maximum: 10, multipleOf: 0.1 },
              source_provenance: { type: "string", enum: schemaProvenances },
              recommended_theorems: {
                type: "array",
                minItems: 1,
                uniqueItems: true,
                items: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
              },
            },
          },
        };
        const theoremsSchema = {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          $id: "starmath-theorems-catalog.schema.json",
          type: "object",
          additionalProperties: false,
          required: ["title", "theorems"],
          properties: {
            title: { type: "string", minLength: 1 },
            theorems: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "id",
                  "name_en",
                  "name_fr",
                  "category",
                  "category_fr",
                  "definition_en",
                  "definition_fr",
                  "formula_en",
                  "formula_fr",
                  "general_hint_en",
                  "general_hint_fr",
                ],
                properties: {
                  id: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
                  name_en: { type: "string", minLength: 1 },
                  name_fr: { type: "string", minLength: 1 },
                  category: { type: "string", minLength: 1 },
                  category_fr: { type: "string", minLength: 1 },
                  definition_en: { type: "string", minLength: 1 },
                  definition_fr: { type: "string", minLength: 1 },
                  formula_en: { type: "string", minLength: 1 },
                  formula_fr: { type: "string", minLength: 1 },
                  general_hint_en: { type: "string", minLength: 1 },
                  general_hint_fr: { type: "string", minLength: 1 },
                },
              },
            },
          },
        };
        lines.push(
          ``,
          `## 11. Mandatory JSON Schemas (Draft 2020-12)`,
          `### Exercises Array Schema`,
          `\`\`\`json`,
          JSON.stringify(exercisesSchema, null, 2),
          `\`\`\``,
          `### Theorems Catalog Schema (\`theorems.json\`)`,
          `\`\`\`json`,
          JSON.stringify(theoremsSchema, null, 2),
          `\`\`\``,
        );
      }

      lines.push(
        ``,
        `## Final Verification Checklist`,
        `- Zero unknown keys (\`additionalProperties: false\`); omit \`figures\` completely if absent.`,
        `- Escaped \`\\n\` / \`\\n\\n\` for readability; zero raw unescaped newlines inside JSON strings.`,
        `- \`difficulty\` is a number in \`[0, 10]\` rounded to 1 decimal place (\`multipleOf: 0.1\`).`,
        `- \`solution_en\` and \`solution_fr\` are never empty (\`""\`).`,
        `- 100% referential integrity between \`recommended_theorems\` and \`theorems.json\`, with existing theorems preserved unchanged in original order.`,
      );

      if (includeTh && thList.length > 0) {
        lines.push(
          ``,
          `## Existing Canonical Theorems (${thList.length} entries — REUSE exact IDs first!)`,
          buildTheoremsCopyText(includeDetails),
        );
      } else if (includeTh && thList.length === 0) {
        lines.push(
          ``,
          `## Theorems Catalog`,
          `No \`theorems.json\` entries are currently loaded. Provide canonical kebab-case IDs in \`recommended_theorems\` and return the complete \`theorems.json\` object.`,
        );
      }

      return lines.join("\n");
    };

    const updateGenPromptPreview = () => {
      const thCount = getAllLoadedTheorems().length;
      if (el.gpThCount) el.gpThCount.textContent = String(thCount);
      if (!el.gpTextarea) return;
      const text = buildGeneratorPromptText();
      el.gpTextarea.value = text;
      if (el.gpMeta) {
        const fixedCh = getChosenFixedChapter();
        const isCountAuto = el.gpCountAuto ? el.gpCountAuto.checked : false;
        const parts = [`${thCount} theorems`, `${text.length.toLocaleString("en-US")} chars`];
        if (isCountAuto) parts.unshift("Count: Auto");
        if (fixedCh) parts.unshift(`Chapter: ${fixedCh}`);
        el.gpMeta.textContent = parts.join(" · ");
      }
    };

    if (el.btnOpenGenPrompt && el.genPromptDialog) {
      el.btnOpenGenPrompt.addEventListener("click", () => {
        populateGenPromptChapters();
        updateGenPromptPreview();
        openDialog(el.genPromptDialog);
      });
    }

    if (el.btnQuickCopyPrompt) {
      el.btnQuickCopyPrompt.addEventListener("click", async () => {
        populateGenPromptChapters();
        const promptText = buildGeneratorPromptText();
        const thCount = getAllLoadedTheorems().length;
        await copyText(promptText, `Prompt copied (${thCount} theorems)`);
        triggerMiterSnap(el.btnQuickCopyPrompt);
      });
    }

    if (el.genPromptDialog) {
      el.genPromptDialog.addEventListener("click", (e) => {
        if (e.target === el.genPromptDialog) closeDialog(el.genPromptDialog);
      });
    }

    if (el.gpCountAuto) {
      el.gpCountAuto.addEventListener("change", () => {
        if (el.gpCount) {
          el.gpCount.disabled = el.gpCountAuto.checked;
          if (!el.gpCountAuto.checked) el.gpCount.focus();
        }
        updateGenPromptPreview();
      });
    }

    for (const inputEl of [
      el.gpChapterSelect,
      el.gpChapterCustom,
      el.gpCount,
      el.gpLang,
      el.gpProvenance,
      el.gpDifficulty,
      el.gpAuthenticity,
      el.gpSubquestions,
      el.gpSynthetic,
      el.gpNotes,
      el.gpIncludeTheorems,
      el.gpIncludeThDetails,
      el.gpIncludeFigures,
      el.gpIncludeSchema,
    ]) {
      if (!inputEl) continue;
      const evName =
        inputEl.tagName === "TEXTAREA" || (inputEl.tagName === "INPUT" && (inputEl.type === "text" || inputEl.type === "number"))
          ? "input"
          : "change";
      inputEl.addEventListener(evName, () => {
        if (inputEl === el.gpChapterSelect && el.gpChapterCustomWrap) {
          el.gpChapterCustomWrap.hidden = el.gpChapterSelect.value !== "__custom__";
          if (!el.gpChapterCustomWrap.hidden && el.gpChapterCustom) el.gpChapterCustom.focus();
        }
        updateGenPromptPreview();
      });
    }

    if (el.btnGpCopy) {
      el.btnGpCopy.addEventListener("click", async () => {
        const text = el.gpTextarea ? el.gpTextarea.value : buildGeneratorPromptText();
        await copyText(text, "Generator prompt copied");
        const prev = el.btnGpCopy.textContent;
        el.btnGpCopy.textContent = "Copied!";
        triggerMiterSnap(document.querySelector('[data-miter="prompt"]'));
        spawnMiterMiniEffect(el.btnGpCopy);
        window.setTimeout(() => {
          if (el.btnGpCopy && el.btnGpCopy.isConnected) el.btnGpCopy.textContent = prev || "Copy prompt";
        }, 1600);
      });
    }

    if (el.btnGpCopyTheorems) {
      el.btnGpCopyTheorems.addEventListener("click", async () => {
        const includeDetails = el.gpIncludeThDetails ? el.gpIncludeThDetails.checked : false;
        const thText = buildTheoremsCopyText(includeDetails);
        const thCount = getAllLoadedTheorems().length;
        await copyText(thText, `Copied ${thCount} theorems`);
      });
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
        if (el.collectionExportPopover && !el.collectionExportPopover.hidden) {
          closeCollectionExportPopover();
          return;
        }
        if (el.collectionPickerPopover && !el.collectionPickerPopover.hidden) {
          closeCollectionPicker();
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
          Boolean(el.genPromptDialog && el.genPromptDialog.open) ||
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

  function triggerMiterSnap(host) {
    if (!host || !(host instanceof Element)) return;
    host.classList.remove("is-snapping");
    // Force reflow so rapid consecutive clicks/solves replay the mechanical snap cleanly
    void host.getBoundingClientRect();
    host.classList.add("is-snapping");
    window.clearTimeout(host._miterSnapTimer);
    host._miterSnapTimer = window.setTimeout(() => {
      host.classList.remove("is-snapping");
    }, 520);
  }

  function pulseResultsMiniMark() {
    const miniMark = document.getElementById("results-mini-mark");
    if (!miniMark) return;
    miniMark.classList.remove("is-pulsing");
    void miniMark.getBoundingClientRect();
    miniMark.classList.add("is-pulsing");
    window.clearTimeout(miniMark._pulseTimer);
    miniMark._pulseTimer = window.setTimeout(() => {
      miniMark.classList.remove("is-pulsing");
    }, 320);
  }

  function spawnMiterMiniEffect(anchorEl) {
    pulseResultsMiniMark();
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !anchorEl || !(anchorEl instanceof Element)) return;
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const pop = document.createElement("span");
    pop.className = "miter-mini-pop";
    pop.setAttribute("aria-hidden", "true");
    pop.style.left = `${Math.round(rect.left + rect.width * 0.5)}px`;
    pop.style.top = `${Math.round(Math.max(12, rect.top - 4))}px`;

    pop.innerHTML = `<svg class="miter-mini-svg" viewBox="0 0 20 20" width="18" height="18" fill="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" aria-hidden="true"><path d="M10 2.2L12.3 7.7L17.8 10L12.3 12.3L10 17.8L7.7 12.3L2.2 10L7.7 7.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" fill="none"/></svg>`;

    document.body.appendChild(pop);
    window.setTimeout(() => {
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    }, 620);
  }

  function initMiterMascot() {
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hosts = Array.from(document.querySelectorAll(".miter-host"));
    if (hosts.length === 0) return;

    hosts.forEach((host) => {
      host.addEventListener("click", () => {
        triggerMiterSnap(host);
        spawnMiterMiniEffect(host);
      });
    });

    const brandLink = document.getElementById("brand-link");
    const topbarMiter = document.querySelector('[data-miter="topbar"]');
    if (brandLink && topbarMiter) {
      brandLink.addEventListener("click", () => {
        triggerMiterSnap(topbarMiter);
        spawnMiterMiniEffect(topbarMiter);
      });
    }

    if (prefersReduced) return;

    // Subtle cursor parallax strictly on the Hero medium emblem
    const heroHost = document.querySelector('[data-miter="hero"]');
    if (!heroHost) return;
    let rafId = 0;
    let lastX = 0;
    let lastY = 0;
    const maxReach = 240;

    function updateParallax() {
      rafId = 0;
      const rect = heroHost.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = lastX - cx;
      const dy = lastY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= maxReach) {
        const weight = 1 - dist / maxReach;
        const mx = Math.max(-1, Math.min(1, (dx / maxReach) * (0.7 + weight * 0.9)));
        const my = Math.max(-1, Math.min(1, (dy / maxReach) * (0.7 + weight * 0.9)));
        heroHost.style.setProperty("--mx", mx.toFixed(3));
        heroHost.style.setProperty("--my", my.toFixed(3));
      } else if (heroHost.style.getPropertyValue("--mx") !== "0") {
        heroHost.style.setProperty("--mx", "0");
        heroHost.style.setProperty("--my", "0");
      }
    }

    document.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerType === "touch") return;
        lastX = ev.clientX;
        lastY = ev.clientY;
        if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
      },
      { passive: true }
    );

    document.addEventListener(
      "pointerleave",
      () => {
        heroHost.style.setProperty("--mx", "0");
        heroHost.style.setProperty("--my", "0");
      },
      { passive: true }
    );
  }

  /* Initialization */
  applyTheme(state.theme);
  applyComfort();
  syncSidebarState();
  bindEvents();
  initMiterMascot();
  el.sidebarManifestLabel.textContent = state.settings.manifestPath.split("/").pop() || "manifest.json";
  checkLocalServerHealth();
  loadFromManifest();
})();

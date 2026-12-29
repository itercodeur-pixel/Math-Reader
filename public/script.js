/* Axiom — Pure Vanilla JS bilingual math exercise reader (manifest-indexed, no framework, no TypeScript, no drag & drop) */
(function () {
  "use strict";

  const STORAGE_KEY_SETTINGS = "axiom_settings_v2";
  const STORAGE_KEY_THEME = "axiom_theme_v1";
  const STORAGE_KEY_LANG = "axiom_lang_v2";
  const STORAGE_KEY_PREFS = "axiom_prefs_v2";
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
    "second_best_matching_chapter",
    "third_best_matching_chapter",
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
    sidebarCollapsed: savedPrefs.sidebarCollapsed,
    manifestTitle: "",
    theoremsPath: "./theorems.json",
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
    filterProvenance: "",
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
    openSolutions: new Set(),
    openHints: new Set(),
    focusedRecordKey: null,
    currentPage: 1,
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
    filterProvenance: document.getElementById("filter-provenance"),
    filterDifficultyMin: document.getElementById("filter-difficulty-min"),
    filterDifficultyMax: document.getElementById("filter-difficulty-max"),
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
    btnResetFilters: document.getElementById("btn-reset-filters"),
    searchInput: document.getElementById("search-input"),
    pageSubtitle: document.getElementById("page-subtitle"),
    langButtons: Array.from(document.querySelectorAll("[data-lang]")),
    btnToggleAllSolutions: document.getElementById("btn-toggle-all-solutions"),
    btnPaperStyle: document.getElementById("btn-paper-style"),
    btnPdfMode: document.getElementById("btn-pdf-mode"),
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
    pdfPrintHelp: document.getElementById("pdf-print-help"),
    btnPdfHelpExport: document.getElementById("btn-pdf-help-export"),
    btnPdfHelpClose: document.getElementById("btn-pdf-help-close"),
    pdfSheetHeader: document.getElementById("pdf-sheet-header"),
    pdfToc: document.getElementById("pdf-toc"),
    loadProgress: document.getElementById("load-progress"),
    loadProgressText: document.getElementById("load-progress-text"),
    resultsCount: document.getElementById("results-count"),
    latexModeNote: document.getElementById("latex-mode-note"),
    exercisesList: document.getElementById("exercises-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDescription: document.getElementById("empty-description"),
    emptyCommand: document.getElementById("empty-command"),
    btnEmptyRetry: document.getElementById("btn-empty-retry"),
    btnEmptyReset: document.getElementById("btn-empty-reset"),
    pagination: document.getElementById("pagination"),
    btnPrevPage: document.getElementById("btn-prev-page"),
    btnNextPage: document.getElementById("btn-next-page"),
    pageIndicator: document.getElementById("page-indicator"),
    settingsDialog: document.getElementById("settings-dialog"),
    settingsForm: document.getElementById("settings-form"),
    settingManifestPath: document.getElementById("setting-manifest-path"),
    settingRenderKatex: document.getElementById("setting-render-katex"),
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

  function loadTheme() {
    const saved = safeStorageGet(STORAGE_KEY_THEME);
    if (saved === "dark" || saved === "light") return saved;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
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
    };
    const validPalettes = new Set(["classic", "ivory", "sepia", "sand", "sage", "chalk", "oxford", "nord"]);
    const validPageSizes = new Set(["a4", "letter"]);
    const validMargins = new Set(["compact", "standard", "wide"]);
    const validPrintColors = new Set(["bw", "palette"]);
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
          pdfPalette: validPalettes.has(saved.pdfPalette) ? saved.pdfPalette : "classic",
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

    for (const optChap of ["second_best_matching_chapter", "third_best_matching_chapter"]) {
      if (optChap in item) {
        const val = item[optChap];
        if (typeof val !== "string" || (val !== "" && !BIOF_CHAPTER_SET.has(val))) {
          errors.push(`[${index}] Unrecognized "${optChap}": ${JSON.stringify(val)}`);
        }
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

  function renderMathSegment(expr, displayMode) {
    const cleaned = String(expr || "");
    if (isKatexActive()) {
      try {
        const html = window.katex.renderToString(cleaned, {
          displayMode,
          throwOnError: true,
          strict: "ignore",
          trust: false,
          output: "html",
        });
        if (displayMode) return html;
        const cls = cleaned.length > 72 ? "math-inline is-breakable" : "math-inline";
        return `<span class="${cls}">${html}</span>`;
      } catch (_err) {
        /* Fallback to readable raw text */
      }
    }
    const delim = displayMode ? ["$$", "$$"] : ["$", "$"];
    const cls = displayMode ? "math-raw-block" : "math-raw-inline";
    return `<span class="${cls}">${escapeHtml(delim[0] + cleaned + delim[1])}</span>`;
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

      // Inline math: $ ... $ (ignore standalone currency like "$5 ")
      if (src[i] === "$") {
        const next = src[i + 1];
        if (next && next !== " " && next !== "\t" && next !== "\n") {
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
      populateConceptFilter();
      renderFileSelectors();
    }

    if (token !== state.loadToken) return;

    state.isLoading = false;
    el.btnReload.disabled = false;
    el.loadProgress.hidden = true;
    recomputeCrossFileDuplicates();
    populateChapterFilter();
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
    const hasConceptSubset =
      state.allConcepts.length > 0 && state.selectedConcepts.size < state.allConcepts.length;
    return Boolean(
      state.searchQuery.trim() ||
        hasChapterSubset ||
        state.filterProvenance ||
        state.filterDifficultyMin !== "" ||
        state.filterDifficultyMax !== "" ||
        hasConceptSubset ||
        state.filterOriginalLang ||
        state.filterAuthenticity ||
        state.filterStmtEnOrigin ||
        state.filterStmtFrOrigin ||
        state.filterSolEnOrigin ||
        state.filterSolFrOrigin ||
        state.filterContent
    );
  }

  function getFilteredRecords() {
    const q = state.searchQuery.trim().toLowerCase();
    const diffMin = state.filterDifficultyMin !== "" ? Number(state.filterDifficultyMin) : null;
    const diffMax = state.filterDifficultyMax !== "" ? Number(state.filterDifficultyMax) : null;
    const hasChapterSubset =
      state.chapterFilterTouched &&
      state.selectedChapters.size < state.allChapters.length;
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
        const exChapters = [
          raw.best_matching_chapter,
          raw.second_best_matching_chapter,
          raw.third_best_matching_chapter,
        ]
          .filter((c) => typeof c === "string" && c.trim() !== "")
          .map((c) => c.trim());
        if (exChapters.length === 0 || exChapters.some((c) => !state.selectedChapters.has(c))) {
          return false;
        }
      }

      if (state.filterProvenance && raw.source_provenance !== state.filterProvenance) {
        return false;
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
        if (list.length === 0) return false;
        if (list.some((id) => !state.selectedConcepts.has(id))) {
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

      if (q) {
        const parts = [
          rec.fileName,
          rec.fileTitle,
          raw.exercise_id,
          raw.statement_en,
          raw.statement_fr,
          raw.solution_en,
          raw.solution_fr,
          raw.best_matching_chapter,
          raw.second_best_matching_chapter,
          raw.third_best_matching_chapter,
          raw.source_provenance,
          raw.difficulty != null ? `aops ${raw.difficulty}` : "",
          raw.authenticity,
        ];
        if (Array.isArray(raw.recommended_theorems)) {
          for (const thId of raw.recommended_theorems) {
            if (typeof thId !== "string") continue;
            parts.push(thId);
            const thObj = state.theoremsById.get(thId);
            if (thObj) {
              parts.push(
                thObj.name_en,
                thObj.name_fr,
                thObj.category,
                thObj.category_fr,
                thObj.definition_en,
                thObj.definition_fr,
                thObj.general_hint_en,
                thObj.general_hint_fr
              );
            }
          }
        }
        if (Array.isArray(raw.sub_questions)) {
          for (const sq of raw.sub_questions) {
            if (isPlainObject(sq)) {
              parts.push(sq.label, sq.statement_en, sq.statement_fr);
            }
          }
        }
        if (Array.isArray(raw.figures)) {
          for (const fig of raw.figures) {
            if (isPlainObject(fig)) parts.push(fig.label);
          }
        }
        const haystack = parts.filter(Boolean).join("\n").toLowerCase();
        if (!haystack.includes(q)) return false;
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
      for (const thId of getTheoremIdsForRecord(rec.raw)) {
        counts.set(thId, (counts.get(thId) || 0) + 1);
      }
    }

    const locale = state.langMode === "fr" ? "fr" : "en";
    const commonTheoremByKey = new Map();
    for (const rec of filtered) {
      const raw = rec.raw || {};
      const thList = getTheoremIdsForRecord(raw);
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

    const q = (searchQuery || "").trim().toLowerCase();
    const visible = q
      ? items.filter((item) => {
          const text = `${getLabel(item.id)} ${item.id}`.toLowerCase();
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
      for (const opt of [rec.raw.second_best_matching_chapter, rec.raw.third_best_matching_chapter]) {
        if (typeof opt === "string" && opt.trim() && !counts.has(opt.trim())) {
          counts.set(opt.trim(), 0);
        }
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
      const colorText = state.pdfPrintColor === "palette" ? "Palette" : "Ink-Saver B&W";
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

    document.body.classList.toggle("is-pdf-mode", state.pdfMode);
    document.body.classList.toggle("use-pdf-style", state.pdfStyleOutside && !state.pdfMode);
    document.body.classList.toggle("pdf-2col", state.pdfMode && state.pdfColumns === 2);
    document.body.classList.toggle("pdf-hide-solutions", state.pdfMode && !state.pdfShowSolutions);
    document.body.setAttribute("data-pdf-palette", state.pdfPalette);
    applyDynamicPrintRules();
    if (el.pdfToolbar) {
      el.pdfToolbar.hidden = !state.pdfMode;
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

  function buildExerciseCardHtml(rec) {
    const raw = rec.raw;
    const id = typeof raw.exercise_id === "string" ? raw.exercise_id : `(index ${rec.indexInFile})`;
    const authInfo = AUTHENTICITY_LABELS[raw.authenticity] || {
      en: raw.authenticity || "Unknown",
      fr: raw.authenticity || "Inconnue",
    };
    const authDisplay = state.langMode === "fr" ? authInfo.fr : authInfo.en;

    const primaryChapter = raw.best_matching_chapter || "";
    const secondaryChapters = [raw.second_best_matching_chapter, raw.third_best_matching_chapter]
      .filter(Boolean)
      .join(", ");
    const provenance = typeof raw.source_provenance === "string" ? raw.source_provenance : "";
    const difficulty = typeof raw.difficulty === "number" && Number.isFinite(raw.difficulty) ? raw.difficulty : null;
    const theorems = Array.isArray(raw.recommended_theorems)
      ? raw.recommended_theorems.filter((t) => typeof t === "string" && t.trim())
      : [];
    const metaTooltipParts = [id, rec.fileName];
    if (provenance) metaTooltipParts.push(provenance);
    if (difficulty !== null) metaTooltipParts.push(`AoPS ${difficulty}`);
    metaTooltipParts.push(`Authenticity: ${authDisplay}`);
    if (secondaryChapters) metaTooltipParts.push(`Also: ${secondaryChapters}`);
    const metaTooltip = metaTooltipParts.join(" · ");
    const numLabel = String((rec.indexInFile ?? 0) + 1).padStart(2, "0");

    let diffTier = "easy";
    if (difficulty !== null) {
      if (difficulty >= 3.5) diffTier = "olympiad";
      else if (difficulty >= 2.5) diffTier = "hard";
      else if (difficulty >= 1.5) diffTier = "mid";
    }
    const diffPillHtml =
      difficulty !== null
        ? `<span class="ex-diff-pill is-${diffTier}" title="AoPS difficulty rating: ${difficulty}">AoPS ${difficulty}</span>`
        : "";

    const isSolOpen = state.openSolutions.has(rec.key);
    const isHintsOpen = state.openHints.has(rec.key);
    const isFocused = state.focusedRecordKey === rec.key;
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
        <section class="ex-section" aria-label="Sub-questions">
          <h4 class="ex-section-title">Sub-questions (${raw.sub_questions.length})</h4>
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
        class="exercise-card ${isFocused ? "is-focused" : ""}"
        data-record-key="${escapeHtml(rec.key)}"
        id="ex-${safeDomId}"
      >
        <header class="ex-header">
          <div class="ex-heading-inline" title="${escapeHtml(metaTooltip)}">
            <span class="ex-num tabular-nums">${numLabel}</span>
            ${primaryChapter ? `<span class="ex-head-sep" aria-hidden="true"></span><h3 class="ex-chapter-inline">${escapeHtml(primaryChapter)}</h3>` : ""}
            <span class="ex-id-quiet">${escapeHtml(id)}</span>
          </div>
          <div class="ex-header-right">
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
                <span>${isSolOpen ? "Hide solution" : "Show solution"}</span>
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
          <h3 class="pdf-ex-num">${exHeading}</h3>
          ${metaHtml}
        </header>
        ${bodyHtml}
      </article>
    `;
  }

  function renderPdfSheetHeader(totalCount) {
    if (!el.pdfSheetHeader) return;
    if (!state.pdfMode) {
      el.pdfSheetHeader.hidden = true;
      return;
    }

    const selectedFile = getSelectedFile();
    const scopeLabel = selectedFile
      ? selectedFile.fileName
      : state.files.length > 1
        ? `${state.files.length} files`
        : state.files.length === 1
          ? state.files[0].fileName
          : "Exercise library";

    const titleText = state.filterChapter
      ? state.filterChapter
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

    el.pdfSheetHeader.innerHTML = `
      <p class="pdf-sheet-kicker">${escapeHtml(scopeLabel)}</p>
      <h1 class="pdf-sheet-title">${escapeHtml(titleText)}</h1>
      <p class="pdf-sheet-meta">${metaItems.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span aria-hidden="true">·</span>')}</p>
    `;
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

  function renderPdfToc(groups, totalCount) {
    if (!el.pdfToc) return;
    if (!state.pdfMode || !state.pdfShowToc || groups.length === 0 || totalCount === 0) {
      el.pdfToc.hidden = true;
      el.pdfToc.innerHTML = "";
      return;
    }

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

    el.pdfToc.innerHTML = `
      <div class="pdf-toc-head">
        <h2 class="pdf-toc-title">${heading}</h2>
        <span class="pdf-toc-sub tabular-nums">${escapeHtml(subText)}</span>
      </div>
      <ol class="pdf-toc-list">${rows}</ol>
    `;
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

  function renderResults() {
    renderLatexNote();

    const filtered = getFilteredRecords();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    const start = (state.currentPage - 1) * PAGE_SIZE;
    const slice = state.pdfMode ? filtered : filtered.slice(start, start + PAGE_SIZE);

    renderPdfSheetHeader(total);

    const selectedFile = getSelectedFile();
    if (total === 0) {
      el.resultsCount.textContent = "0 exercises shown";
    } else if (selectedFile) {
      el.resultsCount.textContent = `${total} exercise${total !== 1 ? "s" : ""} in ${selectedFile.fileName}`;
    } else {
      el.resultsCount.textContent = `${total} exercise${total !== 1 ? "s" : ""} shown`;
    }

    const allOpen =
      slice.length > 0 && slice.every((rec) => state.openSolutions.has(rec.key));
    el.btnToggleAllSolutions.textContent = allOpen ? "Hide all solutions" : "Show all solutions";
    el.btnToggleAllSolutions.disabled = slice.length === 0;

    if (total === 0) {
      el.exercisesList.innerHTML = "";
      el.pagination.hidden = true;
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
      el.pagination.hidden = true;
    } else {
      renderPdfToc([], 0);
      el.exercisesList.innerHTML = slice.map(buildExerciseCardHtml).join("");
      if (totalPages > 1) {
        el.pagination.hidden = false;
        el.pageIndicator.textContent = `Page ${state.currentPage} / ${totalPages}`;
        el.btnPrevPage.disabled = state.currentPage <= 1;
        el.btnNextPage.disabled = state.currentPage >= totalPages;
      } else {
        el.pagination.hidden = true;
      }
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
    state.filterProvenance = "";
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
    state.currentPage = 1;
    el.searchInput.value = "";
    if (el.filterChapterSearch) el.filterChapterSearch.value = "";
    if (el.filterConceptSearch) el.filterConceptSearch.value = "";
    if (el.filterProvenance) el.filterProvenance.value = "";
    if (el.filterDifficultyMin) el.filterDifficultyMin.value = "";
    if (el.filterDifficultyMax) el.filterDifficultyMax.value = "";
    if (el.filterOriginalLang) el.filterOriginalLang.value = "";
    el.filterAuthenticity.value = "";
    if (el.filterStmtEnOrigin) el.filterStmtEnOrigin.value = "";
    if (el.filterStmtFrOrigin) el.filterStmtFrOrigin.value = "";
    if (el.filterSolEnOrigin) el.filterSolEnOrigin.value = "";
    if (el.filterSolFrOrigin) el.filterSolFrOrigin.value = "";
    if (el.filterContent) el.filterContent.value = "";
    renderChapterMultiSelect();
    renderAll();
  }

  function moveFocus(delta) {
    const filtered = getFilteredRecords();
    const start = (state.currentPage - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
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
      applyTheme(state.theme === "dark" ? "light" : "dark");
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
    });

    el.settingsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.settings = {
        manifestPath: normalizeManifestPath(el.settingManifestPath.value),
        renderKatex: el.settingRenderKatex.checked,
      };
      saveSettings();
      closeDialog(el.settingsDialog);
      loadFromManifest();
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
      renderFileSelectors();
      renderResults();
    });

    if (el.btnFilterChapter) {
      el.btnFilterChapter.addEventListener("click", (e) => {
        e.stopPropagation();
        state.chapterMenuOpen = !state.chapterMenuOpen;
        if (state.chapterMenuOpen) {
          state.conceptMenuOpen = false;
          renderConceptMultiSelect();
        }
        renderChapterMultiSelect();
        if (state.chapterMenuOpen && el.filterChapterSearch) el.filterChapterSearch.focus();
      });
    }

    if (el.filterChapterSearch) {
      el.filterChapterSearch.addEventListener("input", () => {
        state.chapterSearchQuery = el.filterChapterSearch.value;
        renderChapterMultiSelect();
      });
    }

    if (el.btnFilterConcept) {
      el.btnFilterConcept.addEventListener("click", (e) => {
        e.stopPropagation();
        state.conceptMenuOpen = !state.conceptMenuOpen;
        if (state.conceptMenuOpen) {
          state.chapterMenuOpen = false;
          renderChapterMultiSelect();
        }
        renderConceptMultiSelect();
        if (state.conceptMenuOpen && el.filterConceptSearch) el.filterConceptSearch.focus();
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
      const items = isChapter ? state.allChapters : state.allConcepts;
      const selectedSet = isChapter ? state.selectedChapters : state.selectedConcepts;
      const q = (isChapter ? state.chapterSearchQuery : state.conceptSearchQuery).trim().toLowerCase();
      const getLabel = isChapter ? (id) => id : (id) => getTheoremTitle(id);
      const targets = q
        ? items.filter((it) => `${getLabel(it.id)} ${it.id}`.toLowerCase().includes(q))
        : items;

      for (const it of targets) {
        if (action === "all") selectedSet.add(it.id);
        else selectedSet.delete(it.id);
      }

      if (isChapter) {
        state.chapterFilterTouched = selectedSet.size < items.length;
        renderChapterMultiSelect();
      } else {
        state.conceptFilterTouched = selectedSet.size < items.length;
        renderConceptMultiSelect();
      }
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    };

    for (const btn of [el.btnMsChapterAll, el.btnMsChapterNone, el.btnMsConceptAll, el.btnMsConceptNone]) {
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
      const items = isChapter ? state.allChapters : state.allConcepts;
      const selectedSet = isChapter ? state.selectedChapters : state.selectedConcepts;

      if (cb.checked) selectedSet.add(itemId);
      else selectedSet.delete(itemId);

      if (isChapter) {
        state.chapterFilterTouched = selectedSet.size < items.length;
        renderChapterMultiSelect();
      } else {
        state.conceptFilterTouched = selectedSet.size < items.length;
        renderConceptMultiSelect();
      }
      state.currentPage = 1;
      renderFileSelectors();
      renderResults();
    };

    if (el.filterChapterList) el.filterChapterList.addEventListener("change", handleMsListChange);
    if (el.filterConceptList) el.filterConceptList.addEventListener("change", handleMsListChange);

    if (el.filterProvenance) {
      el.filterProvenance.addEventListener("change", () => {
        state.filterProvenance = el.filterProvenance.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterDifficultyMin) {
      el.filterDifficultyMin.addEventListener("change", () => {
        state.filterDifficultyMin = el.filterDifficultyMin.value;
        state.currentPage = 1;
        renderFileSelectors();
        renderResults();
      });
    }

    if (el.filterDifficultyMax) {
      el.filterDifficultyMax.addEventListener("change", () => {
        state.filterDifficultyMax = el.filterDifficultyMax.value;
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
        state.pdfPalette = el.readerPaletteSelect.value || "classic";
        savePrefs();
        syncLanguageAndPdfControls();
      });
    }

    if (el.btnPdfMode) {
      el.btnPdfMode.addEventListener("click", () => setPdfMode(true));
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
        applyTheme(state.theme === "dark" ? "light" : "dark");
      });
    }

    for (const btn of el.pdfPaletteButtons) {
      btn.addEventListener("click", () => {
        state.pdfPalette = btn.getAttribute("data-pdf-palette") || "classic";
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

    async function exportPrintableHtml(triggerBtn) {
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
        const safeTitle = escapeHtml((el.pdfDocMeta && el.pdfDocMeta.textContent) || "Axiom — Printable Sheet");

        const headerHtml = el.pdfSheetHeader && !el.pdfSheetHeader.hidden ? el.pdfSheetHeader.outerHTML : "";
        const tocHtml = el.pdfToc && !el.pdfToc.hidden ? el.pdfToc.outerHTML : "";
        const listHtml = el.exercisesList ? el.exercisesList.outerHTML : "";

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
        <button type="button" class="pdf-btn pdf-btn-primary" onclick="window.print()">Print / Save as PDF</button>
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
        const rawName = selectedFile ? selectedFile.fileName.replace(/\.json$/i, "") : "axiom-exercises";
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
        syncLanguageAndPdfControls();
        showToast(`Downloaded ${fileName}`);
      } finally {
        if (btn && labelEl) {
          btn.classList.remove("is-busy");
          btn.disabled = false;
          labelEl.textContent = origText;
        }
      }
    }

    function triggerPrintWithFallback() {
      state.pdfSettingsOpen = false;
      state.pdfPrintMenuOpen = false;
      syncLanguageAndPdfControls();

      const mainPrintLabel = el.btnPdfPrint ? el.btnPdfPrint.querySelector(".pdf-print-label") : null;
      const prevLabel = mainPrintLabel ? mainPrintLabel.textContent : "";
      if (el.btnPdfPrint && mainPrintLabel) {
        el.btnPdfPrint.classList.add("is-busy");
        mainPrintLabel.textContent = "Preparing…";
      }

      const restorePrintButton = () => {
        if (el.btnPdfPrint && mainPrintLabel) {
          el.btnPdfPrint.classList.remove("is-busy");
          mainPrintLabel.textContent = prevLabel || "Print / Save PDF";
        }
      };

      let inIframe = false;
      try {
        inIframe = window.self !== window.top;
      } catch (_err) {
        inIframe = true;
      }

      let printEventFired = false;
      const onBeforePrint = () => {
        printEventFired = true;
        restorePrintButton();
        if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = true;
      };
      const onAfterPrint = () => {
        printEventFired = true;
        restorePrintButton();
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
            restorePrintButton();
            if (!printEventFired && elapsed < 120 && inIframe) {
              if (el.pdfPrintHelp) el.pdfPrintHelp.hidden = false;
              showToast("Print blocked in preview frame — use Offline Printable HTML");
            }
          }, 380);
        });
      });
    }

    window.addEventListener("beforeprint", () => {
      applyDynamicPrintRules();
    });

    if (el.btnPdfPrint) {
      el.btnPdfPrint.addEventListener("click", triggerPrintWithFallback);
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
      el.btnPdfPopoverPrint.addEventListener("click", triggerPrintWithFallback);
    }

    if (el.btnPdfPopoverExport) {
      el.btnPdfPopoverExport.addEventListener("click", () => exportPrintableHtml(el.btnPdfPopoverExport));
    }

    if (el.btnPdfExportHtml) {
      el.btnPdfExportHtml.addEventListener("click", () => exportPrintableHtml(el.btnPdfExportHtml));
    }

    if (el.btnPdfHelpExport) {
      el.btnPdfHelpExport.addEventListener("click", () => exportPrintableHtml(el.btnPdfHelpExport));
    }

    document.addEventListener("click", (e) => {
      if (state.pdfPrintMenuOpen && el.pdfPrintSplit && !el.pdfPrintSplit.contains(e.target)) {
        state.pdfPrintMenuOpen = false;
        syncLanguageAndPdfControls();
      }
      if (state.chapterMenuOpen && el.filterChapterMs && !el.filterChapterMs.contains(e.target)) {
        state.chapterMenuOpen = false;
        renderChapterMultiSelect();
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
      const start = (state.currentPage - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);
      const allOpen = slice.length > 0 && slice.every((r) => state.openSolutions.has(r.key));
      for (const r of slice) {
        if (allOpen) state.openSolutions.delete(r.key);
        else state.openSolutions.add(r.key);
      }
      renderResults();
    });

    el.btnPrevPage.addEventListener("click", () => {
      if (state.currentPage > 1) {
        state.currentPage -= 1;
        renderResults();
        scrollToResultsTop();
      }
    });

    el.btnNextPage.addEventListener("click", () => {
      const totalPages = Math.max(1, Math.ceil(getFilteredRecords().length / PAGE_SIZE));
      if (state.currentPage < totalPages) {
        state.currentPage += 1;
        renderResults();
        scrollToResultsTop();
      }
    });

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (e.target && e.target.isContentEditable);

      if (e.key === "Escape") {
        if (state.chapterMenuOpen) {
          state.chapterMenuOpen = false;
          renderChapterMultiSelect();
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
        const anyDialogOpen = el.settingsDialog.open || el.lightboxDialog.open;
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
      }
    });
  }

  /* Initialization */
  applyTheme(state.theme);
  applyComfort();
  syncSidebarState();
  bindEvents();
  el.sidebarManifestLabel.textContent = state.settings.manifestPath.split("/").pop() || "manifest.json";
  loadFromManifest();
})();

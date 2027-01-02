import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.resolve(ROOT_DIR, "public");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15 MB for exercise JSON with base64 figures

const PROTECTED_FILES = new Set(["manifest.json", "theorems.json", "progress.json", "preferences.json", "export_presets.json"]);
const SAFE_JSON_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}\.json$/;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function resolvePublicFile(fileName) {
  if (typeof fileName !== "string") return null;
  const cleaned = path.basename(fileName.trim());
  if (!SAFE_JSON_NAME_RE.test(cleaned)) return null;
  const resolved = path.resolve(PUBLIC_DIR, cleaned);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) return null;
  return { fileName: cleaned, filePath: resolved };
}

function sanitizeJsonFilename(rawName) {
  const base = path.basename(String(rawName || "exercises.json").trim());
  const withoutExt = base.replace(/\.json$/i, "");
  const slug = withoutExt
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[^a-zA-Z0-9]+/, "")
    .replace(/_+/g, "_")
    .slice(0, 100);
  const finalName = `${slug || "exercises"}.json`;
  return SAFE_JSON_NAME_RE.test(finalName) ? finalName : "exercises.json";
}

async function atomicWriteJson(filePath, data) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) {
    throw new Error("Invalid write path");
  }
  const tmpName = `.tmp-${process.pid}-${crypto.randomBytes(6).toString("hex")}.json`;
  const tmpPath = path.join(PUBLIC_DIR, tmpName);
  const content = JSON.stringify(data, null, 2) + "\n";
  await fsp.writeFile(tmpPath, content, "utf8");
  await fsp.rename(tmpPath, resolved);
}

async function readJsonFile(filePath, fallback) {
  try {
    const raw = await fsp.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    if (err && err.code === "ENOENT" && fallback !== undefined) return fallback;
    throw err;
  }
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(Object.assign(new Error("Payload too large (max 15 MB)"), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (_err) {
        reject(Object.assign(new Error("Invalid JSON body"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function checkSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHosts = new Set(
      [req.headers["x-forwarded-host"], req.headers.host]
        .filter(Boolean)
        .flatMap((h) => String(h).split(",").map((s) => s.trim().toLowerCase()))
    );
    return expectedHosts.size === 0 || expectedHosts.has(originHost);
  } catch (_err) {
    return false;
  }
}

/* ---------- Exercise & Theorem Normalization / Comparison ---------- */

function extractExercisesArray(data) {
  if (Array.isArray(data)) return data;
  if (!isPlainObject(data)) return null;
  if (Array.isArray(data.exercises)) return data.exercises;
  if (Array.isArray(data.items)) return data.items;
  return null;
}

function extractTheoremsArray(data) {
  if (Array.isArray(data)) return data;
  if (isPlainObject(data) && Array.isArray(data.theorems)) return data.theorems;
  return null;
}

function normalizeText(str) {
  return String(str || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeId(str) {
  return String(str || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeFormula(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\$\$|\$|\\\[|\\\]|\\\(|\\\)/g, "")
    .replace(/\\quad|\\qquad|\\,|\\;|\\:|\\!|\\text\s*\{[^}]*\}/g, "")
    .replace(/\s+/g, "")
    .replace(/[{}()[\]]/g, "")
    .trim();
}

const STOP_WORDS = new Set([
  "the", "of", "and", "for", "with", "in", "on", "to", "a", "an", "by", "at", "from",
  "le", "la", "les", "de", "du", "des", "et", "pour", "avec", "en", "sur", "au", "aux", "par", "un", "une",
  "theorem", "theoreme", "rule", "regle", "property", "propriete", "form", "forme", "formula", "formule",
]);

function tokenSet(str) {
  const words = normalizeText(str).split(/\s+/).filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

function jaccardSimilarity(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  return inter / (a.size + b.size - inter);
}

function compareTheorems(existingList, incomingList) {
  const byId = new Map();
  const byNameEn = new Map();
  const byNameFr = new Map();
  const byFormula = new Map();
  const indexed = [];

  for (const th of existingList) {
    if (!isPlainObject(th) || typeof th.id !== "string" || !th.id.trim()) continue;
    const idNorm = normalizeId(th.id);
    const nEn = normalizeText(th.name_en);
    const nFr = normalizeText(th.name_fr);
    const fEn = normalizeFormula(th.formula_en || th.formula);
    const fFr = normalizeFormula(th.formula_fr || th.formula);
    if (idNorm) byId.set(idNorm, th);
    if (nEn) byNameEn.set(nEn, th);
    if (nFr) byNameFr.set(nFr, th);
    if (fEn && fEn.length >= 8) byFormula.set(fEn, th);
    if (fFr && fFr.length >= 8) byFormula.set(fFr, th);
    indexed.push({
      th,
      tokensEn: tokenSet(th.name_en),
      tokensFr: tokenSet(th.name_fr),
    });
  }

  const seenIncomingIds = new Set();
  const exactMatches = [];
  const nearDuplicates = [];
  const newToAdd = [];
  const idRemap = {};

  for (const raw of incomingList) {
    if (!isPlainObject(raw)) continue;
    const incomingId =
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : normalizeId(raw.name_en || raw.name_fr || "");
    if (!incomingId) continue;

    const idNorm = normalizeId(incomingId);
    if (seenIncomingIds.has(idNorm)) continue;
    seenIncomingIds.add(idNorm);

    const nEn = normalizeText(raw.name_en);
    const nFr = normalizeText(raw.name_fr);
    const fEn = normalizeFormula(raw.formula_en || raw.formula);
    const fFr = normalizeFormula(raw.formula_fr || raw.formula);

    let match = null;
    let reason = "";
    if (byId.has(idNorm)) {
      match = byId.get(idNorm);
      reason = "id";
    } else if (nEn && byNameEn.has(nEn)) {
      match = byNameEn.get(nEn);
      reason = "name_en";
    } else if (nFr && byNameFr.has(nFr)) {
      match = byNameFr.get(nFr);
      reason = "name_fr";
    } else if (fEn && fEn.length >= 8 && byFormula.has(fEn)) {
      match = byFormula.get(fEn);
      reason = "formula";
    } else if (fFr && fFr.length >= 8 && byFormula.has(fFr)) {
      match = byFormula.get(fFr);
      reason = "formula";
    }

    if (match) {
      if (incomingId !== match.id) {
        idRemap[incomingId] = match.id;
      }
      exactMatches.push({
        incomingId,
        incomingName: raw.name_en || raw.name_fr || incomingId,
        existingId: match.id,
        existingName: match.name_en || match.name_fr || match.id,
        reason,
      });
      continue;
    }

    // Check near-duplicate by name token similarity
    const tokEn = tokenSet(raw.name_en);
    const tokFr = tokenSet(raw.name_fr);
    let bestNear = null;
    let bestScore = 0;
    for (const item of indexed) {
      const score = Math.max(
        jaccardSimilarity(tokEn, item.tokensEn),
        jaccardSimilarity(tokFr, item.tokensFr)
      );
      if (score > bestScore) {
        bestScore = score;
        bestNear = item.th;
      }
    }

    const cleanIncoming = {
      id: incomingId,
      name_en: typeof raw.name_en === "string" ? raw.name_en.trim() : "",
      name_fr: typeof raw.name_fr === "string" ? raw.name_fr.trim() : "",
      category: typeof raw.category === "string" ? raw.category.trim() : "",
      category_fr: typeof raw.category_fr === "string" ? raw.category_fr.trim() : "",
      definition_en: typeof raw.definition_en === "string" ? raw.definition_en : "",
      definition_fr: typeof raw.definition_fr === "string" ? raw.definition_fr : "",
      formula_en: typeof raw.formula_en === "string" ? raw.formula_en : (typeof raw.formula === "string" ? raw.formula : ""),
      formula_fr: typeof raw.formula_fr === "string" ? raw.formula_fr : (typeof raw.formula === "string" ? raw.formula : ""),
      general_hint_en: typeof raw.general_hint_en === "string" ? raw.general_hint_en : "",
      general_hint_fr: typeof raw.general_hint_fr === "string" ? raw.general_hint_fr : "",
    };

    if (bestNear && bestScore >= 0.7) {
      nearDuplicates.push({
        incomingId,
        incoming: cleanIncoming,
        existingId: bestNear.id,
        existingName: bestNear.name_en || bestNear.name_fr || bestNear.id,
        similarity: Number(bestScore.toFixed(2)),
      });
    } else {
      newToAdd.push(cleanIncoming);
    }
  }

  return {
    existingCount: existingList.length,
    incomingCount: incomingList.length,
    exactMatches,
    nearDuplicates,
    newToAdd,
    idRemap,
  };
}

function remapExerciseTheoremIds(data, idRemap) {
  if (!idRemap || Object.keys(idRemap).length === 0) return 0;
  const arr = extractExercisesArray(data);
  if (!arr) return 0;
  let replaced = 0;
  for (const ex of arr) {
    if (!isPlainObject(ex) || !Array.isArray(ex.recommended_theorems)) continue;
    const seen = new Set();
    const next = [];
    for (const rawId of ex.recommended_theorems) {
      if (typeof rawId !== "string") continue;
      const mapped = idRemap[rawId] || rawId;
      if (mapped !== rawId) replaced += 1;
      if (!seen.has(mapped)) {
        seen.add(mapped);
        next.push(mapped);
      }
    }
    ex.recommended_theorems = next;
  }
  return replaced;
}

/* ---------- API Router ---------- */

async function handleApi(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD" && !checkSameOrigin(req)) {
    return sendJson(res, 403, { error: "Cross-origin write blocked" });
  }

  // Health check
  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, { ok: true, mode: "local-node", writable: true });
  }

  // List library files with live disk stats
  if (req.method === "GET" && pathname === "/api/files") {
    const manifestPath = path.join(PUBLIC_DIR, "manifest.json");
    const manifest = await readJsonFile(manifestPath, {
      title: "Kestrel Exercise Library",
      theorems: "theorems.json",
      progress: "progress.json",
      files: [],
    });
    const list = Array.isArray(manifest.files) ? manifest.files : [];
    const enriched = [];
    for (const entry of list) {
      const fName = typeof entry === "string" ? entry : entry && entry.file;
      const title = typeof entry === "string" ? fName.replace(/\.json$/i, "") : (entry && entry.title) || fName;
      const resolved = resolvePublicFile(fName);
      if (!resolved) continue;
      let exists = false;
      let bytes = 0;
      let exerciseCount = 0;
      try {
        const st = await fsp.stat(resolved.filePath);
        exists = st.isFile();
        bytes = st.size;
        if (exists) {
          const parsed = await readJsonFile(resolved.filePath, null);
          const arr = extractExercisesArray(parsed);
          exerciseCount = arr ? arr.length : 0;
        }
      } catch (_err) {
        exists = false;
      }
      enriched.push({ file: resolved.fileName, title, exists, bytes, exerciseCount });
    }
    const theoremsData = await readJsonFile(path.join(PUBLIC_DIR, "theorems.json"), { theorems: [] });
    const theoremsArr = extractTheoremsArray(theoremsData) || [];
    return sendJson(res, 200, {
      title: manifest.title || "Kestrel Exercise Library",
      theoremsCount: theoremsArr.length,
      files: enriched,
    });
  }

  // Save progress.json directly to disk
  if (req.method === "POST" && pathname === "/api/progress") {
    const body = await readRequestBody(req);
    if (!isPlainObject(body)) return sendJson(res, 400, { error: "Progress payload must be a JSON object" });
    const dailyGoal = Math.min(50, Math.max(1, Math.round(Number(body.daily_goal) || 3)));
    const statuses = {};
    const solvedAt = {};
    if (isPlainObject(body.statuses)) {
      for (const [k, v] of Object.entries(body.statuses)) {
        const id = String(k).trim();
        if (!id || (v !== "solved" && v !== "todo")) continue;
        statuses[id] = v;
        if (v === "solved" && isPlainObject(body.solved_at) && typeof body.solved_at[k] === "string") {
          const d = new Date(body.solved_at[k]);
          if (!Number.isNaN(d.getTime())) solvedAt[id] = d.toISOString();
        }
      }
    }
    const collections = [];
    if (Array.isArray(body.collections)) {
      const seenColIds = new Set();
      for (const rawCol of body.collections) {
        if (!isPlainObject(rawCol)) continue;
        const cid = String(rawCol.id || "").trim().slice(0, 80);
        const cname = String(rawCol.name || "").trim().slice(0, 120);
        if (!cid || !cname || seenColIds.has(cid)) continue;
        seenColIds.add(cid);
        const exSet = new Set();
        if (Array.isArray(rawCol.exercise_ids)) {
          for (const exId of rawCol.exercise_ids) {
            const cleanId = String(exId || "").trim();
            if (cleanId) exSet.add(cleanId);
          }
        }
        const createdAt =
          typeof rawCol.created_at === "string" && !Number.isNaN(Date.parse(rawCol.created_at))
            ? new Date(rawCol.created_at).toISOString()
            : new Date().toISOString();
        collections.push({
          id: cid,
          name: cname,
          exercise_ids: Array.from(exSet),
          created_at: createdAt,
          solved_once: Boolean(rawCol.solved_once),
        });
      }
    }
    const solvedSpans = [];
    if (Array.isArray(body.solved_spans)) {
      const seenSpanIds = new Set();
      const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
      for (const rawSpan of body.solved_spans) {
        if (!isPlainObject(rawSpan)) continue;
        const sid = String(rawSpan.id || "").trim().slice(0, 80);
        const startDate = String(rawSpan.start_date || "").trim();
        const endDate = String(rawSpan.end_date || "").trim();
        if (!sid || seenSpanIds.has(sid) || !DATE_KEY_RE.test(startDate) || !DATE_KEY_RE.test(endDate)) continue;
        if (startDate > endDate) continue;
        seenSpanIds.add(sid);
        const exSet = new Set();
        if (Array.isArray(rawSpan.exercise_ids)) {
          for (const exId of rawSpan.exercise_ids) {
            const cleanId = String(exId || "").trim();
            if (cleanId && statuses[cleanId] === "solved") exSet.add(cleanId);
          }
        }
        if (exSet.size === 0) continue;
        solvedSpans.push({
          id: sid,
          start_date: startDate,
          end_date: endDate,
          exercise_ids: Array.from(exSet),
        });
      }
    }
    const payload = {
      version: 2,
      updated_at: new Date().toISOString(),
      daily_goal: dailyGoal,
      statuses,
      solved_at: solvedAt,
      collections,
      solved_spans: solvedSpans,
    };
    await atomicWriteJson(path.join(PUBLIC_DIR, "progress.json"), payload);
    return sendJson(res, 200, { ok: true, progress: payload });
  }

  // Read/write preferences.json directly on disk
  if (req.method === "GET" && pathname === "/api/preferences") {
    const prefsData = await readJsonFile(path.join(PUBLIC_DIR, "preferences.json"), null);
    return sendJson(res, 200, { ok: true, preferences: isPlainObject(prefsData) ? prefsData : null });
  }

  if (req.method === "POST" && pathname === "/api/preferences") {
    const body = await readRequestBody(req);
    if (!isPlainObject(body)) return sendJson(res, 400, { error: "Preferences payload must be a JSON object" });
    const payload = {
      version: 1,
      updated_at: new Date().toISOString(),
      theme: body.theme === "dark" ? "dark" : "light",
      langMode: body.langMode === "fr" || body.langMode === "both" ? body.langMode : "en",
      prefs: isPlainObject(body.prefs) ? body.prefs : {},
      settings: isPlainObject(body.settings) ? body.settings : {},
    };
    await atomicWriteJson(path.join(PUBLIC_DIR, "preferences.json"), payload);
    return sendJson(res, 200, { ok: true, preferences: payload });
  }

  // Read/write the fixed v5 preset library.
  if (req.method === "GET" && pathname === "/api/export-presets") {
    const raw = await readJsonFile(path.join(PUBLIC_DIR, "export_presets.json"), null);
    const valid = isPlainObject(raw) && Number(raw.version) === 5;
    const presets = {
      version: valid ? 5 : 0,
      shared: valid && Array.isArray(raw.shared) ? raw.shared : [],
      pdf: valid && Array.isArray(raw.pdf) ? raw.pdf : [],
      html: valid && Array.isArray(raw.html) ? raw.html : [],
      json: valid && Array.isArray(raw.json) ? raw.json : [],
    };
    return sendJson(res, 200, { ok: true, presets });
  }

  if (req.method === "POST" && pathname === "/api/export-presets") {
    const body = await readRequestBody(req);
    if (!isPlainObject(body) || Number(body.version) !== 5) {
      return sendJson(res, 400, { error: "Export presets payload must use version 5" });
    }
    const sanitizeList = (arr, limit) => {
      if (!Array.isArray(arr)) return [];
      const out = [];
      const seen = new Set();
      for (const item of arr.slice(0, limit)) {
        if (!isPlainObject(item)) continue;
        const id = String(item.id || "").trim().slice(0, 80);
        const name = String(item.name || "").trim().slice(0, 60);
        if (!id || !name || seen.has(id) || !isPlainObject(item.settings)) continue;
        seen.add(id);
        out.push({ id, name, description: String(item.description || "").trim().slice(0, 240), settings: item.settings });
      }
      return out;
    };
    const payload = {
      version: 5,
      updated_at: new Date().toISOString(),
      shared: sanitizeList(body.shared, 200),
      pdf: sanitizeList(body.pdf, 200),
      html: sanitizeList(body.html, 200),
      json: sanitizeList(body.json, 200),
    };
    await atomicWriteJson(path.join(PUBLIC_DIR, "export_presets.json"), payload);
    return sendJson(res, 200, { ok: true, presets: payload });
  }

  // Upload or overwrite an exercises JSON file and register it in manifest.json
  if (req.method === "POST" && pathname === "/api/exercises") {
    const body = await readRequestBody(req);
    const desiredName = sanitizeJsonFilename(body.fileName);
    if (PROTECTED_FILES.has(desiredName.toLowerCase())) {
      return sendJson(res, 400, { error: `Reserved filename: ${desiredName}` });
    }
    const resolved = resolvePublicFile(desiredName);
    if (!resolved) return sendJson(res, 400, { error: "Invalid filename" });

    let parsedData = body.data;
    if (typeof parsedData === "string") {
      try {
        parsedData = JSON.parse(parsedData);
      } catch (_err) {
        return sendJson(res, 400, { error: "Invalid JSON inside exercise file" });
      }
    }
    const arr = extractExercisesArray(parsedData);
    if (!arr || arr.length === 0) {
      return sendJson(res, 400, { error: "JSON must contain a non-empty array of exercises" });
    }

    const existsAlready = fs.existsSync(resolved.filePath);
    if (existsAlready && !body.overwrite) {
      return sendJson(res, 409, {
        error: `File "${resolved.fileName}" already exists. Enable overwrite to replace it.`,
        fileName: resolved.fileName,
      });
    }

    const remappedCount = isPlainObject(body.idRemap) ? remapExerciseTheoremIds(parsedData, body.idRemap) : 0;
    await atomicWriteJson(resolved.filePath, parsedData);

    const manifestPath = path.join(PUBLIC_DIR, "manifest.json");
    const manifest = await readJsonFile(manifestPath, {
      title: "Kestrel Exercise Library",
      theorems: "theorems.json",
      progress: "progress.json",
      files: [],
    });
    if (!Array.isArray(manifest.files)) manifest.files = [];
    const cleanTitle =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : resolved.fileName.replace(/\.json$/i, "").replace(/[_-]+/g, " ");

    const existingIdx = manifest.files.findIndex((entry) => {
      const name = typeof entry === "string" ? entry : entry && entry.file;
      return name === resolved.fileName;
    });
    if (existingIdx >= 0) {
      manifest.files[existingIdx] = { file: resolved.fileName, title: cleanTitle };
    } else {
      manifest.files.push({ file: resolved.fileName, title: cleanTitle });
    }
    await atomicWriteJson(manifestPath, manifest);

    return sendJson(res, 200, {
      ok: true,
      fileName: resolved.fileName,
      title: cleanTitle,
      exerciseCount: arr.length,
      overwritten: existsAlready,
      remappedTheoremRefs: remappedCount,
    });
  }

  // Delete an exercises JSON file from manifest.json and disk
  if (req.method === "DELETE" && pathname.startsWith("/api/exercises/")) {
    const rawName = decodeURIComponent(pathname.slice("/api/exercises/".length));
    const resolved = resolvePublicFile(rawName);
    if (!resolved) return sendJson(res, 400, { error: "Invalid filename" });
    if (PROTECTED_FILES.has(resolved.fileName.toLowerCase())) {
      return sendJson(res, 400, { error: "Core config files cannot be deleted" });
    }

    const manifestPath = path.join(PUBLIC_DIR, "manifest.json");
    const manifest = await readJsonFile(manifestPath, { files: [] });
    if (Array.isArray(manifest.files)) {
      manifest.files = manifest.files.filter((entry) => {
        const name = typeof entry === "string" ? entry : entry && entry.file;
        return name !== resolved.fileName;
      });
      await atomicWriteJson(manifestPath, manifest);
    }

    try {
      await fsp.unlink(resolved.filePath);
    } catch (err) {
      if (!err || err.code !== "ENOENT") throw err;
    }

    return sendJson(res, 200, { ok: true, deleted: resolved.fileName });
  }

  // Compare incoming theorems against public/theorems.json (read-only preview)
  if (req.method === "POST" && pathname === "/api/theorems/preview-merge") {
    const body = await readRequestBody(req);
    let incomingData = body.data;
    if (typeof incomingData === "string") {
      try {
        incomingData = JSON.parse(incomingData);
      } catch (_err) {
        return sendJson(res, 400, { error: "Invalid theorems JSON" });
      }
    }
    const incomingArr = extractTheoremsArray(incomingData);
    if (!incomingArr) {
      return sendJson(res, 400, { error: 'Expected { "theorems": [...] } or a JSON array of theorems' });
    }
    const existingData = await readJsonFile(path.join(PUBLIC_DIR, "theorems.json"), {
      title: "Canonical Mathematics Theorems, Definitions & Hints",
      theorems: [],
    });
    const existingArr = extractTheoremsArray(existingData) || [];
    const comparison = compareTheorems(existingArr, incomingArr);
    return sendJson(res, 200, { ok: true, ...comparison });
  }

  // Apply approved theorem merge — existing theorems are ALWAYS preserved untouched
  if (req.method === "POST" && pathname === "/api/theorems/apply-merge") {
    const body = await readRequestBody(req);
    let incomingData = body.data;
    if (typeof incomingData === "string") {
      try {
        incomingData = JSON.parse(incomingData);
      } catch (_err) {
        return sendJson(res, 400, { error: "Invalid theorems JSON" });
      }
    }
    const incomingArr = extractTheoremsArray(incomingData);
    if (!incomingArr) {
      return sendJson(res, 400, { error: "Invalid theorems array" });
    }
    const theoremsPath = path.join(PUBLIC_DIR, "theorems.json");
    const existingData = await readJsonFile(theoremsPath, {
      title: "Canonical Mathematics Theorems, Definitions & Hints",
      theorems: [],
    });
    const existingArr = extractTheoremsArray(existingData) || [];
    const comparison = compareTheorems(existingArr, incomingArr);

    const includeIds = Array.isArray(body.includeIds)
      ? new Set(body.includeIds.map((id) => String(id)))
      : null;

    const added = [];
    const finalIdRemap = { ...comparison.idRemap };

    for (const item of comparison.newToAdd) {
      if (!includeIds || includeIds.has(item.id)) {
        existingArr.push(item);
        added.push(item.id);
      }
    }
    for (const dup of comparison.nearDuplicates) {
      if (includeIds && includeIds.has(dup.incomingId)) {
        existingArr.push(dup.incoming);
        added.push(dup.incomingId);
      } else {
        // Default: keep existing theorem and remap incoming reference to existing ID
        if (dup.incomingId !== dup.existingId) {
          finalIdRemap[dup.incomingId] = dup.existingId;
        }
      }
    }

    const updatedDoc = isPlainObject(existingData)
      ? { ...existingData, theorems: existingArr }
      : { title: "Canonical Mathematics Theorems, Definitions & Hints", theorems: existingArr };
    await atomicWriteJson(theoremsPath, updatedDoc);

    return sendJson(res, 200, {
      ok: true,
      keptExisting: comparison.existingCount,
      exactSkipped: comparison.exactMatches.length,
      addedCount: added.length,
      addedIds: added,
      totalCount: existingArr.length,
      idRemap: finalIdRemap,
    });
  }

  return sendJson(res, 404, { error: "API endpoint not found" });
}

/* ---------- Static File Server ---------- */

function serveStatic(req, res, pathname) {
  let relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (relPath.includes("\0")) {
    res.writeHead(400);
    return res.end("Bad request");
  }
  const resolved = path.resolve(ROOT_DIR, relPath);
  if (resolved !== path.join(ROOT_DIR, "index.html") && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(resolved, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    const isAsset = ext === ".woff2" || ext === ".woff" || ext === ".ttf";
    res.writeHead(200, {
      "Content-Type": mime,
      "Content-Length": st.size,
      "Cache-Control": isAsset ? "public, max-age=86400" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(resolved).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    let pathname;
    try {
      pathname = decodeURIComponent(parsedUrl.pathname);
    } catch (_err) {
      throw Object.assign(new Error("Malformed URL"), { status: 400 });
    }

    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, pathname);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method not allowed");
      return;
    }
    serveStatic(req, res, pathname);
  } catch (err) {
    const status = err && Number.isInteger(err.status) ? err.status : 500;
    const message = status >= 500 ? "Internal server error" : err.message || "Request error";
    if (status >= 500) console.error("[kestrel-server]", err);
    if (!res.headersSent) {
      sendJson(res, status, { error: message });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Kestrel local server running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
});

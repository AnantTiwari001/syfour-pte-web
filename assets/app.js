/* Syfour Prep — PTE Academic (v2): Modular Coordinator & Shell Bootstrapper */
(function () {
  "use strict";

  const APP_VERSION = "v2";
  const AUTH_STORAGE_KEY = "syfour_pte_auth_session";
  const LEARNER_STORAGE_KEY = "syfour_pte_learner_id";
  const ENTRY_META_STORAGE_KEY = "syfour_pte_entry_flow_meta";
  const ONBOARDING_PROMPT_KEY = "syfour_pte_onboarding_prompted";
  const NEPALI_STORAGE_KEY = "syfour_pte_nepali_coach";
  const ACCENT_STORAGE_KEY = "syfour_pte_preferred_accent";
  const ADMIN_KEY_STORAGE = "syfour_pte_admin_key";

  const VALID_VIEWS = ["home", "learn", "exams", "progress", "profile", "onboarding", "admin"];
  const VALID_ACCENTS = ["en-AU", "en-GB", "en-US", "en-IN"];

  const SESSION_ALIAS_MAP = {
    "writing-check": "write-essay", wfd: "write-from-dictation", asq: "answer-short-question",
    reading: "fill-in-blanks", writing: "write-essay", speaking: "read-aloud", listening: "write-from-dictation",
    read_aloud: "read-aloud", repeat_sentence: "repeat-sentence", answer_short_question: "answer-short-question",
    describe_image: "describe-image", retell_lecture: "retell-lecture",
    summarize_group_discussion: "summarize-group-discussion", respond_to_situation: "respond-to-situation",
    summarize_written_text: "summarize-written-text", write_essay: "write-essay",
    reorder_paragraphs: "reorder-paragraphs", summarize_spoken_text: "summarize-spoken-text",
    write_from_dictation: "write-from-dictation", originality_check: "originality-check",
    "describe-retell": "describe-image",
    "reading-collocation-fib": "fill-in-blanks",
    "reading-discourse-reorder": "reorder-paragraphs",
    "listening-dictation-sst": "write-from-dictation",
    reading_writing_fib: "fill-in-blanks", reading_fib_drag: "fill-in-blanks",
    reading_mcq_multiple: "fill-in-blanks", reading_mcq_single: "fill-in-blanks",
    listening_fib: "write-from-dictation", listening_mcq_multiple: "summarize-spoken-text",
    listening_mcq_single: "summarize-spoken-text", highlight_correct_summary: "summarize-spoken-text",
    select_missing_word: "summarize-spoken-text", highlight_incorrect_words: "write-from-dictation",
    speaking_fluency: "read-aloud", speaking_describe_retell: "describe-image",
    writing_swt_essay: "write-essay", reading_core: "fill-in-blanks", listening_core: "write-from-dictation",
    pronunciation: "read-aloud", "image-lecture": "describe-image", frameworks: "summarize-group-discussion",
    "listening-writing": "write-from-dictation", "reading-writing": "fill-in-blanks"
  };

  function mintGuestId() {
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === "function") {
        const buf = new Uint8Array(4);
        window.crypto.getRandomValues(buf);
        return "guest_" + Array.from(buf, (b) => ("0" + b.toString(16)).slice(-2)).join("");
      }
    } catch {}
    return "guest_" + (Math.random().toString(36).slice(2) + "00000000").slice(0, 8);
  }

  function loadOrMintLearnerId() {
    try {
      const saved = localStorage.getItem(LEARNER_STORAGE_KEY);
      if (saved && /^[a-z0-9_-]{2,48}$/i.test(saved)) return saved;
      const fresh = mintGuestId();
      localStorage.setItem(LEARNER_STORAGE_KEY, fresh);
      return fresh;
    } catch { return "guest_local01"; }
  }

  function loadSavedAuth() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.accessToken === "string" && parsed.accessToken.length > 10 ? parsed : null;
    } catch { return null; }
  }

  function saveAuthSession(sess) {
    state.auth = sess || null;
    try {
      if (sess) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sess));
      else localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {}
  }

  function readSavedPref(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : v; } catch { return fallback; }
  }

  let LEARNER_ID = loadOrMintLearnerId();
  const savedAccent = readSavedPref(ACCENT_STORAGE_KEY, "en-AU");
  const initialAccent = VALID_ACCENTS.includes(savedAccent) ? savedAccent : "en-AU";

  const state = {
    view: "home", activeLearnSession: null, activeLearnSubroute: null, dashboard: null, learn: null, config: null,
    auth: loadSavedAuth(), authTab: "signin", learnerId: LEARNER_ID, isGuest: true,
    entryFlow: null, entryMode: null, guestExploreOrigin: null,
    accent: initialAccent, raAccent: initialAccent, wfdAccent: initialAccent,
    nepaliCoach: readSavedPref(NEPALI_STORAGE_KEY, "0") === "1",
    raLastResult: null, wfdLastResult: null, lastExamReport: null,
    latestReport: null, latestExamBlueprint: null, selectedReportExamId: null,
    mistakeDrill: null, coachExplanations: {}, profileFocusSection: null,
    progressTab: "overview", progressSkillFilter: "overall", customPart: 1,
    customSelectedTypes: ["read_aloud", "repeat_sentence", "write_from_dictation"],
    customBuilderOpen: false, reportFilter: "all", reportExpandAll: false,
    mistakeSkillFilter: "all", mistakeCategoryFilter: "all", mistakeShowResolved: false,
    hardwareChecked: false, adminData: null, adminError: "", adminLoading: false,
    adminRootLab: null, adminRootLabError: "", adminRootLabLoading: false
  };
  state.isGuest = !(state.auth && state.auth.accessToken);

  const cfgFromWindow = window.SYFOUR_PTE_CONFIG || {};
  const API_BASE = String(cfgFromWindow.apiBase || "").replace(/\/+$/, "");
  const AUDIO_BASE = String(cfgFromWindow.audioBase || "/assets/audio").replace(/\/+$/, "");

  const esc = (s) =>
    String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const fmtTime = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  function seededShuffle(arr, seedStr) {
    let h = 2166136261;
    for (const ch of String(seedStr || "syfour")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    if (!h) h = 1;
    const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
    const out = Array.isArray(arr) ? arr.slice() : [];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  function telEmit(kind, payload, immediate) {
    try { window.__syfourTel?.emit?.(kind, payload || {}, Boolean(immediate)); } catch {}
  }

  function announce(msg) {
    const el = document.getElementById("srAnnouncer");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => { el.textContent = String(msg || ""); }, 30);
  }

  const ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M19 11a7 7 0 0 1-14 0"/><path d="M12 18v3"/>',
    micOff: '<path d="M3 3l18 18"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 10.4 6.1"/><path d="M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    redo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    refresh: '<path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    up: '<path d="M18 15l-6-6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    sparkle: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'
  };
  ICONS.chevLeft = ICONS.chevronLeft = ICONS.left;
  ICONS.chevRight = ICONS.chevronRight = ICONS.right;
  ICONS.chevUp = ICONS.up;
  ICONS.chevDown = ICONS.down;
  ICONS.close = ICONS.x;
  ICONS.volume2 = ICONS.volume;
  ICONS.sparkles = ICONS.spark = ICONS.sparkle;

  const icon = (name, cls) => `<svg class="${cls ? `ico ${esc(cls)}` : "ico"}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;

  let toastTimer = null;
  let lastToastMsg = "";
  function toast(message, tone) {
    const normTone = tone === "error" ? "err" : (tone || "info");
    lastToastMsg = `${normTone}: ${String(message || "")}`.slice(0, 140);
    telEmit("ui_toast", { tone: normTone, message: String(message || "").slice(0, 180) });
    const host = document.getElementById("toastHost") || document.body;
    if (!host) return;
    let el = document.getElementById("appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      host.appendChild(el);
    }
    el.className = `toast toast-${normTone} show`;
    el.innerHTML = `${icon(normTone === "err" ? "alert" : normTone === "ok" ? "check" : "info")}<span>${esc(message)}</span>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3400);
  }

  function confirmDialog(opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    return new Promise((resolve) => {
      if (typeof document === "undefined" || !document.body) { resolve(false); return; }
      const prevFocus = document.activeElement;
      const isDanger = o.tone === "danger" || Boolean(o.danger);
      const wrap = document.createElement("div");
      wrap.className = "modal-backdrop confirm-backdrop";
      wrap.setAttribute("role", "alertdialog");
      wrap.setAttribute("aria-modal", "true");
      wrap.setAttribute("aria-labelledby", "confirmTitle");
      wrap.innerHTML = `<div class="modal-card confirm-card"><h2 class="card-title" id="confirmTitle">${esc(o.title || "Confirm action")}</h2><p class="card-sub">${esc(o.body || "")}</p><div class="confirm-actions"><button type="button" class="btn btn-secondary" data-confirm="0">${esc(o.cancelLabel || "Cancel")}</button><button type="button" class="btn ${isDanger ? "btn-danger" : "btn-primary"}" data-confirm="1">${esc(o.confirmLabel || "Continue")}</button></div></div>`;
      const done = (val) => {
        document.removeEventListener("keydown", onKey, true);
        wrap.remove();
        try { prevFocus && prevFocus.focus(); } catch {}
        resolve(val);
      };
      const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); done(false); } };
      wrap.addEventListener("click", (ev) => {
        const b = ev.target?.closest?.("[data-confirm]");
        if (b) done(b.dataset.confirm === "1");
        else if (ev.target === wrap) done(false);
      });
      document.addEventListener("keydown", onKey, true);
      document.body.appendChild(wrap);
      wrap.querySelector('[data-confirm="1"]')?.focus?.();
    });
  }

  async function withBusy(btn, labelOrFn, maybeFn) {
    const fn = typeof labelOrFn === "function" ? labelOrFn : maybeFn;
    const busyLabel = typeof labelOrFn === "string" ? labelOrFn : (btn?.textContent?.trim().slice(0, 28) || "Working…");
    if (typeof fn !== "function") return undefined;
    if (!btn) return fn();
    if (btn.disabled || btn.classList.contains("is-busy")) return undefined;
    const prevHtml = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add("is-busy");
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(busyLabel)}</span>`;
    try { return await fn(); } finally {
      if (btn.isConnected) { btn.disabled = false; btn.classList.remove("is-busy"); btn.innerHTML = prevHtml; }
    }
  }

  // ---------- Auth Session, Silent JWT Refresh & Unified API Client ----------
  function getAuthConfig() {
    const a = state.config && state.config.auth;
    if (a && a.enabled !== false && a.supabaseUrl && a.supabaseAnonKey) {
      return { enabled: true, supabaseUrl: String(a.supabaseUrl).replace(/\/+$/, ""), supabaseAnonKey: String(a.supabaseAnonKey).trim() };
    }
    return null;
  }

  async function ensureFreshAuthToken(opts) {
    const hp = window.SyfourViewsHomeProfile;
    if (hp && typeof hp.ensureFreshAuthToken === "function") return hp.ensureFreshAuthToken(ctx, opts);
    return state.auth?.accessToken || null;
  }

  function isFetchOptsShape(arg, extraHeaders) {
    if (extraHeaders !== undefined || !arg || typeof arg !== "object" || Array.isArray(arg)) return false;
    return typeof arg.method === "string" || Object.prototype.hasOwnProperty.call(arg, "body") || arg.signal !== undefined || arg.skipLearner !== undefined;
  }

  async function api(path, bodyOrOpts, extraHeaders) {
    const opts = isFetchOptsShape(bodyOrOpts, extraHeaders) ? bodyOrOpts : null;
    const method = opts ? String(opts.method || (opts.body !== undefined ? "POST" : "GET")).toUpperCase() : (bodyOrOpts !== undefined ? "POST" : "GET");
    let body = opts ? opts.body : bodyOrOpts;
    const baseHeaders = Object.assign({}, opts?.headers || extraHeaders || {});
    const skipLearner = Boolean(opts?.skipLearner);

    let reqPath = String(path || "");
    const isScopedApi = reqPath.indexOf("/api/") !== -1 && !/\/api\/(config|health|learn\/catalog|admin\/|auth\/|transcribe|tts)/i.test(reqPath);
    if (!skipLearner && isScopedApi) {
      if (method === "GET" && reqPath.indexOf("learnerId=") < 0) reqPath += `${reqPath.indexOf("?") >= 0 ? "&" : "?"}learnerId=${encodeURIComponent(LEARNER_ID)}`;
      else if (method !== "GET" && body && typeof body === "object" && !Array.isArray(body) && body.learnerId == null) body = Object.assign({ learnerId: LEARNER_ID }, body);
    }

    const targetUrl = /^https?:\/\//i.test(reqPath) ? reqPath : `${API_BASE}${reqPath}`;
    const sendOnce = async (forceRefresh) => {
      const headers = Object.assign({}, baseHeaders);
      const isPublicOrAdmin = /\/api\/(config|health|admin\/|auth\/signup|auth\/verify-otp|auth\/resend-otp)/i.test(reqPath);
      if (!headers.Authorization && !isPublicOrAdmin && state.auth?.accessToken) {
        const freshTok = await ensureFreshAuthToken(forceRefresh ? { forceRefresh: true } : undefined).catch(() => null);
        const tok = freshTok || (!forceRefresh && state.auth?.accessToken);
        if (tok) headers.Authorization = `Bearer ${tok}`;
      }
      if (body !== undefined && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
      const fetchInit = { method, headers };
      if (method === "GET" && !opts?.cache) fetchInit.cache = "no-store";
      else if (opts?.cache) fetchInit.cache = opts.cache;
      if (opts?.signal) fetchInit.signal = opts.signal;
      if (body !== undefined && method !== "GET") fetchInit.body = typeof body === "string" ? body : JSON.stringify(body);
      return fetch(targetUrl, fetchInit);
    };

    let res = await sendOnce(false);
    if (res.status === 401 && state.auth?.refreshToken && !baseHeaders.Authorization) res = await sendOnce(true);
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = text ? { raw: text } : {}; }
    if (!res.ok) {
      const err = new Error(data.message || data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function setLearnerId(nextId) {
    if (!nextId || typeof nextId !== "string") return;
    LEARNER_ID = state.learnerId = nextId;
    try { localStorage.setItem(LEARNER_STORAGE_KEY, nextId); } catch {}
    try { window.SyfourAudioEngine?.configure?.({ learnerId: nextId }); } catch {}
  }

  function configureAudioEngine() {
    const eng = window.SyfourAudioEngine;
    if (!eng || typeof eng.configure !== "function") return;
    eng.configure({
      audioBase: AUDIO_BASE,
      manifestUrl: `${AUDIO_BASE}/manifest.json`,
      apiBase: API_BASE,
      learnerId: LEARNER_ID,
      getAuthHeaders: () => (state.auth?.accessToken ? { Authorization: `Bearer ${state.auth.accessToken}` } : {})
    });
    eng.loadManifest?.().catch(() => {});
  }

  const isGuestUser = () => !(state.auth?.accessToken) && !(state.dashboard?.isAuthenticated);

  function getActiveTarget() {
    const d = state.dashboard || {};
    if (d.activeTarget?.skillFloors) return d.activeTarget;
    const band = Number(d.targetBand || 65);
    if (band === 79) return { id: "au_superior", shortLabel: "Superior (+20 pts)", label: "Australia Skilled PR · +20 pts (Superior English)", band: 79, minOverall: null, skillFloors: { listening: 69, reading: 70, writing: 85, speaking: 88 } };
    if (band === 50) return { id: "au_competent", shortLabel: "Competent", label: "Australia Work & Eligibility (Competent English)", band: 50, minOverall: null, skillFloors: { listening: 47, reading: 48, writing: 51, speaking: 54 } };
    return { id: "au_proficient", shortLabel: "Proficient (+10 pts)", label: "Australia Skilled PR · +10 pts (Proficient English)", band: 65, minOverall: null, skillFloors: { listening: 58, reading: 59, writing: 69, speaking: 76 } };
  }

  function syncShellChrome() {
    state.isGuest = isGuestUser();
    window.SyfourViewsHomeProfile?.syncShellChrome?.(ctx);
    const d = state.dashboard || {};
    const cr = d.continuousReadiness || {};
    const xpTotal = typeof cr.xpTotal === "number" ? cr.xpTotal : (d.xpTotal || 0);
    const pct = typeof cr.levelProgressPct === "number" ? cr.levelProgressPct : Math.min(100, xpTotal % 100);
    document.querySelector(".level-bar[role='progressbar']")?.setAttribute("aria-valuenow", String(Math.round(pct)));

    const dueCount = Number(d.dueMistakesCount != null ? d.dueMistakesCount : ((d.mistakes || []).filter((m) => !m.resolved).length));
    ["sidebarMistakeCount", "mobileMistakeCount"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = dueCount > 0 ? String(dueCount) : "0";
      el.classList.toggle("hidden", dueCount <= 0);
    });
  }

  function normalizeDashboard(dash) {
    if (!dash || typeof dash !== "object") return dash;
    if (dash.profilePrefs && typeof dash.profilePrefs === "object") {
      const pp = dash.profilePrefs;
      ["goalPurpose", "dailyStudyMinutes", "studyDaysPerWeek", "weeklyMockGoal", "preferredAccent", "nepaliCoach", "primaryWorry", "priorTestType", "priorScores", "customSkillFloors", "onboardingCompletedAt", "researchConsent"].forEach((k) => {
        if (dash[k] === undefined && pp[k] !== undefined) dash[k] = pp[k];
      });
      if (!dash.profile) dash.profile = pp;
    }
    if (Array.isArray(dash.linkedProviders) && !dash.authProviders) dash.authProviders = dash.linkedProviders;
    if (dash.continuousReadiness) {
      if (!dash.readiness) dash.readiness = dash.continuousReadiness;
      if (Array.isArray(dash.continuousReadiness.snapshots) && !dash.readinessSnapshots) dash.readinessSnapshots = dash.continuousReadiness.snapshots;
      if (typeof dash.continuousReadiness.studyMinutes7d === "number" && dash.studyMinutes7d == null) dash.studyMinutes7d = dash.continuousReadiness.studyMinutes7d;
    }
    if (dash.rootIntelligence && typeof dash.rootIntelligence === "object") {
      const ri = dash.rootIntelligence;
      if (dash.dueUnderstandingChecks === undefined && Array.isArray(ri.dueChecks)) {
        dash.dueUnderstandingChecks = ri.dueChecks;
      }
      if (dash.researchConsent === undefined && typeof ri.experiments?.consented === "boolean") {
        dash.researchConsent = ri.experiments.consented;
      }
    }
    if (Array.isArray(dash.dueUnderstandingChecks)) {
      if (dash.rootIntelligence && typeof dash.rootIntelligence === "object" && !Array.isArray(dash.rootIntelligence.dueChecks)) {
        dash.rootIntelligence.dueChecks = dash.dueUnderstandingChecks;
      }
    } else if (dash.dueUnderstandingChecks !== undefined) {
      dash.dueUnderstandingChecks = [];
    }
    if (dash.researchConsent !== undefined) dash.researchConsent = Boolean(dash.researchConsent);
    return dash;
  }

  async function refreshDashboard(opts) {
    const bust = opts && opts.bustCache ? `&_t=${Date.now()}` : "";
    const [rawDash, cfg] = await Promise.all([
      api(`/api/student/dashboard?learnerId=${encodeURIComponent(LEARNER_ID)}${bust}`, {
        method: "GET",
        cache: "no-store"
      }),
      state.config && !(opts && opts.reloadConfig) ? Promise.resolve(state.config) : api("/api/config", { method: "GET", cache: "no-store" })
    ]);
    const dash = normalizeDashboard(rawDash);
    state.dashboard = dash;
    state.config = cfg;
    state.isGuest = isGuestUser();
    if (dash?.preferredAccent && VALID_ACCENTS.includes(dash.preferredAccent) && !(state.entryFlow?.accent)) {
      state.accent = state.raAccent = state.wfdAccent = dash.preferredAccent;
    }
    if (typeof dash?.nepaliCoach === "boolean") state.nepaliCoach = dash.nepaliCoach;
    syncShellChrome();
    if (!window.SyfourViewsExamsProgress?.isExamOpen?.()) renderCurrentView();
    return dash;
  }

  async function ensureLearnCatalog() {
    if (state.learn && Array.isArray(state.learn.pronunciation) && state.learn.pronunciation.length) return state.learn;
    state.learn = await api("/api/learn/catalog");
    return state.learn;
  }

  async function saveProfilePrefs(payload) {
    const body = Object.assign({ learnerId: LEARNER_ID }, payload || {});
    if (payload?.nepaliCoach !== undefined) {
      state.nepaliCoach = Boolean(payload.nepaliCoach);
      try { localStorage.setItem(NEPALI_STORAGE_KEY, state.nepaliCoach ? "1" : "0"); } catch {}
    }
    if (payload?.preferredAccent && VALID_ACCENTS.includes(payload.preferredAccent)) {
      state.accent = state.raAccent = state.wfdAccent = payload.preferredAccent;
      if (state.learnUi) state.learnUi.accent = payload.preferredAccent;
      try { localStorage.setItem(ACCENT_STORAGE_KEY, payload.preferredAccent); } catch {}
    }
    const res = await api("/api/student/profile", body);
    if (res && typeof res === "object") {
      const merged = Object.assign({}, state.dashboard || { learnerId: LEARNER_ID }, {
        displayName: res.displayName !== undefined ? res.displayName : state.dashboard?.displayName,
        targetBand: res.targetBand !== undefined ? res.targetBand : state.dashboard?.targetBand,
        targetPreset: res.targetPreset !== undefined ? res.targetPreset : state.dashboard?.targetPreset,
        activeTarget: res.activeTarget !== undefined ? res.activeTarget : state.dashboard?.activeTarget,
        examDate: res.examDate !== undefined ? res.examDate : state.dashboard?.examDate,
        profilePrefs: res.profilePrefs !== undefined ? res.profilePrefs : state.dashboard?.profilePrefs
      });
      if (typeof res.researchConsent === "boolean") merged.researchConsent = res.researchConsent;
      else if (typeof body.researchConsent === "boolean") merged.researchConsent = body.researchConsent;
      if (res.researchConsentAt !== undefined) merged.researchConsentAt = res.researchConsentAt;
      state.dashboard = normalizeDashboard(merged);
    }
    await refreshDashboard({ bustCache: true }).catch(() => {});
    syncShellChrome();
    return res;
  }

  async function completeAuthSession(accessToken, refreshToken, email, sessionPayload) {
    const hp = window.SyfourViewsHomeProfile;
    const payload = Object.assign({}, sessionPayload || {}, { accessToken, refreshToken: refreshToken || null, email: email || sessionPayload?.email || "", _internal: true });
    const linked = hp?.completeAuthSession
      ? await hp.completeAuthSession(ctx, payload)
      : await (async () => {
          saveAuthSession({ accessToken, refreshToken: refreshToken || null, email: payload.email });
          const res = await api("/api/auth/link", { guestLearnerId: LEARNER_ID }, { Authorization: `Bearer ${accessToken}` });
          await refreshDashboard().catch(() => {});
          return res;
        })();
    if (linked?.learnerId) setLearnerId(linked.learnerId);
    state.isGuest = isGuestUser();
    syncShellChrome();
    renderCurrentView();
    return linked;
  }

  async function signOut() {
    if (window.SyfourViewsHomeProfile?.signOut) await window.SyfourViewsHomeProfile.signOut(ctx);
    else {
      saveAuthSession(null);
      setLearnerId(mintGuestId());
      await refreshDashboard().catch(() => {});
      syncShellChrome();
    }
    state.isGuest = isGuestUser();
    renderCurrentView();
  }

  // ---------- Routing, Ad-Link Sessions & View Lifecycle ----------
  const CANONICAL_LEARN_SUBROUTES = {
    course: "course",
    practice: "practice",
    feed: "feed",
    sprint: "sprint",
    sprint_10m: "sprint",
    "sprint-10m": "sprint",
    topic: "topic"
  };

  const FALLBACK_STUDIO_SESSIONS = new Set([
    "read-aloud", "repeat-sentence", "answer-short-question", "describe-image",
    "retell-lecture", "summarize-group-discussion", "respond-to-situation",
    "write-from-dictation", "summarize-spoken-text", "fill-in-blanks",
    "reorder-paragraphs", "summarize-written-text", "write-essay", "originality-check"
  ]);

  function normalizeLearnSubroute(raw) {
    if (!raw || typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("?")) {
      const q = trimmed.slice(1);
      return /(?:^|&)sprint=10m(?:&|$)/i.test(q) ? `?${q.toLowerCase()}` : null;
    }
    const clean = trimmed.replace(/^\/+|\/+$/g, "").toLowerCase();
    if (!clean) return null;
    if (CANONICAL_LEARN_SUBROUTES[clean]) return CANONICAL_LEARN_SUBROUTES[clean];
    if (/^topic\/[a-z0-9_-]+$/i.test(clean)) return clean;
    return null;
  }

  function resolveStudioSessionId(raw) {
    if (!raw || typeof raw !== "string") return null;
    if (normalizeLearnSubroute(raw)) return null;
    const clean = raw.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
    if (!clean) return null;
    if (SESSION_ALIAS_MAP[clean]) return SESSION_ALIAS_MAP[clean];
    const dashed = clean.replace(/_/g, "-");
    if (SESSION_ALIAS_MAP[dashed]) return SESSION_ALIAS_MAP[dashed];
    const learn = window.SyfourViewsLearn;
    if (learn?.normalizeSessionId) {
      const hit = learn.normalizeSessionId(clean) || learn.normalizeSessionId(dashed);
      return hit && !normalizeLearnSubroute(hit) ? hit : null;
    }
    return FALLBACK_STUDIO_SESSIONS.has(dashed) ? dashed : null;
  }

  function classifyLearnTarget(sessionOrSubroute, taskOrFocus) {
    const resolveOne = (raw) => {
      const subroute = normalizeLearnSubroute(raw);
      if (subroute) return { sessionId: null, subroute };
      const studioId = resolveStudioSessionId(raw);
      if (studioId) return { sessionId: studioId, subroute: null };
      return null;
    };
    if (typeof taskOrFocus === "string") {
      const hit = resolveOne(taskOrFocus);
      if (hit) return hit;
    }
    if (typeof sessionOrSubroute === "string") {
      const hit = resolveOne(sessionOrSubroute);
      if (hit) return hit;
    }
    return null;
  }

  function normalizeSessionTarget(sessionOrGroup, taskOrOpts) {
    const classified = classifyLearnTarget(sessionOrGroup, taskOrOpts);
    if (classified) return classified.subroute || classified.sessionId;
    return "read-aloud";
  }

  function routeHash() {
    if (state.view === "learn") {
      if (state.activeLearnSession) return `#/learn/${state.activeLearnSession}`;
      if (state.activeLearnSubroute) {
        return state.activeLearnSubroute.startsWith("?")
          ? `#/learn${state.activeLearnSubroute}`
          : `#/learn/${state.activeLearnSubroute}`;
      }
      return "#/learn";
    }
    if (state.view === "progress" && state.progressTab && state.progressTab !== "overview") return `#/progress/${state.progressTab}`;
    return `#/${state.view || "home"}`;
  }

  function syncHash(replace) {
    const h = routeHash();
    if (location.hash === h) return;
    try { if (replace) history.replaceState(null, "", h); else history.pushState(null, "", h); } catch {}
  }

  function renderCurrentView() {
    const hp = window.SyfourViewsHomeProfile;
    const learn = window.SyfourViewsLearn;
    const ep = window.SyfourViewsExamsProgress;
    const v = state.view;
    if (v === "home") hp?.renderHome?.(document.getElementById("view-home"), ctx);
    else if (v === "learn") {
      const subroute = state.activeLearnSession || state.activeLearnSubroute || "";
      learn?.renderLearn?.(document.getElementById("view-learn"), ctx, subroute);
    }
    else if (v === "exams") ep?.renderExams?.(document.getElementById("view-exams"), ctx);
    else if (v === "progress") ep?.renderProgress?.(document.getElementById("view-progress"), ctx);
    else if (v === "profile") hp?.renderProfile?.(document.getElementById("view-profile"), ctx);
    else if (v === "onboarding") hp?.renderOnboarding?.(document.getElementById("view-onboarding"), ctx);
    else if (v === "admin") renderAdmin();
  }

  function setView(viewName, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const targetView = VALID_VIEWS.includes(viewName) ? viewName : "home";
    const changed = state.view !== targetView;

    if (changed && state.view === "learn" && window.SyfourViewsLearn?.stopActiveAudioAndRecording) {
      window.SyfourViewsLearn.stopActiveAudioAndRecording();
    } else if (changed && !window.SyfourViewsExamsProgress?.isExamOpen?.()) {
      try { window.SyfourAudioEngine?.stop?.(); } catch {}
    }
    if (!window.SyfourViewsExamsProgress?.isExamOpen?.()) {
      try { window.SyfourAudioEngine?.releaseAllTransientAudio?.(); } catch {}
      if (changed && typeof document !== "undefined") {
        const prevSec = document.getElementById(`view-${state.view}`);
        if (prevSec && typeof prevSec.querySelectorAll === "function") {
          prevSec.querySelectorAll("audio").forEach((aud) => {
            try { aud.pause?.(); } catch {}
            try { aud.removeAttribute?.("src"); } catch {}
            try { aud.load?.(); } catch {}
          });
        }
      }
    }

    if (targetView === "profile" && o.focus) state.profileFocusSection = o.focus;
    if (targetView === "progress" && o.tab && ["overview", "reports", "mistakes"].includes(o.tab)) state.progressTab = o.tab;
    if (targetView === "learn") {
      if (o.subroute) {
        const classified = classifyLearnTarget(o.subroute, o.focus);
        if (classified) {
          state.activeLearnSession = classified.sessionId;
          state.activeLearnSubroute = classified.subroute;
        } else {
          state.activeLearnSession = null;
          state.activeLearnSubroute = String(o.subroute).trim().replace(/^\/+|\/+$/g, "").toLowerCase() || null;
        }
      } else if (o.sessionId) {
        const classified = classifyLearnTarget(o.sessionId, o.focus) || { sessionId: "read-aloud", subroute: null };
        state.activeLearnSession = classified.sessionId;
        state.activeLearnSubroute = classified.subroute;
      } else if (!o.fromHash && !o.preserveLearnSession) {
        state.activeLearnSession = null;
        state.activeLearnSubroute = null;
      }
    }
    state.view = targetView;

    document.querySelectorAll(".view-section").forEach((sec) => {
      const on = sec.id === `view-${targetView}`;
      sec.classList.toggle("hidden", !on);
      sec.classList.toggle("active", on);
    });
    document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach((btn) => {
      const on = (btn.dataset.view || btn.dataset.nav) === targetView;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    if (!o.fromHash) syncHash(Boolean(o.replace));
    renderCurrentView();
    if (changed || !o.keepScroll) { try { window.scrollTo({ top: 0, behavior: "instant" }); } catch {} }
    const titles = { home: "Home", learn: "Learn", exams: "Exams", progress: "Progress", profile: "Profile & Settings", onboarding: "Welcome Setup", admin: "Telemetry Insights" };
    document.title = `${titles[targetView] || "Syfour Prep"} · Syfour Prep PTE`;
  }

  function openSession(sessionId, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const focusArg = typeof opts === "string" ? opts : o.focus;
    const classified = classifyLearnTarget(sessionId, focusArg) || { sessionId: "read-aloud", subroute: null };
    state.activeLearnSession = classified.sessionId;
    state.activeLearnSubroute = classified.subroute;
    if (o.fromHome || state.view === "home") state.guestExploreOrigin = "home";
    else if (o.fromLearnHub) state.guestExploreOrigin = null;
    if (o.recommendedLessonId && classified.sessionId === "read-aloud") {
      state.learnUi = state.learnUi || {};
      state.learnUi.raPassageId = o.recommendedLessonId;
    }
    setView("learn", { replace: Boolean(o.replace), fromHash: Boolean(o.fromHash), preserveLearnSession: true });
  }

  function openLearnHub() {
    try { window.SyfourViewsLearn?.stopActiveAudioAndRecording?.(); } catch {}
    state.activeLearnSession = null;
    state.activeLearnSubroute = null;
    state.guestExploreOrigin = null;
    state.entryMode = null;
    setView("learn");
  }

  function openAuthModal(arg1, arg2) {
    const hp = window.SyfourViewsHomeProfile;
    if (!hp?.openAuthModal) return;
    let opts = {};
    if (arg1 && typeof arg1 === "object") opts = arg1;
    else if (arg1 === "signup" || arg1 === "signin") opts = { tab: arg1, reason: /record/i.test(String(arg2 || "")) ? "recordings" : "practice_win" };
    else if (typeof arg1 === "string") opts = Object.assign({ reason: arg1 }, arg2 && typeof arg2 === "object" ? arg2 : {});
    hp.openAuthModal(ctx, opts);
  }

  const openGuideDrawer = (topic) => window.SyfourViewsHomeProfile?.openGuideDrawer?.(topic || "visa-tiers", { ctx });

  function startExamFlow(rawOpts) {
    const ep = window.SyfourViewsExamsProgress;
    if (!ep) return Promise.resolve();
    const o = rawOpts && typeof rawOpts === "object" ? rawOpts : {};
    if (o.resumeExamId && ep.resumeExamById) return ep.resumeExamById(o.resumeExamId, ctx);
    const payload = Object.assign({}, o);
    if (payload.preset === "express") {
      delete payload.preset;
      delete payload.durationMinutes;
      payload.mode = "quick_express_mock";
      payload.includePersonalIntro = false;
    }
    if (!payload.mode) payload.mode = "quick_express_mock";
    if (payload.includePersonalIntro === undefined) payload.includePersonalIntro = payload.mode === "realistic_full_mock" || payload.mode === "full_mock";
    return ep.launchExam(payload, ctx);
  }

  const resumeExamById = (examId) => window.SyfourViewsExamsProgress?.resumeExamById?.(examId, ctx) || Promise.resolve();

  function applyHashRoute(rawHashInput) {
    const rawHash = String(rawHashInput !== undefined ? rawHashInput : (location.hash || ""));
    if (/access_token=/i.test(rawHash)) return;
    const rawNoHash = rawHash.replace(/^#\/?/, "");
    const qIdx = rawNoHash.indexOf("?");
    const cleanPath = qIdx >= 0 ? rawNoHash.slice(0, qIdx) : rawNoHash;
    const cleanQuery = qIdx >= 0 ? rawNoHash.slice(qIdx + 1) : "";
    const parts = cleanPath ? cleanPath.split("/").filter(Boolean) : [];
    const seg0 = (parts[0] || "home").toLowerCase();
    const seg1 = (parts[1] || "").toLowerCase();

    if (seg0 === "learn") {
      const rest = parts.slice(1).join("/").toLowerCase();
      if (rest) {
        const classified = classifyLearnTarget(rest);
        if (classified && classified.sessionId) {
          state.activeLearnSession = classified.sessionId;
          state.activeLearnSubroute = null;
        } else {
          state.activeLearnSession = null;
          state.activeLearnSubroute = classified ? classified.subroute : rest;
        }
      } else {
        state.activeLearnSession = null;
        state.activeLearnSubroute = (cleanQuery && /(?:^|&)sprint=10m(?:&|$)/i.test(cleanQuery)) ? `?${cleanQuery}` : null;
      }
      setView("learn", { fromHash: true });
      return;
    }
    if (seg0 === "progress") {
      state.progressTab = ["overview", "reports", "mistakes"].includes(seg1) ? seg1 : "overview";
      setView("progress", { fromHash: true });
      return;
    }
    setView(VALID_VIEWS.includes(seg0) ? seg0 : "home", { fromHash: true });
  }

  function onPracticeScored(res) {
    const d = state.dashboard || (state.dashboard = {});
    if (res && typeof res === "object") {
      if (res.continuousReadiness && typeof res.continuousReadiness === "object") {
        const cr = res.continuousReadiness;
        d.continuousReadiness = d.readiness = cr;
        if (typeof cr.xpTotal === "number") d.xpTotal = cr.xpTotal;
        if (typeof cr.streakDays === "number") d.studyStreakDays = cr.streakDays;
        if (typeof cr.overallScore === "number") d.overallScore = cr.overallScore;
        if (cr.communicativeSkills) d.communicativeSkills = cr.communicativeSkills;
        if (cr.enablingSkills) d.enablingSkills = cr.enablingSkills;
        if (Array.isArray(cr.snapshots)) d.readinessSnapshots = cr.snapshots;
      } else if (typeof res.xpTotal === "number") {
        d.xpTotal = res.xpTotal;
        if (d.continuousReadiness) d.continuousReadiness.xpTotal = res.xpTotal;
      } else if (typeof res.xpAwarded === "number" && res.xpAwarded > 0) {
        const nextXp = (Number(d.xpTotal) || Number(d.continuousReadiness?.xpTotal) || 0) + res.xpAwarded;
        d.xpTotal = nextXp;
        if (d.continuousReadiness) d.continuousReadiness.xpTotal = nextXp;
      }
      if (Array.isArray(res.mistakes)) {
        d.mistakes = res.mistakes;
        d.dueMistakesCount = res.mistakes.filter((m) => !m.resolved).length;
      }
      if (Array.isArray(res.seenContentIds)) {
        d.seenStudioIds = res.seenContentIds;
        d.uniqueItemsPracticed = Math.max(Number(d.uniqueItemsPracticed) || 0, res.seenContentIds.length);
      }
      if (res.rootIntelligence && typeof res.rootIntelligence === "object") {
        d.rootIntelligence = res.rootIntelligence;
        if (Array.isArray(res.rootIntelligence.dueChecks) && res.dueUnderstandingChecks === undefined) {
          d.dueUnderstandingChecks = res.rootIntelligence.dueChecks;
        }
      }
      if (Array.isArray(res.dueUnderstandingChecks)) {
        d.dueUnderstandingChecks = res.dueUnderstandingChecks;
      }
      if (typeof res.researchConsent === "boolean") {
        d.researchConsent = res.researchConsent;
      }
      if (res.sessionId === "read-aloud" || res.questionType === "read_aloud") state.raLastResult = res;
      if (res.sessionId === "write-from-dictation" || res.questionType === "write_from_dictation") state.wfdLastResult = res;
      telEmit("practice_scored", { sessionId: res.sessionId || null, questionType: res.questionType || null, xpAwarded: res.xpAwarded || 0 });
    }
    syncShellChrome();
    const hp = window.SyfourViewsHomeProfile;
    if (hp?.shouldTriggerSoftSignup?.(ctx, "practice_win")) {
      setTimeout(() => { if (hp.shouldTriggerSoftSignup(ctx, "practice_win")) openAuthModal({ reason: "practice_win", tab: "signup", soft: true }); }, 900);
    }
  }

  // ---------- Bug Report Modal (Silent Diagnostic Attachment) ----------
  // ---------- Bug Report Modal, Crosshair Screen Selector & Flight-Recorder Context ----------
  let pendingBugCtx = null;
  let bugReturnFocus = null;
  let bugScreenshot = null; // { dataUrl, base64, mimeType, meta: { x, y, width, height, fullScreen, outWidth, outHeight, mode }, selectionContext }
  let snipCleanup = null;

  function renderBugScreenshotPreview() {
    const emptyEl = document.getElementById("bugScreenshotEmpty");
    const wrapEl = document.getElementById("bugScreenshotPreviewWrap");
    const imgEl = document.getElementById("bugScreenshotImg");
    const badgeEl = document.getElementById("bugScreenshotMetaBadge");
    if (!emptyEl || !wrapEl) return;
    if (!bugScreenshot) {
      emptyEl.classList.remove("hidden");
      wrapEl.classList.add("hidden");
      if (imgEl) imgEl.removeAttribute("src");
      return;
    }
    emptyEl.classList.add("hidden");
    wrapEl.classList.remove("hidden");
    if (imgEl) imgEl.src = bugScreenshot.dataUrl;
    if (badgeEl) {
      const m = bugScreenshot.meta || {};
      const dims = `${m.width || 0}×${m.height || 0}px`;
      const boxes = bugScreenshot.selectionContext?.elements?.length || 0;
      badgeEl.textContent = `${m.fullScreen ? "Full screen" : "Selected area"} · ${dims}${boxes ? ` · ${boxes} elements` : ""}`;
    }
  }

  function renderBugContextPreview() {
    const host = document.getElementById("bugContextSummaryBody");
    if (!host) return;
    const rec = window.__syfourTel?.buildBugContext?.() || null;
    const viewLabel = pendingBugCtx?.examId ? "exam" : (rec?.view || state.view || "home");
    const studioLabel = rec?.studio || state.activeLearnSession || state.activeLearnSubroute || "none";
    const audioEng = window.SyfourAudioEngine?.getState?.();
    const audioStatus = audioEng ? `${audioEng.status || "idle"}${audioEng.clipId ? ` (${audioEng.clipId})` : ""}` : "idle";
    const cards = [
      { k: "View / Session", v: `${viewLabel}${studioLabel && studioLabel !== "none" ? ` · ${studioLabel}` : ""}` },
      { k: "Actions Logged", v: `${rec?.timeline?.length || 0} steps · ${rec?.recentApiCalls?.length || 0} API calls` },
      { k: "Errors / Warnings", v: `${rec?.recentErrors?.length || 0} captured` },
      { k: "Audio Engine", v: audioStatus },
      { k: "Screen / Viewport", v: `${window.innerWidth}×${window.innerHeight}${bugScreenshot ? ` (crop ${bugScreenshot.meta?.width}×${bugScreenshot.meta?.height})` : ""}` }
    ];
    host.innerHTML = cards.map((c) => `<div class="bug-ctx-kv"><strong>${esc(c.k)}</strong><span>${esc(c.v)}</span></div>`).join("");
  }

  function collectSelectionDomContext(rect) {
    const out = [];
    const seen = new Set();
    try {
      const cols = 4;
      const rows = 4;
      for (let r = 0; r <= rows; r += 1) {
        for (let c = 0; c <= cols; c += 1) {
          const px = Math.min(window.innerWidth - 2, Math.max(1, Math.round(rect.x + (rect.width * c) / cols)));
          const py = Math.min(window.innerHeight - 2, Math.max(1, Math.round(rect.y + (rect.height * r) / rows)));
          const stack = document.elementsFromPoint ? document.elementsFromPoint(px, py) : [];
          for (const el of stack.slice(0, 6)) {
            if (!el || seen.has(el)) continue;
            if (el.closest?.("#bugSnipOverlay, #bugReportModal, #bugReportModal *")) continue;
            const examLive = document.getElementById("examOverlay");
            if (examLive && !examLive.classList.contains("hidden") && el.closest?.(".app-shell")) continue;
            const tag = (el.tagName || "").toLowerCase();
            if (!tag || tag === "html" || tag === "body") continue;
            const er = el.getBoundingClientRect();
            if (er.width < 8 || er.height < 8) continue;
            if (er.width > window.innerWidth * 0.96 && er.height > window.innerHeight * 0.92) continue;
            const isInteresting =
              Boolean(el.id) ||
              /^(button|a|input|select|textarea|svg|h1|h2|h3|nav|header)$/i.test(tag) ||
              (typeof el.className === "string" && /\b(card|btn|word-popover|modal|rfib|fib|mistake|skill|hero|dock|topbar)\b/i.test(el.className));
            if (!isInteresting) continue;
            seen.add(el);
            const cs = window.getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
            const txt = /^(input|textarea|select)$/i.test(tag) ? "" : String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
            out.push({
              tag,
              id: el.id || null,
              cls: typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 4).join(" ") : null,
              aria: el.getAttribute?.("aria-label") || null,
              text: txt || null,
              rect: { x: Math.round(er.left), y: Math.round(er.top), w: Math.round(er.width), h: Math.round(er.height) },
              overflowX: el.scrollWidth > el.clientWidth + 2 ? Math.round(el.scrollWidth - el.clientWidth) : 0
            });
            if (out.length >= 10) return { rect, elements: out };
          }
        }
      }
    } catch {}
    return { rect, elements: out };
  }

  function gatherSameOriginCssText() {
    const chunks = [];
    try {
      for (const sheet of Array.from(document.styleSheets || [])) {
        try {
          if (sheet.href) {
            const su = new URL(sheet.href, location.href);
            if (su.origin !== location.origin) continue;
          }
          const rules = sheet.cssRules || [];
          for (let i = 0; i < rules.length; i += 1) {
            let txt = rules[i].cssText || "";
            if (!txt || /@import/i.test(txt)) continue;
            txt = txt.replace(/url\(["']?https?:\/\/[^)"']+["']?\)/gi, "none");
            chunks.push(txt);
          }
        } catch {}
      }
    } catch {}
    return chunks.join("\n") + "\n*,*::before,*::after{animation:none!important;transition:none!important;}";
  }

  function cloneVisibleDomForScreenshot() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const examOverlayLive = document.getElementById("examOverlay");
    const isExamVisible = Boolean(examOverlayLive && !examOverlayLive.classList.contains("hidden"));
    const isExamOpen = isExamVisible || document.body.classList.contains("exam-open");

    const cloneRoot = document.createElement("div");
    const bodyCs = getComputedStyle(document.body);
    const rootBg = isExamOpen ? "#f8faff" : (bodyCs.background || bodyCs.backgroundColor || "#f4f8ff");
    const safeFont = (bodyCs.fontFamily || "sans-serif").replace(/"/g, "'");
    cloneRoot.style.cssText =
      `position:relative;width:${vw}px;height:${vh}px;overflow:hidden;margin:0;padding:0;` +
      `background:${rootBg};color:${bodyCs.color || "#142038"};font-family:${safeFont};` +
      `font-size:${bodyCs.fontSize || "14.5px"};line-height:${bodyCs.lineHeight || "1.55"};`;

    const origBody = document.body.cloneNode(true);

    // Sync live form control values before stripping hidden/background nodes so indices match 1:1
    const origInputs = document.body.querySelectorAll("input, textarea, select");
    const cloneInputs = origBody.querySelectorAll("input, textarea, select");
    const len = Math.min(origInputs.length, cloneInputs.length);
    for (let i = 0; i < len; i += 1) {
      const src = origInputs[i];
      const dst = cloneInputs[i];
      if (!src || !dst || src.tagName !== dst.tagName) continue;
      if (src.tagName === "INPUT") {
        if (src.type === "password") dst.setAttribute("value", "••••••••");
        else if (src.type === "checkbox" || src.type === "radio") {
          if (src.checked) dst.setAttribute("checked", "checked");
          else dst.removeAttribute("checked");
        } else dst.setAttribute("value", src.value || "");
      } else if (src.tagName === "TEXTAREA") {
        dst.textContent = src.value || "";
      } else if (src.tagName === "SELECT") {
        const opts = dst.querySelectorAll("option");
        opts.forEach((op, oi) => {
          if (oi === src.selectedIndex) op.setAttribute("selected", "selected");
          else op.removeAttribute("selected");
        });
      }
    }

    // Strip hidden modals, overlays, scripts, external image URLs, and redactions
    origBody.querySelectorAll("script, style, link, #bugSnipOverlay, #bugReportModal, #pageFreezeBanner, #btnTogglePageFreeze, #toastHost, .hidden").forEach((n) => n.remove());
    if (isExamOpen) {
      origBody.querySelectorAll(".app-shell").forEach((n) => n.remove());
    }
    origBody.querySelectorAll("img").forEach((im) => {
      const s = im.getAttribute("src") || "";
      if (s && !s.startsWith("data:")) im.removeAttribute("src");
      im.removeAttribute("srcset");
    });

    // Offset page scroll cleanly inside fixed viewport wrapper (never shift #examOverlay by background scroll)
    const sx = isExamOpen ? 0 : Math.round(window.scrollX || 0);
    const sy = isExamOpen ? 0 : Math.round(window.scrollY || 0);

    const transferScrollToClone = (liveEl, clonedEl) => {
      if (!liveEl || !clonedEl) return;
      const stTop = Math.round(liveEl.scrollTop || 0);
      const stLeft = Math.round(liveEl.scrollLeft || 0);
      clonedEl.style.overflow = "hidden";
      try {
        const rect = typeof liveEl.getBoundingClientRect === "function" ? liveEl.getBoundingClientRect() : null;
        if (rect && rect.height > 0 && (liveEl.scrollHeight > liveEl.clientHeight + 1 || stTop > 0)) {
          clonedEl.style.height = `${Math.round(rect.height)}px`;
          clonedEl.style.maxHeight = `${Math.round(rect.height)}px`;
        }
      } catch {}
      if (stTop <= 0 && stLeft <= 0) return;
      if (clonedEl.dataset && clonedEl.dataset.scrollTransferred === "1") return;
      if (clonedEl.dataset) clonedEl.dataset.scrollTransferred = "1";
      const lcs = getComputedStyle(liveEl);
      const scrollInner = document.createElement("div");
      scrollInner.style.cssText =
        `display:${lcs.display === "inline" ? "block" : (lcs.display || "block")};` +
        (lcs.flexDirection ? `flex-direction:${lcs.flexDirection};` : "") +
        (lcs.gap && lcs.gap !== "normal" ? `gap:${lcs.gap};` : "") +
        (lcs.alignItems ? `align-items:${lcs.alignItems};` : "") +
        (lcs.justifyContent ? `justify-content:${lcs.justifyContent};` : "") +
        `transform:translate(${-stLeft}px,${-stTop}px);`;
      while (clonedEl.firstChild) scrollInner.appendChild(clonedEl.firstChild);
      clonedEl.appendChild(scrollInner);
    };

    if (isExamOpen) {
      const clonedExamOverlay = origBody.querySelector("#examOverlay");
      if (clonedExamOverlay) {
        clonedExamOverlay.style.cssText =
          `position:absolute;top:0;left:0;width:${vw}px;height:${vh}px;overflow:hidden;display:flex;flex-direction:column;z-index:1;`;
        const liveStage = document.getElementById("examStage");
        const liveStageScrollTop = liveStage ? Math.round(liveStage.scrollTop || 0) : 0;
        const clonedStage = clonedExamOverlay.querySelector("#examStage");
        const clonedStageInner = clonedExamOverlay.querySelector("#examStageInner");
        if (clonedStage) {
          clonedStage.style.overflow = "hidden";
        }
        if (clonedStageInner && liveStageScrollTop > 0) {
          const prevTx = clonedStageInner.style.transform || "";
          clonedStageInner.style.transform = `${prevTx ? prevTx + " " : ""}translateY(${-liveStageScrollTop}px)`.trim();
        }
      }
    }

    const modalBackdropSelectors = [
      "#adminBugDetailModal",
      "#lockInModal",
      "#pteCycleBackdrop",
      "#authModal",
      "#raGuideModal",
      "#guideDrawer",
      "#learnGuideDrawerBackdrop",
      ".confirm-backdrop"
    ];
    for (const sel of modalBackdropSelectors) {
      const liveBd = document.querySelector(sel);
      if (!liveBd || liveBd.classList.contains("hidden")) continue;
      const clonedBd = origBody.querySelector(sel);
      if (!clonedBd) continue;
      clonedBd.style.position = "absolute";
      clonedBd.style.top = `${sy}px`;
      clonedBd.style.left = `${sx}px`;
      clonedBd.style.right = "auto";
      clonedBd.style.bottom = "auto";
      clonedBd.style.width = `${vw}px`;
      clonedBd.style.height = `${vh}px`;
      transferScrollToClone(liveBd, clonedBd);
    }

    const modalScrollSelectors = [
      "#adminBugDetailModal #adminBugDetailBody",
      "#adminBugDetailModal .admin-bug-modal-card",
      "#bugAdminDetail",
      "#lockInModal #lockInModalCard",
      "#lockInModal .pte-lockin-modal",
      "#pteCycleBackdrop .pte-cycle-modal",
      "#authModal .modal-card",
      "#raGuideModal .modal-card",
      "#guideDrawer .guide-drawer-body",
      "#learnGuideDrawerBackdrop .guide-drawer-body",
      ".confirm-backdrop .modal-card"
    ];
    for (const sel of modalScrollSelectors) {
      const liveEl = document.querySelector(sel);
      if (!liveEl || liveEl.classList?.contains("hidden") || liveEl.closest?.(".hidden")) continue;
      const clonedEl = origBody.querySelector(sel);
      if (clonedEl) transferScrollToClone(liveEl, clonedEl);
    }

    const bodyWrap = document.createElement("div");
    bodyWrap.className = document.body.className || "";
    bodyWrap.style.cssText =
      `position:relative;width:${vw}px;min-height:${vh}px;` +
      (isExamOpen ? `height:${vh}px;overflow:hidden;` : "") +
      (sx !== 0 || sy !== 0 ? `transform:translate(${-sx}px,${-sy}px);` : "");
    while (origBody.firstChild) bodyWrap.appendChild(origBody.firstChild);
    if (!isExamOpen && sy > 0) {
      const sb = bodyWrap.querySelector(".sidebar");
      if (sb) sb.style.transform = `translateY(${sy}px)`;
    }
    cloneRoot.appendChild(bodyWrap);
    return cloneRoot;
  }

  function drawWireframeFallback(rect, selectionCtx, outW, outH, dpr) {
    const cvs = document.createElement("canvas");
    cvs.width = Math.max(1, Math.round(outW * dpr));
    cvs.height = Math.max(1, Math.round(outH * dpr));
    const ctx2d = cvs.getContext("2d");
    const sx = cvs.width / Math.max(1, rect.width);
    const sy = cvs.height / Math.max(1, rect.height);
    ctx2d.fillStyle = "#f4f8ff";
    ctx2d.fillRect(0, 0, cvs.width, cvs.height);
    const els = Array.isArray(selectionCtx?.elements) ? selectionCtx.elements : [];
    for (let i = 0; i < els.length; i += 1) {
      const el = els[i];
      const rx = (el.rect.x - rect.x) * sx;
      const ry = (el.rect.y - rect.y) * sy;
      const rw = Math.max(2, el.rect.w * sx);
      const rh = Math.max(2, el.rect.h * sy);
      ctx2d.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.94)" : "rgba(239,246,255,0.92)";
      ctx2d.strokeStyle = "#3b82f6";
      ctx2d.lineWidth = 2;
      ctx2d.fillRect(rx, ry, rw, rh);
      ctx2d.strokeRect(rx, ry, rw, rh);
      if (el.text) {
        ctx2d.fillStyle = "#142038";
        ctx2d.font = `${Math.max(12, Math.round(13 * dpr))}px sans-serif`;
        ctx2d.fillText(String(el.text).slice(0, 46), rx + 8, ry + Math.min(rh - 6, 22));
      }
    }
    const dataUrl = cvs.toDataURL("image/jpeg", 0.85);
    return {
      dataUrl,
      base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
      mimeType: "image/jpeg",
      mode: "wireframe"
    };
  }

  async function captureViewportRegion(rect, fullScreen) {
    const cleanRect = {
      x: Math.max(0, Math.min(window.innerWidth - 20, Math.round(rect.x))),
      y: Math.max(0, Math.min(window.innerHeight - 20, Math.round(rect.y))),
      width: Math.max(20, Math.min(window.innerWidth, Math.round(rect.width))),
      height: Math.max(20, Math.min(window.innerHeight, Math.round(rect.height)))
    };
    const modal = document.getElementById("bugReportModal");
    const snip = document.getElementById("bugSnipOverlay");
    const fab = document.getElementById("btnOpenBugModal");
    const prevFabVis = fab ? fab.style.visibility : "";
    if (snip) snip.classList.add("hidden");
    if (modal) modal.classList.add("hidden");
    if (fab) fab.style.visibility = "hidden";

    const maxSide = 1400;
    const scale = Math.min(1, maxSide / Math.max(cleanRect.width, cleanRect.height));
    const outW = Math.max(20, Math.round(cleanRect.width * scale));
    const outH = Math.max(20, Math.round(cleanRect.height * scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    let selectionContext = { rect: cleanRect, elements: [] };
    try {
      selectionContext = collectSelectionDomContext(cleanRect);
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const cssText = gatherSameOriginCssText();
      const domNode = cloneVisibleDomForScreenshot();
      const serializer = new XMLSerializer();
      const xhtml = serializer.serializeToString(domNode);
      const safeCss = cssText.replace(/\]\]>/g, "");
      const svgMarkup =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">` +
        `<foreignObject x="0" y="0" width="100%" height="100%">` +
        `<div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${safeCss}]]></style>${xhtml}</div>` +
        `</foreignObject></svg>`;

      const svgDataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgMarkup);
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = (err) => reject(err || new Error("svg_image_error"));
        im.src = svgDataUrl;
      });
      const cvs = document.createElement("canvas");
      cvs.width = Math.max(1, Math.round(outW * dpr));
      cvs.height = Math.max(1, Math.round(outH * dpr));
      const c2d = cvs.getContext("2d");
      c2d.fillStyle = "#f4f8ff";
      c2d.fillRect(0, 0, cvs.width, cvs.height);
      c2d.drawImage(img, cleanRect.x, cleanRect.y, cleanRect.width, cleanRect.height, 0, 0, cvs.width, cvs.height);
      const dataUrl = cvs.toDataURL("image/jpeg", 0.84);
      bugScreenshot = {
        dataUrl,
        base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
        mimeType: "image/jpeg",
        meta: { ...cleanRect, fullScreen: Boolean(fullScreen), outWidth: cvs.width, outHeight: cvs.height, mode: "dom_svg" },
        selectionContext
      };
    } catch {
      const wf = drawWireframeFallback(cleanRect, selectionContext, outW, outH, dpr);
      bugScreenshot = {
        dataUrl: wf.dataUrl,
        base64: wf.base64,
        mimeType: wf.mimeType,
        meta: { ...cleanRect, fullScreen: Boolean(fullScreen), outWidth: outW, outHeight: outH, mode: wf.mode },
        selectionContext
      };
    } finally {
      if (fab) fab.style.visibility = prevFabVis;
      if (modal) modal.classList.remove("hidden");
      renderBugScreenshotPreview();
      renderBugContextPreview();
    }
  }

  function startBugAreaSelection() {
    const overlay = document.getElementById("bugSnipOverlay");
    const modal = document.getElementById("bugReportModal");
    const box = document.getElementById("bugSnipBox");
    const dimPill = document.getElementById("bugSnipDimPill");
    if (!overlay || !box) return;

    if (typeof snipCleanup === "function") { snipCleanup(); snipCleanup = null; }
    if (modal) modal.classList.add("hidden");
    box.classList.add("hidden");
    overlay.classList.remove("hidden");

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let curX = 0;
    let curY = 0;

    const updateBox = () => {
      const left = Math.min(startX, curX);
      const top = Math.min(startY, curY);
      const w = Math.abs(curX - startX);
      const h = Math.abs(curY - startY);
      box.style.left = `${Math.round(left)}px`;
      box.style.top = `${Math.round(top)}px`;
      box.style.width = `${Math.round(w)}px`;
      box.style.height = `${Math.round(h)}px`;
      if (dimPill) dimPill.textContent = `${Math.round(w)} × ${Math.round(h)}`;
      return { x: left, y: top, width: w, height: h };
    };

    const finishOverlay = (restoreModal) => {
      if (snipCleanup) { snipCleanup(); snipCleanup = null; }
      overlay.classList.add("hidden");
      box.classList.add("hidden");
      if (restoreModal && modal) modal.classList.remove("hidden");
    };

    const onDown = (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("#bugSnipBar")) return;
      ev.preventDefault();
      dragging = true;
      startX = curX = ev.clientX;
      startY = curY = ev.clientY;
      box.classList.remove("hidden");
      updateBox();
      try { overlay.setPointerCapture?.(ev.pointerId); } catch {}
    };

    const onMove = (ev) => {
      if (!dragging) return;
      ev.preventDefault();
      curX = Math.max(0, Math.min(window.innerWidth, ev.clientX));
      curY = Math.max(0, Math.min(window.innerHeight, ev.clientY));
      updateBox();
    };

    const onUp = (ev) => {
      if (!dragging) return;
      dragging = false;
      curX = Math.max(0, Math.min(window.innerWidth, ev.clientX));
      curY = Math.max(0, Math.min(window.innerHeight, ev.clientY));
      let rect = updateBox();
      if (rect.width < 16 || rect.height < 16) {
        // Single-click fallback: snap around clicked element
        overlay.classList.add("hidden");
        const target = document.elementFromPoint(curX, curY);
        if (target && !target.closest?.("#bugSnipOverlay, #bugReportModal")) {
          const er = target.getBoundingClientRect();
          if (er.width >= 20 && er.height >= 20) {
            rect = { x: Math.max(0, er.left - 12), y: Math.max(0, er.top - 12), width: Math.min(window.innerWidth, er.width + 24), height: Math.min(window.innerHeight, er.height + 24) };
          }
        }
        if (rect.width < 16 || rect.height < 16) {
          rect = { x: Math.max(0, curX - 150), y: Math.max(0, curY - 90), width: Math.min(window.innerWidth, 300), height: Math.min(window.innerHeight, 180) };
        }
      }
      finishOverlay(false);
      captureViewportRegion(rect, false);
    };

    const onFull = (ev) => {
      ev.stopPropagation();
      finishOverlay(false);
      captureViewportRegion({ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }, true);
    };

    const onCancel = (ev) => {
      if (ev) ev.stopPropagation();
      finishOverlay(true);
    };

    const fullBtn = document.getElementById("btnSnipFullScreen");
    const cancelBtn = document.getElementById("btnSnipCancel");
    overlay.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    fullBtn?.addEventListener("click", onFull);
    cancelBtn?.addEventListener("click", onCancel);

    snipCleanup = () => {
      overlay.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      fullBtn?.removeEventListener("click", onFull);
      cancelBtn?.removeEventListener("click", onCancel);
    };
  }

  let pageFrozen = false;
  let pageFrozenManually = false;
  let pageFrozenPausedAudio = false;

  function syncFreezeUi() {
    const banner = document.getElementById("pageFreezeBanner");
    const fab = document.getElementById("btnTogglePageFreeze");
    const examBtn = document.getElementById("btnExamFreeze");
    const bugBar = document.getElementById("bugFreezeBar");
    const bugTxt = document.getElementById("bugFreezeStatusText");
    const bugToggle = document.getElementById("btnBugToggleFreeze");
    const bugOpen = isElVisible("bugReportModal") || isElVisible("bugSnipOverlay");

    if (banner) banner.classList.toggle("hidden", !pageFrozen || bugOpen);
    [fab, examBtn].forEach((b) => {
      if (!b) return;
      b.classList.toggle("is-frozen", pageFrozen);
      b.setAttribute("aria-pressed", pageFrozen ? "true" : "false");
      b.title = pageFrozen ? "Resume timers & audio" : "Freeze timers & audio";
      b.setAttribute("aria-label", pageFrozen ? "Resume timers and audio" : "Freeze timers and audio");
      if (b === fab) b.setAttribute("data-tooltip", pageFrozen ? "Resume page" : "Freeze page");
    });
    if (bugBar) bugBar.classList.toggle("is-unfrozen", !pageFrozen);
    if (bugTxt) {
      bugTxt.textContent = pageFrozen
        ? "❄ Page & timers frozen while reporting"
        : "▶ Page & timers running live";
    }
    if (bugToggle) bugToggle.textContent = pageFrozen ? "Unfreeze" : "Freeze page";
  }

  function setPageFrozen(nextFrozen, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const want = Boolean(nextFrozen);
    if (want) {
      if (!pageFrozen) {
        pageFrozen = true;
        window.__syfourPageFrozen = true;
        document.body.classList.add("page-frozen");
        try { window.SyfourViewsExamsProgress?.setExamFrozen?.(true); } catch {}
        try {
          const eng = window.SyfourAudioEngine;
          const st = eng?.getState?.();
          if (st && (st.status === "playing" || st.state === "playing")) {
            pageFrozenPausedAudio = true;
            eng.pause?.();
          } else {
            pageFrozenPausedAudio = false;
          }
        } catch { pageFrozenPausedAudio = false; }
      }
      try { window.SyfourAudioEngine?.releaseAllTransientAudio?.(); } catch {}
      try {
        if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
          document.querySelectorAll("audio").forEach((aud) => {
            try { if (!aud.paused && typeof aud.pause === "function") aud.pause(); } catch {}
          });
        }
      } catch {}
      if (o.manual) pageFrozenManually = true;
    } else {
      pageFrozen = false;
      pageFrozenManually = false;
      window.__syfourPageFrozen = false;
      document.body.classList.remove("page-frozen");
      try { window.SyfourViewsExamsProgress?.setExamFrozen?.(false); } catch {}
      if (pageFrozenPausedAudio) {
        pageFrozenPausedAudio = false;
        try { window.SyfourAudioEngine?.resume?.(); } catch {}
      }
    }
    syncFreezeUi();
  }

  function togglePageFreeze() {
    setPageFrozen(!pageFrozen, { manual: !pageFrozen });
    toast(pageFrozen ? "Page frozen — timers & audio paused." : "Page resumed.", "info");
  }

  function openBugModal(details) {
    const modal = document.getElementById("bugReportModal");
    if (!modal) return;
    pendingBugCtx = details && typeof details === "object" ? details : null;
    if (!pendingBugCtx) pendingBugCtx = {};
    pendingBugCtx._wasManuallyFrozen = pageFrozenManually;
    bugReturnFocus = document.activeElement;
    bugScreenshot = null;
    try { window.SyfourAudioEngine?.releaseAllTransientAudio?.(); } catch {}
    setPageFrozen(true, { source: "bug_modal" });
    renderBugScreenshotPreview();
    renderBugContextPreview();
    const noteInp = document.getElementById("bugNoteInput");
    const statusEl = document.getElementById("bugReportStatus");
    if (noteInp) noteInp.value = "";
    if (statusEl) { statusEl.textContent = ""; statusEl.className = "modal-status"; }
    modal.classList.remove("hidden");
    syncFreezeUi();
    if (noteInp) setTimeout(() => { try { noteInp.focus(); } catch {} }, 30);
  }

  function closeBugModal() {
    if (typeof snipCleanup === "function") { snipCleanup(); snipCleanup = null; }
    document.getElementById("bugSnipOverlay")?.classList.add("hidden");
    document.getElementById("bugSnipBox")?.classList.add("hidden");
    const modal = document.getElementById("bugReportModal");
    const prevCtx = pendingBugCtx;
    const cb = prevCtx && typeof prevCtx.onClose === "function" ? prevCtx.onClose : null;
    pendingBugCtx = null;
    bugScreenshot = null;
    renderBugScreenshotPreview();
    if (modal && !modal.classList.contains("hidden")) modal.classList.add("hidden");
    if (pageFrozen && !pageFrozenManually && !(prevCtx && prevCtx._wasManuallyFrozen)) {
      setPageFrozen(false);
    } else {
      syncFreezeUi();
    }
    if (cb) { try { cb(); } catch {} }
    try { bugReturnFocus?.focus(); } catch {}
    bugReturnFocus = null;
  }

  function wireBugModal() {
    const modal = document.getElementById("bugReportModal");
    document.getElementById("btnOpenBugModal")?.addEventListener("click", () => openBugModal(null));
    document.getElementById("btnTogglePageFreeze")?.addEventListener("click", togglePageFreeze);
    document.getElementById("btnExamFreeze")?.addEventListener("click", togglePageFreeze);
    document.getElementById("btnBannerResume")?.addEventListener("click", () => {
      setPageFrozen(false);
      toast("Page resumed.", "info");
    });
    document.getElementById("btnBannerReportBug")?.addEventListener("click", () => {
      if (window.SyfourViewsExamsProgress?.isExamOpen?.()) {
        document.getElementById("btnExamBug")?.click();
      } else {
        openBugModal(null);
      }
    });
    document.getElementById("btnBugToggleFreeze")?.addEventListener("click", () => {
      if (pageFrozen) {
        setPageFrozen(false);
      } else {
        setPageFrozen(true, { manual: true });
      }
    });
    document.getElementById("btnCloseBugModal")?.addEventListener("click", closeBugModal);
    document.getElementById("btnCancelBugModal")?.addEventListener("click", closeBugModal);
    document.getElementById("btnSelectBugArea")?.addEventListener("click", startBugAreaSelection);
    document.getElementById("btnRetakeBugArea")?.addEventListener("click", startBugAreaSelection);
    document.getElementById("btnRemoveBugArea")?.addEventListener("click", () => {
      bugScreenshot = null;
      renderBugScreenshotPreview();
      renderBugContextPreview();
    });
    modal?.addEventListener("click", (ev) => { if (ev.target?.id === "bugReportModal") closeBugModal(); });
    document.getElementById("btnSubmitBugReport")?.addEventListener("click", async () => {
      const btn = document.getElementById("btnSubmitBugReport");
      const category = document.getElementById("bugCategorySel")?.value || "other";
      const noteInp = document.getElementById("bugNoteInput");
      const statusEl = document.getElementById("bugReportStatus");
      const note = (noteInp?.value || "").trim();
      if (!note) {
        if (statusEl) { statusEl.textContent = "Please share a quick note about what happened."; statusEl.className = "modal-status err"; }
        noteInp?.focus();
        return;
      }
      const audioEng = window.SyfourAudioEngine?.getState?.();
      const appStateSnapshot = {
        view: state.view,
        activeLearnSession: state.activeLearnSession,
        activeLearnSubroute: state.activeLearnSubroute,
        progressTab: state.progressTab,
        accent: state.accent,
        nepaliCoach: state.nepaliCoach,
        isGuest: isGuestUser(),
        entryFlow: state.entryFlow?.flow || null,
        targetPreset: state.dashboard?.targetPreset || null,
        xpTotal: state.dashboard?.xpTotal ?? null,
        audioStatus: audioEng ? { status: audioEng.status, clipId: audioEng.clipId, rate: audioEng.rate, loop: audioEng.loop } : null
      };
      const payload = {
        category,
        note: note.slice(0, 2000),
        examId: pendingBugCtx?.examId || null,
        itemId: pendingBugCtx?.itemId || null,
        questionType: pendingBugCtx?.questionType || null,
        phase: pendingBugCtx?.phase || null,
        lastToast: lastToastMsg || null,
        learnerId: LEARNER_ID,
        appStateSnapshot,
        screenshotBase64: bugScreenshot?.base64 || null,
        screenshotMimeType: bugScreenshot?.mimeType || null,
        screenshotMeta: bugScreenshot?.meta || null,
        selectionContext: bugScreenshot?.selectionContext || null
      };
      await withBusy(btn, "Sending…", async () => {
        if (window.__syfourTel?.reportBug) {
          await Promise.resolve(window.__syfourTel.reportBug(payload));
        } else {
          await api("/api/bug-report", payload).catch(() => telEmit("tester_feedback", payload, true));
        }
      });
      closeBugModal();
      toast("Thanks! Your report was sent.", "ok");
    });
  }

  const getStoredAdminKey = () => { try { return sessionStorage.getItem(ADMIN_KEY_STORAGE) || ""; } catch { return ""; } };
  const setStoredAdminKey = (val) => { try { if (val) sessionStorage.setItem(ADMIN_KEY_STORAGE, val); else sessionStorage.removeItem(ADMIN_KEY_STORAGE); } catch {} };

  // ---------- Unified Host Context Object ----------
  const ctx = {
    state, api, esc, fmtTime, icon, toast, announce, telEmit, seededShuffle, confirmDialog, withBusy,
    navigate: setView, setView, goHome: () => setView("home"),
    openLearnHub, openLearnSession: openSession, goLearnSession: openSession, openSession,
    setActiveLearnSession: (sid) => (sid ? openSession(sid) : openLearnHub()),
    goStudio: (studioId) => openSession(studioId),
    openGuideDrawer, openKnowledgeGuide: openGuideDrawer, openGuide: openGuideDrawer,
    openAuthModal, openSignupModal: (reason) => openAuthModal("signup", reason || ""),
    startExamFlow, startNewExam: startExamFlow, startExam: startExamFlow, resumeExamById,
    refreshDashboard, loadDashboard: refreshDashboard, ensureLearnCatalog, renderCurrentView,
    onPracticeScored, saveProfilePrefs, getAuthConfig, getActiveTarget,
    getLearnerId: () => LEARNER_ID, setLearnerId,
    completeAuthSession, ensureFreshAuthToken, signOut,
    syncShellChrome, updateChrome: syncShellChrome, openBugModal,
    getAdminKey: () => getStoredAdminKey()
  };
  Object.defineProperty(ctx, "learnerId", { enumerable: true, get: () => LEARNER_ID });
  Object.defineProperty(ctx, "isGuest", { enumerable: true, get: () => isGuestUser() });

  // ---------- Private Telemetry & Insights Dashboard (#/admin) ----------

  async function loadAdminTelemetry(passcode) {
    const key = String(passcode || getStoredAdminKey() || "").trim();
    if (!key) { state.adminData = null; state.adminError = ""; state.adminRootLab = null; state.adminRootLabError = ""; renderAdmin(); return; }
    state.adminLoading = true; state.adminError = ""; renderAdmin();
    try {
      const data = await api("/api/admin/telemetry", undefined, { "x-admin-key": key });
      setStoredAdminKey(key); state.adminData = data; state.adminError = "";
      window.SyfourViewsExamsProgress?.loadAdminRootLab?.(key, ctx, { force: true });
    } catch (err) {
      state.adminData = null;
      state.adminRootLab = null;
      if (err.status === 401 || err.status === 403) { setStoredAdminKey(""); state.adminError = "Invalid admin passcode. Please try again."; }
      else state.adminError = `Failed to load telemetry: ${err.message}`;
    } finally { state.adminLoading = false; renderAdmin(); }
  }

  function renderAdminTable(rows, columns, emptyMsg) {
    if (!Array.isArray(rows) || rows.length === 0) return `<div class="coach-callout" style="color:var(--muted);">${esc(emptyMsg)}</div>`;
    return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((r, idx) => `<tr>${columns.map((c) => `<td>${c.render ? c.render(r[c.key], r, idx) : esc(c.format ? c.format(r[c.key], r) : (r[c.key] ?? "—"))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function closeAdminBugDetail() {
    document.getElementById("adminBugDetailModal")?.classList.add("hidden");
  }

  function openAdminBugDetail(row) {
    const modal = document.getElementById("adminBugDetailModal");
    const body = document.getElementById("adminBugDetailBody");
    const kicker = document.getElementById("adminBugDetailKicker");
    const title = document.getElementById("adminBugDetailTitle");
    if (!modal || !body || !row) return;
    const p = row.payload || {};
    const fr = p.flightRecorder || {};
    const shotUrl = p.screenshotUrl || "";
    const env = fr.environment || {};
    const timeline = Array.isArray(fr.timeline) ? fr.timeline : [];
    const apis = Array.isArray(fr.recentApiCalls) ? fr.recentApiCalls : [];
    const errs = Array.isArray(fr.recentErrors) ? fr.recentErrors : [];
    const audioEvs = Array.isArray(fr.audioEvents) ? fr.audioEvents : [];
    const selEls = Array.isArray(p.selectionContext?.elements) ? p.selectionContext.elements : [];
    if (kicker) kicker.textContent = `${p.category || "bug"} · ${row.view || p.view || "unknown"}`;
    if (title) title.textContent = `Report ${p.reportId || ""} · ${row.learner_id || "guest"}`.trim();

    body.innerHTML = `
      <div class="coach-callout"><strong>Note:</strong> ${esc(p.note || "—")}</div>
      ${shotUrl ? `<div><strong style="display:block;margin-bottom:6px;font-size:13px;">Captured Screen Region (${p.screenshotMeta?.width || "?"}×${p.screenshotMeta?.height || "?"}px · ${esc(p.screenshotMeta?.mode || "dom_svg")}):</strong><a href="${esc(shotUrl)}" target="_blank" rel="noopener"><img class="admin-bug-shot-full" src="${esc(shotUrl)}" alt="Bug screenshot" /></a></div>` : ""}
      <div class="bug-context-summary">
        <div class="bug-ctx-kv"><strong>Device / Viewport</strong><span>${esc(row.ua_class || "—")} · ${esc(p.vw || env.vw || "?")}×${esc(p.vh || env.vh || "?")}</span></div>
        <div class="bug-ctx-kv"><strong>Session / Flow</strong><span>${esc(p.entryFlow || fr.entryFlow || "direct")} (${esc(p.flowTrack || fr.flowTrack || "direct")})</span></div>
        <div class="bug-ctx-kv"><strong>Studio / Exam</strong><span>${esc(p.studio || fr.studio || "—")} ${p.exam?.itemType ? `· ${esc(p.exam.itemType)}` : ""}</span></div>
        <div class="bug-ctx-kv"><strong>Audio Engine</strong><span>${esc(fr.audioState ? `${fr.audioState.status || "idle"} (${fr.audioState.clipId || "no clip"})` : "idle")}</span></div>
        <div class="bug-ctx-kv"><strong>Last Toast</strong><span>${esc(p.lastToast || "none")}</span></div>
        <div class="bug-ctx-kv"><strong>Hash / App</strong><span>${esc(p.hash || fr.hash || "—")} · ${esc(p.appVersion || fr.appVersion || "v2")}</span></div>
      </div>
      ${selEls.length ? `<div><strong style="display:block;margin-bottom:6px;font-size:13px;">Selected Box Elements (${selEls.length}):</strong><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Tag</th><th>ID / Class</th><th>Rect</th><th>Text</th></tr></thead><tbody>${selEls.map((el) => `<tr><td>${esc(el.tag)}</td><td>${esc([el.id ? "#" + el.id : "", el.cls].filter(Boolean).join(" ") || "—")}</td><td>${el.rect ? `${el.rect.x},${el.rect.y} (${el.rect.w}×${el.rect.h})` : "—"}</td><td>${esc((el.text || el.aria || "—").slice(0, 60))}</td></tr>`).join("")}</tbody></table></div></div>` : ""}
      <div><strong style="display:block;margin-bottom:6px;font-size:13px;">Pre-Bug Timeline (${timeline.length} events):</strong>${renderAdminTable(timeline.slice(-25).reverse(), [{ key: "t", label: "Time", format: (v) => String(v || "").slice(11, 19) }, { key: "k", label: "Kind" }, { key: "v", label: "View" }, { key: "summary", label: "Action / Summary" }], "No timeline events recorded.")}</div>
      <div class="grid-equal-2">
        <div><strong style="display:block;margin-bottom:6px;font-size:13px;">Recent API Calls (${apis.length}):</strong>${renderAdminTable(apis.slice(-15).reverse(), [{ key: "method", label: "M" }, { key: "path", label: "Path" }, { key: "status", label: "St" }, { key: "ms", label: "ms" }], "No API calls recorded.")}</div>
        <div><strong style="display:block;margin-bottom:6px;font-size:13px;">Recent Errors (${errs.length}) &amp; Audio (${audioEvs.length}):</strong>${renderAdminTable(errs.slice(-12).reverse(), [{ key: "k", label: "Kind" }, { key: "message", label: "Message", format: (v) => String(v || "").slice(0, 80) }, { key: "source", label: "Source" }], "Zero errors before report.")}</div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function renderAdmin() {
    const root = document.getElementById("adminContent");
    if (!root) return;
    const savedKey = getStoredAdminKey();
    if (!state.adminData && savedKey && !state.adminLoading && !state.adminError) { loadAdminTelemetry(savedKey); return; }

    if (!state.adminData) {
      root.innerHTML = `<div class="card" style="max-width:520px;"><h2 class="card-title">Operator Passcode Required</h2><p class="card-sub" style="margin-bottom:12px;">Enter your Syfour Prep Telemetry passcode to view live sessions, conversion funnel, API latency, error logs, and microphone telemetry.</p><form id="adminUnlockForm" class="sync-input-row" autocomplete="off"><input type="password" id="adminKeyInput" class="input-area input-compact" placeholder="Enter admin passcode…" ${state.adminLoading ? "disabled" : ""} /><button type="submit" class="btn btn-primary" id="btnAdminUnlock" ${state.adminLoading ? "disabled" : ""}>${state.adminLoading ? "Checking…" : "Unlock"}</button></form>${state.adminError ? `<div class="modal-status err" style="margin-top:8px;">${esc(state.adminError)}</div>` : ""}</div>`;
      const form = document.getElementById("adminUnlockForm");
      if (form) form.onsubmit = (ev) => { ev.preventDefault(); const val = (document.getElementById("adminKeyInput")?.value || "").trim(); if (val) loadAdminTelemetry(val); };
      return;
    }

    const d = state.adminData, s = d.summary || {};
    const fmtTs = (v) => (v ? String(v).slice(5, 16).replace("T", " ") : "—");
    const fmtFull = (v) => (v ? String(v).slice(0, 16).replace("T", " ") : "—");
    root.innerHTML = `<div class="stack">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
        <span class="chip chip-ok">Unlocked · ${esc(d.appVersion || APP_VERSION)} · ${d.generatedAt ? new Date(d.generatedAt).toLocaleString() : ""}</span>
        <div style="display:flex;gap:8px;"><button type="button" class="btn btn-sm btn-secondary" id="btnAdminRefresh">Refresh Live Data</button><button type="button" class="btn btn-sm btn-ghost" id="btnAdminLock">Lock Dashboard</button></div>
      </div>
      <div class="admin-kpi-grid">
        <div class="admin-kpi-card"><div class="admin-kpi-val">${s.totalLearners ?? 0}</div><div class="admin-kpi-label">Total Learners</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val">${s.authenticatedAccounts ?? 0}</div><div class="admin-kpi-label">Signed-In Accounts</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val">${s.examsStarted ?? 0}</div><div class="admin-kpi-label">Exams Started</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val">${s.examsCompleted ?? 0}</div><div class="admin-kpi-label">Exams Completed</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.testerNotesCount || 0) > 0 ? "var(--blue)" : "var(--ink)"};">${s.testerNotesCount ?? 0}</div><div class="admin-kpi-label">Bug Reports</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.bugSignalsCount || 0) > 0 ? "var(--gold-ink)" : "var(--emerald)"};">${s.bugSignalsCount ?? 0}</div><div class="admin-kpi-label">Auto Bug Signals</div></div>
        <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.activeErrorSignatures || 0) > 0 ? "var(--coral-ink)" : "var(--emerald)"};">${s.activeErrorSignatures ?? 0}</div><div class="admin-kpi-label">Error Signatures</div></div>
      </div>
      <div id="adminRootLabSlot"></div>
      <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Submitted Bug Reports</h2>${renderAdminTable(d.testerFeedback, [{ key: "created_at", label: "Time", format: fmtTs }, { key: "learner_id", label: "Learner" }, { key: "view", label: "View" }, { key: "payload", label: "Category", format: (p) => p?.category || "—" }, { key: "payload", label: "Note", format: (p) => String(p?.note || "—").slice(0, 100) }, { key: "payload", label: "Screenshot", render: (p, _r, idx) => (p?.screenshotUrl ? `<img src="${esc(p.screenshotUrl)}" alt="Bug thumbnail" class="admin-bug-thumb js-bug-inspect" data-bug-idx="${idx}" />` : "—") }, { key: "payload", label: "Context", format: (p) => [p?.exam?.itemType, p?.studio, p?.flightRecorder?.timeline ? `${p.flightRecorder.timeline.length} steps` : "", p?.vw ? `${p.vw}x${p.vh}` : ""].filter(Boolean).join(" · ") || "—" }, { key: "payload", label: "Inspect", render: (_p, _r, idx) => `<button type="button" class="btn btn-sm btn-secondary js-bug-inspect" data-bug-idx="${idx}">Inspect</button>` }, { key: "ua_class", label: "Device" }], "No bug reports submitted yet.")}</div>
      <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Automated Bug-Hunter Signals (Collisions, Overflows, Text Leaks, Stalls, Rage Clicks)</h2>${renderAdminTable(d.bugSignals, [{ key: "created_at", label: "Time", format: fmtTs }, { key: "kind", label: "Signal" }, { key: "view", label: "View" }, { key: "learner_id", label: "Learner" }, { key: "payload", label: "Detail", format: (p) => String(p?.reason || p?.text || p?.message || p?.src || p?.target?.id || p?.target?.text || JSON.stringify(p || {})).slice(0, 95) }, { key: "ua_class", label: "Device" }], "Zero automated bug signals detected!")}</div>
      <div class="grid-equal-2">
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Recording &amp; Acoustic Diagnostics</h2>${renderAdminTable(d.recordingDiagnostics, [{ key: "created_at", label: "Time", format: fmtTs }, { key: "payload", label: "Context", format: (p) => p?.context || "—" }, { key: "payload", label: "Mime", format: (p) => String(p?.mime || "—").split(";")[0] }, { key: "payload", label: "Size / Dur", format: (p) => `${p?.bytes ? Math.round(p.bytes / 1024) + "KB" : "—"} · ${p?.durationSec ?? "—"}s${p?.tooShort ? " (SHORT)" : ""}` }, { key: "payload", label: "Silence / Gaps", format: (p) => p?.silenceRatio != null ? `${Math.round(p.silenceRatio * 100)}% · 3s:${p.cutoffGaps ?? 0} · max:${p.maxPauseSec ?? 0}s` : "—" }, { key: "ua_class", label: "Device" }], "No microphone recordings logged yet.")}</div>
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Per-Item Exam Outcomes</h2>${renderAdminTable(d.examOutcomes, [{ key: "created_at", label: "Time", format: fmtTs }, { key: "payload", label: "Type", format: (p) => p?.itemType || "—" }, { key: "payload", label: "Mode", format: (p) => `${p?.responseMode || "—"} (${p?.mode || "—"})` }, { key: "payload", label: "Score", format: (p) => p?.score != null ? `${p.score}/${p.maxScore}` : "—" }, { key: "payload", label: "Time / Lat", format: (p) => `${p?.timeOnItemMs ? Math.round(p.timeOnItemMs / 1000) + "s" : "—"} · ${p?.latencyMs ?? "—"}ms` }], "No per-item exam outcomes logged yet.")}</div>
      </div>
      <div class="grid-equal-2">
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Active Learner Profiles</h2>${renderAdminTable(d.profiles, [{ key: "learner_id", label: "Learner ID" }, { key: "display_name", label: "Name" }, { key: "auth_email", label: "Email" }, { key: "target_preset", label: "Preset" }, { key: "updated_at", label: "Updated", format: fmtFull }], "No learner profiles recorded yet.")}</div>
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Recent Mock Exams</h2>${renderAdminTable(d.recentExams, [{ key: "id", label: "Exam ID" }, { key: "learner_id", label: "Learner" }, { key: "mode", label: "Mode" }, { key: "status", label: "Status" }, { key: "finished_at", label: "Finished", format: (v) => (v ? fmtFull(v) : "In Progress") }], "No mock exams recorded yet.")}</div>
      </div>
      <div class="grid-equal-2">
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Daily Conversion Funnel (NPT)</h2>${renderAdminTable(d.funnel, [{ key: "day_npt", label: "Day (NPT)" }, { key: "sessions", label: "Sessions" }, { key: "opened_learn", label: "Learn" }, { key: "did_learn_check", label: "Drill Check" }, { key: "started_exam", label: "Exam Start" }, { key: "completed_exam", label: "Exam Done" }, { key: "sessions_with_errors", label: "Err Sess" }], "No funnel rows yet.")}</div>
        <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Microphone &amp; Audio Telemetry</h2>${renderAdminTable(d.micStats, [{ key: "ua_class", label: "Device / Browser" }, { key: "requests", label: "Prompts" }, { key: "granted", label: "Granted" }, { key: "denied", label: "Denied" }, { key: "no_device", label: "No Mic" }, { key: "p50_prompt_ms", label: "p50 (ms)" }], "No microphone diagnostics recorded yet.")}</div>
      </div>
      <div class="card"><h2 class="card-title" style="margin-bottom:10px;">API Route Latency &amp; Error Rates</h2>${renderAdminTable(d.apiRoutes, [{ key: "source", label: "Src" }, { key: "method", label: "Method" }, { key: "route", label: "Route" }, { key: "requests", label: "Requests" }, { key: "errors", label: "Errors" }, { key: "error_pct", label: "Err %" }, { key: "p50_ms", label: "p50 (ms)" }, { key: "p95_ms", label: "p95 (ms)" }], "No API telemetry rows yet.")}</div>
      <div class="card"><h2 class="card-title" style="margin-bottom:10px;">Recent Client &amp; Server Errors</h2>${renderAdminTable(d.errors, [{ key: "source", label: "Src" }, { key: "kind", label: "Kind" }, { key: "signature", label: "Signature", format: (v) => String(v || "").slice(0, 95) }, { key: "occurrences", label: "Hits" }, { key: "last_ua_class", label: "Device" }], "Zero errors logged!")}</div>
    </div>`;
    const rootLabSlot = document.getElementById("adminRootLabSlot");
    if (rootLabSlot) {
      window.SyfourViewsExamsProgress?.renderAdminRootLab?.(rootLabSlot, ctx, { adminKey: savedKey });
    }
    root.querySelectorAll(".js-bug-inspect").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-bug-idx"));
        if (Array.isArray(d.testerFeedback) && d.testerFeedback[idx]) openAdminBugDetail(d.testerFeedback[idx]);
      });
    });
    document.getElementById("btnCloseAdminBugModal")?.addEventListener("click", closeAdminBugDetail);
    document.getElementById("adminBugDetailModal")?.addEventListener("click", (ev) => { if (ev.target?.id === "adminBugDetailModal") closeAdminBugDetail(); });
    document.getElementById("btnAdminRefresh")?.addEventListener("click", () => loadAdminTelemetry(getStoredAdminKey()));
    document.getElementById("btnAdminLock")?.addEventListener("click", () => {
      setStoredAdminKey("");
      state.adminData = null;
      state.adminError = "";
      state.adminRootLab = null;
      state.adminRootLabError = "";
      state.adminRootLabLoading = false;
      renderAdmin();
    });
  }

  // ---------- Global Shell Wiring & Keyboard Shortcuts ----------
  function wireShellNavigation() {
    document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.view || btn.dataset.nav || "home";
        if (target === "learn") openLearnHub();
        else setView(target);
      });
    });
    document.getElementById("btnOpenProfile")?.addEventListener("click", () => setView("profile"));
    document.getElementById("btnMobileProfile")?.addEventListener("click", () => setView("profile"));
  }

  const isEditableEl = (el) => !!el && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el.tagName === "INPUT" && !["checkbox", "radio", "button"].includes(el.type)) || Boolean(el.isContentEditable));
  const isElVisible = (id) => { const el = document.getElementById(id); return Boolean(el && !el.classList.contains("hidden")); };

  function wireGlobalKeyboardShortcuts() {
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (isElVisible("bugSnipOverlay")) { ev.preventDefault(); document.getElementById("btnSnipCancel")?.click(); return; }
        if (isElVisible("adminBugDetailModal")) { ev.preventDefault(); closeAdminBugDetail(); return; }
        if (isElVisible("bugReportModal")) { ev.preventDefault(); closeBugModal(); return; }
        if (isElVisible("authModal")) { ev.preventDefault(); window.SyfourViewsHomeProfile?.closeAuthModal?.(true); return; }
        if (isElVisible("guideDrawer")) { ev.preventDefault(); window.SyfourViewsHomeProfile?.closeGuideDrawer?.(); return; }
        return;
      }
      if (ev.defaultPrevented) return;
      const examOpen = Boolean(window.SyfourViewsExamsProgress?.isExamOpen?.());
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && examOpen) {
        const nextBtn = document.getElementById("btnExamNext") || document.getElementById("btnBeginExamFromHwCheck");
        if (nextBtn && !nextBtn.disabled) { ev.preventDefault(); nextBtn.click(); }
        return;
      }
      if ((ev.key === " " || ev.code === "Space") && !ev.repeat && !isEditableEl(ev.target)) {
        if (ev.target?.closest?.("button, a, summary, [role=switch], [role=button], [role=tab]")) return;
        if (isElVisible("authModal") || isElVisible("guideDrawer") || isElVisible("bugReportModal") || document.querySelector(".confirm-backdrop")) return;
        let rec = null;
        if (examOpen) rec = document.getElementById("btnExamMicAction") || document.getElementById("btnHwRecord3s");
        else if (state.view === "learn") rec = document.getElementById("btnRaRecord") || document.querySelector("#view-learn .recorder .mic-fab");
        else if (state.view === "progress" && state.progressTab === "mistakes") rec = document.getElementById("btnDrillMicRecord");
        if (rec && !rec.disabled) { ev.preventDefault(); rec.click(); }
      }
    });
  }

  function wireHistoryListeners() {
    window.addEventListener("popstate", () => {
      if (window.SyfourViewsExamsProgress?.isExamOpen?.()) return;
      if (isElVisible("bugReportModal")) { closeBugModal(); return; }
      if (isElVisible("authModal")) { window.SyfourViewsHomeProfile?.closeAuthModal?.(true); return; }
      if (isElVisible("guideDrawer")) { window.SyfourViewsHomeProfile?.closeGuideDrawer?.(); return; }
      try { window.SyfourAudioEngine?.releaseAllTransientAudio?.(); } catch {}
      applyHashRoute();
    });
    window.addEventListener("hashchange", () => {
      if (window.SyfourViewsExamsProgress?.isExamOpen?.()) return;
      try { window.SyfourAudioEngine?.releaseAllTransientAudio?.(); } catch {}
      applyHashRoute();
    });
  }

  // ---------- Entry Flow Capture & App Boot ----------
  function captureEntryFlow() {
    const parsed = window.SyfourViewsHomeProfile?.parseEntryFlow?.(location.search, location.hash) || null;
    if (parsed && parsed.flow) {
      state.entryFlow = parsed;
      state.entryMode = "ad";
      if (parsed.flow === "bundle") state.guestExploreOrigin = "home";
      try { sessionStorage.setItem(ENTRY_META_STORAGE_KEY, JSON.stringify(parsed)); } catch {}
    } else {
      try {
        const restored = JSON.parse(sessionStorage.getItem(ENTRY_META_STORAGE_KEY) || "null");
        if (restored?.flow) state.entryFlow = restored;
      } catch {}
    }
    if (parsed?.accent && VALID_ACCENTS.includes(parsed.accent)) {
      state.accent = state.raAccent = state.wfdAccent = parsed.accent;
      try { localStorage.setItem(ACCENT_STORAGE_KEY, parsed.accent); } catch {}
    }
    return parsed || { flow: null, utm: {}, accent: null, target: null, item: null, oauthCode: null, oauthError: null };
  }

  async function resolveInitialRoute(parsedEntry, oauthResult) {
    if (oauthResult?.handled && oauthResult.ok) return;
    const rawHash = location.hash || "";
    const cleanHash = rawHash.replace(/^#\/?/, "").split("?")[0].trim();
    if (cleanHash && cleanHash !== "home") { applyHashRoute(rawHash); return; }

    const flow = parsedEntry?.flow;
    if (flow) {
      if (flow === "bundle") { setView("home", { replace: true }); return; }
      if (flow === "express-mock") { setView("home", { replace: true }); startExamFlow({ mode: "quick_express_mock", includePersonalIntro: false }); return; }
      state.guestExploreOrigin = "home";
      openSession(normalizeSessionTarget(flow), { replace: true, fromHome: true });
      return;
    }

    const d = state.dashboard;
    const isFresh = Boolean(d && d.onboardingCompleted === false && !d.onboardingCompletedAt && !d.hasRealHistory && !(d.history?.length) && !(d.uniqueItemsPracticed > 0));
    let prompted = false;
    try { prompted = localStorage.getItem(ONBOARDING_PROMPT_KEY) === "1"; } catch {}
    if (!cleanHash && isFresh && !prompted) {
      try { localStorage.setItem(ONBOARDING_PROMPT_KEY, "1"); } catch {}
      setView("onboarding", { replace: true });
      return;
    }

    applyHashRoute(rawHash || "#/home");
    if (!location.hash) syncHash(true);
  }

  async function boot() {
    const parsedEntry = captureEntryFlow();
    configureAudioEngine();
    wireShellNavigation();
    wireBugModal();
    wireGlobalKeyboardShortcuts();
    wireHistoryListeners();
    window.SyfourViewsHomeProfile?.bindAuthModal?.(ctx);
    window.SyfourViewsExamsProgress?.bindExamRunner?.(ctx);
    syncShellChrome();

    try {
      if (parsedEntry && (parsedEntry.flow || parsedEntry.target || parsedEntry.accent)) {
        const patch = {};
        if (parsedEntry.flow) patch.acquisitionFlow = parsedEntry.flow;
        if (parsedEntry.utm && Object.values(parsedEntry.utm).some(Boolean)) patch.acquisitionUtm = parsedEntry.utm;
        if (parsedEntry.target) patch.targetPreset = parsedEntry.target;
        if (parsedEntry.accent) patch.preferredAccent = parsedEntry.accent;
        if (Object.keys(patch).length > 0) {
          const p = api("/api/student/profile", Object.assign({ learnerId: LEARNER_ID }, patch)).catch(() => {});
          if (parsedEntry.target) await p;
        }
      }
      await refreshDashboard();
    } catch {
      toast("Couldn't reach the server. Check your connection and reload.", "err");
    }

    let oauthResult = { handled: false };
    if ((parsedEntry.oauthCode || parsedEntry.oauthError || /access_token=/i.test(location.hash || "")) && window.SyfourViewsHomeProfile?.handleOAuthCallback) {
      oauthResult = await window.SyfourViewsHomeProfile.handleOAuthCallback(ctx, location.search).catch(() => ({ handled: false }));
    }

    await resolveInitialRoute(parsedEntry, oauthResult);
    setTimeout(() => { ensureLearnCatalog().catch(() => {}); }, 800);
  }

  const appHandle = {
    version: APP_VERSION,
    state,
    ctx,
    refreshDashboard,
    loadDashboard: refreshDashboard,
    getDashboard: () => state.dashboard,
    renderCurrentView,
    openSession,
    openLearnSession: openSession,
    openLearnHub,
    applyHashRoute,
    setView
  };
  window.SyfourPteApp = appHandle;
  window.PteApp = appHandle;
  boot();
})();

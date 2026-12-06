/* Syfour Prep — PTE Academic (v2): Home, Ad-Link Entry Flows, PKCE OAuth & OTP Auth,
 * Knowledge Guide Slide-Over Drawer, 5-Step Onboarding, and Dedicated Profile & Settings.
 *
 * Self-contained classic browser <script> exposing `window.SyfourViewsHomeProfile`.
 * Aligned 100% with index.html, styles.css, and window.SyfourAudioEngine.
 */
(function (global) {
  "use strict";

  var AUTH_STORAGE_KEY = "syfour_pte_auth_session";
  var LEARNER_STORAGE_KEY = "syfour_pte_learner_id";
  var PKCE_STORAGE_KEY = "syfour_pte_pkce_state";
  var SOFT_SIGNUP_SESSION_KEY = "syfour_pte_soft_signup_shown";
  var SOFT_SIGNUP_DISMISS_KEY = "syfour_pte_soft_signup_dismissed_at";
  var ENTRY_FLOW_SESSION_KEY = "syfour_pte_entry_flow";
  var ONBOARDING_DRAFT_KEY = "syfour_pte_onboarding_draft";
  var NEPALI_STORAGE_KEY = "syfour_pte_nepali_coach";
  var ACCENT_STORAGE_KEY = "syfour_pte_preferred_accent";
  var REMINDERS_STORAGE_KEY = "syfour_pte_smart_reminders";
  var SOFT_SIGNUP_COOLDOWN_MS = 24 * 60 * 60 * 1000;

  var _lastCtx = null;
  var _refreshInFlight = null;
  var _guideReturnFocus = null;
  var _authReturnFocus = null;
  var _guidePreviewTimer = null;
  var _guideAudioStatus = "idle"; // "idle" | "playing" | "paused"
  var _guideGuidesOn = true;
  var _guideActiveWordIdx = -1;
  var _guideSelectedWordIdx = -1;
  var _authPendingOtpEmail = "";
  var _authPendingName = "";
  var _authResendTimer = null;
  var _authResendLeft = 0;
  var _authModalBound = false;
  var _guideDrawerBound = false;
  var _audioConfigured = false;
  var _profileMicCheck = {
    status: "idle", // "idle" | "recording" | "done" | "error"
    elapsedSec: 0,
    level: 0,
    speakerOk: false,
    recording: null,
    errorMsg: ""
  };
  var _profileDraft = null;
  var _profileDraftLearner = null;
  var _onboardingStep = 1;
  var _onboardingDraft = null;
  var _lockInReturnFocus = null;
  var _lockInModalBound = false;
  var _lockInState = {
    queue: [],
    activeCheck: null,
    shownAtMs: 0,
    attemptId: "",
    selectedChoiceId: null,
    selectedConfidence: null,
    submitting: false,
    result: null,
    submittedAny: false,
    completedCount: 0,
    xpEarnedSession: 0
  };

  function ensureRootUiStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById("syfourPteRootHomeStyles")) return;
    var style = document.createElement("style");
    style.id = "syfourPteRootHomeStyles";
    style.textContent =
      ".pte-lockin-card{position:relative;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:20px 22px;margin-bottom:20px;border-radius:var(--radius-xl,24px);border:2px solid #fcd34d;background:linear-gradient(135deg,#fffbeb 0%,#f0f9ff 56%,#ecfdf5 100%);box-shadow:0 5px 0 #fde68a,0 14px 30px rgba(245,158,11,0.13);}" +
      ".pte-lockin-copy{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:6px;}" +
      ".pte-lockin-badges{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:2px;}" +
      ".pte-lockin-title{margin:0;font-family:var(--font-display);font-size:19px;font-weight:800;color:var(--ink,#142038);line-height:1.25;}" +
      ".pte-lockin-sub{margin:0;font-size:13.5px;color:var(--ink-soft,#2b3b58);line-height:1.5;max-width:62ch;}" +
      ".pte-lockin-actions{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex-shrink:0;}" +
      ".pte-lockin-backdrop{z-index:92;}" +
      ".pte-lockin-modal{overflow-y:auto;}" +
      ".pte-lockin-meta{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-bottom:8px;}" +
      ".pte-lockin-prompt{padding:15px 17px;border-radius:16px;background:var(--surface-tint,#f8fbff);border:2px solid var(--line,#e2ebfa);font-size:15.5px;line-height:1.6;color:var(--ink,#142038);font-weight:500;margin-bottom:14px;}" +
      ".pte-lockin-options{display:flex;flex-direction:column;gap:9px;margin-bottom:14px;}" +
      ".pte-lockin-option{width:100%;display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:14px;border:2px solid var(--line,#e2ebfa);background:var(--surface,#ffffff);text-align:left;transition:border-color 130ms ease,background 130ms ease,transform 110ms ease,box-shadow 130ms ease;}" +
      ".pte-lockin-option:hover:not(:disabled){border-color:#93c5fd;background:var(--surface-tint,#f8fbff);transform:translateY(-1px);}" +
      ".pte-lockin-option.selected{border-color:var(--blue,#2563eb);background:var(--blue-soft,#e0eeff);box-shadow:0 3px 0 #93c5fd;}" +
      ".pte-lockin-option.is-correct{border-color:var(--emerald,#10b981);background:var(--emerald-soft,#d1fae5);box-shadow:0 3px 0 #6ee7b7;}" +
      ".pte-lockin-option.is-wrong{border-color:var(--coral,#f43f5e);background:var(--coral-soft,#fff1f5);box-shadow:0 3px 0 #fecdd3;}" +
      ".pte-lockin-opt-key{width:28px;height:28px;border-radius:9px;background:var(--fill,#eef4ff);border:1.5px solid var(--border,#cbd8f0);display:grid;place-items:center;font-family:var(--font-display);font-size:12.5px;font-weight:800;color:var(--ink,#142038);flex-shrink:0;}" +
      ".pte-lockin-option.selected .pte-lockin-opt-key{background:var(--blue,#2563eb);border-color:var(--blue-hover,#1d4ed8);color:#ffffff;}" +
      ".pte-lockin-option.is-correct .pte-lockin-opt-key{background:var(--emerald,#10b981);border-color:var(--emerald-dark,#059669);color:#ffffff;}" +
      ".pte-lockin-option.is-wrong .pte-lockin-opt-key{background:var(--coral,#f43f5e);border-color:var(--coral-dark,#e11d48);color:#ffffff;}" +
      ".pte-lockin-opt-text{font-size:14px;line-height:1.48;color:var(--ink,#142038);font-weight:500;}" +
      ".pte-certainty-box{padding:11px 13px;border-radius:14px;background:var(--fill,#eef4ff);border:1.5px solid var(--line,#e2ebfa);margin-bottom:14px;}" +
      ".pte-certainty-label{font-family:var(--font-display);font-size:12px;font-weight:800;color:var(--ink-soft,#2b3b58);margin-bottom:8px;}" +
      ".pte-certainty-row{display:flex;flex-wrap:wrap;gap:8px;}" +
      ".pte-certainty-chip{min-height:34px;padding:6px 13px;border-radius:999px;border:1.5px solid var(--border,#cbd8f0);background:#ffffff;font-family:var(--font-display);font-size:12.5px;font-weight:700;color:var(--ink-soft,#2b3b58);transition:all 120ms ease;}" +
      ".pte-certainty-chip:hover:not(:disabled){border-color:#93c5fd;color:var(--blue-hover,#1d4ed8);}" +
      ".pte-certainty-chip.selected{border-color:var(--violet,#7c3aed);background:var(--violet-soft,#f3eeff);color:var(--violet-ink,#6d28d9);box-shadow:0 2px 0 #ddd6fe;}" +
      ".pte-lockin-feedback{padding:14px 16px;border-radius:16px;border:2px solid var(--emerald-line,#6ee7b7);background:var(--emerald-soft,#d1fae5);margin-bottom:14px;}" +
      ".pte-lockin-feedback.is-trap{border-color:var(--coral-line,#fecdd3);background:var(--coral-soft,#fff1f5);}" +
      ".pte-lockin-fb-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;}" +
      ".pte-lockin-fb-title{font-family:var(--font-display);font-size:15.5px;font-weight:800;color:var(--ink,#142038);}" +
      ".pte-lockin-fb-body{font-size:13.5px;line-height:1.52;color:var(--ink-soft,#2b3b58);margin:0;}" +
      ".pte-lockin-trap-note{margin-top:8px;padding:8px 11px;border-radius:10px;background:rgba(255,255,255,0.78);border:1px solid rgba(190,18,60,0.22);font-size:12.5px;font-weight:700;color:var(--coral-ink,#be123c);}" +
      ".pte-why-next{display:inline-flex;align-items:center;gap:5px;margin-top:6px;padding:3px 10px;border-radius:999px;background:var(--violet-soft,#f3eeff);border:1px solid var(--violet-line,#ddd6fe);color:var(--violet-ink,#6d28d9);font-family:var(--font-display);font-size:11.5px;font-weight:700;line-height:1.35;max-width:100%;}" +
      ".pte-solid-pill{background:var(--emerald-soft,#d1fae5);color:var(--emerald-ink,#047857);border:1.5px solid var(--emerald-line,#6ee7b7);}" +
      ".pte-next-moves-sub{margin-top:14px;padding-top:14px;border-top:1.5px dashed var(--line,#e2ebfa);}" +
      ".pte-next-moves-heading{font-family:var(--font-display);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--muted,#52627d);margin-bottom:8px;}" +
      ".pte-consent-card{background:linear-gradient(135deg,#f0fdfa 0%,#eff6ff 100%) !important;border-color:#99f6e4 !important;}" +
      "@media (min-width:721px){.pte-lockin-modal{max-width:580px;max-height:92vh;}}" +
      "@media (max-width:720px){.pte-lockin-card{padding:17px 16px;}.pte-lockin-actions{width:100%;align-items:stretch;}.pte-lockin-actions .btn{width:100%;}}";
    document.head.appendChild(style);
  }

  // -------------------------------------------------------------------------
  // 0. Host Context & Audio Engine Configuration Helpers
  // -------------------------------------------------------------------------

  function rememberCtx(ctx) {
    if (ctx && typeof ctx === "object") _lastCtx = ctx;
    return ctx || _lastCtx || {};
  }

  function ensureAudioEngineConfigured(ctx) {
    var eng = global.SyfourAudioEngine;
    if (!eng || typeof eng.configure !== "function") return null;
    if (!_audioConfigured) {
      var c = rememberCtx(ctx);
      var audioBase = (global.SYFOUR_PTE_CONFIG && global.SYFOUR_PTE_CONFIG.audioBase) || "/assets/audio";
      eng.configure({
        audioBase: audioBase,
        manifestUrl: audioBase.replace(/\/+$/, "") + "/manifest.json",
        learnerId: getLearnerId(c)
      });
      _audioConfigured = true;
    }
    return eng;
  }

  function escHtml(s) {
    if (_lastCtx && typeof _lastCtx.esc === "function") return _lastCtx.esc(s);
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var FALLBACK_ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M19 11a7 7 0 0 1-14 0"/><path d="M12 18v3"/>',
    micOff: '<path d="M3 3l18 18"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 10.4 6.1"/><path d="M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    sparkle: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    redo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'
  };

  function iconSvg(ctx, name, cls) {
    if (ctx && typeof ctx.icon === "function") return ctx.icon(name, cls);
    if (_lastCtx && typeof _lastCtx.icon === "function") return _lastCtx.icon(name, cls);
    return '<svg class="' + (cls || "ico") + '" viewBox="0 0 24 24" aria-hidden="true">' + (FALLBACK_ICONS[name] || "") + "</svg>";
  }

  function showToast(ctx, msg, tone) {
    var c = rememberCtx(ctx);
    if (typeof c.toast === "function") {
      c.toast(msg, tone || "info");
      return;
    }
    if (typeof document === "undefined") return;
    var host = document.getElementById("toastHost") || document.body;
    var el = document.getElementById("appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "toast";
      el.setAttribute("role", "status");
      host.appendChild(el);
    }
    el.className = "toast toast-" + (tone || "info") + " show";
    el.innerHTML = iconSvg(c, tone === "err" ? "alert" : tone === "ok" ? "check" : "info") + "<span>" + escHtml(msg) + "</span>";
    setTimeout(function () {
      if (el) el.classList.remove("show");
    }, 3400);
  }

  async function callApi(ctx, path, body, extraHeaders) {
    var c = rememberCtx(ctx);
    if (typeof c.api === "function") return c.api(path, body, extraHeaders);
    var base = ((global.SYFOUR_PTE_CONFIG && global.SYFOUR_PTE_CONFIG.apiBase) || "").replace(/\/+$/, "");
    var target = /^https?:\/\//i.test(path) ? path : base + path;
    var headers = Object.assign({}, extraHeaders || {});
    var tok = c.state && c.state.auth && c.state.auth.accessToken;
    if (tok && !headers.Authorization) headers.Authorization = "Bearer " + tok;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    var res = await fetch(
      target,
      body !== undefined
        ? { method: "POST", headers: headers, body: JSON.stringify(body) }
        : { cache: "no-store", headers: headers }
    );
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var err = new Error(data.message || data.error || "Request failed (" + res.status + ")");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function getLearnerId(ctx) {
    var c = rememberCtx(ctx);
    if (typeof c.getLearnerId === "function") return c.getLearnerId();
    if (c.state && c.state.dashboard && c.state.dashboard.learnerId) return c.state.dashboard.learnerId;
    if (c.state && c.state.learnerId) return c.state.learnerId;
    try {
      var saved = global.localStorage.getItem(LEARNER_STORAGE_KEY);
      if (saved && /^[a-z0-9_-]{2,48}$/i.test(saved)) return saved;
    } catch (_e) {}
    return "student_local";
  }

  function setLearnerId(ctx, nextId) {
    var c = rememberCtx(ctx);
    if (typeof c.setLearnerId === "function") {
      c.setLearnerId(nextId);
    } else if (c.state) {
      c.state.learnerId = nextId;
    }
    try {
      global.localStorage.setItem(LEARNER_STORAGE_KEY, nextId);
    } catch (_e) {}
  }

  function loadStoredAuth() {
    try {
      var raw = global.localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.accessToken === "string" && parsed.accessToken.length > 10) return parsed;
    } catch (_e) {}
    return null;
  }

  function saveAuthSession(ctx, sess) {
    var c = rememberCtx(ctx);
    if (c.state) c.state.auth = sess || null;
    try {
      if (sess) global.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sess));
      else global.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (_e) {}
  }

  function getAuthConfig(ctx) {
    var c = rememberCtx(ctx);
    if (typeof c.getAuthConfig === "function") {
      var fromHost = c.getAuthConfig();
      if (fromHost && fromHost.supabaseUrl) {
        return {
          enabled: fromHost.enabled !== false,
          supabaseUrl: String(fromHost.supabaseUrl).replace(/\/+$/, ""),
          supabaseAnonKey: String(fromHost.supabaseAnonKey || "").trim()
        };
      }
    }
    var a = c.state && c.state.config && c.state.config.auth;
    if (a && a.enabled && a.supabaseUrl && a.supabaseAnonKey) {
      return {
        enabled: true,
        supabaseUrl: String(a.supabaseUrl).replace(/\/+$/, ""),
        supabaseAnonKey: String(a.supabaseAnonKey).trim()
      };
    }
    return null;
  }

  function toggleViewDom(viewName) {
    if (typeof document === "undefined") return;
    document.querySelectorAll(".view-section").forEach(function (sec) {
      var on = sec.id === "view-" + viewName;
      sec.classList.toggle("hidden", !on);
      sec.classList.toggle("active", on);
    });
  }

  function navigateTo(ctx, view, opts) {
    var c = rememberCtx(ctx);
    if (view === "profile" && opts && opts.focus && c.state) {
      c.state.profileFocusSection = opts.focus;
    }
    if (typeof c.navigate === "function") {
      c.navigate(view, opts);
      return;
    }
    if (typeof c.setView === "function") {
      c.setView(view, opts);
      return;
    }
    toggleViewDom(view);
    if (view === "home") renderHome(null, c);
    else if (view === "profile") renderProfile(null, c);
    else if (view === "onboarding") renderOnboarding(null, c);
    try {
      global.location.hash = "#/" + view;
    } catch (_e) {}
  }

  function launchSession(ctx, sessionId, opts) {
    var c = rememberCtx(ctx);
    if (typeof c.openSession === "function") {
      c.openSession(sessionId, opts);
      return;
    }
    var studioMap = {
      "read-aloud": "pronunciation",
      "repeat-sentence": "pronunciation",
      "answer-short-question": "pronunciation",
      "describe-image": "image-lecture",
      "retell-lecture": "image-lecture",
      "summarize-group-discussion": "frameworks",
      "respond-to-situation": "frameworks",
      "write-from-dictation": "listening-writing",
      "summarize-spoken-text": "listening-writing",
      "fill-in-blanks": "reading-writing",
      "reorder-paragraphs": "reading-writing",
      "summarize-written-text": "reading-writing",
      "write-essay": "reading-writing"
    };
    if (typeof c.goStudio === "function") {
      c.goStudio(studioMap[sessionId] || "pronunciation");
      return;
    }
    navigateTo(c, "learn", Object.assign({ sessionId: sessionId }, opts || {}));
  }

  function launchExam(ctx, opts) {
    var c = rememberCtx(ctx);
    if (typeof c.startExamFlow === "function") return c.startExamFlow(opts);
    if (typeof c.startNewExam === "function") return c.startNewExam(opts);
    navigateTo(c, "exams", opts);
    return Promise.resolve();
  }

  async function refreshDash(ctx) {
    var c = rememberCtx(ctx);
    if (typeof c.refreshDashboard === "function") return c.refreshDashboard();
    return null;
  }

  async function setBusy(btn, busyLabel, fn) {
    if (!btn) return fn();
    var prevHtml = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add("is-busy");
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>' + escHtml(busyLabel) + "</span>";
    try {
      return await fn();
    } finally {
      if (btn.isConnected) {
        btn.disabled = false;
        btn.classList.remove("is-busy");
        btn.innerHTML = prevHtml;
      }
    }
  }

  function isGuestUser(ctx) {
    var c = rememberCtx(ctx);
    var d = c.state && c.state.dashboard;
    if (c.state && c.state.auth && c.state.auth.accessToken) return false;
    if (d && d.isAuthenticated) return false;
    return true;
  }

  function looksAutoHandle(name) {
    if (!name) return true;
    var s = String(name).trim();
    return !s || /^student[_-]?[a-z0-9]{0,12}$/i.test(s) || /^student$/i.test(s) || /^guest$/i.test(s);
  }

  function fmtDateShort(ymd) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(String(ymd))) return String(ymd || "");
    try {
      var dt = new Date(String(ymd).slice(0, 10) + "T12:00:00Z");
      return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    } catch (_e) {
      return String(ymd).slice(0, 10);
    }
  }

  function addDaysYmd(days) {
    var d = new Date(Date.now() + Math.round(days) * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function todayYmd() {
    return new Date().toISOString().slice(0, 10);
  }

  function greetingText() {
    var h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }

  var LEGACY_DATE_RE = new RegExp("Post-(?:Aug(?:ust)?-?(?:7-)?)?20" + "25", "gi");

  function cleanNoLegacyDates(txt) {
    return String(txt || "").replace(LEGACY_DATE_RE, "PTE Academic");
  }

  // -------------------------------------------------------------------------
  // 1. 2-Track Ad-Link & Query Param Parser
  // -------------------------------------------------------------------------

  var FLOW_ALIASES = {
    "bundle": "bundle",
    "full": "bundle",
    "explore": "bundle",
    "read-aloud": "read-aloud",
    "read_aloud": "read-aloud",
    "pronunciation": "read-aloud",
    "describe-image": "describe-image",
    "describe_image": "describe-image",
    "express-mock": "express-mock",
    "express_mock": "express-mock",
    "quick-mock": "express-mock",
    "mock": "express-mock",
    "writing-check": "writing-check",
    "writing_check": "writing-check",
    "writing-coach": "writing-check",
    "write-essay": "writing-check",
    "essay": "writing-check",
    "wfd": "wfd",
    "write-from-dictation": "wfd",
    "write_from_dictation": "wfd",
    "dictation": "wfd",
    "repeat-sentence": "repeat-sentence",
    "repeat_sentence": "repeat-sentence",
    "asq": "asq",
    "answer-short-question": "asq",
    "reading": "reading",
    "fill-in-blanks": "reading",
    "fib": "reading"
  };

  var TARGET_ALIASES = {
    "au_student_500": "au_student_500",
    "student_500": "au_student_500",
    "student500": "au_student_500",
    "student": "au_student_500",
    "500": "au_student_500",
    "au_competent": "au_competent",
    "competent": "au_competent",
    "50": "au_competent",
    "au_proficient": "au_proficient",
    "proficient": "au_proficient",
    "pr10": "au_proficient",
    "10": "au_proficient",
    "65": "au_proficient",
    "au_superior": "au_superior",
    "superior": "au_superior",
    "pr20": "au_superior",
    "20": "au_superior",
    "79": "au_superior",
    "global_65": "global_65",
    "global_79": "global_79",
    "uniform_50": "uniform_50",
    "uniform_65": "global_65",
    "uniform_79": "global_79",
    "custom": "custom"
  };

  function normalizeAccentParam(raw) {
    if (!raw) return null;
    var s = String(raw).trim().toLowerCase();
    if (s === "en-au" || s === "au" || s === "australian" || s === "australia") return "en-AU";
    if (s === "en-gb" || s === "gb" || s === "uk" || s === "british") return "en-GB";
    if (s === "en-us" || s === "us" || s === "ca" || s === "american" || s === "canada") return "en-US";
    if (s === "en-in" || s === "in" || s === "np" || s === "nepal" || s === "india" || s === "south-asian") return "en-IN";
    return null;
  }

  /**
   * Parses ad-link query parameters and OAuth callback params without mutating history.
   */
  function parseEntryFlow(locSearch, locHash) {
    var searchStr = locSearch !== undefined ? String(locSearch || "") : (typeof global.location !== "undefined" ? global.location.search : "");
    var hashStr = locHash !== undefined ? String(locHash || "") : (typeof global.location !== "undefined" ? global.location.hash : "");

    var sp = new URLSearchParams(searchStr.replace(/^\?/, ""));
    var hp = new URLSearchParams("");
    var hashQueryIdx = hashStr.indexOf("?");
    if (hashQueryIdx >= 0) {
      hp = new URLSearchParams(hashStr.slice(hashQueryIdx + 1));
    } else if (/^#(?:code|error|error_description|access_token)=/i.test(hashStr) || hashStr.indexOf("error_description=") >= 0) {
      hp = new URLSearchParams(hashStr.replace(/^#/, ""));
    }

    var pick = function (key) {
      var v = sp.get(key);
      if (v != null && String(v).trim() !== "") return String(v).trim();
      var hv = hp.get(key);
      if (hv != null && String(hv).trim() !== "") return String(hv).trim();
      return null;
    };

    var rawFlow = pick("flow");
    var flow = null;
    if (rawFlow) {
      var lowFlow = rawFlow.toLowerCase();
      flow = FLOW_ALIASES[lowFlow] || (/^[a-z0-9_-]{2,40}$/.test(lowFlow) ? lowFlow : null);
    }

    var rawTarget = pick("target");
    var target = null;
    if (rawTarget) {
      var lowTarget = rawTarget.toLowerCase();
      target = TARGET_ALIASES[lowTarget] || (/^[a-z0-9_-]{2,32}$/.test(lowTarget) ? lowTarget : null);
    }

    var rawItem = pick("item");
    var item = rawItem && /^[a-z0-9_-]{1,64}$/i.test(rawItem) ? rawItem : null;

    var utm = {
      source: pick("utm_source"),
      medium: pick("utm_medium"),
      campaign: pick("utm_campaign"),
      content: pick("utm_content")
    };

    var oauthCode = pick("code");
    var oauthError = pick("error_description") || pick("error") || null;

    return {
      flow: flow,
      utm: utm,
      accent: normalizeAccentParam(pick("accent")),
      target: target,
      item: item,
      oauthCode: oauthCode,
      oauthError: oauthError
    };
  }

  function getActiveEntryFlow(ctx) {
    var c = rememberCtx(ctx);
    if (c.state && c.state.entryFlow && c.state.entryFlow.flow) return c.state.entryFlow;
    try {
      var raw = global.sessionStorage.getItem(ENTRY_FLOW_SESSION_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.flow) return parsed;
      }
    } catch (_e) {}
    return null;
  }

  // -------------------------------------------------------------------------
  // 2. PKCE Google OAuth, Silent JWT Refresh, Identity Link & Email OTP
  // -------------------------------------------------------------------------

  function bytesToBase64Url(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  async function generatePkcePair() {
    if (!global.crypto || !global.crypto.getRandomValues || !global.crypto.subtle) {
      throw new Error("Secure browser cryptography is required for Google Sign-In.");
    }
    var rand = new Uint8Array(32);
    global.crypto.getRandomValues(rand);
    var verifier = bytesToBase64Url(rand);
    var data = new TextEncoder().encode(verifier);
    var digest = await global.crypto.subtle.digest("SHA-256", data);
    var challenge = bytesToBase64Url(new Uint8Array(digest));
    return { verifier: verifier, challenge: challenge };
  }

  function storePkceState(payload) {
    try {
      global.sessionStorage.setItem(PKCE_STORAGE_KEY, JSON.stringify(payload));
    } catch (_e) {}
  }

  function consumePkceState() {
    try {
      var raw = global.sessionStorage.getItem(PKCE_STORAGE_KEY);
      global.sessionStorage.removeItem(PKCE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function decodeJwtPayload(token) {
    try {
      var parts = String(token || "").split(".");
      if (parts.length < 2) return null;
      var b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return JSON.parse(atob(b64));
    } catch (_e) {
      return null;
    }
  }

  function extractProvidersFromUser(user, fallbackProviders) {
    var out = Array.isArray(fallbackProviders) ? fallbackProviders.slice() : [];
    if (user && user.app_metadata) {
      if (Array.isArray(user.app_metadata.providers)) {
        user.app_metadata.providers.forEach(function (p) {
          if (p && out.indexOf(p) < 0) out.push(p);
        });
      }
      if (user.app_metadata.provider && out.indexOf(user.app_metadata.provider) < 0) {
        out.push(user.app_metadata.provider);
      }
    }
    if (user && Array.isArray(user.identities)) {
      user.identities.forEach(function (idn) {
        if (idn && idn.provider && out.indexOf(idn.provider) < 0) out.push(idn.provider);
      });
    }
    return out;
  }

  function buildAuthSessionObject(raw, fallbackEmail, fallbackProviders) {
    var accessToken = raw.accessToken || raw.access_token || "";
    var refreshToken = raw.refreshToken || raw.refresh_token || null;
    var jwt = decodeJwtPayload(accessToken);
    var expSec = Number(raw.expires_at || (jwt && jwt.exp) || 0);
    var expiresAt = expSec > 1e11
      ? expSec
      : expSec > 0
        ? expSec * 1000
        : Date.now() + Number(raw.expires_in || 3600) * 1000;
    var email = raw.email || (raw.user && raw.user.email) || (jwt && jwt.email) || fallbackEmail || "";
    var providers = extractProvidersFromUser(raw.user, fallbackProviders || raw.providers || []);
    return {
      accessToken: accessToken,
      refreshToken: refreshToken,
      expiresAt: expiresAt,
      email: email,
      userId: (raw.user && raw.user.id) || (jwt && jwt.sub) || null,
      providers: providers
    };
  }

  async function ensureFreshAuthToken(ctx, opts) {
    var c = rememberCtx(ctx);
    var auth = (c.state && c.state.auth) || loadStoredAuth();
    if (!auth || !auth.accessToken) return null;

    var jwt = decodeJwtPayload(auth.accessToken);
    var expMs = Number(auth.expiresAt || (jwt && jwt.exp ? jwt.exp * 1000 : 0));
    if (!opts || !opts.forceRefresh) {
      if (!expMs || expMs - Date.now() > 90 * 1000) {
        return auth.accessToken;
      }
    }

    if (!auth.refreshToken) {
      if (expMs && expMs <= Date.now()) {
        saveAuthSession(c, null);
        return null;
      }
      return auth.accessToken;
    }

    var cfg = getAuthConfig(c);
    if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      return expMs && expMs <= Date.now() ? null : auth.accessToken;
    }

    if (_refreshInFlight) return _refreshInFlight;

    _refreshInFlight = (async function () {
      try {
        var res = await fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: {
            apikey: cfg.supabaseAnonKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ refresh_token: auth.refreshToken })
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.access_token) {
          if (res.status === 400 || res.status === 401) {
            saveAuthSession(c, null);
          }
          return null;
        }
        var nextSess = buildAuthSessionObject(data, auth.email, auth.providers);
        saveAuthSession(c, nextSess);
        return nextSess.accessToken;
      } catch (_err) {
        return expMs && expMs > Date.now() ? auth.accessToken : null;
      } finally {
        _refreshInFlight = null;
      }
    })();

    return _refreshInFlight;
  }

  async function completeAuthSession(ctx, sessionPayload) {
    var c = rememberCtx(ctx);
    if (typeof c.completeAuthSession === "function" && (!sessionPayload || !sessionPayload._internal)) {
      return c.completeAuthSession(sessionPayload.accessToken, sessionPayload.refreshToken, sessionPayload.email, sessionPayload);
    }

    var sess = buildAuthSessionObject(sessionPayload, sessionPayload.email, sessionPayload.providers);
    saveAuthSession(c, sess);

    var guestId = sessionPayload.guestLearnerId || getLearnerId(c);
    var linked = null;
    try {
      linked = await callApi(c, "/api/auth/link", { guestLearnerId: guestId }, {
        Authorization: "Bearer " + sess.accessToken
      });
    } catch (err) {
      if (err && err.status === 401) {
        var fresh = await ensureFreshAuthToken(c, { forceRefresh: true });
        if (fresh) {
          linked = await callApi(c, "/api/auth/link", { guestLearnerId: guestId }, {
            Authorization: "Bearer " + fresh
          });
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    if (linked && linked.learnerId) {
      setLearnerId(c, linked.learnerId);
    }
    var mergedProviders = (linked && Array.isArray(linked.authProviders) ? linked.authProviders : sess.providers) || [];
    saveAuthSession(c, {
      accessToken: sess.accessToken,
      refreshToken: sess.refreshToken,
      expiresAt: sess.expiresAt,
      email: (linked && (linked.authEmail || linked.email)) || sess.email || "",
      userId: sess.userId,
      providers: mergedProviders
    });

    if (c.state) {
      c.state.lastExamReport = null;
      c.state.mistakeDrill = null;
      c.state.coachExplanations = {};
    }

    await refreshDash(c).catch(function () {});
    syncShellChrome(c);
    return linked;
  }

  function providerNotConfiguredMsg() {
    return "Google Sign-In needs its OAuth client configured in Supabase — use Email below or finish setup!";
  }

  function isUnsupportedProviderMessage(msg) {
    return /unsupported provider|provider is not enabled|oauth.*not.*configured|manual linking/i.test(String(msg || ""));
  }

  async function startGoogleOAuth(ctx, opts) {
    var c = rememberCtx(ctx);
    var cfg = getAuthConfig(c);
    if (!cfg || !cfg.enabled || !cfg.supabaseUrl) {
      showToast(c, "Cloud sign-in is not configured in this local offline mode — use Continue as Guest.", "info");
      return false;
    }

    var o = opts && typeof opts === "object" ? opts : {};
    var pair;
    try {
      pair = await generatePkcePair();
    } catch (err) {
      showToast(c, err.message || "Google Sign-In requires a secure HTTPS context.", "err");
      return false;
    }

    var redirectTo = typeof global.location !== "undefined" ? global.location.origin + global.location.pathname : "";
    var returnHash = o.returnHash || (typeof global.location !== "undefined" && global.location.hash) || "#/home";

    storePkceState({
      verifier: pair.verifier,
      guestLearnerId: getLearnerId(c),
      returnHash: returnHash,
      mode: "signin",
      createdAt: Date.now()
    });

    var authorizeUrl =
      cfg.supabaseUrl +
      "/auth/v1/authorize?provider=google" +
      "&redirect_to=" + encodeURIComponent(redirectTo) +
      "&code_challenge=" + encodeURIComponent(pair.challenge) +
      "&code_challenge_method=S256" +
      "&prompt=select_account";

    try {
      var probe = await fetch(authorizeUrl, { method: "GET", redirect: "manual" });
      if (!probe.ok && probe.type !== "opaqueredirect" && probe.status !== 0) {
        var errJson = await probe.json().catch(function () { return {}; });
        var errMsg = errJson.msg || errJson.error_description || errJson.message || "";
        consumePkceState();
        var friendly = isUnsupportedProviderMessage(errMsg) ? providerNotConfiguredMsg() : (errMsg || providerNotConfiguredMsg());
        showToast(c, friendly, "info");
        setAuthStatus(friendly, "warn");
        return false;
      }
    } catch (_probeErr) {}

    if (typeof global.location !== "undefined") {
      global.location.assign(authorizeUrl);
    }
    return true;
  }

  async function startGoogleIdentityLink(ctx, opts) {
    var c = rememberCtx(ctx);
    var cfg = getAuthConfig(c);
    if (!cfg || !cfg.enabled || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      showToast(c, "Cloud account linking is unavailable in local offline mode.", "info");
      return false;
    }

    var accessToken = await ensureFreshAuthToken(c);
    if (!accessToken) {
      showToast(c, "Please sign in again before connecting Google.", "info");
      openAuthModal(c, { reason: "link_google" });
      return false;
    }

    var pair;
    try {
      pair = await generatePkcePair();
    } catch (err) {
      showToast(c, err.message || "Google linking requires a secure HTTPS context.", "err");
      return false;
    }

    var redirectTo = typeof global.location !== "undefined" ? global.location.origin + global.location.pathname : "";
    var o = opts && typeof opts === "object" ? opts : {};

    storePkceState({
      verifier: pair.verifier,
      guestLearnerId: getLearnerId(c),
      returnHash: o.returnHash || "#/profile",
      mode: "link",
      createdAt: Date.now()
    });

    var linkEndpoint =
      cfg.supabaseUrl +
      "/auth/v1/user/identities/authorize?provider=google&skip_http_redirect=true" +
      "&redirect_to=" + encodeURIComponent(redirectTo) +
      "&code_challenge=" + encodeURIComponent(pair.challenge) +
      "&code_challenge_method=S256";

    try {
      var res = await fetch(linkEndpoint, {
        method: "GET",
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: "Bearer " + accessToken
        }
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.url) {
        consumePkceState();
        var msg = data.msg || data.error_description || data.message || "";
        var friendly = isUnsupportedProviderMessage(msg) ? providerNotConfiguredMsg() : (msg || "Could not start Google connection.");
        showToast(c, friendly, "info");
        return false;
      }
      if (typeof global.location !== "undefined") {
        global.location.assign(data.url);
      }
      return true;
    } catch (err) {
      consumePkceState();
      showToast(c, "Could not connect to Google right now: " + (err.message || "network error"), "err");
      return false;
    }
  }

  async function handleOAuthCallback(ctx) {
    var c = rememberCtx(ctx);
    var search = typeof global.location !== "undefined" ? global.location.search : "";
    var hash = typeof global.location !== "undefined" ? global.location.hash : "";
    var parsed = parseEntryFlow(search, hash);

    if (hash && hash.indexOf("access_token=") >= 0) {
      var hp = new URLSearchParams(hash.replace(/^#/, ""));
      var impAccess = hp.get("access_token");
      var impRefresh = hp.get("refresh_token");
      if (impAccess) {
        try { global.history.replaceState(null, "", (global.location.pathname || "/") + "#/home"); } catch (_e) {}
        try {
          var linkedImp = await completeAuthSession(c, {
            accessToken: impAccess,
            refreshToken: impRefresh,
            email: ""
          });
          showToast(c, "Signed in as " + ((linkedImp && (linkedImp.authEmail || linkedImp.email)) || "verified account"), "ok");
          navigateTo(c, "home", { replace: true });
          return { handled: true, ok: true, mode: "signin" };
        } catch (err) {
          showToast(c, "Could not finish sign-in: " + err.message, "err");
          return { handled: true, ok: false, error: err.message };
        }
      }
    }

    if (parsed.oauthError) {
      consumePkceState();
      try {
        var cleanErrHash = /^#(?:error|code|access_token)=/i.test(hash) ? "#/home" : (hash || "#/home");
        global.history.replaceState(null, "", (global.location.pathname || "/") + cleanErrHash);
      } catch (_e) {}
      var errText = isUnsupportedProviderMessage(parsed.oauthError)
        ? providerNotConfiguredMsg()
        : "Sign-in wasn't completed: " + parsed.oauthError;
      showToast(c, errText, "info");
      return { handled: true, ok: false, error: parsed.oauthError };
    }

    if (!parsed.oauthCode) return { handled: false };

    var pkce = consumePkceState();
    var targetHash = (pkce && pkce.returnHash) || "#/home";
    try {
      global.history.replaceState(null, "", (global.location.pathname || "/") + targetHash);
    } catch (_e) {}

    if (!pkce || !pkce.verifier) {
      showToast(c, "Sign-in session expired — please tap Continue with Google again.", "info");
      return { handled: true, ok: false, error: "missing_pkce_verifier" };
    }

    var cfg = getAuthConfig(c);
    if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      showToast(c, "Cloud account auth is not configured on this server.", "err");
      return { handled: true, ok: false, error: "auth_not_configured" };
    }

    try {
      var tokenRes = await fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=pkce", {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnonKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          auth_code: parsed.oauthCode,
          code_verifier: pkce.verifier
        })
      });
      var tokenData = await tokenRes.json().catch(function () { return {}; });
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.msg || tokenData.message || "Could not verify Google login.");
      }

      var linked = await completeAuthSession(c, {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || null,
        expires_in: tokenData.expires_in,
        expires_at: tokenData.expires_at,
        user: tokenData.user,
        guestLearnerId: pkce.guestLearnerId || getLearnerId(c)
      });

      if (pkce.mode === "link") {
        showToast(c, "Google account connected to your profile!", "ok");
        navigateTo(c, "profile", { replace: true });
      } else {
        var emailLabel = (linked && (linked.authEmail || linked.email)) || (tokenData.user && tokenData.user.email) || "your account";
        showToast(c, linked && linked.migrated ? "Signed in as " + emailLabel + " & saved your progress!" : "Signed in as " + emailLabel, "ok");
        var destView = targetHash.replace(/^#\/?/, "").split("/")[0] || "home";
        navigateTo(c, destView, { replace: true });
      }
      return { handled: true, ok: true, mode: pkce.mode, linked: linked };
    } catch (err) {
      showToast(c, "Could not complete Google sign-in: " + err.message, "err");
      return { handled: true, ok: false, error: err.message };
    }
  }

  async function signOut(ctx) {
    var c = rememberCtx(ctx);
    var tok = c.state && c.state.auth && c.state.auth.accessToken;
    var cfg = getAuthConfig(c);
    if (tok && cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      fetch(cfg.supabaseUrl + "/auth/v1/logout", {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: "Bearer " + tok,
          "Content-Type": "application/json"
        },
        body: "{}"
      }).catch(function () {});
    }
    saveAuthSession(c, null);
    var freshGuest = "student_" + Math.random().toString(36).slice(2, 8);
    setLearnerId(c, freshGuest);
    if (c.state) {
      c.state.lastExamReport = null;
      c.state.mistakeDrill = null;
      c.state.coachExplanations = {};
    }
    await refreshDash(c).catch(function () {});
    syncShellChrome(c);
    showToast(c, "Signed out — switched to Guest mode", "info");
  }

  // -------------------------------------------------------------------------
  // 2B. Auth Modal (Google + Email/Password + Verified 6-Digit Email OTP)
  // -------------------------------------------------------------------------

  var AUTH_REASON_COPY = {
    recordings: {
      kicker: "Save Recordings",
      title: "Save your voice recordings",
      sub: "Sign in to back up your recordings, word-by-word scores, and pronunciation progress across devices."
    },
    exam_date: {
      kicker: "Save Study Plan",
      title: "Keep your exam date & plan",
      sub: "Sign in so your Target PTE Exam Date, countdown sprint, and daily schedule stay synced."
    },
    targets: {
      kicker: "Personalize & Save",
      title: "Save your target & study plan",
      sub: "Create a free account in seconds so your goal scores, exam countdown, and streak are safely backed up."
    },
    practice_win: {
      kicker: "Great Momentum!",
      title: "Save your practice streak",
      sub: "You're building real skill progress — sign in so your XP, streak, and readiness forecast aren't lost."
    },
    mock_report: {
      kicker: "Score Report Ready",
      title: "Save your 10–90 score report",
      sub: "Keep your full mock breakdown, recordings, and Smart Review list permanently across every device."
    },
    link_google: {
      kicker: "Account Sync",
      title: "Sign in to connect Google",
      sub: "Sign in with your email first, then connect Google from Profile & Settings."
    }
  };

  function setAuthStatus(text, tone) {
    if (typeof document === "undefined") return;
    var el = document.getElementById("authStatusLine");
    if (!el) return;
    el.textContent = text || "";
    el.style.color = tone === "err" ? "var(--coral, #e11d48)" : tone === "ok" ? "var(--emerald-ink, #047857)" : tone === "warn" ? "var(--gold-ink, #b45309)" : "var(--muted, #5f6570)";
  }

  function renderAuthModalHtml(ctx, opts) {
    var c = rememberCtx(ctx);
    var o = opts && typeof opts === "object" ? opts : {};
    var copy = AUTH_REASON_COPY[o.reason] || {
      kicker: "Sync & Save",
      title: "Save your progress",
      sub: "Keep your scores, recordings, streak, and personal study plan synced across every device."
    };
    return (
      '<div id="authModal" class="modal-backdrop hidden no-print" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">' +
        '<div class="modal-card auth-modal-card">' +
          '<div class="modal-head">' +
            '<div>' +
              '<span class="chip chip-violet auth-modal-kicker" id="authModalKicker">' + escHtml(copy.kicker) + "</span>" +
              '<h2 class="modal-title" id="authModalTitle">' + escHtml(copy.title) + "</h2>" +
              '<p class="card-sub" id="authModalSub">' + escHtml(copy.sub) + "</p>" +
            "</div>" +
            '<button type="button" class="btn btn-ghost btn-icon icon-close-btn" id="btnCloseAuthModal" aria-label="Close">' + iconSvg(c, "x") + "</button>" +
          "</div>" +
          '<div id="authCredentialsStep" class="stack-sm">' +
            '<button type="button" class="btn btn-google btn-full btn-lg" id="btnAuthGoogle">' +
              '<svg class="google-ico" viewBox="0 0 24 24" aria-hidden="true">' +
                '<path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"/>' +
                '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"/>' +
                '<path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"/>' +
                '<path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"/>' +
              "</svg>" +
              "<span>Continue with Google</span>" +
            "</button>" +
            '<div class="auth-divider" aria-hidden="true"><span>or continue with email</span></div>' +
            '<div class="segmented auth-mode-tabs" role="tablist" aria-label="Email authentication mode">' +
              '<button type="button" class="seg-btn active" role="tab" aria-selected="true" data-auth-tab="signin" id="authTabSignIn">Sign in</button>' +
              '<button type="button" class="seg-btn" role="tab" aria-selected="false" data-auth-tab="signup" id="authTabSignUp">Create account</button>' +
            "</div>" +
            '<form id="authEmailForm" class="stack-xs" novalidate>' +
              '<div id="authNameWrap" class="hidden">' +
                '<label for="authNameInput" class="field-label">Your name</label>' +
                '<input type="text" id="authNameInput" class="input-area input-compact" placeholder="e.g. Aarav" autocomplete="name" />' +
              "</div>" +
              "<div>" +
                '<label for="authEmailInput" class="field-label">Email</label>' +
                '<input type="email" id="authEmailInput" class="input-area input-compact" placeholder="you@example.com" autocomplete="email" required />' +
              "</div>" +
              "<div>" +
                '<label for="authPasswordInput" class="field-label">Password</label>' +
                '<input type="password" id="authPasswordInput" class="input-area input-compact" placeholder="Minimum 6 characters" autocomplete="current-password" required />' +
              "</div>" +
              '<button type="submit" class="btn btn-primary btn-full" id="btnAuthSubmit">Sign in</button>' +
            "</form>" +
          "</div>" +
          '<div id="authOtpStep" class="stack-sm hidden">' +
            '<div class="otp-callout">' +
              '<div class="otp-callout-title">Check your inbox</div>' +
              '<p class="card-sub" id="authOtpHint">Enter the 6-digit verification code we sent to your email address.</p>' +
            "</div>" +
            "<div>" +
              '<label for="authOtpInput" class="field-label">6-digit code</label>' +
              '<input type="text" id="authOtpInput" class="input-area otp-input" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" placeholder="000000" />' +
            "</div>" +
            '<button type="button" class="btn btn-emerald btn-full" id="btnAuthVerifyOtp">Verify &amp; continue</button>' +
            '<div class="otp-actions">' +
              '<button type="button" class="link-btn" id="btnAuthBackToForm">← Change email</button>' +
              '<button type="button" class="link-btn" id="btnAuthResendOtp">Resend code</button>' +
            "</div>" +
          "</div>" +
          '<div id="authStatusLine" class="modal-status" role="status" aria-live="polite"></div>' +
          '<div class="auth-modal-foot">' +
            '<button type="button" class="link-btn auth-guest-link" id="btnAuthContinueGuest">Continue as Guest</button>' +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function syncAuthModalStep(ctx, mode, showOtp) {
    var c = rememberCtx(ctx);
    var tab = mode || (c.state && c.state.authTab) || "signin";
    if (c.state) c.state.authTab = tab;

    var credEl = document.getElementById("authCredentialsStep");
    var otpEl = document.getElementById("authOtpStep");
    var nameWrap = document.getElementById("authNameWrap");
    var pwdInput = document.getElementById("authPasswordInput");
    var submitBtn = document.getElementById("btnAuthSubmit");

    if (credEl) credEl.classList.toggle("hidden", Boolean(showOtp));
    if (otpEl) otpEl.classList.toggle("hidden", !showOtp);

    document.querySelectorAll("[data-auth-tab]").forEach(function (btn) {
      var active = btn.dataset.authTab === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (nameWrap) nameWrap.classList.toggle("hidden", tab !== "signup");
    if (pwdInput) pwdInput.setAttribute("autocomplete", tab === "signup" ? "new-password" : "current-password");
    if (submitBtn) submitBtn.textContent = tab === "signup" ? "Create account" : "Sign in";
  }

  function startOtpResendCooldown() {
    var btn = document.getElementById("btnAuthResendOtp");
    clearInterval(_authResendTimer);
    _authResendLeft = 30;
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = "Resend in 30s";
    _authResendTimer = setInterval(function () {
      _authResendLeft -= 1;
      if (_authResendLeft <= 0) {
        clearInterval(_authResendTimer);
        _authResendTimer = null;
        if (btn.isConnected) {
          btn.disabled = false;
          btn.textContent = "Resend code";
        }
      } else if (btn.isConnected) {
        btn.textContent = "Resend in " + _authResendLeft + "s";
      }
    }, 1000);
  }

  function closeAuthModal(dismissedByUser) {
    if (typeof document === "undefined") return;
    var modal = document.getElementById("authModal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    clearInterval(_authResendTimer);
    _authResendTimer = null;
    if (dismissedByUser) recordSoftSignupDismissal();
    try {
      if (_authReturnFocus && typeof _authReturnFocus.focus === "function") _authReturnFocus.focus();
    } catch (_e) {}
  }

  function bindAuthModal(ctx) {
    var c = rememberCtx(ctx);
    if (typeof document === "undefined") return;
    var modal = document.getElementById("authModal");
    if (!modal) return;
    if (_authModalBound && modal.dataset.boundV2 === "1") return;
    modal.dataset.boundV2 = "1";
    _authModalBound = true;

    var closeBtn = document.getElementById("btnCloseAuthModal");
    var guestBtn = document.getElementById("btnAuthContinueGuest");
    var googleBtn = document.getElementById("btnAuthGoogle");
    var emailForm = document.getElementById("authEmailForm");
    var verifyBtn = document.getElementById("btnAuthVerifyOtp");
    var backBtn = document.getElementById("btnAuthBackToForm");
    var resendBtn = document.getElementById("btnAuthResendOtp");
    var otpInput = document.getElementById("authOtpInput");

    if (closeBtn) closeBtn.onclick = function () { closeAuthModal(true); };
    if (guestBtn) guestBtn.onclick = function () { closeAuthModal(true); };
    modal.addEventListener("click", function (ev) {
      if (ev.target === modal) closeAuthModal(true);
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !ev.defaultPrevented && !modal.classList.contains("hidden")) {
        if (hasHigherOverlayOpen("authModal")) return;
        ev.preventDefault();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        closeAuthModal(true);
      }
    });

    document.querySelectorAll("[data-auth-tab]").forEach(function (tabBtn) {
      tabBtn.onclick = function () {
        setAuthStatus("");
        syncAuthModalStep(c, tabBtn.dataset.authTab || "signin", false);
      };
    });

    if (googleBtn) {
      googleBtn.onclick = function () {
        setBusy(googleBtn, "Connecting Google…", function () {
          return startGoogleOAuth(c, {
            returnHash: (global.location && global.location.hash) || "#/home"
          });
        });
      };
    }

    if (emailForm) {
      emailForm.onsubmit = function (ev) {
        ev.preventDefault();
        var mode = (c.state && c.state.authTab) || "signin";
        var nameVal = (document.getElementById("authNameInput") && document.getElementById("authNameInput").value || "").trim();
        var email = (document.getElementById("authEmailInput") && document.getElementById("authEmailInput").value || "").trim().toLowerCase();
        var password = (document.getElementById("authPasswordInput") && document.getElementById("authPasswordInput").value) || "";
        var submitBtn = document.getElementById("btnAuthSubmit");

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setAuthStatus("Enter a valid email address.", "err");
          var ei = document.getElementById("authEmailInput");
          if (ei) ei.focus();
          return;
        }
        if (password.length < 6) {
          setAuthStatus("Password must be at least 6 characters.", "err");
          var pi = document.getElementById("authPasswordInput");
          if (pi) pi.focus();
          return;
        }

        setBusy(submitBtn, mode === "signup" ? "Sending code…" : "Signing in…", async function () {
          setAuthStatus("");
          try {
            if (mode === "signup") {
              var out = await callApi(c, "/api/auth/signup", {
                email: email,
                password: password,
                displayName: nameVal || undefined,
                guestLearnerId: getLearnerId(c)
              });
              if (out.access_token && !out.requiresOtp && !out.otpRequired) {
                var linkedDirect = await completeAuthSession(c, {
                  accessToken: out.access_token,
                  refreshToken: out.refresh_token || null,
                  user: out.user,
                  email: (out.user && out.user.email) || email
                });
                closeAuthModal(false);
                showToast(c, linkedDirect && linkedDirect.migrated ? "Account created & progress saved!" : "Account created & signed in!", "ok");
                return;
              }
              _authPendingOtpEmail = email;
              _authPendingName = nameVal;
              var hint = document.getElementById("authOtpHint");
              if (hint) hint.textContent = "Enter the 6-digit verification code we sent to " + email + ".";
              if (otpInput) otpInput.value = "";
              syncAuthModalStep(c, "signup", true);
              setAuthStatus(out.message || "Verification code sent — check your inbox.", "ok");
              startOtpResendCooldown();
              if (otpInput) setTimeout(function () { otpInput.focus(); }, 40);
              return;
            }

            var cfg = getAuthConfig(c);
            if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
              throw new Error("Cloud sign-in is not configured in local offline mode.");
            }
            var res = await fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=password", {
              method: "POST",
              headers: {
                apikey: cfg.supabaseAnonKey,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ email: email, password: password })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              var msg = data.error_description || data.msg || data.message || "Sign-in failed.";
              if (/not confirmed|confirm your email/i.test(msg)) {
                _authPendingOtpEmail = email;
                syncAuthModalStep(c, "signup", true);
                var h2 = document.getElementById("authOtpHint");
                if (h2) h2.textContent = "Enter the 6-digit verification code sent to " + email + ", or tap Resend code.";
                setAuthStatus("Verify your email code to finish signing in.", "warn");
                return;
              }
              throw new Error(msg);
            }
            if (!data.access_token) throw new Error("Sign-in succeeded without a session token.");
            var linked = await completeAuthSession(c, {
              accessToken: data.access_token,
              refreshToken: data.refresh_token || null,
              expires_in: data.expires_in,
              expires_at: data.expires_at,
              user: data.user,
              email: (data.user && data.user.email) || email
            });
            closeAuthModal(false);
            showToast(c, linked && linked.migrated ? "Signed in & saved your guest progress!" : "Signed in as " + ((linked && linked.email) || email), "ok");
          } catch (err) {
            setAuthStatus(err.message || "Authentication failed.", "err");
          }
        });
      };
    }

    if (otpInput) {
      otpInput.addEventListener("input", function () {
        otpInput.value = otpInput.value.replace(/\D+/g, "").slice(0, 6);
      });
      otpInput.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" && verifyBtn && !verifyBtn.disabled) {
          ev.preventDefault();
          verifyBtn.click();
        }
      });
    }

    if (verifyBtn) {
      verifyBtn.onclick = function () {
        var code = (otpInput ? otpInput.value : "").replace(/\D+/g, "");
        if (code.length !== 6) {
          setAuthStatus("Enter the full 6-digit verification code.", "err");
          if (otpInput) otpInput.focus();
          return;
        }
        var email = _authPendingOtpEmail || (document.getElementById("authEmailInput") && document.getElementById("authEmailInput").value || "").trim().toLowerCase();
        setBusy(verifyBtn, "Verifying…", async function () {
          setAuthStatus("");
          try {
            var verified = await callApi(c, "/api/auth/verify-otp", {
              email: email,
              code: code,
              token: code,
              displayName: _authPendingName || undefined,
              guestLearnerId: getLearnerId(c)
            });
            var accessToken = verified.access_token || verified.accessToken || null;
            var refreshToken = verified.refresh_token || verified.refreshToken || null;

            if (!accessToken) {
              var pwd = (document.getElementById("authPasswordInput") && document.getElementById("authPasswordInput").value) || "";
              var cfg = getAuthConfig(c);
              if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey && pwd.length >= 6) {
                var loginRes = await fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=password", {
                  method: "POST",
                  headers: {
                    apikey: cfg.supabaseAnonKey,
                    "Content-Type": "application/json"
                  },
                  body: JSON.stringify({ email: email, password: pwd })
                });
                var loginData = await loginRes.json().catch(function () { return {}; });
                accessToken = loginData.access_token || null;
                refreshToken = loginData.refresh_token || null;
              }
            }
            if (!accessToken) {
              syncAuthModalStep(c, "signin", false);
              setAuthStatus("Email verified! Sign in with your password to continue.", "ok");
              showToast(c, "Email verified! Sign in to continue.", "ok");
              return;
            }
            var linked = await completeAuthSession(c, {
              accessToken: accessToken,
              refreshToken: refreshToken,
              expires_in: verified.expires_in,
              expires_at: verified.expires_at,
              user: verified.user,
              email: (verified.user && verified.user.email) || email
            });
            closeAuthModal(false);
            showToast(c, linked && linked.migrated ? "Email verified & guest progress saved!" : "Welcome! Your account is verified.", "ok");
          } catch (err) {
            setAuthStatus(err.message || "Invalid or expired verification code.", "err");
          }
        });
      };
    }

    if (backBtn) {
      backBtn.onclick = function () {
        setAuthStatus("");
        syncAuthModalStep(c, "signup", false);
      };
    }

    if (resendBtn) {
      resendBtn.onclick = function () {
        var email = _authPendingOtpEmail || (document.getElementById("authEmailInput") && document.getElementById("authEmailInput").value || "").trim().toLowerCase();
        if (!email) return;
        setBusy(resendBtn, "Sending…", async function () {
          try {
            await callApi(c, "/api/auth/resend-otp", { email: email });
            setAuthStatus("Sent a fresh 6-digit code to " + email + ".", "ok");
            showToast(c, "New 6-digit code sent", "ok");
            startOtpResendCooldown();
          } catch (err) {
            setAuthStatus(err.message || "Couldn't resend code right now.", "err");
          }
        });
      };
    }
  }

  function openAuthModal(ctx, opts) {
    var c = rememberCtx(ctx);
    var o = opts && typeof opts === "object" ? opts : {};
    if (typeof document === "undefined") return;

    var modal = document.getElementById("authModal");
    if (!modal) {
      var wrap = document.createElement("div");
      wrap.innerHTML = renderAuthModalHtml(c, o);
      if (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);
      modal = document.getElementById("authModal");
    }
    if (!modal) return;

    bindAuthModal(c);

    var copy = AUTH_REASON_COPY[o.reason] || {
      kicker: "Sync & Save",
      title: "Save your progress",
      sub: "Keep your scores, recordings, streak, and personal study plan synced across every device."
    };
    var kEl = document.getElementById("authModalKicker");
    var tEl = document.getElementById("authModalTitle");
    var sEl = document.getElementById("authModalSub");
    if (kEl) kEl.textContent = copy.kicker;
    if (tEl) tEl.textContent = copy.title;
    if (sEl) sEl.textContent = copy.sub;

    var defaultTab = o.tab || (o.reason === "practice_win" || o.reason === "mock_report" || o.reason === "targets" ? "signup" : "signin");
    setAuthStatus("");
    syncAuthModalStep(c, defaultTab, false);

    if (o.soft) {
      try { global.sessionStorage.setItem(SOFT_SIGNUP_SESSION_KEY, "1"); } catch (_e) {}
    }

    _authReturnFocus = document.activeElement;
    modal.classList.remove("hidden");
    var focusEl = document.getElementById("btnAuthGoogle") || document.getElementById("authEmailInput");
    if (focusEl) setTimeout(function () { try { focusEl.focus(); } catch (_e) {} }, 40);
  }

  function recordSoftSignupDismissal() {
    try {
      global.sessionStorage.setItem(SOFT_SIGNUP_SESSION_KEY, "1");
      global.localStorage.setItem(SOFT_SIGNUP_DISMISS_KEY, String(Date.now()));
    } catch (_e) {}
  }

  function isDomElVisible(el) {
    if (!el) return false;
    var cur = el;
    while (cur) {
      if (cur.classList && typeof cur.classList.contains === "function" && cur.classList.contains("hidden")) return false;
      if (cur.style && cur.style.display === "none") return false;
      cur = cur.parentElement || null;
    }
    return true;
  }

  function isOverlayOpen(id) {
    if (typeof document === "undefined") return false;
    var el = typeof document.getElementById === "function" ? document.getElementById(id) : null;
    if (el && isDomElVisible(el)) return true;
    var portal = typeof document.getElementById === "function" ? document.getElementById("syfourLearnPortal") : null;
    if (portal && typeof portal.querySelector === "function") {
      var inPortal = portal.querySelector("#" + id);
      if (inPortal && isDomElVisible(inPortal)) return true;
    }
    if (typeof document.querySelector === "function") {
      var byQuery = document.querySelector("#" + id);
      if (byQuery && isDomElVisible(byQuery)) return true;
    }
    return false;
  }

  function hasHigherOverlayOpen(currentId) {
    if (typeof document === "undefined") return false;
    var layers = [
      { id: "bugSnipOverlay", z: 150 },
      { id: "adminBugDetailModal", z: 145 },
      { id: "confirmBackdrop", z: 145 },
      { id: "bugReportModal", z: 140 },
      { id: "pteCycleBackdrop", z: 95 },
      { id: "lockInModal", z: 92 },
      { id: "raGuideModal", z: 85 },
      { id: "authModal", z: 85 },
      { id: "learnGuideDrawerBackdrop", z: 80 },
      { id: "guideDrawer", z: 80 }
    ];
    var currentZ = 0;
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].id === currentId) {
        currentZ = layers[i].z;
        break;
      }
    }
    if (typeof document.querySelector === "function") {
      var confirmAny = document.querySelector(".confirm-backdrop");
      if (confirmAny && isDomElVisible(confirmAny) && 145 > currentZ) return true;
    }
    for (var j = 0; j < layers.length; j++) {
      var l = layers[j];
      if (l.id === currentId) continue;
      if (l.z > currentZ && isOverlayOpen(l.id)) return true;
    }
    return false;
  }

  function shouldTriggerSoftSignup(ctx, triggerKind) {
    var c = rememberCtx(ctx);
    if (!isGuestUser(c)) return false;

    if (typeof document !== "undefined") {
      if (document.body && document.body.classList.contains("exam-open")) return false;
      if (
        isOverlayOpen("examOverlay") ||
        isOverlayOpen("authModal") ||
        isOverlayOpen("guideDrawer") ||
        isOverlayOpen("lockInModal") ||
        isOverlayOpen("pteCycleBackdrop") ||
        isOverlayOpen("raGuideModal") ||
        isOverlayOpen("learnGuideDrawerBackdrop") ||
        isOverlayOpen("confirmBackdrop") ||
        isOverlayOpen("bugReportModal") ||
        isOverlayOpen("adminBugDetailModal") ||
        isOverlayOpen("bugSnipOverlay")
      ) return false;
      if (typeof document.querySelector === "function") {
        var confirmOv = document.querySelector(".confirm-backdrop");
        if (confirmOv && isDomElVisible(confirmOv)) return false;
        if (document.querySelector('.recorder[data-state="recording"]')) return false;
      }
    }

    if (global.SyfourAudioEngine && typeof global.SyfourAudioEngine.isRecording === "function" && global.SyfourAudioEngine.isRecording()) {
      return false;
    }
    if (c.state && c.state.exam && c.state.examPhase === "running") return false;

    try {
      if (global.sessionStorage.getItem(SOFT_SIGNUP_SESSION_KEY) === "1") return false;
      var lastDismiss = Number(global.localStorage.getItem(SOFT_SIGNUP_DISMISS_KEY) || "0");
      if (lastDismiss > 0 && Date.now() - lastDismiss < SOFT_SIGNUP_COOLDOWN_MS) return false;
    } catch (_e) {}

    return Boolean(triggerKind);
  }

  // -------------------------------------------------------------------------
  // 3. Reusable App-Wide Knowledge Guide Slide-Over Drawer
  // -------------------------------------------------------------------------

  var GUIDE_PREVIEW_WORDS = [
    { word: "Renewable", parts: ["Re", "new", "a", "ble"], ending: "", pauseAfter: false, linkToNext: false, tip: "Stress the second syllable: re·NEW·a·ble." },
    { word: "energy", parts: ["En", "er", "gy"], ending: "", pauseAfter: false, linkToNext: false, tip: "Keep the opening EN- strong and clear." },
    { word: "micro-grids", parts: [], ending: "ds", pauseAfter: true, linkToNext: false, tip: "Release the final /dz/ gently before pausing at │." },
    { word: "help", parts: [], ending: "", pauseAfter: false, linkToNext: false, tip: "Crisp short verb." },
    { word: "remote", parts: ["re", "mote"], ending: "", pauseAfter: false, linkToNext: false, tip: "Stress the second syllable: re·MOTE." },
    { word: "mountain", parts: ["moun", "tain"], ending: "", pauseAfter: false, linkToNext: false, tip: "Clear /tən/ ending." },
    { word: "districts", parts: ["dis", "tricts"], ending: "ts", pauseAfter: true, linkToNext: false, tip: "Articulate both /t/ and /s/ on districts before pausing." },
    { word: "expand", parts: ["ex", "pand"], ending: "", pauseAfter: false, linkToNext: true, tip: "Link the final /d/ smoothly into 'evening'." },
    { word: "evening", parts: ["eve", "ning"], ending: "", pauseAfter: false, linkToNext: false, tip: "Two crisp syllables: EVE·ning." },
    { word: "cold", parts: [], ending: "", pauseAfter: false, linkToNext: false, tip: "Hold the /ld/ cluster clearly." },
    { word: "storage,", parts: ["stor", "age"], ending: "", pauseAfter: true, linkToNext: false, tip: "Pause 0.3s cleanly at the comma." },
    { word: "while", parts: [], ending: "", pauseAfter: false, linkToNext: false, tip: "Start the second clause smoothly." },
    { word: "reducing", parts: ["re", "du", "cing"], ending: "", pauseAfter: false, linkToNext: false, tip: "Stress -DU- naturally." },
    { word: "diesel", parts: ["die", "sel"], ending: "", pauseAfter: false, linkToNext: false, tip: "Steady pace." },
    { word: "imports", parts: ["im", "ports"], ending: "ts", pauseAfter: true, linkToNext: false, tip: "Release /ts/ clearly before 'by forty percent'." },
    { word: "by", parts: [], ending: "", pauseAfter: false, linkToNext: false, tip: "Light function word." },
    { word: "forty", parts: ["for", "ty"], ending: "", pauseAfter: false, linkToNext: false, tip: "Clear number articulation." },
    { word: "percent.", parts: ["per", "cent"], ending: "", pauseAfter: false, linkToNext: false, tip: "Finish cleanly with a slight downward tone." }
  ];

  function renderGuideTokenHtml(tok, idx) {
    var m = /^(.*?)([.,!?;:]*)$/.exec(tok.word);
    var core = m ? m[1] : tok.word;
    var punct = m ? m[2] : "";
    var inner = "";

    if (!_guideGuidesOn) {
      inner = escHtml(tok.word);
    } else if (tok.parts && tok.parts.length > 1) {
      var joined = tok.parts.map(function (p, pi) {
        var isLastPart = pi === tok.parts.length - 1;
        if (isLastPart && tok.ending && p.length > tok.ending.length) {
          return escHtml(p.slice(0, p.length - tok.ending.length)) + '<span class="ra-end-hl">' + escHtml(p.slice(p.length - tok.ending.length)) + "</span>";
        }
        return escHtml(p);
      }).join('<span class="ra-syllable-dot">·</span>');
      inner = joined + escHtml(punct);
    } else if (tok.ending && core.length > tok.ending.length) {
      inner = escHtml(core.slice(0, core.length - tok.ending.length)) + '<span class="ra-end-hl">' + escHtml(core.slice(core.length - tok.ending.length)) + "</span>" + escHtml(punct);
    } else {
      inner = escHtml(tok.word);
    }

    var cls = "ra-word" + (_guideActiveWordIdx === idx ? " is-speaking" : "") + (_guideSelectedWordIdx === idx ? " is-active" : "");
    var linkHtml = tok.linkToNext ? '<span class="ra-link-arc" title="Link smoothly to the next word">‿</span>' : "";
    var pauseHtml = tok.pauseAfter ? '<span class="ra-pause-bar" title="Brief breath pause (0.3s)">│</span>' : "";
    return '<span role="button" tabindex="0" class="' + cls + '" data-guide-word="' + idx + '">' + inner + "</span>" + linkHtml + " " + pauseHtml;
  }

  function renderGuidePreviewBoxInner() {
    return GUIDE_PREVIEW_WORDS.map(renderGuideTokenHtml).join("");
  }

  function buildReadingGuidesDrawerHtml(ctx) {
    var c = rememberCtx(ctx);
    var sel = _guideSelectedWordIdx >= 0 ? GUIDE_PREVIEW_WORDS[_guideSelectedWordIdx] : null;
    var tipCopy = sel
      ? "<strong>" + escHtml(sel.word.replace(/[.,]/g, "")) + ":</strong> " + escHtml(sel.tip)
      : "Press <strong>Listen &amp; Watch Highlights</strong> or tap any word to hear it clearly.";
    var playLbl = _guideAudioStatus === "playing" ? "Pause" : _guideAudioStatus === "paused" ? "Resume" : "Listen & Watch Highlights";
    var playIco = _guideAudioStatus === "playing" ? "pause" : "play";
    return (
      '<p style="margin:0;">Reading Guides show four gentle cues directly inside the passage. Turn them off anytime for exam-clean text.</p>' +
      '<div class="stack-xs" style="font-size:13px;">' +
        '<div><span class="ra-pause-bar" style="margin-left:0;">│</span> <strong>Breath pause:</strong> Pause naturally for ~0.3s between thought groups.</div>' +
        '<div><span class="ra-end-hl">ts / ds</span> <strong>Ending letters:</strong> Release underlined final consonants lightly.</div>' +
        '<div><strong>Re<span class="ra-syllable-dot">·</span>new<span class="ra-syllable-dot">·</span>a<span class="ra-syllable-dot">·</span>ble</strong> <strong>Syllable dots:</strong> Keep multisyllable rhythm steady.</div>' +
        '<div><strong>expand<span class="ra-link-arc">‿</span>evening</strong> <strong>Word link:</strong> Glide smoothly into the next vowel.</div>' +
      "</div>" +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">' +
        '<button type="button" class="btn btn-primary btn-sm" id="btnGuideDemoPlay">' + iconSvg(c, playIco) + '<span id="guideDemoPlayLbl">' + playLbl + "</span></button>" +
        '<div class="toggle-wrap"><span id="guideDemoToggleLbl">Guides ' + (_guideGuidesOn ? "On" : "Off") + '</span><button type="button" id="btnGuideDemoToggle" class="toggle-switch ' + (_guideGuidesOn ? "on" : "") + '" role="switch" aria-checked="' + _guideGuidesOn + '" aria-labelledby="guideDemoToggleLbl"></button></div>' +
      "</div>" +
      '<div class="guide-demo-box ' + (_guideGuidesOn ? "" : "guides-off") + '" id="guideDemoPassage">' + renderGuidePreviewBoxInner() + "</div>" +
      '<div class="coach-callout" id="guideDemoWordTip">' + tipCopy + "</div>"
    );
  }

  function stopGuideDemoAudio() {
    clearInterval(_guidePreviewTimer);
    _guidePreviewTimer = null;
    _guideActiveWordIdx = -1;
    _guideAudioStatus = "idle";
    var eng = global.SyfourAudioEngine;
    if (eng && typeof eng.stop === "function") {
      try { eng.stop(); } catch (_e) {}
    }
  }

  function syncGuidePlayButton() {
    var btn = document.getElementById("btnGuideDemoPlay");
    if (!btn) return;
    var lbl = _guideAudioStatus === "playing" ? "Pause" : _guideAudioStatus === "paused" ? "Resume" : "Listen & Watch Highlights";
    var ico = _guideAudioStatus === "playing" ? "pause" : "play";
    btn.innerHTML = iconSvg(_lastCtx, ico) + '<span id="guideDemoPlayLbl">' + lbl + "</span>";
  }

  function refreshGuidePassageDom() {
    var box = document.getElementById("guideDemoPassage");
    if (!box) return;
    box.classList.toggle("guides-off", !_guideGuidesOn);
    box.innerHTML = renderGuidePreviewBoxInner();
    bindGuidePassageWordClicks();
  }

  function bindGuidePassageWordClicks() {
    var box = document.getElementById("guideDemoPassage");
    if (!box) return;
    var plainText = GUIDE_PREVIEW_WORDS.map(function (t) { return t.word; }).join(" ");
    box.querySelectorAll("[data-guide-word]").forEach(function (el) {
      var activate = function () {
        var idx = Number(el.dataset.guideWord);
        _guideSelectedWordIdx = idx;
        var tok = GUIDE_PREVIEW_WORDS[idx];
        var tipEl = document.getElementById("guideDemoWordTip");
        if (tipEl && tok) {
          tipEl.innerHTML = "<strong>" + escHtml(tok.word.replace(/[.,]/g, "")) + ":</strong> " + escHtml(tok.tip);
        }
        refreshGuidePassageDom();
        var eng = ensureAudioEngineConfigured(_lastCtx);
        if (eng && typeof eng.playWordSlice === "function") {
          var resolved = eng.resolveClipUrl ? eng.resolveClipUrl("learn-ra-microgrids", "en-AU") : {};
          var buf = eng.getCachedBuffer && (eng.getCachedBuffer("learn-ra-microgrids") || (resolved.url && eng.getCachedBuffer(resolved.url)));
          var playFromBuf = function (b) {
            if (!b || typeof eng.buildFallbackTimings !== "function") return;
            var timings = eng.buildFallbackTimings(b, plainText);
            var span = timings && timings.words && timings.words[idx];
            if (span) eng.playWordSlice(b, span.s, span.e, 1.0, { pausePassage: false }).catch(function () {});
          };
          if (buf) playFromBuf(buf);
          else if (typeof eng.preload === "function") {
            eng.preload({ clipId: "learn-ra-microgrids", accent: "en-AU" }).then(playFromBuf).catch(function () {});
          }
        }
      };
      el.onclick = activate;
      el.onkeydown = function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          activate();
        }
      };
    });
  }

  function bindReadingGuidesDemo(ctx) {
    var c = rememberCtx(ctx);
    var playBtn = document.getElementById("btnGuideDemoPlay");
    var toggleBtn = document.getElementById("btnGuideDemoToggle");
    var plainText = GUIDE_PREVIEW_WORDS.map(function (t) { return t.word; }).join(" ");

    bindGuidePassageWordClicks();

    if (toggleBtn) {
      toggleBtn.onclick = function () {
        _guideGuidesOn = !_guideGuidesOn;
        toggleBtn.classList.toggle("on", _guideGuidesOn);
        toggleBtn.setAttribute("aria-checked", _guideGuidesOn ? "true" : "false");
        var lbl = document.getElementById("guideDemoToggleLbl");
        if (lbl) lbl.textContent = "Guides " + (_guideGuidesOn ? "On" : "Off");
        refreshGuidePassageDom();
      };
    }

    if (playBtn) {
      playBtn.onclick = async function () {
        var eng = ensureAudioEngineConfigured(c);

        // True Pause / Resume via SyfourAudioEngine
        if (_guideAudioStatus === "playing") {
          if (eng && typeof eng.pause === "function") eng.pause();
          clearInterval(_guidePreviewTimer);
          _guidePreviewTimer = null;
          _guideAudioStatus = "paused";
          syncGuidePlayButton();
          return;
        }
        if (_guideAudioStatus === "paused") {
          if (eng && typeof eng.resume === "function") {
            var resumed = await eng.resume();
            if (resumed) {
              _guideAudioStatus = "playing";
              syncGuidePlayButton();
              return;
            }
          }
        }

        _guideAudioStatus = "playing";
        syncGuidePlayButton();

        if (eng && typeof eng.playPassage === "function") {
          var gotRealWordSync = false;
          var startFallbackTimer = function (estSec) {
            clearInterval(_guidePreviewTimer);
            var total = GUIDE_PREVIEW_WORDS.length;
            var stepMs = Math.max(180, Math.round(((estSec || 9.5) * 1000) / total));
            var cur = Math.max(0, _guideActiveWordIdx);
            _guideActiveWordIdx = cur;
            refreshGuidePassageDom();
            _guidePreviewTimer = setInterval(function () {
              if (gotRealWordSync || _guideAudioStatus !== "playing") {
                clearInterval(_guidePreviewTimer);
                _guidePreviewTimer = null;
                return;
              }
              cur += 1;
              if (cur >= total) {
                clearInterval(_guidePreviewTimer);
                _guidePreviewTimer = null;
                _guideActiveWordIdx = -1;
                refreshGuidePassageDom();
                return;
              }
              _guideActiveWordIdx = cur;
              refreshGuidePassageDom();
            }, stepMs);
          };

          var accent = (c.state && c.state.raAccent) || (c.state && c.state.dashboard && c.state.dashboard.preferredAccent) || "en-AU";
          var res = await eng.playPassage({
            clipId: "learn-ra-microgrids",
            text: plainText,
            accent: accent,
            rate: 1.0,
            loop: false,
            allowBrowserTtsFallback: true,
            onStart: function (durSec) {
              startFallbackTimer(durSec || 9.5);
            },
            onWordChange: function (wordIdx) {
              gotRealWordSync = true;
              _guideActiveWordIdx = wordIdx;
              refreshGuidePassageDom();
            },
            onProgress: function () {},
            onEnd: function () {
              clearInterval(_guidePreviewTimer);
              _guidePreviewTimer = null;
              _guideActiveWordIdx = -1;
              _guideAudioStatus = "idle";
              syncGuidePlayButton();
              refreshGuidePassageDom();
            }
          });
          if (res && res.status === "error") {
            _guideAudioStatus = "idle";
            syncGuidePlayButton();
          }
          return;
        }

        // Pure visual animation fallback if AudioEngine unavailable
        var idx = 0;
        _guideActiveWordIdx = 0;
        refreshGuidePassageDom();
        _guidePreviewTimer = setInterval(function () {
          idx += 1;
          if (idx >= GUIDE_PREVIEW_WORDS.length) {
            stopGuideDemoAudio();
            syncGuidePlayButton();
            refreshGuidePassageDom();
            return;
          }
          _guideActiveWordIdx = idx;
          refreshGuidePassageDom();
        }, 420);
      };
    }
  }

  var GUIDE_TOPICS = {
    "visa-tiers": {
      tabLabel: "Visa Tiers",
      kicker: "Score Requirements",
      title: "Why Australia Has 4 PTE Score Levels",
      render: function () {
        return (
          '<p style="margin:0;">Australian visas use four English tiers. <strong>Important:</strong> for skilled and work visas, you must reach your required score in <strong>each skill separately</strong> — a high score in Reading cannot make up for a low score in Writing.</p>' +
          '<div class="guide-table-wrap"><table class="guide-table" aria-label="Australia visa PTE score tiers">' +
            "<thead><tr><th>Purpose</th><th>Points</th><th>L</th><th>R</th><th>W</th><th>S</th></tr></thead>" +
            "<tbody>" +
              "<tr><td><strong>Study in Australia</strong><br><span style='font-size:12px;color:var(--muted)'>Student Visa 500</span></td><td>—</td><td colspan='4'><strong>Overall 47+</strong> (min 36 each skill)</td></tr>" +
              "<tr><td><strong>Australia Work / Basic</strong><br><span style='font-size:12px;color:var(--muted)'>Competent English</span></td><td>0 pts</td><td>47</td><td>48</td><td>51</td><td>54</td></tr>" +
              "<tr><td><strong>Australia Skilled PR</strong><br><span style='font-size:12px;color:var(--muted)'>Proficient English</span></td><td><span class='chip chip-blue'>+10 pts</span></td><td><strong>58</strong></td><td><strong>59</strong></td><td><strong>69</strong></td><td><strong>76</strong></td></tr>" +
              "<tr><td><strong>Australia Skilled PR</strong><br><span style='font-size:12px;color:var(--muted)'>Superior English</span></td><td><span class='chip chip-ok'>+20 pts</span></td><td><strong>69</strong></td><td><strong>70</strong></td><td><strong>85</strong></td><td><strong>88</strong></td></tr>" +
            "</tbody>" +
          "</table></div>" +
          '<div class="coach-callout"><strong>UK, Canada, NZ &amp; Universities:</strong> Most programs ask for <strong>50+</strong>, <strong>65+</strong>, or <strong>79+</strong> in every skill. You can switch goals anytime in Profile &amp; Settings.</div>'
        );
      }
    },
    "scoring": {
      tabLabel: "PTE Scoring",
      kicker: "How Scoring Works",
      title: "10–90 Scoring & Cross-Skill Tasks",
      render: function () {
        return (
          '<p style="margin:0;">PTE Academic scores range from <strong>10 to 90</strong> across four skills (Speaking, Writing, Reading, Listening) plus six enabling sub-skills. Several high-impact tasks boost <strong>two skills at once</strong>.</p>' +
          '<div class="guide-table-wrap"><table class="guide-table" aria-label="Cross-skill PTE tasks">' +
            "<thead><tr><th>Task</th><th>Skills Boosted</th><th>What matters most</th></tr></thead>" +
            "<tbody>" +
              "<tr><td><strong>Read Aloud</strong></td><td>Speaking + Reading</td><td>Steady pace (115–150 wpm) &amp; crisp word endings</td></tr>" +
              "<tr><td><strong>Repeat Sentence</strong></td><td>Speaking + Listening</td><td>Exact word order without mid-sentence restarts</td></tr>" +
              "<tr><td><strong>Write from Dictation</strong></td><td>Listening + Writing</td><td>Every word spelled accurately including -s / -ed</td></tr>" +
              "<tr><td><strong>Reading &amp; Writing Blanks</strong></td><td>Reading + Writing</td><td>Academic word pairings &amp; grammar agreement</td></tr>" +
              "<tr><td><strong>Summarize Spoken Text</strong></td><td>Listening + Writing</td><td>50–70 words, key lecture points, zero spelling slips</td></tr>" +
            "</tbody>" +
          "</table></div>" +
          '<div class="coach-callout callout-neutral"><strong>Watch two scoring rules:</strong><ul style="margin:6px 0 0 18px;padding:0;"><li><strong>Negative marking:</strong> In <em>Highlight Incorrect Words</em> and <em>Multiple-Choice (Multiple Answers)</em>, wrong clicks subtract 1 point — skip unsure guesses.</li><li><strong>Length &amp; format gates:</strong> Summarize Written Text must be 1 sentence (5–75w), Summarize Spoken Text must stay within 40–100w (aim 50–70w), and Essays must stay within 120–380w (aim 200–300w).</li></ul></div>'
        );
      }
    },
    "reading-guides": {
      tabLabel: "Reading Guides",
      kicker: "Interactive Walkthrough",
      title: "How to Use Reading Guides",
      render: function (ctx) { return buildReadingGuidesDrawerHtml(ctx); },
      onMount: function (ctx) { bindReadingGuidesDemo(ctx); }
    },
    "smart-review": {
      tabLabel: "Smart Review",
      kicker: "Memory Science",
      title: "How Smart Review Makes Fixes Stick",
      render: function () {
        return (
          '<p style="margin:0;">Whenever you drop a consonant ending, misspell a dictation word, or miss a reading collocation, Syfour saves it to <strong>Smart Review</strong> and brings it back right before you forget.</p>' +
          '<div class="stack-sm">' +
            '<div class="coach-callout"><strong>●○○○ Stage 1 — New (Next day):</strong> Appears immediately after practice or mocks so you fix the habit while fresh.</div>' +
            '<div class="coach-callout"><strong>●●○○ Stage 2 — Learning (In 3 days):</strong> One quick active recall check (speak or type the exact fix).</div>' +
            '<div class="coach-callout"><strong>●●●○ Stage 3 — Almost there (In 7 days):</strong> Verifies you remember it a full week later without hints.</div>' +
            '<div class="coach-callout callout-ok"><strong>●●●● Stage 4 — Mastered (In 21 days):</strong> Cleared! If a mistake slips again later, it restarts at Stage 1 automatically.</div>' +
          "</div>"
        );
      }
    },
    "pte-vs-ielts": {
      tabLabel: "PTE vs IELTS",
      kicker: "Score Conversion",
      title: "PTE Academic vs. IELTS Band Conversion",
      render: function () {
        return (
          '<p style="margin:0;">Switching from IELTS? Use this comparison table to pick your starting target. Australian skilled visas set separate Reading, Writing, Speaking, and Listening floors.</p>' +
          '<div class="guide-table-wrap"><table class="guide-table" aria-label="PTE vs IELTS conversion table">' +
            "<thead><tr><th>IELTS Band</th><th>PTE Equivalent</th><th>Typical Goal</th></tr></thead>" +
            "<tbody>" +
              "<tr><td><strong>5.5</strong></td><td>42 – 49</td><td>Study in Australia (Student Visa 500 requires 47+)</td></tr>" +
              "<tr><td><strong>6.0</strong></td><td>50 – 57</td><td>Australia Work / Competent English baseline</td></tr>" +
              "<tr><td><strong>6.5</strong></td><td>58 – 64</td><td>Undergraduate / Postgraduate direct university entry</td></tr>" +
              "<tr><td><strong>7.0</strong></td><td>65 – 72</td><td>Australia Skilled PR (+10 pts) · UK / NZ / Canada</td></tr>" +
              "<tr><td><strong>7.5</strong></td><td>73 – 78</td><td>Competitive healthcare &amp; teaching registration</td></tr>" +
              "<tr><td><strong>8.0+</strong></td><td>79 – 90</td><td>Australia Skilled PR (+20 pts · Superior English)</td></tr>" +
            "</tbody>" +
          "</table></div>"
        );
      }
    },
    "sst-example": {
      tabLabel: "SST Example",
      kicker: "Worked Example",
      title: "Summarize Spoken Text: Step-by-Step Example",
      render: function () {
        return (
          '<p style="margin:0;">Keep your practice box blank so you synthesize ideas first — use this example to check what a clean <strong>50–70 word</strong> summary looks like.</p>' +
          '<div class="coach-callout"><strong>Step 1 — Capture 4–5 note phrases while listening:</strong><br>alpine snowmelt shifting 3 weeks earlier · spring floods waste water · summer irrigation shortfall · mountain towns build modular check-dams · store peak runoff for late season</div>' +
          '<div class="coach-callout callout-ok"><strong>Step 2 — 57-word summary (2/2 Form &amp; 2/2 Spelling):</strong><br><em>“Warming mountain winters are pushing alpine snowmelt three weeks earlier, creating spring overflow that escapes downstream before summer crops need water. Because dry-season river flow falls below irrigation demand, mountain districts are installing small modular check-dams and shaded storage basins to capture peak spring runoff and release reliable water through late-summer harvests.”</em></div>'
        );
      }
    },
    "swt-example": {
      tabLabel: "SWT Example",
      kicker: "Worked Example",
      title: "Summarize Written Text: One-Sentence Example",
      render: function () {
        return (
          '<p style="margin:0;">Compress the passage into <strong>strictly one complete sentence</strong> between <strong>5 and 75 words</strong> ending with a single full stop.</p>' +
          '<div class="coach-callout callout-ok"><strong>42-word single-sentence model:</strong><br><em>“Although remote work reduces daily commuting emissions and expands hiring across regions, cities must pair flexible office policies with affordable housing and neighborhood transit investment so local service workers are not priced out of suburban districts.”</em></div>' +
          '<div class="coach-callout callout-neutral"><strong>Clean structure:</strong> <code>Although [contrast], [main subject] [core action] so that [implication].</code></div>'
        );
      }
    },
    "essay-example": {
      tabLabel: "Essay Example",
      kicker: "Worked Example",
      title: "Write Essay: Clean 4-Paragraph Model (232 words)",
      render: function () {
        return (
          '<p style="margin:0;">Aim for <strong>200–300 words</strong> across 4 focused paragraphs with concrete examples — never paste memorized template openers.</p>' +
          '<div class="coach-callout callout-ok">' +
            "<p style='margin:0 0 8px'><strong>Paragraph 1 — Direct Thesis (~45w):</strong> Urban congestion pricing works best when paired with frequent public transit. While drivers initially resist toll charges, cities that reinvest fees into reliable buses and rail reduce commuting delays faster than road-widening projects ever achieve.</p>" +
            "<p style='margin:0 0 8px'><strong>Paragraph 2 — Main Argument + Concrete Example (~70w):</strong> Charging vehicles entering crowded downtown zones cuts unnecessary solo trips during peak hours. In Stockholm, a modest weekday cordon charge lowered central traffic by roughly one-fifth, which sped up delivery vans and cut ambulance response times without harming retail districts.</p>" +
            "<p style='margin:0 0 8px'><strong>Paragraph 3 — Trade-Off &amp; Solution (~70w):</strong> Critics rightly note that flat road fees can burden shift workers who live outside rail corridors. Governments can prevent unfair costs by exempting off-peak essential workers and dedicating toll revenue directly to outer-suburb express bus routes before enforcement begins.</p>" +
            "<p style='margin:0'><strong>Paragraph 4 — Concise Close (~47w):</strong> Ultimately, pricing scarce street space while expanding dependable transit alternatives makes daily travel faster and cleaner for both commuters and commercial traffic.</p>" +
          "</div>"
        );
      }
    },
    "di-outline": {
      tabLabel: "Describe Image",
      kicker: "Speaking Structure",
      title: "Describe Image: Natural 35-Second Speaking Outline",
      render: function () {
        return (
          '<p style="margin:0;">Skip stiff memorized scripts. Follow this clean 4-beat natural flow:</p>' +
          '<div class="stack-sm">' +
            '<div class="coach-callout"><strong>1. Subject (5s):</strong> Name what the visual shows — <em>“This bar chart compares clean electricity generation across four sources between 2019 and 2024.”</em></div>' +
            '<div class="coach-callout"><strong>2. Highest &amp; Lowest (10s):</strong> Cite standout values with real units — <em>“Solar led at 42 percent, whereas coal fell to 11 percent.”</em></div>' +
            '<div class="coach-callout"><strong>3. Key Trend (12s):</strong> Contrast two categories or changes — <em>“Wind climbed by 14 points, overtaking hydro after 2022.”</em></div>' +
            '<div class="coach-callout callout-ok"><strong>4. Takeaway (6s):</strong> Close cleanly before silence cutoff — <em>“Overall, renewable output nearly doubled while fossil fuels declined.”</em></div>' +
          "</div>"
        );
      }
    },
    "templates-why": {
      tabLabel: "Templates Warning",
      kicker: "Originality Tip",
      title: "Why Memorized Templates Score 0 for Content",
      render: function () {
        return (
          '<p style="margin:0;">PTE Academic uses originality checks alongside content rubrics on speaking and writing tasks. Recycled scripts that fit any prompt can zero out Content — which zeroes out the entire question.</p>' +
          '<div class="coach-callout callout-err"><strong>Flagged Script (Risky):</strong><br><em>“In the contemporary era, there is an ongoing debate. It is an undeniable fact that this essay will discuss both sides of this double-edged sword…”</em></div>' +
          '<div class="coach-callout callout-ok"><strong>Natural Response (High Score):</strong><br><em>“Expanding remote work lowers daily commute emissions, yet city centers must adjust commercial zoning into affordable apartments to remain vibrant.”</em></div>'
        );
      }
    },
    "solid-skills": {
      tabLabel: "How Skills Become 'Solid'",
      kicker: "Mastery Science",
      title: "How Skills Become 'Solid'",
      render: function () {
        return (
          '<p style="margin:0;">Doing well once right after seeing a tip is short-term performance — exam day tests what still holds up days later. Syfour guides every skill through four honest stages:</p>' +
          '<div class="stack-sm">' +
            '<div class="coach-callout"><strong>1. Practised</strong><br>You tried an exercise or Core Trick and built your first hands-on rep with the skill.</div>' +
            '<div class="coach-callout"><strong>2. Learned</strong><br>You are consistently accurate across recent reps, clearing the <strong>95%+ mastery threshold</strong>.</div>' +
            '<div class="coach-callout"><strong>3. On Track</strong><br>You re-verified the rule on a delayed follow-up check after time passed — proving it wasn\'t just short-term cramming.</div>' +
            '<div class="coach-callout callout-ok"><strong>4. Solid (7-Day Held)</strong><br>Proven unaided on fresh <em>apply</em> and <em>trap-resist</em> checks at least <strong>7 days after first learning</strong> — ensuring exam-day stability under stress.</div>' +
          "</div>" +
          '<div class="coach-callout callout-neutral"><strong>Why Lock It In checks appear on Home:</strong> When a 24h or 7-day check opens, one 45-second unaided check verifies real retention and moves that skill toward <strong>Solid (7-Day Held)</strong>.</div>'
        );
      }
    }
  };

  function closeGuideDrawer() {
    stopGuideDemoAudio();
    if (typeof document === "undefined") return;
    var wrap = document.getElementById("guideDrawer");
    if (!wrap || wrap.classList.contains("hidden")) return;
    wrap.classList.add("hidden");
    try {
      if (_guideReturnFocus && typeof _guideReturnFocus.focus === "function") _guideReturnFocus.focus();
    } catch (_e) {}
  }

  function renderGuideTopic(topic, opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var c = rememberCtx(o.ctx);
    var normTopic = (topic === "solid" || topic === "solid-mastery" || topic === "how-skills-become-solid") ? "solid-skills" : topic;
    var key = GUIDE_TOPICS[normTopic] ? normTopic : "visa-tiers";
    var def = GUIDE_TOPICS[key];

    stopGuideDemoAudio();

    var kickerEl = document.getElementById("guideDrawerKicker");
    var titleEl = document.getElementById("guideDrawerTitle");
    var tabsEl = document.getElementById("guideDrawerTabs");
    var bodyEl = document.getElementById("guideDrawerBody");

    if (kickerEl) kickerEl.textContent = def.kicker;
    if (titleEl) titleEl.textContent = def.title;

    var coreTabs = ["visa-tiers", "scoring", "solid-skills", "reading-guides", "smart-review", "pte-vs-ielts"];
    if (coreTabs.indexOf(key) < 0) coreTabs.push(key);

    if (tabsEl) {
      tabsEl.innerHTML = coreTabs
        .map(function (tKey) {
          var tDef = GUIDE_TOPICS[tKey];
          var active = tKey === key;
          return '<button type="button" class="guide-tab-pill ' + (active ? "active" : "") + '" role="tab" aria-selected="' + active + '" data-guide-topic="' + escHtml(tKey) + '">' + escHtml(tDef.tabLabel) + "</button>";
        })
        .join("");
      tabsEl.querySelectorAll("[data-guide-topic]").forEach(function (btn) {
        btn.onclick = function () {
          renderGuideTopic(btn.dataset.guideTopic, o);
        };
      });
    }

    if (bodyEl) {
      bodyEl.innerHTML = def.render(c, o);
      if (typeof def.onMount === "function") def.onMount(c, o);
    }
  }

  function openGuideDrawer(topic, opts) {
    if (typeof document === "undefined") return;
    var wrap = document.getElementById("guideDrawer");
    if (!wrap) return;

    if (!_guideDrawerBound) {
      _guideDrawerBound = true;
      var closeBtn = document.getElementById("btnCloseGuideDrawer");
      var doneBtn = document.getElementById("btnGuideDrawerDone");
      if (closeBtn) closeBtn.onclick = closeGuideDrawer;
      if (doneBtn) doneBtn.onclick = closeGuideDrawer;
      wrap.addEventListener("click", function (ev) {
        if (ev.target === wrap) closeGuideDrawer();
      });
      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && !ev.defaultPrevented && !wrap.classList.contains("hidden")) {
          if (hasHigherOverlayOpen("guideDrawer")) return;
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          closeGuideDrawer();
        }
      });
    }

    _guideReturnFocus = document.activeElement;
    renderGuideTopic(topic || "visa-tiers", opts);
    wrap.classList.remove("hidden");
    var drawerPanel = wrap.querySelector(".guide-drawer");
    if (drawerPanel) setTimeout(function () { try { drawerPanel.focus(); } catch (_e) {} }, 30);
  }

  // -------------------------------------------------------------------------
  // 4. Shared Goal, Accent, Gamification & Shell Sync Helpers
  // -------------------------------------------------------------------------

  var GOAL_CARDS = [
    {
      id: "au_student_500",
      title: "Study in Australia",
      sub: "Student Visa 500 · Overall 47+ (min 36 each skill)",
      badge: "Student 500",
      suggestedAccent: "en-AU",
      floors: { listening: 36, reading: 36, writing: 36, speaking: 36 },
      minOverall: 47
    },
    {
      id: "au_competent",
      title: "Australia Work / Basic Eligibility",
      sub: "Competent English · Listening 47, Reading 48, Writing 51, Speaking 54",
      badge: "Competent",
      suggestedAccent: "en-AU",
      floors: { listening: 47, reading: 48, writing: 51, speaking: 54 }
    },
    {
      id: "au_proficient",
      title: "Australia Skilled PR · +10 pts",
      sub: "Proficient English · Listening 58, Reading 59, Writing 69, Speaking 76",
      badge: "Popular · +10 pts",
      suggestedAccent: "en-AU",
      floors: { listening: 58, reading: 59, writing: 69, speaking: 76 }
    },
    {
      id: "au_superior",
      title: "Australia Skilled PR · +20 pts",
      sub: "Superior English · Listening 69, Reading 70, Writing 85, Speaking 88",
      badge: "Max Points · +20 pts",
      suggestedAccent: "en-AU",
      floors: { listening: 69, reading: 70, writing: 85, speaking: 88 }
    },
    {
      id: "global_65",
      title: "UK / Canada / NZ / University",
      sub: "Pick 50+, 65+, or 79+ in every skill",
      badge: "Global Target",
      suggestedAccent: "en-GB",
      floors: { listening: 65, reading: 65, writing: 65, speaking: 65 }
    },
    {
      id: "custom",
      title: "Custom score per skill",
      sub: "Set your own Listening, Reading, Writing & Speaking targets",
      badge: "Custom",
      suggestedAccent: "en-AU",
      floors: { listening: 65, reading: 65, writing: 65, speaking: 65 }
    }
  ];

  function resolveTargetInfo(d) {
    var t = (d && d.activeTarget && d.activeTarget.skillFloors) ? d.activeTarget : null;
    if (t) {
      var customF = (d && d.customSkillFloors) || null;
      var floors = t.id === "custom" && customF
        ? {
            listening: customF.listening || t.skillFloors.listening || 65,
            reading: customF.reading || t.skillFloors.reading || 65,
            writing: customF.writing || t.skillFloors.writing || 65,
            speaking: customF.speaking || t.skillFloors.speaking || 65
          }
        : t.skillFloors;
      return {
        id: t.id || d.targetPreset || "au_proficient",
        band: t.band || d.targetBand || 65,
        label: cleanNoLegacyDates(t.label || "Australia Skilled PR · +10 pts"),
        shortLabel: cleanNoLegacyDates(t.shortLabel || "Proficient (+10 pts)"),
        minOverall: t.minOverall || null,
        skillFloors: floors,
        note: cleanNoLegacyDates(t.note || "")
      };
    }
    var band = (d && d.targetBand) || 65;
    if (band === 79) {
      return {
        id: "au_superior",
        band: 79,
        label: "Australia Skilled PR · +20 pts (Superior English)",
        shortLabel: "Superior (+20 pts)",
        minOverall: null,
        skillFloors: { listening: 69, reading: 70, writing: 85, speaking: 88 },
        note: "You must reach each skill score separately: Listening 69, Reading 70, Writing 85, and Speaking 88."
      };
    }
    if (band === 50) {
      return {
        id: "au_competent",
        band: 50,
        label: "Australia Work & Eligibility (Competent English)",
        shortLabel: "Competent",
        minOverall: null,
        skillFloors: { listening: 47, reading: 48, writing: 51, speaking: 54 },
        note: "You must reach each skill score separately: Listening 47, Reading 48, Writing 51, and Speaking 54."
      };
    }
    return {
      id: "au_proficient",
      band: 65,
      label: "Australia Skilled PR · +10 pts (Proficient English)",
      shortLabel: "Proficient (+10 pts)",
      minOverall: null,
      skillFloors: { listening: 58, reading: 59, writing: 69, speaking: 76 },
      note: "You must reach each skill score separately: Listening 58, Reading 59, Writing 69, and Speaking 76."
    };
  }

  function extractGamifyStats(ctx) {
    var c = rememberCtx(ctx);
    var d = (c.state && c.state.dashboard) || {};
    var cr = d.continuousReadiness || {};
    var streak = typeof cr.streakDays === "number" ? cr.streakDays : (d.studyStreakDays || 0);
    var xpTotal = Math.max(typeof cr.xpTotal === "number" ? cr.xpTotal : 0, typeof d.xpTotal === "number" ? d.xpTotal : 0);
    var level = typeof cr.level === "number" ? cr.level : Math.max(1, Math.floor(xpTotal / 100) + 1);
    var levelTitle = cr.levelTitle || (level === 1 ? "Getting Started" : "Steady Builder");
    var xpInto = typeof cr.xpIntoLevel === "number" ? cr.xpIntoLevel : (xpTotal % 100);
    var xpToNext = typeof cr.xpToNextLevel === "number" ? cr.xpToNextLevel : (100 - xpInto);
    var pct = typeof cr.levelProgressPct === "number"
      ? cr.levelProgressPct
      : Math.min(100, Math.round((xpInto / Math.max(1, xpInto + xpToNext)) * 100));
    return {
      streak: streak,
      xpTotal: xpTotal,
      level: level,
      levelTitle: levelTitle,
      xpIntoLevel: xpInto,
      xpToNextLevel: xpToNext,
      levelProgressPct: pct
    };
  }

  function syncShellChrome(ctx) {
    if (typeof document === "undefined") return;
    var c = rememberCtx(ctx);
    var d = (c.state && c.state.dashboard) || {};
    var guest = isGuestUser(c);
    var g = extractGamifyStats(c);
    var target = resolveTargetInfo(d);

    var sbStreak = document.getElementById("sbStreak");
    var sbXp = document.getElementById("sbXp");
    var sbLevel = document.getElementById("sbLevel");
    var sbLevelNext = document.getElementById("sbLevelNext");
    var sbXpFill = document.getElementById("sbXpFill");
    var mobStreak = document.getElementById("mobStreak");
    var mobXp = document.getElementById("mobXp");
    var sbAvatar = document.getElementById("sidebarAvatar");
    var mobAvatar = document.getElementById("mobileAvatar");
    var sbName = document.getElementById("sidebarProfileName");
    var sbSub = document.getElementById("sidebarProfileSub");

    if (sbStreak) sbStreak.textContent = g.streak + (g.streak === 1 ? " day" : " days");
    if (sbXp) sbXp.textContent = g.xpTotal + " XP";
    if (sbLevel) sbLevel.textContent = "Level " + g.level;
    if (sbLevelNext) sbLevelNext.textContent = g.xpToNextLevel > 0 ? g.xpIntoLevel + " / " + (g.xpIntoLevel + g.xpToNextLevel) + " XP" : "Max Level";
    if (sbXpFill) sbXpFill.style.width = g.levelProgressPct + "%";
    if (mobStreak) mobStreak.textContent = String(g.streak);
    if (mobXp) mobXp.textContent = String(g.xpTotal);

    var rawName = guest ? "Guest" : (looksAutoHandle(d.displayName) ? ((c.state && c.state.auth && c.state.auth.email ? c.state.auth.email.split("@")[0] : "") || "Learner") : d.displayName);
    var avatarChar = rawName.slice(0, 1).toUpperCase() || "G";
    if (sbAvatar) sbAvatar.textContent = avatarChar;
    if (mobAvatar) mobAvatar.textContent = avatarChar;
    if (sbName) sbName.textContent = guest ? "Guest" : rawName;
    if (sbSub) sbSub.textContent = guest ? "Sign in to save" : target.shortLabel;
  }

  async function persistProfilePrefs(ctx, payload) {
    var c = rememberCtx(ctx);
    var hasConsentField = Boolean(payload && typeof payload.researchConsent === "boolean");
    var nextConsent = hasConsentField ? Boolean(payload.researchConsent) : undefined;
    if (payload.nepaliCoach !== undefined && c.state) {
      c.state.nepaliCoach = Boolean(payload.nepaliCoach);
      try { global.localStorage.setItem(NEPALI_STORAGE_KEY, c.state.nepaliCoach ? "1" : "0"); } catch (_e) {}
    }
    if (payload.preferredAccent && c.state) {
      c.state.raAccent = payload.preferredAccent;
      c.state.wfdAccent = payload.preferredAccent;
      try { global.localStorage.setItem(ACCENT_STORAGE_KEY, payload.preferredAccent); } catch (_e) {}
    }
    if (payload.smartReminders !== undefined) {
      try { global.localStorage.setItem(REMINDERS_STORAGE_KEY, payload.smartReminders ? "1" : "0"); } catch (_e) {}
    }
    if (hasConsentField && c.state && c.state.dashboard) {
      c.state.dashboard.researchConsent = nextConsent;
    }
    var res;
    if (typeof c.saveProfilePrefs === "function") {
      res = await c.saveProfilePrefs(payload);
    } else {
      var body = Object.assign({ learnerId: getLearnerId(c) }, payload);
      res = await callApi(c, "/api/student/profile", body);
      await refreshDash(c).catch(function () {});
      syncShellChrome(c);
    }
    if (hasConsentField && c.state && c.state.dashboard) {
      var resolvedConsent = res && typeof res.researchConsent === "boolean"
        ? res.researchConsent
        : (res && res.profilePrefs && typeof res.profilePrefs.researchConsent === "boolean"
          ? res.profilePrefs.researchConsent
          : nextConsent);
      c.state.dashboard.researchConsent = Boolean(resolvedConsent);
      if (c.state.dashboard.profilePrefs && typeof c.state.dashboard.profilePrefs === "object") {
        c.state.dashboard.profilePrefs.researchConsent = Boolean(resolvedConsent);
      }
    }
    return res;
  }

  // -------------------------------------------------------------------------
  // 5. Guided 5-Step Onboarding View (`renderOnboarding(container, ctx)`)
  // -------------------------------------------------------------------------

  function initOnboardingDraft(ctx) {
    var c = rememberCtx(ctx);
    var d = (c.state && c.state.dashboard) || {};
    var target = resolveTargetInfo(d);
    if (_onboardingDraft) return _onboardingDraft;
    try {
      var saved = global.sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (saved) {
        _onboardingDraft = JSON.parse(saved);
        if (_onboardingDraft && typeof _onboardingDraft.researchConsent !== "boolean") {
          _onboardingDraft.researchConsent = Boolean(d.researchConsent);
        }
        return _onboardingDraft;
      }
    } catch (_e) {}
    _onboardingDraft = {
      targetPreset: target.id || "au_proficient",
      globalTier: target.id === "global_79" ? "global_79" : target.id === "uniform_50" ? "uniform_50" : "global_65",
      customFloors: Object.assign({ listening: 65, reading: 65, writing: 65, speaking: 65 }, d.customSkillFloors || {}),
      priorTestType: d.priorTestType || "brand_new",
      priorPte: Object.assign({ listening: "", reading: "", writing: "", speaking: "" }, (d.priorScores && d.priorTestType === "prior_pte") ? d.priorScores : {}),
      priorIelts: (d.priorScores && d.priorScores.ielts) ? String(d.priorScores.ielts) : "6.5",
      examDate: d.examDate || "",
      examDateUnsure: !d.examDate,
      dailyStudyMinutes: d.dailyStudyMinutes || 45,
      weeklyMockGoal: typeof d.weeklyMockGoal === "number" ? d.weeklyMockGoal : 1,
      displayName: looksAutoHandle(d.displayName) ? "" : (d.displayName || ""),
      preferredAccent: d.preferredAccent || (c.state && c.state.raAccent) || "en-AU",
      accentTouched: false,
      nepaliCoach: typeof d.nepaliCoach === "boolean" ? d.nepaliCoach : Boolean(c.state && c.state.nepaliCoach),
      researchConsent: Boolean(d.researchConsent),
      primaryWorry: d.primaryWorry || "speaking_fluency"
    };
    return _onboardingDraft;
  }

  function saveOnboardingDraft() {
    try {
      if (_onboardingDraft) global.sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(_onboardingDraft));
    } catch (_e) {}
  }

  function effectiveOnboardingPreset(draft) {
    if (draft.targetPreset === "global_65" || draft.targetPreset === "global_79" || draft.targetPreset === "uniform_50") {
      return draft.globalTier || "global_65";
    }
    return draft.targetPreset || "au_proficient";
  }

  function renderOnboarding(container, ctx) {
    var c = rememberCtx(ctx);
    var host = container || (typeof document !== "undefined" ? document.getElementById("view-onboarding") : null);
    if (!host) return;
    ensureRootUiStyles();

    var draft = initOnboardingDraft(c);
    var step = Math.max(1, Math.min(5, _onboardingStep || 1));
    var guest = isGuestUser(c);
    var pct = Math.round((step / 5) * 100);

    var stepperHtml =
      '<div class="onb-stepper">' +
        '<div class="onb-stepper-meta">' +
          "<span>Step " + step + " of 5</span>" +
          '<button type="button" class="btn btn-ghost btn-sm" id="btnObSkipAll">Skip setup</button>' +
        "</div>" +
        '<div class="onb-progress-track" role="progressbar" aria-valuemin="1" aria-valuemax="5" aria-valuenow="' + step + '">' +
          '<div class="onb-progress-fill" style="width:' + pct + '%"></div>' +
        "</div>" +
      "</div>";

    var bodyHtml = "";
    var explainerLink = "";

    if (step === 1) {
      explainerLink = '<button type="button" class="guide-trigger-link" data-ob-guide="visa-tiers">' + iconSvg(c, "info") + "Not sure? Compare visa requirements →</button>";
      var isGlobal = draft.targetPreset === "global_65" || draft.targetPreset === "global_79" || draft.targetPreset === "uniform_50";
      bodyHtml =
        '<h1 class="onb-question">What are you taking PTE Academic for?</h1>' +
        '<p class="card-sub">Pick your main goal — we\'ll tailor your skill targets and daily plan. You can change this anytime.</p>' +
        '<div class="choice-grid">' +
        GOAL_CARDS.map(function (g) {
          var selected = g.id === "global_65" ? isGlobal : draft.targetPreset === g.id;
          return (
            '<button type="button" class="choice-card ' + (selected ? "selected" : "") + '" data-ob-goal="' + escHtml(g.id) + '" aria-pressed="' + selected + '">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;">' +
                '<span class="choice-card-title">' + escHtml(g.title) + "</span>" +
                '<span class="chip ' + (selected ? "chip-blue" : "chip-neutral") + '">' + escHtml(g.badge) + "</span>" +
              "</div>" +
              '<span class="choice-card-sub">' + escHtml(g.sub) + "</span>" +
            "</button>"
          );
        }).join("") +
        "</div>" +
        (isGlobal
          ? '<div class="coach-callout" style="margin-top:14px;">' +
              '<div class="field-label" style="margin-bottom:8px;">Minimum score needed per skill</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                [["uniform_50", "50+ Each Skill"], ["global_65", "65+ Each Skill"], ["global_79", "79+ Each Skill"]].map(function (pair) {
                  var on = (draft.globalTier || "global_65") === pair[0];
                  return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-global-tier="' + pair[0] + '">' + pair[1] + "</button>";
                }).join("") +
              "</div>" +
            "</div>"
          : "") +
        (draft.targetPreset === "custom"
          ? '<div class="coach-callout" style="margin-top:14px;">' +
              '<div class="field-label">Set your custom target (10–90)</div>' +
              '<div class="custom-scores-grid">' +
                [["listening", "Listening"], ["reading", "Reading"], ["writing", "Writing"], ["speaking", "Speaking"]].map(function (sk) {
                  return '<div><label class="field-label" for="obFloor_' + sk[0] + '">' + sk[1] + '</label><input type="number" min="10" max="90" id="obFloor_' + sk[0] + '" data-ob-floor="' + sk[0] + '" class="input-area input-compact" value="' + escHtml(draft.customFloors[sk[0]] || 65) + '" /></div>';
                }).join("") +
              "</div>" +
            "</div>"
          : "");
    } else if (step === 2) {
      explainerLink = '<button type="button" class="guide-trigger-link" data-ob-guide="pte-vs-ielts">' + iconSvg(c, "info") + "See how IELTS bands map to PTE 10–90 →</button>";
      var ieltsMap = { "5.5": "42–49", "6.0": "50–57", "6.5": "58–64", "7.0": "65–72", "7.5": "73–78", "8.0": "79–84", "8.5": "85–90" };
      bodyHtml =
        '<h1 class="onb-question">Have you taken PTE or IELTS before?</h1>' +
        '<p class="card-sub">Totally optional — sharing your starting point helps us suggest your best first drills.</p>' +
        '<div class="choice-grid">' +
          [
            ["brand_new", "Brand new to PTE", "Starting fresh — guide me from step one"],
            ["prior_pte", "Taken PTE before", "Enter my recent Listening / Reading / Writing / Speaking scores"],
            ["prior_ielts", "Switching from IELTS", "Map my recent IELTS band onto the PTE scale"],
            ["unsure", "I'm not sure", "Skip this — let a quick check measure my baseline"]
          ].map(function (opt) {
            var selected = draft.priorTestType === opt[0];
            return (
              '<button type="button" class="choice-card ' + (selected ? "selected" : "") + '" data-ob-prior="' + opt[0] + '" aria-pressed="' + selected + '">' +
                '<span class="choice-card-title">' + escHtml(opt[1]) + "</span>" +
                '<span class="choice-card-sub">' + escHtml(opt[2]) + "</span>" +
              "</button>"
            );
          }).join("") +
        "</div>" +
        (draft.priorTestType === "prior_pte"
          ? '<div class="coach-callout" style="margin-top:14px;">' +
              '<div class="field-label">Your last PTE scores (optional)</div>' +
              '<div class="custom-scores-grid">' +
                [["listening", "Listening"], ["reading", "Reading"], ["writing", "Writing"], ["speaking", "Speaking"]].map(function (sk) {
                  return '<div><label class="field-label" for="obPrior_' + sk[0] + '">' + sk[1] + '</label><input type="number" min="10" max="90" placeholder="e.g. 60" id="obPrior_' + sk[0] + '" data-ob-prior-pte="' + sk[0] + '" class="input-area input-compact" value="' + escHtml(draft.priorPte[sk[0]] || "") + '" /></div>';
                }).join("") +
              "</div>" +
            "</div>"
          : "") +
        (draft.priorTestType === "prior_ielts"
          ? '<div class="coach-callout" style="margin-top:14px;">' +
              '<div class="field-label" style="margin-bottom:8px;">Your most recent IELTS band</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                Object.keys(ieltsMap).map(function (band) {
                  var on = draft.priorIelts === band;
                  return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-ielts="' + band + '">IELTS ' + band + "</button>";
                }).join("") +
              "</div>" +
              '<div style="font-size:13px;color:var(--blue);font-weight:700;margin-top:10px;">Equivalent PTE Academic range: ~' + escHtml(ieltsMap[draft.priorIelts] || "58–64") + " / 90</div>" +
            "</div>"
          : "");
    } else if (step === 3) {
      explainerLink = '<button type="button" class="guide-trigger-link" data-ob-guide="scoring">' + iconSvg(c, "info") + "How PTE scoring &amp; timelines work →</button>";
      bodyHtml =
        '<h1 class="onb-question">Do you have a target exam date in mind?</h1>' +
        '<p class="card-sub">We\'ll pace your study phases around exam day. Not booked yet? No problem!</p>' +
        '<div class="stack-sm" style="margin-top:16px;">' +
          '<div>' +
            '<label for="obExamDateInput" class="field-label">Target PTE Exam Date</label>' +
            '<input type="date" id="obExamDateInput" class="input-area" min="' + todayYmd() + '" value="' + escHtml(draft.examDateUnsure ? "" : draft.examDate) + '" style="max-width:280px;" />' +
          "</div>" +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
            [
              [addDaysYmd(14), "In 2 weeks"],
              [addDaysYmd(30), "In 1 month"],
              [addDaysYmd(60), "In 2 months"],
              [addDaysYmd(90), "In 3 months"]
            ].map(function (qp) {
              var on = !draft.examDateUnsure && draft.examDate === qp[0];
              return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-date-quick="' + qp[0] + '">' + qp[1] + "</button>";
            }).join("") +
            '<button type="button" class="btn btn-sm ' + (draft.examDateUnsure ? "btn-primary" : "btn-secondary") + '" id="btnObDateUnsure">I\'m not sure yet</button>' +
          "</div>" +
        "</div>";
    } else if (step === 4) {
      explainerLink = '<button type="button" class="guide-trigger-link" data-ob-guide="smart-review">' + iconSvg(c, "info") + "How Smart Review + weekly mocks build speed →</button>";
      bodyHtml =
        '<h1 class="onb-question">How much time can you realistically study?</h1>' +
        '<p class="card-sub">Short daily habits plus regular timed checks build score momentum steadily.</p>' +
        '<div class="stack" style="margin-top:16px;">' +
          "<div>" +
            '<div class="field-label" style="margin-bottom:8px;">Daily study time</div>' +
            '<div class="choice-grid" style="margin-top:0;">' +
              [
                [20, "20 min / day", "Light daily maintenance"],
                [45, "45 min / day", "Recommended steady pace"],
                [60, "1 hr / day", "Focused score builder"],
                [120, "2 hrs / day", "Intensive fast-track sprint"]
              ].map(function (m) {
                var selected = Number(draft.dailyStudyMinutes) === m[0];
                return '<button type="button" class="choice-card ' + (selected ? "selected" : "") + '" data-ob-mins="' + m[0] + '"><span class="choice-card-title">' + m[1] + '</span><span class="choice-card-sub">' + m[2] + "</span></button>";
              }).join("") +
            "</div>" +
          "</div>" +
          "<div>" +
            '<div class="field-label" style="margin-bottom:8px;">Weekly timed mock goal</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              [[1, "1 mock / week (Recommended)"], [2, "2 mocks / week"], [0, "Flexible"]].map(function (wk) {
                var on = Number(draft.weeklyMockGoal) === wk[0];
                return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-mocks="' + wk[0] + '">' + wk[1] + "</button>";
              }).join("") +
            "</div>" +
          "</div>" +
        "</div>";
    } else {
      explainerLink = '<button type="button" class="guide-trigger-link" data-ob-guide="reading-guides">' + iconSvg(c, "info") + "Preview interactive Reading Guides →</button>";
      bodyHtml =
        '<h1 class="onb-question">How should Syfour coach you?</h1>' +
        '<p class="card-sub">Personalize your voice accent, feedback helper, and focus area.</p>' +
        '<div class="stack-sm" style="margin-top:16px;">' +
          '<div>' +
            '<label for="obNameInput" class="field-label">Your first name (optional)</label>' +
            '<input type="text" id="obNameInput" class="input-area input-compact" placeholder="e.g. Aarav (or leave blank for Guest)" value="' + escHtml(draft.displayName) + '" style="max-width:340px;" />' +
          "</div>" +
          '<div>' +
            '<div class="field-label" style="margin-bottom:8px;">Default voice accent</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              [["en-AU", "Australian"], ["en-GB", "British"], ["en-US", "American"], ["en-IN", "South Asian"]].map(function (ac) {
                var on = draft.preferredAccent === ac[0];
                return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-accent="' + ac[0] + '">' + ac[1] + "</button>";
              }).join("") +
            "</div>" +
          "</div>" +
          '<label class="nepali-opt-row">' +
            '<input type="checkbox" id="obNepaliToggle" ' + (draft.nepaliCoach ? "checked" : "") + " />" +
            '<div><strong>नेपालीमा बुझ्नुहोस् (Nepali Coach helper)</strong><small>Show concise 1–2 line Nepali takeaways inside AI Coach feedback while keeping all practice &amp; exam audio 100% English.</small></div>' +
          "</label>" +
          '<div>' +
            '<div class="field-label" style="margin-bottom:8px;">Biggest worry right now</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              [
                ["speaking_fluency", "Speaking fluency"],
                ["templates", "Avoiding templates"],
                ["listening_speed", "Listening speed"],
                ["writing_limits", "Writing word limits"],
                ["time_management", "Time management"]
              ].map(function (w) {
                var on = draft.primaryWorry === w[0];
                return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-ob-worry="' + w[0] + '">' + escHtml(w[1]) + "</button>";
              }).join("") +
            "</div>" +
          "</div>" +
          '<label class="nepali-opt-row pte-consent-card">' +
            '<input type="checkbox" id="obResearchConsentToggle" ' + (draft.researchConsent ? "checked" : "") + " />" +
            '<div><strong>Help Improve Syfour Learning Science (Optional Anonymous Study)</strong><small>Allow Syfour to include your anonymous study timing, spacing intervals, and teaching-format comparisons (attested learning-science research). Unchecked by default; toggle anytime.</small></div>' +
          "</label>" +
        "</div>";
    }

    host.innerHTML =
      '<div class="onboarding-shell">' +
        stepperHtml +
        '<div class="card onb-card">' +
          bodyHtml +
          explainerLink +
          '<div class="onb-actions">' +
            (step > 1 ? '<button type="button" class="btn btn-secondary" id="btnObBack">' + iconSvg(c, "left") + "Back</button>" : "<span></span>") +
            '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
              (step < 5
                ? '<button type="button" class="btn btn-ghost" id="btnObSkipStep">Skip</button><button type="button" class="btn btn-primary" id="btnObNext">Continue' + iconSvg(c, "right") + "</button>"
                : (guest ? '<button type="button" class="btn btn-secondary" id="btnObCreateAccount">Create free account to save</button>' : "") +
                  '<button type="button" class="btn btn-emerald" id="btnObFinish">Finish &amp; open Home' + iconSvg(c, "right") + "</button>") +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var buildSavePayload = function () {
      var preset = effectiveOnboardingPreset(draft);
      var goalCard = GOAL_CARDS.find(function (g) { return g.id === draft.targetPreset; });
      var priorScores = null;
      if (draft.priorTestType === "prior_pte") {
        priorScores = {};
        ["listening", "reading", "writing", "speaking"].forEach(function (k) {
          var n = Number(draft.priorPte[k]);
          if (Number.isFinite(n) && n >= 10 && n <= 90) priorScores[k] = n;
        });
      } else if (draft.priorTestType === "prior_ielts") {
        priorScores = { ielts: Number(draft.priorIelts) || 6.5 };
      }
      return {
        targetPreset: preset,
        goalPurpose: goalCard ? goalCard.title : preset,
        customSkillFloors: preset === "custom" ? draft.customFloors : null,
        priorTestType: draft.priorTestType,
        priorScores: priorScores,
        examDate: draft.examDateUnsure ? null : (draft.examDate || null),
        dailyStudyMinutes: Number(draft.dailyStudyMinutes) || 45,
        weeklyMockGoal: Number(draft.weeklyMockGoal),
        displayName: (draft.displayName || "").trim() || undefined,
        preferredAccent: draft.preferredAccent || "en-AU",
        nepaliCoach: Boolean(draft.nepaliCoach),
        researchConsent: Boolean(draft.researchConsent),
        primaryWorry: draft.primaryWorry,
        onboardingCompletedAt: new Date().toISOString()
      };
    };

    host.querySelectorAll("[data-ob-guide]").forEach(function (btn) {
      btn.onclick = function () { openGuideDrawer(btn.dataset.obGuide, { ctx: c }); };
    });

    host.querySelectorAll("[data-ob-goal]").forEach(function (btn) {
      btn.onclick = function () {
        draft.targetPreset = btn.dataset.obGoal;
        var card = GOAL_CARDS.find(function (g) { return g.id === draft.targetPreset; });
        if (card && !draft.accentTouched && card.suggestedAccent) {
          draft.preferredAccent = card.suggestedAccent;
        }
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    host.querySelectorAll("[data-ob-global-tier]").forEach(function (btn) {
      btn.onclick = function () {
        draft.globalTier = btn.dataset.obGlobalTier;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    host.querySelectorAll("[data-ob-floor]").forEach(function (inp) {
      inp.oninput = function () {
        draft.customFloors[inp.dataset.obFloor] = Math.max(10, Math.min(90, Math.round(Number(inp.value) || 65)));
        saveOnboardingDraft();
      };
    });

    host.querySelectorAll("[data-ob-prior]").forEach(function (btn) {
      btn.onclick = function () {
        draft.priorTestType = btn.dataset.obPrior;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    host.querySelectorAll("[data-ob-prior-pte]").forEach(function (inp) {
      inp.oninput = function () {
        draft.priorPte[inp.dataset.obPriorPte] = inp.value;
        saveOnboardingDraft();
      };
    });

    host.querySelectorAll("[data-ob-ielts]").forEach(function (btn) {
      btn.onclick = function () {
        draft.priorIelts = btn.dataset.obIelts;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    var dateInp = document.getElementById("obExamDateInput");
    if (dateInp) {
      dateInp.onchange = function () {
        draft.examDate = dateInp.value;
        draft.examDateUnsure = !dateInp.value;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    }

    host.querySelectorAll("[data-ob-date-quick]").forEach(function (btn) {
      btn.onclick = function () {
        draft.examDate = btn.dataset.obDateQuick;
        draft.examDateUnsure = false;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    var dateUnsureBtn = document.getElementById("btnObDateUnsure");
    if (dateUnsureBtn) {
      dateUnsureBtn.onclick = function () {
        draft.examDate = "";
        draft.examDateUnsure = true;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    }

    host.querySelectorAll("[data-ob-mins]").forEach(function (btn) {
      btn.onclick = function () {
        draft.dailyStudyMinutes = Number(btn.dataset.obMins);
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    host.querySelectorAll("[data-ob-mocks]").forEach(function (btn) {
      btn.onclick = function () {
        draft.weeklyMockGoal = Number(btn.dataset.obMocks);
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    var nameInp = document.getElementById("obNameInput");
    if (nameInp) {
      nameInp.oninput = function () {
        draft.displayName = nameInp.value;
        saveOnboardingDraft();
      };
    }

    host.querySelectorAll("[data-ob-accent]").forEach(function (btn) {
      btn.onclick = function () {
        draft.preferredAccent = btn.dataset.obAccent;
        draft.accentTouched = true;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    var nepChk = document.getElementById("obNepaliToggle");
    if (nepChk) {
      nepChk.onchange = function () {
        draft.nepaliCoach = Boolean(nepChk.checked);
        saveOnboardingDraft();
      };
    }

    var resChk = document.getElementById("obResearchConsentToggle");
    if (resChk) {
      resChk.onchange = function () {
        draft.researchConsent = Boolean(resChk.checked);
        saveOnboardingDraft();
      };
    }

    host.querySelectorAll("[data-ob-worry]").forEach(function (btn) {
      btn.onclick = function () {
        draft.primaryWorry = btn.dataset.obWorry;
        saveOnboardingDraft();
        renderOnboarding(host, c);
      };
    });

    var backBtn = document.getElementById("btnObBack");
    if (backBtn) backBtn.onclick = function () { _onboardingStep = Math.max(1, step - 1); renderOnboarding(host, c); };

    var nextBtn = document.getElementById("btnObNext");
    if (nextBtn) nextBtn.onclick = function () { _onboardingStep = Math.min(5, step + 1); renderOnboarding(host, c); };

    var skipStepBtn = document.getElementById("btnObSkipStep");
    if (skipStepBtn) skipStepBtn.onclick = function () { _onboardingStep = Math.min(5, step + 1); renderOnboarding(host, c); };

    var skipAllBtn = document.getElementById("btnObSkipAll");
    if (skipAllBtn) {
      skipAllBtn.onclick = async function () {
        try { global.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY); } catch (_e) {}
        _onboardingDraft = null;
        _profileDraft = null;
        _onboardingStep = 1;
        await persistProfilePrefs(c, { onboardingCompletedAt: new Date().toISOString() }).catch(function () {});
        navigateTo(c, "home");
      };
    }

    var finishBtn = document.getElementById("btnObFinish");
    if (finishBtn) {
      finishBtn.onclick = function () {
        setBusy(finishBtn, "Saving plan…", async function () {
          try {
            await persistProfilePrefs(c, buildSavePayload());
            try { global.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY); } catch (_e) {}
            _onboardingDraft = null;
            _profileDraft = null;
            _onboardingStep = 1;
            showToast(c, "Your personalized PTE study plan is ready!", "ok");
            navigateTo(c, "home");
          } catch (err) {
            showToast(c, "Couldn't save preferences: " + err.message, "err");
          }
        });
      };
    }

    var createAcctBtn = document.getElementById("btnObCreateAccount");
    if (createAcctBtn) {
      createAcctBtn.onclick = async function () {
        await persistProfilePrefs(c, buildSavePayload()).catch(function () {});
        _profileDraft = null;
        openAuthModal(c, { reason: "targets", tab: "signup" });
      };
    }
  }

  // -------------------------------------------------------------------------
  // 6. Bright Gamified Home View (`renderHome(container, ctx)`)
  // -------------------------------------------------------------------------

  var AD_FLOW_COPY = {
    "read-aloud": {
      title: "Read Aloud Pronunciation Check",
      triedLabel: "Started with Read Aloud",
      nextWins: [
        { title: "Write from Dictation", sub: "2-min listening & spelling precision check", cta: "Try Dictation", action: { kind: "session", id: "write-from-dictation" } },
        { title: "25-min Express Mock", sub: "Check all 4 skills & unlock your readiness curve", cta: "Start Express Mock", action: { kind: "exam", mode: "quick_express_mock" } }
      ]
    },
    "describe-image": {
      title: "Describe Image Speaking Studio",
      triedLabel: "Started with Describe Image",
      nextWins: [
        { title: "Read Aloud Clarity", sub: "3-min word-by-word consonant & pacing check", cta: "Try Read Aloud", action: { kind: "session", id: "read-aloud" } },
        { title: "25-min Express Mock", sub: "Measure all 4 PTE skills under real timing", cta: "Start Express Mock", action: { kind: "exam", mode: "quick_express_mock" } }
      ]
    },
    "express-mock": {
      title: "25-min Express Mock",
      triedLabel: "Started with Express Mock",
      nextWins: [
        { title: "Read Aloud Word Check", sub: "Pinpoint dropped endings with instant word audio", cta: "Try Read Aloud", action: { kind: "session", id: "read-aloud" } },
        { title: "Write from Dictation", sub: "Boost Listening & Writing with 4 English accents", cta: "Try Dictation", action: { kind: "session", id: "write-from-dictation" } }
      ]
    },
    "writing-check": {
      title: "Essay & Summary Writing Coach",
      triedLabel: "Started with Writing Coach",
      nextWins: [
        { title: "Read Aloud Clarity", sub: "Fast 3-min speaking & reading warmup", cta: "Try Read Aloud", action: { kind: "session", id: "read-aloud" } },
        { title: "Writing Sprint", sub: "Timed 1-sentence summary + full essay practice", cta: "Start Writing Sprint", action: { kind: "exam", mode: "section_sprint", sprintSection: "writing" } }
      ]
    },
    "wfd": {
      title: "Write from Dictation",
      triedLabel: "Started with Write from Dictation",
      nextWins: [
        { title: "Repeat Sentence Ladder", sub: "Train short-term listening recall from 7 to 16 words", cta: "Try Repeat Sentence", action: { kind: "session", id: "repeat-sentence" } },
        { title: "25-min Express Mock", sub: "Get your 10–90 score forecast across all 4 skills", cta: "Start Express Mock", action: { kind: "exam", mode: "quick_express_mock" } }
      ]
    },
    "repeat-sentence": {
      title: "Repeat Sentence Memory Ladder",
      triedLabel: "Started with Repeat Sentence",
      nextWins: [
        { title: "Read Aloud Clarity", sub: "Word-by-word pronunciation check", cta: "Try Read Aloud", action: { kind: "session", id: "read-aloud" } },
        { title: "Write from Dictation", sub: "Lock in plural & past-tense listening accuracy", cta: "Try Dictation", action: { kind: "session", id: "write-from-dictation" } }
      ]
    },
    "asq": {
      title: "Answer Short Question Rapid-Fire",
      triedLabel: "Started with Answer Short Question",
      nextWins: [
        { title: "Repeat Sentence", sub: "Build listening memory up to 16 words", cta: "Try Repeat Sentence", action: { kind: "session", id: "repeat-sentence" } },
        { title: "25-min Express Mock", sub: "See where you stand across all 4 skills", cta: "Start Express Mock", action: { kind: "exam", mode: "quick_express_mock" } }
      ]
    },
    "reading": {
      title: "Reading Fill in the Blanks",
      triedLabel: "Started with Reading Practice",
      nextWins: [
        { title: "Read Aloud Clarity", sub: "High-impact fluency boost for Reading + Speaking", cta: "Try Read Aloud", action: { kind: "session", id: "read-aloud" } },
        { title: "Reading Sprint", sub: "12-minute timed Reading challenge", cta: "Start Reading Sprint", action: { kind: "exam", mode: "section_sprint", sprintSection: "reading" } }
      ]
    }
  };

  function skillRecommendedSession(skillKey) {
    if (skillKey === "speaking") return "read-aloud";
    if (skillKey === "writing") return "write-essay";
    if (skillKey === "reading") return "fill-in-blanks";
    return "write-from-dictation";
  }

  function buildContinuousFallback(d, target) {
    var cr = d && d.continuousReadiness;
    if (cr && typeof cr === "object") return cr;

    var hasHist = Boolean(d && d.overallScore != null && d.hasRealHistory !== false);
    var comm = {
      speaking: hasHist && d.communicativeSkills && typeof d.communicativeSkills.speaking === "number" ? d.communicativeSkills.speaking : null,
      writing: hasHist && d.communicativeSkills && typeof d.communicativeSkills.writing === "number" ? d.communicativeSkills.writing : null,
      reading: hasHist && d.communicativeSkills && typeof d.communicativeSkills.reading === "number" ? d.communicativeSkills.reading : null,
      listening: hasHist && d.communicativeSkills && typeof d.communicativeSkills.listening === "number" ? d.communicativeSkills.listening : null
    };
    var gaps = ["speaking", "writing", "reading", "listening"].map(function (sk) {
      var val = comm[sk];
      var fl = target.skillFloors[sk] || 65;
      return { sk: sk, val: val, gap: val != null ? fl - val : 0 };
    }).sort(function (a, b) { return b.gap - a.gap; });
    var weakest = gaps[0];
    var largestGap = weakest && weakest.val != null ? Math.max(0, weakest.gap) : 0;
    var allMet = hasHist && gaps.every(function (g) { return g.val != null && g.gap <= 0; }) && (!target.minOverall || d.overallScore >= target.minOverall);
    var dailyMins = (d && d.dailyStudyMinutes) || 45;
    var vel = Math.round(Math.min(5.5, Math.max(1.2, 0.6 + dailyMins / 18)) * 10) / 10;
    var etaDays = hasHist ? (allMet ? 0 : Math.max(4, Math.ceil((largestGap / vel) * 7))) : null;
    var readyDate = etaDays != null ? addDaysYmd(etaDays) : null;
    var examDate = (d && d.examDate) || null;
    var deltaExam = readyDate && examDate ? Math.round((Date.parse(examDate + "T12:00:00Z") - Date.parse(readyDate + "T12:00:00Z")) / 86400000) : null;
    var onTrack = !hasHist ? "no_date" : allMet ? "ready" : !examDate ? "no_date" : deltaExam >= 5 ? "ahead" : deltaExam >= -2 ? "on_track" : "behind";

    return {
      source: hasHist ? "mock_only" : "none",
      hasRealHistory: hasHist,
      hasPracticeSignals: (d && d.uniqueItemsPracticed > 0) || false,
      overallScore: hasHist ? d.overallScore : null,
      confidenceBand: hasHist ? { low: Math.max(10, d.overallScore - 4), high: Math.min(90, d.overallScore + 4) } : null,
      communicativeSkills: comm,
      weakestSkill: weakest ? weakest.sk : null,
      largestGapPoints: largestGap,
      allTargetsMet: allMet,
      readinessPct: hasHist ? Math.min(100, Math.round((d.overallScore / (target.minOverall || target.band || 65)) * 100)) : 0,
      velocityPtsPerWeek: vel,
      velocitySource: "estimated_pace",
      projectedReadyDate: readyDate,
      daysDeltaVsExam: deltaExam,
      onTrack: onTrack,
      verdict: hasHist
        ? (allMet ? "Target met across every skill!" : largestGap + " pts left in " + (weakest ? weakest.sk : "your focus skill") + " — projected ready around " + fmtDateShort(readyDate) + ".")
        : "Complete two quick practice sessions or a 25-min Express Mock to unlock your readiness forecast.",
      sprintPlan: [
        { phase: 1, title: "Phase 1: Core Foundations", subtitle: "Fix top skill bottlenecks with focused daily sessions.", weeklyGoal: dailyMins + " min/day + 1 mock/wk", isCurrent: true },
        { phase: 2, title: "Phase 2: Timed Skill Sprints", subtitle: "Build speed under section clocks and clear Smart Review.", weeklyGoal: "Timed sprints + weekly mock", isCurrent: false },
        { phase: 3, title: "Phase 3: Full Exam Stamina", subtitle: "Full test endurance and final pronunciation polish.", weeklyGoal: "Full mock + light review", isCurrent: false }
      ],
      xpTotal: (d && d.xpTotal) || 0,
      level: 1,
      levelTitle: "Getting Started",
      xpIntoLevel: 0,
      xpToNextLevel: 100,
      levelProgressPct: 0,
      streakDays: (d && d.studyStreakDays) || 0,
      mocksThisWeek: 0,
      practiceThisWeek: 0,
      smartNudge: null
    };
  }

  function buildForecastTrajectorySvg(d, cr, target) {
    var snaps = Array.isArray(d && d.readinessSnapshots) && d.readinessSnapshots.length > 0
      ? d.readinessSnapshots
          .filter(function (s) { return s && typeof s.overallScore === "number"; })
          .slice(-6)
          .map(function (s) { return { label: fmtDateShort(s.date), score: Math.round(s.overallScore) }; })
      : (Array.isArray(d && d.history) ? d.history : [])
          .filter(function (h) { return h && typeof h.overallScore === "number"; })
          .slice(-6)
          .map(function (h, i) { return { label: h.completedAt ? fmtDateShort(h.completedAt) : "M" + (i + 1), score: Math.round(h.overallScore) }; });

    if (snaps.length === 0 && typeof cr.overallScore === "number") {
      snaps = [{ label: "Today", score: Math.round(cr.overallScore) }];
    }
    if (snaps.length === 0) return "";

    var floorAvg = Math.round((target.skillFloors.listening + target.skillFloors.reading + target.skillFloors.writing + target.skillFloors.speaking) / 4);
    var targetLine = target.minOverall || (target.id === "custom" ? floorAvg : target.band || 65);
    var latest = snaps[snaps.length - 1];
    var hasProjection = Boolean(cr.projectedReadyDate && !cr.allTargetsMet && latest.score < targetLine + 12);
    var projScore = Math.max(latest.score, targetLine);

    var allScores = snaps.map(function (p) { return p.score; }).concat([targetLine, projScore]);
    var minY = Math.max(10, Math.min.apply(null, allScores) - 6);
    var maxY = Math.min(90, Math.max.apply(null, allScores) + 8);
    if (maxY - minY < 16) {
      minY = Math.max(10, minY - 6);
      maxY = Math.min(90, maxY + 6);
    }

    var W = 460;
    var leftPad = 42;
    var rightPad = hasProjection ? 330 : 426;
    var topPad = 28;
    var botPad = 154;

    var mapY = function (v) {
      return botPad - ((v - minY) / Math.max(1, maxY - minY)) * (botPad - topPad);
    };
    var mapX = function (idx) {
      if (snaps.length === 1) return leftPad + (rightPad - leftPad) * 0.45;
      return leftPad + (idx * (rightPad - leftPad)) / (snaps.length - 1);
    };

    var pts = snaps.map(function (p, i) {
      return { x: mapX(i), y: mapY(p.score), score: p.score, label: p.label };
    });

    var polyStr = pts.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var areaStr = pts[0].x.toFixed(1) + "," + botPad + " " + polyStr + " " + pts[pts.length - 1].x.toFixed(1) + "," + botPad;
    var targetY = mapY(targetLine).toFixed(1);

    var projSvg = "";
    var lastPt = pts[pts.length - 1];
    if (hasProjection) {
      var projX = 418;
      var projY = mapY(projScore);
      projSvg =
        '<line x1="' + lastPt.x.toFixed(1) + '" y1="' + lastPt.y.toFixed(1) + '" x2="' + projX + '" y2="' + projY.toFixed(1) + '" stroke="#10b981" stroke-width="2.8" stroke-dasharray="6 4" stroke-linecap="round" />' +
        '<circle cx="' + projX + '" cy="' + projY.toFixed(1) + '" r="5" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5" />' +
        '<text x="' + projX + '" y="' + (projY - 10).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#047857">' + projScore + "</text>" +
        '<text x="' + projX + '" y="174" text-anchor="middle" font-size="10.5" font-weight="600" fill="#047857">' + escHtml(fmtDateShort(cr.projectedReadyDate)) + "</text>";
    }

    var examMarkerSvg = "";
    if (d && d.examDate) {
      var examX = hasProjection && cr.onTrack === "behind" ? 378 : hasProjection ? 438 : 426;
      examMarkerSvg =
        '<line x1="' + examX + '" y1="' + topPad + '" x2="' + examX + '" y2="' + botPad + '" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="3 3" />' +
        '<rect x="' + (examX - 38) + '" y="6" width="76" height="17" rx="8.5" fill="#fffbeb" stroke="#fcd34d" />' +
        '<text x="' + examX + '" y="18" text-anchor="middle" font-size="9.5" font-weight="700" fill="#b45309">Exam ' + escHtml(fmtDateShort(d.examDate)) + "</text>";
    }

    return (
      '<svg class="trajectory-svg" viewBox="0 0 ' + W + ' 192" role="img" aria-label="Continuous readiness trajectory chart">' +
        "<defs>" +
          '<linearGradient id="homeTrajGrad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#2563eb" stop-opacity="0.2" />' +
            '<stop offset="100%" stop-color="#2563eb" stop-opacity="0.01" />' +
          "</linearGradient>" +
        "</defs>" +
        '<line x1="36" y1="58" x2="444" y2="58" stroke="#f1f5f9" />' +
        '<line x1="36" y1="106" x2="444" y2="106" stroke="#f1f5f9" />' +
        '<line x1="36" y1="' + topPad + '" x2="36" y2="' + botPad + '" stroke="#e2e8f0" />' +
        '<line x1="36" y1="' + botPad + '" x2="444" y2="' + botPad + '" stroke="#e2e8f0" />' +
        '<line x1="36" y1="' + targetY + '" x2="444" y2="' + targetY + '" stroke="#94a3b8" stroke-dasharray="4 4" />' +
        '<rect x="42" y="' + (Number(targetY) - 9) + '" width="68" height="18" rx="9" fill="#f8fafc" stroke="#cbd5e1" />' +
        '<text x="76" y="' + (Number(targetY) + 3.5) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">Target ' + targetLine + "</text>" +
        examMarkerSvg +
        (pts.length > 1 ? '<polygon points="' + areaStr + '" fill="url(#homeTrajGrad)" />' : "") +
        (pts.length > 1 ? '<polyline fill="none" stroke="#2563eb" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" points="' + polyStr + '" />' : "") +
        projSvg +
        pts.map(function (p) {
          return (
            '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="5" fill="#fff" stroke="#2563eb" stroke-width="2.6" />' +
            '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 10).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#142038">' + p.score + "</text>" +
            '<text x="' + p.x.toFixed(1) + '" y="174" text-anchor="middle" font-size="10.5" fill="#5e6b82">' + escHtml(p.label) + "</text>"
          );
        }).join("") +
      "</svg>"
    );
  }

  function renderResumeBannerHtml(d, c) {
    if (!d || !d.activeExam) return "";
    return (
      '<div class="resume-banner" id="homeResumeExamBanner">' +
        '<div class="resume-copy">' +
          "<strong>" + iconSvg(c, "clock") + " Unfinished mock saved</strong>" +
          '<div class="resume-sub">' + escHtml(cleanNoLegacyDates(d.activeExam.title)) + " — " + (d.activeExam.completedItems || 0) + " of " + (d.activeExam.totalItems || 1) + " items done</div>" +
        "</div>" +
        '<div class="resume-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="btnHomeDiscardExam">Discard</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnHomeResumeExam">Resume' + iconSvg(c, "right") + "</button>" +
        "</div>" +
      "</div>"
    );
  }

  var PTE_SKILL_NODE_SET = {
    "read-aloud": true,
    "repeat-sentence": true,
    "describe-retell": true,
    "summarize-group-discussion": true,
    "respond-to-situation": true,
    "summarize-written-text": true,
    "write-essay": true,
    "reading-collocation-fib": true,
    "reading-discourse-reorder": true,
    "listening-dictation-sst": true
  };

  var LEARN_SESSION_NODE_MAP = {
    "read-aloud": "read-aloud",
    "read_aloud": "read-aloud",
    "pronunciation": "read-aloud",
    "repeat-sentence": "repeat-sentence",
    "repeat_sentence": "repeat-sentence",
    "answer-short-question": "repeat-sentence",
    "answer_short_question": "repeat-sentence",
    "asq": "repeat-sentence",
    "describe-image": "describe-retell",
    "describe_image": "describe-retell",
    "retell-lecture": "describe-retell",
    "retell_lecture": "describe-retell",
    "image-lecture": "describe-retell",
    "summarize-group-discussion": "summarize-group-discussion",
    "summarize_group_discussion": "summarize-group-discussion",
    "sgd": "summarize-group-discussion",
    "frameworks": "summarize-group-discussion",
    "respond-to-situation": "respond-to-situation",
    "respond_to_situation": "respond-to-situation",
    "rts": "respond-to-situation",
    "summarize-written-text": "summarize-written-text",
    "summarize_written_text": "summarize-written-text",
    "swt": "summarize-written-text",
    "write-essay": "write-essay",
    "write_essay": "write-essay",
    "originality-check": "write-essay",
    "writing-check": "write-essay",
    "fill-in-blanks": "reading-collocation-fib",
    "reading_writing_fib": "reading-collocation-fib",
    "reading_fib_drag": "reading-collocation-fib",
    "reading-writing": "reading-collocation-fib",
    "reading": "reading-collocation-fib",
    "reorder-paragraphs": "reading-discourse-reorder",
    "reorder_paragraphs": "reading-discourse-reorder",
    "reading_mcq_multiple": "reading-discourse-reorder",
    "reading_mcq_single": "reading-discourse-reorder",
    "write-from-dictation": "listening-dictation-sst",
    "write_from_dictation": "listening-dictation-sst",
    "wfd": "listening-dictation-sst",
    "summarize-spoken-text": "listening-dictation-sst",
    "summarize_spoken_text": "listening-dictation-sst",
    "sst": "listening-dictation-sst",
    "listening-writing": "listening-dictation-sst",
    "listening_fib": "listening-dictation-sst",
    "listening_mcq_multiple": "listening-dictation-sst",
    "listening_mcq_single": "listening-dictation-sst",
    "highlight_correct_summary": "listening-dictation-sst",
    "select_missing_word": "listening-dictation-sst",
    "highlight_incorrect_words": "listening-dictation-sst"
  };

  var NODE_TO_SESSION = {
    "read-aloud": "read-aloud",
    "repeat-sentence": "repeat-sentence",
    "describe-retell": "describe-image",
    "summarize-group-discussion": "summarize-group-discussion",
    "respond-to-situation": "respond-to-situation",
    "summarize-written-text": "summarize-written-text",
    "write-essay": "write-essay",
    "reading-collocation-fib": "fill-in-blanks",
    "reading-discourse-reorder": "reorder-paragraphs",
    "listening-dictation-sst": "write-from-dictation"
  };

  var NODE_LABELS = {
    "read-aloud": "Read Aloud",
    "repeat-sentence": "Repeat Sentence & ASQ",
    "describe-retell": "Describe Image & Retell",
    "summarize-group-discussion": "Summarize Group Discussion",
    "respond-to-situation": "Respond to a Situation",
    "summarize-written-text": "Summarize Written Text",
    "write-essay": "Write Essay",
    "reading-collocation-fib": "Reading Fill in the Blanks",
    "reading-discourse-reorder": "Reorder Paragraphs",
    "listening-dictation-sst": "Write from Dictation & SST"
  };

  var MISCONCEPTION_LABELS = {
    "np-dropped-final-consonants": "Dropping word-final consonants (-s, -ed, -t, -d, -k)",
    "np-flat-stress": "Flat syllable-timed stress across content & function words",
    "np-repeat-final-consonant-drop": "Omitting plural -s or past -ed endings in rapid repetition",
    "np-describe-image-template-filler": "Memorized template filler instead of chart values & trends",
    "np-retell-missing-cause": "Listing isolated nouns while omitting causal links",
    "np-template-overuse-sgd": "Recycled single-speaker script instead of speaker attribution",
    "np-template-overuse-rts": "Rigid scripted opener ignoring listener register",
    "np-template-overuse-essay": "Memorized essay clichés that trigger Content penalties",
    "np-template-overuse-swt": "Copied clauses instead of single-sentence synthesis",
    "np-fib-meaning-over-collocation": "Broad synonym choice that breaks academic collocation",
    "np-fib-grammar-agreement": "Missing subject-verb agreement or governed prepositions",
    "np-reorder-topic-before-pronoun": "Placing an unresolved pronoun before its antecedent",
    "np-wfd-inflection-drop": "Missing unstressed articles or -s/-ed suffixes in dictation",
    "np-sst-verbatim-copy": "Verbatim fragments over 70 words instead of 50–70w synthesis"
  };

  function nodeForLearnSession(sessionOrType) {
    var key = String(sessionOrType || "").trim().toLowerCase();
    if (!key) return "read-aloud";
    if (PTE_SKILL_NODE_SET[key]) return key;
    if (LEARN_SESSION_NODE_MAP[key]) return LEARN_SESSION_NODE_MAP[key];
    var dashed = key.replace(/_/g, "-");
    if (PTE_SKILL_NODE_SET[dashed]) return dashed;
    if (LEARN_SESSION_NODE_MAP[dashed]) return LEARN_SESSION_NODE_MAP[dashed];
    return "read-aloud";
  }

  function resolveKnownNode(rawKey, itemHint) {
    var key = String(rawKey || "").trim().toLowerCase();
    if (!key) return null;
    if (key === "reading-writing" && itemHint && /writing|essay|summary|sprint/i.test(String(itemHint))) {
      return "write-essay";
    }
    if (PTE_SKILL_NODE_SET[key]) return key;
    if (LEARN_SESSION_NODE_MAP[key]) return LEARN_SESSION_NODE_MAP[key];
    var dashed = key.replace(/_/g, "-");
    if (PTE_SKILL_NODE_SET[dashed]) return dashed;
    if (LEARN_SESSION_NODE_MAP[dashed]) return LEARN_SESSION_NODE_MAP[dashed];
    return null;
  }

  function lookupRootReason(d, item) {
    var reasons = d && d.rootIntelligence && d.rootIntelligence.recommendedSlate && d.rootIntelligence.recommendedSlate.reasons;
    if (!reasons || typeof reasons !== "object") return null;
    var candidates = [];
    if (item && item.node) candidates.push(item.node);
    if (item && item.sessionId) candidates.push(item.sessionId);
    if (item && item.action) {
      if (item.action.kind === "mock") return null;
      if (item.action.sessionId) candidates.push(item.action.sessionId);
      if (item.action.node) candidates.push(item.action.node);
      if (item.action.studio) candidates.push(item.action.studio);
      if (item.action.sprintSection) {
        if (item.action.sprintSection === "reading") candidates.push("reading-collocation-fib");
        else if (item.action.sprintSection === "speaking") candidates.push("read-aloud");
        else if (item.action.sprintSection === "listening") candidates.push("listening-dictation-sst");
        else if (item.action.sprintSection === "writing") candidates.push("write-essay");
      }
    }
    for (var i = 0; i < candidates.length; i += 1) {
      var raw = String(candidates[i] || "").trim();
      if (!raw) continue;
      if (typeof reasons[raw] === "string" && reasons[raw]) {
        return { node: resolveKnownNode(raw, item && (item.id || item.title)) || raw, reason: reasons[raw] };
      }
      var mapped = resolveKnownNode(raw, item && (item.id || item.title));
      if (mapped && typeof reasons[mapped] === "string" && reasons[mapped]) {
        return { node: mapped, reason: reasons[mapped] };
      }
    }
    return null;
  }

  function getDueUnderstandingChecks(d) {
    var list = (d && d.dueUnderstandingChecks) || (d && d.rootIntelligence && d.rootIntelligence.dueChecks) || [];
    return Array.isArray(list) ? list : [];
  }

  function extractRootSolidCounts(d) {
    var intel = d && d.rootIntelligence && typeof d.rootIntelligence === "object" ? d.rootIntelligence : null;
    if (!intel) return null;
    var heldCount = typeof intel.heldCount === "number"
      ? intel.heldCount
      : (Array.isArray(intel.skills) ? intel.skills.filter(function (s) { return s && s.isHeld; }).length : 0);
    var totalSkills = typeof intel.totalSkills === "number" && intel.totalSkills > 0
      ? intel.totalSkills
      : (Array.isArray(intel.skills) && intel.skills.length > 0 ? intel.skills.length : 10);
    return { held: heldCount, total: totalSkills };
  }

  function extractChecksFromResponse(res) {
    if (Array.isArray(res)) return res;
    if (!res || typeof res !== "object") return null;
    if (Array.isArray(res.dueUnderstandingChecks)) return res.dueUnderstandingChecks;
    if (Array.isArray(res.dueChecks)) return res.dueChecks;
    if (Array.isArray(res.checks)) return res.checks;
    if (res.rootIntelligence && Array.isArray(res.rootIntelligence.dueChecks)) return res.rootIntelligence.dueChecks;
    return null;
  }

  function formatMisconceptionLabel(id) {
    var key = String(id || "").trim();
    if (MISCONCEPTION_LABELS[key]) return MISCONCEPTION_LABELS[key];
    return key.replace(/^np-/, "").replace(/[-_]+/g, " ");
  }

  function makeLockInAttemptId() {
    return "att_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function setActiveLockInCheck(check, queueList) {
    _lockInState.queue = Array.isArray(queueList) ? queueList.slice() : [];
    _lockInState.activeCheck = check || null;
    _lockInState.shownAtMs = Date.now();
    _lockInState.attemptId = makeLockInAttemptId();
    _lockInState.selectedChoiceId = null;
    _lockInState.selectedConfidence = null;
    _lockInState.submitting = false;
    _lockInState.result = null;
  }

  function ensureLockInModalDom(ctx) {
    if (typeof document === "undefined" || !document.body) return null;
    ensureRootUiStyles();
    var modal = document.getElementById("lockInModal");
    if (!modal) {
      var wrap = document.createElement("div");
      wrap.innerHTML =
        '<div id="lockInModal" class="modal-backdrop pte-lockin-backdrop hidden no-print" role="dialog" aria-modal="true" aria-labelledby="lockInModalTitle">' +
          '<div class="modal-card pte-lockin-modal" id="lockInModalCard"></div>' +
        "</div>";
      if (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);
      modal = document.getElementById("lockInModal");
    }
    if (modal && !_lockInModalBound) {
      _lockInModalBound = true;
      modal.addEventListener("click", function (ev) {
        if (ev.target === modal) closeLockInModal(ctx);
      });
      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && !ev.defaultPrevented && modal && !modal.classList.contains("hidden")) {
          if (hasHigherOverlayOpen("lockInModal")) return;
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          closeLockInModal(ctx);
        }
      });
    }
    return modal;
  }

  function closeLockInModal(ctx) {
    var c = rememberCtx(ctx);
    if (typeof document === "undefined") return;
    var modal = document.getElementById("lockInModal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    try {
      if (_lockInReturnFocus && _lockInReturnFocus.isConnected !== false && typeof _lockInReturnFocus.focus === "function") {
        _lockInReturnFocus.focus();
      } else {
        var mainEl = document.getElementById("main");
        if (mainEl && typeof mainEl.focus === "function") mainEl.focus();
      }
    } catch (_e) {}
    if (_lockInState.submittedAny || _lockInState.needsHomeRefresh) {
      _lockInState.submittedAny = false;
      _lockInState.needsHomeRefresh = false;
      syncShellChrome(c);
      if (!c.state || !c.state.view || c.state.view === "home") {
        renderHome(null, c);
      }
    }
  }

  function applyCheckSubmissionToDashboard(c, check, res, fallbackXp) {
    if (!c.state) c.state = {};
    if (!c.state.dashboard) c.state.dashboard = {};
    var d = c.state.dashboard;

    if (res && res.rootIntelligence && typeof res.rootIntelligence === "object") {
      d.rootIntelligence = res.rootIntelligence;
    }

    var nextDue = extractChecksFromResponse(res);
    if (nextDue) {
      var filtered = nextDue.filter(function (item) { return item && item.id !== check.id; });
      d.dueUnderstandingChecks = filtered;
      if (d.rootIntelligence && typeof d.rootIntelligence === "object") {
        d.rootIntelligence.dueChecks = filtered.slice();
        d.rootIntelligence.dueUnderstandingChecksCount = filtered.length;
      }
    } else {
      if (Array.isArray(d.dueUnderstandingChecks)) {
        d.dueUnderstandingChecks = d.dueUnderstandingChecks.filter(function (item) { return item && item.id !== check.id; });
      }
      if (d.rootIntelligence && Array.isArray(d.rootIntelligence.dueChecks)) {
        d.rootIntelligence.dueChecks = d.rootIntelligence.dueChecks.filter(function (item) { return item && item.id !== check.id; });
        d.rootIntelligence.dueUnderstandingChecksCount = d.rootIntelligence.dueChecks.length;
      }
    }

    var defaultXp = typeof fallbackXp === "number" ? fallbackXp : 25;
    var xpAwarded = res && typeof res.xpEarned === "number"
      ? res.xpEarned
      : (res && typeof res.xpAwarded === "number" ? res.xpAwarded : defaultXp);
    if (res && res.continuousReadiness && typeof res.continuousReadiness === "object") {
      d.continuousReadiness = d.readiness = res.continuousReadiness;
      if (typeof res.continuousReadiness.xpTotal === "number") d.xpTotal = res.continuousReadiness.xpTotal;
    } else if (res && typeof res.xpTotal === "number") {
      d.xpTotal = res.xpTotal;
      if (d.continuousReadiness) d.continuousReadiness.xpTotal = res.xpTotal;
    } else {
      var prevXp = Number(d.xpTotal) || (d.continuousReadiness && Number(d.continuousReadiness.xpTotal)) || 0;
      d.xpTotal = prevXp + xpAwarded;
      if (d.continuousReadiness) d.continuousReadiness.xpTotal = d.xpTotal;
    }

    syncShellChrome(c);
    return getDueUnderstandingChecks(d);
  }

  function renderLockInModalBody(ctx) {
    var c = rememberCtx(ctx);
    var card = document.getElementById("lockInModalCard");
    if (!card) return;
    var active = _lockInState.activeCheck;
    if (!active) {
      card.innerHTML =
        '<div class="modal-head"><div><h2 class="modal-title" id="lockInModalTitle">All caught up!</h2><p class="card-sub">Every due memory check is complete.</p></div>' +
        '<button type="button" class="btn btn-ghost btn-icon icon-close-btn" id="btnCloseLockInModal" aria-label="Close">' + iconSvg(c, "x") + "</button></div>" +
        '<div class="modal-actions"><button type="button" class="btn btn-primary btn-full" id="btnLockInDone">Done — Back to Home</button></div>';
      var closeEmpty = document.getElementById("btnCloseLockInModal");
      var doneEmpty = document.getElementById("btnLockInDone");
      if (closeEmpty) closeEmpty.onclick = function () { closeLockInModal(c); };
      if (doneEmpty) doneEmpty.onclick = function () { closeLockInModal(c); };
      return;
    }

    var proofText = active.proof === "resist" ? "Spot & Resist Common Trap" : "Apply Rule on a Fresh Case";
    var horizonText = Number(active.afterDays) >= 7 ? "7-Day Retention Check" : "24h Retention Check";
    var skillTitle = active.skillTitle || NODE_LABELS[active.node] || active.node || "Skill Check";
    var options = Array.isArray(active.options) ? active.options.slice(0, 4) : [];
    var optIds = ["A", "B", "C", "D"];
    var res = _lockInState.result;
    var remainingAfterThis = _lockInState.queue.filter(function (q) { return q && q.id !== active.id; }).length;
    var totalDueNow = res ? remainingAfterThis : remainingAfterThis + 1;

    var optionsHtml = options.map(function (opt, idx) {
      var oid = String((opt && opt.id) || optIds[idx] || (idx + 1));
      var otext = (opt && opt.text) || String(opt || "");
      var isSelected = _lockInState.selectedChoiceId === oid;
      var cls = "pte-lockin-option";
      if (res) {
        if (res.rightOptionId && oid.toUpperCase() === String(res.rightOptionId).toUpperCase()) cls += " is-correct";
        else if (!res.isCorrect && (oid.toUpperCase() === String(res.chosenOptionId || _lockInState.selectedChoiceId || "").toUpperCase())) cls += " is-wrong";
      } else if (isSelected) {
        cls += " selected";
      }
      return (
        '<button type="button" class="' + cls + '" data-lockin-choice="' + escHtml(oid) + '" aria-pressed="' + (isSelected ? "true" : "false") + '"' + (res ? " disabled" : "") + ">" +
          '<span class="pte-lockin-opt-key">' + escHtml(oid) + "</span>" +
          '<span class="pte-lockin-opt-text">' + escHtml(otext) + "</span>" +
        "</button>"
      );
    }).join("");

    var certaintyChips = [
      { label: "Guessing", val: 0.25 },
      { label: "Fairly sure", val: 0.6 },
      { label: "100% sure", val: 0.95 }
    ];
    var certaintyHtml =
      '<div class="pte-certainty-box">' +
        '<div class="pte-certainty-label">How sure are you? (Optional)</div>' +
        '<div class="pte-certainty-row" role="group" aria-label="Answer certainty">' +
          certaintyChips.map(function (ch) {
            var activeChip = _lockInState.selectedConfidence === ch.val;
            return (
              '<button type="button" class="pte-certainty-chip' + (activeChip ? " selected" : "") + '" data-lockin-conf="' + ch.val + '" aria-pressed="' + (activeChip ? "true" : "false") + '"' + (res ? " disabled" : "") + ">" +
                escHtml(ch.label) +
              "</button>"
            );
          }).join("") +
        "</div>" +
      "</div>";

    var feedbackHtml = "";
    if (res) {
      var xpAwarded = typeof res.xpEarned === "number"
        ? res.xpEarned
        : (typeof res.xpAwarded === "number" ? res.xpAwarded : 25);
      var xpChipHtml = xpAwarded > 0
        ? '<span class="chip chip-violet">+' + escHtml(xpAwarded) + " XP</span>"
        : '<span class="chip chip-neutral">Already recorded · +0 XP</span>';
      var caughtList = Array.isArray(res.caughtMisconceptions) ? res.caughtMisconceptions : [];
      var fbHeading = res.isCorrect ? "Right!" : "Watch out for this trap";
      var fbFallback = res.isCorrect
        ? "Nice recall! Proving this skill across days moves it toward Solid (7-Day Held)."
        : "Review the rule above — catching this trap early keeps your exam score steady.";
      feedbackHtml =
        '<div class="pte-lockin-feedback' + (res.isCorrect ? "" : " is-trap") + '" role="status" aria-live="polite">' +
          '<div class="pte-lockin-fb-head">' +
            '<span class="pte-lockin-fb-title">' + escHtml(fbHeading) + "</span>" +
            xpChipHtml +
          "</div>" +
          '<p class="pte-lockin-fb-body">' + escHtml(res.explanation || fbFallback) + "</p>" +
          (caughtList.length > 0
            ? '<div class="pte-lockin-trap-note">Caught misconception: ' +
                caughtList.map(function (m) { return escHtml(formatMisconceptionLabel(m)); }).join(" · ") +
              "</div>"
            : "") +
        "</div>";
    }

    var footerHtml = res
      ? '<div class="modal-actions">' +
          (remainingAfterThis > 0
            ? '<button type="button" class="btn btn-secondary" id="btnLockInDone">Done — Back to Home</button>' +
              '<button type="button" class="btn btn-primary" id="btnLockInNext">Next Check (' + remainingAfterThis + " left)" + iconSvg(c, "right") + "</button>"
            : '<button type="button" class="btn btn-emerald btn-full" id="btnLockInDone">Done — Back to Home' + iconSvg(c, "check") + "</button>") +
        "</div>"
      : '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" id="btnLockInCancel">Cancel</button>' +
          '<button type="button" class="btn btn-primary" id="btnLockInSubmit"' + (_lockInState.selectedChoiceId ? "" : " disabled") + ">Submit Answer</button>" +
        "</div>";

    card.innerHTML =
      '<div class="modal-head">' +
        '<div style="min-width:0;">' +
          '<div class="pte-lockin-meta">' +
            '<span class="chip chip-blue">' + escHtml(horizonText) + "</span>" +
            '<span class="chip chip-violet">' + escHtml(proofText) + "</span>" +
            (!res ? '<span class="chip chip-gold">+25 XP</span>' : "") +
            (totalDueNow > 0 && !res ? '<span class="chip chip-neutral">' + totalDueNow + " due</span>" : "") +
          "</div>" +
          '<h2 class="modal-title" id="lockInModalTitle">' + escHtml(skillTitle) + "</h2>" +
          (active.reason ? '<p class="card-sub">' + escHtml(active.reason) + "</p>" : "") +
        "</div>" +
        '<button type="button" class="btn btn-ghost btn-icon icon-close-btn" id="btnCloseLockInModal" aria-label="Close">' + iconSvg(c, "x") + "</button>" +
      "</div>" +
      '<div class="pte-lockin-prompt">' + escHtml(active.prompt) + "</div>" +
      '<div class="pte-lockin-options">' + optionsHtml + "</div>" +
      certaintyHtml +
      feedbackHtml +
      footerHtml;

    var closeBtn = document.getElementById("btnCloseLockInModal");
    var cancelBtn = document.getElementById("btnLockInCancel");
    if (closeBtn) closeBtn.onclick = function () { closeLockInModal(c); };
    if (cancelBtn) cancelBtn.onclick = function () { closeLockInModal(c); };

    card.querySelectorAll("[data-lockin-choice]").forEach(function (btn) {
      btn.onclick = function () {
        if (_lockInState.result || _lockInState.submitting) return;
        _lockInState.selectedChoiceId = btn.dataset.lockinChoice;
        renderLockInModalBody(c);
      };
    });

    card.querySelectorAll("[data-lockin-conf]").forEach(function (btn) {
      btn.onclick = function () {
        if (_lockInState.result || _lockInState.submitting) return;
        var val = Number(btn.dataset.lockinConf);
        _lockInState.selectedConfidence = _lockInState.selectedConfidence === val ? null : val;
        renderLockInModalBody(c);
      };
    });

    var submitBtn = document.getElementById("btnLockInSubmit");
    if (submitBtn) {
      submitBtn.onclick = function () {
        if (!_lockInState.selectedChoiceId || _lockInState.submitting) return;
        _lockInState.submitting = true;
        setBusy(submitBtn, "Checking…", async function () {
          try {
            var latencyMs = Math.max(50, Date.now() - (_lockInState.shownAtMs || Date.now()));
            var payload = {
              learnerId: getLearnerId(c),
              checkId: active.id,
              choiceId: _lockInState.selectedChoiceId,
              latencyMs: latencyMs,
              attemptId: _lockInState.attemptId || makeLockInAttemptId()
            };
            if (typeof _lockInState.selectedConfidence === "number" && Number.isFinite(_lockInState.selectedConfidence)) {
              payload.confidence = _lockInState.selectedConfidence;
            }
            var resOut = await callApi(c, "/api/learn/submit-check", payload);
            var xpEarned = resOut && typeof resOut.xpEarned === "number"
              ? resOut.xpEarned
              : (resOut && typeof resOut.xpAwarded === "number" ? resOut.xpAwarded : 25);
            var remainingQueue = applyCheckSubmissionToDashboard(c, active, resOut, xpEarned);
            _lockInState.submittedAny = true;
            _lockInState.completedCount += 1;
            _lockInState.xpEarnedSession += xpEarned;
            _lockInState.queue = remainingQueue.filter(function (q) { return q && q.id !== active.id; });
            _lockInState.result = {
              isCorrect: Boolean(resOut && (resOut.isCorrect || resOut.correct)),
              chosenOptionId: (resOut && resOut.chosenOptionId) || _lockInState.selectedChoiceId,
              rightOptionId: (resOut && resOut.rightOptionId) || "",
              explanation: (resOut && resOut.explanation) || "",
              caughtMisconceptions: (resOut && Array.isArray(resOut.caughtMisconceptions)) ? resOut.caughtMisconceptions : [],
              xpEarned: xpEarned,
              xpAwarded: xpEarned
            };
            var xpToastSuffix = xpEarned > 0 ? ("+" + xpEarned + " XP") : "already recorded (+0 XP)";
            showToast(c, (_lockInState.result.isCorrect ? "Right! " : "Check reviewed! ") + xpToastSuffix, _lockInState.result.isCorrect ? "ok" : "info");
            renderLockInModalBody(c);
          } catch (err) {
            showToast(c, "Couldn't submit check: " + (err && err.message ? err.message : "try again"), "err");
          } finally {
            _lockInState.submitting = false;
          }
        });
      };
    }

    var nextBtn = document.getElementById("btnLockInNext");
    if (nextBtn) {
      nextBtn.onclick = function () {
        var nextCheck = _lockInState.queue[0] || null;
        if (!nextCheck) {
          closeLockInModal(c);
          return;
        }
        setActiveLockInCheck(nextCheck, _lockInState.queue);
        renderLockInModalBody(c);
      };
    }

    var doneBtn = document.getElementById("btnLockInDone");
    if (doneBtn) {
      doneBtn.onclick = function () { closeLockInModal(c); };
    }
  }

  async function openLockInModal(ctx, opts) {
    var c = rememberCtx(ctx);
    var o = opts && typeof opts === "object" ? opts : {};
    var d = (c.state && c.state.dashboard) || {};
    var checks = Array.isArray(o.checks) && o.checks.length > 0 ? o.checks.slice() : getDueUnderstandingChecks(d).slice();
    var modal = ensureLockInModalDom(c);
    if (!modal) return;

    _lockInState.submittedAny = false;
    _lockInState.needsHomeRefresh = false;
    _lockInState.completedCount = 0;
    _lockInState.xpEarnedSession = 0;

    var refreshPromise = callApi(c, "/api/learn/due-checks?learnerId=" + encodeURIComponent(getLearnerId(c)))
      .then(function (res) {
        var fresh = extractChecksFromResponse(res);
        if (Array.isArray(fresh)) {
          if (c.state && c.state.dashboard) {
            c.state.dashboard.dueUnderstandingChecks = fresh.slice();
            if (c.state.dashboard.rootIntelligence && typeof c.state.dashboard.rootIntelligence === "object") {
              c.state.dashboard.rootIntelligence.dueChecks = fresh.slice();
              c.state.dashboard.rootIntelligence.dueUnderstandingChecksCount = fresh.length;
            }
          }
          return fresh;
        }
        return null;
      })
      .catch(function () { return null; });

    if (checks.length === 0) {
      var fetched = await refreshPromise;
      if (fetched && fetched.length > 0) checks = fetched;
    } else {
      refreshPromise.then(function (fresh) {
        if (!Array.isArray(fresh)) return;
        if (
          _lockInState.result ||
          _lockInState.submitting ||
          _lockInState.selectedChoiceId !== null ||
          _lockInState.selectedConfidence !== null ||
          _lockInState.submittedAny ||
          _lockInState.completedCount > 0
        ) return;
        if (modal.classList.contains("hidden")) return;
        if (fresh.length === 0) {
          setActiveLockInCheck(null, []);
          _lockInState.needsHomeRefresh = true;
          renderLockInModalBody(c);
          syncShellChrome(c);
          if (!c.state || !c.state.view || c.state.view === "home") {
            renderHome(null, c);
          }
          return;
        }
        var curIds = _lockInState.queue.map(function (q) { return q.id; }).join("|");
        var freshIds = fresh.map(function (q) { return q.id; }).join("|");
        if (freshIds && freshIds !== curIds) {
          setActiveLockInCheck(fresh[0], fresh);
          renderLockInModalBody(c);
        }
      });
    }

    if (checks.length === 0) {
      showToast(c, "No memory checks are due right now!", "info");
      return;
    }

    _lockInReturnFocus = typeof document !== "undefined" ? document.activeElement : null;
    setActiveLockInCheck(checks[0], checks);
    renderLockInModalBody(c);
    modal.classList.remove("hidden");
    var firstChoice = modal.querySelector("[data-lockin-choice]");
    if (firstChoice) setTimeout(function () { try { firstChoice.focus(); } catch (_e) {} }, 30);
  }

  function renderLockInCardHtml(d, c) {
    var dueChecks = getDueUnderstandingChecks(d);
    if (!dueChecks || dueChecks.length === 0) return "";
    var first = dueChecks[0] || {};
    var count = dueChecks.length;
    var previewTitle = first.skillTitle || NODE_LABELS[first.node] || "";
    return (
      '<div class="pte-lockin-card" id="homeLockInCard">' +
        '<div class="pte-lockin-copy">' +
          '<div class="pte-lockin-badges">' +
            '<span class="chip chip-gold">' + count + " due</span>" +
            '<span class="chip chip-violet">+25 XP per check</span>' +
            (previewTitle ? '<span class="chip chip-blue">' + escHtml(previewTitle) + "</span>" : "") +
          "</div>" +
          '<h2 class="pte-lockin-title">Lock It In — Quick Memory Check</h2>' +
          '<p class="pte-lockin-sub">A 45-second unaided check proves this skill has held across days and moves it toward Solid (7-Day Held).</p>' +
          '<div><button type="button" class="link-btn" id="btnLockInGuideLink" style="font-size:12.5px;min-height:24px;padding:0;">How skills become \'Solid\' →</button></div>' +
        "</div>" +
        '<div class="pte-lockin-actions">' +
          '<button type="button" class="btn btn-primary" id="btnStartLockInCheck">Start 45s Memory Check' + iconSvg(c, "right") + "</button>" +
        "</div>" +
      "</div>"
    );
  }

  function renderSkillCardsHtml(cr, target, c, d) {
    var skills = [
      { key: "speaking", label: "Speaking", session: "read-aloud", cardCls: "skill-card-speaking" },
      { key: "writing", label: "Writing", session: "write-essay", cardCls: "skill-card-writing" },
      { key: "reading", label: "Reading", session: "fill-in-blanks", cardCls: "skill-card-reading" },
      { key: "listening", label: "Listening", session: "write-from-dictation", cardCls: "skill-card-listening" }
    ];
    return (
      '<div class="skill-cards-grid">' +
      skills.map(function (sk) {
        var commMap = cr.communicativeSkills || cr.communicative || (d && d.communicativeSkills) || {};
        var score = commMap && typeof commMap[sk.key] === "number" ? commMap[sk.key] : null;
        var floor = target.skillFloors[sk.key] || 65;
        var floorPct = Math.max(6, Math.min(96, Math.round(((floor - 10) / 80) * 100)));
        if (score == null) {
          return (
            '<div class="skill-card ' + sk.cardCls + '">' +
              '<div class="skill-card-head"><span class="skill-card-name">' + sk.label + '</span><span class="chip chip-neutral">Not tested yet</span></div>' +
              '<div class="skill-card-score-row"><span class="skill-card-num" style="color:var(--muted);">—</span><span class="skill-card-target">Target ' + floor + "</span></div>" +
              '<div class="skill-track"><div class="skill-floor-tick" style="left:' + floorPct + '%" title="Target ' + floor + '"></div></div>' +
              '<button type="button" class="btn btn-sm btn-soft btn-full" data-home-session="' + sk.session + '">Practise' + iconSvg(c, "right") + "</button>" +
            "</div>"
          );
        }
        var cleared = score >= floor;
        var gap = Math.max(0, floor - score);
        var scorePct = Math.max(6, Math.min(100, Math.round(((score - 10) / 80) * 100)));
        return (
          '<div class="skill-card ' + sk.cardCls + '">' +
            '<div class="skill-card-head"><span class="skill-card-name">' + sk.label + '</span><span class="chip ' + (cleared ? "chip-ok" : "chip-warn") + '">' + (cleared ? "Cleared ✓" : gap + " pts left") + "</span></div>" +
            '<div class="skill-card-score-row"><span class="skill-card-num" style="color:' + (cleared ? "var(--emerald-ink)" : "var(--ink)") + ';">' + score + '</span><span class="skill-card-target">Target ' + floor + "</span></div>" +
            '<div class="skill-track" role="img" aria-label="' + sk.label + " score " + score + " of 90, target " + floor + '"><div class="skill-fill ' + (cleared ? "emerald" : "amber") + '" style="width:' + scorePct + '%"></div><div class="skill-floor-tick" style="left:' + floorPct + '%" title="Target ' + floor + '"></div></div>' +
            '<button type="button" class="btn btn-sm ' + (cleared ? "btn-secondary" : "btn-primary") + ' btn-full" data-home-session="' + sk.session + '">' + (cleared ? "Keep sharp" : "Fix →") + "</button>" +
          "</div>"
        );
      }).join("") +
      "</div>"
    );
  }

  function renderWeeklyMomentumHtml(d, cr, c) {
    var studySet = new Set((d && Array.isArray(d.studyDays) ? d.studyDays : []).concat(
      (d && Array.isArray(d.history) ? d.history : []).map(function (h) { return String(h.completedAt || "").slice(0, 10); }).filter(Boolean)
    ));
    var days = [];
    for (var offset = -6; offset <= 0; offset += 1) {
      var ymd = addDaysYmd(offset);
      var lbl = "D";
      try {
        lbl = new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).slice(0, 2);
      } catch (_e) {}
      days.push({ ymd: ymd, label: lbl, done: studySet.has(ymd), isToday: offset === 0 });
    }

    var dailyMins = (d && d.dailyStudyMinutes) || 45;
    var weeklyMinTarget = dailyMins * 5;
    var mins7d = typeof d.studyMinutes7d === "number" ? d.studyMinutes7d : Math.min(weeklyMinTarget, (cr.practiceThisWeek || 0) * 8 + (cr.mocksThisWeek || 0) * 25);
    var minsPct = Math.min(100, Math.round((mins7d / Math.max(1, weeklyMinTarget)) * 100));
    var mockGoal = typeof d.weeklyMockGoal === "number" ? d.weeklyMockGoal : 1;
    var mocksDone = cr.mocksThisWeek || 0;
    var mockPct = mockGoal > 0 ? Math.min(100, Math.round((mocksDone / mockGoal) * 100)) : 100;
    var phases = Array.isArray(cr.sprintPlan) ? cr.sprintPlan : [];

    return (
      '<div class="card weekly-momentum-card">' +
        '<div class="card-head-row">' +
          '<div><h2 class="card-title">Weekly Momentum</h2><p class="card-sub">Keep your 7-day study flame alive.</p></div>' +
          '<span class="streak-pill">🔥 ' + (cr.streakDays || 0) + "d</span>" +
        "</div>" +
        '<div class="week-circles" aria-label="Last 7 days study activity">' +
          days.map(function (dy) {
            return (
              '<div class="week-day-col">' +
                '<div class="week-circle ' + (dy.done ? "done" : "") + (dy.isToday ? " today" : "") + '" title="' + escHtml(dy.ymd) + '">' +
                  (dy.done ? iconSvg(c, "check") : escHtml(dy.label.slice(0, 1))) +
                "</div>" +
                '<span class="week-day-label">' + (dy.isToday ? "Today" : escHtml(dy.label)) + "</span>" +
              "</div>"
            );
          }).join("") +
        "</div>" +
        '<div class="momentum-stats">' +
          '<div class="momentum-stat-box">' +
            '<div class="momentum-stat-val">' + mins7d + " / " + weeklyMinTarget + "m</div>" +
            '<div class="momentum-stat-label">Weekly study time</div>' +
            '<div class="skill-track" style="margin-top:6px;"><div class="skill-fill blue" style="width:' + minsPct + '%"></div></div>' +
          "</div>" +
          '<div class="momentum-stat-box">' +
            '<div class="momentum-stat-val">' + (mockGoal > 0 ? mocksDone + " / " + mockGoal : mocksDone) + "</div>" +
            '<div class="momentum-stat-label">' + (mockGoal > 0 ? "Weekly mocks" : "Mocks (flexible)") + "</div>" +
            '<div class="skill-track" style="margin-top:6px;"><div class="skill-fill emerald" style="width:' + mockPct + '%"></div></div>' +
          "</div>" +
        "</div>" +
        (phases.length > 0
          ? '<div class="sprint-phases">' +
            phases.map(function (ph) {
              var cls = ph.isCurrent ? "active" : "";
              return (
                '<div class="sprint-phase ' + cls + '">' +
                  "<strong>" + escHtml(ph.title) + "</strong>" +
                  '<span style="color:var(--muted);">' + escHtml(ph.weeklyGoal || ph.subtitle) + "</span>" +
                "</div>"
              );
            }).join("") +
            "</div>"
          : "") +
      "</div>"
    );
  }

  function renderDailyPlanHtml(d, cr, c) {
    var dailyMins = (d && d.dailyStudyMinutes) || 45;
    var planSteps = Array.isArray(d && d.dailyPlan) && d.dailyPlan.length > 0 ? d.dailyPlan : [];
    var recs = cr.learnRecommendations && Array.isArray(cr.learnRecommendations.nextMoves) ? cr.learnRecommendations.nextMoves : [];
    var items = planSteps.length > 0
      ? planSteps.map(function (st, i) {
          return {
            id: st.id,
            node: st.node,
            title: cleanNoLegacyDates(st.title),
            subtitle: cleanNoLegacyDates(st.subtitle),
            tone: st.tone || "blue",
            action: st.action || { kind: "studio", studio: "pronunciation" },
            idx: i
          };
        })
      : recs.slice(0, 3).map(function (r, i) {
          return {
            node: r.node,
            sessionId: r.sessionId,
            title: r.title,
            subtitle: r.reason + " · " + r.estimatedMinutes + " min",
            tone: i === 0 ? "blue" : i === 1 ? "amber" : "emerald",
            action: { kind: "session", sessionId: r.sessionId },
            idx: i
          };
        });

    if (items.length === 0) {
      items = [
        { title: "Read Aloud Clarity", subtitle: "Natural pacing & crisp word endings · 6 min", tone: "blue", action: { kind: "session", sessionId: "read-aloud" }, idx: 0 },
        { title: "Write from Dictation", subtitle: "Listening accuracy & plural endings · 6 min", tone: "amber", action: { kind: "session", sessionId: "write-from-dictation" }, idx: 1 },
        { title: "25-min Express Mock", subtitle: "Measure all 4 skills under real timing", tone: "emerald", action: { kind: "mock", mode: "quick_express_mock" }, idx: 2 }
      ];
    }

    var solidCounts = extractRootSolidCounts(d);
    var shownReasonNodes = {};
    var itemReasons = items.map(function (step) {
      var hit = lookupRootReason(d, step);
      if (hit && hit.node) shownReasonNodes[hit.node] = true;
      return hit;
    });

    // Surface any additional rootIntelligence.recommendedSlate ideas/reasons not already shown above
    var intel = d && d.rootIntelligence && typeof d.rootIntelligence === "object" ? d.rootIntelligence : null;
    var slate = intel && intel.recommendedSlate && typeof intel.recommendedSlate === "object" ? intel.recommendedSlate : null;
    var extraMoves = [];
    if (slate && slate.reasons && typeof slate.reasons === "object") {
      var candidateKeys = Array.isArray(slate.ideas) && slate.ideas.length > 0
        ? slate.ideas.slice()
        : Object.keys(slate.reasons);
      var skillTitleMap = {};
      if (intel && Array.isArray(intel.skills)) {
        intel.skills.forEach(function (sk) {
          if (sk && sk.node) skillTitleMap[sk.node] = sk.title || sk.englishTitle || "";
        });
      }
      candidateKeys.forEach(function (rawKey) {
        if (extraMoves.length >= 3) return;
        var node = nodeForLearnSession(rawKey);
        if (shownReasonNodes[node]) return;
        var reasonTxt = slate.reasons[rawKey] || slate.reasons[node];
        if (!reasonTxt) return;
        shownReasonNodes[node] = true;
        var sessionId = NODE_TO_SESSION[node] || (LEARN_SESSION_NODE_MAP[String(rawKey).toLowerCase()] ? rawKey : "read-aloud");
        extraMoves.push({
          node: node,
          sessionId: sessionId,
          title: skillTitleMap[node] || NODE_LABELS[node] || rawKey,
          reason: reasonTxt
        });
      });
    }

    return (
      '<div class="card">' +
        '<div class="card-head-row" style="margin-bottom:12px;">' +
          '<div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
              '<h2 class="card-title" style="margin:0;">Today\'s Study Plan (' + dailyMins + ' min goal)</h2>' +
              (solidCounts ? '<span class="chip chip-ok pte-solid-pill" title="Skills proven unaided 7+ days after learning">Solid: ' + solidCounts.held + "/" + solidCounts.total + "</span>" : "") +
            "</div>" +
            '<p class="card-sub">Every practice win and mock updates your readiness forecast.</p>' +
          "</div>" +
          '<button type="button" class="btn btn-sm btn-secondary" id="btnHomeOpenLearnHub">Learn Hub' + iconSvg(c, "right") + "</button>" +
        "</div>" +
        '<div>' +
          items.map(function (step, i) {
            var reasonHit = itemReasons[i];
            return (
              '<button type="button" class="plan-row" data-home-plan="' + i + '">' +
                '<div class="plan-left">' +
                  '<div class="tile-icon tile-' + escHtml(step.tone) + '">' + iconSvg(c, step.action && step.action.kind === "mock" ? "play" : "sparkle") + "</div>" +
                  '<div style="min-width:0;">' +
                    '<div class="plan-title">' + escHtml(step.title) + "</div>" +
                    '<div class="plan-sub">' + escHtml(step.subtitle) + "</div>" +
                    (reasonHit ? '<div class="pte-why-next">Why this next: ' + escHtml(reasonHit.reason) + "</div>" : "") +
                  "</div>" +
                "</div>" +
                '<span class="chevron" aria-hidden="true">›</span>' +
              "</button>"
            );
          }).join("") +
        "</div>" +
        (extraMoves.length > 0
          ? '<div class="pte-next-moves-sub">' +
              '<div class="pte-next-moves-heading">Recommended Next Moves</div>' +
              extraMoves.map(function (mv) {
                return (
                  '<button type="button" class="plan-row" data-home-session="' + escHtml(mv.sessionId) + '">' +
                    '<div class="plan-left">' +
                      '<div class="tile-icon tile-violet">' + iconSvg(c, "sparkle") + "</div>" +
                      '<div style="min-width:0;">' +
                        '<div class="plan-title">' + escHtml(mv.title) + "</div>" +
                        '<div class="pte-why-next">Why this next: ' + escHtml(mv.reason) + "</div>" +
                      "</div>" +
                    "</div>" +
                    '<span class="chevron" aria-hidden="true">›</span>' +
                  "</button>"
                );
              }).join("") +
            "</div>"
          : "") +
      "</div>"
    );
  }

  function renderHome(container, ctx) {
    var c = rememberCtx(ctx);
    var host = container || (typeof document !== "undefined" ? document.getElementById("view-home") : null);
    if (!host) return;
    ensureRootUiStyles();

    var d = c.state && c.state.dashboard;
    if (!d) {
      host.innerHTML = '<div class="card"><div class="card-sub">Loading your study hub…</div></div>';
      return;
    }

    syncShellChrome(c);

    var guest = isGuestUser(c);
    var target = resolveTargetInfo(d);
    var cr = buildContinuousFallback(d, target);
    var g = extractGamifyStats(c);
    var solidCountsTop = extractRootSolidCounts(d);
    var entryFlow = getActiveEntryFlow(c);
    var seen = new Set(Array.isArray(d.seenItemIds) ? d.seenItemIds : []);
    var hasHistory = (d.history && d.history.length > 0) || cr.hasRealHistory;
    var hasContinuousData = Boolean(
      cr && (cr.source === "mock_blended" || cr.source === "mock_only" || cr.source === "practice_provisional" || hasHistory)
    );

    var displayName = looksAutoHandle(d.displayName) ? "" : d.displayName;
    var greetingHeading = guest ? "Welcome, Guest" : (displayName ? greetingText() + ", " + displayName : greetingText() + " — welcome back");
    var examDatePill = d.examDate
      ? '<span class="countdown-pill">📅 Target exam: ' + escHtml(fmtDateShort(d.examDate)) + (typeof d.daysUntilExam === "number" ? (d.daysUntilExam > 0 ? " (" + d.daysUntilExam + "d)" : d.daysUntilExam === 0 ? " (Today)" : " (Passed)") : "") + "</span>"
      : '<button type="button" class="btn-date-cta" id="btnHomeAddExamDate">+ Add exam date</button>';

    var headerHtml =
      '<div class="page-head" style="margin-bottom:16px;">' +
        "<div>" +
          '<h1 class="page-title">' + escHtml(greetingHeading) + "</h1>" +
          '<p class="page-sub" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
            "<span>" + escHtml(target.label) + "</span>" +
            "<span>·</span>" +
            (guest ? '<button type="button" class="link-btn" id="btnHomeSignInTop">Sign in to save</button><span>·</span>' : "") +
            '<button type="button" class="link-btn" id="btnHomeEditProfile">Edit in Profile</button>' +
          "</p>" +
        "</div>" +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
          examDatePill +
          '<span class="streak-pill">🔥 ' + g.streak + "d</span>" +
          '<span class="xp-pill">⚡ Lv ' + g.level + " · " + g.xpTotal + " XP</span>" +
          (solidCountsTop ? '<span class="chip chip-ok pte-solid-pill">Solid: ' + solidCountsTop.held + "/" + solidCountsTop.total + "</span>" : "") +
        "</div>" +
      "</div>";

    var mainSectionsHtml = renderResumeBannerHtml(d, c);

    // Track 1 / Track 2 Ad-Link Guided Exploration Card
    if (guest && entryFlow && entryFlow.flow === "bundle") {
      var raDone = (d.uniqueItemsPracticed > 0 && seen.size > 0) || Boolean(c.state && c.state.raLastResult);
      var wfdDone = Boolean(c.state && c.state.wfdLastResult);
      var mockDone = hasHistory;
      mainSectionsHtml +=
        '<div class="guest-explore-banner">' +
          '<div class="card-head-row">' +
            '<div><span class="chip chip-blue" style="margin-bottom:6px;">Guided Exploration</span><h2 class="card-title" style="font-size:20px;">Try Syfour Prep in 3 Quick Wins</h2><p class="card-sub">Explore freely as Guest — sign in anytime to save your scores and voice recordings.</p></div>' +
          "</div>" +
          '<div class="guest-explore-grid">' +
            '<div class="guest-explore-card">' +
              "<div>" +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><span class="guest-step-badge">1</span>' + (raDone ? '<span class="chip chip-ok">Done ✓</span>' : '<span class="chip chip-blue">Speaking</span>') + "</div>" +
                '<strong style="display:block;font-size:15.5px;margin-bottom:4px;">Read Aloud Word Check</strong>' +
                '<p class="card-sub">Read one short passage and inspect instant word-by-word clarity.</p>' +
              "</div>" +
              '<button type="button" class="btn btn-primary btn-sm btn-full" data-home-session="read-aloud">' + (raDone ? "Try another passage" : "Start Read Aloud") + iconSvg(c, "right") + "</button>" +
            "</div>" +
            '<div class="guest-explore-card">' +
              "<div>" +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><span class="guest-step-badge" style="background:linear-gradient(135deg,#f59e0b,#ea580c);">2</span>' + (wfdDone ? '<span class="chip chip-ok">Done ✓</span>' : '<span class="chip chip-warn">Listening</span>') + "</div>" +
                '<strong style="display:block;font-size:15.5px;margin-bottom:4px;">Write from Dictation</strong>' +
                '<p class="card-sub">Hear an exam-style sentence and check every word and ending.</p>' +
              "</div>" +
              '<button type="button" class="btn btn-primary btn-sm btn-full" data-home-session="write-from-dictation">' + (wfdDone ? "Practise another" : "Start Dictation") + iconSvg(c, "right") + "</button>" +
            "</div>" +
            '<div class="guest-explore-card">' +
              "<div>" +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><span class="guest-step-badge" style="background:linear-gradient(135deg,#10b981,#059669);">3</span>' + (mockDone ? '<span class="chip chip-ok">Done ✓</span>' : '<span class="chip chip-ok">25 min</span>') + "</div>" +
                '<strong style="display:block;font-size:15.5px;margin-bottom:4px;">25-min Express Mock</strong>' +
                '<p class="card-sub">Score all 4 PTE skills and unlock your personal readiness timeline.</p>' +
              "</div>" +
              '<button type="button" class="btn btn-emerald btn-sm btn-full" id="btnFlowExpressMock">' + (mockDone ? "Take another mock" : "Start Express Mock") + iconSvg(c, "right") + "</button>" +
            "</div>" +
          "</div>" +
          '<div class="guest-save-strip"><span>Ready to keep your targets, recordings &amp; streak?</span><button type="button" class="btn btn-secondary btn-sm" id="btnGuestSaveFlow">Sign in to save progress</button></div>' +
        "</div>";
    } else if (guest && entryFlow && entryFlow.flow && AD_FLOW_COPY[entryFlow.flow]) {
      var fDef = AD_FLOW_COPY[entryFlow.flow];
      mainSectionsHtml +=
        '<div class="guest-explore-banner">' +
          '<div class="card-head-row">' +
            '<div><span class="chip chip-blue" style="margin-bottom:6px;">' + escHtml(fDef.triedLabel) + '</span><h2 class="card-title" style="font-size:20px;">' + escHtml(fDef.title) + ' — Next Wins</h2><p class="card-sub">Try two more quick wins below to build a full picture across all 4 skills.</p></div>' +
          "</div>" +
          '<div class="grid-equal-2" style="margin-top:14px;">' +
            fDef.nextWins.map(function (nw) {
              var actAttr = nw.action.kind === "exam"
                ? 'data-home-exam="' + escHtml(nw.action.mode) + '"' + (nw.action.sprintSection ? ' data-home-sprint="' + escHtml(nw.action.sprintSection) + '"' : "")
                : 'data-home-session="' + escHtml(nw.action.id) + '"';
              return (
                '<div class="guest-explore-card">' +
                  '<div><strong style="display:block;font-size:15.5px;margin-bottom:4px;">' + escHtml(nw.title) + '</strong><p class="card-sub">' + escHtml(nw.sub) + "</p></div>" +
                  '<button type="button" class="btn btn-primary btn-sm" ' + actAttr + ">" + escHtml(nw.cta) + iconSvg(c, "right") + "</button>" +
                "</div>"
              );
            }).join("") +
          "</div>" +
          '<div class="guest-save-strip"><span>Exploring as Guest · provisional progress stays in this browser until you sign in.</span><button type="button" class="btn btn-secondary btn-sm" id="btnGuestSaveFlow">Sign in to save targets &amp; progress</button></div>' +
        "</div>";
    }

    var lockInCardHtml = renderLockInCardHtml(d, c);

    if (hasContinuousData) {
      // Single Contextual Smart Nudge Banner
      if (cr.smartNudge) {
        var nudgeCls = cr.smartNudge.tone === "amber" ? "nudge-warn" : cr.smartNudge.tone === "emerald" ? "nudge-celebrate" : "";
        var nudgeEmoji = cr.smartNudge.tone === "amber" ? "⏰" : cr.smartNudge.tone === "emerald" ? "🎉" : "⚡";
        var nudgeBody = cleanNoLegacyDates(cr.smartNudge.body || "")
          .replace(/to refresh your readiness forecast/gi, "to calibrate all 4 skills under exam timing");
        mainSectionsHtml +=
          '<div class="smart-nudge-banner ' + nudgeCls + '" id="homeSmartNudge">' +
            '<div class="nudge-left">' +
              '<div class="nudge-icon" aria-hidden="true">' + nudgeEmoji + "</div>" +
              '<div><div class="nudge-title">' + escHtml(cr.smartNudge.title) + '</div><div class="nudge-sub">' + escHtml(nudgeBody) + "</div></div>" +
            "</div>" +
            '<div class="nudge-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" id="btnHomeNudgeCta" data-nudge-action="' + escHtml(cr.smartNudge.ctaAction || "learn:recommended") + '">' + escHtml(cr.smartNudge.ctaLabel || "Continue") + iconSvg(c, "right") + "</button>" +
            "</div>" +
          "</div>";
      }

      var circ = 351.86;
      var frac = typeof cr.overallScore === "number" ? Math.max(0.06, Math.min(1, (cr.overallScore - 10) / 80)) : 0;
      var dashOff = (circ * (1 - frac)).toFixed(1);
      var arcCls = cr.allTargetsMet ? "pass" : cr.source === "practice_provisional" ? "provisional" : cr.onTrack === "behind" ? "warn" : "";
      var onTrackBadgeMap = {
        ready: { cls: "chip-ok", text: "Target Ready!" },
        ahead: { cls: "chip-ok", text: "Ahead by " + (cr.daysDeltaVsExam || 0) + " days" },
        on_track: { cls: "chip-blue", text: "On Track" },
        behind: { cls: "chip-warn", text: "Pick Up Pace" },
        no_date: { cls: "chip-teal", text: d.examDate ? "Building Pace" : "Set Exam Date" }
      };
      var trackBadge = onTrackBadgeMap[cr.onTrack] || onTrackBadgeMap.no_date;
      var sourceBadge = cr.source === "practice_provisional" ? "Provisional Practice Estimate" : cr.source === "mock_blended" ? "Practice + Mock Blend" : "Mock Forecast";

      mainSectionsHtml +=
        '<div class="home-hero-grid">' +
          '<div class="card forecast-hero-card">' +
            '<div class="forecast-hero-top">' +
              '<span class="chip chip-blue">' + escHtml(sourceBadge) + "</span>" +
              '<span class="chip ' + trackBadge.cls + '">' + escHtml(trackBadge.text) + "</span>" +
            "</div>" +
            '<div class="forecast-main-row">' +
              '<div class="score-ring-wrap">' +
                '<svg class="score-ring-svg" viewBox="0 0 140 140" aria-hidden="true">' +
                  '<circle class="score-ring-track" cx="70" cy="70" r="56" />' +
                  '<circle class="score-ring-arc ' + arcCls + '" cx="70" cy="70" r="56" stroke-dasharray="' + circ + '" stroke-dashoffset="' + dashOff + '" />' +
                "</svg>" +
                '<div class="score-ring-center">' +
                  '<span class="score-big">' + (cr.overallScore != null ? cr.overallScore : "—") + "</span>" +
                  '<span class="score-denom">OVERALL / 90</span>' +
                "</div>" +
              "</div>" +
              '<div class="forecast-copy">' +
                '<h2 class="forecast-verdict-title">' + (cr.allTargetsMet ? "Ready for your target!" : cr.projectedReadyDate ? "Projected ready by " + escHtml(fmtDateShort(cr.projectedReadyDate)) : "Keep building momentum") + "</h2>" +
                '<p class="card-sub">' + escHtml(cleanNoLegacyDates(cr.verdict || "")) + "</p>" +
                '<div class="forecast-pills">' +
                  (cr.velocityPtsPerWeek > 0 ? '<span class="velocity-pill">↗ +' + cr.velocityPtsPerWeek + " pts/week</span>" : "") +
                  (cr.confidenceBand ? '<span class="chip chip-neutral">Range ' + cr.confidenceBand.low + "–" + cr.confidenceBand.high + "</span>" : "") +
                "</div>" +
                '<div style="margin-top:4px;"><button type="button" class="btn btn-primary" id="btnHomeContinuePlan">Continue Today\'s Plan' + iconSvg(c, "right") + "</button></div>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="card trajectory-card">' +
            '<div class="card-head-row"><div><h2 class="card-title">Readiness Trajectory</h2><p class="card-sub">Measured progress &amp; projected target date</p></div></div>' +
            '<div class="trajectory-svg-wrap">' + buildForecastTrajectorySvg(d, cr, target) + "</div>" +
            '<div class="trajectory-legend"><span>● Measured (practice + mocks)</span><span style="color:var(--emerald-ink);">┄ Projected pace</span></div>' +
          "</div>" +
        "</div>";

      mainSectionsHtml += lockInCardHtml;
      mainSectionsHtml += renderSkillCardsHtml(cr, target, c, d);
      mainSectionsHtml += '<div class="grid-2">' + renderDailyPlanHtml(d, cr, c) + renderWeeklyMomentumHtml(d, cr, c) + "</div>";
    } else {
      // Day-1 Friendly Baseline Hero (0 mocks & <2 practice items)
      mainSectionsHtml +=
        '<div class="card forecast-hero-card" style="margin-bottom:20px;">' +
          '<div class="forecast-hero-top">' +
            '<span class="chip chip-blue">Day 1 Baseline</span>' +
            (!d.onboardingCompletedAt ? '<button type="button" class="btn btn-soft btn-sm" id="btnHomeRunOnboarding">Personalize plan (1 min)</button>' : "") +
          "</div>" +
          '<div class="forecast-main-row">' +
            '<div class="score-ring-wrap no-score">' +
              '<svg class="score-ring-svg" viewBox="0 0 140 140" aria-hidden="true"><circle class="score-ring-track" cx="70" cy="70" r="56" /><circle class="score-ring-arc" cx="70" cy="70" r="56" /></svg>' +
              '<div class="score-ring-center"><span class="score-big">—</span><span class="score-denom">NOT TESTED YET</span></div>' +
            "</div>" +
            '<div class="forecast-copy">' +
              '<h2 class="forecast-verdict-title">Start building your live readiness forecast</h2>' +
              '<p class="card-sub">Both your daily practice sessions and timed mocks gradually build your personal 10–90 score forecast and projected ready date.</p>' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:4px;">' +
                '<button type="button" class="btn btn-primary" id="btnDay1ExpressMock">' + iconSvg(c, "play") + "Take a 25-min Express Mock</button>" +
                '<button type="button" class="btn btn-secondary" data-home-session="read-aloud">Try a 6-min Read Aloud session' + iconSvg(c, "right") + "</button>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>";

      mainSectionsHtml += lockInCardHtml;
      mainSectionsHtml += renderSkillCardsHtml(cr, target, c, d);
      mainSectionsHtml += renderDailyPlanHtml(d, cr, c);
    }

    host.innerHTML = headerHtml + mainSectionsHtml;

    // Wire Home actions
    var startLockInBtn = document.getElementById("btnStartLockInCheck");
    if (startLockInBtn) {
      startLockInBtn.onclick = function () { openLockInModal(c); };
    }
    var lockInGuideBtn = document.getElementById("btnLockInGuideLink");
    if (lockInGuideBtn) {
      lockInGuideBtn.onclick = function () { openGuideDrawer("solid-skills", { ctx: c }); };
    }

    var signInTop = document.getElementById("btnHomeSignInTop");
    if (signInTop) signInTop.onclick = function () { openAuthModal(c, { reason: "practice_win" }); };

    var guestSaveFlow = document.getElementById("btnGuestSaveFlow");
    if (guestSaveFlow) guestSaveFlow.onclick = function () { openAuthModal(c, { reason: "targets", tab: "signup" }); };

    var addDateBtn = document.getElementById("btnHomeAddExamDate");
    if (addDateBtn) addDateBtn.onclick = function () { navigateTo(c, "profile", { focus: "exam-date" }); };

    var editProfileBtn = document.getElementById("btnHomeEditProfile");
    if (editProfileBtn) editProfileBtn.onclick = function () { navigateTo(c, "profile"); };

    var onboardBtn = document.getElementById("btnHomeRunOnboarding");
    if (onboardBtn) onboardBtn.onclick = function () { navigateTo(c, "onboarding"); };

    var day1Mock = document.getElementById("btnDay1ExpressMock");
    if (day1Mock) day1Mock.onclick = function () { setBusy(day1Mock, "Starting…", function () { return launchExam(c, { mode: "quick_express_mock" }); }); };

    var flowMock = document.getElementById("btnFlowExpressMock");
    if (flowMock) flowMock.onclick = function () { setBusy(flowMock, "Starting…", function () { return launchExam(c, { mode: "quick_express_mock" }); }); };

    var resumeBtn = document.getElementById("btnHomeResumeExam");
    if (resumeBtn && d.activeExam) {
      resumeBtn.onclick = function () {
        setBusy(resumeBtn, "Opening…", function () {
          if (typeof c.resumeExamById === "function") return c.resumeExamById(d.activeExam.examId);
          return launchExam(c, { resumeExamId: d.activeExam.examId });
        });
      };
    }

    var discardBtn = document.getElementById("btnHomeDiscardExam");
    if (discardBtn && d.activeExam) {
      discardBtn.onclick = async function () {
        var confirmed = typeof c.confirmDialog === "function"
          ? await c.confirmDialog({
              title: "Discard unfinished mock?",
              body: "Your answers in this unfinished mock will be cleared. Finished mocks and scores are not affected.",
              confirmLabel: "Discard mock",
              cancelLabel: "Keep it",
              tone: "danger"
            })
          : global.confirm("Discard this unfinished mock?");
        if (!confirmed) return;
        try {
          await callApi(c, "/api/exam/" + encodeURIComponent(d.activeExam.examId) + "/discard", { learnerId: getLearnerId(c) });
          showToast(c, "Unfinished mock discarded", "info");
          await refreshDash(c);
        } catch (err) {
          showToast(c, "Couldn't discard: " + err.message, "err");
        }
      };
    }

    var nudgeBtn = document.getElementById("btnHomeNudgeCta");
    if (nudgeBtn) {
      nudgeBtn.onclick = function () {
        var act = nudgeBtn.dataset.nudgeAction || "";
        if (act === "profile:exam-date") navigateTo(c, "profile", { focus: "exam-date" });
        else if (act === "exams:express") setBusy(nudgeBtn, "Starting…", function () { return launchExam(c, { mode: "quick_express_mock" }); });
        else if (act === "progress") navigateTo(c, "progress");
        else launchSession(c, (cr.learnRecommendations && cr.learnRecommendations.nextMoves && cr.learnRecommendations.nextMoves[0] && cr.learnRecommendations.nextMoves[0].sessionId) || "read-aloud");
      };
    }

    var continuePlanBtn = document.getElementById("btnHomeContinuePlan");
    if (continuePlanBtn) {
      continuePlanBtn.onclick = function () {
        var firstPlanRow = host.querySelector("[data-home-plan='0']");
        if (firstPlanRow) { firstPlanRow.click(); return; }
        launchSession(c, skillRecommendedSession(cr.weakestSkill || "speaking"));
      };
    }

    var openLearnHubBtn = document.getElementById("btnHomeOpenLearnHub");
    if (openLearnHubBtn) openLearnHubBtn.onclick = function () { navigateTo(c, "learn"); };

    host.querySelectorAll("[data-home-session]").forEach(function (btn) {
      btn.onclick = function () { launchSession(c, btn.dataset.homeSession); };
    });

    host.querySelectorAll("[data-home-exam]").forEach(function (btn) {
      btn.onclick = function () {
        var mode = btn.dataset.homeExam;
        var sprint = btn.dataset.homeSprint;
        setBusy(btn, "Starting…", function () {
          return launchExam(c, sprint ? { mode: mode, sprintSection: sprint } : { mode: mode });
        });
      };
    });

    host.querySelectorAll("[data-home-plan]").forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.dataset.homePlan);
        var steps = Array.isArray(d.dailyPlan) ? d.dailyPlan : [];
        var step = steps[idx];
        if (!step || !step.action) {
          var recs = cr.learnRecommendations && cr.learnRecommendations.nextMoves;
          var r = recs && recs[idx];
          launchSession(c, (r && r.sessionId) || "read-aloud");
          return;
        }
        if (step.action.kind === "session") launchSession(c, step.action.sessionId);
        else if (step.action.kind === "studio") {
          var studioToSession = { "pronunciation": "read-aloud", "image-lecture": "describe-image", "frameworks": "summarize-group-discussion", "listening-writing": "write-from-dictation", "reading-writing": "fill-in-blanks" };
          launchSession(c, studioToSession[step.action.studio] || "read-aloud");
        } else if (step.action.kind === "mock") {
          setBusy(btn, "Starting…", function () { return launchExam(c, { mode: step.action.mode || "quick_express_mock" }); });
        } else {
          setBusy(btn, "Starting…", function () { return launchExam(c, { mode: "section_sprint", sprintSection: step.action.sprintSection }); });
        }
      };
    });
  }

  // -------------------------------------------------------------------------
  // 7. Dedicated Full-Page Profile & Settings (`renderProfile(container, ctx)`)
  // -------------------------------------------------------------------------

  function getProfileDraft(ctx) {
    var c = rememberCtx(ctx);
    var d = (c.state && c.state.dashboard) || {};
    var lid = getLearnerId(c);
    var target = resolveTargetInfo(d);
    var hasDash = Boolean(d && d.learnerId);
    if (!_profileDraft || _profileDraftLearner !== lid || (!_profileDraft._hydrated && hasDash)) {
      _profileDraftLearner = lid;
      var savedReminders = true;
      try {
        var r = global.localStorage.getItem(REMINDERS_STORAGE_KEY);
        if (r === "0") savedReminders = false;
      } catch (_e) {}
      _profileDraft = {
        _hydrated: hasDash,
        displayName: looksAutoHandle(d.displayName) ? "" : (d.displayName || ""),
        targetPreset: target.id || "au_proficient",
        customFloors: Object.assign({ listening: 65, reading: 65, writing: 65, speaking: 65 }, target.skillFloors, d.customSkillFloors || {}),
        examDate: d.examDate || "",
        examDateUnsure: !d.examDate,
        dailyStudyMinutes: d.dailyStudyMinutes || 45,
        weeklyMockGoal: typeof d.weeklyMockGoal === "number" ? d.weeklyMockGoal : 1,
        smartReminders: typeof d.smartReminders === "boolean" ? d.smartReminders : savedReminders,
        preferredAccent: d.preferredAccent || (c.state && c.state.raAccent) || "en-AU",
        nepaliCoach: typeof d.nepaliCoach === "boolean" ? d.nepaliCoach : Boolean(c.state && c.state.nepaliCoach),
        researchConsent: Boolean(d.researchConsent)
      };
    } else if (typeof _profileDraft.researchConsent !== "boolean") {
      _profileDraft.researchConsent = Boolean(d.researchConsent);
    }
    return _profileDraft;
  }

  function hasGoogleLinked(ctx) {
    var c = rememberCtx(ctx);
    var d = (c.state && c.state.dashboard) || {};
    var auth = c.state && c.state.auth;
    var list = []
      .concat(Array.isArray(d.authProviders) ? d.authProviders : [])
      .concat(auth && Array.isArray(auth.providers) ? auth.providers : []);
    return list.some(function (p) { return String(p).toLowerCase() === "google"; });
  }

  function renderProfile(container, ctx) {
    var c = rememberCtx(ctx);
    var host = container || (typeof document !== "undefined" ? document.getElementById("view-profile") : null);
    if (!host) return;
    ensureRootUiStyles();

    var d = (c.state && c.state.dashboard) || {};
    var guest = isGuestUser(c);
    var draft = getProfileDraft(c);
    var googleLinked = hasGoogleLinked(c);
    var authEmail = (c.state && c.state.auth && c.state.auth.email) || d.authEmail || "";
    var avatarChar = (draft.displayName || (guest ? "G" : authEmail || "S")).slice(0, 1).toUpperCase();
    var pendingFocus = c.state && c.state.profileFocusSection;

    var micMsg = "";
    if (_profileMicCheck.status === "recording") {
      micMsg = "Speak normally for 3 seconds… (" + Math.max(0, 3 - Math.floor(_profileMicCheck.elapsedSec)) + "s)";
    } else if (_profileMicCheck.status === "done" && _profileMicCheck.recording) {
      var ac = _profileMicCheck.recording.acousticMetrics;
      micMsg = (ac && ac.heardSpeech) || (_profileMicCheck.recording.bytes > 1000)
        ? "Microphone working cleanly! Play back your test clip to verify clarity."
        : "Recording finished, but volume looked quiet — check your mic input and try again.";
    } else if (_profileMicCheck.status === "error") {
      micMsg = _profileMicCheck.errorMsg || "Microphone check couldn't start.";
    }

    host.innerHTML =
      '<div class="page-head" style="margin-bottom:18px;">' +
        '<div><h1 class="page-title">Profile &amp; Settings</h1><p class="page-sub">Manage your sign-in, exam goal, Target PTE Exam Date, daily study pace, and audio setup.</p></div>' +
        '<button type="button" class="btn btn-primary" id="btnProfileSaveTop">Save changes</button>' +
      "</div>" +
      '<div class="profile-layout">' +
        // Left Column: Account & Sign-In + Quick Section Links
        '<div class="stack">' +
          '<div class="card profile-account-card" id="profileSecAccount">' +
            '<div class="profile-identity-row">' +
              '<div class="profile-avatar profile-avatar-lg">' + escHtml(avatarChar) + "</div>" +
              '<div style="min-width:0;">' +
                '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                  '<strong style="font-family:var(--font-display);font-size:18px;">' + escHtml(draft.displayName || (guest ? "Guest" : "Learner")) + "</strong>" +
                  '<span class="chip ' + (guest ? "chip-neutral" : "chip-ok") + '">' + (guest ? "Guest" : "Signed in ✓") + "</span>" +
                "</div>" +
                '<div style="font-size:13px;color:var(--muted);margin-top:2px;">' + escHtml(guest ? "Progress saved locally in this browser" : (authEmail || "Verified Account")) + "</div>" +
              "</div>" +
            "</div>" +
            '<div>' +
              '<label for="profNameInput" class="field-label">Display name</label>' +
              '<input type="text" id="profNameInput" class="input-area input-compact" placeholder="' + (guest ? "Guest" : "Your name") + '" value="' + escHtml(draft.displayName) + '" />' +
            "</div>" +
            '<div class="profile-provider-box">' +
              (guest
                ? '<div><strong style="font-size:14px;">Sync across devices</strong><div class="card-sub">Sign in with Google or email to back up your scores and voice recordings.</div></div>' +
                  '<button type="button" class="btn btn-primary btn-full" id="btnProfSignIn">Sign in / Create account</button>'
                : '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">' +
                    (googleLinked
                      ? '<span class="chip chip-ok">Google connected ✓</span>'
                      : '<button type="button" class="btn btn-google btn-sm" id="btnProfConnectGoogle">Connect with Google</button>') +
                    '<button type="button" class="btn btn-ghost btn-sm" id="btnProfSignOut">Sign out</button>' +
                  "</div>") +
            "</div>" +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-prof-jump="profileSecAccount">Account</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-prof-jump="profileSecGoal">Exam Goal</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-prof-jump="profileSecPlan">Exam Date</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-prof-jump="profileSecAudio">Audio Check</button>' +
            "</div>" +
          "</div>" +
        "</div>" +

        // Right Column: Exam Goal, Exam Date & Study Plan, Coaching & Audio
        '<div class="stack">' +
          '<div class="card" id="profileSecGoal">' +
            '<div class="card-head-row" style="margin-bottom:14px;">' +
              '<div><h2 class="card-title">Exam Goal &amp; Targets</h2><p class="card-sub">You must reach your required score in each skill separately.</p></div>' +
              '<button type="button" class="link-btn" id="btnProfCompareVisa">Compare visa levels →</button>' +
            "</div>" +
            '<div class="goal-grid">' +
              GOAL_CARDS.map(function (gc) {
                var isGlobalMatch = gc.id === "global_65" && (draft.targetPreset === "global_65" || draft.targetPreset === "global_79" || draft.targetPreset === "uniform_50");
                var selected = isGlobalMatch || draft.targetPreset === gc.id;
                return (
                  '<button type="button" class="goal-card ' + (selected ? "selected" : "") + '" data-prof-goal="' + escHtml(gc.id) + '" aria-pressed="' + selected + '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;">' +
                      '<span class="choice-card-title">' + escHtml(gc.title) + "</span>" +
                      '<span class="chip ' + (selected ? "chip-blue" : "chip-neutral") + '">' + escHtml(gc.badge) + "</span>" +
                    "</div>" +
                    '<span class="choice-card-sub">' + escHtml(gc.sub) + "</span>" +
                  "</button>"
                );
              }).join("") +
            "</div>" +
            ((draft.targetPreset === "global_65" || draft.targetPreset === "global_79" || draft.targetPreset === "uniform_50")
              ? '<div class="coach-callout" style="margin-top:12px;"><div class="field-label" style="margin-bottom:8px;">Global score level per skill</div><div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                [["uniform_50", "50+ All Skills"], ["global_65", "65+ All Skills"], ["global_79", "79+ All Skills"]].map(function (gp) {
                  var on = draft.targetPreset === gp[0];
                  return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-prof-global="' + gp[0] + '">' + gp[1] + "</button>";
                }).join("") +
                "</div></div>"
              : "") +
            (draft.targetPreset === "custom"
              ? '<div class="coach-callout" style="margin-top:12px;">' +
                  '<div class="field-label">Custom per-skill targets (10–90)</div>' +
                  '<div class="custom-scores-grid">' +
                    [["listening", "Listening"], ["reading", "Reading"], ["writing", "Writing"], ["speaking", "Speaking"]].map(function (sk) {
                      return '<div><label class="field-label" for="profCustom_' + sk[0] + '">' + sk[1] + '</label><input type="number" min="10" max="90" id="profCustom_' + sk[0] + '" data-prof-floor="' + sk[0] + '" class="input-area input-compact" value="' + escHtml(draft.customFloors[sk[0]] || 65) + '" /></div>';
                    }).join("") +
                  "</div>" +
                "</div>"
              : "") +
          "</div>" +

          '<div class="card" id="profileSecPlan">' +
            '<div class="card-head-row" style="margin-bottom:14px;">' +
              '<div><h2 class="card-title">Target PTE Exam Date &amp; Study Plan</h2><p class="card-sub">Your readiness projection and sprint phases adjust automatically to your dates.</p></div>' +
            "</div>" +
            '<div class="stack-sm">' +
              '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">' +
                '<div>' +
                  '<label for="profExamDateInput" class="field-label">Target PTE Exam Date</label>' +
                  '<input type="date" id="profExamDateInput" class="input-area input-compact" min="' + todayYmd() + '" value="' + escHtml(draft.examDateUnsure ? "" : draft.examDate) + '" ' + (draft.examDateUnsure ? "disabled" : "") + ' style="max-width:220px;" />' +
                "</div>" +
                '<label style="display:inline-flex;align-items:center;gap:8px;margin-top:18px;cursor:pointer;font-size:13.5px;font-weight:600;">' +
                  '<input type="checkbox" id="profExamDateUnsure" ' + (draft.examDateUnsure ? "checked" : "") + " />" +
                  "<span>Not sure yet — pause exam countdown</span>" +
                "</label>" +
              "</div>" +
              '<div class="pace-grid">' +
                '<div>' +
                  '<div class="field-label" style="margin-bottom:8px;">Daily study minutes</div>' +
                  '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                    [[20, "20m"], [45, "45m"], [60, "1h"], [120, "2h"]].map(function (m) {
                      var on = Number(draft.dailyStudyMinutes) === m[0];
                      return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-prof-mins="' + m[0] + '">' + m[1] + "</button>";
                    }).join("") +
                  "</div>" +
                "</div>" +
                '<div>' +
                  '<div class="field-label" style="margin-bottom:8px;">Weekly timed mocks</div>' +
                  '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                    [[0, "0 (Flexible)"], [1, "1 / wk"], [2, "2 / wk"]].map(function (wk) {
                      var on = Number(draft.weeklyMockGoal) === wk[0];
                      return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-prof-mocks="' + wk[0] + '">' + wk[1] + "</button>";
                    }).join("") +
                  "</div>" +
                "</div>" +
              "</div>" +
              '<label class="nepali-opt-row">' +
                '<input type="checkbox" id="profSmartReminders" ' + (draft.smartReminders ? "checked" : "") + " />" +
                "<div><strong>Smart study reminders</strong><small>Show one timely Home reminder when a weekly mock is due or your exam date approaches.</small></div>" +
              "</label>" +
            "</div>" +
          "</div>" +

          '<div class="card" id="profileSecAudio">' +
            '<div class="card-head-row" style="margin-bottom:14px;">' +
              '<div><h2 class="card-title">Coaching &amp; Audio</h2><p class="card-sub">Set your default voice accent and test your mic &amp; speakers.</p></div>' +
              '<button type="button" class="link-btn" id="btnProfRerunOnboarding">Re-run guided setup →</button>' +
            "</div>" +
            '<div class="stack-sm">' +
              "<div>" +
                '<div class="field-label" style="margin-bottom:8px;">Default listening accent</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                  [["en-AU", "Australian"], ["en-GB", "British"], ["en-US", "American"], ["en-IN", "South Asian"]].map(function (ac) {
                    var on = draft.preferredAccent === ac[0];
                    return '<button type="button" class="btn btn-sm ' + (on ? "btn-primary" : "btn-secondary") + '" data-prof-accent="' + ac[0] + '">' + ac[1] + "</button>";
                  }).join("") +
                "</div>" +
              "</div>" +
              '<label class="nepali-opt-row">' +
                '<input type="checkbox" id="profNepaliToggle" ' + (draft.nepaliCoach ? "checked" : "") + " />" +
                '<div><strong>नेपालीमा बुझ्नुहोस् (Nepali Coach helper)</strong><small>Show concise Nepali takeaways inside AI Coach feedback (practice &amp; exam audio remain 100% English).</small></div>' +
              "</label>" +
              '<div class="coach-callout callout-neutral">' +
                '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">' +
                  '<strong>3-Second Mic &amp; Speaker Quick Check</strong>' +
                  (_profileMicCheck.speakerOk ? '<span class="chip chip-ok">Speaker ready ✓</span>' : "") +
                "</div>" +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="btnProfTestSpeaker">' + iconSvg(c, "volume") + "Test Speaker</button>" +
                  '<button type="button" class="btn ' + (_profileMicCheck.status === "recording" ? "btn-danger" : "btn-primary") + ' btn-sm" id="btnProfTestMic">' +
                    iconSvg(c, _profileMicCheck.status === "recording" ? "stop" : "mic") +
                    (_profileMicCheck.status === "recording" ? "Stop check" : "Test Mic (3s)") +
                  "</button>" +
                  (_profileMicCheck.recording && _profileMicCheck.recording.audioUrl
                    ? '<button type="button" class="btn btn-soft btn-sm" id="btnProfPlayMicTest">' + iconSvg(c, "play") + "Play back my test</button>"
                    : "") +
                "</div>" +
                '<div class="skill-track" style="margin-top:10px;" aria-label="Microphone input level"><div class="skill-fill emerald" id="profMicLevelFill" style="width:' + Math.round((_profileMicCheck.level || 0) * 100) + '%"></div></div>' +
                '<div id="profMicStatus" style="font-size:12.5px;font-weight:600;margin-top:8px;color:' + (_profileMicCheck.status === "error" ? "var(--coral)" : "var(--ink-soft)") + ';">' +
                  escHtml(micMsg || 'Tap "Test Mic (3s)" and speak a short sentence aloud.') +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +

          '<div class="card" id="profileSecPrivacy">' +
            '<div class="card-head-row" style="margin-bottom:14px;">' +
              '<div><h2 class="card-title">Learning Science &amp; Privacy</h2><p class="card-sub">Control optional anonymous research sharing.</p></div>' +
            "</div>" +
            '<label class="nepali-opt-row pte-consent-card" for="profResearchConsent">' +
              '<input type="checkbox" id="profResearchConsent" ' + (draft.researchConsent ? "checked" : "") + " />" +
              "<div>" +
                "<strong>Help Improve Syfour Learning Science (Optional Anonymous Study)</strong>" +
                "<small>Allow Syfour to include your anonymous study timing, spacing intervals, and teaching-format comparisons (attested learning-science research). Unchecked by default; toggle anytime.</small>" +
              "</div>" +
            "</label>" +
          "</div>" +

          '<div style="display:flex;justify-content:flex-end;">' +
            '<button type="button" class="btn btn-primary btn-lg" id="btnProfileSaveBottom">Save Profile &amp; Study Plan</button>' +
          "</div>" +
        "</div>" +
      "</div>";

    if (pendingFocus === "exam-date") {
      if (c.state) c.state.profileFocusSection = null;
      var dateEl = document.getElementById("profExamDateInput");
      if (dateEl) {
        setTimeout(function () {
          try {
            dateEl.scrollIntoView({ behavior: "smooth", block: "center" });
            if (!dateEl.disabled) dateEl.focus();
          } catch (_e) {}
        }, 60);
      }
    }

    host.querySelectorAll("[data-prof-jump]").forEach(function (btn) {
      btn.onclick = function () {
        var el = document.getElementById(btn.dataset.profJump);
        if (el) { try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_e) {} }
      };
    });

    var nameInp = document.getElementById("profNameInput");
    if (nameInp) nameInp.oninput = function () { draft.displayName = nameInp.value; };

    var profSignIn = document.getElementById("btnProfSignIn");
    if (profSignIn) profSignIn.onclick = function () { openAuthModal(c, { reason: "recordings" }); };

    var profGoogleBtn = document.getElementById("btnProfConnectGoogle");
    if (profGoogleBtn) {
      profGoogleBtn.onclick = function () {
        setBusy(profGoogleBtn, "Connecting…", function () { return startGoogleIdentityLink(c, { returnHash: "#/profile" }); });
      };
    }

    var profSignOut = document.getElementById("btnProfSignOut");
    if (profSignOut) {
      profSignOut.onclick = function () {
        setBusy(profSignOut, "Signing out…", async function () {
          await signOut(c);
          _profileDraft = null;
          renderProfile(host, c);
        });
      };
    }

    var compareVisa = document.getElementById("btnProfCompareVisa");
    if (compareVisa) compareVisa.onclick = function () { openGuideDrawer("visa-tiers", { ctx: c }); };

    host.querySelectorAll("[data-prof-goal]").forEach(function (btn) {
      btn.onclick = function () { draft.targetPreset = btn.dataset.profGoal; renderProfile(host, c); };
    });

    host.querySelectorAll("[data-prof-global]").forEach(function (btn) {
      btn.onclick = function () { draft.targetPreset = btn.dataset.profGlobal; renderProfile(host, c); };
    });

    host.querySelectorAll("[data-prof-floor]").forEach(function (inp) {
      inp.oninput = function () {
        draft.customFloors[inp.dataset.profFloor] = Math.max(10, Math.min(90, Math.round(Number(inp.value) || 65)));
      };
    });

    var pDateInp = document.getElementById("profExamDateInput");
    if (pDateInp) {
      pDateInp.onchange = function () {
        draft.examDate = pDateInp.value;
        draft.examDateUnsure = !pDateInp.value;
        var chk = document.getElementById("profExamDateUnsure");
        if (chk) chk.checked = draft.examDateUnsure;
      };
    }

    var pUnsureChk = document.getElementById("profExamDateUnsure");
    if (pUnsureChk) {
      pUnsureChk.onchange = function () {
        draft.examDateUnsure = Boolean(pUnsureChk.checked);
        if (draft.examDateUnsure) draft.examDate = "";
        renderProfile(host, c);
      };
    }

    host.querySelectorAll("[data-prof-mins]").forEach(function (btn) {
      btn.onclick = function () { draft.dailyStudyMinutes = Number(btn.dataset.profMins); renderProfile(host, c); };
    });

    host.querySelectorAll("[data-prof-mocks]").forEach(function (btn) {
      btn.onclick = function () { draft.weeklyMockGoal = Number(btn.dataset.profMocks); renderProfile(host, c); };
    });

    var remChk = document.getElementById("profSmartReminders");
    if (remChk) remChk.onchange = function () { draft.smartReminders = Boolean(remChk.checked); };

    host.querySelectorAll("[data-prof-accent]").forEach(function (btn) {
      btn.onclick = function () { draft.preferredAccent = btn.dataset.profAccent; renderProfile(host, c); };
    });

    var nepChk = document.getElementById("profNepaliToggle");
    if (nepChk) nepChk.onchange = function () { draft.nepaliCoach = Boolean(nepChk.checked); };
    var resChk = document.getElementById("profResearchConsent");
    if (resChk) resChk.onchange = function () { draft.researchConsent = Boolean(resChk.checked); };

    var rerunObBtn = document.getElementById("btnProfRerunOnboarding");
    if (rerunObBtn) {
      rerunObBtn.onclick = function () {
        _onboardingDraft = null;
        _onboardingStep = 1;
        navigateTo(c, "onboarding");
      };
    }

    var testSpeakerBtn = document.getElementById("btnProfTestSpeaker");
    if (testSpeakerBtn) {
      testSpeakerBtn.onclick = async function () {
        var eng = ensureAudioEngineConfigured(c);
        try {
          if (eng && typeof eng.unlockAudio === "function") await eng.unlockAudio();
          if (eng && typeof eng.playBeep === "function") {
            await eng.playBeep(880, 260, { decayBufferMs: 80 });
          }
          _profileMicCheck.speakerOk = true;
          showToast(c, "Speaker chime played!", "ok");
          renderProfile(host, c);
        } catch (err) {
          showToast(c, "Couldn't play speaker test: " + (err.message || "audio blocked"), "err");
        }
      };
    }

    var testMicBtn = document.getElementById("btnProfTestMic");
    if (testMicBtn) {
      testMicBtn.onclick = async function () {
        var eng = ensureAudioEngineConfigured(c);
        if (!eng || typeof eng.startRecording !== "function") {
          _profileMicCheck.status = "error";
          _profileMicCheck.errorMsg = "Audio recording engine isn't loaded in this browser.";
          renderProfile(host, c);
          return;
        }
        if (_profileMicCheck.status === "recording") {
          var stopped = await eng.stopRecording("manual");
          _profileMicCheck.status = "done";
          _profileMicCheck.recording = stopped;
          _profileMicCheck.level = 0;
          renderProfile(host, c);
          return;
        }

        _profileMicCheck.status = "recording";
        _profileMicCheck.elapsedSec = 0;
        _profileMicCheck.level = 0;
        _profileMicCheck.errorMsg = "";
        _profileMicCheck.recording = null;
        renderProfile(host, c);

        try {
          await eng.startRecording({
            maxDurationSec: 3,
            silenceAutoStopMs: 0,
            initialSilenceAutoStopMs: 0,
            onLevel: function (lvl) {
              _profileMicCheck.level = lvl;
              var bar = document.getElementById("profMicLevelFill");
              if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, lvl)) * 100) + "%";
            },
            onTick: function (elapsedSec) {
              _profileMicCheck.elapsedSec = elapsedSec;
              var st = document.getElementById("profMicStatus");
              if (st) st.textContent = "Speak normally for 3 seconds… (" + Math.max(0, Math.ceil(3 - elapsedSec)) + "s)";
            },
            onAutoStop: function (result) {
              _profileMicCheck.status = "done";
              _profileMicCheck.recording = result;
              _profileMicCheck.level = 0;
              renderProfile(host, c);
              showToast(c, "3-second mic check captured!", "ok");
            }
          });
        } catch (err) {
          _profileMicCheck.status = "error";
          _profileMicCheck.level = 0;
          _profileMicCheck.errorMsg = err && err.name === "NotAllowedError"
            ? "Microphone permission was blocked — allow mic access in your browser bar and try again."
            : (err && err.message) || "Couldn't access your microphone.";
          renderProfile(host, c);
        }
      };
    }

    var playMicBtn = document.getElementById("btnProfPlayMicTest");
    if (playMicBtn) {
      playMicBtn.onclick = async function () {
        var eng = ensureAudioEngineConfigured(c);
        var rec = _profileMicCheck.recording;
        if (!rec) return;
        try {
          if (eng && typeof eng.playPassage === "function") {
            var buf = rec.audioBuffer || (rec.audioBufferPromise ? await rec.audioBufferPromise : null);
            if (buf) {
              await eng.playPassage({ audioBuffer: buf });
              return;
            }
          }
          if (rec.audioUrl) {
            var audio = new Audio(rec.audioUrl);
            await audio.play();
          }
        } catch (err) {
          showToast(c, "Couldn't play back test clip: " + (err.message || "blocked"), "err");
        }
      };
    }

    var handleSaveProfile = function (btn) {
      return setBusy(btn, "Saving…", async function () {
        try {
          var payload = {
            displayName: (draft.displayName || "").trim() || undefined,
            targetPreset: draft.targetPreset,
            customSkillFloors: draft.targetPreset === "custom" ? draft.customFloors : null,
            examDate: draft.examDateUnsure ? null : (draft.examDate || null),
            dailyStudyMinutes: Number(draft.dailyStudyMinutes) || 45,
            weeklyMockGoal: Number(draft.weeklyMockGoal),
            smartReminders: Boolean(draft.smartReminders),
            preferredAccent: draft.preferredAccent || "en-AU",
            nepaliCoach: Boolean(draft.nepaliCoach),
            researchConsent: Boolean(draft.researchConsent)
          };
          await persistProfilePrefs(c, payload);
          _profileDraft = null;
          showToast(c, "Profile & study plan saved!", "ok");
          renderProfile(host, c);
        } catch (err) {
          showToast(c, "Couldn't save changes: " + err.message, "err");
        }
      });
    };

    var saveTop = document.getElementById("btnProfileSaveTop");
    var saveBot = document.getElementById("btnProfileSaveBottom");
    if (saveTop) saveTop.onclick = function () { handleSaveProfile(saveTop); };
    if (saveBot) saveBot.onclick = function () { handleSaveProfile(saveBot); };
  }

  // -------------------------------------------------------------------------
  // Public Global Export
  // -------------------------------------------------------------------------

  var apiExport = {
    parseEntryFlow: parseEntryFlow,
    startGoogleOAuth: startGoogleOAuth,
    startGoogleIdentityLink: startGoogleIdentityLink,
    handleOAuthCallback: handleOAuthCallback,
    ensureFreshAuthToken: ensureFreshAuthToken,
    completeAuthSession: completeAuthSession,
    signOut: signOut,
    openAuthModal: openAuthModal,
    closeAuthModal: closeAuthModal,
    renderAuthModalHtml: renderAuthModalHtml,
    bindAuthModal: bindAuthModal,
    shouldTriggerSoftSignup: shouldTriggerSoftSignup,
    recordSoftSignupDismissal: recordSoftSignupDismissal,
    openGuideDrawer: openGuideDrawer,
    closeGuideDrawer: closeGuideDrawer,
    renderOnboarding: renderOnboarding,
    renderHome: renderHome,
    renderProfile: renderProfile,
    syncShellChrome: syncShellChrome,
    nodeForLearnSession: nodeForLearnSession,
    openLockInModal: openLockInModal,
    closeLockInModal: closeLockInModal
  };

  if (global) {
    global.SyfourViewsHomeProfile = apiExport;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = apiExport;
  }
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);

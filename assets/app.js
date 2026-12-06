/* Syfour Prep — PTE Academic (Post-Aug-2025) Client Application */
(function () {
  "use strict";

  const APP_VERSION = "m8-wave4";

  const AUTH_STORAGE_KEY = "syfour_pte_auth_session";
  function loadSavedAuth() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.accessToken === "string" && parsed.accessToken.length > 10) return parsed;
    } catch {}
    return null;
  }
  function saveAuthSession(sess) {
    state.auth = sess || null;
    try {
      if (sess) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sess));
      else localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {}
  }

  let LEARNER_ID = (() => {
    try {
      const saved = localStorage.getItem("syfour_pte_learner_id");
      if (saved && /^[a-z0-9_-]{2,40}$/i.test(saved)) return saved;
      const fresh = "student_" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem("syfour_pte_learner_id", fresh);
      return fresh;
    } catch {
      return "student_local";
    }
  })();

  const initialNepaliCoach = (() => {
    try { return localStorage.getItem("syfour_pte_nepali_coach") === "1"; } catch { return false; }
  })();

  const state = {
    view: "home",
    studio: "pronunciation",
    dashboard: null,
    learn: null,
    config: null,
    auth: loadSavedAuth(),
    authTab: "signin",
    adminData: null,
    adminError: "",
    adminLoading: false,
    recordedAudioUrls: {},
    recordedAcoustic: null,
    lastExamReport: null,
    audioVolume: 0.9,
    nepaliCoach: initialNepaliCoach,

    // Learn studio local states
    raLessonIdx: 0,
    raSpeed: 1.0,
    raLoop: false,
    raAccent: "en-AU",
    raGuides: true,
    raLastResult: null,
    raSelectedWordIdx: 0,
    ladderLen: 10,
    ladderInput: "",
    ladderResult: null,
    asqIdx: 0,
    asqInput: "",
    asqScore: { correct: 0, attempted: 0 },
    asqLastResult: null,

    diLabIdx: 0,
    diInput: "",
    diResult: null,
    rlLabIdx: 0,
    rlInput: "",
    rlResult: null,
    rlNotes: {},

    fwIdx: 0,
    fwMode: "good",
    sgdLessonIdx: 0,
    fwTryKind: "sgd",
    fwTryText: "",
    fwTryResult: null,
    rtsRegIdx: 0,
    tplAuditTask: "write_essay",
    tplAuditText: "",
    tplAuditResult: null,

    wfdDrillIdx: 0,
    wfdAccent: "en-AU",
    wfdSpeed: 1.0,
    wfdLoop: false,
    wfdDraft: null,
    wfdLastResult: null,
    sstLessonIdx: 0,
    sstStep: 3,
    sstText: "",
    sstGate: null,
    sstLabResult: null,

    fibLessonIdx: 0,
    fibSelectedBlank: 0,
    fibAnswers: {},
    ropLessonIdx: 0,
    ropPracticeMode: false,
    ropOrder: null,
    ropCheckResult: null,
    swtLessonIdx: 0,
    swtText: "",
    swtGate: null,
    essayLabIdx: 0,
    essayText: "",
    essayResult: null,

    customDrillTypes: new Set(["write_from_dictation", "reading_writing_fib"]),
    customDrillPartTab: 1,
    coachExplanations: {},

    mistakeFilter: "all",
    mistakeDrill: null,
    reviewFilter: "all",
    expandedReviewIds: new Set(),

    // Clinical Exam Runner state
    exam: null,
    examPhase: "check", // 'check' | 'running'
    examIdx: 0,
    examAnswers: {},
    examNotes: {},
    ropTouched: new Set(),
    examTimeLocked: false,
    examPlayed: new Set(),
    examSubmitted: new Set(),
    readingLeft: 0,
    listeningLeft: 0,
    itemTimerLeft: 0,
    prepLeft: 0,
    recordLeft: 0,
    speakingStage: "idle", // 'idle' | 'audio' | 'prep' | 'recording' | 'done'
    audioPlaying: false,
    tickHandle: null,
    mediaRecorder: null,
    mediaChunks: [],
    mediaStream: null,
    audioCtx: null,
    analyserRaf: null,
    recordedBase64: null,
    recordedMime: "audio/webm",
    recordedDuration: 0,
    recStartMs: 0,
    silenceStartMs: 0,
    micCheckReady: false,
    speakerChecked: false
  };

  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const fmtTime = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  const API_BASE = ((window.SYFOUR_PTE_CONFIG && window.SYFOUR_PTE_CONFIG.apiBase) || "").replace(/\/+$/, "");
  const AUDIO_BASE = ((window.SYFOUR_PTE_CONFIG && window.SYFOUR_PTE_CONFIG.audioBase) || "/audio").replace(/\/+$/, "");

  async function api(path, body, extraHeaders) {
    const targetUrl = path.startsWith("http://") || path.startsWith("https://") ? path : `${API_BASE}${path}`;
    const headers = { ...(extraHeaders || {}) };
    if (state.auth?.accessToken && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${state.auth.accessToken}`;
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(
      targetUrl,
      body !== undefined
        ? { method: "POST", headers, body: JSON.stringify(body) }
        : { cache: "no-store", headers }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function greetingText() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }

  // ---------- Audio Playback (Pre-generated WAV -> /api/tts -> Browser SpeechSynthesis) ----------
  let activeAudioEl = null;
  let activeProgressTimer = null;
  let playbackToken = 0;

  let practiceLoopTimer = null;

  function stopAllPlayback() {
    playbackToken += 1;
    if (practiceLoopTimer) { clearTimeout(practiceLoopTimer); practiceLoopTimer = null; }
    if (activeProgressTimer) { clearInterval(activeProgressTimer); activeProgressTimer = null; }
    if (activeAudioEl) {
      try { activeAudioEl.pause(); } catch {}
      activeAudioEl = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  /**
   * Plays a stimulus clip. Order: $0 static WAV -> live TTS -> browser speech.
   * onStart(durationSec|null), onProgress(fraction 0..1, elapsedSec, durationSec), onEnd().
   */
  async function playStimulusAudio({ itemId, text, accent = "en-AU", rate = 1.0, beepEnding = false, onLoading, onEnd, onStart, onProgress, onBlocked }) {
    stopAllPlayback();
    const myToken = playbackToken;
    let ended = false;
    let fallbackTimer = null;
    const finish = () => {
      if (ended || myToken !== playbackToken) return;
      ended = true;
      if (activeProgressTimer) { clearInterval(activeProgressTimer); activeProgressTimer = null; }
      if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
      activeAudioEl = null;
      if (beepEnding) { try { playTestBeep(); } catch {} }
      if (onProgress) { try { onProgress(1, null, null); } catch {} }
      if (onEnd) onEnd();
    };
    const playEl = async (el) => {
      el.playbackRate = rate;
      el.volume = Math.max(0, Math.min(1, state.audioVolume ?? 0.9));
      activeAudioEl = el;
      el.onended = finish;
      el.onerror = finish;
      el.ontimeupdate = () => {
        if (!onProgress || myToken !== playbackToken) return;
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
        try { onProgress(dur ? Math.min(1, el.currentTime / dur) : 0, el.currentTime, dur); } catch {}
      };
      el.onloadedmetadata = () => {
        if (onStart && myToken === playbackToken) {
          try { onStart(Number.isFinite(el.duration) ? el.duration / rate : null); } catch {}
        }
      };
      try {
        await el.play();
        if (onStart && myToken === playbackToken) {
          try { onStart(Number.isFinite(el.duration) && el.duration > 0 ? el.duration / rate : null); } catch {}
        }
        return "played";
      } catch (err) {
        activeAudioEl = null;
        if (err && (err.name === "NotAllowedError" || /notallowed|interact|autoplay/i.test(String(err.message || "")))) {
          if (onBlocked && myToken === playbackToken) {
            try { onBlocked(); } catch {}
            return "blocked";
          }
        }
        throw err;
      }
    };
    // 1. Try pre-generated $0 static WAV first
    if (itemId) {
      if (onLoading) { try { onLoading("Loading audio…"); } catch {} }
      try {
        const audioUrl = `${AUDIO_BASE}/${encodeURIComponent(itemId)}.wav`;
        const probe = await fetch(audioUrl, { method: "HEAD" });
        if (myToken !== playbackToken) return;
        if (probe.ok) {
          const outcome = await playEl(new Audio(audioUrl));
          if (outcome === "played" || outcome === "blocked") return;
        }
      } catch {}
    }
    // 2. Try server live TTS when enabled
    if (state.config?.ttsEnabled && text) {
      if (onLoading) { try { onLoading("Generating audio…"); } catch {} }
      try {
        const res = await api("/api/tts", { learnerId: LEARNER_ID, text });
        if (myToken !== playbackToken) return;
        if (res.audioBase64) {
          const outcome = await playEl(new Audio(`data:${res.mimeType || "audio/wav"};base64,${res.audioBase64}`));
          if (outcome === "played" || outcome === "blocked") return;
        }
      } catch {}
    }
    // 3. Clean browser SpeechSynthesis fallback (works offline & in mock mode)
    if ("speechSynthesis" in window && text) {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = accent;
        u.rate = rate;
        u.volume = Math.max(0, Math.min(1, state.audioVolume ?? 0.9));
        u.onend = finish;
        u.onerror = finish;
        window.speechSynthesis.speak(u);
        const estMs = Math.max(2000, Math.min(35000, text.split(/\s+/).length * 460 / Math.max(0.5, rate)));
        const startedAt = Date.now();
        if (onStart) { try { onStart(estMs / 1000); } catch {} }
        activeProgressTimer = setInterval(() => {
          if (myToken !== playbackToken) return;
          const el = Date.now() - startedAt;
          if (onProgress) { try { onProgress(Math.min(0.98, el / estMs), el / 1000, estMs / 1000); } catch {} }
        }, 200);
        const pollSpeechEnd = () => {
          if (ended || myToken !== playbackToken) return;
          const elapsed = Date.now() - startedAt;
          if (window.speechSynthesis && window.speechSynthesis.speaking && elapsed < estMs + 15000) {
            fallbackTimer = setTimeout(pollSpeechEnd, 500);
            return;
          }
          finish();
        };
        fallbackTimer = setTimeout(pollSpeechEnd, estMs + 900);
        return;
      } catch {}
    }
    setTimeout(finish, 700);
  }

  // ---------- Shared UI Components (icons, recorder, audio player, toast, dialog) ----------
  const ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M19 11a7 7 0 0 1-14 0"/><path d="M12 18v3"/>',
    micOff: '<path d="M3 3l18 18"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 10.4 6.1"/><path d="M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    redo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    up: '<path d="M18 15l-6-6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    pauseCircle: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    sparkle: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'
  };
  const icon = (name, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  const plural = (n, word, many) => `${n} ${n === 1 ? word : (many || `${word}s`)}`;
  const isEditable = (el) => !!el && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el.tagName === "INPUT" && !["checkbox", "radio", "button"].includes(el.type)) || el.isContentEditable);

  // ---------- Pearson-style Editor Toolbar & 3-Zone Word Counter ----------
  let editorClipboard = "";
  function countWordsStr(text) {
    return (String(text || "").trim().match(/\S+/g) || []).length;
  }
  function countSwtSentences(text) {
    const cleaned = String(text || "")
      .trim()
      .replace(/\b(?:Dr|Mr|Mrs|Ms|Prof|St|etc|e\.g|i\.e|vs|U\.S|U\.K|Ph\.D|a\.m|p\.m|No|Vol|Fig)\./gi, (m) => m.replace(/\./g, "_"))
      .replace(/\d\.\d/g, (m) => m.replace(".", "_"));
    if (!cleaned) return 0;
    const ends = cleaned.match(/[.!?]+(?=\s+|$)/g);
    return ends ? ends.length : 1;
  }
  function writingZoneInfo(kind, text) {
    const wc = countWordsStr(text);
    if (kind === "summarize_written_text") {
      const sents = countSwtSentences(text);
      const zero = wc < 5 || wc > 75 || sents > 1;
      const ok = wc >= 5 && wc <= 75 && sents === 1 && /[.!?]\s*$/.test(String(text || "").trim());
      return {
        wc,
        sents,
        tone: zero ? "err" : ok ? "ok" : "warn",
        label: zero
          ? `${wc}w · ${sents} sent — Zero-out risk`
          : ok
            ? `${wc}w · 1 sentence — Safe 1/1 Form`
            : `${wc}w · ${sents} sent — End with a full stop`
      };
    }
    if (kind === "summarize_spoken_text") {
      const zero = wc < 40 || wc > 100;
      const ok = wc >= 50 && wc <= 70;
      return {
        wc,
        tone: zero ? "err" : ok ? "ok" : "warn",
        label: zero ? `${wc}w — Zero-out risk (<40 or >100)` : ok ? `${wc}w — Safe 2/2 Form (50–70w)` : `${wc}w — Partial 1/2 Form (aim 50–70w)`
      };
    }
    // write_essay (200-300w full, 120-380 partial, <120 or >380 zero-out)
    const zero = wc < 120 || wc > 380;
    const ok = wc >= 200 && wc <= 300;
    return {
      wc,
      tone: zero ? "err" : ok ? "ok" : "warn",
      label: zero ? `${wc}w — Zero-out risk (<120 or >380)` : ok ? `${wc}w — Safe 2/2 Form (200–300w)` : `${wc}w — Partial 1/2 Form (aim 200–300w)`
    };
  }
  function editorToolbarHtml(toolbarId, zone) {
    return `
      <div class="editor-toolbar" id="${toolbarId}">
        <div class="editor-actions">
          <button type="button" class="editor-btn" data-ed-act="cut">Cut</button>
          <button type="button" class="editor-btn" data-ed-act="copy">Copy</button>
          <button type="button" class="editor-btn" data-ed-act="paste">Paste</button>
        </div>
        <span class="wc-zone-pill wc-zone-${zone.tone}" id="${toolbarId}Zone">${esc(zone.label)}</span>
      </div>`;
  }
  function wireEditorToolbar(toolbarId, textareaId, kind, onChange) {
    const bar = document.getElementById(toolbarId);
    const ta = document.getElementById(textareaId);
    if (!bar || !ta) return;
    const refreshZone = () => {
      const z = writingZoneInfo(kind, ta.value);
      const pill = document.getElementById(`${toolbarId}Zone`);
      if (pill) {
        pill.className = `wc-zone-pill wc-zone-${z.tone}`;
        pill.textContent = z.label;
      }
    };
    bar.querySelectorAll("[data-ed-act]").forEach((btn) => {
      btn.onclick = async () => {
        if (ta.disabled || ta.readOnly) return;
        const act = btn.dataset.edAct;
        const start = ta.selectionStart ?? 0;
        const end = ta.selectionEnd ?? 0;
        const selected = ta.value.slice(start, end);
        if (act === "cut") {
          if (!selected) { toast("Select text first to Cut", "info"); ta.focus(); return; }
          editorClipboard = selected;
          try { if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(selected); } catch {}
          ta.value = ta.value.slice(0, start) + ta.value.slice(end);
          ta.setSelectionRange(start, start);
          ta.focus();
          refreshZone();
          if (onChange) onChange(ta.value);
        } else if (act === "copy") {
          if (!selected) { toast("Select text first to Copy", "info"); ta.focus(); return; }
          editorClipboard = selected;
          try { if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(selected); } catch {}
          toast("Copied selection", "info");
          ta.focus();
        } else if (act === "paste") {
          let clip = editorClipboard;
          try {
            if (navigator.clipboard?.readText) {
              const sys = await navigator.clipboard.readText();
              if (sys) clip = sys;
            }
          } catch {}
          if (!clip) { toast("Nothing copied yet — use Cut or Copy first", "info"); ta.focus(); return; }
          ta.value = ta.value.slice(0, start) + clip + ta.value.slice(end);
          const pos = start + clip.length;
          ta.setSelectionRange(pos, pos);
          ta.focus();
          refreshZone();
          if (onChange) onChange(ta.value);
        }
      };
    });
    ta.addEventListener("input", refreshZone);
  }

  let micBlocked = false; // remembered for the session once permission fails

  function micErrorInfo(err) {
    const name = err && err.name;
    if (name === "NotAllowedError" || name === "SecurityError") {
      return { title: "Microphone is blocked", body: "Tap the lock icon next to the web address, set Microphone to Allow, then reload. You can keep practising by typing below." };
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return { title: "No microphone found", body: "Plug in a headset or check your device settings. You can keep practising by typing below." };
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      return { title: "Recording isn't supported here", body: "Open this page in Chrome or Safari to record. You can keep practising by typing below." };
    }
    return { title: "Microphone unavailable", body: "Close other apps using the mic and try again. You can keep practising by typing below." };
  }

  function micHelpHtml(info, retryId) {
    return `
      <div class="notice notice-warn" role="alert">
        ${icon("micOff", "notice-ico")}
        <div class="notice-body">
          <strong>${esc(info.title)}</strong>
          <span>${esc(info.body)}</span>
        </div>
        ${retryId ? `<button type="button" class="btn btn-secondary btn-sm" id="${retryId}">${icon("redo")}Try again</button>` : ""}
      </div>`;
  }

  /** Big circular mic button + status line + live level bars + timer. */
  function recorderHtml({ id, label = "Tap to record", hint = "", maxSec = 0, compact = false, kbd = true }) {
    return `
      <div class="recorder ${compact ? "recorder-compact" : ""}" id="${id}Wrap" data-state="idle" style="--lvl:0">
        <button type="button" class="mic-fab" id="${id}" aria-pressed="false" aria-label="${esc(label)}">
          <svg class="mic-fab-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="35" pathLength="100" /></svg>
          <span class="mic-fab-icon" id="${id}Icon">${icon("mic")}</span>
        </button>
        <div class="recorder-meta">
          <div class="recorder-label" id="${id}Label">${esc(label)}</div>
          <div class="recorder-hint" id="${id}Hint" aria-live="polite">${esc(hint)}</div>
          <div class="recorder-live">
            <span class="rec-timer" id="${id}Timer">${maxSec ? `0:00 / ${fmtClock(maxSec)}` : "0:00"}</span>
            <span class="level-bars" id="${id}Bars" aria-hidden="true">${"<span></span>".repeat(11)}</span>
            ${kbd ? `<span class="kbd-hint" aria-hidden="true"><kbd>Space</kbd></span>` : ""}
          </div>
        </div>
      </div>`;
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  const REC_ICON = { idle: "mic", prep: "mic", recording: "stop", processing: null, done: "check", unavailable: "micOff" };

  function setRecorder(id, st, { label, hint, ring } = {}) {
    const wrap = document.getElementById(`${id}Wrap`);
    const btn = document.getElementById(id);
    if (!wrap || !btn) return;
    wrap.dataset.state = st;
    btn.setAttribute("aria-pressed", st === "recording" ? "true" : "false");
    btn.disabled = st === "processing";
    const ic = document.getElementById(`${id}Icon`);
    if (ic) ic.innerHTML = REC_ICON[st] ? icon(REC_ICON[st]) : '<span class="spinner" aria-hidden="true"></span>';
    if (label !== undefined) {
      const l = document.getElementById(`${id}Label`);
      if (l) l.textContent = label;
      btn.setAttribute("aria-label", label);
    }
    if (hint !== undefined) {
      const h = document.getElementById(`${id}Hint`);
      if (h) h.textContent = hint;
    }
    if (ring !== undefined) setRecorderRing(id, ring);
    if (st !== "recording") setRecorderLevel(id, 0);
  }

  function setRecorderRing(id, frac) {
    const c = document.querySelector(`#${id} .mic-fab-ring circle`);
    if (c) c.style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, frac)) * 100);
  }

  const BAR_SHAPE = [0.35, 0.55, 0.8, 0.6, 1, 0.75, 0.9, 0.5, 0.7, 0.45, 0.3];
  function setRecorderLevel(id, lvl) {
    const wrap = document.getElementById(`${id}Wrap`);
    if (!wrap) return;
    const v = Math.max(0, Math.min(1, lvl));
    wrap.style.setProperty("--lvl", v.toFixed(2));
    const bars = document.getElementById(`${id}Bars`);
    if (!bars) return;
    const t = Date.now() / 140;
    [...bars.children].forEach((b, i) => {
      const jitter = 0.75 + 0.25 * Math.sin(t + i * 1.7);
      b.style.height = `${Math.round(4 + v * 18 * BAR_SHAPE[i] * jitter)}px`;
    });
  }

  function setRecorderTime(id, elapsed, max) {
    const el = document.getElementById(`${id}Timer`);
    if (el) el.textContent = max ? `${fmtClock(elapsed)} / ${fmtClock(max)}` : fmtClock(elapsed);
  }

  /** Attach a live analyser to a stream; calls onLevel(0..1) each frame until stop() is called. */
  function attachLevelMeter(stream, onLevel) {
    let ctx = null;
    let raf = null;
    let stopped = false;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const pump = () => {
        if (stopped) return;
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
        onLevel(Math.min(1, avg / 48), avg);
        raf = requestAnimationFrame(pump);
      };
      pump();
    } catch {}
    return {
      stop() {
        stopped = true;
        if (raf) cancelAnimationFrame(raf);
        if (ctx) { try { ctx.close(); } catch {} }
      }
    };
  }

  /** Compact audio player with real progress + volume slider. mode: "practice" (replayable) | "exam" (plays once). */
  function audioPlayerHtml({ id, label = "Play audio", mode = "practice", locked = false }) {
    const volPct = Math.round((state.audioVolume ?? 0.9) * 100);
    return `
      <div class="aplayer" id="${id}Wrap" data-state="${locked ? "locked" : "ready"}" data-mode="${mode}">
        <button type="button" class="aplayer-btn" id="${id}" aria-label="${esc(label)}" ${locked ? "disabled" : ""}>
          <span id="${id}Icon">${icon(locked ? "lock" : "play")}</span>
        </button>
        <div class="aplayer-main">
          <div class="aplayer-top">
            <span class="aplayer-label" id="${id}Label">${esc(locked ? "Audio played" : label)}</span>
            <span class="aplayer-time" id="${id}Time"></span>
          </div>
          <div class="aplayer-track"><div class="aplayer-fill" id="${id}Fill" style="width:${locked ? 100 : 0}%"></div></div>
        </div>
        <label class="aplayer-vol" title="Audio volume">
          ${icon("volume")}
          <input type="range" class="aplayer-vol-range" min="0" max="100" step="5" value="${volPct}" aria-label="Audio volume" />
        </label>
        ${mode === "exam" ? `<span class="aplayer-badge">${icon("lock")}Plays once</span>` : ""}
      </div>`;
  }

  function setAudioPlayer(id, st, { label, frac, time } = {}) {
    const wrap = document.getElementById(`${id}Wrap`);
    const btn = document.getElementById(id);
    if (!wrap || !btn) return;
    wrap.dataset.state = st;
    const ic = document.getElementById(`${id}Icon`);
    const exam = wrap.dataset.mode === "exam";
    if (ic) {
      ic.innerHTML = st === "playing" ? icon(exam ? "volume" : "pause") : st === "locked" ? icon("lock") : st === "loading" ? '<span class="spinner" aria-hidden="true"></span>' : icon("play");
    }
    btn.disabled = st === "locked" || (exam && (st === "playing" || st === "loading"));
    if (label !== undefined) { const l = document.getElementById(`${id}Label`); if (l) l.textContent = label; }
    if (frac !== undefined) { const f = document.getElementById(`${id}Fill`); if (f) f.style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`; }
    if (time !== undefined) { const t = document.getElementById(`${id}Time`); if (t) t.textContent = time; }
  }

  /** Practice-mode wiring: toggles play/stop with explicit loading/generating spinner, progress, and optional shadowing loop. */
  function wirePracticePlayer(id, getOpts) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const baseLabel = (document.getElementById(`${id}Label`)?.textContent || "Play audio").trim();
    const startOnce = () => {
      const o = getOpts();
      setAudioPlayer(id, "loading", { label: "Loading audio…", frac: 0, time: "" });
      const loopRunToken = playbackToken + 1;
      playStimulusAudio({
        ...o,
        onLoading: (msg) => setAudioPlayer(id, "loading", { label: msg || "Generating audio…", frac: 0, time: "" }),
        onStart: (dur) => setAudioPlayer(id, "playing", { label: o.loop ? "Looping…" : "Playing…", time: dur ? fmtClock(dur) : "" }),
        onProgress: (f, el, dur) => {
          const w = document.getElementById(`${id}Wrap`);
          if (w && w.dataset.state === "loading") setAudioPlayer(id, "playing", { label: o.loop ? "Looping…" : "Playing…" });
          setAudioPlayer(id, w ? w.dataset.state : "playing", { frac: f, time: dur && el != null ? `${fmtClock(el)} / ${fmtClock(dur)}` : undefined });
        },
        onBlocked: () => {
          setAudioPlayer(id, "ready", { label: "Tap to play audio", frac: 0, time: "" });
          toast("Tap play to start the audio", "info");
        },
        onEnd: () => {
          if (o.onEnd) o.onEnd();
          const latest = getOpts();
          if (latest.loop && playbackToken === loopRunToken && document.getElementById(`${id}Wrap`)) {
            setAudioPlayer(id, "loading", { label: "Looping again…", frac: 0, time: "" });
            practiceLoopTimer = setTimeout(() => {
              practiceLoopTimer = null;
              if (playbackToken === loopRunToken && getOpts().loop && document.getElementById(`${id}Wrap`)) {
                startOnce();
              } else {
                setAudioPlayer(id, "ready", { label: baseLabel, frac: 0, time: "" });
              }
            }, 900);
          } else {
            setAudioPlayer(id, "ready", { label: baseLabel, frac: 0, time: "" });
          }
        }
      });
    };
    btn.onclick = () => {
      const wrap = document.getElementById(`${id}Wrap`);
      if (wrap && (wrap.dataset.state === "playing" || wrap.dataset.state === "loading")) {
        stopAllPlayback();
        setAudioPlayer(id, "ready", { label: baseLabel, frac: 0, time: "" });
        return;
      }
      startOnce();
    };
  }

  /** Pick a MediaRecorder MIME type supported by the current browser (handles iOS Safari audio/mp4). */
  function pickRecorderMime() {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    for (const mime of candidates) {
      try { if (MediaRecorder.isTypeSupported(mime)) return mime; } catch {}
    }
    return "";
  }

  function telEmit(kind, payload, immediate) {
    try {
      if (window.__syfourTel && typeof window.__syfourTel.emit === "function") {
        window.__syfourTel.emit(kind, payload, Boolean(immediate));
      }
    } catch {}
  }

  let toastTimer = null;
  let lastToastMsg = "";
  function toast(message, tone = "ok") {
    lastToastMsg = `${tone}: ${String(message || "")}`.slice(0, 140);
    telEmit("ui_toast", { tone, message: String(message || "").slice(0, 180) });
    let el = document.getElementById("appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.className = `toast toast-${tone} show`;
    el.innerHTML = `${icon(tone === "err" ? "alert" : tone === "info" ? "info" : "check")}<span>${esc(message)}</span>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  /** Accessible in-app confirm dialog. Resolves true/false. */
  function confirmDialog({ title, body, confirmLabel = "Continue", cancelLabel = "Cancel", tone = "primary" }) {
    return new Promise((resolve) => {
      const prevFocus = document.activeElement;
      const wrap = document.createElement("div");
      wrap.className = "modal-backdrop confirm-backdrop";
      wrap.setAttribute("role", "alertdialog");
      wrap.setAttribute("aria-modal", "true");
      wrap.setAttribute("aria-labelledby", "confirmTitle");
      wrap.innerHTML = `
        <div class="modal-card confirm-card">
          <h2 class="card-title" id="confirmTitle">${esc(title)}</h2>
          <p class="card-sub">${esc(body)}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" data-confirm="0">${esc(cancelLabel)}</button>
            <button type="button" class="btn ${tone === "danger" ? "btn-danger" : "btn-primary"}" data-confirm="1">${esc(confirmLabel)}</button>
          </div>
        </div>`;
      const done = (val) => {
        document.removeEventListener("keydown", onKey, true);
        wrap.remove();
        try { prevFocus && prevFocus.focus(); } catch {}
        resolve(val);
      };
      const onKey = (ev) => {
        if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); done(false); }
      };
      wrap.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-confirm]");
        if (b) done(b.dataset.confirm === "1");
        else if (ev.target === wrap) done(false);
      });
      document.addEventListener("keydown", onKey, true);
      document.body.appendChild(wrap);
      wrap.querySelector('[data-confirm="1"]').focus();
    });
  }

  /** Runs an async action with a spinner + disabled state on the button. */
  async function withBusy(btn, busyLabel, fn) {
    if (!btn) return fn();
    const prevHtml = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add("is-busy");
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(busyLabel)}</span>`;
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

  // Stable per-attempt shuffle so options never sit in answer order (display-only; values unchanged)
  function seededShuffle(arr, seedStr) {
    let h = 2166136261;
    for (const ch of String(seedStr)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    if (!h) h = 1;
    const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // "___3___" placeholders → "[Blank 4]" for humans
  const fmtBlanks = (txt) => String(txt ?? "").replace(/_{2,}\s*(\d+)\s*_{2,}/g, (_m, n) => `[Blank ${Number(n) + 1}]`);

  function announce(msg) {
    const el = document.getElementById("srAnnouncer");
    if (el) { el.textContent = ""; setTimeout(() => { el.textContent = msg; }, 30); }
  }

  function playTestBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 587.33;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    } catch {}
  }

  // ---------- View & Tab Navigation (hash routing so Back/Forward work) ----------
  const VIEWS = ["home", "learn", "exams", "progress", "admin"];
  const STUDIOS = ["pronunciation", "image-lecture", "frameworks", "listening-writing", "reading-writing"];

  function getActiveTarget(d) {
    if (d && d.activeTarget && d.activeTarget.skillFloors) return d.activeTarget;
    const band = (d && d.targetBand) || 65;
    if (band === 79) {
      return {
        id: "au_superior",
        shortLabel: "AU Superior (20pt)",
        label: "Australia Superior English · 20 pts",
        band: 79,
        minOverall: null,
        skillFloors: { listening: 69, reading: 70, writing: 85, speaking: 88 },
        note: "Post-Aug-7-2025 Australia DHA Superior English (20 pts): Listening 69, Reading 70, Writing 85, Speaking 88."
      };
    }
    if (band === 50) {
      return {
        id: "au_competent",
        shortLabel: "AU Competent",
        label: "Australia Competent English",
        band: 50,
        minOverall: null,
        skillFloors: { listening: 47, reading: 48, writing: 51, speaking: 54 },
        note: "Post-Aug-7-2025 Australia DHA Competent English: Listening 47, Reading 48, Writing 51, Speaking 54."
      };
    }
    return {
      id: "au_proficient",
      shortLabel: "AU Proficient (10pt)",
      label: "Australia Proficient English · 10 pts",
      band: 65,
      minOverall: null,
      skillFloors: { listening: 58, reading: 59, writing: 69, speaking: 76 },
      note: "Post-Aug-7-2025 Australia DHA Proficient English (10 pts): Listening 58, Reading 59, Writing 69, Speaking 76."
    };
  }

  function floorSummaryPill(target) {
    const f = target.skillFloors;
    if (f.listening === f.reading && f.reading === f.writing && f.writing === f.speaking) {
      return target.minOverall ? `Overall ${target.minOverall} · Min ${f.listening}` : `Min ${f.listening} per skill`;
    }
    return `L${f.listening} · R${f.reading} · W${f.writing} · S${f.speaking}`;
  }

  function routeHash() {
    return state.view === "learn" ? `#/learn/${state.studio}` : `#/${state.view}`;
  }

  function syncHash(replace) {
    const h = routeHash();
    if (location.hash === h) return;
    try {
      if (replace) history.replaceState(null, "", h);
      else history.pushState(null, "", h);
    } catch {}
  }

  function setView(viewName, opts = {}) {
    if (!VIEWS.includes(viewName)) viewName = "home";
    const changed = state.view !== viewName;
    state.view = viewName;
    if (viewName !== "learn") { cancelStudioRecording(); stopAllPlayback(); }
    document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach((btn) => {
      const on = btn.dataset.view === viewName;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    if (viewName === "home") renderHome();
    if (viewName === "learn") renderLearn();
    if (viewName === "exams") renderExamsHub();
    if (viewName === "progress") renderProgress();
    if (viewName === "admin") renderAdmin();
    if (!opts.fromHash) syncHash(opts.replace);
    if (changed || !opts.keepScroll) window.scrollTo({ top: 0, behavior: "instant" });
    const titles = { home: "Today", learn: "Practice", exams: "Mock tests", progress: "Progress", admin: "Telemetry Insights" };
    document.title = `${titles[viewName]} · Syfour Prep PTE`;
  }

  function syncStudioTabs(scroll) {
    document.querySelectorAll(".studio-tab").forEach((b) => {
      const active = b.dataset.studio === state.studio;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
      b.tabIndex = active ? 0 : -1;
      if (active && scroll) { try { b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); } catch {} }
      if (active && b.id) { const panel = document.getElementById("learnStudioContent"); if (panel) panel.setAttribute("aria-labelledby", b.id); }
    });
  }

  function setStudio(studioId, opts = {}) {
    if (!STUDIOS.includes(studioId)) studioId = "pronunciation";
    state.studio = studioId;
    syncStudioTabs(true);
    cancelStudioRecording();
    stopAllPlayback();
    renderLearn();
    if (!opts.fromHash && state.view === "learn") syncHash(opts.replace);
  }

  function goStudio(studioId) {
    if (state.view === "learn") { setStudio(studioId); return; }
    state.studio = STUDIOS.includes(studioId) ? studioId : "pronunciation";
    syncStudioTabs(false);
    setView("learn");
  }

  function applyHashRoute() {
    const rawHash = location.hash || "";
    if (rawHash.includes("access_token=")) {
      handleSupabaseHashCallback(rawHash);
      return;
    }
    const parts = rawHash.replace(/^#\/?/, "").split("/");
    const v = VIEWS.includes(parts[0]) ? parts[0] : "home";
    if (v === "learn" && STUDIOS.includes(parts[1]) && parts[1] !== state.studio) {
      state.studio = parts[1];
      stopAllPlayback();
    }
    syncStudioTabs(false);
    setView(v, { fromHash: true });
  }

  // ---------- Bootstrap & Refresh ----------
  async function refreshDashboard() {
    const [dash, cfg] = await Promise.all([
      api(`/api/student/dashboard?learnerId=${encodeURIComponent(LEARNER_ID)}`),
      api("/api/config")
    ]);
    if (cfg && cfg.appVersion && cfg.appVersion !== APP_VERSION) {
      try {
        const key = `syfour_pte_reloaded_${cfg.appVersion}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          location.reload();
          return;
        }
      } catch {}
    }
    state.dashboard = dash;
    state.config = cfg;

    // Sidebar & mobile profile + mistake count indicator
    const openMistakes = (dash.mistakes || []).filter((m) => !m.resolved).length;
    const badge = document.getElementById("sidebarMistakeCount");
    badge.textContent = String(openMistakes);
    badge.classList.toggle("hidden", openMistakes === 0);
    const mobileBadge = document.getElementById("mobileMistakeCount");
    if (mobileBadge) {
      mobileBadge.textContent = String(openMistakes);
      mobileBadge.classList.toggle("hidden", openMistakes === 0);
    }

    const activeTarget = getActiveTarget(dash);
    const verifiedMark = state.auth?.email || dash.isAuthenticated ? " ✓" : "";
    document.getElementById("sidebarAvatar").textContent = (dash.displayName || "S").slice(0, 1).toUpperCase();
    document.getElementById("sidebarProfileLine").textContent = `${dash.displayName || "Student"}${verifiedMark}${dash.pinProtected ? " 🔒" : ""}`;
    document.getElementById("mobileScoreBadge").textContent = hasScore(dash) ? `Est. ${dash.overallScore}/90` : activeTarget.shortLabel;

    document.getElementById("providerStatusLine").textContent = state.auth?.email
      ? `${state.auth.email}`
      : `${activeTarget.shortLabel} · ${cfg.aiEnabled ? "AI Live" : "Offline"}`;

    if (state.view === "home") renderHome();
    if (state.view === "exams") renderExamsHub();
    if (state.view === "progress") renderProgress();
    if (state.view === "admin") renderAdmin();
  }

  async function ensureLearnCatalog() {
    if (state.learn) return state.learn;
    state.learn = await api("/api/learn/catalog");
    if (!state.sstText && state.learn.sstCompression?.[0]) {
      state.sstText = state.learn.sstCompression[0].step3SafeSummary;
    }
    if (!state.swtText && state.learn.swtBuilders?.[0]) {
      state.swtText = state.learn.swtBuilders[0].starterSentence;
    }
    return state.learn;
  }

  // ---------- VIEW 1: HOME ----------
  const looksAutoHandle = (name) => !name || /^student[_-]?[a-z0-9]{0,8}$/i.test(String(name)) || /^student$/i.test(String(name));
  const hasScore = (d) => !!d && d.overallScore != null && d.hasRealHistory !== false;

  function firstRunHtml(d) {
    let dismissed = false;
    try { dismissed = localStorage.getItem("syfour_pte_firstrun_done") === "1"; } catch {}
    if (dismissed || hasScore(d)) return "";
    return `
      <div class="card first-run" id="firstRunCard">
        <div class="first-run-head">
          <div>
            <h2 class="card-title">Get started in 3 steps</h2>
            <p class="card-sub">About 30 minutes to your first real score.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" id="btnFirstRunDismiss" aria-label="Dismiss getting started">${icon("x")}</button>
        </div>
        <ol class="first-run-steps">
          <li><span class="step-num">1</span><div><strong>Pick your Post-Aug-2025 visa preset</strong><span>AU Proficient (L58 R59 W69 S76) or AU Superior (L69 R70 W85 S88).</span></div></li>
          <li><span class="step-num">2</span><div><strong>Take the 25-minute Express Mock</strong><span>Measures your real baseline across all 4 skills.</span></div></li>
          <li><span class="step-num">3</span><div><strong>Follow today's plan</strong><span>Short daily drills ranked by your largest visa component gap.</span></div></li>
        </ol>
        <div class="first-run-actions">
          <button type="button" class="btn btn-primary" id="btnFirstRunMock">${icon("play")}Start 25-min Express Mock</button>
        </div>
      </div>`;
  }

  function renderHome() {
    const d = state.dashboard;
    if (!d) return;

    const scored = hasScore(d);
    const activeTarget = getActiveTarget(d);
    const name = looksAutoHandle(d.displayName) ? "" : d.displayName;
    document.getElementById("homeGreeting").textContent = name ? `${greetingText()}, ${name}` : `${greetingText()} — welcome`;
    const presetSel = document.getElementById("homePresetSelect");
    if (presetSel) {
      if (Array.isArray(d.visaTargetPresets) && d.visaTargetPresets.length > 0 && presetSel.options.length !== d.visaTargetPresets.length) {
        presetSel.innerHTML = d.visaTargetPresets
          .map((p) => `<option value="${esc(p.id)}">${esc(p.label)} (${floorSummaryPill(p)})</option>`)
          .join("");
      }
      presetSel.value = activeTarget.id;
    }
    document.querySelectorAll("[data-target-preset]").forEach((btn) => {
      const on = btn.dataset.targetPreset === activeTarget.id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    // First-run onboarding card (dismissible, hidden once a real score exists)
    let fr = document.getElementById("firstRunSlot");
    if (!fr) {
      const anchor = document.getElementById("resumeExamBanner");
      if (anchor && anchor.parentElement) {
        fr = document.createElement("div");
        fr.id = "firstRunSlot";
        anchor.parentElement.insertBefore(fr, anchor.nextSibling);
      }
    }
    if (fr) {
      fr.innerHTML = firstRunHtml(d);
      const dis = document.getElementById("btnFirstRunDismiss");
      if (dis) dis.onclick = () => { try { localStorage.setItem("syfour_pte_firstrun_done", "1"); } catch {} fr.innerHTML = ""; };
      const go = document.getElementById("btnFirstRunMock");
      if (go) go.onclick = () => withBusy(go, "Starting…", () => startNewExam({ mode: "quick_express_mock" }));
    }

    const metaRow = document.getElementById("homeMetaRow");
    if (metaRow) {
      const countdownLbl =
        typeof d.daysUntilExam === "number"
          ? d.daysUntilExam > 0
            ? `${d.daysUntilExam} day${d.daysUntilExam === 1 ? "" : "s"} until exam (${d.examDate})`
            : d.daysUntilExam === 0
              ? `Exam Day Today`
              : `Update Exam Date`
          : `Set PTE Exam Date`;
      const streak = d.studyStreakDays || 0;
      const practiced = d.uniqueItemsPracticed || 0;
      const totalBank = d.totalBankItems || 66;
      const bankPct = Math.min(100, Math.round((practiced / Math.max(1, totalBank)) * 100));
      metaRow.innerHTML = `
        <button type="button" class="meta-pill meta-pill-btn" id="btnHomeSetExamDate">
          <svg class="meta-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          <span>${esc(countdownLbl)}</span>
        </button>
        <span class="meta-pill">
          <svg class="meta-pill-icon amber" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-3-2-5-2-8 2 2 4 4.5 4 8a8 8 0 1 1-16 0c0-4 3-7 8-10Z"/></svg>
          <span>${streak}-day streak</span>
        </span>
        <span class="meta-pill">
          <svg class="meta-pill-icon emerald" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
          <span>${practiced} / ${totalBank} bank items</span>
          <span class="mini-progress-track" aria-hidden="true"><span class="mini-progress-fill" style="width:${bankPct}%"></span></span>
        </span>
      `;
      document.getElementById("btnHomeSetExamDate").onclick = openProfileModal;
    }

    document.getElementById("homeFloorPill").textContent = floorSummaryPill(activeTarget);
    document.getElementById("homeVisaNote").textContent = activeTarget.note;
    document.getElementById("homeOverallScore").textContent = scored ? String(d.overallScore) : "—";
    document.getElementById("homeScoreCaption").textContent = scored
      ? "Estimated score · from your mock results"
      : "No score yet · take the 25-min Express Mock";

    // Active Exam Resume Banner (with Discard)
    const banner = document.getElementById("resumeExamBanner");
    if (d.activeExam) {
      banner.classList.remove("hidden");
      banner.innerHTML = `
        <div class="resume-copy">
          <strong>${icon("clock")}Mock in progress · saved</strong>
          <div class="resume-sub">${esc(d.activeExam.title)} — ${plural(d.activeExam.completedItems, "question")} of ${d.activeExam.totalItems} done</div>
        </div>
        <div class="resume-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="btnDiscardActiveExam">Discard</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnResumeActiveExam">Resume${icon("right")}</button>
        </div>
      `;
      const resumeBtn = document.getElementById("btnResumeActiveExam");
      resumeBtn.onclick = () => withBusy(resumeBtn, "Opening…", () => resumeExamById(d.activeExam.examId));
      document.getElementById("btnDiscardActiveExam").onclick = async () => {
        const ok = await confirmDialog({
          title: "Discard this mock?",
          body: "Your answers in this unfinished mock will be removed. Finished mocks and your scores are not affected.",
          confirmLabel: "Discard mock",
          cancelLabel: "Keep it",
          tone: "danger"
        });
        if (!ok) return;
        try {
          await api(`/api/exam/${encodeURIComponent(d.activeExam.examId)}/discard`, { learnerId: LEARNER_ID });
        } catch (err) {
          if (err.status && err.status !== 404) { toast(`Couldn't discard: ${err.message}`, "err"); return; }
        }
        toast("Unfinished mock discarded", "info");
        await refreshDashboard().catch(() => {});
      };
    } else {
      banner.classList.add("hidden");
      banner.innerHTML = "";
    }

    // 4 skill bars with per-skill Post-Aug-2025 DHA component floor ticks
    const skills = [
      { key: "speaking", label: "Speaking", studio: "pronunciation" },
      { key: "writing", label: "Writing", studio: "reading-writing" },
      { key: "reading", label: "Reading", studio: "reading-writing" },
      { key: "listening", label: "Listening", studio: "listening-writing" }
    ];
    const skillScores = skills.map((s) => {
      const raw = d.communicativeSkills ? d.communicativeSkills[s.key] : null;
      const floor = activeTarget.skillFloors[s.key] ?? d.targetBand;
      const val = scored && typeof raw === "number" ? raw : null;
      return { ...s, val, floor, gap: val != null ? val - floor : null };
    });
    const known = skillScores.filter((s) => s.val != null);
    const belowFloor = known.filter((s) => s.gap < 0).sort((a, b) => a.gap - b.gap);

    const ringEl = document.getElementById("homeScoreRing");
    if (ringEl) {
      const circ = 351.86;
      const frac = scored ? Math.max(0.05, Math.min(1, (d.overallScore - 10) / 80)) : 0;
      ringEl.style.strokeDashoffset = (circ * (1 - frac)).toFixed(1);
      const overallPass = !activeTarget.minOverall || (scored && d.overallScore >= activeTarget.minOverall);
      ringEl.classList.toggle("pass", scored && belowFloor.length === 0 && overallPass);
      ringEl.classList.toggle("warn", scored && (belowFloor.length > 0 || !overallPass));
      const wrap = ringEl.closest(".score-ring-wrap");
      if (wrap) wrap.classList.toggle("no-score", !scored);
    }

    document.getElementById("homeSkillBars").innerHTML = skillScores
      .map((s) => {
        const sFloorPct = Math.max(4, Math.min(98, Math.round(((s.floor - 10) / 80) * 100)));
        if (s.val == null) {
          return `
          <div class="skill-bar-row">
            <span class="skill-bar-label">${s.label}<span class="skill-floor-tag">≥${s.floor}</span></span>
            <div class="skill-track skill-bar empty" aria-label="${s.label}: no score yet, floor ${s.floor}">
              <div class="skill-floor-tick" style="left:${sFloorPct}%" title="Min ${s.floor}"></div>
            </div>
            <div class="skill-val-group"><span class="skill-val" style="color:var(--muted)">—</span></div>
          </div>`;
        }
        const pct = Math.max(4, Math.min(100, Math.round(((s.val - 10) / 80) * 100)));
        const barColor = s.gap < 0 ? "amber bar-low" : "emerald bar-ok";
        const deltaHtml = s.gap < 0
          ? `<span class="skill-delta gap" aria-label="${-s.gap} points below floor ${s.floor}">${s.gap}</span>`
          : `<span class="skill-delta ok" aria-label="At or above floor ${s.floor}">${icon("check")}</span>`;
        return `
          <div class="skill-bar-row">
            <span class="skill-bar-label">${s.label}<span class="skill-floor-tag">≥${s.floor}</span></span>
            <div class="skill-track" role="img" aria-label="${s.label} ${s.val} of 90, floor ${s.floor}">
              <div class="skill-fill ${barColor}" style="width:${pct}%"></div>
              <div class="skill-floor-tick" style="left:${sFloorPct}%" title="Min ${s.floor}"></div>
            </div>
            <div class="skill-val-group">
              <span class="skill-val" style="color:${s.gap < 0 ? "var(--amber)" : "var(--ink)"}">${s.val}</span>
              ${deltaHtml}
            </div>
          </div>
        `;
      })
      .join("");

    // Verdict strip
    const verdictEl = document.getElementById("homeVerdictStrip");
    if (verdictEl) {
      if (!scored || known.length === 0) {
        verdictEl.className = "verdict-strip verdict-info";
        verdictEl.innerHTML = `
          <div class="verdict-left"><span>Take the 25-minute Express Mock to check all 4 skills against <strong>${esc(activeTarget.shortLabel)}</strong> (${floorSummaryPill(activeTarget)}).</span></div>
          <button type="button" class="btn btn-sm btn-primary" id="btnVerdictMock">${icon("play")}Start Express Mock</button>
        `;
        const vb = document.getElementById("btnVerdictMock");
        vb.onclick = () => withBusy(vb, "Starting…", () => startNewExam({ mode: "quick_express_mock" }));
      } else if (belowFloor.length === 0) {
        verdictEl.className = "verdict-strip verdict-ok";
        verdictEl.innerHTML = `
          <div class="verdict-left">
            <span>All 4 skills clear <strong>${esc(activeTarget.shortLabel)}</strong> (${floorSummaryPill(activeTarget)}). Keep your stamina up with a timed mock.</span>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-go-view="exams">Mock tests${icon("right")}</button>
        `;
      } else {
        const weakest = belowFloor[0];
        const gapPts = weakest.floor - weakest.val;
        verdictEl.className = "verdict-strip verdict-warn";
        verdictEl.innerHTML = `
          <div class="verdict-left">
            <span>${plural(belowFloor.length, "skill")} below ${esc(activeTarget.shortLabel)}. Largest gap: <strong>${weakest.label}</strong> (${weakest.val} vs ${weakest.floor}, needs +${gapPts}).</span>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="btnHomeFixWeakest">Practise ${weakest.label}${icon("right")}</button>
        `;
        const fixBtn = document.getElementById("btnHomeFixWeakest");
        if (fixBtn) {
          fixBtn.onclick = () => {
            goStudio(weakest.studio);
          };
        }
      }
      bindGoViewButtons();
    }

    // Today's 25-Min Study Plan
    const planEl = document.getElementById("homeDailyPlan");
    const icons = {
      amber: `<svg class="nav-icon" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
      blue: `<svg class="nav-icon" viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>`,
      emerald: `<svg class="nav-icon" viewBox="0 0 24 24"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5Z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5A2.5 2.5 0 0 1 22 22V5.5Z"/></svg>`,
      teal: `<svg class="nav-icon" viewBox="0 0 24 24"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z"/></svg>`
    };
    planEl.innerHTML = (d.dailyPlan || [])
      .map(
        (step, i) => `
        <button type="button" class="plan-row" data-plan-idx="${i}">
          <div class="plan-left">
            <div class="tile-icon tile-${step.tone}">${icons[step.tone] || icons.blue}</div>
            <div>
              <div class="plan-title-row">
                <span class="plan-step-num">Step ${i + 1}</span>
                <span class="plan-title">${esc(step.title)}</span>
              </div>
              <div class="plan-sub">${esc(step.subtitle)}</div>
            </div>
          </div>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      `
      )
      .join("");

    planEl.querySelectorAll("[data-plan-idx]").forEach((btn) => {
      btn.onclick = () => {
        const step = d.dailyPlan[Number(btn.dataset.planIdx)];
        if (!step) return;
        if (step.action.kind === "studio") {
          goStudio(step.action.studio);
        } else if (step.action.kind === "mock") {
          withBusy(btn, "Starting…", () => startNewExam({ mode: step.action.mode || "quick_express_mock" }));
        } else {
          withBusy(btn, "Starting…", () => startNewExam({ mode: "section_sprint", sprintSection: step.action.sprintSection }));
        }
      };
    });
  }

  // ---------- VIEW 2: LEARN (5 SEPARATE STUDIOS) ----------
  function learnSkeletonHtml() {
    return `
      <div class="stack" aria-busy="true" aria-label="Loading practice">
        <div class="grid-2">
          <div class="card skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line" style="width:85%"></div><div class="skeleton skeleton-line" style="width:70%"></div></div>
          <div class="card skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line" style="width:60%"></div></div>
        </div>
      </div>`;
  }

  let learnRenderSeq = 0;
  async function renderLearn() {
    const container = document.getElementById("learnStudioContent");
    if (!container) return;
    const seq = ++learnRenderSeq;
    if (!state.learn) container.innerHTML = learnSkeletonHtml();
    let cat;
    try {
      cat = await ensureLearnCatalog();
    } catch (err) {
      if (seq !== learnRenderSeq) return;
      container.innerHTML = `
        <div class="empty-state">
          ${icon("alert")}
          <h3>Couldn't load practice lessons</h3>
          <p>Check your internet connection and try again.</p>
          <div><button type="button" class="btn btn-primary" id="btnLearnRetry">${icon("redo")}Try again</button></div>
        </div>`;
      const rb = document.getElementById("btnLearnRetry");
      if (rb) rb.onclick = () => renderLearn();
      return;
    }
    if (seq !== learnRenderSeq || state.view !== "learn") return;
    if (state.studio === "pronunciation") renderStudioPronunciation(container, cat);
    else if (state.studio === "image-lecture") renderStudioImageLecture(container, cat);
    else if (state.studio === "frameworks") renderStudioFrameworks(container, cat);
    else if (state.studio === "listening-writing") renderStudioListeningWriting(container, cat);
    else renderStudioReadingWriting(container, cat);
  }

  function renderAnnotatedPassage(lesson, showGuides) {
    const targetMap = new Set(lesson.targetConsonants.map((c) => c.word.toLowerCase()));
    const src = showGuides ? lesson.chunkedText : lesson.plainText;
    return src
      .split(/\s+/)
      .map((tok) => {
        if (tok === "/") return `<span class="guide-slash">/</span>`;
        const bare = tok.replace(/[.,!?;:]+$/g, "").toLowerCase();
        if (showGuides && targetMap.has(bare)) {
          return `<span class="target-ending">${esc(tok)}</span>`;
        }
        return esc(tok);
      })
      .join(" ");
  }

  function renderStudioPronunciation(container, cat) {
    const lesson = cat.pronunciation[state.raLessonIdx] || cat.pronunciation[0];
    const ladder = cat.repeatLadder.find((s) => s.wordCount === state.ladderLen) || cat.repeatLadder[1];

    // Word chips from the latest checked result, or preview target words
    let chipsHtml = "";
    let inspectorHtml = "";
    let metricsHtml = `<span>Target pace ${lesson.targetWpmRange[0]}–${lesson.targetWpmRange[1]} words/min</span><span>${plural(lesson.targetConsonants.length, "word ending")} to watch</span>`;
    const hasResult = !!(state.raLastResult && state.raLastResult.lessonId === lesson.id);

    if (hasResult) {
      const r = state.raLastResult.result;
      const pct = Math.round((r.reading?.accuracy ?? 0) * 100);
      const dropped = (r.droppedConsonants || []).length;
      metricsHtml = `<span><strong>${pct}%</strong> words clear</span><span><strong>${r.wpm ?? "—"}</strong> words/min</span><span><strong>${dropped}</strong> ${dropped === 1 ? "ending" : "endings"} dropped</span>`;
      const tokens = (r.reading?.words || []).filter((w) => w.passage);
      const safeIdx = Math.min(state.raSelectedWordIdx, Math.max(0, tokens.length - 1));
      chipsHtml = tokens
        .map((w, idx) => {
          const cls = w.flag === "read" ? "chip-ok" : w.flag === "misread" ? "chip-warn" : "chip-err";
          const act = idx === safeIdx ? "chip-active" : "";
          const lbl = w.flag === "read" ? "clear" : w.flag === "misread" ? "unclear" : "missed";
          return `<button type="button" class="chip ${cls} ${act}" data-word-idx="${idx}" aria-pressed="${idx === safeIdx}" aria-label="${esc(w.passage)}, ${lbl}">${esc(w.passage)}</button>`;
        })
        .join("");
      const sel = tokens[safeIdx];
      if (sel) {
        const dropInfo = (r.droppedConsonants || []).find((d) => d.expected.toLowerCase() === sel.passage.toLowerCase());
        inspectorHtml = sel.flag === "read"
          ? `<strong>${esc(sel.passage)}</strong> — clear, with the ending released.`
          : dropInfo
            ? `<strong>${esc(sel.passage)} → heard as “${esc(sel.heard || "omitted")}”</strong> — the final <code>${esc(dropInfo.ending)}</code> sound was dropped. Finish the ending before starting the next word.`
            : `<strong>${esc(sel.passage)} → ${sel.flag === "skipped" ? "skipped" : `heard as “${esc(sel.heard || "")}”`}</strong> — slow down slightly here and say every sound.`;
      }
    } else {
      const previewWords = lesson.targetConsonants;
      const safeIdx = Math.min(state.raSelectedWordIdx, Math.max(0, previewWords.length - 1));
      chipsHtml = previewWords
        .map((w, idx) => `<button type="button" class="chip chip-warn ${idx === safeIdx ? "chip-active" : ""}" data-word-idx="${idx}" aria-pressed="${idx === safeIdx}">${esc(w.word)} <span class="chip-sub">${esc(w.sound)}</span></button>`)
        .join("");
      const sel = previewWords[safeIdx];
      inspectorHtml = sel
        ? `<strong>${esc(sel.word)} (${esc(sel.sound)})</strong> — ${esc(sel.tip)}`
        : "Record yourself to see word-by-word feedback.";
    }

    const ladderDone = !!(state.ladderResult && state.ladderResult.step.wordCount === ladder.wordCount);
    const showLadderText = state.ladderReveal || ladderDone;

    container.innerHTML = `
      <div class="stack">
        <div class="grid-2">
          <!-- Left: Read Aloud -->
          <div class="card">
            <div class="card-head-row">
              <div>
                <h2 class="card-title">Read Aloud · ${esc(lesson.title)}</h2>
                <p class="card-sub">${esc(lesson.focusTag)}</p>
              </div>
              <label class="field-inline">
                <span class="field-label">Passage</span>
                <select class="select-pill" id="raLessonSel">
                  ${cat.pronunciation.map((l, i) => `<option value="${i}" ${i === state.raLessonIdx ? "selected" : ""}>${i + 1}. ${esc(l.title)}</option>`).join("")}
                </select>
              </label>
            </div>

            <div class="studio-toolbar">
              <div class="toolbar-group">
                <div class="segmented" role="group" aria-label="Shadowing playback speed">
                  ${[0.85, 1.0, 1.15]
                    .map((sp) => `<button type="button" class="seg-btn ${state.raSpeed === sp ? "active" : ""}" aria-pressed="${state.raSpeed === sp}" data-ra-speed="${sp}">${sp}x</button>`)
                    .join("")}
                </div>
                <button type="button" class="btn btn-sm btn-secondary loop-toggle ${state.raLoop ? "active" : ""}" id="btnRaLoop" aria-pressed="${state.raLoop}">↻ Loop${state.raLoop ? " On" : ""}</button>
                <label class="field-inline">
                  <span class="field-label">Voice</span>
                  <select class="select-pill" id="raAccentSel">
                    <option value="en-AU" ${state.raAccent === "en-AU" ? "selected" : ""}>Australian</option>
                    <option value="en-GB" ${state.raAccent === "en-GB" ? "selected" : ""}>British</option>
                    <option value="en-US" ${state.raAccent === "en-US" ? "selected" : ""}>American</option>
                    <option value="en-IN" ${state.raAccent === "en-IN" ? "selected" : ""}>South Asian</option>
                  </select>
                </label>
              </div>
              <div class="toggle-wrap">
                <span id="raGuidesLbl">Reading guides</span>
                <button type="button" id="btnRaGuides" class="toggle-switch ${state.raGuides ? "on" : ""}" role="switch" aria-checked="${state.raGuides}" aria-labelledby="raGuidesLbl"></button>
              </div>
            </div>

            <div class="editorial-paper">
              ${
                state.raGuides
                  ? `<div class="passage-legend"><span><span class="guide-slash">/</span> = short pause</span><span><span class="target-ending">underlined</span> = say the final sound clearly</span></div>`
                  : ""
              }
              <div class="editorial-passage">${renderAnnotatedPassage(lesson, state.raGuides)}</div>
            </div>

            <div class="studio-media">
              ${audioPlayerHtml({ id: "btnRaPlay", label: "Hear a model reading" })}
              ${recorderHtml({ id: "btnRaRecord", label: "Tap to record your reading", hint: "Read the passage aloud, then tap stop.", maxSec: 40 })}
              <div id="raMicHelp"></div>
              <div class="studio-foot">
                <button type="button" class="link-btn" id="btnRaSampleCheck">${icon("eye")}See sample feedback</button>
                <span class="studio-privacy">${icon("lock")}Recordings are scored, then discarded</span>
              </div>
            </div>
          </div>

          <!-- Right: Word-by-word feedback -->
          <div class="card">
            <h2 class="card-title">Word-by-word feedback</h2>
            <p class="card-sub">${hasResult ? "Tap a word to see what we heard." : "These are the word endings to watch in this passage. Record to get your own feedback."}</p>
            <div class="metric-inline">${metricsHtml}</div>
            <div class="word-chips" id="raWordChips">${chipsHtml}</div>
            <div class="coach-callout" aria-live="polite">${inspectorHtml}</div>
            ${hasResult && state.raLastResult.acousticReport ? acousticReportHtml(state.raLastResult.acousticReport) : ""}
            ${recordedPlaybackHtml(`ra:${lesson.id}`, "Listen to your recording")}
          </div>
        </div>

        <!-- Repeat Sentence ladder -->
        <div class="card">
          <div class="card-head-row">
            <div>
              <h2 class="card-title">Repeat Sentence practice</h2>
              <p class="card-sub">Listen once, then say it back. Start short and step up as you get comfortable.</p>
            </div>
            <div class="segmented" role="group" aria-label="Sentence length">
              ${cat.repeatLadder.map((s) => `<button type="button" class="seg-btn ${s.wordCount === state.ladderLen ? "active" : ""}" aria-pressed="${s.wordCount === state.ladderLen}" data-ladder="${s.wordCount}">${s.wordCount} words</button>`).join("")}
            </div>
          </div>

          <div class="ladder-grid">
            <div class="ladder-step">
              <span class="step-num">1</span>
              ${audioPlayerHtml({ id: "btnLadderPlay", label: "Listen to the sentence" })}
            </div>
            <div class="ladder-step">
              <span class="step-num">2</span>
              ${recorderHtml({ id: "btnLadderRecord", label: "Tap and repeat it", hint: "Say the sentence back in the same order.", maxSec: 15, compact: true })}
            </div>
          </div>
          <div id="ladderMicHelp"></div>

          <div class="ladder-text ${showLadderText ? "" : "is-hidden"}">
            ${
              showLadderText
                ? `<div class="ladder-sentence">${esc(ladder.sentence)}</div>
                   <div class="ladder-chunks"><strong>Meaning chunks:</strong> ${ladder.chunks.map((c) => `<span class="chunk">${esc(c)}</span>`).join("")}</div>
                   <div class="ladder-hint">${esc(ladder.accentHint)}</div>`
                : `<span>The sentence is hidden so you practise listening, like the real test.</span>`
            }
            ${ladderDone ? "" : `<button type="button" class="link-btn" id="btnLadderReveal">${icon("eye")}${showLadderText ? "Hide text" : "Show text"}</button>`}
          </div>

          <form class="ladder-type" id="ladderTypeForm" autocomplete="off">
            <label for="ladderRecallInput" class="field-label">No mic? Type what you heard</label>
            <div class="ladder-type-row">
              <input type="text" id="ladderRecallInput" class="input-area" placeholder="Type the sentence you heard…" value="${esc(state.ladderInput)}" />
              <button type="submit" class="btn btn-secondary" id="btnLadderCheck">Check</button>
            </div>
            <div id="ladderStatus" class="field-hint" aria-live="polite"></div>
          </form>
          ${
            ladderDone
              ? `
            <div class="coach-callout result-callout">
              <div class="result-head">
                <strong>${state.ladderResult.accuracyPct}% in the right order · ${state.ladderResult.result.score} of ${plural(state.ladderResult.result.maxScore, "word")}</strong>
                <span class="chip ${state.ladderResult.accuracyPct >= 85 ? "chip-ok" : state.ladderResult.accuracyPct >= 60 ? "chip-warn" : "chip-err"}">${state.ladderResult.mode === "live" ? "From your voice" : "From your typing"}</span>
              </div>
              <div class="word-chips">
                ${state.ladderResult.result.sequence
                  .map((tok) => {
                    if (tok.status === "matched") return `<span class="chip chip-ok">${esc(tok.word)}</span>`;
                    if (tok.status === "spelling_near_miss") return `<span class="chip chip-warn">${esc(tok.submitted)} → ${esc(tok.word)}</span>`;
                    if (tok.status === "missed") return `<span class="chip chip-err">missed: ${esc(tok.word)}</span>`;
                    return `<span class="chip chip-blue">extra: ${esc(tok.word)}</span>`;
                  })
                  .join("")}
              </div>
              <div class="field-hint">${esc(state.ladderResult.bandTip)}</div>
              <div><button type="button" class="btn btn-secondary btn-sm" id="btnLadderAgain">${icon("redo")}Try again</button></div>
            </div>
          `
              : ""
          }
        </div>

        <!-- Answer Short Question (ASQ) Rapid-Fire Deck -->
        ${(() => {
          const asqList = cat.asqDrills || [];
          if (!asqList.length) return "";
          const cur = asqList[state.asqIdx % asqList.length] || asqList[0];
          const res = state.asqLastResult && state.asqLastResult.drillId === cur.id ? state.asqLastResult : null;
          const catLabel = cur.category || "Academic";
          return `
        <div class="card">
          <div class="card-head-row" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title">Answer Short Question · Rapid-Fire (${(state.asqIdx % asqList.length) + 1} / ${asqList.length})</h2>
              <p class="card-sub">Answer in 1–3 crisp words. Builds Listening + Speaking + Vocabulary speed.</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="chip chip-blue">Score: ${state.asqScore.correct} / ${state.asqScore.attempted}</span>
              <span class="chip chip-neutral">${esc(catLabel)}</span>
            </div>
          </div>
          <div class="asq-rapid-box">
            ${audioPlayerHtml({ id: "btnAsqPlay", label: "Listen to question" })}
            <div class="asq-q-text">${esc(cur.question)}</div>
            <div style="margin-bottom:10px;">
              ${recorderHtml({ id: "btnAsqRecord", label: "Speak your 1–3 word answer", hint: "Or type it below and press Enter.", maxSec: 10, compact: true, kbd: false })}
              <div id="asqMicHelp"></div>
            </div>
            <form class="ladder-type-row" id="asqForm" autocomplete="off">
              <input type="text" id="asqInput" class="input-area input-compact" placeholder="Type 1–3 word answer (e.g., ${esc(catLabel.toLowerCase())} term)…" value="${esc(state.asqInput)}" />
              <button type="submit" class="btn btn-primary btn-sm" id="btnAsqCheck">Check</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnAsqNext">Next Q →</button>
            </form>
            ${
              res
                ? `
              <div class="coach-callout ${res.correct ? "callout-ok" : "callout-err"}" style="margin-top:12px;">
                <div style="font-weight:700;color:${res.correct ? "var(--emerald)" : "var(--red)"};">
                  ${res.correct ? `✓ Correct (${esc(res.matchedAnswer)})` : `✕ Expected: ${esc(res.expectedLabel)}`}
                </div>
                <div style="font-size:12.5px;margin-top:4px;color:var(--ink);">${esc(res.tip)}</div>
              </div>`
                : ""
            }
          </div>
        </div>`;
        })()}
      </div>
    `;

    document.getElementById("raLessonSel").onchange = (e) => {
      state.raLessonIdx = Number(e.target.value);
      state.raSelectedWordIdx = 0;
      cancelStudioRecording();
      renderLearn();
    };
    document.getElementById("raAccentSel").onchange = (e) => { state.raAccent = e.target.value; };
    document.querySelectorAll("[data-ra-speed]").forEach((b) => {
      b.onclick = () => { state.raSpeed = Number(b.dataset.raSpeed); stopAllPlayback(); renderLearn(); };
    });
    const raLoopBtn = document.getElementById("btnRaLoop");
    if (raLoopBtn) raLoopBtn.onclick = () => { state.raLoop = !state.raLoop; if (!state.raLoop) stopAllPlayback(); renderLearn(); };
    document.getElementById("btnRaGuides").onclick = () => { state.raGuides = !state.raGuides; renderLearn(); };
    const RA_STATIC_WAV = { "ra-l1": "item-ra-2", "ra-l2": "item-ra-3", "ra-l3": "item-ra-4" };
    wirePracticePlayer("btnRaPlay", () => ({ itemId: RA_STATIC_WAV[lesson.id], text: lesson.plainText, accent: state.raAccent, rate: state.raSpeed, loop: state.raLoop }));
    wirePracticePlayer("btnLadderPlay", () => ({ text: ladder.sentence, accent: state.raAccent, rate: state.raSpeed, loop: state.raLoop }));
    document.querySelectorAll("[data-ladder]").forEach((b) => {
      b.onclick = () => { state.ladderLen = Number(b.dataset.ladder); state.ladderInput = ""; state.ladderResult = null; state.ladderReveal = false; cancelStudioRecording(); stopAllPlayback(); renderLearn(); };
    });
    const revealBtn = document.getElementById("btnLadderReveal");
    if (revealBtn) revealBtn.onclick = () => { state.ladderReveal = !state.ladderReveal; renderLearn(); };
    const againBtn = document.getElementById("btnLadderAgain");
    if (againBtn) againBtn.onclick = () => { state.ladderResult = null; state.ladderInput = ""; state.ladderReveal = false; renderLearn(); };
    const ladderInp = document.getElementById("ladderRecallInput");
    if (ladderInp) ladderInp.oninput = (e) => { state.ladderInput = e.target.value; };
    document.getElementById("ladderTypeForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const txt = (ladderInp ? ladderInp.value : state.ladderInput || "").trim();
      const status = document.getElementById("ladderStatus");
      if (!txt) {
        status.textContent = "Type the sentence first, then tap Check.";
        if (ladderInp) ladderInp.focus();
        return;
      }
      state.ladderInput = txt;
      const btn = document.getElementById("btnLadderCheck");
      await withBusy(btn, "Checking…", async () => {
        try {
          state.ladderResult = await api("/api/learn/repeat-check", {
            wordCount: ladder.wordCount,
            transcript: txt,
            responseMode: "typed"
          });
          renderLearn();
        } catch (err) {
          status.textContent = `Couldn't check that: ${err.message}`;
        }
      });
    };
    document.getElementById("btnLadderRecord").onclick = () => toggleLadderRecord(ladder);
    document.querySelectorAll("[data-word-idx]").forEach((b) => {
      b.onclick = () => { state.raSelectedWordIdx = Number(b.dataset.wordIdx); renderLearn(); };
    });
    const sampleBtn = document.getElementById("btnRaSampleCheck");
    sampleBtn.onclick = () => withBusy(sampleBtn, "Loading sample…", async () => {
      try {
        const out = await api("/api/learn/read-aloud-check", {
          learnerId: LEARNER_ID,
          lessonId: lesson.id,
          transcript: lesson.sampleReadingWithSlips,
          durationSeconds: 14,
          responseMode: "typed"
        });
        out.isSample = true;
        state.raLastResult = out;
        state.raSelectedWordIdx = firstFlaggedIdx(out);
        renderLearn();
        toast("Showing sample feedback for a reading with a few slips", "info");
      } catch (err) {
        toast(`Couldn't load sample: ${err.message}`, "err");
      }
    });
    document.getElementById("btnRaRecord").onclick = () => toggleStudioRecord(lesson);

    // Wire ASQ Rapid-Fire
    const asqList = cat.asqDrills || [];
    if (asqList.length) {
      const curAsq = asqList[state.asqIdx % asqList.length] || asqList[0];
      const ASQ_STATIC_WAV = {
        "asq-lab-1": "asq-lab-1", "asq-lab-2": "asq-lab-2", "asq-lab-3": "asq-lab-3", "asq-lab-4": "asq-lab-4",
        "asq-lab-5": "asq-lab-5", "asq-lab-6": "asq-lab-6", "asq-lab-7": "asq-lab-7", "asq-lab-8": "asq-lab-8",
        "asq-lab-9": "asq-lab-9", "asq-lab-10": "asq-lab-10", "asq-lab-11": "asq-lab-11", "asq-lab-12": "asq-lab-12"
      };
      wirePracticePlayer("btnAsqPlay", () => ({ itemId: ASQ_STATIC_WAV[curAsq.id], text: curAsq.question, accent: state.raAccent, rate: 1.0 }));
      const asqInp = document.getElementById("asqInput");
      if (asqInp) asqInp.oninput = (e) => { state.asqInput = e.target.value; };
      const asqForm = document.getElementById("asqForm");
      if (asqForm) {
        asqForm.onsubmit = async (ev) => {
          ev.preventDefault();
          const ans = (asqInp ? asqInp.value : state.asqInput || "").trim();
          if (!ans) { toast("Speak or type a 1–3 word answer first", "info"); if (asqInp) asqInp.focus(); return; }
          const btn = document.getElementById("btnAsqCheck");
          await withBusy(btn, "Checking…", async () => {
            try {
              const out = await api("/api/learn/asq-check", { drillId: curAsq.id, response: ans });
              const firstForQ = !state.asqLastResult || state.asqLastResult.drillId !== curAsq.id;
              if (firstForQ) {
                state.asqScore.attempted += 1;
                if (out.correct) state.asqScore.correct += 1;
              }
              state.asqLastResult = out;
              renderLearn();
            } catch (err) {
              toast(`Couldn't check answer: ${err.message}`, "err");
            }
          });
        };
      }
      const asqNext = document.getElementById("btnAsqNext");
      if (asqNext) {
        asqNext.onclick = () => {
          state.asqIdx = (state.asqIdx + 1) % asqList.length;
          state.asqInput = "";
          state.asqLastResult = null;
          stopAllPlayback();
          cancelStudioRecording();
          renderLearn();
        };
      }
      const asqRecBtn = document.getElementById("btnAsqRecord");
      if (asqRecBtn) {
        asqRecBtn.onclick = () =>
          startStudioRecording({
            id: "btnAsqRecord",
            maxSec: 10,
            helpSlot: "asqMicHelp",
            processingLabel: "Checking short answer…",
            onBlob: async (blob) => {
              const b64 = await blobToBase64(blob);
              const out = await api("/api/learn/asq-check", {
                drillId: curAsq.id,
                audioBase64: b64,
                mimeType: blob.type || "audio/webm"
              });
              const firstForQ = !state.asqLastResult || state.asqLastResult.drillId !== curAsq.id;
              if (firstForQ) {
                state.asqScore.attempted += 1;
                if (out.correct) state.asqScore.correct += 1;
              }
              state.asqInput = out.response || out.submitted || "";
              state.asqLastResult = out;
              renderLearn();
            }
          });
      }
    }

    // Restore persisted mic state
    if (micBlocked) {
      setRecorder("btnRaRecord", "unavailable", { label: "Microphone unavailable", hint: "Tap to try again" });
      setRecorder("btnLadderRecord", "unavailable", { label: "Microphone unavailable", hint: "Use the typing box below" });
      setRecorder("btnAsqRecord", "unavailable", { label: "Microphone unavailable", hint: "Use the typing box below" });
    }
    if (studioRec && document.getElementById(studioRec.id)) {
      setRecorder(studioRec.id, "recording", { label: "Recording — tap to stop", hint: "" });
    }
  }

  function firstFlaggedIdx(out) {
    const tokens = (out?.result?.reading?.words || []).filter((w) => w.passage);
    const i = tokens.findIndex((w) => w.flag !== "read");
    return i < 0 ? 0 : i;
  }

  // ---------- Studio recorder (shared by Read Aloud, Repeat Sentence, ASQ, DI, RL) ----------
  let studioRec = null; // { id, recorder, stream, meter, tick, startMs, maxSec, chunks, cancelled }

  function cancelStudioRecording() {
    if (!studioRec) return;
    const r = studioRec;
    studioRec = null;
    r.cancelled = true;
    try { r.meter && r.meter.stop(); } catch {}
    clearInterval(r.tick);
    try { if (r.recorder.state !== "inactive") r.recorder.stop(); } catch {}
    try { r.stream.getTracks().forEach((t) => t.stop()); } catch {}
    setRecorder(r.id, "idle");
  }

  function stopStudioRecording() {
    if (!studioRec) return;
    const r = studioRec;
    try { r.meter && r.meter.stop(); } catch {}
    clearInterval(r.tick);
    setRecorder(r.id, "processing", { label: r.processingLabel, hint: "This takes a few seconds" });
    try { r.recorder.stop(); } catch {}
  }

  async function startStudioRecording({ id, maxSec, helpSlot, processingLabel, onBlob }) {
    if (studioRec) {
      if (studioRec.id === id) { stopStudioRecording(); return; }
      cancelStudioRecording();
    }
    stopAllPlayback();
    const slot = document.getElementById(helpSlot);
    if (slot) slot.innerHTML = "";
    let stream;
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
      setRecorder(id, "processing", { label: "Allow microphone access…", hint: "" });
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      micBlocked = true;
      const info = micErrorInfo(err);
      setRecorder(id, "unavailable", { label: info.title, hint: "Tap to try again" });
      if (slot) {
        slot.innerHTML = micHelpHtml(info, `${id}Retry`);
        const rb = document.getElementById(`${id}Retry`);
        if (rb) rb.onclick = () => { micBlocked = false; startStudioRecording({ id, maxSec, helpSlot, processingLabel, onBlob }); };
      }
      return;
    }
    micBlocked = false;
    const chunks = [];
    const prefMime = pickRecorderMime();
    const recorder = prefMime ? new MediaRecorder(stream, { mimeType: prefMime }) : new MediaRecorder(stream);
    let actualMime = prefMime || recorder.mimeType || "audio/webm";
    const r = { id, recorder, stream, chunks, maxSec, startMs: Date.now(), processingLabel, cancelled: false, meter: null, tick: null };
    studioRec = r;
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
        if (ev.data.type) actualMime = ev.data.type;
      }
    };
    recorder.onstop = async () => {
      try { stream.getTracks().forEach((t) => t.stop()); } catch {}
      if (r.cancelled) return;
      if (studioRec === r) studioRec = null;
      const blob = new Blob(chunks, { type: actualMime || recorder.mimeType || "audio/webm" });
      const dur = Math.max(1, Math.round((Date.now() - r.startMs) / 1000));
      const tooShort = blob.size < 800 || dur < 1;
      telEmit("recording_diagnostic", {
        context: `studio:${id}`,
        mime: blob.type || actualMime,
        bytes: blob.size,
        durationSec: dur,
        tooShort
      });
      if (tooShort) {
        setRecorder(id, "idle", { label: "We didn't catch that — tap to try again", hint: "Speak a little closer to the mic." });
        return;
      }
      try {
        await onBlob(blob, dur);
      } catch (err) {
        setRecorder(id, "idle", { label: "Tap to record again", hint: "" });
        toast(`Couldn't score that recording: ${err.message}`, "err");
      }
    };
    r.meter = attachLevelMeter(stream, (lvl) => setRecorderLevel(id, lvl));
    r.tick = setInterval(() => {
      const el = (Date.now() - r.startMs) / 1000;
      setRecorderTime(id, el, maxSec);
      setRecorderRing(id, maxSec ? el / maxSec : 0);
      if (maxSec && el >= maxSec) stopStudioRecording();
    }, 200);
    recorder.start();
    setRecorder(id, "recording", { label: "Recording — tap to stop", hint: "", ring: 0 });
    setRecorderTime(id, 0, maxSec);
  }

  function toggleLadderRecord(ladder) {
    return startStudioRecording({
      id: "btnLadderRecord",
      maxSec: 15,
      helpSlot: "ladderMicHelp",
      processingLabel: "Checking your repeat…",
      onBlob: async (blob) => {
        const b64 = await blobToBase64(blob);
        state.ladderResult = await api("/api/learn/repeat-check", {
          wordCount: ladder.wordCount,
          audioBase64: b64,
          mimeType: blob.type || "audio/webm"
        });
        state.ladderInput = state.ladderResult.transcript || "";
        renderLearn();
      }
    });
  }

  function toggleStudioRecord(lesson) {
    return startStudioRecording({
      id: "btnRaRecord",
      maxSec: 40,
      helpSlot: "raMicHelp",
      processingLabel: "Scoring your reading…",
      onBlob: async (blob, dur) => {
        saveRecordedAudioUrl(`ra:${lesson.id}`, blob);
        const [b64, acousticMetrics] = await Promise.all([blobToBase64(blob), analyzeRecordedBlob(blob)]);
        const out = await api("/api/learn/read-aloud-check", {
          learnerId: LEARNER_ID,
          lessonId: lesson.id,
          audioBase64: b64,
          mimeType: blob.type || "audio/webm",
          durationSeconds: Math.max(4, dur),
          ...(acousticMetrics ? { acousticMetrics } : {})
        });
        state.raLastResult = out;
        state.raSelectedWordIdx = firstFlaggedIdx(out);
        refreshDashboard().catch(() => {});
        renderLearn();
      }
    });
  }
  function blobToBase64(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || "");
        resolve(res.includes(",") ? res.split(",")[1] : res);
      };
      reader.readAsDataURL(blob);
    });
  }

  function saveRecordedAudioUrl(key, blob) {
    try {
      if (!blob || !key) return null;
      if (state.recordedAudioUrls[key]) {
        try { URL.revokeObjectURL(state.recordedAudioUrls[key]); } catch {}
      }
      const url = URL.createObjectURL(blob);
      state.recordedAudioUrls[key] = url;
      return url;
    } catch {
      return null;
    }
  }

  function recordedPlaybackHtml(key, label = "Play back your recording") {
    const url = state.recordedAudioUrls[key];
    if (!url) return "";
    return `
      <div class="recorded-playback-box no-print">
        <strong>${icon("volume")}${esc(label)}</strong>
        <audio class="recorded-playback-audio" controls preload="metadata" src="${url}"></audio>
      </div>`;
  }

  /**
   * Client-side Web Audio API acoustic pause, hesitation & intonation-energy analyzer.
   * Decodes recorded audio into 50ms RMS energy frames (1.5s timeout, safe null fallback).
   */
  async function analyzeRecordedBlob(blob) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx || !blob || blob.size < 800) return null;
      const ab = await blob.arrayBuffer();
      const ctx = new Ctx();
      let decoded;
      try {
        decoded = await Promise.race([
          ctx.decodeAudioData(ab.slice(0)),
          new Promise((_, rej) => setTimeout(() => rej(new Error("decode_timeout")), 1500))
        ]);
      } finally {
        try { await ctx.close(); } catch {}
      }
      if (!decoded || decoded.duration < 0.5) return null;
      const data = decoded.getChannelData(0);
      const sr = decoded.sampleRate || 48000;
      const frameLen = Math.max(256, Math.round(sr * 0.05)); // 50ms frame
      const frameSec = frameLen / sr;
      const rmsFrames = [];
      let peakRms = 0;
      for (let i = 0; i + frameLen <= data.length; i += frameLen) {
        let sum = 0;
        for (let j = 0; j < frameLen; j += 1) {
          const v = data[i + j];
          sum += v * v;
        }
        const rms = Math.sqrt(sum / frameLen);
        if (rms > peakRms) peakRms = rms;
        rmsFrames.push(rms);
      }
      if (rmsFrames.length < 4 || peakRms < 0.002) return null;
      const threshold = Math.max(0.012, peakRms * 0.14);
      let firstSpeech = -1;
      let lastSpeech = -1;
      for (let i = 0; i < rmsFrames.length; i += 1) {
        if (rmsFrames[i] >= threshold) {
          if (firstSpeech < 0) firstSpeech = i;
          lastSpeech = i;
        }
      }
      if (firstSpeech < 0 || lastSpeech <= firstSpeech) return null;

      let speechFrames = 0;
      let silenceRun = 0;
      let longPauseCount = 0;
      let criticalPauseCount = 0;
      let maxPauseSec = 0;
      const speechRms = [];
      for (let i = firstSpeech; i <= lastSpeech; i += 1) {
        if (rmsFrames[i] >= threshold) {
          if (silenceRun > 0) {
            const pSec = silenceRun * frameSec;
            if (pSec > maxPauseSec) maxPauseSec = pSec;
            if (pSec >= 3.0) criticalPauseCount += 1;
            else if (pSec >= 1.2) longPauseCount += 1;
            silenceRun = 0;
          }
          speechFrames += 1;
          speechRms.push(rmsFrames[i]);
        } else {
          silenceRun += 1;
        }
      }
      const activeFrames = Math.max(1, lastSpeech - firstSpeech + 1);
      const durationSec = Number(decoded.duration.toFixed(2));
      const speakingSec = Number((speechFrames * frameSec).toFixed(2));
      const silenceRatio = Number(Math.max(0, Math.min(1, 1 - speechFrames / activeFrames)).toFixed(3));
      const meanRms = speechRms.reduce((a, b) => a + b, 0) / Math.max(1, speechRms.length);
      const variance = speechRms.reduce((a, b) => a + (b - meanRms) * (b - meanRms), 0) / Math.max(1, speechRms.length);
      const energyVariation = Number(Math.min(2, Math.sqrt(variance) / Math.max(0.001, meanRms)).toFixed(3));
      return {
        durationSec,
        speakingSec,
        silenceRatio,
        longPauseCount,
        criticalPauseCount,
        maxPauseSec: Number(maxPauseSec.toFixed(2)),
        energyVariation
      };
    } catch {
      return null;
    }
  }

  function acousticReportHtml(rep) {
    if (!rep || !rep.metrics) return "";
    const m = rep.metrics;
    const speechPct = Math.max(5, Math.min(100, Math.round((1 - (m.silenceRatio || 0)) * 100)));
    const silencePct = 100 - speechPct;
    const isHigh = rep.pacingLabel === "Choppy / Cutoff Risk";
    const isMed = rep.pacingLabel === "Minor Hesitations";
    const riskCls = isHigh ? "chip-err" : isMed ? "chip-warn" : "chip-ok";
    const riskLbl = rep.pacingLabel || "Smooth Flow";
    const intonLbl = rep.intonationLabel || "Steady";
    const isFlat = intonLbl === "Flat / Monotone";
    return `
      <div class="acoustic-card">
        <div class="acoustic-head">
          <strong>Acoustic Delivery Meter</strong>
          <span class="chip ${riskCls}">${esc(riskLbl)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);">
          <span>Active speech: <strong style="color:var(--emerald);">${speechPct}%</strong> (${m.speakingSec}s / ${m.durationSec}s)</span>
          <span>Silence: <strong style="color:var(--amber);">${silencePct}%</strong></span>
        </div>
        <div class="acoustic-bar" role="img" aria-label="${speechPct}% active speech, ${silencePct}% silence">
          <div class="acoustic-bar-speech" style="width:${speechPct}%"></div>
          <div class="acoustic-bar-silence" style="width:${silencePct}%"></div>
        </div>
        <div class="acoustic-pills">
          <span class="chip ${m.criticalPauseCount > 0 ? "chip-err" : "chip-neutral"}">3s Cutoff Gaps: ${m.criticalPauseCount}</span>
          <span class="chip ${m.longPauseCount >= 2 ? "chip-warn" : "chip-neutral"}">Hesitations (≥1.2s): ${m.longPauseCount}</span>
          <span class="chip chip-neutral">Max Pause: ${m.maxPauseSec}s</span>
          <span class="chip ${isFlat ? "chip-warn" : "chip-blue"}">${esc(intonLbl)}</span>
        </div>
        <div style="margin-top:6px;color:var(--ink);">${esc(rep.verdict || "")}</div>
      </div>`;
  }

  // ---------- STUDIO 2: DESCRIBE IMAGE & RETELL LECTURE (Post-Aug-2025 Human Double-Marked) ----------
  function renderStudioImageLecture(container, cat) {
    const diLabs = cat.describeImage || [];
    const rlLabs = cat.retellLecture || [];
    const di = diLabs[state.diLabIdx] || diLabs[0];
    const rl = rlLabs[state.rlLabIdx] || rlLabs[0];
    if (!di || !rl) {
      container.innerHTML = `<div class="card"><p class="card-sub">Image &amp; Lecture labs are loading…</p></div>`;
      return;
    }
    const diRes = state.diResult && state.diResult.labId === di.id ? state.diResult : null;
    const rlRes = state.rlResult && state.rlResult.labId === rl.id ? state.rlResult : null;
    const rlNoteVals = state.rlNotes[rl.id] || ["", "", ""];
    const diSteps = di.structurePrompts
      ? [di.structurePrompts.overview, di.structurePrompts.peakContrast, di.structurePrompts.conclusion].filter(Boolean)
      : [];
    const rlCols = [
      { heading: "1. Core Topic & Scope", prompt: "Main subject & context…", sampleNote: rl.noteColumns?.topic || "" },
      { heading: "2. Key Findings & Data", prompt: "Exact numbers, causes, mechanisms…", sampleNote: rl.noteColumns?.findings || "" },
      { heading: "3. Implication / Caveat", prompt: "Takeaway, limit, or recommendation…", sampleNote: rl.noteColumns?.implication || "" }
    ];

    container.innerHTML = `
      <div class="stack">
        <!-- Card 1: Describe Image Lab -->
        <div class="card">
          <div class="card-head-row" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">Describe Image Studio · ${esc(di.title)}</h2>
              <p class="card-sub">Post-Aug-2025 human double-marked: cite specific numbers, stages, or comparisons instead of memorized chart scripts.</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:100%;">
              <span class="chip chip-blue">${esc(di.chartLabel || (di.chartType || "CHART").toUpperCase())}</span>
              <select class="select-pill" id="diLabSel" aria-label="Choose Describe Image chart">
                ${diLabs.map((l, i) => `<option value="${i}" ${i === state.diLabIdx ? "selected" : ""}>${i + 1}. ${esc(l.title)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="grid-2">
            <div>
              <div class="di-svg-stage">${di.svgChart}</div>
              <div class="coach-callout stack-sm">
                <strong>3-Step Natural Structure (40s)</strong>
                <ul style="margin:4px 0 0 18px;padding:0;font-size:13px;">
                  ${diSteps.map((st) => `<li>${esc(st)}</li>`).join("")}
                </ul>
              </div>
            </div>
            <div class="stack-sm">
              ${recorderHtml({ id: "btnDiRecord", label: "Record 40s image description", hint: "State overview → 2–3 exact values/stages → takeaway.", maxSec: 40, compact: true })}
              <div id="diMicHelp"></div>
              <label for="diTypedInput" class="field-label">Or type / edit your description to check Content &amp; Template Safety</label>
              <textarea id="diTypedInput" class="input-area" rows="4" placeholder="Describe the chart using exact categories and numbers…">${esc(state.diInput)}</textarea>
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-secondary" id="btnDiLoadTrap">Test Risky Template</button>
                  <button type="button" class="btn btn-sm btn-soft" id="btnDiLoadModel">Load Band-79 Model</button>
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="btnDiCheck">Check Content &amp; Safety</button>
              </div>
              ${
                diRes
                  ? (() => {
                      const risk = diRes.templateDetection?.templateRisk || "low";
                      const riskCls = risk === "high" ? "chip-err" : risk === "medium" ? "chip-warn" : "chip-ok";
                      const fbList = Array.isArray(diRes.feedback) ? diRes.feedback : [diRes.feedback].filter(Boolean);
                      return `
                    <div class="coach-callout stack-sm">
                      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;">
                        <span class="chip ${diRes.coveredCount >= 4 ? "chip-ok" : "chip-warn"}">Facts: ${diRes.coveredCount} / ${diRes.totalFacts}</span>
                        <span class="chip ${riskCls}">Template Risk: ${risk.toUpperCase()}</span>
                        <span style="font-size:12px;color:var(--muted);">${diRes.wordCount} words</span>
                      </div>
                      <div class="kp-grid">
                        ${(diRes.factChecks || []).map((f) => `<div class="kp-pill ${f.hit ? "hit" : ""}">${f.hit ? "✓" : "○"} ${esc(f.label)}</div>`).join("")}
                      </div>
                      <ul style="margin:4px 0 0 18px;padding:0;font-size:12.5px;color:var(--ink);">
                        ${fbList.map((f) => `<li>${esc(f)}</li>`).join("")}
                      </ul>
                      ${diRes.acousticReport ? acousticReportHtml(diRes.acousticReport) : ""}
                      ${recordedPlaybackHtml(`di:${di.id}`, "Listen to your image description")}
                    </div>`;
                    })()
                  : recordedPlaybackHtml(`di:${di.id}`, "Listen to your image description")
              }
            </div>
          </div>
        </div>

        <!-- Card 2: Retell Lecture Lab -->
        <div class="card">
          <div class="card-head-row" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">Retell Lecture Studio · ${esc(rl.title)}</h2>
              <p class="card-sub">Listen once, capture Topic / Findings / Implication notes, then retell naturally in 40 seconds.</p>
            </div>
            <select class="select-pill" id="rlLabSel" aria-label="Choose Retell Lecture topic">
              ${rlLabs.map((l, i) => `<option value="${i}" ${i === state.rlLabIdx ? "selected" : ""}>Lecture ${i + 1}: ${esc(l.title)}</option>`).join("")}
            </select>
          </div>

          <div style="margin-bottom:12px;">
            ${audioPlayerHtml({ id: "btnRlPlay", label: "Listen to lecture clip" })}
          </div>

          <div class="noteboard-grid" style="margin-bottom:14px;">
            ${rlCols.map((col, idx) => `
              <div class="noteboard-col">
                <div class="noteboard-head">${esc(col.heading)}</div>
                <textarea class="rl-note-col" data-rl-col="${idx}" rows="2" placeholder="${esc(col.prompt)}">${esc(rlNoteVals[idx] || "")}</textarea>
              </div>
            `).join("")}
          </div>

          <div class="stack-sm">
            ${recorderHtml({ id: "btnRlRecord", label: "Record 40s lecture retell", hint: "Connect Topic → Findings → Implication without filler scripts.", maxSec: 40, compact: true })}
            <div id="rlMicHelp"></div>
            <textarea id="rlTypedInput" class="input-area" rows="3" placeholder="Or type your 40-second lecture retell here…">${esc(state.rlInput)}</textarea>
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-secondary" id="btnRlFillNotes">Load Model Notes</button>
                <button type="button" class="btn btn-sm btn-soft" id="btnRlLoadModel">Load Natural Retell</button>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btnRlCheck">Check Key Points &amp; Safety</button>
            </div>
            ${
              rlRes
                ? (() => {
                    const risk = rlRes.templateDetection?.templateRisk || "low";
                    const riskCls = risk === "high" ? "chip-err" : risk === "medium" ? "chip-warn" : "chip-ok";
                    const fbList = Array.isArray(rlRes.feedback) ? rlRes.feedback : [rlRes.feedback].filter(Boolean);
                    return `
                  <div class="coach-callout stack-sm">
                    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;">
                      <span class="chip ${rlRes.coveredCount >= 3 ? "chip-ok" : "chip-warn"}">Key Points: ${rlRes.coveredCount} / ${rlRes.totalPoints}</span>
                      <span class="chip ${riskCls}">Template Risk: ${risk.toUpperCase()}</span>
                      <span style="font-size:12px;color:var(--muted);">${rlRes.wordCount} words</span>
                    </div>
                    <div class="kp-grid">
                      ${(rlRes.pointChecks || []).map((p) => `<div class="kp-pill ${p.hit ? "hit" : ""}">${p.hit ? "✓" : "○"} ${esc(p.label)}</div>`).join("")}
                    </div>
                    <ul style="margin:4px 0 0 18px;padding:0;font-size:12.5px;color:var(--ink);">
                      ${fbList.map((f) => `<li>${esc(f)}</li>`).join("")}
                    </ul>
                    ${rlRes.acousticReport ? acousticReportHtml(rlRes.acousticReport) : ""}
                    ${recordedPlaybackHtml(`rl:${rl.id}`, "Listen to your lecture retell")}
                  </div>`;
                  })()
                : recordedPlaybackHtml(`rl:${rl.id}`, "Listen to your lecture retell")
            }
          </div>
        </div>
      </div>
    `;

    document.getElementById("diLabSel").onchange = (e) => {
      state.diLabIdx = Number(e.target.value);
      state.diInput = "";
      state.diResult = null;
      cancelStudioRecording();
      renderLearn();
    };
    document.getElementById("rlLabSel").onchange = (e) => {
      state.rlLabIdx = Number(e.target.value);
      state.rlInput = "";
      state.rlResult = null;
      cancelStudioRecording();
      stopAllPlayback();
      renderLearn();
    };
    const diTa = document.getElementById("diTypedInput");
    if (diTa) diTa.oninput = (e) => { state.diInput = e.target.value; };
    document.getElementById("btnDiLoadTrap").onclick = () => { state.diInput = di.templateTrap; renderLearn(); };
    document.getElementById("btnDiLoadModel").onclick = () => { state.diInput = di.modelResponse; renderLearn(); };
    const diCheckBtn = document.getElementById("btnDiCheck");
    diCheckBtn.onclick = () => {
      const txt = (diTa ? diTa.value : state.diInput || "").trim();
      if (!txt) { toast("Speak or type your description first", "info"); if (diTa) diTa.focus(); return; }
      state.diInput = txt;
      return withBusy(diCheckBtn, "Checking…", async () => {
        try {
          state.diResult = await api("/api/learn/describe-image-check", {
            learnerId: LEARNER_ID,
            labId: di.id,
            transcript: txt,
            responseMode: "typed"
          });
          refreshDashboard().catch(() => {});
          renderLearn();
        } catch (err) {
          toast(`Couldn't check description: ${err.message}`, "err");
        }
      });
    };
    document.getElementById("btnDiRecord").onclick = () =>
      startStudioRecording({
        id: "btnDiRecord",
        maxSec: 40,
        helpSlot: "diMicHelp",
        processingLabel: "Checking image description…",
        onBlob: async (blob) => {
          saveRecordedAudioUrl(`di:${di.id}`, blob);
          const [b64, acousticMetrics] = await Promise.all([blobToBase64(blob), analyzeRecordedBlob(blob)]);
          const out = await api("/api/learn/describe-image-check", {
            learnerId: LEARNER_ID,
            labId: di.id,
            audioBase64: b64,
            mimeType: blob.type || "audio/webm",
            ...(acousticMetrics ? { acousticMetrics } : {})
          });
          state.diInput = out.transcript || "";
          state.diResult = out;
          refreshDashboard().catch(() => {});
          renderLearn();
        }
      });

    const RL_STATIC_WAV = { "rl-lab-1": "rl-lab-1", "rl-lab-2": "rl-lab-2" };
    wirePracticePlayer("btnRlPlay", () => ({ itemId: RL_STATIC_WAV[rl.id], text: rl.audioScript, accent: state.raAccent, rate: 1.0 }));
    container.querySelectorAll(".rl-note-col").forEach((ta) => {
      ta.oninput = () => {
        const arr = [...(state.rlNotes[rl.id] || ["", "", ""])];
        arr[Number(ta.dataset.rlCol)] = ta.value;
        state.rlNotes[rl.id] = arr;
      };
    });
    document.getElementById("btnRlFillNotes").onclick = () => {
      state.rlNotes[rl.id] = rlCols.map((c) => c.sampleNote);
      renderLearn();
    };
    const rlTa = document.getElementById("rlTypedInput");
    if (rlTa) rlTa.oninput = (e) => { state.rlInput = e.target.value; };
    document.getElementById("btnRlLoadModel").onclick = () => { state.rlInput = rl.modelRetell; renderLearn(); };
    const rlCheckBtn = document.getElementById("btnRlCheck");
    rlCheckBtn.onclick = () => {
      const txt = (rlTa ? rlTa.value : state.rlInput || "").trim();
      if (!txt) { toast("Speak or type your retell first", "info"); if (rlTa) rlTa.focus(); return; }
      state.rlInput = txt;
      return withBusy(rlCheckBtn, "Checking…", async () => {
        try {
          state.rlResult = await api("/api/learn/retell-check", {
            learnerId: LEARNER_ID,
            labId: rl.id,
            transcript: txt,
            responseMode: "typed"
          });
          refreshDashboard().catch(() => {});
          renderLearn();
        } catch (err) {
          toast(`Couldn't check retell: ${err.message}`, "err");
        }
      });
    };
    document.getElementById("btnRlRecord").onclick = () =>
      startStudioRecording({
        id: "btnRlRecord",
        maxSec: 40,
        helpSlot: "rlMicHelp",
        processingLabel: "Checking lecture retell…",
        onBlob: async (blob) => {
          saveRecordedAudioUrl(`rl:${rl.id}`, blob);
          const [b64, acousticMetrics] = await Promise.all([blobToBase64(blob), analyzeRecordedBlob(blob)]);
          const out = await api("/api/learn/retell-check", {
            learnerId: LEARNER_ID,
            labId: rl.id,
            audioBase64: b64,
            mimeType: blob.type || "audio/webm",
            ...(acousticMetrics ? { acousticMetrics } : {})
          });
          state.rlInput = out.transcript || "";
          state.rlResult = out;
          refreshDashboard().catch(() => {});
          renderLearn();
        }
      });

    if (micBlocked) {
      setRecorder("btnDiRecord", "unavailable", { label: "Microphone unavailable", hint: "Type your description below" });
      setRecorder("btnRlRecord", "unavailable", { label: "Microphone unavailable", hint: "Type your retell below" });
    }
  }

  function renderStudioFrameworks(container, cat) {
    const fw = cat.frameworks[state.fwIdx] || cat.frameworks[0];
    const sgd = cat.sgdGrids[state.sgdLessonIdx] || cat.sgdGrids[0];
    const rts = cat.rtsRegisters[state.rtsRegIdx] || cat.rtsRegisters[0];
    const isBad = state.fwMode === "bad";

    container.innerHTML = `
      <div class="stack">
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
            <div>
              <h2 class="card-title">${esc(fw.title)}</h2>
              <p class="card-sub">Post-Aug-2025 human + AI review zeroes Content when generic templates replace real ideas.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select class="select-pill" id="fwLessonSel">
                ${cat.frameworks.map((f, i) => `<option value="${i}" ${i === state.fwIdx ? "selected" : ""}>${esc(f.taskType.replace(/_/g, " "))}</option>`).join("")}
              </select>
              <div class="segmented">
                <button type="button" class="seg-btn ${isBad ? "active" : ""}" id="btnFwBad">Template Trap (0 Risk)</button>
                <button type="button" class="seg-btn ${!isBad ? "active" : ""}" id="btnFwGood">90-Level Model</button>
              </div>
            </div>
          </div>

          <div class="coach-callout ${isBad ? "callout-err" : "callout-ok"}">
            <div style="font-weight:700;color:${isBad ? "var(--red)" : "var(--emerald)"};margin-bottom:8px;">
              ${isBad ? "Flagged for Content = 0 under Post-Aug-2025 Human Review" : "Natural High-Scoring Attribution · Zero Boilerplate"}
            </div>
            <p style="margin:0 0 10px;font-size:15px;line-height:1.65;">"${esc(isBad ? fw.templateTrap.text : fw.band90Model.text)}"</p>
            <div style="font-size:13px;color:var(--ink);">
              <strong>Why:</strong> ${esc(isBad ? fw.templateTrap.whyZeroRisk : fw.band90Model.whyHighScore)}
            </div>
          </div>
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <div>
                <h3 class="card-title">SGD 3-Column Note-Taking Grid</h3>
                <p class="card-sub">${esc(sgd.title)}</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <select class="select-pill" id="sgdLessonSel" aria-label="Choose SGD discussion">
                  ${cat.sgdGrids.map((g, i) => `<option value="${i}" ${i === state.sgdLessonIdx ? "selected" : ""}>Topic ${i + 1}: ${esc(g.title)}</option>`).join("")}
                </select>
                <button type="button" class="btn btn-sm btn-secondary" id="btnSgdAudio">${icon("play")}Listen</button>
                <button type="button" class="btn btn-sm btn-soft" id="btnSgdFill">Load Model Notes</button>
              </div>
            </div>
            <div class="noteboard-grid">
              ${sgd.speakers
                .map(
                  (sp, i) => `
                <div class="noteboard-col">
                  <div class="noteboard-head">${esc(sp.name)} (${esc(sp.role)})</div>
                  <textarea id="learnSgdCol${i}" placeholder="Key stance..."></textarea>
                </div>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="card">
            <h3 class="card-title">RTS Listener &amp; Register Switcher</h3>
            <p class="card-sub" style="margin-bottom:12px;">Match your opener to the listener within the 10-second prep window.</p>
            <div class="segmented" style="margin-bottom:14px;">
              ${cat.rtsRegisters.map((r, i) => `<button type="button" class="seg-btn ${i === state.rtsRegIdx ? "active" : ""}" data-rts-idx="${i}">${esc(r.label.split(" ")[0])}</button>`).join("")}
            </div>
            <div class="coach-callout stack-sm">
              <div><strong>Audience:</strong> ${esc(rts.audience)} — ${esc(rts.situation)}</div>
              <div style="color:var(--emerald);"><strong>Natural Opener:</strong> "${esc(rts.naturalOpener)}"</div>
              <div style="color:var(--red);font-size:12px;"><strong>Avoid Template:</strong> "${esc(rts.badTemplateOpener)}"</div>
              <div style="font-size:12px;color:var(--muted);">${esc(rts.coachingRule)}</div>
            </div>
          </div>
        </div>

        <!-- Interactive Post-2025 Template-Risk & Attribution Scanner -->
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
            <div>
              <h3 class="card-title">Live Post-Aug-2025 Template &amp; Attribution Scanner</h3>
              <p class="card-sub">Practice your own ${state.fwTryKind === "sgd" ? `3-speaker SGD summary (${sgd.title})` : "RTS natural response"} and verify zero template-flagging before exam day.</p>
            </div>
            <div class="segmented">
              <button type="button" class="seg-btn ${state.fwTryKind === "sgd" ? "active" : ""}" data-fw-kind="sgd">SGD Summary</button>
              <button type="button" class="seg-btn ${state.fwTryKind === "rts" ? "active" : ""}" data-fw-kind="rts">RTS Register</button>
            </div>
          </div>

          <textarea id="fwTryArea" class="input-area" rows="3" style="font-size:14px;" placeholder="${state.fwTryKind === "sgd" ? `Summarize ${sgd.speakers.map((s) => s.name).join(", ")} in your own words...` : `Respond naturally to ${rts.audience} about: ${rts.situation}`}">${esc(state.fwTryText)}</textarea>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnFwLoadTrap">Test Risky Template</button>
              <button type="button" class="btn btn-sm btn-secondary" id="btnFwLoadClean">Test Natural Draft</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnFwScan">Scan for Post-2025 Risk</button>
          </div>

          ${
            state.fwTryResult
              ? (() => {
                  const r = state.fwTryResult;
                  const risk = r.templateDetection?.templateRisk || "low";
                  const riskChip = risk === "high" ? "chip-err" : risk === "medium" ? "chip-warn" : "chip-ok";
                  const riskLabel = risk === "high" ? "HIGH RISK · Content = 0 Gate" : risk === "medium" ? "MEDIUM RISK · Trim Boilerplate" : "LOW RISK · Natural Original Speech";
                  return `
                <div class="coach-callout stack-sm" style="margin-top:14px;">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="chip ${riskChip}">${riskLabel}</span>
                    <span style="font-size:12px;color:var(--muted);">${r.wordCount} words · ${r.fillerCount} vocal filler${r.fillerCount === 1 ? "" : "s"}</span>
                  </div>
                  ${
                    r.templateDetection?.flaggedPhrases?.length
                      ? `<div style="font-size:12px;color:var(--red);"><strong>Flagged phrases:</strong> ${r.templateDetection.flaggedPhrases.map((p) => `"${esc(p.phrase || p)}"`).join(", ")}</div>`
                      : `<div style="font-size:12px;color:var(--emerald);">No memorized PTE boilerplate patterns detected.</div>`
                  }
                  ${
                    r.kind === "sgd" && r.speakerChecks?.length
                      ? `<div class="kp-grid">${r.speakerChecks.map((s) => `<div class="kp-pill ${s.mentioned ? "hit" : ""}">${s.mentioned ? "✓" : "○"} ${esc(s.name)} (${esc(s.role)})</div>`).join("")}</div>`
                      : `<div style="font-size:12px;color:${r.naturalGreetingHit ? "var(--emerald)" : "var(--amber)"};">${r.naturalGreetingHit ? "✓ Natural listener greeting / pragmatic register detected." : "○ Add a direct listener greeting (e.g., 'Hi David...' / 'Good afternoon Professor...') right in the opening 3 seconds."}</div>`
                  }
                </div>
              `;
                })()
              : ""
          }
        </div>

        <!-- Wave 3: All-7 Post-Aug-2025 Human-Double-Marking Template Safety Audit + 1-Click Natural Rewrite -->
        ${(() => {
          const auditTasks = cat.templateAuditTasks || [];
          if (!auditTasks.length) return "";
          const activeMeta = auditTasks.find((t) => t.id === state.tplAuditTask) || auditTasks[0];
          const res = state.tplAuditResult && state.tplAuditResult.taskType === activeMeta.id ? state.tplAuditResult : null;
          return `
        <div class="card">
          <div class="card-head-row" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title">All-7 Human-Double-Marking Template Audit</h2>
              <p class="card-sub">Paste any draft for the 7 Post-Aug-2025 human-reviewed tasks (DI, RL, SWT, Essay, SST, SGD, RTS) to see Template % vs. Original % and get a 1-click natural rewrite.</p>
            </div>
            <span class="chip chip-blue">${esc(activeMeta.partLabel)}</span>
          </div>

          <div class="segmented filter-row" role="group" aria-label="Choose human-double-marked PTE task" style="margin-bottom:12px;">
            ${auditTasks
              .map((t) => `<button type="button" class="seg-btn ${t.id === activeMeta.id ? "active" : ""}" aria-pressed="${t.id === activeMeta.id}" data-tpl-task="${esc(t.id)}">${esc(t.shortLabel)}</button>`)
              .join("")}
          </div>

          <div class="coach-callout" style="margin-bottom:10px;font-size:12.5px;">
            <strong>${esc(activeMeta.label)} Rule:</strong> ${esc(activeMeta.humanRule)}
          </div>

          <textarea id="tplAuditInput" class="input-area" rows="4" placeholder="Paste your ${esc(activeMeta.label)} response or load a risky template sample below…">${esc(state.tplAuditText)}</textarea>
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnTplLoadRisky">Load Risky Template</button>
              <button type="button" class="btn btn-sm btn-soft" id="btnTplLoadNatural">Load Safe Example</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnTplAudit">Audit Safety</button>
              <button type="button" class="btn btn-sm btn-primary" id="btnTplRewrite">${icon("sparkle")}1-Click Natural Rewrite</button>
            </div>
          </div>

          ${
            res
              ? (() => {
                  const riskCls = res.riskLevel === "high" ? "chip-err" : res.riskLevel === "medium" ? "chip-warn" : "chip-ok";
                  return `
                <div class="coach-callout stack-sm" style="margin-top:14px;">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="chip ${riskCls}">Risk: ${res.riskLevel.toUpperCase()}</span>
                    <span style="font-size:12px;color:var(--muted);">${res.wordCount} words</span>
                  </div>
                  <div class="tpl-split-legend">
                    <span style="color:var(--emerald);">Original Content: ${res.originalPct}%</span>
                    <span style="color:var(--red);">Template Signal: ${res.templatePct}%</span>
                  </div>
                  <div class="tpl-split-bar" role="img" aria-label="${res.originalPct}% original content, ${res.templatePct}% template signal">
                    <div class="tpl-split-orig" style="width:${res.originalPct}%;"></div>
                    <div class="tpl-split-tpl" style="width:${res.templatePct}%;"></div>
                  </div>
                  <div style="font-size:13px;font-weight:600;color:var(--ink);">${esc(res.verdict)}</div>
                  ${
                    res.flaggedSpans?.length
                      ? `<div class="word-chips">${res.flaggedSpans.map((sp) => `<span class="chip chip-err">“${esc(sp)}”</span>`).join("")}</div>`
                      : `<div style="font-size:12.5px;color:var(--emerald);">✓ Zero memorized template spans detected.</div>`
                  }
                  ${
                    res.naturalRewrite
                      ? `
                    <div class="tpl-rewrite-box">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                        <strong style="color:var(--emerald);font-size:12px;">Natural Flexible-Frame Rewrite (${res.rewriteSource === "live" ? "Live AI" : "Coach Frame"})</strong>
                        <button type="button" class="btn btn-sm btn-ghost" id="btnTplUseRewrite">Use in editor</button>
                      </div>
                      <div>${esc(res.naturalRewrite)}</div>
                    </div>`
                      : ""
                  }
                </div>`;
                })()
              : ""
          }
        </div>`;
        })()}
      </div>
    `;

    document.getElementById("fwLessonSel").onchange = (e) => { state.fwIdx = Number(e.target.value); renderLearn(); };
    document.getElementById("sgdLessonSel").onchange = (e) => {
      state.sgdLessonIdx = Number(e.target.value);
      state.fwTryText = "";
      state.fwTryResult = null;
      renderLearn();
    };
    document.getElementById("btnFwBad").onclick = () => { state.fwMode = "bad"; renderLearn(); };
    document.getElementById("btnFwGood").onclick = () => { state.fwMode = "good"; renderLearn(); };
    const sgdAudioBtn = document.getElementById("btnSgdAudio");
    sgdAudioBtn.onclick = () => {
      if (sgdAudioBtn.dataset.playing === "1") { stopAllPlayback(); sgdAudioBtn.dataset.playing = ""; sgdAudioBtn.innerHTML = `${icon("play")}Play discussion`; return; }
      sgdAudioBtn.dataset.playing = "1";
      sgdAudioBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Generating audio…';
      const SGD_STATIC_WAV = { "sgd-lab-1": "item-sgd-2" };
      playStimulusAudio({
        itemId: SGD_STATIC_WAV[sgd.id],
        text: sgd.speakers.map((s) => `${s.name} says: ${s.line}`).join(" "),
        accent: "en-AU",
        rate: 1.0,
        onLoading: (msg) => { if (sgdAudioBtn.dataset.playing === "1") sgdAudioBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(msg || "Generating audio…")}`; },
        onStart: () => { if (sgdAudioBtn.dataset.playing === "1") sgdAudioBtn.innerHTML = `${icon("stop")}Stop`; },
        onEnd: () => { sgdAudioBtn.dataset.playing = ""; sgdAudioBtn.innerHTML = `${icon("play")}Play discussion`; }
      });
    };
    document.getElementById("btnSgdFill").onclick = () => {
      sgd.speakers.forEach((sp, i) => {
        const el = document.getElementById(`learnSgdCol${i}`);
        if (el) el.value = sp.sampleNote;
      });
    };
    document.querySelectorAll("[data-rts-idx]").forEach((b) => {
      b.onclick = () => { state.rtsRegIdx = Number(b.dataset.rtsIdx); renderLearn(); };
    });
    document.querySelectorAll("[data-fw-kind]").forEach((b) => {
      b.onclick = () => { state.fwTryKind = b.dataset.fwKind; state.fwTryText = ""; state.fwTryResult = null; renderLearn(); };
    });
    const fwArea = document.getElementById("fwTryArea");
    if (fwArea) fwArea.oninput = (e) => { state.fwTryText = e.target.value; };
    document.getElementById("btnFwLoadTrap").onclick = () => {
      state.fwTryText = state.fwTryKind === "sgd" ? cat.frameworks[0].templateTrap.text : cat.frameworks[1].templateTrap.text;
      renderLearn();
    };
    document.getElementById("btnFwLoadClean").onclick = () => {
      state.fwTryText = state.fwTryKind === "sgd" ? sgd.modelSummary : rts.naturalOpener;
      renderLearn();
    };
    const fwScanBtn = document.getElementById("btnFwScan");
    fwScanBtn.onclick = () => {
      const text = (state.fwTryText || "").trim() || (state.fwTryKind === "sgd" ? sgd.modelSummary : rts.naturalOpener);
      state.fwTryText = text;
      return withBusy(fwScanBtn, "Scanning…", async () => {
        try {
          state.fwTryResult = await api("/api/learn/framework-check", {
            learnerId: LEARNER_ID,
            kind: state.fwTryKind,
            sgdLessonId: sgd.id,
            rtsRegIdx: state.rtsRegIdx,
            transcript: text
          });
          await refreshDashboard();
          renderLearn();
        } catch (err) {
          toast(`Couldn't scan response: ${err.message}`, "err");
        }
      });
    };

    // Wire Wave 3 All-7 Human-Double-Marking Template Audit
    const auditTasks = cat.templateAuditTasks || [];
    if (auditTasks.length) {
      const activeMeta = auditTasks.find((t) => t.id === state.tplAuditTask) || auditTasks[0];
      document.querySelectorAll("[data-tpl-task]").forEach((b) => {
        b.onclick = () => {
          state.tplAuditTask = b.dataset.tplTask;
          state.tplAuditText = "";
          state.tplAuditResult = null;
          renderLearn();
        };
      });
      const tplTa = document.getElementById("tplAuditInput");
      if (tplTa) tplTa.oninput = (e) => { state.tplAuditText = e.target.value; };
      const loadRiskyBtn = document.getElementById("btnTplLoadRisky");
      if (loadRiskyBtn) loadRiskyBtn.onclick = () => { state.tplAuditText = activeMeta.riskySample; state.tplAuditResult = null; renderLearn(); };
      const loadSafeBtn = document.getElementById("btnTplLoadNatural");
      if (loadSafeBtn) loadSafeBtn.onclick = () => { state.tplAuditText = activeMeta.naturalExample; state.tplAuditResult = null; renderLearn(); };
      const runAudit = (btn, rewrite) => {
        const txt = (tplTa ? tplTa.value : state.tplAuditText || "").trim();
        if (!txt) { toast("Paste a draft or load a sample first", "info"); if (tplTa) tplTa.focus(); return; }
        state.tplAuditText = txt;
        return withBusy(btn, rewrite ? "Rewriting…" : "Auditing…", async () => {
          try {
            state.tplAuditResult = await api("/api/learn/template-audit", {
              taskType: activeMeta.id,
              text: txt,
              rewrite
            });
            renderLearn();
          } catch (err) {
            toast(`Audit failed: ${err.message}`, "err");
          }
        });
      };
      const auditBtn = document.getElementById("btnTplAudit");
      if (auditBtn) auditBtn.onclick = () => runAudit(auditBtn, false);
      const rewriteBtn = document.getElementById("btnTplRewrite");
      if (rewriteBtn) rewriteBtn.onclick = () => runAudit(rewriteBtn, true);
      const useRewriteBtn = document.getElementById("btnTplUseRewrite");
      if (useRewriteBtn && state.tplAuditResult?.naturalRewrite) {
        useRewriteBtn.onclick = () => {
          state.tplAuditText = state.tplAuditResult.naturalRewrite;
          toast("Loaded natural rewrite into editor — click Audit Safety to verify!", "ok");
          renderLearn();
        };
      }
    }
  }

  function renderStudioListeningWriting(container, cat) {
    const drill = cat.wfdDrills[state.wfdDrillIdx] || cat.wfdDrills[0];
    const sst = cat.sstCompression[state.sstLessonIdx] || cat.sstCompression[0];

    let diffHtml = `<div style="font-size:12px;color:var(--muted);">Listen to the sentence, type exactly what you hear, and click Check Sequence &amp; Spelling.</div>`;
    if (state.wfdLastResult && state.wfdLastResult.drill.id === drill.id) {
      const r = state.wfdLastResult.result;
      const pills = r.sequence
        .map((tok) => {
          if (tok.status === "matched") return `<span class="chip chip-ok">${esc(tok.word)}</span>`;
          if (tok.status === "spelling_near_miss") return `<span class="chip chip-warn">${esc(tok.submitted)} → ${esc(tok.word)}</span>`;
          if (tok.status === "missed") return `<span class="chip chip-err">[missed: ${esc(tok.word)}]</span>`;
          return `<span class="chip chip-blue">+${esc(tok.word)}</span>`;
        })
        .join("");
      diffHtml = `
        <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Instant Word-by-Word Sequence Diff</div>
        <div class="word-chips">${pills}</div>
        <div style="font-size:13px;font-weight:600;color:var(--ink);">
          ${r.score} / ${r.maxScore} words · ${r.spellingNearMisses.length} spelling near-miss${r.spellingNearMisses.length === 1 ? "" : "es"}
        </div>
      `;
    }

    // SST Safe-Zone calculation
    const sstWords = (state.sstText.trim().match(/\S+/g) || []).length;
    const sstMarkerPct = Math.max(4, Math.min(96, Math.round(((sstWords - 20) / 95) * 100)));
    const sstStatusText =
      sstWords < 40 || sstWords > 100
        ? `${sstWords} words — ZERO-OUT RISK (<40 or >100)`
        : sstWords >= 50 && sstWords <= 70
          ? `${sstWords} words — Safe 2/2 Form Zone`
          : `${sstWords} words — Partial 1/2 Form (aim 50–70w)`;
    const sstStatusColor = sstWords < 40 || sstWords > 100 ? "var(--red)" : sstWords >= 50 && sstWords <= 70 ? "var(--emerald)" : "var(--amber)";

    container.innerHTML = `
      <div class="grid-2">
        <!-- Left: Write from Dictation Multi-Accent Trainer -->
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;min-width:0;">
            <h2 class="card-title">Write from Dictation · Multi-Accent Trainer</h2>
            <select class="select-pill" id="wfdDrillSel">
              ${cat.wfdDrills.map((d, i) => `<option value="${i}" ${i === state.wfdDrillIdx ? "selected" : ""}>Drill ${i + 1}: ${esc(d.title)}</option>`).join("")}
            </select>
          </div>

          <div class="studio-toolbar">
            <div class="toolbar-group">
              <select class="select-pill" id="wfdAccentSel">
                <option value="en-AU" ${state.wfdAccent === "en-AU" ? "selected" : ""}>Australian Accent</option>
                <option value="en-GB" ${state.wfdAccent === "en-GB" ? "selected" : ""}>British Accent</option>
                <option value="en-US" ${state.wfdAccent === "en-US" ? "selected" : ""}>North American</option>
                <option value="en-IN" ${state.wfdAccent === "en-IN" ? "selected" : ""}>South Asian Academic</option>
              </select>
              <div class="segmented" role="group" aria-label="Dictation playback speed">
                ${[0.85, 1.0, 1.15].map((sp) => `<button type="button" class="seg-btn ${state.wfdSpeed === sp ? "active" : ""}" aria-pressed="${state.wfdSpeed === sp}" data-wfd-speed="${sp}">${sp}x</button>`).join("")}
              </div>
              <button type="button" class="btn btn-sm btn-secondary loop-toggle ${state.wfdLoop ? "active" : ""}" id="btnWfdLoop" aria-pressed="${state.wfdLoop}">↻ Loop${state.wfdLoop ? " On" : ""}</button>
            </div>
            ${audioPlayerHtml({ id: "btnWfdPlay", label: "Play the sentence" })}
          </div>

          <textarea id="wfdStudioTextarea" class="input-area" rows="3" spellcheck="false" autocomplete="off" placeholder="Type the exact sentence you hear…" aria-label="Your dictation">${esc(state.wfdDraft !== null ? state.wfdDraft : "")}</textarea>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:12px 0 16px;">
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnWfdClear">Clear</button>
              <button type="button" class="btn btn-sm btn-soft" id="btnWfdSample">See a sample answer</button>
            </div>
            <button type="button" class="btn btn-primary" id="btnWfdCheck">Check Sequence &amp; Spelling</button>
          </div>

          <div class="coach-callout">${diffHtml}</div>
        </div>

        <!-- Right: Summarize Spoken Text 50-70w Compression -->
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;min-width:0;">
            <h2 class="card-title" style="margin:0;">Summarize Spoken Text · 50–70w Compression</h2>
            <div style="display:flex;gap:6px;flex-wrap:wrap;min-width:0;max-width:100%;width:100%;">
              <select class="select-pill" id="sstLessonSel" aria-label="Choose SST lecture" style="flex:1 1 200px;max-width:100%;">
                ${cat.sstCompression.map((l, i) => `<option value="${i}" ${i === state.sstLessonIdx ? "selected" : ""}>Lecture ${i + 1}: ${esc(l.title)}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-sm btn-secondary" id="btnSstAudio">${icon("play")}Play lecture</button>
            </div>
          </div>
          <div class="segmented" style="margin-bottom:14px;">
            <button type="button" class="seg-btn ${state.sstStep === 1 ? "active" : ""}" data-sst-step="1">1. Notes</button>
            <button type="button" class="seg-btn ${state.sstStep === 2 ? "active" : ""}" data-sst-step="2">2. Draft</button>
            <button type="button" class="seg-btn ${state.sstStep === 3 ? "active" : ""}" data-sst-step="3">3. 58-Word Safe</button>
          </div>

          <textarea id="sstStudioTextarea" class="input-area" rows="5" spellcheck="false" style="font-size:14px;">${esc(state.sstText)}</textarea>

          <div style="margin-top:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:700;">
              <span>Word Count Safe-Zone</span>
              <span id="sstStudioStatus" style="color:${sstStatusColor};">${sstStatusText}</span>
            </div>
            <div class="safe-zone-track">
              <div class="safe-zone-band"></div>
              <div class="safe-zone-marker" id="sstSafeMarker" style="left:${sstMarkerPct}%"></div>
            </div>
            <div class="safe-zone-labels">
              <span>40 (zero-out edge)</span>
              <strong style="color:var(--emerald);">50–70 words (2/2 Form)</strong>
              <span>100 (zero-out edge)</span>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;margin-top:12px;">
            <button type="button" class="btn btn-sm btn-primary" id="btnSstCheckPoints">Check Gate &amp; Key Points</button>
          </div>

          ${
            state.sstLabResult
              ? `
            <div class="coach-callout" style="margin-top:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:700;">
                <span>Lecture Key-Point Coverage</span>
                <span class="chip ${state.sstLabResult.coveredCount >= 4 ? "chip-ok" : "chip-warn"}">${state.sstLabResult.coveredCount} / ${state.sstLabResult.totalKeyPoints} covered</span>
              </div>
              <div class="kp-grid">
                ${state.sstLabResult.keyPoints
                  .map((kp) => `<div class="kp-pill ${kp.hit ? "hit" : ""}">${kp.hit ? "✓" : "○"} ${esc(kp.label)}</div>`)
                  .join("")}
              </div>
            </div>
          `
              : ""
          }
        </div>
      </div>
    `;

    document.getElementById("wfdDrillSel").onchange = (e) => {
      state.wfdDrillIdx = Number(e.target.value);
      state.wfdDraft = null;
      state.wfdLastResult = null;
      renderLearn();
    };
    document.getElementById("sstLessonSel").onchange = (e) => {
      state.sstLessonIdx = Number(e.target.value);
      const nextSst = cat.sstCompression[state.sstLessonIdx] || cat.sstCompression[0];
      state.sstStep = 3;
      state.sstText = nextSst.step3SafeSummary;
      state.sstLabResult = null;
      renderLearn();
    };
    document.getElementById("wfdAccentSel").onchange = (e) => { state.wfdAccent = e.target.value; };
    document.querySelectorAll("[data-wfd-speed]").forEach((b) => {
      b.onclick = () => { state.wfdSpeed = Number(b.dataset.wfdSpeed); stopAllPlayback(); renderLearn(); };
    });
    const wfdLoopBtn = document.getElementById("btnWfdLoop");
    if (wfdLoopBtn) wfdLoopBtn.onclick = () => { state.wfdLoop = !state.wfdLoop; if (!state.wfdLoop) stopAllPlayback(); renderLearn(); };
    const WFD_STATIC_WAV = { "wfd-d1": "item-wfd-1", "wfd-d2": "item-wfd-2", "wfd-d3": "item-wfd-3", "wfd-d4": "item-wfd-4" };
    wirePracticePlayer("btnWfdPlay", () => ({ itemId: WFD_STATIC_WAV[drill.id], text: drill.sentence, accent: state.wfdAccent, rate: state.wfdSpeed, loop: state.wfdLoop }));
    document.getElementById("wfdStudioTextarea").oninput = (e) => { state.wfdDraft = e.target.value; };
    document.getElementById("btnWfdClear").onclick = () => { state.wfdDraft = ""; state.wfdLastResult = null; renderLearn(); };
    document.getElementById("btnWfdSample").onclick = () => { state.wfdDraft = drill.sampleStudentAttempt; renderLearn(); };
    const wfdCheckBtn = document.getElementById("btnWfdCheck");
    wfdCheckBtn.onclick = () => {
      const txt = document.getElementById("wfdStudioTextarea").value;
      state.wfdDraft = txt;
      if (!txt.trim()) { toast("Play the sentence and type what you hear first", "info"); document.getElementById("wfdStudioTextarea").focus(); return; }
      return withBusy(wfdCheckBtn, "Checking…", async () => {
        try {
          state.wfdLastResult = await api("/api/learn/wfd-check", { learnerId: LEARNER_ID, drillId: drill.id, responseText: txt });
          refreshDashboard().catch(() => {});
          renderLearn();
        } catch (err) { toast(`Couldn't check: ${err.message}`, "err"); }
      });
    };
    const sstAudioBtn = document.getElementById("btnSstAudio");
    sstAudioBtn.onclick = () => {
      if (sstAudioBtn.dataset.playing === "1") { stopAllPlayback(); sstAudioBtn.dataset.playing = ""; sstAudioBtn.innerHTML = `${icon("play")}Play lecture`; return; }
      sstAudioBtn.dataset.playing = "1";
      sstAudioBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Generating audio…';
      const SST_STATIC_WAV = { "sst-l1": "item-sst-2" };
      playStimulusAudio({
        itemId: SST_STATIC_WAV[sst.id],
        text: sst.audioScript,
        accent: state.wfdAccent,
        rate: 1.0,
        onLoading: (msg) => { if (sstAudioBtn.dataset.playing === "1") sstAudioBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(msg || "Generating audio…")}`; },
        onStart: () => { if (sstAudioBtn.dataset.playing === "1") sstAudioBtn.innerHTML = `${icon("stop")}Stop`; },
        onEnd: () => { sstAudioBtn.dataset.playing = ""; sstAudioBtn.innerHTML = `${icon("play")}Play lecture`; }
      });
    };
    const sstCheckBtn = document.getElementById("btnSstCheckPoints");
    sstCheckBtn.onclick = () => withBusy(sstCheckBtn, "Checking…", async () => {
      try {
        state.sstLabResult = await api("/api/learn/sst-check", { text: state.sstText, lessonId: sst.id });
        renderLearn();
      } catch (err) {
        toast(`Couldn't check summary: ${err.message}`, "err");
      }
    });
    document.querySelectorAll("[data-sst-step]").forEach((b) => {
      b.onclick = () => {
        state.sstStep = Number(b.dataset.sstStep);
        state.sstText = state.sstStep === 1 ? sst.step1Notes : state.sstStep === 2 ? sst.step2Draft : sst.step3SafeSummary;
        state.sstLabResult = null;
        renderLearn();
      };
    });
    document.getElementById("sstStudioTextarea").oninput = (e) => {
      state.sstText = e.target.value;
      const wc = (state.sstText.trim().match(/\S+/g) || []).length;
      const pct = Math.max(4, Math.min(96, Math.round(((wc - 20) / 95) * 100)));
      const el = document.getElementById("sstStudioStatus");
      el.textContent = wc < 40 || wc > 100 ? `${wc} words — ZERO-OUT RISK (<40 or >100)` : wc >= 50 && wc <= 70 ? `${wc} words — Safe 2/2 Form Zone` : `${wc} words — Partial 1/2 Form (aim 50–70w)`;
      el.style.color = wc < 40 || wc > 100 ? "var(--red)" : wc >= 50 && wc <= 70 ? "var(--emerald)" : "var(--amber)";
      document.getElementById("sstSafeMarker").style.left = `${pct}%`;
    };
  }

  function renderStudioReadingWriting(container, cat) {
    const fib = cat.fibCollocations[state.fibLessonIdx] || cat.fibCollocations[0];
    const rop = cat.reorderCohesion[state.ropLessonIdx] || cat.reorderCohesion[0];
    const swt = cat.swtBuilders[state.swtLessonIdx] || cat.swtBuilders[0];
    const activeBlank = fib.blanks[state.fibSelectedBlank] || fib.blanks[0];
    const activeChosen = state.fibAnswers[`${fib.id}:${activeBlank.index}`] || "";

    const passageHtml = esc(fib.template).replace(/___(\d+)___/g, (_m, idxStr) => {
      const idx = Number(idxStr);
      const b = fib.blanks[idx];
      const chosen = state.fibAnswers[`${fib.id}:${idx}`] || "";
      const activeCls = idx === state.fibSelectedBlank ? "chip-active" : "";
      const colorCls = !chosen ? "chip-blue" : chosen === b.correct ? "chip-ok" : "chip-err";
      return `<button type="button" class="chip ${colorCls} ${activeCls}" data-fib-blank="${idx}" style="margin:0 4px;">${idx + 1}. ${chosen ? esc(chosen) : "Choose…"} ▾</button>`;
    });

    container.innerHTML = `
      <div class="stack">
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <h2 class="card-title">Reading &amp; Writing FIB · Collocation Explorer</h2>
              <p class="card-sub">Tap a blank and choose the word that fits best, then inspect why the collocation works.</p>
            </div>
            <select class="select-pill" id="fibLessonSel">
              ${cat.fibCollocations.map((f, i) => `<option value="${i}" ${i === state.fibLessonIdx ? "selected" : ""}>${esc(f.title)}</option>`).join("")}
            </select>
          </div>

          <div style="font-size:16px;line-height:1.85;padding:12px 14px;background:var(--fill);border-radius:12px;margin-bottom:14px;">
            ${passageHtml}
          </div>

          <div class="coach-callout stack-sm">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
              <strong>Blank #${activeBlank.index + 1} · Pick the best word:</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${seededShuffle(activeBlank.options, `${fib.id}:${activeBlank.index}`)
                  .map((opt) => {
                    const sel = activeChosen === opt;
                    return `<button type="button" class="btn btn-sm ${sel ? "btn-primary" : "btn-secondary"}" data-fib-pick="${esc(opt)}">${esc(opt)}</button>`;
                  })
                  .join("")}
              </div>
            </div>
            ${
              activeChosen
                ? `<div><strong style="color:var(--emerald);">${activeChosen === activeBlank.correct ? "✓ Correct — " : ""}Why "${esc(activeBlank.correct)}" fits:</strong> ${esc(activeBlank.whyRight)}</div>
                   <div style="color:var(--muted);"><strong style="color:var(--red);">Why distractors fail:</strong> ${esc(activeBlank.whyDistractorsFail)}</div>`
                : `<div style="color:var(--muted);">Choose an option above to check your answer and see the collocation explanation.</div>`
            }
          </div>
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <div>
                <h3 class="card-title">${esc(rop.title)}</h3>
                <p class="card-sub">Scored by correct adjacent pairs. Follow pronoun &amp; cause links.</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;max-width:100%;">
                <select class="select-pill" id="ropLessonSel" aria-label="Choose Reorder chain">
                  ${cat.reorderCohesion.map((l, i) => `<option value="${i}" ${i === state.ropLessonIdx ? "selected" : ""}>Chain ${i + 1}: ${esc(l.title.split("·")[0].trim())}</option>`).join("")}
                </select>
                <div class="segmented">
                  <button type="button" class="seg-btn ${!state.ropPracticeMode ? "active" : ""}" id="btnRopStudy">Study Chain</button>
                  <button type="button" class="seg-btn ${state.ropPracticeMode ? "active" : ""}" id="btnRopPractice">Practice Shuffle</button>
                </div>
              </div>
            </div>
            ${
              !state.ropPracticeMode
                ? `
              <div class="stack-sm">
                ${rop.orderedBoxes
                  .map(
                    (box, idx) => `
                  <div class="coach-callout">
                    <div style="font-size:11px;font-weight:700;color:var(--blue);text-transform:uppercase;">Step ${idx + 1} · ${esc(box.role)}</div>
                    <div style="margin-top:4px;">${esc(box.text)}</div>
                  </div>
                  ${box.linkToNext ? `<div style="text-align:center;font-size:12px;font-weight:600;color:var(--emerald);">↓ ${esc(box.linkToNext)}</div>` : ""}
                `
                  )
                  .join("")}
              </div>
            `
                : (() => {
                    const order = state.ropOrder || ["C", "A", "D", "B"];
                    const byId = Object.fromEntries(rop.orderedBoxes.map((b) => [b.id, b]));
                    const checks = state.ropCheckResult?.pairChecks || [];
                    return `
                  <div class="stack-sm" id="studioRopList">
                    ${order
                      .map((pid, idx) => {
                        const box = byId[pid];
                        const pair = checks[idx];
                        return `
                        <div class="reorder-card" draggable="true" data-studio-rop-idx="${idx}">
                          <div style="display:flex;align-items:flex-start;gap:6px;font-size:13px;">
                            <span class="reorder-grip" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
                            <span class="reorder-pos" style="display:inline-flex;flex-shrink:0;" aria-hidden="true">${idx + 1}</span>
                            <span>${esc(box?.text || "")}</span>
                          </div>
                          <div style="display:flex;gap:4px;flex-shrink:0;">
                            <button type="button" class="btn btn-sm btn-secondary" data-studio-rop-up="${idx}" aria-label="Move paragraph ${idx + 1} up" ${idx === 0 ? "disabled" : ""}>↑</button>
                            <button type="button" class="btn btn-sm btn-secondary" data-studio-rop-down="${idx}" aria-label="Move paragraph ${idx + 1} down" ${idx === order.length - 1 ? "disabled" : ""}>↓</button>
                          </div>
                        </div>
                        ${
                          pair
                            ? `<div style="text-align:center;"><span class="pair-badge ${pair.correct ? "ok" : "bad"}">${pair.correct ? "✓ +1" : "✕ 0"} Link ${idx + 1} → ${idx + 2}: ${esc(pair.explanation)}</span></div>`
                            : ""
                        }
                      `;
                      })
                      .join("")}
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
                      <span style="font-size:12px;font-weight:700;color:var(--ink);">
                        ${state.ropCheckResult ? `Adjacent Pairs Score: ${state.ropCheckResult.result.score} / ${state.ropCheckResult.result.maxScore}` : "Drag paragraphs (or tap ↑ / ↓) into logical order."}
                      </span>
                      <button type="button" class="btn btn-primary btn-sm" id="btnRopCheck">Check Adjacent Pairs</button>
                    </div>
                  </div>
                `;
                  })()
            }
          </div>

          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <div>
                <h3 class="card-title">SWT Single-Sentence Gate</h3>
                <p class="card-sub">Strictly 1 sentence · 5–75 words · Ending full stop</p>
              </div>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:100%;">
                <select class="select-pill" id="swtLessonSel" aria-label="Choose SWT passage">
                  ${cat.swtBuilders.map((l, i) => `<option value="${i}" ${i === state.swtLessonIdx ? "selected" : ""}>Passage ${i + 1}: ${esc(l.title)}</option>`).join("")}
                </select>
                <span class="chip chip-ok" id="swtGatePill">PASS</span>
              </div>
            </div>
            <p style="font-size:13px;color:var(--muted);background:var(--fill);padding:10px 12px;border-radius:10px;margin:0 0 12px;">${esc(swt.passage)}</p>
            ${editorToolbarHtml("swtStudioToolbar", writingZoneInfo("summarize_written_text", state.swtText))}
            <textarea id="swtStudioTextarea" class="input-area" rows="4" spellcheck="false" style="font-size:14px;">${esc(state.swtText)}</textarea>
            <div id="swtGateMsg" style="font-size:12px;margin-top:10px;color:var(--muted);"></div>
          </div>
        </div>

        <!-- Write Essay (200-300w) Builder Studio -->
        ${(() => {
          const essayLabs = cat.essayBuilders || [];
          if (!essayLabs.length) return "";
          const es = essayLabs[state.essayLabIdx] || essayLabs[0];
          const esRes = state.essayResult && state.essayResult.labId === es.id ? state.essayResult : null;
          const esZone = writingZoneInfo("write_essay", state.essayText);
          const outlineCards = es.outline
            ? [
                { label: "1. Introduction", targetWords: "35–45w", guidance: es.outline.intro || "" },
                { label: "2. Body Paragraph 1", targetWords: "70–85w", guidance: es.outline.body1 || "" },
                { label: "3. Body Paragraph 2", targetWords: "70–85w", guidance: es.outline.body2 || "" },
                { label: "4. Conclusion", targetWords: "35–45w", guidance: es.outline.conclusion || "" }
              ]
            : [];
          return `
        <div class="card">
          <div class="card-head-row" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">Write Essay Studio · 200–300w Builder</h2>
              <p class="card-sub">Post-Aug-2025 human double-marked: 4 focused paragraphs, 200–300 words, zero boilerplate templates.</p>
            </div>
            <select class="select-pill" id="essayLabSel" aria-label="Choose Essay topic">
              ${essayLabs.map((l, i) => `<option value="${i}" ${i === state.essayLabIdx ? "selected" : ""}>Topic ${i + 1}: ${esc(l.title)}</option>`).join("")}
            </select>
          </div>

          <div class="coach-callout" style="margin-bottom:12px;">
            <strong>Prompt:</strong> ${esc(es.prompt)}
          </div>

          <div class="essay-outline-grid">
            ${outlineCards.map((o) => `
              <div class="essay-outline-card">
                <strong>${esc(o.label)} (${esc(o.targetWords)})</strong>
                <div style="color:var(--ink);">${esc(o.guidance)}</div>
              </div>
            `).join("")}
          </div>

          ${editorToolbarHtml("essayStudioToolbar", esZone)}
          <textarea id="essayStudioTextarea" class="input-area" rows="8" spellcheck="false" placeholder="Write your 4-paragraph, 200–300 word essay here…">${esc(state.essayText)}</textarea>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnEssayTrap">Test Risky Template</button>
              <button type="button" class="btn btn-sm btn-soft" id="btnEssayModel">Load 230w Band-79 Model</button>
              <button type="button" class="btn btn-sm btn-ghost" id="btnEssayClear">Clear</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnEssayCheck">Check Form, Ideas &amp; Safety</button>
          </div>

          ${
            esRes
              ? (() => {
                  const risk = esRes.templateDetection?.templateRisk || "low";
                  const riskCls = risk === "high" ? "chip-err" : risk === "medium" ? "chip-warn" : "chip-ok";
                  const formCls = esRes.formZone === "safe" ? "chip-ok" : esRes.formZone === "partial" ? "chip-warn" : "chip-err";
                  return `
                <div class="coach-callout stack-sm" style="margin-top:12px;">
                  <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                    <span class="chip ${formCls}">${esRes.wordCount} words · ${esRes.formZone === "safe" ? "2/2 Form" : esRes.formZone === "partial" ? "1/2 Form" : "0/2 Zero-Out"}</span>
                    <span class="chip ${esRes.paragraphCount >= 3 ? "chip-ok" : "chip-warn"}">${esRes.paragraphCount} paragraphs</span>
                    <span class="chip ${riskCls}">Template Risk: ${risk.toUpperCase()}</span>
                    <span class="chip chip-blue">Concepts: ${esRes.coveredCount}/${esRes.totalConcepts}</span>
                  </div>
                  <div class="kp-grid">
                    ${esRes.conceptChecks.map((c) => `<div class="kp-pill ${c.hit ? "hit" : ""}">${c.hit ? "✓" : "○"} ${esc(c.label)}</div>`).join("")}
                  </div>
                  <ul style="margin:4px 0 0 18px;padding:0;font-size:12.5px;">
                    ${(esRes.feedback || []).map((f) => `<li>${esc(f)}</li>`).join("")}
                  </ul>
                </div>`;
                })()
              : ""
          }
        </div>`;
        })()}
      </div>
    `;

    document.getElementById("fibLessonSel").onchange = (e) => { state.fibLessonIdx = Number(e.target.value); state.fibSelectedBlank = 0; renderLearn(); };
    document.getElementById("ropLessonSel").onchange = (e) => {
      state.ropLessonIdx = Number(e.target.value);
      state.ropOrder = ["C", "A", "D", "B"];
      state.ropCheckResult = null;
      renderLearn();
    };
    document.getElementById("swtLessonSel").onchange = (e) => {
      state.swtLessonIdx = Number(e.target.value);
      const nextSwt = cat.swtBuilders[state.swtLessonIdx] || cat.swtBuilders[0];
      state.swtText = nextSwt.starterSentence;
      renderLearn();
    };
    document.querySelectorAll("[data-fib-blank]").forEach((b) => {
      b.onclick = () => { state.fibSelectedBlank = Number(b.dataset.fibBlank); renderLearn(); };
    });
    document.querySelectorAll("[data-fib-pick]").forEach((b) => {
      b.onclick = () => { state.fibAnswers[`${fib.id}:${activeBlank.index}`] = b.dataset.fibPick; renderLearn(); };
    });
    document.getElementById("btnRopStudy").onclick = () => { state.ropPracticeMode = false; renderLearn(); };
    document.getElementById("btnRopPractice").onclick = () => {
      state.ropPracticeMode = true;
      if (!state.ropOrder) state.ropOrder = ["C", "A", "D", "B"];
      state.ropCheckResult = null;
      renderLearn();
    };
    const moveStudioRop = (from, to) => {
      const arr = [...(state.ropOrder || ["C", "A", "D", "B"])];
      if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
      const [moved] = arr.splice(from, 1);
      arr.splice(to, 0, moved);
      state.ropOrder = arr;
      state.ropCheckResult = null;
      renderLearn();
    };
    document.querySelectorAll("[data-studio-rop-up]").forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.studioRopUp); moveStudioRop(i, i - 1); };
    });
    document.querySelectorAll("[data-studio-rop-down]").forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.studioRopDown); moveStudioRop(i, i + 1); };
    });
    // HTML5 drag-and-drop for Practice Shuffle ROP cards
    let dragStudioIdx = null;
    document.querySelectorAll("[data-studio-rop-idx]").forEach((card) => {
      const idx = Number(card.dataset.studioRopIdx);
      card.ondragstart = (ev) => {
        dragStudioIdx = idx;
        card.classList.add("dragging");
        if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", String(idx)); }
      };
      card.ondragend = () => { card.classList.remove("dragging"); dragStudioIdx = null; };
      card.ondragover = (ev) => { ev.preventDefault(); card.classList.add("drag-over"); };
      card.ondragleave = () => card.classList.remove("drag-over");
      card.ondrop = (ev) => {
        ev.preventDefault();
        card.classList.remove("drag-over");
        const from = dragStudioIdx !== null ? dragStudioIdx : Number(ev.dataTransfer?.getData("text/plain"));
        if (Number.isInteger(from) && from !== idx) moveStudioRop(from, idx);
      };
    });

    const ropCheckBtn = document.getElementById("btnRopCheck");
    if (ropCheckBtn) {
      ropCheckBtn.onclick = () => withBusy(ropCheckBtn, "Checking…", async () => {
        try {
          state.ropCheckResult = await api("/api/learn/reorder-check", {
            lessonId: rop.id,
            order: state.ropOrder || ["C", "A", "D", "B"]
          });
          renderLearn();
        } catch (err) {
          toast(`Couldn't check order: ${err.message}`, "err");
        }
      });
    }

    const swtArea = document.getElementById("swtStudioTextarea");
    let swtDebounce = null;
    const runSwtCheck = async () => {
      const currentText = swtArea.value;
      state.swtText = currentText;
      try {
        const { formGate } = await api("/api/learn/swt-check", { text: currentText });
        const pill = document.getElementById("swtGatePill");
        const msg = document.getElementById("swtGateMsg");
        if (!pill || !msg) return;
        pill.textContent = formGate.passed ? "PASS · 1/1 Form" : "ZERO-OUT RISK";
        pill.className = `chip ${formGate.passed ? "chip-ok" : "chip-err"}`;
        msg.textContent = formGate.passed
          ? `${formGate.wordCount} words · 1 sentence — passes strict PTE Academic SWT form gate.`
          : formGate.reasons.join(" ");
      } catch {}
    };
    swtArea.oninput = () => {
      state.swtText = swtArea.value;
      clearTimeout(swtDebounce);
      swtDebounce = setTimeout(runSwtCheck, 350);
    };
    wireEditorToolbar("swtStudioToolbar", "swtStudioTextarea", "summarize_written_text", (val) => {
      state.swtText = val;
      clearTimeout(swtDebounce);
      swtDebounce = setTimeout(runSwtCheck, 200);
    });
    runSwtCheck();

    // Wire Write Essay 200-300w Builder
    const essayLabs = cat.essayBuilders || [];
    if (essayLabs.length) {
      const es = essayLabs[state.essayLabIdx] || essayLabs[0];
      const esSel = document.getElementById("essayLabSel");
      if (esSel) {
        esSel.onchange = (e) => {
          state.essayLabIdx = Number(e.target.value);
          state.essayText = "";
          state.essayResult = null;
          renderLearn();
        };
      }
      const esTa = document.getElementById("essayStudioTextarea");
      if (esTa) esTa.oninput = (e) => { state.essayText = e.target.value; };
      wireEditorToolbar("essayStudioToolbar", "essayStudioTextarea", "write_essay", (val) => { state.essayText = val; });
      const trapBtn = document.getElementById("btnEssayTrap");
      if (trapBtn) trapBtn.onclick = () => { state.essayText = es.templateTrap; state.essayResult = null; renderLearn(); };
      const modelBtn = document.getElementById("btnEssayModel");
      if (modelBtn) modelBtn.onclick = () => { state.essayText = es.sampleBand79; state.essayResult = null; renderLearn(); };
      const clrBtn = document.getElementById("btnEssayClear");
      if (clrBtn) clrBtn.onclick = () => { state.essayText = ""; state.essayResult = null; renderLearn(); };
      const esCheckBtn = document.getElementById("btnEssayCheck");
      if (esCheckBtn) {
        esCheckBtn.onclick = () => {
          const txt = (esTa ? esTa.value : state.essayText || "").trim();
          if (!txt) { toast("Write or load a draft essay first", "info"); if (esTa) esTa.focus(); return; }
          state.essayText = txt;
          return withBusy(esCheckBtn, "Checking…", async () => {
            try {
              state.essayResult = await api("/api/learn/essay-check", {
                learnerId: LEARNER_ID,
                labId: es.id,
                text: txt
              });
              refreshDashboard().catch(() => {});
              renderLearn();
            } catch (err) {
              toast(`Couldn't check essay: ${err.message}`, "err");
            }
          });
        };
      }
    }
  }

  // ---------- VIEW 3: EXAMS HUB ----------
  function renderExamsHub() {
    const d = state.dashboard;
    if (!d) return;
    const realistic = (d.examPresets || []).find((p) => p.tier === "realistic");
    const quick = (d.examPresets || []).filter((p) => p.tier === "quick");
    const toneByIdx = ["teal", "red", "amber", "blue", "emerald"];
    const qTypes = d.questionTypes || [];
    const byPart = [
      { part: 1, short: "Part 1 · Speaking & Writing", title: "Part 1 · Speaking & Writing", items: qTypes.filter((q) => q.part === 1) },
      { part: 2, short: "Part 2 · Reading", title: "Part 2 · Reading", items: qTypes.filter((q) => q.part === 2) },
      { part: 3, short: "Part 3 · Listening", title: "Part 3 · Listening", items: qTypes.filter((q) => q.part === 3) }
    ];
    const activePartGrp = byPart.find((g) => g.part === state.customDrillPartTab) || byPart[0];
    const selectedLabels = qTypes
      .filter((q) => state.customDrillTypes.has(q.id))
      .map((q) => q.shortTitle);

    document.getElementById("examsHubContent").innerHTML = `
      <div class="stack">
        ${
          realistic
            ? `
          <div class="card featured-exam-card">
            <div class="card-head-row">
              <div>
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                  <span class="chip chip-blue">Full Test-Center Simulation</span>
                  <span class="chip chip-neutral">${realistic.estimatedMinutes} min · ${realistic.scoredItems} scored items + Intro</span>
                </div>
                <h2 style="margin:0 0 5px;font-size:21px;font-weight:750;letter-spacing:-0.02em;">${esc(realistic.title)}</h2>
                <p class="card-sub">${esc(realistic.subtitle)}</p>
              </div>
              <button type="button" class="btn btn-primary" id="btnStartRealisticFull">Run Mic Check &amp; Start →</button>
            </div>
            <div class="exam-parts-grid">
              <div class="exam-part-tile">
                <div class="exam-part-tile-kicker">Part 1</div>
                <div class="exam-part-tile-title">Speaking &amp; Writing</div>
                <div class="exam-part-tile-meta">Individual timers · Back locked · 7 human-reviewed</div>
              </div>
              <div class="exam-part-tile">
                <div class="exam-part-tile-kicker">Part 2</div>
                <div class="exam-part-tile-title">Reading</div>
                <div class="exam-part-tile-meta">Shared section clock · Back &amp; Next unlocked</div>
              </div>
              <div class="exam-part-tile">
                <div class="exam-part-tile-kicker">Part 3</div>
                <div class="exam-part-tile-title">Listening</div>
                <div class="exam-part-tile-meta">Single-play audio lock · Zero replay or scrub</div>
              </div>
            </div>
            <div class="timeline-strip">
              <span>${esc(realistic.partsSummary)}</span>
              <span style="font-size:12px;color:var(--muted);">Auto-saves after every item for safe resume</span>
            </div>
          </div>
        `
            : ""
        }

        <div>
          <h3 class="section-title" style="margin-top:4px;">Quick Timed Exams · Same Strictness, Shorter Time</h3>
          <div class="grid-equal-2">
            ${quick
              .map(
                (p, i) => `
              <button type="button" class="preset-card" data-preset-id="${esc(p.id)}">
                <div style="display:flex;gap:13px;align-items:flex-start;min-width:0;">
                  <div class="tile-icon tile-${toneByIdx[i % toneByIdx.length]}">
                    <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                  </div>
                  <div style="min-width:0;">
                    <div style="font-size:15px;font-weight:700;color:var(--ink);">${esc(p.title)}</div>
                    <div class="preset-meta-pills">
                      <span class="chip chip-neutral">${p.estimatedMinutes} min</span>
                      <span class="chip chip-neutral">${p.scoredItems} items</span>
                    </div>
                    <div style="font-size:12.5px;color:var(--muted);margin-top:6px;line-height:1.45;">${esc(p.subtitle)}</div>
                  </div>
                </div>
                <span class="chevron" aria-hidden="true">›</span>
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <!-- Custom Question-Type Drill Builder (Tabbed by Part 1/2/3) -->
        <div class="card">
          <div class="card-head-row" style="margin-bottom:14px;">
            <div>
              <h3 class="card-title">Custom Question-Type Drill Builder</h3>
              <p class="card-sub">Select any mix across the 22 scored PTE Academic tasks for a focused timed drill.</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="chip chip-blue">${state.customDrillTypes.size} selected</span>
              <button type="button" class="btn btn-primary btn-sm" id="btnStartCustomDrill" ${state.customDrillTypes.size === 0 ? "disabled" : ""}>Start Focused Drill →</button>
            </div>
          </div>

          <div class="drill-part-bar">
            <div class="drill-part-tabs" role="tablist" aria-label="PTE Exam Parts">
              ${byPart
                .map((grp) => {
                  const selInPart = grp.items.filter((qt) => state.customDrillTypes.has(qt.id)).length;
                  const active = grp.part === activePartGrp.part;
                  return `
                    <button type="button" class="drill-part-tab ${active ? "active" : ""}" role="tab" aria-selected="${active}" data-drill-part-tab="${grp.part}">
                      <span>${esc(grp.short)}</span>
                      <span class="drill-part-count">${selInPart}/${grp.items.length}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnDrillSelectPart">Select Part ${activePartGrp.part}</button>
              <button type="button" class="btn btn-sm btn-secondary" id="btnDrillClearAll" ${state.customDrillTypes.size === 0 ? "disabled" : ""}>Clear All</button>
            </div>
          </div>

          <div class="drill-type-grid">
            ${activePartGrp.items
              .map((qt) => {
                const sel = state.customDrillTypes.has(qt.id);
                return `<button type="button" class="drill-type-chip ${sel ? "selected" : ""}" data-custom-qtype="${esc(qt.id)}">${sel ? "✓ " : ""}${esc(qt.shortTitle)} · ${esc(qt.title)}</button>`;
              })
              .join("")}
          </div>

          <div class="drill-selected-bar">
            <span>
              ${
                selectedLabels.length > 0
                  ? `<strong>Selected queue:</strong> ${selectedLabels.map((l) => esc(l)).join(", ")}`
                  : `Choose at least 1 question type from Part 1, 2, or 3 above.`
              }
            </span>
            <span>Switch tabs to combine tasks across parts</span>
          </div>
        </div>

        <div class="recent-bar">
          <div>
            ${
              hasScore(d)
                ? `<strong>Latest Readiness — Overall ${d.overallScore}/90</strong>
                   <span style="color:var(--muted);margin-left:8px;">
                     (Speaking ${d.communicativeSkills?.speaking ?? "—"} · Writing ${d.communicativeSkills?.writing ?? "—"} · Reading ${d.communicativeSkills?.reading ?? "—"} · Listening ${d.communicativeSkills?.listening ?? "—"})
                   </span>`
                : `<strong>No readiness score yet</strong>
                   <span style="color:var(--muted);margin-left:8px;">
                     Take the 25-min Express Mini-Mock above to measure all 4 communicative skills.
                   </span>`
            }
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-go-view="progress">Inspect 6 Enabling Skills &amp; Mistake Bank →</button>
        </div>
      </div>
    `;

    const fullBtn = document.getElementById("btnStartRealisticFull");
    if (fullBtn) fullBtn.onclick = () => startNewExam({ mode: "realistic_full_mock", includePersonalIntro: true });

    document.querySelectorAll("[data-drill-part-tab]").forEach((b) => {
      b.onclick = () => {
        state.customDrillPartTab = Number(b.dataset.drillPartTab);
        renderExamsHub();
      };
    });

    const selPartBtn = document.getElementById("btnDrillSelectPart");
    if (selPartBtn) {
      selPartBtn.onclick = () => {
        activePartGrp.items.forEach((qt) => state.customDrillTypes.add(qt.id));
        renderExamsHub();
      };
    }

    const clearAllBtn = document.getElementById("btnDrillClearAll");
    if (clearAllBtn) {
      clearAllBtn.onclick = () => {
        state.customDrillTypes.clear();
        renderExamsHub();
      };
    }

    document.querySelectorAll("[data-custom-qtype]").forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.customQtype;
        if (state.customDrillTypes.has(id)) state.customDrillTypes.delete(id);
        else state.customDrillTypes.add(id);
        renderExamsHub();
      };
    });
    const customBtn = document.getElementById("btnStartCustomDrill");
    if (customBtn) {
      customBtn.onclick = () => {
        if (state.customDrillTypes.size === 0) return;
        startNewExam({
          mode: "targeted_drill",
          questionTypes: [...state.customDrillTypes],
          includePersonalIntro: false
        });
      };
    }

    document.querySelectorAll("[data-preset-id]").forEach((btn) => {
      btn.onclick = () => {
        const preset = quick.find((p) => p.id === btn.dataset.presetId);
        if (!preset) return;
        startNewExam({
          mode: preset.mode,
          ...(preset.sprintSection ? { sprintSection: preset.sprintSection } : {}),
          includePersonalIntro: false
        });
      };
    });
    bindGoViewButtons();
  }

  // ---------- CLINICAL DISTRACTION-FREE EXAM RUNNER ----------
  async function startNewExam(payload) {
    try {
      const res = await api("/api/exam/start", { learnerId: LEARNER_ID, ...payload });
      openExamOverlay({
        examId: res.examId,
        blueprint: res.blueprint,
        currentIndex: 0,
        playedAudioIds: [],
        evaluations: {},
        readingRemainingSec: res.blueprint.timers.readingSharedSeconds,
        listeningRemainingSec: res.blueprint.timers.listeningRemainderSeconds,
        skipCheck: false
      });
    } catch (err) {
      toast(`Couldn't start the mock: ${err.message}`, "err");
    }
  }

  async function resumeExamById(examId) {
    try {
      const st = await api(`/api/exam/${encodeURIComponent(examId)}/state?learnerId=${encodeURIComponent(LEARNER_ID)}`);
      openExamOverlay({
        examId: st.examId,
        blueprint: st.blueprint,
        currentIndex: st.currentIndex || 0,
        playedAudioIds: st.playedAudioIds || [],
        evaluations: st.evaluations || {},
        rawResponses: st.rawResponses || {},
        readingRemainingSec: st.readingRemainingSec,
        listeningRemainingSec: st.listeningRemainingSec,
        skipCheck: true
      });
    } catch (err) {
      toast(`Couldn't open that mock: ${err.message}`, "err");
      refreshDashboard().catch(() => {});
    }
  }

  function openExamOverlay(init) {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();
    cancelStudioRecording();

    state.exam = { id: init.examId, blueprint: init.blueprint };
    state.examIdx = Math.min(init.currentIndex, Math.max(0, init.blueprint.items.length - 1));
    state.examPlayed = new Set(init.playedAudioIds);
    state.examSubmitted = new Set(Object.keys(init.evaluations));
    state.examAnswers = init.rawResponses ? { ...init.rawResponses } : {};
    state.examNotes = {};
    state.ropTouched = new Set(Object.keys(init.evaluations));
    state.examTimeLocked = false;
    state.readingLeft = init.readingRemainingSec;
    state.listeningLeft = init.listeningRemainingSec;
    state.examPhase = init.skipCheck ? "running" : "check";
    state.speakerChecked = false;
    state.micCheckReady = false;
    state.rfibSel = 0;

    document.getElementById("examOverlay").classList.remove("hidden");
    document.body.classList.add("exam-open");
    try { history.pushState({ exam: true }, "", location.hash || "#/home"); } catch {}
    if (state.examPhase === "check") renderPreTestCheck();
    else loadExamItem(state.examIdx);
  }

  function closeExamOverlay() {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();
    hideScoringOverlay();
    state.exam = null;
    document.getElementById("examOverlay").classList.add("hidden");
    document.body.classList.remove("exam-open");
    refreshDashboard().catch(() => {});
  }

  function isExamOpen() {
    const ov = document.getElementById("examOverlay");
    return !!(ov && !ov.classList.contains("hidden") && state.exam);
  }

  function clearExamTimers() {
    if (state.tickHandle) {
      clearInterval(state.tickHandle);
      state.tickHandle = null;
    }
    if (state.analyserRaf) {
      cancelAnimationFrame(state.analyserRaf);
      state.analyserRaf = null;
    }
  }

  let examMeter = null;
  function stopMicStream() {
    if (examMeter) { try { examMeter.stop(); } catch {} examMeter = null; }
    if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
      try { state.mediaRecorder.stop(); } catch {}
    }
    state.mediaRecorder = null;
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((t) => t.stop());
      state.mediaStream = null;
    }
    if (state.audioCtx) {
      try { state.audioCtx.close(); } catch {}
      state.audioCtx = null;
    }
  }

  function showScoringOverlay(title, sub) {
    hideScoringOverlay();
    const el = document.createElement("div");
    el.className = "scoring-overlay";
    el.id = "scoringOverlay";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<span class="spinner spinner-lg" aria-hidden="true"></span><strong>${esc(title)}</strong><span>${esc(sub || "")}</span>`;
    document.body.appendChild(el);
  }
  function hideScoringOverlay() {
    const el = document.getElementById("scoringOverlay");
    if (el) el.remove();
  }

  const partName = (bp, p) => {
    const e = bp.items.find((x) => x.spec.part === p);
    return e ? e.spec.partName : `Part ${p}`;
  };
  const blueprintParts = (bp) => [...new Set(bp.items.map((e) => e.spec.part))].sort();

  async function pauseExam() {
    if (!state.exam) return;
    if (state.examSubmitted.size === 0) {
      const ok = await confirmDialog({
        title: "Leave this mock?",
        body: "You haven't answered any questions yet, so there's nothing to save. You can start again any time.",
        confirmLabel: "Leave mock",
        cancelLabel: "Stay"
      });
      if (!ok) return;
      try { await api(`/api/exam/${encodeURIComponent(state.exam.id)}/discard`, { learnerId: LEARNER_ID }); } catch {}
      closeExamOverlay();
      return;
    }
    const btn = document.getElementById("btnExamSaveExit");
    await withBusy(btn, "Saving…", async () => {
      await api(`/api/exam/${encodeURIComponent(state.exam.id)}/checkpoint`, {
        currentIndex: state.examIdx,
        readingRemainingSec: state.readingLeft,
        listeningRemainingSec: state.listeningLeft
      }).catch(() => {});
    });
    closeExamOverlay();
    toast("Mock saved — resume it from Home any time", "ok");
  }

  function examTopbarHtml(bp, pill, centerText, timerHtml) {
    return `
      <div class="exam-top-left">
        <span class="exam-title">${esc(bp.title)}</span>
        <span class="exam-part-pill">${esc(pill)}</span>
      </div>
      <div class="exam-top-center">${esc(centerText)}</div>
      <div class="exam-timers">${timerHtml || ""}</div>`;
  }

  function renderPreTestCheck() {
    const bp = state.exam.blueprint;
    const hasSpeaking = bp.items.some((e) => e.spec.modality === "speaking");
    const hasAudio = bp.items.some((e) => e.spec.singlePlayAudio);
    const progEl = document.getElementById("examProgressFill");
    if (progEl) progEl.style.width = "0%";
    document.getElementById("examTopbar").innerHTML = examTopbarHtml(bp, "Before you start", `About ${bp.estimatedMinutes} min · ${plural(bp.scoredItemCount, "question")}`, "");

    const hasAudioOrMic = hasAudio || hasSpeaking;
    document.getElementById("examStageInner").innerHTML = `
      <div class="exam-check" data-item-type="pre_check">
        <h2 class="task-title">${hasAudioOrMic ? "Quick sound check" : "Before you start"}</h2>
        <p class="task-instruction">${
          hasAudioOrMic
            ? `Audio in the mock plays <strong>once only</strong>, just like the real test. Check your sound${hasSpeaking ? " and microphone" : ""} before the clock starts.`
            : "This timed Reading session has no audio tracks. Review how navigation works before the clock starts."
        }</p>

        ${hasAudioOrMic ? `
        <div class="grid-equal-2">
          <div class="exam-box stack-sm">
            <strong>${icon("headphones")} 1. Speakers or headphones</strong>
            <p class="card-sub">Play a short test sound at a comfortable volume.</p>
            <div><button type="button" class="btn btn-secondary" id="btnCheckTone">${icon("volume")}Play test sound</button></div>
            <div id="speakerCheckStatus" class="check-status" aria-live="polite"></div>
          </div>
          ${hasSpeaking ? `
          <div class="exam-box stack-sm">
            <strong>${icon("mic")} 2. Microphone</strong>
            <p class="card-sub">Tap the mic and say a few words. The bars should move.</p>
            ${recorderHtml({ id: "btnCheckMic", label: "Test your microphone", hint: "", compact: true, kbd: false })}
            <div id="checkMicHelp"></div>
          </div>` : ""}
        </div>` : ""}

        <div class="notice notice-info">
          ${icon("info", "notice-ico")}
          <div class="notice-body">
            <strong>How this mock works</strong>
            <span>${hasSpeaking ? "Speaking answers record automatically after a short preparation time and stop after 3 seconds of silence. " : ""}You can't go back in Part 1 (Speaking &amp; Writing) or Part 3 (Listening). In Part 2 (Reading) you can move back and forth. You can pause and resume later.</span>
          </div>
        </div>
      </div>
    `;

    document.getElementById("examFooter").innerHTML = `
      <div class="exam-footer-left"><button type="button" class="btn btn-ghost" id="btnCancelCheck">${icon("left")}Exit</button></div>
      <div class="exam-footer-right"><button type="button" class="btn btn-primary btn-lg" id="btnBeginExam">Begin mock${icon("right")}</button></div>
    `;

    document.getElementById("btnCancelCheck").onclick = async () => {
      stopMicStream();
      try { await api(`/api/exam/${encodeURIComponent(state.exam.id)}/discard`, { learnerId: LEARNER_ID }); } catch {}
      closeExamOverlay();
    };
    const toneBtn = document.getElementById("btnCheckTone");
    if (toneBtn) {
      toneBtn.onclick = () => {
        playTestBeep();
        const el = document.getElementById("speakerCheckStatus");
        el.innerHTML = `<span>Did you hear it?</span>
          <button type="button" class="btn btn-sm btn-secondary" id="btnHeardYes">${icon("check")}Yes</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btnHeardNo">No</button>`;
        document.getElementById("btnHeardYes").onclick = () => {
          state.speakerChecked = true;
          el.innerHTML = `<span class="ok-text">${icon("check")}Sound works</span>`;
        };
        document.getElementById("btnHeardNo").onclick = () => {
          el.innerHTML = `<span class="warn-text">Turn up your volume or plug in headphones, then play it again.</span>`;
        };
      };
    }
    const micBtn = document.getElementById("btnCheckMic");
    if (micBtn) {
      if (micBlocked) setRecorder("btnCheckMic", "unavailable", { label: "Microphone unavailable", hint: "Tap to try again" });
      micBtn.onclick = async () => {
        const slot = document.getElementById("checkMicHelp");
        if (state.mediaStream) {
          stopMicStream();
          setRecorder("btnCheckMic", state.micCheckReady ? "done" : "idle", { label: state.micCheckReady ? "Microphone works" : "Test your microphone", hint: state.micCheckReady ? "" : "We didn't hear anything — try again a little louder." });
          return;
        }
        if (slot) slot.innerHTML = "";
        try {
          if (!navigator.mediaDevices || !window.MediaRecorder) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
          setRecorder("btnCheckMic", "processing", { label: "Allow microphone access…" });
          const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
          micBlocked = false;
          state.mediaStream = stream;
          setRecorder("btnCheckMic", "recording", { label: "Listening… tap to stop", hint: "Say: “Hello, this is a mic test.”" });
          examMeter = attachLevelMeter(stream, (lvl) => {
            setRecorderLevel("btnCheckMic", lvl);
            if (lvl > 0.25 && !state.micCheckReady) {
              state.micCheckReady = true;
              setRecorder("btnCheckMic", "recording", { hint: "Sounds good! Tap to finish." });
            }
          });
        } catch (err) {
          micBlocked = true;
          const info = micErrorInfo(err);
          setRecorder("btnCheckMic", "unavailable", { label: info.title, hint: "Tap to try again" });
          if (slot) slot.innerHTML = micHelpHtml({ title: info.title, body: `${info.body.replace("You can keep practising by typing below.", "")} You can still take the mock and type your spoken answers.` });
        }
      };
    }
    document.getElementById("btnBeginExam").onclick = () => {
      stopMicStream();
      clearExamTimers();
      state.examPhase = "running";
      loadExamItem(state.examIdx);
    };
  }

  function speakingAudioText(item) {
    if (item.audioScript) return item.audioScript;
    if (Array.isArray(item.turns) && item.turns.length) return item.turns.map((t) => `${t.speaker}: ${t.text}`).join(" ");
    return "";
  }

  function loadExamItem(index) {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();
    if (!state.exam) return;

    const bp = state.exam.blueprint;
    state.examIdx = Math.max(0, Math.min(index, bp.items.length - 1));
    const entry = bp.items[state.examIdx];
    const { spec } = entry;

    state.recordedBase64 = null;
    state.recordedAcoustic = null;
    state.recordedDuration = 0;
    state.examItemEnteredAt = Date.now();
    state.recordingDone = null;
    state.speakingStage = "idle";
    state.examTimeLocked = false;
    state.audioWaitLeft = 3;
    state.prepLeft = spec.prepSeconds || 0;
    state.recordLeft = spec.recordSeconds || 0;
    state.itemTimerLeft = spec.individualTimerSeconds || 0;
    state.rfibSel = 0;

    renderExamHeaderAndStage(entry);
    startExamItemTimers(entry);
    const stageEl = document.getElementById("examStage") || document.getElementById("examStageInner");
    if (stageEl) stageEl.scrollTop = 0;
    const h = document.querySelector("#examStageInner .task-title");
    if (h) { h.setAttribute("tabindex", "-1"); try { h.focus({ preventScroll: true }); } catch {} }
  }

  function examTimerHtml(entry) {
    const { spec } = entry;
    if (spec.modality === "speaking") {
      return `<div class="exam-timer" role="timer" aria-live="off"><span class="timer-label" id="tPhaseLabel">Get ready</span><span class="timer-value" id="tPhase">--:--</span></div>`;
    }
    if (spec.individualTimerSeconds > 0) {
      return `<div class="exam-timer" role="timer" aria-label="Time left for this question"><span class="timer-label">Time left</span><span class="timer-value" id="tItem">${fmtTime(state.itemTimerLeft)}</span></div>`;
    }
    if (spec.sharedTimerGroup === "reading") {
      return `<div class="exam-timer" role="timer" aria-label="Reading time left"><span class="timer-label">Reading</span><span class="timer-value" id="tShared">${fmtTime(state.readingLeft)}</span></div>`;
    }
    if (spec.sharedTimerGroup === "listening_remainder") {
      return `<div class="exam-timer" role="timer" aria-label="Listening time left"><span class="timer-label">Listening</span><span class="timer-value" id="tShared">${fmtTime(state.listeningLeft)}</span></div>`;
    }
    return "";
  }

  function setTimerValue(id, sec, warnAt = 10) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = fmtTime(sec);
    const box = el.closest(".exam-timer");
    if (box) box.classList.toggle("warn", sec <= warnAt && sec > 0);
  }

  function setPhase(label, cls, sec) {
    const pill = document.getElementById("examPhasePill");
    if (pill) {
      pill.className = `phase-pill ${cls}`;
      pill.textContent = label;
    }
    const tl = document.getElementById("tPhaseLabel");
    if (tl) tl.textContent = label;
    const tv = document.getElementById("tPhase");
    if (tv) {
      tv.textContent = sec == null ? "--:--" : fmtTime(sec);
      const box = tv.closest(".exam-timer");
      if (box) box.classList.toggle("warn", cls === "phase-rec" && sec != null && sec <= 10);
    }
  }

  function rfibBlankHtml(idx, val, selected) {
    const filled = !!val;
    return `<button type="button" class="rfib-blank ${filled ? "filled" : ""} ${selected ? "selected" : ""}" data-rfib-idx="${idx}" aria-label="Blank ${idx + 1}${filled ? `: ${esc(val)}. Tap to clear` : ": empty. Tap to select"}">${filled ? esc(val) : `<span class="rfib-num">${idx + 1}</span>`}</button>`;
  }

  function examNotepadHtml(item, spec) {
    const needsPad = item.type === "summarize_group_discussion" || item.type === "retell_lecture" || spec.part === 3;
    if (!needsPad) return "";
    const saved = state.examNotes[item.id];
    if (item.type === "summarize_group_discussion") {
      const cols = Array.isArray(saved) ? saved : ["", "", ""];
      const names = ["Speaker 1", "Speaker 2", "Speaker 3"];
      return `
        <details class="exam-notepad" open>
          <summary>Erasable Notepad · 3-Speaker Columns (not scored)</summary>
          <div class="exam-notepad-grid">
            ${names.map((n, i) => `
              <div>
                <div class="field-label" style="margin:0;">${n}</div>
                <textarea rows="3" data-exam-note-col="${i}" placeholder="${n} stance / key terms…" aria-label="${n} notes">${esc(cols[i] || "")}</textarea>
              </div>
            `).join("")}
          </div>
        </details>`;
    }
    const text = typeof saved === "string" ? saved : "";
    return `
      <details class="exam-notepad" ${item.type === "retell_lecture" || item.type === "summarize_spoken_text" ? "open" : ""}>
        <summary>Erasable Notepad (optional · not scored)</summary>
        <textarea rows="3" id="examSingleNotepad" placeholder="Jot down keywords, numbers, and speaker contrasts while you listen…" aria-label="Exam erasable notepad">${esc(text)}</textarea>
      </details>`;
  }

  function lockCurrentExamInputs(reason) {
    if (state.examTimeLocked) return;
    state.examTimeLocked = true;
    const stage = document.getElementById("examStageInner");
    if (!stage) return;
    if (!document.getElementById("examTimeLockBanner")) {
      const b = document.createElement("div");
      b.id = "examTimeLockBanner";
      b.className = "time-locked-banner";
      b.setAttribute("role", "alert");
      b.innerHTML = `${icon("clock")}<span>${esc(reason || "Time is up — click Next to submit your saved answer.")}</span>`;
      stage.insertBefore(b, stage.firstChild);
    }
    stage.querySelectorAll("textarea, input, select, button[data-rfib-idx], button[data-bank-word], button[data-move-up], button[data-move-down], button[data-hiw-idx], .editor-btn").forEach((el) => {
      if (el.id === "examSingleNotepad" || el.hasAttribute("data-exam-note-col")) return;
      if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") el.readOnly = true;
      el.disabled = true;
    });
    stage.querySelectorAll('[draggable="true"]').forEach((el) => el.setAttribute("draggable", "false"));
    toast(reason || "Time is up — click Next to submit", "info");
  }

  function renderExamHeaderAndStage(entry) {
    const bp = state.exam.blueprint;
    const { item, spec } = entry;
    const total = bp.items.length;
    const seedBase = `${state.exam.id}:${item.id}`;
    const progEl = document.getElementById("examProgressFill");
    if (progEl) {
      progEl.style.width = `${Math.max(3, Math.round(((state.examIdx + 1) / Math.max(1, total)) * 100))}%`;
    }

    document.getElementById("examTopbar").innerHTML = examTopbarHtml(bp, `Part ${spec.part} · ${spec.partName}`, `Question ${state.examIdx + 1} of ${total}`, examTimerHtml(entry));

    const stage = document.getElementById("examStageInner");
    const alreadyPlayed = state.examPlayed.has(item.id);
    const savedResp = state.examAnswers[item.id];
    const audioText = spec.modality === "speaking" ? speakingAudioText(item) : item.audioScript || "";
    const hasAudio = !!(spec.singlePlayAudio && audioText);

    const audioBlock = hasAudio
      ? audioPlayerHtml({ id: "btnPlayExamAudio", label: alreadyPlayed ? "Audio played" : "Audio starts in 3…", mode: "exam", locked: alreadyPlayed })
      : "";
    const notepadBlock = examNotepadHtml(item, spec);

    let taskBody = "";
    let wide = false;
    if (spec.modality === "speaking") {
      const textBlock = item.passage || item.promptText || "";
      const empty = !textBlock && !item.svgChart && !audioText;
      if (empty) {
        taskBody = `<div class="notice notice-err">${icon("alert", "notice-ico")}<div class="notice-body"><strong>This question didn't load</strong><span>Tap Next to skip it. It won't count against you.</span></div></div>`;
        state.speakingStage = "broken";
      } else {
        wide = !!item.svgChart;
        taskBody = `
          <div class="${wide ? "stage-grid" : "stack"}">
            <div class="stack">
              ${item.svgChart ? `<div class="exam-box exam-box-paper chart-box">${item.svgChart}</div>` : ""}
              ${item.passage ? `<div class="passage-card">${esc(item.passage)}</div>` : ""}
              ${item.promptText && item.promptText !== item.passage ? `<div class="exam-box exam-box-paper prompt-box">${esc(item.promptText)}</div>` : ""}
              ${notepadBlock}
            </div>
            <div class="stack">
              <div class="speak-phase"><span class="phase-pill phase-listen" id="examPhasePill">Get ready</span></div>
              ${recorderHtml({ id: "btnExamRecToggle", label: "Get ready", hint: "", maxSec: spec.recordSeconds || 0 })}
              <div id="examMicHelp"></div>
              <details class="typed-fallback" id="examTypedFallback" ${micBlocked ? "open" : ""}>
                <summary>No microphone? Type what you would say</summary>
                <textarea id="examSpeakFallback" class="input-area" rows="3" aria-label="Typed answer" placeholder="Type your spoken answer here…">${esc(typeof savedResp === "string" ? savedResp : "")}</textarea>
                <p class="field-hint">Typed answers get content feedback only — fluency and pronunciation need a recording.</p>
              </details>
            </div>
          </div>
        `;
      }
    } else if (spec.modality === "writing") {
      const txt = typeof savedResp === "string" ? savedResp : "";
      const zone = writingZoneInfo(item.type, txt);
      const range = item.type === "summarize_written_text" ? [5, 75] : item.type === "summarize_spoken_text" ? [50, 70] : [200, 300];
      const rule = item.type === "summarize_written_text" ? "One sentence, 5–75 words" : item.type === "summarize_spoken_text" ? "50–70 words (zero-out <40 or >100)" : "200–300 words (zero-out <120 or >380)";
      wide = !!item.passage;
      taskBody = `
        <div class="${wide ? "stage-grid" : "stack"}">
          ${item.passage ? `<div class="passage-card">${esc(item.passage)}</div>` : ""}
          <div class="stack">
            ${item.promptText ? `<div class="exam-box exam-box-paper prompt-box">${esc(item.promptText)}</div>` : ""}
            ${notepadBlock}
            <div>
              ${editorToolbarHtml("examWriteToolbar", zone)}
              <textarea id="examWriteArea" class="input-area" rows="${item.type === "write_essay" ? 12 : 7}" aria-label="Your answer" placeholder="Write your answer here…" spellcheck="false" autocapitalize="sentences">${esc(txt)}</textarea>
            </div>
            <div class="wc-row">
              <span>Words: <strong id="examWriteWc" class="${zone.tone === "ok" ? "wc-ok" : "wc-warn"}">${zone.wc}</strong></span>
              <span>${rule}</span>
            </div>
          </div>
        </div>
      `;
      state.wcRange = range;
    } else if (item.type === "reading_writing_fib") {
      const vals = Array.isArray(savedResp) ? savedResp : [];
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => {
        const idx = Number(idxStr);
        const opts = seededShuffle((item.blankDropdowns && item.blankDropdowns[idx]) || [], `${seedBase}:${idx}`);
        return `<select class="blank-inline-select" data-blank-idx="${idx}" aria-label="Blank ${idx + 1}"><option value="">Choose…</option>${opts
          .map((o) => `<option value="${esc(o)}" ${vals[idx] === o ? "selected" : ""}>${esc(o)}</option>`)
          .join("")}</select>`;
      });
      taskBody = `<div class="passage-card passage-blanks">${rendered}</div>`;
    } else if (item.type === "reading_fib_drag") {
      const vals = Array.isArray(savedResp) ? savedResp : (item.expectedBlanks || []).map(() => "");
      state.examAnswers[item.id] = vals;
      const sel = Math.min(state.rfibSel || 0, Math.max(0, vals.length - 1));
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => rfibBlankHtml(Number(idxStr), vals[Number(idxStr)], Number(idxStr) === sel));
      const used = new Set(vals.filter(Boolean));
      const bank = seededShuffle(item.wordBank || [], `${seedBase}:bank`);
      taskBody = `
        <div class="passage-card passage-blanks" id="rfibPassage">${rendered}</div>
        <div class="exam-box">
          <div class="field-label">Word bank — drag a word onto a blank, or tap a blank then tap a word</div>
          <div class="word-bank" id="examWordBank">
            ${bank.map((w) => `<button type="button" class="word-chip ${used.has(w) ? "used" : ""}" draggable="${used.has(w) ? "false" : "true"}" data-bank-word="${esc(w)}" ${used.has(w) ? 'aria-disabled="true"' : ""}>${esc(w)}</button>`).join("")}
          </div>
        </div>
      `;
    } else if (item.type === "listening_fib") {
      const vals = Array.isArray(savedResp) ? savedResp : [];
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => {
        const idx = Number(idxStr);
        return `<input type="text" class="blank-inline-input blank-input" data-blank-idx="${idx}" value="${esc(vals[idx] || "")}" aria-label="Blank ${idx + 1}" autocomplete="off" autocapitalize="off" spellcheck="false" />`;
      });
      taskBody = `<div class="stack"><div class="passage-card passage-blanks">${rendered}</div>${notepadBlock}</div>`;
    } else if (item.type === "reorder_paragraphs") {
      const order = Array.isArray(savedResp) ? savedResp : (item.paragraphs || []).map((p) => p.id);
      state.examAnswers[item.id] = order;
      const byId = Object.fromEntries((item.paragraphs || []).map((p) => [p.id, p]));
      taskBody = `
        <p class="field-hint" style="margin-top:0;">Drag and drop paragraphs into the correct order (or use ↑ / ↓ buttons).</p>
        <ol class="reorder-list" id="examReorderList">
          ${order
            .map(
              (pid, i) => `
            <li class="reorder-item" draggable="true" data-rop-idx="${i}">
              <span class="reorder-grip" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
              <span class="reorder-pos" aria-hidden="true">${i + 1}</span>
              <div class="reorder-text">${esc(byId[pid]?.text || "")}</div>
              <div class="reorder-btns">
                <button type="button" class="btn btn-secondary btn-icon" data-move-up="${i}" aria-label="Move paragraph ${i + 1} up" ${i === 0 ? "disabled" : ""}>${icon("up")}</button>
                <button type="button" class="btn btn-secondary btn-icon" data-move-down="${i}" aria-label="Move paragraph ${i + 1} down" ${i === order.length - 1 ? "disabled" : ""}>${icon("down")}</button>
              </div>
            </li>
          `
            )
            .join("")}
        </ol>
      `;
    } else if (item.type === "highlight_incorrect_words") {
      const picked = new Set(Array.isArray(savedResp) ? savedResp.map(Number) : []);
      state.examAnswers[item.id] = [...picked];
      taskBody = `
        <div class="stack">
          <div class="passage-card hiw-passage">
            ${(item.displayedWords || [])
              .map((w) => `<button type="button" class="hiw-word ${picked.has(w.index) ? "selected" : ""}" aria-pressed="${picked.has(w.index)}" data-hiw-idx="${w.index}">${esc(w.text)}</button>`)
              .join(" ")}
          </div>
          <p class="field-hint">Tap each word that is different from what the speaker says. Tap again to undo.</p>
          ${notepadBlock}
        </div>
      `;
    } else if (item.type === "write_from_dictation") {
      taskBody = `
        <div class="stack">
          <textarea id="examWfdArea" class="input-area" rows="3" aria-label="Sentence you heard" placeholder="Type the sentence exactly as you heard it…" autocomplete="off" autocapitalize="sentences" spellcheck="false">${esc(typeof savedResp === "string" ? savedResp : "")}</textarea>
          ${notepadBlock}
        </div>
      `;
    } else {
      const multi = item.type === "reading_mcq_multiple" || item.type === "listening_mcq_multiple";
      const picked = multi ? new Set(Array.isArray(savedResp) ? savedResp : []) : null;
      const chosen = !multi && typeof savedResp === "string" ? savedResp : "";
      const opts = seededShuffle(item.options || [], `${seedBase}:opts`);
      wide = !!item.passage;
      taskBody = `
        <div class="${wide ? "stage-grid" : "stack"}">
          ${item.passage ? `<div class="passage-card">${esc(item.passage)}</div>` : ""}
          <div class="stack">
            ${item.promptText ? `<div class="question-text">${esc(item.promptText)}</div>` : ""}
            ${multi ? `<p class="field-hint">Choose all answers that are correct. Wrong choices lose marks.</p>` : ""}
            <div class="opt-list" role="${multi ? "group" : "radiogroup"}" aria-label="Answer options">
              ${opts
                .map((o) => {
                  const on = multi ? picked.has(o.id) : chosen === o.id;
                  return `
                <label class="opt ${on ? "selected" : ""}">
                  <input type="${multi ? "checkbox" : "radio"}" ${multi ? "data-mcq-multi" : 'name="examSingleChoice"'} value="${esc(o.id)}" ${on ? "checked" : ""} />
                  <span>${esc(o.text)}</span>
                </label>`;
                })
                .join("")}
            </div>
            ${notepadBlock}
          </div>
        </div>
      `;
    }

    stage.dataset.itemType = item.type;
    stage.innerHTML = `
      <div class="task-head">
        <h2 class="task-title">${esc(spec.title)}</h2>
        <p class="task-instruction">${esc(spec.instructions)}</p>
      </div>
      ${audioBlock}
      ${taskBody}
    `;

    // Footer: Pause (left) · Previous + Next (right)
    const canGoBack = spec.allowBackNav && state.examIdx > 0 && bp.items[state.examIdx - 1]?.spec.part === spec.part;
    const isLast = state.examIdx === total - 1;
    const prevTitle = spec.allowBackNav ? "This is the first question in this part" : `You can't go back in Part ${spec.part}`;
    document.getElementById("examFooter").innerHTML = `
      <div class="exam-footer-left">
        <button type="button" class="btn btn-ghost" id="btnExamSaveExit">${icon("pauseCircle")}<span class="hide-xs">Pause</span></button>
      </div>
      <div class="exam-footer-right">
        <button type="button" class="btn btn-secondary" id="btnExamPrev" ${canGoBack ? "" : `disabled title="${esc(prevTitle)}" aria-label="Previous (${esc(prevTitle)})"`}>${icon(canGoBack || spec.allowBackNav ? "left" : "lock")}<span class="hide-xs">Previous</span></button>
        <button type="button" class="btn btn-primary" id="btnExamNext">${isLast ? `Finish${icon("check")}` : `Next${icon("right")}`}</button>
      </div>
    `;

    // ----- Wire handlers -----
    const playBtn = document.getElementById("btnPlayExamAudio");
    if (playBtn) playBtn.onclick = () => playExamAudio(entry);

    // Wire erasable notepad persistence
    const singlePad = document.getElementById("examSingleNotepad");
    if (singlePad) singlePad.oninput = () => { state.examNotes[item.id] = singlePad.value; };
    stage.querySelectorAll("[data-exam-note-col]").forEach((ta) => {
      ta.oninput = () => {
        const cols = Array.isArray(state.examNotes[item.id]) ? [...state.examNotes[item.id]] : ["", "", ""];
        cols[Number(ta.dataset.examNoteCol)] = ta.value;
        state.examNotes[item.id] = cols;
      };
    });

    const writeEl = document.getElementById("examWriteArea");
    if (writeEl) {
      const updateWriteWc = (val) => {
        state.examAnswers[item.id] = val;
        const wcEl = document.getElementById("examWriteWc");
        const z = writingZoneInfo(item.type, val);
        if (wcEl) {
          wcEl.textContent = String(z.wc);
          wcEl.className = z.tone === "ok" ? "wc-ok" : "wc-warn";
        }
      };
      writeEl.oninput = () => updateWriteWc(writeEl.value);
      wireEditorToolbar("examWriteToolbar", "examWriteArea", item.type, updateWriteWc);
    }

    const wfdEl = document.getElementById("examWfdArea");
    if (wfdEl) wfdEl.oninput = () => { state.examAnswers[item.id] = wfdEl.value; };

    const speakFb = document.getElementById("examSpeakFallback");
    if (speakFb) speakFb.oninput = () => { state.examAnswers[item.id] = speakFb.value; };

    const recToggle = document.getElementById("btnExamRecToggle");
    if (recToggle) recToggle.onclick = () => onExamRecorderTap(entry);

    stage.querySelectorAll("[data-blank-idx]").forEach((el) => {
      const handler = () => {
        const arr = Array.isArray(state.examAnswers[item.id]) ? [...state.examAnswers[item.id]] : [];
        arr[Number(el.dataset.blankIdx)] = el.value;
        state.examAnswers[item.id] = arr;
      };
      el.onchange = handler;
      el.oninput = handler;
    });

    // Reading FIB drag: drag-from-bank-to-blank, drop-to-swap, tap blank -> tap word, with preserved focus
    if (item.type === "reading_fib_drag") {
      const fill = (idx, word) => {
        if (state.examTimeLocked) return;
        const arr = [...(state.examAnswers[item.id] || [])];
        const prevIdx = arr.indexOf(word);
        if (prevIdx >= 0) arr[prevIdx] = "";
        arr[idx] = word;
        state.examAnswers[item.id] = arr;
        const nextEmpty = arr.findIndex((v, i) => !v && i !== idx);
        state.rfibSel = nextEmpty >= 0 ? nextEmpty : idx;
        renderExamHeaderAndStage(entry);
        restoreExamTimerDisplay(entry);
        const focusTarget = document.querySelector(`[data-rfib-idx="${state.rfibSel}"]`);
        if (focusTarget) focusTarget.focus();
      };
      stage.querySelectorAll("[data-rfib-idx]").forEach((b) => {
        const idx = Number(b.dataset.rfibIdx);
        b.onclick = () => {
          if (state.examTimeLocked) return;
          const arr = [...(state.examAnswers[item.id] || [])];
          if (arr[idx]) { arr[idx] = ""; state.examAnswers[item.id] = arr; }
          state.rfibSel = idx;
          renderExamHeaderAndStage(entry);
          restoreExamTimerDisplay(entry);
          const again = document.querySelector(`[data-rfib-idx="${idx}"]`);
          if (again) again.focus();
        };
        b.ondragover = (ev) => { ev.preventDefault(); b.classList.add("drop-hover"); };
        b.ondragleave = () => b.classList.remove("drop-hover");
        b.ondrop = (ev) => {
          ev.preventDefault();
          b.classList.remove("drop-hover");
          const w = ev.dataTransfer ? ev.dataTransfer.getData("text/plain") : "";
          if (w) fill(idx, w);
        };
      });
      stage.querySelectorAll("[data-bank-word]").forEach((btn) => {
        btn.ondragstart = (ev) => {
          if (btn.classList.contains("used")) { ev.preventDefault(); return; }
          if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", btn.dataset.bankWord); }
          btn.classList.add("dragging");
        };
        btn.ondragend = () => btn.classList.remove("dragging");
        btn.onclick = () => {
          if (btn.classList.contains("used") || state.examTimeLocked) return;
          const arr = state.examAnswers[item.id] || [];
          let idx = state.rfibSel || 0;
          if (arr[idx]) { const e = arr.findIndex((v) => !v); if (e >= 0) idx = e; }
          fill(idx, btn.dataset.bankWord);
        };
      });
    }

    const moveTo = (from, to) => {
      if (state.examTimeLocked) return;
      const arr = [...state.examAnswers[item.id]];
      if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
      const [moved] = arr.splice(from, 1);
      arr.splice(to, 0, moved);
      state.examAnswers[item.id] = arr;
      state.ropTouched.add(item.id);
      renderExamHeaderAndStage(entry);
      restoreExamTimerDisplay(entry);
      const focusSel = to < from ? `[data-move-up="${to}"]` : `[data-move-down="${to}"]`;
      const f = document.querySelector(focusSel) || document.querySelector(`[data-move-up="${to}"]`) || document.querySelector(`[data-move-down="${to}"]`);
      if (f && !f.disabled) f.focus();
      announce(`Moved to position ${to + 1}`);
    };
    stage.querySelectorAll("[data-move-up]").forEach((btn) => {
      btn.onclick = () => { const i = Number(btn.dataset.moveUp); moveTo(i, i - 1); };
    });
    stage.querySelectorAll("[data-move-down]").forEach((btn) => {
      btn.onclick = () => { const i = Number(btn.dataset.moveDown); moveTo(i, i + 1); };
    });
    // Real HTML5 Drag-and-Drop for Exam Reorder Paragraphs
    let dragExamRopIdx = null;
    stage.querySelectorAll("[data-rop-idx]").forEach((li) => {
      const idx = Number(li.dataset.ropIdx);
      li.ondragstart = (ev) => {
        if (state.examTimeLocked) { ev.preventDefault(); return; }
        dragExamRopIdx = idx;
        li.classList.add("dragging");
        if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", String(idx)); }
      };
      li.ondragend = () => { li.classList.remove("dragging"); dragExamRopIdx = null; };
      li.ondragover = (ev) => { ev.preventDefault(); li.classList.add("drag-over"); };
      li.ondragleave = () => li.classList.remove("drag-over");
      li.ondrop = (ev) => {
        ev.preventDefault();
        li.classList.remove("drag-over");
        const from = dragExamRopIdx !== null ? dragExamRopIdx : Number(ev.dataTransfer?.getData("text/plain"));
        if (Number.isInteger(from) && from !== idx) moveTo(from, idx);
      };
    });

    stage.querySelectorAll("[data-hiw-idx]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.hiwIdx);
        const set = new Set(state.examAnswers[item.id] || []);
        if (set.has(idx)) set.delete(idx);
        else set.add(idx);
        state.examAnswers[item.id] = [...set];
        btn.classList.toggle("selected", set.has(idx));
        btn.setAttribute("aria-pressed", set.has(idx) ? "true" : "false");
      };
    });

    stage.querySelectorAll("[data-mcq-multi]").forEach((cb) => {
      cb.onchange = () => {
        const vals = [...stage.querySelectorAll("[data-mcq-multi]:checked")].map((x) => x.value);
        state.examAnswers[item.id] = vals;
        cb.closest(".opt")?.classList.toggle("selected", cb.checked);
      };
    });

    stage.querySelectorAll('input[name="examSingleChoice"]').forEach((r) => {
      r.onchange = () => {
        state.examAnswers[item.id] = r.value;
        stage.querySelectorAll(".opt").forEach((o) => o.classList.toggle("selected", !!o.querySelector("input:checked")));
      };
    });

    document.getElementById("btnExamSaveExit").onclick = () => pauseExam();

    const prevBtn = document.getElementById("btnExamPrev");
    if (prevBtn && canGoBack) prevBtn.onclick = () => loadExamItem(state.examIdx - 1);

    document.getElementById("btnExamNext").onclick = () => submitCurrentExamItemAndAdvance(entry);

    if (state.examTimeLocked) lockCurrentExamInputs("Time is up — click Next to submit your saved answer.");
  }

  // Re-renders (reorder / FIB) rebuild the topbar; refresh timer text immediately so it never flashes stale values
  function restoreExamTimerDisplay(entry) {
    const { spec } = entry;
    if (spec.individualTimerSeconds > 0) setTimerValue("tItem", state.itemTimerLeft, 60);
    else if (spec.sharedTimerGroup === "reading") setTimerValue("tShared", state.readingLeft, 60);
    else if (spec.sharedTimerGroup === "listening_remainder") setTimerValue("tShared", state.listeningLeft, 60);
  }

  function hasAnswer(entry) {
    const { item, spec } = entry;
    if (spec.modality === "speaking") {
      if (state.speakingStage === "broken") return true;
      const typed = state.examAnswers[item.id];
      return !!state.recordedBase64 || state.speakingStage === "recording" || (typeof typed === "string" && typed.trim().length > 0);
    }
    if (item.type === "reorder_paragraphs") {
      return state.ropTouched.has(item.id);
    }
    const v = state.examAnswers[item.id];
    if (Array.isArray(v)) return v.some((x) => (typeof x === "string" ? x.trim() : x != null));
    return typeof v === "string" ? v.trim().length > 0 : v != null;
  }

  // ----- Audio-first flow -----
  function playExamAudio(entry) {
    const { item, spec } = entry;
    if (state.examPlayed.has(item.id) || state.speakingStage === "audio") return;
    const myIdx = state.examIdx;
    const text = spec.modality === "speaking" ? speakingAudioText(item) : item.audioScript;
    let markedPlayed = false;
    const markPlayed = () => {
      if (markedPlayed) return;
      markedPlayed = true;
      state.examPlayed.add(item.id);
      api(`/api/exam/${encodeURIComponent(state.exam.id)}/audio-played`, { learnerId: LEARNER_ID, itemId: item.id }).catch(() => {});
    };
    if (spec.modality === "speaking") {
      state.speakingStage = "audio";
      setPhase("Listen", "phase-listen", null);
      setRecorder("btnExamRecToggle", "idle", { label: "Listen to the audio", hint: "Recording starts after the audio" });
    } else {
      state.speakingStage = "audio";
    }
    setAudioPlayer("btnPlayExamAudio", "loading", { label: "Loading audio…" });
    playStimulusAudio({
      itemId: item.id,
      text,
      accent: "en-AU",
      rate: 1.0,
      beepEnding: !!item.audioBeepEnding,
      onLoading: (msg) => {
        if (!state.exam || state.examIdx !== myIdx) return;
        setAudioPlayer("btnPlayExamAudio", "loading", { label: msg || "Generating audio…" });
      },
      onStart: (dur) => {
        if (!state.exam || state.examIdx !== myIdx) return;
        markPlayed();
        setAudioPlayer("btnPlayExamAudio", "playing", { label: "Playing…", time: dur ? fmtClock(dur) : "" });
      },
      onProgress: (f, el, dur) => {
        if (!state.exam || state.examIdx !== myIdx) return;
        setAudioPlayer("btnPlayExamAudio", "playing", { frac: f, time: dur && el != null ? `${fmtClock(el)} / ${fmtClock(dur)}` : undefined });
      },
      onBlocked: () => {
        if (!state.exam || state.examIdx !== myIdx) return;
        // Mobile Safari/Chrome blocked autoplay without gesture: leave unlocked and let learner tap Play
        state.speakingStage = "audio_blocked";
        setAudioPlayer("btnPlayExamAudio", "ready", { label: "Tap to play audio", frac: 0, time: "" });
        if (spec.modality === "speaking") {
          setPhase("Tap Play", "phase-listen", null);
          setRecorder("btnExamRecToggle", "idle", { label: "Tap Play above to hear the prompt", hint: "Recording starts after the audio finishes" });
        }
        toast("Tap Play to hear the prompt audio", "info");
      },
      onEnd: () => {
        if (!state.exam || state.examIdx !== myIdx) return;
        markPlayed();
        setAudioPlayer("btnPlayExamAudio", "locked", { label: "Audio finished", frac: 1, time: "" });
        if (spec.modality === "speaking") beginPrepOrRecord(entry);
        else state.speakingStage = "idle";
      }
    });
  }

  function beginPrepOrRecord(entry) {
    const { spec } = entry;
    if (state.speakingStage === "broken") return;
    if (state.prepLeft > 0) {
      state.speakingStage = "prep";
      setPhase("Prepare", "phase-prep", state.prepLeft);
      setRecorder("btnExamRecToggle", "prep", { label: `Recording starts in ${state.prepLeft}s`, hint: "Tap the mic to start now", ring: 0 });
    } else {
      startExamMicRecording(entry);
    }
    if (micBlocked) {
      const det = document.getElementById("examTypedFallback");
      if (det) det.open = true;
    }
    void spec;
  }

  function onExamRecorderTap(entry) {
    const st = state.speakingStage;
    if (st === "recording") { stopExamMicRecording("Stopped"); return; }
    if (st === "prep") { startExamMicRecording(entry); return; }
    if (st === "typed" || micBlocked) { micBlocked = false; startExamMicRecording(entry); return; }
    if (st === "audio_wait" || st === "audio" || st === "audio_blocked") {
      setRecorder("btnExamRecToggle", "idle", { hint: "Listen to the prompt audio first — recording starts right after" });
      return;
    }
    if (st === "idle" && !(entry.spec.singlePlayAudio && speakingAudioText(entry.item))) { startExamMicRecording(entry); return; }
    if (st === "done") setRecorder("btnExamRecToggle", "done", { hint: "Your answer is saved. Tap Next to continue." });
  }

  function startExamItemTimers(entry) {
    const { item, spec } = entry;
    const myIdx = state.examIdx;
    const hasAudio = !!(spec.singlePlayAudio && (spec.modality === "speaking" ? speakingAudioText(item) : item.audioScript));
    const audioPending = hasAudio && !state.examPlayed.has(item.id);

    // Initial stage
    if (spec.modality === "speaking" && state.speakingStage !== "broken") {
      if (audioPending) {
        state.speakingStage = "audio_wait";
        setPhase("Audio in", "phase-listen", state.audioWaitLeft);
        setRecorder("btnExamRecToggle", "idle", { label: "Listen first", hint: "Recording starts after the audio" });
      } else {
        beginPrepOrRecord(entry);
      }
    } else if (audioPending) {
      state.speakingStage = "audio_wait";
    }
    if (micBlocked && spec.modality === "speaking") {
      setRecorder("btnExamRecToggle", state.speakingStage === "audio_wait" ? "idle" : "unavailable", { label: state.speakingStage === "audio_wait" ? "Listen first" : "Microphone unavailable", hint: "Type your answer below, or tap to retry the mic" });
    }

    let announcedMin = false;
    state.tickHandle = setInterval(() => {
      if (!state.exam || state.examIdx !== myIdx) return;
      // Audio auto-start countdown (speaking + listening)
      if (state.speakingStage === "audio_wait") {
        state.audioWaitLeft -= 1;
        if (spec.modality === "speaking") setPhase("Audio in", "phase-listen", Math.max(0, state.audioWaitLeft));
        setAudioPlayer("btnPlayExamAudio", "ready", { label: state.audioWaitLeft > 0 ? `Audio starts in ${state.audioWaitLeft}…` : "Starting…" });
        if (state.audioWaitLeft <= 0) playExamAudio(entry);
      }
      if (spec.modality === "speaking") {
        if (state.speakingStage === "prep" && state.prepLeft > 0) {
          state.prepLeft -= 1;
          setPhase("Prepare", "phase-prep", state.prepLeft);
          const total = spec.prepSeconds || 1;
          setRecorder("btnExamRecToggle", "prep", { label: state.prepLeft > 0 ? `Recording starts in ${state.prepLeft}s` : "Starting…", ring: 1 - state.prepLeft / total });
          if (state.prepLeft <= 0) startExamMicRecording(entry);
        } else if (state.speakingStage === "recording" && state.recordLeft > 0) {
          state.recordLeft -= 1;
          const max = spec.recordSeconds || 1;
          setPhase("Recording", "phase-rec", state.recordLeft);
          setRecorderTime("btnExamRecToggle", max - state.recordLeft, max);
          setRecorderRing("btnExamRecToggle", (max - state.recordLeft) / max);
          if (state.recordLeft === 10) announce("10 seconds left");
          if (state.recordLeft <= 0) stopExamMicRecording("Time is up");
        }
        return;
      }
      if (spec.individualTimerSeconds > 0 && state.itemTimerLeft > 0) {
        state.itemTimerLeft -= 1;
        setTimerValue("tItem", state.itemTimerLeft, 60);
        if (state.itemTimerLeft === 60 && !announcedMin) { announcedMin = true; announce("1 minute left"); }
        if (state.itemTimerLeft === 0) lockCurrentExamInputs("Time is up for this question — click Next to submit.");
      } else if (spec.sharedTimerGroup === "reading" && state.readingLeft > 0) {
        state.readingLeft -= 1;
        setTimerValue("tShared", state.readingLeft, 60);
        if (state.readingLeft === 60) announce("1 minute of reading time left");
        if (state.readingLeft === 0) lockCurrentExamInputs("Reading time is up — click Next to continue.");
      } else if (spec.sharedTimerGroup === "listening_remainder" && state.listeningLeft > 0) {
        state.listeningLeft -= 1;
        setTimerValue("tShared", state.listeningLeft, 60);
        if (state.listeningLeft === 60) announce("1 minute of listening time left");
        if (state.listeningLeft === 0) lockCurrentExamInputs("Listening time is up — click Next to submit.");
      }
    }, 1000);
  }

  async function startExamMicRecording(entry) {
    const { spec } = entry;
    if (state.speakingStage === "recording" || state.speakingStage === "starting" || state.speakingStage === "done") return;
    const myIdx = state.examIdx;
    // Guarantee prompt audio / speechSynthesis is completely silenced before mic opens
    stopAllPlayback();
    state.speakingStage = "starting";
    state.recordLeft = spec.recordSeconds || 0;
    playTestBeep();
    setRecorder("btnExamRecToggle", "processing", { label: "Opening microphone…", hint: "" });
    let stream;
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
      // Brief 220ms guard so the start beep finishes decaying before recording begins
      const [media] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }),
        new Promise((r) => setTimeout(r, 220))
      ]);
      stream = media;
    } catch (err) {
      if (!state.exam || state.examIdx !== myIdx) return;
      micBlocked = true;
      state.speakingStage = "typed";
      const info = micErrorInfo(err);
      setPhase("Type answer", "phase-done", null);
      setRecorder("btnExamRecToggle", "unavailable", { label: info.title, hint: "Tap to retry, or type your answer below" });
      const slot = document.getElementById("examMicHelp");
      if (slot) slot.innerHTML = micHelpHtml(info);
      const det = document.getElementById("examTypedFallback");
      if (det) { det.open = true; const ta = det.querySelector("textarea"); if (ta) ta.focus(); }
      return;
    }
    if (!state.exam || state.examIdx !== myIdx) { stream.getTracks().forEach((t) => t.stop()); return; }
    micBlocked = false;
    const slot = document.getElementById("examMicHelp");
    if (slot) slot.innerHTML = "";
    state.mediaStream = stream;
    state.mediaChunks = [];
    state.recStartMs = Date.now();
    state.silenceStartMs = Date.now();
    const prefMime = pickRecorderMime();
    const rec = prefMime ? new MediaRecorder(stream, { mimeType: prefMime }) : new MediaRecorder(stream);
    state.mediaRecorder = rec;
    state.recordedMime = prefMime || rec.mimeType || "audio/webm";
    let resolveDone;
    state.recordingDone = new Promise((r) => { resolveDone = r; });
    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        state.mediaChunks.push(ev.data);
        if (ev.data.type) state.recordedMime = ev.data.type;
      }
    };
    rec.onstop = async () => {
      try {
        if (state.mediaChunks.length > 0) {
          const blob = new Blob(state.mediaChunks, { type: state.recordedMime || rec.mimeType || "audio/webm" });
          if (state.exam && entry?.item?.id) {
            saveRecordedAudioUrl(`exam:${state.exam.id}:${entry.item.id}`, blob);
          }
          const [b64, acoustic] = await Promise.all([blobToBase64(blob), analyzeRecordedBlob(blob)]);
          state.recordedBase64 = b64;
          state.recordedAcoustic = acoustic;
          state.recordedDuration = Math.max(2, Math.round((Date.now() - state.recStartMs) / 1000));
          telEmit("recording_diagnostic", {
            context: `exam:${entry?.item?.type || "speaking"}`,
            itemId: entry?.item?.id || null,
            mime: blob.type || state.recordedMime,
            bytes: blob.size,
            durationSec: state.recordedDuration,
            tooShort: blob.size < 800,
            silenceRatio: acoustic?.silenceRatio ?? null,
            longPauses: acoustic?.longPauseCount ?? null,
            cutoffGaps: acoustic?.criticalPauseCount ?? null,
            maxPauseSec: acoustic?.maxPauseSec ?? null,
            energyVar: acoustic?.energyVariation ?? null
          });
        }
      } finally {
        try { stream.getTracks().forEach((t) => t.stop()); } catch {}
        resolveDone();
      }
    };
    rec.start();
    state.speakingStage = "recording";
    const max = spec.recordSeconds || 0;
    setPhase("Recording", "phase-rec", state.recordLeft);
    setRecorder("btnExamRecToggle", "recording", { label: "Recording — tap to stop", hint: "Speak clearly. Stops after 3 seconds of silence.", ring: 0 });
    setRecorderTime("btnExamRecToggle", 0, max);
    announce("Recording started");

    let heardSpeech = false;
    const silenceMs = (spec.silenceStopSeconds || 3) * 1000;
    examMeter = attachLevelMeter(stream, (lvl, avg) => {
      if (state.speakingStage !== "recording") return;
      setRecorderLevel("btnExamRecToggle", lvl);
      if (avg > 12) {
        heardSpeech = true;
        state.silenceStartMs = Date.now();
      } else if (heardSpeech && Date.now() - state.silenceStartMs >= silenceMs) {
        stopExamMicRecording("Stopped after 3 seconds of silence");
      }
    });
  }

  function stopExamMicRecording(reason) {
    if (state.speakingStage !== "recording") return;
    state.speakingStage = "done";
    if (examMeter) { try { examMeter.stop(); } catch {} examMeter = null; }
    if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
      try { state.mediaRecorder.stop(); } catch {}
    }
    setPhase("Done", "phase-done", null);
    setRecorder("btnExamRecToggle", "done", { label: "Answer recorded", hint: `${reason}. Tap Next to continue.`, ring: 1 });
    announce("Recording finished");
  }

  async function submitCurrentExamItemAndAdvance(entry) {
    if (state.submitting) return;
    const { item, spec } = entry;
    const bp = state.exam.blueprint;
    const isLast = state.examIdx === bp.items.length - 1;

    // Confirm before skipping in locked parts / finishing
    if (isLast) {
      const ok = await confirmDialog({
        title: "Finish and see your score?",
        body: hasAnswer(entry) ? "Your answers will be scored now. This takes up to a minute." : "This question has no answer yet. Finish anyway? Your answers will be scored now.",
        confirmLabel: "Finish mock",
        cancelLabel: "Keep working"
      });
      if (!ok) return;
    } else if (!hasAnswer(entry) && !spec.allowBackNav) {
      const ok = await confirmDialog({
        title: "Skip this question?",
        body: `You haven't answered yet, and you can't come back in Part ${spec.part}.`,
        confirmLabel: "Skip question",
        cancelLabel: "Go back"
      });
      if (!ok) return;
    }

    state.submitting = true;
    const nextBtn = document.getElementById("btnExamNext");
    const prevHtml = nextBtn ? nextBtn.innerHTML : "";
    if (nextBtn) { nextBtn.disabled = true; nextBtn.classList.add("is-busy"); nextBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Saving…</span>`; }
    clearExamTimers();
    stopAllPlayback();
    if (state.speakingStage === "recording") stopExamMicRecording("Submitted");
    if (state.recordingDone) {
      await Promise.race([state.recordingDone, new Promise((r) => setTimeout(r, 2500))]);
    }
    if (examMeter) { try { examMeter.stop(); } catch {} examMeter = null; }
    const response = state.examAnswers[item.id] ?? "";

    try {
      const subOut = await api(`/api/exam/${encodeURIComponent(state.exam.id)}/submit`, {
        itemId: item.id,
        response,
        ...(spec.modality === "speaking" || item.type === "answer_short_question"
          ? { responseMode: state.recordedBase64 ? "audio" : "typed" }
          : {}),
        ...(state.recordedBase64 ? { audioBase64: state.recordedBase64, mimeType: state.recordedMime } : {}),
        ...(state.recordedAcoustic ? { acousticMetrics: state.recordedAcoustic } : {}),
        durationSeconds: state.recordedDuration || 18,
        nextIndex: isLast ? state.examIdx : state.examIdx + 1,
        readingRemainingSec: state.readingLeft,
        listeningRemainingSec: state.listeningLeft
      });
      const ev = subOut?.evaluation;
      telEmit("exam_item_outcome", {
        examId: state.exam.id,
        itemId: item.id,
        itemType: item.type,
        part: spec.part,
        responseMode: state.recordedBase64 ? "audio" : (spec.modality === "speaking" ? "typed" : spec.modality),
        hasAudio: Boolean(state.recordedBase64),
        hasAcoustic: Boolean(state.recordedAcoustic),
        score: ev?.score ?? null,
        maxScore: ev?.maxScore ?? null,
        ratio: typeof ev?.ratio === "number" ? Math.round(ev.ratio * 100) / 100 : null,
        templateRisk: ev?.speakingDetail?.templateRisk ?? ev?.writingDetail?.templateRisk ?? "low",
        mode: subOut?.mode ?? null,
        latencyMs: subOut?.latencyMs ?? null,
        timeOnItemMs: state.examItemEnteredAt ? Date.now() - state.examItemEnteredAt : null
      });
      state.examSubmitted.add(item.id);
    } catch (err) {
      if (err.data?.error !== "no_back_navigation") {
        state.submitting = false;
        if (nextBtn && nextBtn.isConnected) { nextBtn.disabled = false; nextBtn.classList.remove("is-busy"); nextBtn.innerHTML = prevHtml; }
        toast(`Couldn't save your answer: ${err.message}. Check your connection and try again.`, "err");
        // Resume section/item clocks (speaking stages are already finished at this point)
        if (spec.modality !== "speaking") startExamItemTimers(entry);
        return;
      }
    }
    state.submitting = false;

    if (isLast) {
      showScoringOverlay("Scoring your mock…", "This can take up to a minute. Please keep this page open.");
      try {
        const fin = await api(`/api/exam/${encodeURIComponent(state.exam.id)}/finish`, {});
        state.lastExamReport = fin;
        state.reviewFilter = "all";
        state.expandedReviewIds = new Set(
          (fin.itemReviews || [])
            .filter((r) => r.scored && r.ratio < 0.75)
            .slice(0, 2)
            .map((r) => r.itemId)
        );
        closeExamOverlay();
        setView("progress");
        toast("Your score report is ready", "ok");
      } catch (err) {
        hideScoringOverlay();
        toast(`Scoring failed: ${err.message}. Your answers are saved — try Finish again.`, "err");
        if (nextBtn && nextBtn.isConnected) { nextBtn.disabled = false; nextBtn.classList.remove("is-busy"); nextBtn.innerHTML = prevHtml; }
      }
    } else {
      const nextIdx = state.examIdx + 1;
      const nextEntry = bp.items[nextIdx];
      if (nextEntry?.spec?.singlePlayAudio && nextEntry?.item?.id) {
        try {
          const pre = new Audio(`${AUDIO_BASE}/${encodeURIComponent(nextEntry.item.id)}.wav`);
          pre.preload = "auto";
        } catch {}
      }
      if (nextEntry && nextEntry.spec.part !== spec.part) {
        renderSectionTransition(spec.part, nextEntry.spec.part, nextEntry.spec.partName, nextIdx);
      } else {
        loadExamItem(nextIdx);
      }
    }
  }

  function renderSectionTransition(prevPart, nextPart, nextPartName, nextIdx) {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();
    const bp = state.exam.blueprint;
    const parts = blueprintParts(bp);
    const ruleText =
      nextPart === 2
        ? `You have ${fmtTime(state.readingLeft)} for all reading questions. In this part you can move back and forth between questions.`
        : nextPart === 3
          ? "Each audio clip plays once only, and you can't go back to earlier questions."
          : "Take a breath. The next part starts when you're ready.";

    document.getElementById("examTopbar").innerHTML = examTopbarHtml(bp, `Part ${prevPart} complete`, `Next: Part ${nextPart}`, "");
    document.getElementById("examStageInner").dataset.itemType = "section_transition";
    document.getElementById("examStageInner").innerHTML = `
      <div class="transition-card stack">
        <ol class="part-stepper transition-parts">
          ${parts
            .map((p) => `<li class="part-step-pill ${p < nextPart ? "done" : p === nextPart ? "next" : ""}">${p < nextPart ? icon("check") : ""}Part ${p} · ${esc(partName(bp, p))}</li>`)
            .join("")}
        </ol>
        <h2 class="task-title">Part ${prevPart} done. Next: Part ${nextPart} — ${esc(nextPartName)}</h2>
        <p class="task-instruction">${esc(ruleText)}</p>
        <p class="field-hint">The clock is paused until you start.</p>
      </div>
    `;
    document.getElementById("examFooter").innerHTML = `
      <div class="exam-footer-left"><button type="button" class="btn btn-ghost" id="btnExamSaveExit">${icon("pauseCircle")}<span class="hide-xs">Pause</span></button></div>
      <div class="exam-footer-right"><button type="button" class="btn btn-primary btn-lg" id="btnFooterContinuePart">Start Part ${nextPart}${icon("right")}</button></div>
    `;
    document.getElementById("btnExamSaveExit").onclick = async () => {
      state.examIdx = nextIdx;
      await pauseExam();
    };
    document.getElementById("btnFooterContinuePart").onclick = () => loadExamItem(nextIdx);
  }

  async function loadExamReportById(examId) {
    try {
      const fin = await api(`/api/exam/${encodeURIComponent(examId)}/report`);
      state.lastExamReport = fin;
      state.reviewFilter = "all";
      state.expandedReviewIds = new Set(
        (fin.itemReviews || [])
          .filter((r) => r.scored && r.ratio < 0.75)
          .slice(0, 2)
          .map((r) => r.itemId)
      );
      renderProgress();
    } catch {}
  }

  // ---------- VIEW 4: PROGRESS, OFFICIAL SCORE REPORT, ITEM REVIEW & MISTAKE BANK ----------
  function renderProgress() {
    const d = state.dashboard;
    if (!d) return;

    // Auto-hydrate latest completed mock report from disk history if none is currently open
    if (!state.lastExamReport && d.history && d.history.length > 0) {
      const latestHist = d.history[d.history.length - 1];
      if (latestHist?.examId && !state._hydratingReportId) {
        state._hydratingReportId = latestHist.examId;
        loadExamReportById(latestHist.examId).finally(() => { state._hydratingReportId = null; });
      }
    }

    const enablingList = [
      ["oral_fluency", "Oral Fluency"],
      ["pronunciation", "Pronunciation"],
      ["grammar", "Grammar"],
      ["vocabulary", "Vocabulary"],
      ["spelling", "Spelling"],
      ["written_discourse", "Written Discourse"]
    ];
    const scoredP = hasScore(d);
    const enVals = enablingList.map(([k, label]) => {
      const raw = d.enablingSkills ? d.enablingSkills[k] : null;
      return { key: k, label, val: scoredP && typeof raw === "number" ? raw : null };
    });
    const knownEn = enVals.filter((e) => e.val != null).map((e) => e.val);
    const minEn = knownEn.length ? Math.min(...knownEn) : null;

    // Score trajectory — real completed mocks only
    const realRuns = (d.history || []).filter((h) => typeof h.overallScore === "number");
    const ptsData = realRuns.map((h, i) => ({ label: `Mock ${i + 1}`, score: h.overallScore }));
    if (ptsData.length === 0) ptsData.push({ label: "", score: d.targetBand });
    const minY = Math.min(50, d.targetBand - 10, ...ptsData.map((p) => p.score)) - 3;
    const maxY = Math.max(85, d.targetBand + 8, ...ptsData.map((p) => p.score)) + 3;
    const mapX = (i) => 42 + (i * 330) / Math.max(1, ptsData.length - 1);
    const mapY = (v) => 150 - ((v - minY) / Math.max(1, maxY - minY)) * 124;
    const polyPts = ptsData.map((p, i) => `${mapX(i).toFixed(1)},${mapY(p.score).toFixed(1)}`).join(" ");
    const targetY = mapY(d.targetBand).toFixed(1);

    const nowMs = Date.now();
    const isMistakeDueClient = (m) => {
      if (m.resolved) return false;
      if (!m.nextReviewAt) return true;
      const t = Date.parse(m.nextReviewAt);
      return !Number.isFinite(t) || t <= nowMs;
    };
    const formatDueLabel = (m) => {
      if (isMistakeDueClient(m)) return "Due today";
      const days = Math.max(1, Math.ceil((Date.parse(m.nextReviewAt) - nowMs) / 86400000));
      return `In ${days}d`;
    };
    const openMistakes = (d.mistakes || []).filter((m) => !m.resolved);
    const dueMistakes = openMistakes.filter(isMistakeDueClient);
    const filteredMistakes =
      state.mistakeFilter === "due"
        ? dueMistakes
        : state.mistakeFilter === "all"
          ? openMistakes
          : openMistakes.filter((m) => m.category === state.mistakeFilter);

    const badgeTone = (cat) =>
      cat === "spelling" ? "chip-warn" : cat === "consonants" ? "chip-blue" : cat === "collocations" ? "chip-ok" : "chip-err";

    // Build Spaced-Repetition "Clear 5 Mistakes" Drill Panel
    let mistakeDrillHtml = "";
    if (state.mistakeDrill) {
      const dr = state.mistakeDrill;
      const cur = dr.queue[dr.idx];
      if (!cur) {
        mistakeDrillHtml = `
          <div class="drill-panel no-print">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div>
                <strong style="color:var(--emerald);font-size:16px;">${icon("check")}Done — ${plural(dr.cleared, "mistake")} fixed</strong>
                <div style="font-size:13px;color:var(--muted);margin-top:3px;">Your daily plan has been updated.</div>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="btnCloseDrill">Done</button>
            </div>
          </div>
        `;
      } else {
        const promptHint =
          cur.category === "spelling"
            ? "Type the exact corrected spelling below:"
            : cur.category === "consonants"
              ? "Listen to the crisp final consonant, then type the exact target word to confirm:"
              : cur.category === "collocations"
                ? "Type the exact academic collocation word that belongs in the blank:"
                : "Write a clean, natural 4+ word correction (without memorized template wording):";
        const listenWord = cur.summary.includes("→")
          ? cur.summary.split("→")[1].trim()
          : (/'([^']+)'/.exec(cur.summary)?.[1] || cur.summary);
        mistakeDrillHtml = `
          <div class="drill-panel no-print">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <strong style="color:var(--blue);">Fix mistakes · ${dr.idx + 1} of ${dr.queue.length}</strong>
                <div class="drill-dots">
                  ${dr.queue.map((_, i) => `<span class="drill-dot ${i < dr.idx ? "done" : i === dr.idx ? "current" : ""}"></span>`).join("")}
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-ghost" id="btnCloseDrill">Close</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px;">
              <span class="chip ${badgeTone(cur.category)}">${esc(cur.badge)}</span>
              <strong>${esc(cur.summary.includes("→") ? `${cur.summary.split("→")[0].trim()} → ?` : cur.summary)}</strong>
              ${cur.category === "spelling" || cur.category === "consonants" ? `<button type="button" class="btn btn-sm btn-soft" id="btnDrillAudio" data-listen-word="${esc(listenWord)}">${icon("volume")}Hear the word</button>` : ""}
            </div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">${esc(cur.detail)} — ${promptHint}</div>
            <form class="drill-form" id="mistakeDrillForm" autocomplete="off">
              <input type="text" id="mistakeDrillInput" class="input-area" aria-label="Your correction" placeholder="Type the correct version…" value="${esc(dr.input || "")}" autocapitalize="off" spellcheck="false" />
              <button type="submit" class="btn btn-primary btn-sm" id="btnDrillVerify">Check</button>
              <button type="button" class="btn btn-ghost btn-sm" id="btnDrillSkip">Skip</button>
            </form>
            ${
              dr.lastFeedback
                ? `<div style="margin-top:8px;font-size:12px;font-weight:600;color:${dr.lastFeedback.passed ? "var(--emerald)" : "var(--red)"};">${esc(dr.lastFeedback.feedback)}</div>`
                : ""
            }
          </div>
        `;
      }
    }

    // Build Past Completed Mocks Selector + Official Printable Score Report + Side-by-Side Item Review
    let latestReportHtml = "";
    const historyPillsHtml =
      d.history && d.history.length > 0
        ? `
        <div class="no-print" style="margin-bottom:12px;">
          <div class="field-label" style="margin-bottom:6px;">Your finished mocks — tap one to see its report</div>
          <div class="history-pill-row">
            ${[...d.history]
              .reverse()
              .map((h) => {
                const active = state.lastExamReport?.examId === h.examId;
                const dateLbl = h.completedAt ? new Date(h.completedAt).toLocaleDateString() : "";
                return `<button type="button" class="history-pill ${active ? "active" : ""}" data-load-report="${esc(h.examId)}"><span>${esc(h.title)}</span><span class="chip chip-blue">${h.overallScore}/90</span><span style="font-weight:400;color:var(--muted);">${esc(dateLbl)}</span></button>`;
              })
              .join("")}
          </div>
        </div>
      `
        : "";

    if (state.lastExamReport?.report) {
      const rep = state.lastExamReport.report;
      const reviews = state.lastExamReport.itemReviews || [];
      const activeTarget = getActiveTarget(d);
      const commPairs = [
        ["Speaking", "speaking", rep.communicativeSkills?.speaking?.score],
        ["Writing", "writing", rep.communicativeSkills?.writing?.score],
        ["Reading", "reading", rep.communicativeSkills?.reading?.score],
        ["Listening", "listening", rep.communicativeSkills?.listening?.score]
      ];
      const belowFloor = commPairs.filter(([, key, sc]) => {
        const floor = activeTarget.skillFloors[key] ?? d.targetBand;
        return typeof sc === "number" && sc < floor;
      });
      const anyHighTemplate = reviews.some((r) => r.templateRisk === "high");

      const scoredReviews = reviews.filter((r) => r.scored);
      const filteredReviews = scoredReviews.filter((r) => {
        if (state.reviewFilter === "needs_work") return r.ratio < 0.99;
        if (state.reviewFilter === "perfect") return r.ratio >= 0.99;
        return true;
      });

      const renderReviewItem = (it) => {
        const isOpen = state.expandedReviewIds.has(it.itemId);
        const ratioTone = it.ratio >= 0.75 ? "chip-ok" : it.ratio >= 0.45 ? "chip-warn" : "chip-err";
        const wfdChips = it.wfdSequence
          ? `<div class="word-chips" style="margin-top:8px;">${it.wfdSequence
              .map((tok) => {
                if (tok.status === "matched") return `<span class="chip chip-ok">${esc(tok.word)}</span>`;
                if (tok.status === "spelling_near_miss") return `<span class="chip chip-warn">${esc(tok.submitted)} → ${esc(tok.word)}</span>`;
                if (tok.status === "missed") return `<span class="chip chip-err">[missed: ${esc(tok.word)}]</span>`;
                return `<span class="chip chip-blue">+${esc(tok.word)}</span>`;
              })
              .join("")}</div>`
          : "";
        const blanksChips = it.blanksBreakdown
          ? `<div class="word-chips" style="margin-top:8px;">${it.blanksBreakdown
              .map((b, idx) => `<span class="chip ${b.correct ? "chip-ok" : "chip-err"}">#${idx + 1}: ${esc(b.submitted || "—")}${b.correct ? " ✓" : ` → ${esc(b.expected)}`}</span>`)
              .join("")}</div>`
          : "";
        const inlineCorrs =
          it.inlineCorrections && it.inlineCorrections.length > 0
            ? `<div style="margin-top:8px;font-size:12px;">${it.inlineCorrections
                .slice(0, 4)
                .map((c) => `<div style="color:var(--amber);margin-top:3px;">• <strong>${esc(c.span)}</strong> → ${esc(c.suggestion)} <span style="color:var(--muted);">(${esc(c.why)})</span></div>`)
                .join("")}</div>`
            : "";

        const reviewChip = it.reviewLabel
          ? `<span class="chip ${it.humanReviewed ? "" : "chip-neutral"}"${it.humanReviewed ? ` style="background:var(--violet-soft);color:var(--violet);"` : ""}>${esc(it.reviewLabel)}</span>`
          : (it.humanReviewed ? `<span class="chip" style="background:var(--violet-soft);color:var(--violet);">AI · Post-2025 rubric</span>` : "");

        return `
          <div class="review-item-card">
            <button type="button" class="review-item-head" data-toggle-review="${esc(it.itemId)}" aria-expanded="${isOpen}">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="chip chip-blue">${esc(it.shortTitle)}</span>
                <strong>${esc(it.title)}</strong>
                <span style="font-size:12px;color:var(--muted);">Part ${it.part}</span>
                ${reviewChip}
                ${it.responseMode === "typed" ? `<span class="chip chip-neutral">Typed · content only</span>` : ""}
                ${it.templateRisk === "high" ? `<span class="chip chip-err">Memorised template detected</span>` : ""}
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="chip ${ratioTone}">${it.score} / ${it.maxScore}</span>
                <span class="no-print review-toggle">${isOpen ? "Hide" : "Review"}${icon(isOpen ? "up" : "down")}</span>
              </div>
            </button>
            ${
              isOpen
                ? `
              <div class="review-item-body">
                <div class="review-prompt-box"><strong>Question:</strong> ${esc(fmtBlanks(it.promptPreview))}</div>
                <div class="review-compare">
                  <div class="review-pane">
                    <div class="review-pane-label">Your answer</div>
                    <div class="review-answer-text">${esc(fmtBlanks(it.studentAnswer)) || '<span style="color:var(--muted)">No answer</span>'}</div>
                    ${wfdChips}
                    ${blanksChips}
                    ${inlineCorrs}
                    ${it.acousticReport ? acousticReportHtml(it.acousticReport) : ""}
                    ${recordedPlaybackHtml(`exam:${state.lastExamReport.examId}:${it.itemId}`, "Listen to your exam recording")}
                  </div>
                  <div class="review-pane model">
                    <div class="review-pane-label">Model answer</div>
                    <div class="review-answer-text">${esc(fmtBlanks(it.modelAnswer))}</div>
                    ${
                      it.fixes?.length
                        ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #cce8d8;font-size:12px;color:var(--ink);"><strong>Top fixes:</strong><ul style="margin:4px 0 0 16px;padding:0;">${it.fixes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`
                        : ""
                    }
                  </div>
                </div>
                <div class="no-print" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                  <span style="font-size:12px;color:var(--muted);">${esc(it.summaryNote)}</span>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                    <button type="button" class="btn btn-sm btn-soft" data-coach-explain="${esc(it.itemId)}">${icon("sparkle")}Explain my score</button>
                    <button type="button" class="btn btn-sm btn-ghost loop-toggle ${state.nepaliCoach ? "active" : ""}" data-toggle-nepali="${esc(it.itemId)}" aria-pressed="${state.nepaliCoach}" title="Optional Nepali takeaway inside AI Coach (exam stays 100% English)">नेपालीमा बुझ्नुहोस्${state.nepaliCoach ? " ✓" : ""}</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-open-studio="${esc(it.recommendedStudio)}">Practise this skill</button>
                    <button type="button" class="btn btn-sm btn-primary" data-drill-type="${esc(it.type)}">Try a similar question${icon("right")}</button>
                  </div>
                </div>
                ${(() => {
                  const ck = `${state.lastExamReport.examId}:${it.itemId}:${state.nepaliCoach ? "ne" : "en"}`;
                  const ex = state.coachExplanations[ck] || state.coachExplanations[`${state.lastExamReport.examId}:${it.itemId}:en`];
                  if (!ex) return "";
                  return `
                    <div class="coach-why-box">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                        <strong style="color:var(--blue);">Why you got this score</strong>
                        <span class="chip chip-blue">${ex.mode === "live" ? "Live AI" : "Coach Rubric"}</span>
                      </div>
                      <ul style="margin:0 0 6px 16px;padding:0;">
                        ${(ex.bullets || []).map((b) => `<li>${esc(b)}</li>`).join("")}
                      </ul>
                      <div style="font-weight:600;color:var(--emerald);">Tip: ${esc(ex.tip || "")}</div>
                      ${
                        state.nepaliCoach && ex.nepaliSummary
                          ? `<div class="nepali-coach-callout"><span class="nepali-coach-label">नेपालीमा मुख्य बुँदा (Optional Helper)</span><div>${esc(ex.nepaliSummary)}</div></div>`
                          : ""
                      }
                    </div>
                  `;
                })()}
              </div>
            `
                : ""
            }
          </div>
        `;
      };

      latestReportHtml = `
        <div class="card official-scorecard" id="officialScoreReport">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px;">
            <div>
              <div class="eyebrow">Syfour Prep · Practice score report</div>
              <h2 class="card-title" style="font-size:20px;margin-top:3px;">${esc(state.lastExamReport.title)}</h2>
              <p class="card-sub">${looksAutoHandle(d.displayName) ? "" : `${esc(d.displayName)} · `}Completed ${state.lastExamReport.finishedAt ? new Date(state.lastExamReport.finishedAt).toLocaleString() : "Recently"} · Post-Aug-2025 Rubric</p>
            </div>
            <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnExpandAllReviews">Expand all</button>
              <button type="button" class="btn btn-sm btn-soft" id="btnDownloadReadinessCard">Share Card (.png)</button>
              <button type="button" class="btn btn-sm btn-secondary" id="btnPrintScoreReport">Print / save PDF</button>
            </div>
          </div>

          <div class="scorecard-hero">
            <div style="text-align:center;">
              <div class="scorecard-badge-circle">
                <span class="scorecard-badge-num">${rep.overallScore}</span>
                <span class="scorecard-badge-sub">OVERALL / 90</span>
              </div>
              <div style="margin-top:10px;">
                <span class="chip ${belowFloor.length === 0 ? "chip-ok" : "chip-warn"}">
                  ${belowFloor.length === 0 ? `Clears ${esc(activeTarget.shortLabel)}` : `${plural(belowFloor.length, "skill")} below ${esc(activeTarget.shortLabel)}`}
                </span>
              </div>
            </div>

            <div class="stack-sm">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                <strong style="font-size:14px;">Skills (${esc(floorSummaryPill(activeTarget))})</strong>
                <span class="chip ${anyHighTemplate ? "chip-err" : "chip-ok"}">
                  ${anyHighTemplate ? "Template penalty applied" : "No template penalty"}
                </span>
              </div>
              ${commPairs
                .map(([lbl, key, sc]) => {
                  const floor = activeTarget.skillFloors[key] ?? d.targetBand;
                  const val = typeof sc === "number" ? sc : null;
                  const pct = val !== null ? Math.max(6, Math.min(100, Math.round(((val - 10) / 80) * 100))) : 0;
                  const repFloorPct = Math.max(4, Math.min(98, Math.round(((floor - 10) / 80) * 100)));
                  const gap = val !== null ? val - floor : null;
                  const tone = gap !== null && gap < 0 ? "amber" : "blue";
                  const deltaHtml = gap === null ? "" : gap < 0 ? `<span class="skill-delta gap">${gap}</span>` : `<span class="skill-delta ok">✓</span>`;
                  return `
                    <div class="skill-bar-row">
                      <span class="skill-bar-label">${lbl}<span class="skill-floor-tag">≥${floor}</span></span>
                      <div class="skill-track">
                        <div class="skill-fill ${tone}" style="width:${pct}%"></div>
                        <div class="skill-floor-tick" style="left:${repFloorPct}%" title="Min ${floor}"></div>
                      </div>
                      <div class="skill-val-group">
                        <span class="skill-val" style="color:${gap !== null && gap < 0 ? "var(--amber)" : "var(--ink)"}">${val !== null ? val : "—"}</span>
                        ${deltaHtml}
                      </div>
                    </div>
                  `;
                })
                .join("")}
              <div style="font-size:12px;color:var(--muted);margin-top:4px;">${esc(rep.scalingNote)}</div>
            </div>
          </div>

          <!-- Item-by-Item Side-by-Side Review -->
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin:16px 0 12px;">
            <div>
              <h2 class="card-title" style="margin:0;">Question review · ${plural(scoredReviews.length, "question")}</h2>
              <p class="card-sub">Compare your answer with a model answer, then practise the ones that need work.</p>
            </div>
            <div class="segmented filter-row no-print" role="group" aria-label="Filter questions">
              ${[
                ["all", `All (${scoredReviews.length})`],
                ["needs_work", `Needs work (${scoredReviews.filter((r) => r.ratio < 0.99).length})`],
                ["perfect", `Full marks (${scoredReviews.filter((r) => r.ratio >= 0.99).length})`]
              ]
                .map(([k, lbl]) => `<button type="button" class="seg-btn ${state.reviewFilter === k ? "active" : ""}" aria-pressed="${state.reviewFilter === k}" data-rfilter="${k}">${lbl}</button>`)
                .join("")}
            </div>
          </div>

          <div class="stack-sm">
            ${
              filteredReviews.length === 0
                ? `<div class="coach-callout" style="color:var(--muted);">No items match this filter.</div>`
                : filteredReviews.map(renderReviewItem).join("")
            }
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:14px;padding-top:10px;border-top:1px solid var(--line);">${esc(state.lastExamReport.legalFooter || d.legalFooter || "")}</div>
        </div>
      `;
    } else if (!d.history || d.history.length === 0) {
      latestReportHtml = `
        <div class="card no-print">
          <h2 class="card-title">Your score report appears here</h2>
          <p class="card-sub" style="margin-bottom:12px;">Finish any mock to get a score for each skill and a question-by-question review with model answers.</p>
          <button type="button" class="btn btn-primary btn-sm" id="btnProgressExpress">${icon("play")}Start 25-min Express Mock</button>
        </div>
      `;
    }

    const areaPts = `${mapX(0).toFixed(1)},152 ${polyPts} ${mapX(ptsData.length - 1).toFixed(1)},152`;
    const trajectoryHtml = realRuns.length < 2
      ? `<div class="empty-state empty-compact">
          ${icon("sparkle")}
          <h3>${realRuns.length === 1 ? `First mock: ${realRuns[0].overallScore}/90` : "No mock scores yet"}</h3>
          <p>${realRuns.length === 1 ? "Take one more mock to see your progress line." : "Your progress line appears after your first two mocks."}</p>
          <div><button type="button" class="btn btn-secondary btn-sm" data-go-view="exams">Mock tests${icon("right")}</button></div>
        </div>`
      : null;

    document.getElementById("progressContent").innerHTML = `
      <div class="stack">
        ${historyPillsHtml}
        ${latestReportHtml}

        <div class="grid-equal-2">
          <!-- Left: 6 Enabling Skills Breakdown -->
          <div class="card">
            <h2 class="card-title">Sub-skills</h2>
            <p class="card-sub" style="margin-bottom:14px;">${scoredP ? "From your recent mocks and practice." : "Appear after your first mock."}</p>
            <div class="stack-sm">
              ${enVals
                .map((e) => {
                  if (e.val == null) {
                    return `
                    <div class="enabling-row">
                      <div class="enabling-head"><span>${esc(e.label)}</span><span style="color:var(--muted)">—</span></div>
                      <div class="skill-track skill-bar empty" style="height:7px;"></div>
                    </div>`;
                  }
                  const pct = Math.max(6, Math.min(100, Math.round(((e.val - 10) / 80) * 100)));
                  const isLow = e.val === minEn && e.val < d.targetBand;
                  return `
                    <div class="enabling-row">
                      <div class="enabling-head ${isLow ? "low" : ""}">
                        <span>${esc(e.label)}</span>
                        <span>${e.val}</span>
                      </div>
                      <div class="skill-track" style="height:7px;">
                        <div class="skill-fill ${isLow ? "amber" : "blue"}" style="width:${pct}%"></div>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>

          <!-- Right: Score Trajectory -->
          <div class="card no-print">
            <h2 class="card-title" style="margin-bottom:10px;">Score over time</h2>
            ${trajectoryHtml || `<svg viewBox="0 0 410 185" style="width:100%;height:auto;display:block;" role="img" aria-label="PTE score trajectory chart">
              <defs>
                <linearGradient id="trajGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#1f5bd8" stop-opacity="0.16" />
                  <stop offset="100%" stop-color="#1f5bd8" stop-opacity="0.01" />
                </linearGradient>
              </defs>
              <line x1="42" y1="54" x2="386" y2="54" stroke="#f0f2f6" />
              <line x1="42" y1="103" x2="386" y2="103" stroke="#f0f2f6" />
              <line x1="42" y1="24" x2="42" y2="152" stroke="#e5e8ef" />
              <line x1="42" y1="152" x2="386" y2="152" stroke="#e5e8ef" />
              <polygon points="${areaPts}" fill="url(#trajGrad)" />
              <line x1="42" y1="${targetY}" x2="386" y2="${targetY}" stroke="#9ca3af" stroke-dasharray="4 4" />
              <rect x="48" y="${Number(targetY) - 9}" width="66" height="18" rx="9" fill="#f5f6f8" stroke="#e5e8ef" />
              <text x="81" y="${Number(targetY) + 3.5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#5f6570">Target ${d.targetBand}</text>
              <polyline fill="none" stroke="#1f5bd8" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" points="${polyPts}" />
              ${ptsData
                .map(
                  (p, i) => `
                <circle cx="${mapX(i).toFixed(1)}" cy="${mapY(p.score).toFixed(1)}" r="5" fill="#ffffff" stroke="#1f5bd8" stroke-width="2.5" />
                <text x="${mapX(i).toFixed(1)}" y="${(mapY(p.score) - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#1b1c1e">${p.score}</text>
                <text x="${mapX(i).toFixed(1)}" y="170" text-anchor="middle" font-size="11" fill="#5f6570">${esc(p.label)}</text>
              `
                )
                .join("")}
            </svg>`}
          </div>
        </div>

        <!-- Personal Mistake Bank (Leitner Spaced Repetition) -->
        <div class="card no-print">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
            <div>
              <h2 class="card-title">Mistakes to fix · ${openMistakes.length} <span class="srs-box-pill ${dueMistakes.length > 0 ? "due" : "scheduled"}" style="margin-left:6px;vertical-align:middle;">${dueMistakes.length} due today</span></h2>
              <p class="card-sub">Leitner Spaced Repetition (Boxes 1–4: 1d → 3d → 7d → 21d) across all 22 PTE question types.</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:100%;min-width:0;">
              ${openMistakes.length > 0 && !state.mistakeDrill ? `<button type="button" class="btn btn-primary btn-sm" id="btnStartMistakeDrill">Fix ${Math.min(5, dueMistakes.length || openMistakes.length)} now${icon("right")}</button>` : ""}
              <div class="segmented filter-row" role="group" aria-label="Filter mistakes">
                ${[
                  ["due", `Due Today (${dueMistakes.length})`],
                  ["all", "All"],
                  ["spelling", "Spelling"],
                  ["consonants", "Consonants"],
                  ["collocations", "Collocations"],
                  ["grammar_form", "Grammar"]
                ]
                  .map(([k, lbl]) => `<button type="button" class="seg-btn ${state.mistakeFilter === k ? "active" : ""}" aria-pressed="${state.mistakeFilter === k}" data-mfilter="${k}">${lbl}</button>`)
                  .join("")}
              </div>
            </div>
          </div>

          ${mistakeDrillHtml}

          <div>
            ${
              filteredMistakes.length === 0
                ? `<div class="coach-callout" style="color:var(--muted);">${state.mistakeFilter === "due" && openMistakes.length > 0 ? "All caught up for today! Switch to All to preview upcoming scheduled boxes." : "Nothing here yet. Mistakes from your mocks and practice across all 22 question types will show up here."}</div>`
                : filteredMistakes
                    .map((m) => {
                      const boxNum = m.box || 1;
                      const due = isMistakeDueClient(m);
                      return `
                  <div class="mistake-row">
                    <div class="mistake-left">
                      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                        <span class="chip ${badgeTone(m.category)}">${esc(m.badge)}</span>
                        <span class="srs-box-pill ${due ? "due" : "scheduled"}">Box ${boxNum}/4 · ${esc(formatDueLabel(m))}</span>
                      </div>
                      <div>
                        <div style="font-weight:600;color:var(--ink);">${esc(m.summary)}</div>
                        <div style="font-size:12px;color:var(--muted);">${esc(m.detail)}</div>
                      </div>
                    </div>
                    <div class="mistake-actions srs-review-actions">
                      <button type="button" class="btn btn-sm btn-secondary" data-open-studio="${esc(m.studio)}">Practise</button>
                      <button type="button" class="btn btn-sm btn-soft" data-srs-pass="${esc(m.id)}" title="Advance Leitner box (1d → 3d → 7d → 21d)">${icon("check")}Got it</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-srs-miss="${esc(m.id)}" title="Reset to Box 1 for immediate review">↺ Again</button>
                    </div>
                  </div>
                `;
                    })
                    .join("")
            }
          </div>
        </div>
      </div>
    `;

    bindGoViewButtons();

    document.querySelectorAll("[data-load-report]").forEach((b) => {
      b.onclick = () => loadExamReportById(b.dataset.loadReport);
    });
    const printBtn = document.getElementById("btnPrintScoreReport");
    if (printBtn) printBtn.onclick = () => window.print();
    const shareCardBtn = document.getElementById("btnDownloadReadinessCard");
    if (shareCardBtn) shareCardBtn.onclick = () => downloadReadinessCardPng();
    const expAllBtn = document.getElementById("btnExpandAllReviews");
    if (expAllBtn) {
      expAllBtn.onclick = () => {
        const allIds = (state.lastExamReport?.itemReviews || []).map((r) => r.itemId);
        const allExpanded = allIds.every((id) => state.expandedReviewIds.has(id));
        state.expandedReviewIds = allExpanded ? new Set() : new Set(allIds);
        renderProgress();
      };
    }
    document.querySelectorAll("[data-rfilter]").forEach((b) => {
      b.onclick = () => { state.reviewFilter = b.dataset.rfilter; renderProgress(); };
    });
    document.querySelectorAll("[data-toggle-review]").forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.toggleReview;
        if (state.expandedReviewIds.has(id)) state.expandedReviewIds.delete(id);
        else state.expandedReviewIds.add(id);
        renderProgress();
      };
    });
    document.querySelectorAll("[data-drill-type]").forEach((b) => {
      b.onclick = () => withBusy(b, "Starting…", () => startNewExam({ mode: "targeted_drill", questionTypes: [b.dataset.drillType], includePersonalIntro: false }));
    });
    const progExpress = document.getElementById("btnProgressExpress");
    if (progExpress) progExpress.onclick = () => withBusy(progExpress, "Starting…", () => startNewExam({ mode: "quick_express_mock", includePersonalIntro: false }));

    const startDrillBtn = document.getElementById("btnStartMistakeDrill");
    if (startDrillBtn) {
      startDrillBtn.onclick = () => {
        const pool = dueMistakes.length > 0 ? dueMistakes : openMistakes;
        state.mistakeDrill = {
          queue: pool.slice(0, 5),
          idx: 0,
          cleared: 0,
          input: "",
          lastFeedback: null
        };
        renderProgress();
      };
    }
    const closeDrillBtn = document.getElementById("btnCloseDrill");
    if (closeDrillBtn) {
      closeDrillBtn.onclick = () => { state.mistakeDrill = null; renderProgress(); };
    }
    const drillAudioBtn = document.getElementById("btnDrillAudio");
    if (drillAudioBtn) {
      drillAudioBtn.onclick = () => playStimulusAudio({ text: drillAudioBtn.dataset.listenWord, accent: "en-AU", rate: 0.9 });
    }
    const drillInp = document.getElementById("mistakeDrillInput");
    if (drillInp) drillInp.oninput = (e) => { if (state.mistakeDrill) state.mistakeDrill.input = e.target.value; };
    const drillVerifyBtn = document.getElementById("btnDrillVerify");
    const drillForm = document.getElementById("mistakeDrillForm");
    if (drillForm && drillVerifyBtn && state.mistakeDrill) {
      drillForm.onsubmit = async (ev) => {
        ev.preventDefault();
        const dr = state.mistakeDrill;
        const cur = dr.queue[dr.idx];
        if (!cur) return;
        const attempt = (document.getElementById("mistakeDrillInput")?.value || "").trim();
        dr.input = attempt;
        if (!attempt) { toast("Type your correction first", "info"); return; }
        await withBusy(drillVerifyBtn, "Checking…", async () => {
          try {
            const out = await api("/api/student/mistakes/drill-check", { learnerId: LEARNER_ID, mistakeId: cur.id, attemptText: attempt });
            if (out.passed) {
              dr.cleared += 1;
              dr.idx += 1;
              dr.input = "";
              dr.lastFeedback = null;
              const boxMsg = out.mistake?.resolved ? "Mastered & cleared!" : `Moved to Box ${out.mistake?.box || 2}/4`;
              toast(out.feedback || boxMsg, "ok");
              await refreshDashboard().catch(() => {});
            } else {
              dr.lastFeedback = out;
            }
          } catch (err) {
            toast(`Couldn't check: ${err.message}`, "err");
          }
        });
        renderProgress();
        const inp = document.getElementById("mistakeDrillInput");
        if (inp) inp.focus();
      };
    }
    const drillSkipBtn = document.getElementById("btnDrillSkip");
    if (drillSkipBtn && state.mistakeDrill) {
      drillSkipBtn.onclick = () => {
        state.mistakeDrill.idx += 1;
        state.mistakeDrill.input = "";
        state.mistakeDrill.lastFeedback = null;
        renderProgress();
      };
    }

    const fetchCoachExplain = async (itemId) => {
      if (!state.lastExamReport?.examId) return;
      const out = await api(`/api/exam/${encodeURIComponent(state.lastExamReport.examId)}/coach-explain`, {
        itemId,
        nepaliCoach: state.nepaliCoach
      });
      state.coachExplanations[`${state.lastExamReport.examId}:${itemId}:${state.nepaliCoach ? "ne" : "en"}`] = out;
    };

    document.querySelectorAll("[data-coach-explain]").forEach((b) => {
      b.onclick = async () => {
        if (!state.lastExamReport?.examId) return;
        const itemId = b.dataset.coachExplain;
        await withBusy(b, "Explaining…", async () => {
          try {
            await fetchCoachExplain(itemId);
          } catch (err) {
            toast(`Couldn't get an explanation: ${err.message}`, "err");
          }
        });
        renderProgress();
      };
    });

    document.querySelectorAll("[data-toggle-nepali]").forEach((b) => {
      b.onclick = async () => {
        state.nepaliCoach = !state.nepaliCoach;
        try { localStorage.setItem("syfour_pte_nepali_coach", state.nepaliCoach ? "1" : "0"); } catch {}
        const itemId = b.dataset.toggleNepali;
        const alreadyLoaded = Boolean(
          state.coachExplanations[`${state.lastExamReport?.examId}:${itemId}:en`] ||
          state.coachExplanations[`${state.lastExamReport?.examId}:${itemId}:ne`]
        );
        if (state.nepaliCoach && alreadyLoaded && itemId) {
          await withBusy(b, "लोड हुँदैछ…", async () => {
            try { await fetchCoachExplain(itemId); } catch {}
          });
        }
        toast(state.nepaliCoach ? "नेपालीमा बुझ्नुहोस् enabled in AI Coach" : "Nepali Coach helper hidden", "info");
        renderProgress();
      };
    });

    document.querySelectorAll("[data-mfilter]").forEach((b) => {
      b.onclick = () => { state.mistakeFilter = b.dataset.mfilter; renderProgress(); };
    });
    document.querySelectorAll("[data-open-studio]").forEach((b) => {
      b.onclick = () => { goStudio(b.dataset.openStudio); };
    });
    const reviewMistake = (btn, mistakeId, passed) =>
      withBusy(btn, "Saving…", async () => {
        try {
          const out = await api(`/api/student/mistakes/${encodeURIComponent(mistakeId)}/review`, {
            learnerId: LEARNER_ID,
            passed
          });
          if (passed) {
            toast(out.mistake?.resolved ? "Mastered Box 4 — cleared!" : `Scheduled for Box ${out.mistake?.box || 2}/4`, "ok");
          } else {
            toast("Reset to Box 1 — due for immediate review", "info");
          }
          await refreshDashboard();
          renderProgress();
        } catch (err) {
          toast(`Couldn't update review schedule: ${err.message}`, "err");
        }
      });
    document.querySelectorAll("[data-srs-pass]").forEach((b) => {
      b.onclick = () => reviewMistake(b, b.dataset.srsPass, true);
    });
    document.querySelectorAll("[data-srs-miss]").forEach((b) => {
      b.onclick = () => reviewMistake(b, b.dataset.srsMiss, false);
    });
    document.querySelectorAll("[data-resolve-mistake]").forEach((b) => {
      b.onclick = () => reviewMistake(b, b.dataset.resolveMistake, true);
    });
  }

  // ---------- Shareable Readiness Card (.png) Generator ----------
  function downloadReadinessCardPng() {
    const rep = state.lastExamReport?.report;
    const d = state.dashboard;
    if (!rep || !d) {
      toast("Finish a mock first to generate your Readiness Card", "info");
      return;
    }
    try {
      const target = getActiveTarget(d);
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext("2d");
      if (!ctx) { toast("Canvas export unavailable in this browser", "err"); return; }

      // Background
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, 1200, 630);
      const grad = ctx.createLinearGradient(0, 0, 1200, 630);
      grad.addColorStop(0, "#172554");
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 630);

      // Card container
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(44, 40, 1112, 550, 24);
      ctx.fill();

      // Header
      ctx.fillStyle = "#1f5bd8";
      ctx.font = "700 22px Inter, system-ui, sans-serif";
      ctx.fillText("SYFOUR PREP · PTE ACADEMIC (POST-AUG-2025)", 88, 102);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 36px Inter, system-ui, sans-serif";
      const titleLine = state.lastExamReport.title || "Practice Readiness Report";
      ctx.fillText(titleLine.slice(0, 44), 88, 150);
      ctx.fillStyle = "#64748b";
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      const who = looksAutoHandle(d.displayName) ? "PTE Candidate" : d.displayName;
      ctx.fillText(`${who} · Target: ${target.shortLabel} (${floorSummaryPill(target)})`, 88, 186);

      // Overall score circle
      ctx.fillStyle = "#eff6ff";
      ctx.beginPath();
      ctx.arc(210, 360, 104, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#1f5bd8";
      ctx.stroke();
      ctx.fillStyle = "#1f5bd8";
      ctx.font = "800 84px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(rep.overallScore), 210, 380);
      ctx.fillStyle = "#475569";
      ctx.font = "700 18px Inter, system-ui, sans-serif";
      ctx.fillText("OVERALL / 90", 210, 414);
      ctx.textAlign = "left";

      // 4 Communicative Skills bars
      const skills = [
        ["Speaking", "speaking", rep.communicativeSkills?.speaking?.score],
        ["Writing", "writing", rep.communicativeSkills?.writing?.score],
        ["Reading", "reading", rep.communicativeSkills?.reading?.score],
        ["Listening", "listening", rep.communicativeSkills?.listening?.score]
      ];
      skills.forEach(([label, key, val], idx) => {
        const y = 250 + idx * 72;
        const floor = target.skillFloors[key] ?? d.targetBand;
        const scoreNum = typeof val === "number" ? val : null;
        const pass = scoreNum !== null && scoreNum >= floor;

        ctx.fillStyle = "#0f172a";
        ctx.font = "700 22px Inter, system-ui, sans-serif";
        ctx.fillText(`${label}`, 380, y + 20);
        ctx.fillStyle = "#64748b";
        ctx.font = "600 16px Inter, system-ui, sans-serif";
        ctx.fillText(`Floor ≥${floor}`, 380, y + 42);

        // Track
        const barX = 520;
        const barW = 470;
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.roundRect(barX, y + 8, barW, 24, 12);
        ctx.fill();

        if (scoreNum !== null) {
          const frac = Math.max(0.06, Math.min(1, (scoreNum - 10) / 80));
          ctx.fillStyle = pass ? "#059669" : "#d97706";
          ctx.beginPath();
          ctx.roundRect(barX, y + 8, Math.round(barW * frac), 24, 12);
          ctx.fill();
        }
        // Floor marker tick
        const floorX = barX + Math.round(barW * Math.max(0.05, Math.min(0.98, (floor - 10) / 80)));
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(floorX - 2, y + 2, 4, 36);

        ctx.fillStyle = pass ? "#059669" : "#b45309";
        ctx.font = "800 28px Inter, system-ui, sans-serif";
        ctx.fillText(scoreNum !== null ? String(scoreNum) : "—", 1015, y + 28);
      });

      // Footer
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 15px Inter, system-ui, sans-serif";
      ctx.fillText("pte.syfour.online · Independent AI self-study practice tool. Not affiliated with Pearson PLC.", 88, 558);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `syfour-pte-readiness-${rep.overallScore}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("Readiness Card downloaded (.png)", "ok");
    } catch (err) {
      toast(`Could not export card: ${err.message}`, "err");
    }
  }

  // ---------- VIEW 5: PRIVATE TELEMETRY & INSIGHTS DASHBOARD (#/admin) ----------
  const ADMIN_KEY_STORAGE = "syfour_pte_admin_key";
  function getStoredAdminKey() {
    try { return sessionStorage.getItem(ADMIN_KEY_STORAGE) || ""; } catch { return ""; }
  }
  function setStoredAdminKey(val) {
    try {
      if (val) sessionStorage.setItem(ADMIN_KEY_STORAGE, val);
      else sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {}
  }

  async function loadAdminTelemetry(passcode) {
    const key = String(passcode || getStoredAdminKey() || "").trim();
    if (!key) {
      state.adminData = null;
      state.adminError = "";
      renderAdmin();
      return;
    }
    state.adminLoading = true;
    state.adminError = "";
    renderAdmin();
    try {
      const data = await api("/api/admin/telemetry", undefined, { "x-admin-key": key });
      setStoredAdminKey(key);
      state.adminData = data;
      state.adminError = "";
    } catch (err) {
      state.adminData = null;
      if (err.status === 401 || err.status === 403) {
        setStoredAdminKey("");
        state.adminError = "Invalid admin passcode. Please try again.";
      } else {
        state.adminError = `Failed to load telemetry: ${err.message}`;
      }
    } finally {
      state.adminLoading = false;
      renderAdmin();
    }
  }

  function renderAdminTable(rows, columns, emptyMsg) {
    if (!Array.isArray(rows) || rows.length === 0) {
      return `<div class="coach-callout" style="color:var(--muted);">${esc(emptyMsg)}</div>`;
    }
    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
          <tbody>
            ${rows.map((r) => `<tr>${columns.map((c) => `<td>${esc(c.format ? c.format(r[c.key], r) : (r[c.key] ?? "—"))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function renderAdmin() {
    const root = document.getElementById("adminContent");
    if (!root) return;
    const savedKey = getStoredAdminKey();
    if (!state.adminData && savedKey && !state.adminLoading && !state.adminError) {
      loadAdminTelemetry(savedKey);
      return;
    }

    if (!state.adminData) {
      root.innerHTML = `
        <div class="card" style="max-width:520px;">
          <h2 class="card-title">Operator Passcode Required</h2>
          <p class="card-sub" style="margin-bottom:12px;">Enter your Syfour Prep Telemetry passcode to view live sessions, conversion funnel, API latency, error logs, and microphone telemetry.</p>
          <form id="adminUnlockForm" class="sync-input-row" autocomplete="off">
            <input type="password" id="adminKeyInput" class="input-area input-compact" placeholder="Enter admin passcode…" ${state.adminLoading ? "disabled" : ""} />
            <button type="submit" class="btn btn-primary" id="btnAdminUnlock" ${state.adminLoading ? "disabled" : ""}>${state.adminLoading ? "Checking…" : "Unlock"}</button>
          </form>
          ${state.adminError ? `<div class="modal-status" style="color:var(--red);margin-top:8px;">${esc(state.adminError)}</div>` : ""}
        </div>`;
      const form = document.getElementById("adminUnlockForm");
      if (form) {
        form.onsubmit = (ev) => {
          ev.preventDefault();
          const val = (document.getElementById("adminKeyInput")?.value || "").trim();
          if (!val) return;
          loadAdminTelemetry(val);
        };
      }
      return;
    }

    const d = state.adminData;
    const s = d.summary || {};
    root.innerHTML = `
      <div class="stack">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
          <span class="chip chip-ok">Unlocked · ${esc(d.appVersion || APP_VERSION)} · ${d.generatedAt ? new Date(d.generatedAt).toLocaleString() : ""}</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-sm btn-secondary" id="btnAdminRefresh">Refresh Live Data</button>
            <button type="button" class="btn btn-sm btn-ghost" id="btnAdminLock">Lock Dashboard</button>
          </div>
        </div>

        <div class="admin-kpi-grid">
          <div class="admin-kpi-card"><div class="admin-kpi-val">${s.totalLearners ?? 0}</div><div class="admin-kpi-label">Total Learners</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val">${s.authenticatedAccounts ?? 0}</div><div class="admin-kpi-label">Signed-In Accounts</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val">${s.examsStarted ?? 0}</div><div class="admin-kpi-label">Exams Started</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val">${s.examsCompleted ?? 0}</div><div class="admin-kpi-label">Exams Completed</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.testerNotesCount || 0) > 0 ? "var(--blue)" : "var(--ink)"};">${s.testerNotesCount ?? 0}</div><div class="admin-kpi-label">Tester Bug Notes</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.bugSignalsCount || 0) > 0 ? "var(--amber)" : "var(--emerald)"};">${s.bugSignalsCount ?? 0}</div><div class="admin-kpi-label">Auto Bug Signals</div></div>
          <div class="admin-kpi-card"><div class="admin-kpi-val" style="color:${(s.activeErrorSignatures || 0) > 0 ? "var(--red)" : "var(--emerald)"};">${s.activeErrorSignatures ?? 0}</div><div class="admin-kpi-label">Error Signatures</div></div>
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">Tester Issue Reports (Flag Issue Button)</h2>
          ${renderAdminTable(d.testerFeedback, [
            { key: "created_at", label: "Time", format: (v) => (v ? String(v).slice(5, 16).replace("T", " ") : "—") },
            { key: "learner_id", label: "Tester" },
            { key: "view", label: "View" },
            { key: "payload", label: "Category", format: (p) => p?.category || "—" },
            { key: "payload", label: "Note", format: (p) => String(p?.note || "—").slice(0, 110) },
            { key: "payload", label: "Context", format: (p) => [p?.exam?.itemType, p?.studio, p?.vw ? `${p.vw}x${p.vh}` : "", p?.overflowPx ? `ovf:${p.overflowPx}px` : ""].filter(Boolean).join(" · ") || "—" },
            { key: "ua_class", label: "Device" }
          ], "No tester issue notes submitted yet — click 'Flag issue' at bottom-right anytime to log one.")}
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">Automated Bug-Hunter Signals (Collisions, Overflows, Text Leaks, Stalls, Rage Clicks)</h2>
          ${renderAdminTable(d.bugSignals, [
            { key: "created_at", label: "Time", format: (v) => (v ? String(v).slice(5, 16).replace("T", " ") : "—") },
            { key: "kind", label: "Signal" },
            { key: "view", label: "View" },
            { key: "learner_id", label: "Learner" },
            { key: "payload", label: "Detail", format: (p) => String(p?.reason || p?.text || p?.message || p?.src || p?.target?.id || p?.target?.text || JSON.stringify(p || {})).slice(0, 95) },
            { key: "ua_class", label: "Device" }
          ], "Zero automated bug signals detected! 🎉")}
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Recording &amp; Acoustic Diagnostics</h2>
            ${renderAdminTable(d.recordingDiagnostics, [
              { key: "created_at", label: "Time", format: (v) => (v ? String(v).slice(5, 16).replace("T", " ") : "—") },
              { key: "payload", label: "Context", format: (p) => p?.context || "—" },
              { key: "payload", label: "Mime", format: (p) => String(p?.mime || "—").split(";")[0] },
              { key: "payload", label: "Size / Dur", format: (p) => `${p?.bytes ? Math.round(p.bytes / 1024) + "KB" : "—"} · ${p?.durationSec ?? "—"}s${p?.tooShort ? " (SHORT)" : ""}` },
              { key: "payload", label: "Silence / Gaps", format: (p) => p?.silenceRatio != null ? `${Math.round(p.silenceRatio * 100)}% · 3s:${p.cutoffGaps ?? 0} · max:${p.maxPauseSec ?? 0}s` : "—" },
              { key: "ua_class", label: "Device" }
            ], "No microphone recordings logged yet.")}
          </div>

          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Per-Item Exam Outcomes</h2>
            ${renderAdminTable(d.examOutcomes, [
              { key: "created_at", label: "Time", format: (v) => (v ? String(v).slice(5, 16).replace("T", " ") : "—") },
              { key: "payload", label: "Type", format: (p) => p?.itemType || "—" },
              { key: "payload", label: "Mode", format: (p) => `${p?.responseMode || "—"} (${p?.mode || "—"})` },
              { key: "payload", label: "Score", format: (p) => p?.score != null ? `${p.score}/${p.maxScore}` : "—" },
              { key: "payload", label: "Time / Lat", format: (p) => `${p?.timeOnItemMs ? Math.round(p.timeOnItemMs / 1000) + "s" : "—"} · ${p?.latencyMs ?? "—"}ms` }
            ], "No per-item exam outcomes logged yet.")}
          </div>
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Active Learner Profiles</h2>
            ${renderAdminTable(d.profiles, [
              { key: "learner_id", label: "Learner ID" },
              { key: "display_name", label: "Name" },
              { key: "auth_email", label: "Email" },
              { key: "target_preset", label: "Preset" },
              { key: "updated_at", label: "Updated", format: (v) => (v ? String(v).slice(0, 16).replace("T", " ") : "—") }
            ], "No learner profiles recorded yet.")}
          </div>

          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Recent Mock Exams</h2>
            ${renderAdminTable(d.recentExams, [
              { key: "id", label: "Exam ID" },
              { key: "learner_id", label: "Learner" },
              { key: "mode", label: "Mode" },
              { key: "status", label: "Status" },
              { key: "finished_at", label: "Finished", format: (v) => (v ? String(v).slice(0, 16).replace("T", " ") : "In Progress") }
            ], "No mock exams recorded yet.")}
          </div>
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Daily Conversion Funnel (NPT)</h2>
            ${renderAdminTable(d.funnel, [
              { key: "day_npt", label: "Day (NPT)" },
              { key: "sessions", label: "Sessions" },
              { key: "opened_learn", label: "Learn" },
              { key: "did_learn_check", label: "Drill Check" },
              { key: "started_exam", label: "Exam Start" },
              { key: "completed_exam", label: "Exam Done" },
              { key: "sessions_with_errors", label: "Err Sess" }
            ], "No funnel rows yet.")}
          </div>

          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Microphone &amp; Audio Telemetry</h2>
            ${renderAdminTable(d.micStats, [
              { key: "ua_class", label: "Device / Browser" },
              { key: "requests", label: "Prompts" },
              { key: "granted", label: "Granted" },
              { key: "denied", label: "Denied" },
              { key: "no_device", label: "No Mic" },
              { key: "p50_prompt_ms", label: "p50 (ms)" }
            ], "No microphone diagnostics recorded yet.")}
          </div>
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">API Route Latency &amp; Error Rates</h2>
          ${renderAdminTable(d.apiRoutes, [
            { key: "source", label: "Src" },
            { key: "method", label: "Method" },
            { key: "route", label: "Route" },
            { key: "requests", label: "Requests" },
            { key: "errors", label: "Errors" },
            { key: "error_pct", label: "Err %" },
            { key: "p50_ms", label: "p50 (ms)" },
            { key: "p95_ms", label: "p95 (ms)" }
          ], "No API telemetry rows yet.")}
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">Recent Client &amp; Server Errors</h2>
          ${renderAdminTable(d.errors, [
            { key: "source", label: "Src" },
            { key: "kind", label: "Kind" },
            { key: "signature", label: "Signature", format: (v) => String(v || "").slice(0, 95) },
            { key: "occurrences", label: "Hits" },
            { key: "last_ua_class", label: "Device" }
          ], "Zero errors logged! 🎉")}
        </div>
      </div>
    `;
    const refBtn = document.getElementById("btnAdminRefresh");
    if (refBtn) refBtn.onclick = () => loadAdminTelemetry(getStoredAdminKey());
    const lockBtn = document.getElementById("btnAdminLock");
    if (lockBtn) {
      lockBtn.onclick = () => {
        setStoredAdminKey("");
        state.adminData = null;
        state.adminError = "";
        renderAdmin();
      };
    }
  }

  // ---------- Real Supabase Auth (Email/Password + Magic Link + Guest Migration) ----------
  function getSupabaseAuthCfg() {
    const a = state.config?.auth;
    if (a && a.enabled && a.supabaseUrl && a.supabaseAnonKey) return a;
    return null;
  }

  async function supabaseAuthRequest(endpoint, body, accessToken) {
    const cfg = getSupabaseAuthCfg();
    if (!cfg) throw new Error("Cloud account auth is not configured on this server (local offline mode).");
    const headers = {
      apikey: cfg.supabaseAnonKey,
      "Content-Type": "application/json"
    };
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    const res = await fetch(`${cfg.supabaseUrl}/auth/v1/${endpoint}`, {
      method: "POST",
      headers,
      body: body !== undefined ? JSON.stringify(body) : "{}"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.msg || data.error_description || data.message || `Auth request failed (${res.status})`);
    }
    return data;
  }

  async function completeAuthSession(accessToken, refreshToken, email) {
    saveAuthSession({ accessToken, refreshToken: refreshToken || null, email: email || "" });
    const linked = await api("/api/auth/link", { guestLearnerId: LEARNER_ID });
    if (linked?.learnerId) {
      LEARNER_ID = linked.learnerId;
      try { localStorage.setItem("syfour_pte_learner_id", LEARNER_ID); } catch {}
    }
    saveAuthSession({
      accessToken,
      refreshToken: refreshToken || null,
      email: linked?.authEmail || linked?.email || email || ""
    });
    state.lastExamReport = null;
    state.mistakeDrill = null;
    state.coachExplanations = {};
    await refreshDashboard();
    syncAuthModalUi();
    return linked;
  }

  async function handleSupabaseHashCallback(rawHash) {
    try {
      const params = new URLSearchParams(rawHash.replace(/^#/, ""));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (accessToken) {
        try { history.replaceState(null, "", "#/home"); } catch {}
        const linked = await completeAuthSession(accessToken, refreshToken, "");
        toast(`Signed in as ${linked?.authEmail || "verified account"}`, "ok");
      }
    } catch (err) {
      toast(`Could not finish sign-in: ${err.message}`, "err");
    }
    setView("home", { fromHash: true });
  }

  function syncAuthModalUi() {
    const signedIn = Boolean(state.auth?.accessToken);
    const badge = document.getElementById("profAuthBadge");
    const signedBox = document.getElementById("profAuthSignedIn");
    const formWrap = document.getElementById("profAuthFormWrap");
    const emailTxt = document.getElementById("profAuthEmailText");
    const pwdWrap = document.getElementById("authPasswordWrap");
    const submitBtn = document.getElementById("btnAuthSubmit");
    const hintEl = document.getElementById("authModeHint");
    const statusEl = document.getElementById("authStatusLine");

    if (badge) {
      badge.textContent = signedIn ? "Signed In" : "Guest Mode";
      badge.className = `chip ${signedIn ? "chip-ok" : "chip-neutral"}`;
    }
    if (signedBox) signedBox.classList.toggle("hidden", !signedIn);
    if (formWrap) formWrap.classList.toggle("hidden", signedIn);
    if (emailTxt) emailTxt.textContent = state.auth?.email || state.dashboard?.authEmail || "Verified Account";
    if (statusEl && !statusEl.dataset.keep) statusEl.textContent = "";

    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      const active = b.dataset.authTab === state.authTab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (pwdWrap) pwdWrap.classList.toggle("hidden", state.authTab === "magic");
    if (submitBtn) {
      submitBtn.textContent =
        state.authTab === "signup"
          ? "Create Account"
          : state.authTab === "magic"
            ? "Send Magic Link"
            : "Sign In";
    }
    if (hintEl) {
      hintEl.textContent =
        state.authTab === "magic"
          ? "We email a 1-click sign-in link to your inbox."
          : "Guest progress transfers automatically.";
    }
  }

  // ---------- Profile, Exam Countdown, PIN Lock & Cross-Device Handle Switch Modal ----------
  function syncPinModalUi(d) {
    const locked = Boolean(d?.pinProtected);
    const badge = document.getElementById("profPinBadge");
    const curWrap = document.getElementById("profCurrentPinWrap");
    const savePinBtn = document.getElementById("btnSavePin");
    const remPinBtn = document.getElementById("btnRemovePin");
    if (badge) {
      badge.textContent = locked ? "PIN Locked" : "Unlocked";
      badge.className = `chip ${locked ? "chip-ok" : "chip-neutral"}`;
    }
    if (curWrap) curWrap.classList.toggle("hidden", !locked);
    if (savePinBtn) savePinBtn.textContent = locked ? "Change PIN" : "Set PIN";
    if (remPinBtn) remPinBtn.classList.toggle("hidden", !locked);
    const curInp = document.getElementById("profCurrentPinInput");
    const newInp = document.getElementById("profNewPinInput");
    if (curInp) curInp.value = "";
    if (newInp) newInp.value = "";
  }

  function openProfileModal() {
    const d = state.dashboard;
    const activeTarget = getActiveTarget(d);
    document.getElementById("profNameInput").value = d?.displayName || "";
    document.getElementById("profDateInput").value = d?.examDate || "";
    const presetSel = document.getElementById("profPresetSelect");
    if (presetSel) {
      if (Array.isArray(d?.visaTargetPresets) && d.visaTargetPresets.length > 0 && presetSel.options.length !== d.visaTargetPresets.length) {
        presetSel.innerHTML = d.visaTargetPresets
          .map((p) => `<option value="${esc(p.id)}">${esc(p.label)} (${floorSummaryPill(p)})</option>`)
          .join("");
      }
      presetSel.value = activeTarget.id;
    }
    syncAuthModalUi();
    syncPinModalUi(d);
    const nepaliChk = document.getElementById("profNepaliCoachToggle");
    if (nepaliChk) nepaliChk.checked = Boolean(state.nepaliCoach);
    document.getElementById("profCurrentId").textContent = LEARNER_ID;
    document.getElementById("profSwitchInput").value = "";
    const swPinWrap = document.getElementById("profSwitchPinWrap");
    const swPinInp = document.getElementById("profSwitchPinInput");
    if (swPinWrap) swPinWrap.classList.add("hidden");
    if (swPinInp) swPinInp.value = "";
    document.getElementById("profModalStatus").textContent = "";
    profileReturnFocus = document.activeElement;
    document.getElementById("profileModal").classList.remove("hidden");
    try { history.pushState({ modal: "profile" }, "", location.hash || "#/home"); } catch {}
    const first = document.getElementById("profNameInput");
    if (first) setTimeout(() => first.focus(), 30);
  }

  let profileReturnFocus = null;
  function isProfileOpen() {
    const m = document.getElementById("profileModal");
    return !!(m && !m.classList.contains("hidden"));
  }
  function closeProfileModal(fromPop) {
    if (!isProfileOpen()) return;
    document.getElementById("profileModal").classList.add("hidden");
    try { profileReturnFocus && profileReturnFocus.focus(); } catch {}
    if (!fromPop && history.state && history.state.modal === "profile") { try { history.back(); } catch {} }
  }

  function bindGoViewButtons() {
    document.querySelectorAll("[data-go-view]").forEach((btn) => {
      btn.onclick = () => setView(btn.dataset.goView);
    });
  }

  // ---------- Event Wiring & Startup ----------
  document.getElementById("btnOpenProfileModal").addEventListener("click", openProfileModal);
  document.getElementById("btnMobileProfile").addEventListener("click", openProfileModal);
  document.getElementById("btnCloseProfileModal").addEventListener("click", () => closeProfileModal());
  document.getElementById("profileModal").addEventListener("click", (ev) => {
    if (ev.target && ev.target.id === "profileModal") closeProfileModal();
  });

  // Delegated audio volume slider handler
  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t && t.classList && t.classList.contains("aplayer-vol-range")) {
      const vol = Math.max(0, Math.min(1, Number(t.value) / 100));
      state.audioVolume = vol;
      if (activeAudioEl) {
        try { activeAudioEl.volume = vol; } catch {}
      }
      document.querySelectorAll(".aplayer-vol-range").forEach((r) => { if (r !== t) r.value = String(Math.round(vol * 100)); });
    }
  });

  const nepaliProfileChk = document.getElementById("profNepaliCoachToggle");
  if (nepaliProfileChk) {
    nepaliProfileChk.addEventListener("change", () => {
      state.nepaliCoach = Boolean(nepaliProfileChk.checked);
      try { localStorage.setItem("syfour_pte_nepali_coach", state.nepaliCoach ? "1" : "0"); } catch {}
    });
  }

  const saveProfileBtn = document.getElementById("btnSaveProfile");
  saveProfileBtn.addEventListener("click", () => withBusy(saveProfileBtn, "Saving…", async () => {
    const displayName = document.getElementById("profNameInput").value.trim();
    const examDate = document.getElementById("profDateInput").value.trim() || null;
    const targetPreset = document.getElementById("profPresetSelect").value;
    const statusEl = document.getElementById("profModalStatus");
    if (nepaliProfileChk) {
      state.nepaliCoach = Boolean(nepaliProfileChk.checked);
      try { localStorage.setItem("syfour_pte_nepali_coach", state.nepaliCoach ? "1" : "0"); } catch {}
    }
    try {
      await api("/api/student/profile", { learnerId: LEARNER_ID, displayName, examDate, targetPreset });
      await refreshDashboard();
      closeProfileModal();
      toast("Profile saved", "ok");
    } catch (err) {
      statusEl.textContent = `Couldn't save: ${err.message}`;
    }
  }));

  document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.authTab = btn.dataset.authTab || "signin";
      const st = document.getElementById("authStatusLine");
      if (st) { st.dataset.keep = ""; st.textContent = ""; }
      syncAuthModalUi();
    });
  });

  const authSubmitBtn = document.getElementById("btnAuthSubmit");
  if (authSubmitBtn) {
    authSubmitBtn.addEventListener("click", () => {
      const email = (document.getElementById("authEmailInput")?.value || "").trim().toLowerCase();
      const password = document.getElementById("authPasswordInput")?.value || "";
      const statusEl = document.getElementById("authStatusLine");
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (statusEl) statusEl.textContent = "Enter a valid email address.";
        document.getElementById("authEmailInput")?.focus();
        return;
      }
      if (state.authTab !== "magic" && password.length < 6) {
        if (statusEl) statusEl.textContent = "Password must be at least 6 characters.";
        document.getElementById("authPasswordInput")?.focus();
        return;
      }
      const busyLbl =
        state.authTab === "signup"
          ? "Creating account…"
          : state.authTab === "magic"
            ? "Sending link…"
            : "Signing in…";
      return withBusy(authSubmitBtn, busyLbl, async () => {
        try {
          if (state.authTab === "magic") {
            await supabaseAuthRequest("otp", {
              email,
              create_user: false,
              options: { emailRedirectTo: `${location.origin}${location.pathname}` }
            });
            if (statusEl) {
              statusEl.dataset.keep = "1";
              statusEl.textContent = `Magic link sent to ${email}. Click the link in your inbox to sign in.`;
            }
            toast("Magic link sent — check your inbox", "ok");
            return;
          }
          if (state.authTab === "signup") {
            const data = await api("/api/auth/signup", { email, password });
            if (data.access_token) {
              const linked = await completeAuthSession(data.access_token, data.refresh_token, data.user?.email || email);
              if (statusEl) {
                statusEl.dataset.keep = "1";
                statusEl.textContent = linked?.migrated
                  ? "Account created & your guest progress has been migrated!"
                  : "Account created & synced!";
              }
              toast("Account created and signed in", "ok");
            } else {
              if (statusEl) {
                statusEl.dataset.keep = "1";
                statusEl.textContent = data.message || `Check ${email} to confirm your account, then sign in.`;
              }
              toast("Account created — sign in to continue", "info");
            }
            return;
          }
          // Sign In (password grant)
          const data = await supabaseAuthRequest("token?grant_type=password", { email, password });
          if (!data.access_token) throw new Error("Sign-in succeeded without a session token.");
          const linked = await completeAuthSession(data.access_token, data.refresh_token, data.user?.email || email);
          if (statusEl) {
            statusEl.dataset.keep = "1";
            statusEl.textContent = linked?.migrated
              ? "Signed in & merged your guest progress!"
              : "Signed in and synced!";
          }
          toast(`Signed in as ${linked?.authEmail || email}`, "ok");
        } catch (err) {
          if (statusEl) {
            statusEl.dataset.keep = "1";
            statusEl.textContent = err.message;
          }
        }
      });
    });
  }

  const authSignOutBtn = document.getElementById("btnAuthSignOut");
  if (authSignOutBtn) {
    authSignOutBtn.addEventListener("click", () =>
      withBusy(authSignOutBtn, "Signing out…", async () => {
        const tok = state.auth?.accessToken;
        if (tok && getSupabaseAuthCfg()) {
          await supabaseAuthRequest("logout", {}, tok).catch(() => {});
        }
        saveAuthSession(null);
        // Switch back to a fresh local guest handle so signed-out browser stays separate
        LEARNER_ID = "student_" + Math.random().toString(36).slice(2, 8);
        try { localStorage.setItem("syfour_pte_learner_id", LEARNER_ID); } catch {}
        state.lastExamReport = null;
        state.mistakeDrill = null;
        state.coachExplanations = {};
        await refreshDashboard();
        syncAuthModalUi();
        toast("Signed out · switched to Guest Mode", "info");
      })
    );
  }

  const exportBtn = document.getElementById("btnExportProgress");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const d = state.dashboard;
      if (!d) { toast("Dashboard still loading", "info"); return; }
      const snapshot = {
        schemaVersion: 1,
        appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(),
        learnerId: LEARNER_ID,
        displayName: d.displayName,
        targetBand: d.targetBand,
        targetPreset: d.targetPreset,
        examDate: d.examDate || null,
        mistakes: d.mistakes || [],
        history: d.history || []
      };
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `syfour-pte-${LEARNER_ID}-backup.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      document.getElementById("profModalStatus").textContent = "Progress backup downloaded (.json).";
      toast("Progress exported (.json)", "ok");
    });
  }

  const importBtn = document.getElementById("btnImportProgress");
  const importFileInp = document.getElementById("profImportFile");
  if (importBtn && importFileInp) {
    importBtn.addEventListener("click", () => {
      importFileInp.value = "";
      importFileInp.click();
    });
    importFileInp.addEventListener("change", async () => {
      const file = importFileInp.files?.[0];
      if (!file) return;
      const statusEl = document.getElementById("profModalStatus");
      try {
        const rawText = await file.text();
        const parsed = JSON.parse(rawText);
        if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON backup file.");
        const out = await api("/api/student/import", { learnerId: LEARNER_ID, snapshot: parsed });
        await refreshDashboard();
        openProfileModal();
        statusEl.textContent = `Imported ${out.importedMistakes} mistakes and ${out.importedHistory} mock runs.`;
        toast("Progress imported cleanly", "ok");
      } catch (err) {
        statusEl.textContent = `Import failed: ${err.message}`;
        toast(`Import failed: ${err.message}`, "err");
      }
    });
  }

  const savePinBtn = document.getElementById("btnSavePin");
  if (savePinBtn) {
    savePinBtn.addEventListener("click", () => {
      const statusEl = document.getElementById("profModalStatus");
      const newPin = (document.getElementById("profNewPinInput")?.value || "").trim();
      const currentPin = (document.getElementById("profCurrentPinInput")?.value || "").trim();
      if (!/^\d{4,6}$/.test(newPin)) {
        statusEl.textContent = "PIN must be 4 to 6 digits (numbers only).";
        document.getElementById("profNewPinInput")?.focus();
        return;
      }
      return withBusy(savePinBtn, "Saving PIN…", async () => {
        try {
          await api("/api/student/profile", {
            learnerId: LEARNER_ID,
            pin: newPin,
            ...(currentPin ? { currentPin } : {})
          });
          await refreshDashboard();
          syncPinModalUi(state.dashboard);
          statusEl.textContent = "PIN saved — this study handle is now protected.";
          toast("Profile PIN saved", "ok");
        } catch (err) {
          statusEl.textContent = err.message;
        }
      });
    });
  }

  const removePinBtn = document.getElementById("btnRemovePin");
  if (removePinBtn) {
    removePinBtn.addEventListener("click", () => {
      const statusEl = document.getElementById("profModalStatus");
      const currentPin = (document.getElementById("profCurrentPinInput")?.value || "").trim();
      if (!currentPin) {
        statusEl.textContent = "Enter your current PIN first to remove the lock.";
        document.getElementById("profCurrentPinInput")?.focus();
        return;
      }
      return withBusy(removePinBtn, "Removing…", async () => {
        try {
          await api("/api/student/profile", { learnerId: LEARNER_ID, pin: null, currentPin });
          await refreshDashboard();
          syncPinModalUi(state.dashboard);
          statusEl.textContent = "PIN lock removed.";
          toast("Profile PIN removed", "info");
        } catch (err) {
          statusEl.textContent = err.message;
        }
      });
    });
  }

  async function doSwitchHandle(pin) {
    const handle = document.getElementById("profSwitchInput").value.trim();
    const statusEl = document.getElementById("profModalStatus");
    const swPinWrap = document.getElementById("profSwitchPinWrap");
    const swPinInp = document.getElementById("profSwitchPinInput");
    if (handle.length < 2) {
      statusEl.textContent = "Enter at least 2 characters.";
      document.getElementById("profSwitchInput").focus();
      return;
    }
    const busyBtn = pin ? document.getElementById("btnSwitchProfilePin") : document.getElementById("btnSwitchProfile");
    return withBusy(busyBtn, pin ? "Unlocking…" : "Switching…", async () => {
      try {
        const out = await api("/api/student/switch", { handle, ...(pin ? { pin } : {}) });
        LEARNER_ID = out.learnerId;
        try { localStorage.setItem("syfour_pte_learner_id", LEARNER_ID); } catch {}
        state.lastExamReport = null;
        state.mistakeDrill = null;
        state.coachExplanations = {};
        await refreshDashboard();
        closeProfileModal();
        toast(out.existed ? `Switched to "${out.displayName}"` : `Created new profile "${out.displayName}"`, "ok");
      } catch (err) {
        if (err.data?.error === "pin_required" || err.data?.error === "pin_invalid") {
          if (swPinWrap) swPinWrap.classList.remove("hidden");
          statusEl.textContent = err.message;
          if (swPinInp) swPinInp.focus();
          return;
        }
        statusEl.textContent = `Couldn't switch: ${err.message}`;
      }
    });
  }

  document.getElementById("btnSwitchProfile").addEventListener("click", () => doSwitchHandle(""));
  const switchPinBtn = document.getElementById("btnSwitchProfilePin");
  if (switchPinBtn) {
    switchPinBtn.addEventListener("click", () => {
      const pin = (document.getElementById("profSwitchPinInput")?.value || "").trim();
      if (!pin) {
        document.getElementById("profModalStatus").textContent = "Enter the 4–6 digit PIN to unlock this handle.";
        document.getElementById("profSwitchPinInput")?.focus();
        return;
      }
      doSwitchHandle(pin);
    });
  }

  document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  document.querySelectorAll(".studio-tab").forEach((btn) => {
    btn.addEventListener("click", () => setStudio(btn.dataset.studio));
  });

  async function applyTargetPreset(targetPreset) {
    if (state.dashboard && state.dashboard.targetPreset === targetPreset) return;
    try {
      const res = await api("/api/student/target", { learnerId: LEARNER_ID, targetPreset });
      await refreshDashboard();
      toast(`Target set to ${res.activeTarget?.shortLabel || targetPreset}`, "ok");
    } catch (err) {
      toast(`Couldn't change target: ${err.message}`, "err");
      renderHome();
    }
  }

  const homePresetSel = document.getElementById("homePresetSelect");
  if (homePresetSel) {
    homePresetSel.addEventListener("change", () => applyTargetPreset(homePresetSel.value));
  }

  document.querySelectorAll("[data-target-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const presetId = btn.dataset.targetPreset;
      document.querySelectorAll("[data-target-preset]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (homePresetSel) homePresetSel.value = presetId;
      applyTargetPreset(presetId);
    });
  });

  const homeQuick = document.getElementById("btnHomeQuickExam");
  homeQuick.addEventListener("click", () => withBusy(homeQuick, "Starting…", () => startNewExam({ mode: "quick_express_mock", includePersonalIntro: false })));
  const homeFull = document.getElementById("btnHomeFullExam");
  homeFull.addEventListener("click", () => withBusy(homeFull, "Starting…", () => startNewExam({ mode: "realistic_full_mock", includePersonalIntro: true })));

  // Keyboard: Ctrl/Cmd+Enter = Next in the exam · Space = record toggle (when not typing) · Escape closes the profile dialog
  document.addEventListener("keydown", (ev) => {
    if (ev.defaultPrevented) return;
    if (ev.key === "Escape" && isProfileOpen()) { ev.preventDefault(); closeProfileModal(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && isExamOpen() && state.examPhase === "running") {
      const nextBtn = document.getElementById("btnExamNext");
      if (nextBtn && !nextBtn.disabled) { ev.preventDefault(); nextBtn.click(); }
      return;
    }
    if ((ev.key === " " || ev.code === "Space") && !ev.repeat && !isEditable(ev.target) && !(ev.target && ev.target.closest && ev.target.closest("button, a, summary, [role=switch]"))) {
      let rec = null;
      if (isExamOpen()) rec = document.getElementById("btnExamRecToggle") || document.getElementById("btnCheckMic");
      else if (state.view === "learn" && !isProfileOpen()) rec = document.getElementById(studioRec ? studioRec.id : "btnRaRecord");
      if (rec && !rec.disabled) { ev.preventDefault(); rec.click(); }
    }
  });

  // Studio tablist keyboard support (arrows / Home / End)
  const tablist = document.querySelector(".studio-tab") ? document.querySelector(".studio-tab").parentElement : null;
  if (tablist) {
    tablist.addEventListener("keydown", (ev) => {
      const tabs = [...tablist.querySelectorAll(".studio-tab")];
      const i = tabs.findIndex((t) => t.dataset.studio === state.studio);
      let n = -1;
      if (ev.key === "ArrowRight") n = (i + 1) % tabs.length;
      else if (ev.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
      else if (ev.key === "Home") n = 0;
      else if (ev.key === "End") n = tabs.length - 1;
      if (n < 0) return;
      ev.preventDefault();
      setStudio(tabs[n].dataset.studio);
      tabs[n].focus();
    });
  }

  // Back/Forward: close dialogs first, protect a running exam, otherwise route by hash
  window.addEventListener("popstate", async () => {
    if (isProfileOpen()) { closeProfileModal(true); return; }
    if (isExamOpen()) {
      try { history.pushState({ exam: true }, "", location.hash || "#/home"); } catch {}
      if (document.querySelector(".confirm-backdrop")) return;
      const ok = await confirmDialog({
        title: "Leave the mock?",
        body: state.examSubmitted.size ? "Your answers so far are saved. You can resume from Home." : "You haven't answered any questions yet.",
        confirmLabel: "Pause and leave",
        cancelLabel: "Stay in mock"
      });
      if (ok) pauseExam();
      return;
    }
    applyHashRoute();
  });

  // Light a11y pass on dynamic content: toggle state + names for icon-only buttons
  let a11yTimer = null;
  function enhanceA11y() {
    document.querySelectorAll(".seg-btn, .drill-type-chip, .chip[data-word-idx]").forEach((b) => {
      if (b.tagName !== "BUTTON") return;
      const on = b.classList.contains("active") || b.classList.contains("selected") || b.classList.contains("chip-active");
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("button:not([aria-label])").forEach((b) => {
      if (!b.textContent.trim()) {
        const t = b.getAttribute("title");
        if (t) b.setAttribute("aria-label", t);
      }
    });
  }
  new MutationObserver(() => {
    clearTimeout(a11yTimer);
    a11yTimer = setTimeout(enhanceA11y, 120);
  }).observe(document.body, { childList: true, subtree: true });

  // ---------- Internal-Tester 1-Click Flag Issue Modal ----------
  const bugModal = document.getElementById("bugReportModal");
  const openBugBtn = document.getElementById("btnOpenBugModal");
  const closeBugBtn = document.getElementById("btnCloseBugModal");
  const cancelBugBtn = document.getElementById("btnCancelBugModal");
  const submitBugBtn = document.getElementById("btnSubmitBugReport");
  const closeBugModal = () => { if (bugModal) bugModal.classList.add("hidden"); };
  if (openBugBtn && bugModal) {
    openBugBtn.addEventListener("click", () => {
      const noteInp = document.getElementById("bugNoteInput");
      const preview = document.getElementById("bugContextPreview");
      const curExamEntry = isExamOpen() && state.exam?.blueprint?.items?.[state.examIdx];
      const ctxParts = [
        `view=${isExamOpen() ? "exam" : state.view}`,
        state.view === "learn" ? `studio=${state.studio}` : "",
        curExamEntry ? `item=${curExamEntry.item.id} (${curExamEntry.item.type})` : "",
        `vp=${window.innerWidth}x${window.innerHeight}`,
        `id=${LEARNER_ID}`
      ].filter(Boolean);
      if (preview) preview.textContent = `Auto-attached: ${ctxParts.join(" · ")}`;
      if (noteInp) noteInp.value = "";
      bugModal.classList.remove("hidden");
      if (noteInp) setTimeout(() => noteInp.focus(), 30);
    });
  }
  if (closeBugBtn) closeBugBtn.addEventListener("click", closeBugModal);
  if (cancelBugBtn) cancelBugBtn.addEventListener("click", closeBugModal);
  if (bugModal) {
    bugModal.addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "bugReportModal") closeBugModal();
    });
  }
  if (submitBugBtn) {
    submitBugBtn.addEventListener("click", () => {
      const category = document.getElementById("bugCategorySel")?.value || "other";
      const note = (document.getElementById("bugNoteInput")?.value || "").trim();
      if (!note) {
        toast("Enter a brief note about what happened first", "info");
        document.getElementById("bugNoteInput")?.focus();
        return;
      }
      const curExamEntry = isExamOpen() && state.exam?.blueprint?.items?.[state.examIdx];
      telEmit(
        "tester_feedback",
        {
          category,
          note: note.slice(0, 600),
          examId: state.exam?.id || null,
          itemId: curExamEntry?.item?.id || null,
          itemType: curExamEntry?.item?.type || null,
          lastToast: lastToastMsg || null,
          hash: location.hash || ""
        },
        true
      );
      closeBugModal();
      toast("Issue logged to Telemetry Dashboard — thank you!", "ok");
    });
  }

  bindGoViewButtons();
  syncStudioTabs(false);
  refreshDashboard()
    .then(() => {
      applyHashRoute();
      if (!location.hash) syncHash(true);
    })
    .catch((err) => {
      console.warn("Failed to initialize Syfour Prep:", err);
      toast("Couldn't reach the server. Check your connection and reload.", "err");
    });
  // Warm the practice catalog so Learn opens instantly
  setTimeout(() => { ensureLearnCatalog().catch(() => {}); }, 1200);
})();

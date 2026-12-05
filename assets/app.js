/* Syfour Prep — PTE Academic (Post-Aug-2025) Client Application */
(function () {
  "use strict";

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

  const state = {
    view: "home",
    studio: "pronunciation",
    dashboard: null,
    learn: null,
    config: null,
    lastExamReport: null,

    // Learn studio local states
    raLessonIdx: 0,
    raSpeed: 1.0,
    raAccent: "en-AU",
    raGuides: true,
    raLastResult: null,
    raSelectedWordIdx: 0,
    ladderLen: 10,
    ladderInput: "",
    ladderResult: null,

    fwIdx: 0,
    fwMode: "good",
    sgdLessonIdx: 0,
    fwTryKind: "sgd",
    fwTryText: "",
    fwTryResult: null,
    rtsRegIdx: 0,

    wfdDrillIdx: 0,
    wfdAccent: "en-AU",
    wfdSpeed: 1.0,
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

  async function api(path, body) {
    const targetUrl = path.startsWith("http://") || path.startsWith("https://") ? path : `${API_BASE}${path}`;
    const res = await fetch(
      targetUrl,
      body !== undefined
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
        : { cache: "no-store" }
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

  function stopAllPlayback() {
    if (activeAudioEl) {
      try { activeAudioEl.pause(); } catch {}
      activeAudioEl = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  async function playStimulusAudio({ itemId, text, accent = "en-AU", rate = 1.0, onEnd }) {
    stopAllPlayback();
    // 1. Try pre-generated $0 static WAV first
    if (itemId) {
      try {
        const audioUrl = `${AUDIO_BASE}/${encodeURIComponent(itemId)}.wav`;
        const probe = await fetch(audioUrl, { method: "HEAD" });
        if (probe.ok) {
          const el = new Audio(audioUrl);
          el.playbackRate = rate;
          activeAudioEl = el;
          el.onended = () => { activeAudioEl = null; if (onEnd) onEnd(); };
          el.onerror = () => { activeAudioEl = null; if (onEnd) onEnd(); };
          await el.play();
          return;
        }
      } catch {}
    }
    // 2. Try server live TTS when enabled
    if (state.config?.ttsEnabled && text) {
      try {
        const res = await api("/api/tts", { learnerId: LEARNER_ID, text });
        if (res.audioBase64) {
          const el = new Audio(`data:${res.mimeType || "audio/wav"};base64,${res.audioBase64}`);
          el.playbackRate = rate;
          activeAudioEl = el;
          el.onended = () => { activeAudioEl = null; if (onEnd) onEnd(); };
          el.onerror = () => { activeAudioEl = null; if (onEnd) onEnd(); };
          await el.play();
          return;
        }
      } catch {}
    }
    // 3. Clean browser SpeechSynthesis fallback (works offline & in mock mode)
    if ("speechSynthesis" in window && text) {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = accent;
        u.rate = rate;
        let done = false;
        const finish = () => { if (!done) { done = true; if (onEnd) onEnd(); } };
        u.onend = finish;
        u.onerror = finish;
        window.speechSynthesis.speak(u);
        // Safety timeout in headless browsers where speechSynthesis may not fire onend
        const estMs = Math.max(1800, Math.min(18000, text.split(/\s+/).length * 420 / Math.max(0.5, rate)));
        setTimeout(finish, estMs + 600);
        return;
      } catch {}
    }
    if (onEnd) setTimeout(onEnd, 700);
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

  // ---------- View & Tab Navigation ----------
  function setView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".mobile-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });

    if (viewName === "home") renderHome();
    if (viewName === "learn") renderLearn();
    if (viewName === "exams") renderExamsHub();
    if (viewName === "progress") renderProgress();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function setStudio(studioId) {
    state.studio = studioId;
    document.querySelectorAll(".studio-tab").forEach((b) => {
      const active = b.dataset.studio === studioId;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderLearn();
  }

  // ---------- Bootstrap & Refresh ----------
  async function refreshDashboard() {
    const [dash, cfg] = await Promise.all([
      api(`/api/student/dashboard?learnerId=${encodeURIComponent(LEARNER_ID)}`),
      api("/api/config")
    ]);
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

    document.getElementById("sidebarAvatar").textContent = (dash.displayName || "S").slice(0, 1).toUpperCase();
    document.getElementById("sidebarProfileLine").textContent = dash.displayName || "Student";
    document.getElementById("mobileScoreBadge").textContent = `Est. ${dash.overallScore}/90`;

    const prov = cfg.providers || {};
    const provLabel = prov.googleAiStudio && prov.openrouter
      ? "OpenRouter + Google"
      : prov.openrouter
        ? "OpenRouter Live"
        : prov.googleAiStudio
          ? "Google AI Live"
          : "Offline Mode";
    document.getElementById("providerStatusLine").textContent = `Target ${dash.targetBand}+ · ${provLabel}`;

    if (state.view === "home") renderHome();
    if (state.view === "exams") renderExamsHub();
    if (state.view === "progress") renderProgress();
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
  function renderHome() {
    const d = state.dashboard;
    if (!d) return;

    document.getElementById("homeGreeting").textContent = `${greetingText()}, ${d.displayName}`;
    document.querySelectorAll("[data-target-band]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.targetBand) === d.targetBand);
    });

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

    const visa = (d.visaTargets || []).find((v) => v.band === d.targetBand) || { minPerSkill: d.targetBand, note: "" };
    document.getElementById("homeFloorPill").textContent = `Min ${visa.minPerSkill} per skill`;
    document.getElementById("homeVisaNote").textContent = visa.note;
    document.getElementById("homeOverallScore").textContent = String(d.overallScore);
    document.getElementById("homeScoreCaption").textContent = d.hasRealHistory
      ? "Psychometric Scaled Score · Live Mock Data"
      : "Baseline Estimate · Take a Quick Mock to Calibrate";

    // Active Exam Resume Banner
    const banner = document.getElementById("resumeExamBanner");
    if (d.activeExam) {
      banner.classList.remove("hidden");
      banner.innerHTML = `
        <div>
          <strong style="color:var(--blue);">Exam in Progress · Auto-Saved</strong>
          <div style="font-size:13px;color:var(--ink);margin-top:2px;">
            ${esc(d.activeExam.title)} — ${d.activeExam.completedItems} of ${d.activeExam.totalItems} items completed
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnResumeActiveExam">Resume Exam →</button>
      `;
      document.getElementById("btnResumeActiveExam").onclick = () => resumeExamById(d.activeExam.examId);
    } else {
      banner.classList.add("hidden");
      banner.innerHTML = "";
    }

    // 4 Communicative Skill Bars with labeled vertical Min Floor notch + status delta
    const skills = [
      { key: "speaking", label: "Speaking", color: "emerald", studio: "pronunciation" },
      { key: "writing", label: "Writing", color: "blue", studio: "reading-writing" },
      { key: "reading", label: "Reading", color: "emerald", studio: "reading-writing" },
      { key: "listening", label: "Listening", color: "teal", studio: "listening-writing" }
    ];
    const floorPct = Math.round(((visa.minPerSkill - 10) / 80) * 100);
    const skillScores = skills.map((s) => ({ ...s, val: d.communicativeSkills?.[s.key] ?? 65 }));
    const belowFloor = skillScores.filter((s) => s.val < visa.minPerSkill).sort((a, b) => a.val - b.val);

    // Update circular Readiness Score ring (circumference = 2 * pi * 56 = 351.86)
    const ringEl = document.getElementById("homeScoreRing");
    if (ringEl) {
      const circ = 351.86;
      const frac = Math.max(0.05, Math.min(1, (d.overallScore - 10) / 80));
      ringEl.style.strokeDashoffset = (circ * (1 - frac)).toFixed(1);
      ringEl.classList.toggle("pass", belowFloor.length === 0);
      ringEl.classList.toggle("warn", belowFloor.length > 0);
    }

    document.getElementById("homeSkillBars").innerHTML =
      `<div class="skill-bar-row" style="margin-bottom:-8px;" aria-hidden="true"><span></span><div class="skill-floor-header"><span class="skill-floor-flag" style="left:${floorPct}%">Min ${visa.minPerSkill}</span></div><span></span></div>` +
      skillScores
        .map((s) => {
          const pct = Math.max(4, Math.min(100, Math.round(((s.val - 10) / 80) * 100)));
          const gap = s.val - visa.minPerSkill;
          const barColor = gap < 0 ? "amber" : s.color;
          const deltaHtml = gap < 0
            ? `<span class="skill-delta gap">${gap}</span>`
            : `<span class="skill-delta ok">✓</span>`;
          return `
            <div class="skill-bar-row">
              <span class="skill-bar-label">${s.label}</span>
              <div class="skill-track">
                <div class="skill-fill ${barColor}" style="width:${pct}%"></div>
                <div class="skill-floor-tick" style="left:${floorPct}%" title="Min ${visa.minPerSkill}"></div>
              </div>
              <div class="skill-val-group">
                <span class="skill-val" style="color:${gap < 0 ? "var(--amber)" : "var(--ink)"}">${s.val}</span>
                ${deltaHtml}
              </div>
            </div>
          `;
        })
        .join("");

    // Inline Verdict Strip ("Answer before they ask")
    const verdictEl = document.getElementById("homeVerdictStrip");
    if (verdictEl) {
      if (belowFloor.length === 0) {
        verdictEl.className = "verdict-strip verdict-ok";
        verdictEl.innerHTML = `
          <div class="verdict-left">
            <span>✓ All 4 skills clear your ${visa.minPerSkill}+ per-skill visa floor. Keep stamina sharp with a timed mock.</span>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-go-view="exams">Open Exams Hub →</button>
        `;
      } else {
        const weakest = belowFloor[0];
        const gapPts = visa.minPerSkill - weakest.val;
        verdictEl.className = "verdict-strip verdict-warn";
        verdictEl.innerHTML = `
          <div class="verdict-left">
            <span>${belowFloor.length} skill${belowFloor.length === 1 ? "" : "s"} below your ${visa.minPerSkill} floor — Priority: ${weakest.label} (${weakest.val}, needs +${gapPts}).</span>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="btnHomeFixWeakest">Drill ${weakest.label} Studio →</button>
        `;
        const fixBtn = document.getElementById("btnHomeFixWeakest");
        if (fixBtn) {
          fixBtn.onclick = () => {
            setView("learn");
            setStudio(weakest.studio);
          };
        }
      }
      bindGoViewButtons();
    }

    // Today's 25-Min Study Plan
    const planEl = document.getElementById("homeDailyPlan");
    const icons = {
      amber: `<svg class="nav-icon" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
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
          setView("learn");
          setStudio(step.action.studio);
        } else {
          startNewExam({ mode: "section_sprint", sprintSection: step.action.sprintSection });
        }
      };
    });
  }

  // ---------- VIEW 2: LEARN (4 SEPARATE STUDIOS) ----------
  async function renderLearn() {
    const container = document.getElementById("learnStudioContent");
    const cat = await ensureLearnCatalog();
    if (state.studio === "pronunciation") renderStudioPronunciation(container, cat);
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

    // Build word chips from live/checked result OR preview sample target words
    let chipsHtml = "";
    let inspectorHtml = "";
    let metricsLine = `Target Pace: ${lesson.targetWpmRange[0]}–${lesson.targetWpmRange[1]} WPM · ${lesson.targetConsonants.length} Consonant Targets`;

    if (state.raLastResult && state.raLastResult.lessonId === lesson.id) {
      const r = state.raLastResult.result;
      const pct = Math.round((r.reading?.accuracy ?? 0) * 100);
      metricsLine = `Clarity ${pct}% &nbsp;|&nbsp; Fluency ${r.wpm ?? "—"} WPM &nbsp;|&nbsp; ${r.droppedConsonants.length} Endings Dropped`;
      const tokens = (r.reading?.words || []).filter((w) => w.passage).slice(0, 18);
      const safeIdx = Math.min(state.raSelectedWordIdx, Math.max(0, tokens.length - 1));
      chipsHtml = tokens
        .map((w, idx) => {
          const cls = w.flag === "read" ? "chip-ok" : w.flag === "misread" ? "chip-warn" : "chip-err";
          const act = idx === safeIdx ? "chip-active" : "";
          return `<button type="button" class="chip ${cls} ${act}" data-word-idx="${idx}">${esc(w.passage)}</button>`;
        })
        .join("");
      const sel = tokens[safeIdx];
      if (sel) {
        const dropInfo = r.droppedConsonants.find((d) => d.expected.toLowerCase() === sel.passage.toLowerCase());
        inspectorHtml = sel.flag === "read"
          ? `<strong>${esc(sel.passage)}</strong> — Heard clearly with accurate consonant release.`
          : dropInfo
            ? `<strong>${esc(sel.passage)} → heard as ${esc(sel.heard || "omitted")}</strong> — Dropped final <code>${esc(dropInfo.ending)}</code> cluster. Release the ending cleanly before the next syllable.`
            : `<strong>${esc(sel.passage)} → ${sel.flag === "skipped" ? "skipped" : `heard as '${esc(sel.heard || "")}'`}</strong> — Slow down slightly on this clause and articulate every consonant.`;
      }
    } else {
      const previewWords = lesson.targetConsonants;
      const safeIdx = Math.min(state.raSelectedWordIdx, Math.max(0, previewWords.length - 1));
      chipsHtml = previewWords
        .map((w, idx) => `<button type="button" class="chip chip-warn ${idx === safeIdx ? "chip-active" : ""}" data-word-idx="${idx}">${esc(w.word)} (${esc(w.sound)})</button>`)
        .join("");
      const sel = previewWords[safeIdx];
      inspectorHtml = sel
        ? `<strong>${esc(sel.word)} (${esc(sel.sound)})</strong> — ${esc(sel.tip)}`
        : "Click Record Practice or Run Sample Check to see word-by-word ASR clarity.";
    }

    const waveHeights = [8, 14, 22, 12, 26, 18, 10, 24, 16, 20, 11, 25, 19, 13, 21, 15, 9, 22, 16, 12];

    container.innerHTML = `
      <div class="stack">
        <div class="grid-2">
          <!-- Left: Read Aloud Studio -->
          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
              <div>
                <h2 class="card-title">Read Aloud Studio · ${esc(lesson.title)}</h2>
                <p class="card-sub">${esc(lesson.focusTag)}</p>
              </div>
              <select class="select-pill" id="raLessonSel" aria-label="Choose Read Aloud passage">
                ${cat.pronunciation.map((l, i) => `<option value="${i}" ${i === state.raLessonIdx ? "selected" : ""}>Passage ${i + 1}: ${esc(l.title)}</option>`).join("")}
              </select>
            </div>

            <div class="studio-toolbar">
              <div class="toolbar-group">
                <div class="segmented">
                  <button type="button" class="seg-btn ${state.raSpeed === 0.8 ? "active" : ""}" data-ra-speed="0.8">0.8x Slow</button>
                  <button type="button" class="seg-btn ${state.raSpeed === 1.0 ? "active" : ""}" data-ra-speed="1.0">1.0x Normal</button>
                </div>
                <select class="select-pill" id="raAccentSel" aria-label="Coach accent">
                  <option value="en-AU" ${state.raAccent === "en-AU" ? "selected" : ""}>Australian Voice</option>
                  <option value="en-GB" ${state.raAccent === "en-GB" ? "selected" : ""}>British Voice</option>
                  <option value="en-US" ${state.raAccent === "en-US" ? "selected" : ""}>North American</option>
                  <option value="en-IN" ${state.raAccent === "en-IN" ? "selected" : ""}>South Asian</option>
                </select>
              </div>
              <label class="toggle-wrap">
                <span>Coach Guides</span>
                <button type="button" id="btnRaGuides" class="toggle-switch ${state.raGuides ? "on" : ""}" role="switch" aria-checked="${state.raGuides}"></button>
              </label>
            </div>

            <div class="editorial-paper">
              ${
                state.raGuides
                  ? `<div class="passage-legend"><span><span class="guide-slash">/</span> = 0.3s breath pause</span><span><span class="target-ending">underlined</span> = release final consonant cleanly</span></div>`
                  : ""
              }
              <div class="editorial-passage">${renderAnnotatedPassage(lesson, state.raGuides)}</div>
            </div>

            <div class="audio-record-bar">
              <div class="waveform-strip">
                <button type="button" class="play-circle" id="btnRaPlay" title="Play coach model audio">▶</button>
                <div class="wave-bars" id="raWaveBars">
                  ${waveHeights.map((h) => `<span style="height:${h}px"></span>`).join("")}
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary btn-sm" id="btnRaSampleCheck">Simulate Slips Check</button>
                <button type="button" class="btn btn-primary" id="btnRaRecord">Record Practice</button>
              </div>
            </div>
            <div id="raRecordStatus" style="font-size:12px;color:var(--muted);margin-top:10px;"></div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:8px;">
              <span style="font-size:11px;color:var(--muted);">Mic input</span>
              <div class="mic-level-track"><div class="mic-level-fill" id="studioRaMicMeter"></div></div>
            </div>
          </div>

          <!-- Right: Word-by-Word Pronunciation Review -->
          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Word-by-Word Pronunciation Review</h2>
            <div class="metric-inline">${metricsLine}</div>
            <div class="word-chips" id="raWordChips">${chipsHtml}</div>
            <div class="coach-callout">${inspectorHtml}</div>
          </div>
        </div>

        <!-- Repeat Sentence Memory Ladder -->
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
            <div>
              <h3 class="card-title">Repeat Sentence · Working Memory Ladder</h3>
              <p class="card-sub">Step up sentence length gradually using meaning chunks (Who + Action + Detail).</p>
            </div>
            <div class="segmented">
              ${cat.repeatLadder.map((s) => `<button type="button" class="seg-btn ${s.wordCount === state.ladderLen ? "active" : ""}" data-ladder="${s.wordCount}">${s.wordCount} words</button>`).join("")}
            </div>
          </div>
          <div class="coach-callout" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
            <div>
              <div style="font-size:15px;font-weight:600;color:var(--ink);margin-bottom:6px;">${esc(ladder.sentence)}</div>
              <div style="font-size:12px;color:var(--muted);">
                <strong>Meaning Chunks:</strong> ${ladder.chunks.map((c) => `[${esc(c)}]`).join(" · ")} &nbsp;·&nbsp; ${esc(ladder.accentHint)}
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" id="btnLadderPlay">▶ Listen Once</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnLadderRecord">Record Repeat</button>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center;">
            <input type="text" id="ladderRecallInput" class="input-area" style="flex:1;min-width:220px;padding:9px 12px;font-size:13px;" placeholder="Or type what you repeated to check word-order recall..." value="${esc(state.ladderInput)}" />
            <button type="button" class="btn btn-secondary btn-sm" id="btnLadderCheck">Check Recall</button>
          </div>
          <div id="ladderStatus" style="font-size:12px;color:var(--muted);margin-top:8px;"></div>
          ${
            state.ladderResult && state.ladderResult.step.wordCount === ladder.wordCount
              ? `
            <div class="coach-callout" style="margin-top:10px;">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                <strong>Sequence Accuracy: ${state.ladderResult.accuracyPct}% (${state.ladderResult.result.score}/${state.ladderResult.result.maxScore} words)</strong>
                <span class="chip ${state.ladderResult.accuracyPct >= 85 ? "chip-ok" : state.ladderResult.accuracyPct >= 60 ? "chip-warn" : "chip-err"}">${state.ladderResult.mode === "live" ? "Live ASR" : "Sequence Match"}</span>
              </div>
              <div class="word-chips" style="margin-bottom:8px;">
                ${state.ladderResult.result.sequence
                  .map((tok) => {
                    if (tok.status === "matched") return `<span class="chip chip-ok">${esc(tok.word)}</span>`;
                    if (tok.status === "spelling_near_miss") return `<span class="chip chip-warn">${esc(tok.submitted)} → ${esc(tok.word)}</span>`;
                    if (tok.status === "missed") return `<span class="chip chip-err">[missed: ${esc(tok.word)}]</span>`;
                    return `<span class="chip chip-blue">+${esc(tok.word)}</span>`;
                  })
                  .join("")}
              </div>
              <div style="font-size:12px;color:var(--muted);">${esc(state.ladderResult.bandTip)}</div>
            </div>
          `
              : ""
          }
        </div>
      </div>
    `;

    document.getElementById("raLessonSel").onchange = (e) => {
      state.raLessonIdx = Number(e.target.value);
      state.raSelectedWordIdx = 0;
      renderLearn();
    };
    document.getElementById("raAccentSel").onchange = (e) => { state.raAccent = e.target.value; };
    document.querySelectorAll("[data-ra-speed]").forEach((b) => {
      b.onclick = () => { state.raSpeed = Number(b.dataset.raSpeed); renderLearn(); };
    });
    document.getElementById("btnRaGuides").onclick = () => { state.raGuides = !state.raGuides; renderLearn(); };
    document.getElementById("btnRaPlay").onclick = () => {
      const bars = document.getElementById("raWaveBars");
      bars.classList.add("playing");
      playStimulusAudio({ text: lesson.plainText, accent: state.raAccent, rate: state.raSpeed, onEnd: () => bars.classList.remove("playing") });
    };
    document.getElementById("btnLadderPlay").onclick = () => {
      playStimulusAudio({ text: ladder.sentence, accent: state.raAccent, rate: state.raSpeed });
    };
    document.querySelectorAll("[data-ladder]").forEach((b) => {
      b.onclick = () => { state.ladderLen = Number(b.dataset.ladder); state.ladderInput = ""; state.ladderResult = null; renderLearn(); };
    });
    const ladderInp = document.getElementById("ladderRecallInput");
    if (ladderInp) ladderInp.oninput = (e) => { state.ladderInput = e.target.value; };
    document.getElementById("btnLadderCheck").onclick = async () => {
      const txt = (state.ladderInput || "").trim() || ladder.sentence.split(" ").slice(0, -1).join(" ");
      state.ladderInput = txt;
      state.ladderResult = await api("/api/learn/repeat-check", { wordCount: ladder.wordCount, transcript: txt });
      renderLearn();
    };
    document.getElementById("btnLadderRecord").onclick = () => toggleLadderRecord(ladder);
    document.querySelectorAll("[data-word-idx]").forEach((b) => {
      b.onclick = () => { state.raSelectedWordIdx = Number(b.dataset.wordIdx); renderLearn(); };
    });
    document.getElementById("btnRaSampleCheck").onclick = async () => {
      const status = document.getElementById("raRecordStatus");
      status.textContent = "Checking sample reading with dropped Nepali final consonants...";
      const out = await api("/api/learn/read-aloud-check", {
        learnerId: LEARNER_ID,
        lessonId: lesson.id,
        transcript: lesson.sampleReadingWithSlips,
        durationSeconds: 14
      });
      state.raLastResult = out;
      state.raSelectedWordIdx = 2;
      await refreshDashboard();
      renderLearn();
    };
    document.getElementById("btnRaRecord").onclick = () => toggleStudioRecord(lesson);
  }

  let studioRecorder = null;
  let studioChunks = [];
  let studioRecStart = 0;
  let studioAudioCtx = null;
  let studioMeterRaf = null;
  let ladderRecorder = null;

  function stopStudioMeter() {
    if (studioMeterRaf) { cancelAnimationFrame(studioMeterRaf); studioMeterRaf = null; }
    if (studioAudioCtx) { try { studioAudioCtx.close(); } catch {} studioAudioCtx = null; }
    const bar = document.getElementById("studioRaMicMeter");
    if (bar) bar.style.width = "0%";
  }

  async function toggleLadderRecord(ladder) {
    const btn = document.getElementById("btnLadderRecord");
    const status = document.getElementById("ladderStatus");
    if (ladderRecorder && ladderRecorder.state === "recording") {
      ladderRecorder.stop();
      btn.textContent = "Scoring...";
      btn.disabled = true;
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      ladderRecorder = new MediaRecorder(stream);
      ladderRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      ladderRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: ladderRecorder.mimeType || "audio/webm" });
        const b64 = await blobToBase64(blob);
        try {
          state.ladderResult = await api("/api/learn/repeat-check", {
            wordCount: ladder.wordCount,
            audioBase64: b64,
            mimeType: blob.type || "audio/webm"
          });
          state.ladderInput = state.ladderResult.transcript || "";
          renderLearn();
        } catch (err) {
          status.textContent = `Could not score repetition: ${err.message}`;
          btn.disabled = false;
          btn.textContent = "Record Repeat";
        }
      };
      ladderRecorder.start();
      btn.textContent = "Stop & Check";
      btn.classList.remove("btn-primary");
      btn.classList.add("btn-danger");
      status.textContent = "Recording in memory... Repeat the sentence smoothly and click Stop.";
    } catch {
      status.textContent = "Microphone unavailable — type your repetition in the box below and click Check Recall.";
    }
  }

  async function toggleStudioRecord(lesson) {
    const btn = document.getElementById("btnRaRecord");
    const status = document.getElementById("raRecordStatus");
    if (studioRecorder && studioRecorder.state === "recording") {
      stopStudioMeter();
      studioRecorder.stop();
      btn.textContent = "Scoring...";
      btn.disabled = true;
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      studioChunks = [];
      studioRecStart = Date.now();
      studioRecorder = new MediaRecorder(stream);
      studioRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) studioChunks.push(ev.data); };
      studioRecorder.onstop = async () => {
        stopStudioMeter();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(studioChunks, { type: studioRecorder.mimeType || "audio/webm" });
        const dur = Math.max(4, Math.round((Date.now() - studioRecStart) / 1000));
        const b64 = await blobToBase64(blob);
        try {
          const out = await api("/api/learn/read-aloud-check", {
            learnerId: LEARNER_ID,
            lessonId: lesson.id,
            audioBase64: b64,
            mimeType: blob.type || "audio/webm",
            durationSeconds: dur
          });
          state.raLastResult = out;
          state.raSelectedWordIdx = 0;
          await refreshDashboard();
          renderLearn();
        } catch (err) {
          status.textContent = `Could not score clip: ${err.message}`;
          btn.disabled = false;
          btn.textContent = "Record Practice";
        }
      };
      // Live input volume meter during studio practice
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        studioAudioCtx = new Ctx();
        const src = studioAudioCtx.createMediaStreamSource(stream);
        const analyser = studioAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const pump = () => {
          if (!studioRecorder || studioRecorder.state !== "recording") return;
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
          const bar = document.getElementById("studioRaMicMeter");
          if (bar) bar.style.width = `${Math.min(100, Math.round(avg * 2.1))}%`;
          studioMeterRaf = requestAnimationFrame(pump);
        };
        pump();
      } catch {}
      studioRecorder.start();
      btn.textContent = "Stop & Score";
      btn.classList.remove("btn-primary");
      btn.classList.add("btn-danger");
      status.textContent = "Recording in memory (never saved to disk)... Read clearly and click Stop when done.";
    } catch {
      status.textContent = "Microphone unavailable in this browser — click 'Simulate Slips Check' to preview word-by-word ASR review.";
    }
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
                <button type="button" class="btn btn-sm btn-secondary" id="btnSgdAudio">▶ Listen</button>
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
    document.getElementById("btnSgdAudio").onclick = () => {
      playStimulusAudio({ text: sgd.speakers.map((s) => `${s.name} says: ${s.line}`).join(" "), accent: "en-AU", rate: 1.0 });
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
    document.getElementById("btnFwScan").onclick = async () => {
      const text = (state.fwTryText || "").trim() || (state.fwTryKind === "sgd" ? sgd.modelSummary : rts.naturalOpener);
      state.fwTryText = text;
      state.fwTryResult = await api("/api/learn/framework-check", {
        learnerId: LEARNER_ID,
        kind: state.fwTryKind,
        sgdLessonId: sgd.id,
        rtsRegIdx: state.rtsRegIdx,
        transcript: text
      });
      await refreshDashboard();
      renderLearn();
    };
  }

  function renderStudioListeningWriting(container, cat) {
    const drill = cat.wfdDrills[state.wfdDrillIdx] || cat.wfdDrills[0];
    const sst = cat.sstCompression[state.sstLessonIdx] || cat.sstCompression[0];
    const waveHeights = [7, 15, 22, 11, 25, 17, 10, 23, 15, 20, 11, 24, 18, 12, 19, 13];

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
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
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
              <div class="segmented">
                ${[0.85, 1.0, 1.15].map((sp) => `<button type="button" class="seg-btn ${state.wfdSpeed === sp ? "active" : ""}" data-wfd-speed="${sp}">${sp}x</button>`).join("")}
              </div>
            </div>
            <div class="waveform-strip" style="max-width:210px;">
              <button type="button" class="play-circle" id="btnWfdPlay" title="Play dictation sentence">▶</button>
              <div class="wave-bars" id="wfdWaveBars">
                ${waveHeights.map((h) => `<span style="height:${h}px"></span>`).join("")}
              </div>
            </div>
          </div>

          <textarea id="wfdStudioTextarea" class="input-area" rows="3" placeholder="Type the exact sentence you hear...">${esc(state.wfdDraft !== null ? state.wfdDraft : drill.sampleStudentAttempt)}</textarea>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:12px 0 16px;">
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnWfdClear">Clear &amp; Type Blind</button>
              <button type="button" class="btn btn-sm btn-soft" id="btnWfdSample">Load Sample Slips</button>
            </div>
            <button type="button" class="btn btn-primary" id="btnWfdCheck">Check Sequence &amp; Spelling</button>
          </div>

          <div class="coach-callout">${diffHtml}</div>
        </div>

        <!-- Right: Summarize Spoken Text 50-70w Compression -->
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
            <h2 class="card-title" style="margin:0;">Summarize Spoken Text · 50–70w Compression</h2>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <select class="select-pill" id="sstLessonSel" aria-label="Choose SST lecture">
                ${cat.sstCompression.map((l, i) => `<option value="${i}" ${i === state.sstLessonIdx ? "selected" : ""}>Lecture ${i + 1}: ${esc(l.title)}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-sm btn-secondary" id="btnSstAudio">▶ Play Lecture</button>
            </div>
          </div>
          <div class="segmented" style="margin-bottom:14px;">
            <button type="button" class="seg-btn ${state.sstStep === 1 ? "active" : ""}" data-sst-step="1">1. Notes</button>
            <button type="button" class="seg-btn ${state.sstStep === 2 ? "active" : ""}" data-sst-step="2">2. Draft</button>
            <button type="button" class="seg-btn ${state.sstStep === 3 ? "active" : ""}" data-sst-step="3">3. 58-Word Safe</button>
          </div>

          <textarea id="sstStudioTextarea" class="input-area" rows="5" style="font-size:14px;">${esc(state.sstText)}</textarea>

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
      b.onclick = () => { state.wfdSpeed = Number(b.dataset.wfdSpeed); renderLearn(); };
    });
    document.getElementById("btnWfdPlay").onclick = () => {
      const bars = document.getElementById("wfdWaveBars");
      bars.classList.add("playing");
      playStimulusAudio({ text: drill.sentence, accent: state.wfdAccent, rate: state.wfdSpeed, onEnd: () => bars.classList.remove("playing") });
    };
    document.getElementById("wfdStudioTextarea").oninput = (e) => { state.wfdDraft = e.target.value; };
    document.getElementById("btnWfdClear").onclick = () => { state.wfdDraft = ""; state.wfdLastResult = null; renderLearn(); };
    document.getElementById("btnWfdSample").onclick = () => { state.wfdDraft = drill.sampleStudentAttempt; renderLearn(); };
    document.getElementById("btnWfdCheck").onclick = async () => {
      const txt = document.getElementById("wfdStudioTextarea").value;
      state.wfdDraft = txt;
      state.wfdLastResult = await api("/api/learn/wfd-check", { learnerId: LEARNER_ID, drillId: drill.id, responseText: txt });
      await refreshDashboard();
      renderLearn();
    };
    document.getElementById("btnSstAudio").onclick = () => {
      playStimulusAudio({ text: sst.audioScript, accent: state.wfdAccent, rate: 1.0 });
    };
    document.getElementById("btnSstCheckPoints").onclick = async () => {
      state.sstLabResult = await api("/api/learn/sst-check", { text: state.sstText, lessonId: sst.id });
      renderLearn();
    };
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

    const passageHtml = esc(fib.template).replace(/___(\d+)___/g, (_m, idxStr) => {
      const idx = Number(idxStr);
      const b = fib.blanks[idx];
      const chosen = state.fibAnswers[`${fib.id}:${idx}`] || b.correct;
      const activeCls = idx === state.fibSelectedBlank ? "chip-active" : "";
      const colorCls = chosen === b.correct ? "chip-ok" : "chip-err";
      return `<button type="button" class="chip ${colorCls} ${activeCls}" data-fib-blank="${idx}" style="margin:0 4px;">${idx + 1}. ${esc(chosen)} ▾</button>`;
    });

    container.innerHTML = `
      <div class="stack">
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <h2 class="card-title">Reading &amp; Writing FIB · Collocation Explorer</h2>
              <p class="card-sub">Click any blank to test options and inspect why the right collocation works and distractors fail.</p>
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
              <strong>Blank #${activeBlank.index + 1} · Test Options:</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${activeBlank.options
                  .map((opt) => {
                    const sel = (state.fibAnswers[`${fib.id}:${activeBlank.index}`] || activeBlank.correct) === opt;
                    return `<button type="button" class="btn btn-sm ${sel ? "btn-primary" : "btn-secondary"}" data-fib-pick="${esc(opt)}">${esc(opt)}</button>`;
                  })
                  .join("")}
              </div>
            </div>
            <div><strong style="color:var(--emerald);">Why "${esc(activeBlank.correct)}" fits:</strong> ${esc(activeBlank.whyRight)}</div>
            <div style="color:var(--muted);"><strong style="color:var(--red);">Why distractors fail:</strong> ${esc(activeBlank.whyDistractorsFail)}</div>
          </div>
        </div>

        <div class="grid-equal-2">
          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <div>
                <h3 class="card-title">${esc(rop.title)}</h3>
                <p class="card-sub">Scored by correct adjacent pairs (A→B). Follow pronoun &amp; cause links.</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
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
                    (box) => `
                  <div class="coach-callout">
                    <div style="font-size:11px;font-weight:700;color:var(--blue);text-transform:uppercase;">${esc(box.id)} · ${esc(box.role)}</div>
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
                  <div class="stack-sm">
                    ${order
                      .map((pid, idx) => {
                        const box = byId[pid];
                        const pair = checks[idx];
                        return `
                        <div class="reorder-card">
                          <div style="font-size:13px;"><strong>${esc(pid)}.</strong> ${esc(box?.text || "")}</div>
                          <div style="display:flex;gap:4px;flex-shrink:0;">
                            <button type="button" class="btn btn-sm btn-secondary" data-studio-rop-up="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                            <button type="button" class="btn btn-sm btn-secondary" data-studio-rop-down="${idx}" ${idx === order.length - 1 ? "disabled" : ""}>↓</button>
                          </div>
                        </div>
                        ${
                          pair
                            ? `<div style="text-align:center;"><span class="pair-badge ${pair.correct ? "ok" : "bad"}">${pair.correct ? "✓ +1" : "✕ 0"} ${esc(pair.from)} → ${esc(pair.to)}: ${esc(pair.explanation)}</span></div>`
                            : ""
                        }
                      `;
                      })
                      .join("")}
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
                      <span style="font-size:12px;font-weight:700;color:var(--ink);">
                        ${state.ropCheckResult ? `Adjacent Pairs Score: ${state.ropCheckResult.result.score} / ${state.ropCheckResult.result.maxScore}` : "Arrange boxes A–D in logical cohesion order."}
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
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <select class="select-pill" id="swtLessonSel" aria-label="Choose SWT passage">
                  ${cat.swtBuilders.map((l, i) => `<option value="${i}" ${i === state.swtLessonIdx ? "selected" : ""}>Passage ${i + 1}: ${esc(l.title)}</option>`).join("")}
                </select>
                <span class="chip chip-ok" id="swtGatePill">PASS</span>
              </div>
            </div>
            <p style="font-size:13px;color:var(--muted);background:var(--fill);padding:10px 12px;border-radius:10px;margin:0 0 12px;">${esc(swt.passage)}</p>
            <textarea id="swtStudioTextarea" class="input-area" rows="4" style="font-size:14px;">${esc(state.swtText)}</textarea>
            <div id="swtGateMsg" style="font-size:12px;margin-top:10px;color:var(--muted);"></div>
          </div>
        </div>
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
    document.querySelectorAll("[data-studio-rop-up]").forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.studioRopUp);
        const arr = [...(state.ropOrder || ["C", "A", "D", "B"])];
        [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        state.ropOrder = arr;
        state.ropCheckResult = null;
        renderLearn();
      };
    });
    document.querySelectorAll("[data-studio-rop-down]").forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.studioRopDown);
        const arr = [...(state.ropOrder || ["C", "A", "D", "B"])];
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        state.ropOrder = arr;
        state.ropCheckResult = null;
        renderLearn();
      };
    });
    const ropCheckBtn = document.getElementById("btnRopCheck");
    if (ropCheckBtn) {
      ropCheckBtn.onclick = async () => {
        state.ropCheckResult = await api("/api/learn/reorder-check", {
          lessonId: rop.id,
          order: state.ropOrder || ["C", "A", "D", "B"]
        });
        renderLearn();
      };
    }

    const swtArea = document.getElementById("swtStudioTextarea");
    const runSwtCheck = async () => {
      state.swtText = swtArea.value;
      const { formGate } = await api("/api/learn/swt-check", { text: state.swtText });
      const pill = document.getElementById("swtGatePill");
      const msg = document.getElementById("swtGateMsg");
      if (!pill || !msg) return;
      pill.textContent = formGate.passed ? "PASS · 1/1 Form" : "ZERO-OUT RISK";
      pill.className = `chip ${formGate.passed ? "chip-ok" : "chip-err"}`;
      msg.textContent = formGate.passed
        ? `${formGate.wordCount} words · 1 sentence — passes strict PTE Academic SWT form gate.`
        : formGate.reasons.join(" ");
    };
    swtArea.oninput = runSwtCheck;
    runSwtCheck();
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
            <strong>Latest Readiness Estimate — Overall ${d.overallScore}/90</strong>
            <span style="color:var(--muted);margin-left:8px;">
              (Speaking ${d.communicativeSkills?.speaking ?? "—"} · Writing ${d.communicativeSkills?.writing ?? "—"} · Reading ${d.communicativeSkills?.reading ?? "—"} · Listening ${d.communicativeSkills?.listening ?? "—"})
            </span>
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
  }

  async function resumeExamById(examId) {
    const st = await api(`/api/exam/${encodeURIComponent(examId)}/state`);
    openExamOverlay({
      examId: st.examId,
      blueprint: st.blueprint,
      currentIndex: st.currentIndex || 0,
      playedAudioIds: st.playedAudioIds || [],
      evaluations: st.evaluations || {},
      readingRemainingSec: st.readingRemainingSec,
      listeningRemainingSec: st.listeningRemainingSec,
      skipCheck: true
    });
  }

  function openExamOverlay(init) {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();

    state.exam = { id: init.examId, blueprint: init.blueprint };
    state.examIdx = Math.min(init.currentIndex, Math.max(0, init.blueprint.items.length - 1));
    state.examPlayed = new Set(init.playedAudioIds);
    state.examSubmitted = new Set(Object.keys(init.evaluations));
    state.examAnswers = {};
    state.readingLeft = init.readingRemainingSec;
    state.listeningLeft = init.listeningRemainingSec;
    state.examPhase = init.skipCheck ? "running" : "check";
    state.speakerChecked = false;
    state.micCheckReady = false;

    document.getElementById("examOverlay").classList.remove("hidden");
    if (state.examPhase === "check") renderPreTestCheck();
    else loadExamItem(state.examIdx);
  }

  function closeExamOverlay() {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();
    document.getElementById("examOverlay").classList.add("hidden");
    refreshDashboard();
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

  function stopMicStream() {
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

  function renderPreTestCheck() {
    const bp = state.exam.blueprint;
    const progEl = document.getElementById("examProgressFill");
    if (progEl) progEl.style.width = "0%";
    document.getElementById("examTopbar").innerHTML = `
      <div>
        <strong>Syfour Prep · ${esc(bp.title)}</strong>
        <div><span class="exam-part-pill">Pre-Test Equipment Check</span></div>
      </div>
      <div style="font-size:13px;color:var(--muted);">~${bp.estimatedMinutes} min · ${bp.scoredItemCount} scored items</div>
    `;

    document.getElementById("examStageInner").innerHTML = `
      <div>
        <h2 style="margin:0 0 6px;font-size:20px;">Headset &amp; Microphone Verification</h2>
        <p class="card-sub">Audio clips inside the exam play <strong>once only</strong> with no replay or scrub. Check your audio output and mic level before the clock begins.</p>
      </div>

      <div class="grid-equal-2">
        <div class="exam-box stack-sm">
          <strong>1. Speaker Check</strong>
          <p class="card-sub">Play the calibration tone to confirm comfortable volume.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCheckTone">Play Calibration Tone</button>
          <div id="speakerCheckStatus" style="font-size:12px;color:var(--muted);">Waiting for speaker check</div>
        </div>

        <div class="exam-box stack-sm">
          <strong>2. Microphone Check</strong>
          <p class="card-sub">Speaking tasks auto-stop after 3.0 seconds of silence. Audio stays strictly in memory.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCheckMic">Test Live Microphone</button>
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:12px;color:var(--muted);">Input level</span>
            <div class="mic-level-track"><div class="mic-level-fill" id="checkMicMeter"></div></div>
          </div>
          <div id="micCheckStatus" style="font-size:12px;color:var(--muted);">Optional in keyboard/offline testing</div>
        </div>
      </div>

      <div class="exam-box" style="font-size:13px;color:var(--muted);">
        <strong>Strict Exam Rules Active:</strong>
        Part 1 (Speaking &amp; Writing) &amp; Part 3 (Listening) lock backward navigation. Part 2 (Reading) shares one section timer with Back/Next enabled. Memorized templates on the 7 Post-Aug-2025 human-reviewed tasks trigger Content = 0.
      </div>
    `;

    document.getElementById("examFooter").innerHTML = `
      <button type="button" class="btn btn-secondary" id="btnCancelCheck">Exit to Exams Hub</button>
      <button type="button" class="btn btn-primary" id="btnBeginExam">Begin Exam →</button>
    `;

    document.getElementById("btnCancelCheck").onclick = closeExamOverlay;
    document.getElementById("btnCheckTone").onclick = () => {
      playTestBeep();
      state.speakerChecked = true;
      const el = document.getElementById("speakerCheckStatus");
      el.textContent = "✓ Calibration tone played";
      el.style.color = "var(--emerald)";
    };
    document.getElementById("btnCheckMic").onclick = async () => {
      const el = document.getElementById("micCheckStatus");
      try {
        stopMicStream();
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        state.mediaStream = stream;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        state.audioCtx = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const pump = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((s, v) => s + v, 0) / data.length;
          const bar = document.getElementById("checkMicMeter");
          if (bar) bar.style.width = `${Math.min(100, Math.round(avg * 1.9))}%`;
          state.analyserRaf = requestAnimationFrame(pump);
        };
        pump();
        state.micCheckReady = true;
        el.textContent = "✓ Live microphone input active";
        el.style.color = "var(--emerald)";
      } catch {
        el.textContent = "Microphone permission unavailable — you can still type responses or use keyboard fallback.";
      }
    };
    document.getElementById("btnBeginExam").onclick = () => {
      stopMicStream();
      clearExamTimers();
      state.examPhase = "running";
      loadExamItem(state.examIdx);
    };
  }

  function loadExamItem(index) {
    clearExamTimers();
    stopMicStream();
    stopAllPlayback();

    const bp = state.exam.blueprint;
    state.examIdx = Math.max(0, Math.min(index, bp.items.length - 1));
    const entry = bp.items[state.examIdx];
    const { item, spec } = entry;

    state.recordedBase64 = null;
    state.recordedDuration = 0;
    state.speakingStage = "idle";
    state.prepLeft = spec.prepSeconds || 0;
    state.recordLeft = spec.recordSeconds || 0;
    state.itemTimerLeft = spec.individualTimerSeconds || 0;

    renderExamHeaderAndStage(entry);
    startExamItemTimers(entry);
  }

  function renderExamHeaderAndStage(entry) {
    const bp = state.exam.blueprint;
    const { item, spec } = entry;
    const total = bp.items.length;
    const progEl = document.getElementById("examProgressFill");
    if (progEl) {
      progEl.style.width = `${Math.max(3, Math.round(((state.examIdx + 1) / Math.max(1, total)) * 100))}%`;
    }

    // Header Timers
    let timersHtml = "";
    if (spec.modality === "speaking") {
      timersHtml = `
        <div class="timer-block">
          <div class="timer-label">Prep</div>
          <div class="timer-value amber" id="tPrep">${fmtTime(state.prepLeft)}</div>
        </div>
        <div class="timer-block" style="padding-left:16px;border-left:1px solid var(--line);">
          <div class="timer-label">Record</div>
          <div class="timer-value" id="tRecord">${fmtTime(state.recordLeft)}</div>
        </div>
      `;
    } else if (spec.individualTimerSeconds > 0) {
      timersHtml = `
        <div class="timer-block">
          <div class="timer-label">Item Timer</div>
          <div class="timer-value amber" id="tItem">${fmtTime(state.itemTimerLeft)}</div>
        </div>
      `;
    } else if (spec.sharedTimerGroup === "reading") {
      timersHtml = `
        <div class="timer-block">
          <div class="timer-label">Reading Section</div>
          <div class="timer-value" id="tShared">${fmtTime(state.readingLeft)}</div>
        </div>
      `;
    } else if (spec.sharedTimerGroup === "listening_remainder") {
      timersHtml = `
        <div class="timer-block">
          <div class="timer-label">Listening Section</div>
          <div class="timer-value" id="tShared">${fmtTime(state.listeningLeft)}</div>
        </div>
      `;
    }

    document.getElementById("examTopbar").innerHTML = `
      <div>
        <strong>Syfour Prep · ${esc(bp.title)}</strong>
        <div><span class="exam-part-pill">Part ${spec.part}: ${esc(spec.partName)}</span></div>
      </div>
      <div style="font-weight:600;font-size:15px;">Question ${state.examIdx + 1} of ${total}</div>
      <div class="exam-timers">${timersHtml}</div>
    `;

    // Stage Body
    const stage = document.getElementById("examStageInner");
    const alreadyPlayed = state.examPlayed.has(item.id);
    const savedResp = state.examAnswers[item.id];

    let audioBlock = "";
    if (spec.singlePlayAudio && item.audioScript) {
      audioBlock = `
        <div class="exam-box stack-sm">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <strong id="examAudioLabel">${alreadyPlayed ? "Audio Completed · Single-Play Locked" : "Stimulus Audio · Plays Once Only (No Replay)"}</strong>
            ${
              alreadyPlayed
                ? `<span class="chip chip-neutral">Locked · 100%</span>`
                : `<button type="button" class="btn btn-primary btn-sm" id="btnPlayExamAudio">▶ Play Stimulus Audio</button>`
            }
          </div>
          <div class="mic-level-track"><div class="mic-level-fill" id="examAudioProg" style="width:${alreadyPlayed ? "100%" : "0%"};background:${alreadyPlayed ? "#94a3b8" : "var(--blue)"}"></div></div>
        </div>
      `;
    }

    let taskBody = "";
    if (spec.modality === "speaking") {
      const noteboard =
        item.type === "summarize_group_discussion" && item.turns
          ? `
          <div class="noteboard-grid">
            ${item.turns
              .slice(0, 3)
              .map(
                (t, i) => `
              <div class="noteboard-col">
                <div class="noteboard-head">Speaker ${i + 1} (${esc(t.speaker)})</div>
                <textarea placeholder="Quick shorthand notes..."></textarea>
              </div>
            `
              )
              .join("")}
          </div>
        `
          : "";

      taskBody = `
        ${item.svgChart ? `<div class="exam-box exam-box-paper" style="text-align:center;">${item.svgChart}</div>` : ""}
        ${item.promptText ? `<div class="exam-box exam-box-paper" style="font-size:16px;line-height:1.7;">${esc(item.promptText)}</div>` : ""}
        ${noteboard}
        <div class="exam-box stack-sm">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>Microphone Recording Status</strong>
                <span class="rec-state-pill" id="examRecPill">${state.prepLeft > 0 ? "Prep Countdown" : "Ready"}</span>
              </div>
              <div id="examRecStatusText" style="font-size:13px;color:var(--muted);margin-top:3px;">
                ${state.prepLeft > 0 ? `Recording opens in ${state.prepLeft} seconds` : "Ready to record"}
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="btnExamRecToggle">Start Mic Now</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:12px;color:var(--muted);">Live input volume</span>
            <div class="mic-level-track"><div class="mic-level-fill" id="examMicMeter"></div></div>
          </div>
          <div style="font-size:12px;color:var(--muted);">Microphone auto-stops after 3 seconds of silence.</div>
          <details style="margin-top:6px;">
            <summary style="font-size:12px;color:var(--muted);cursor:pointer;">Keyboard / Transcript Fallback (when mic is unavailable)</summary>
            <textarea id="examSpeakFallback" class="input-area" rows="3" style="margin-top:8px;font-size:13px;" placeholder="Type spoken response if testing without a microphone...">${esc(typeof savedResp === "string" ? savedResp : "")}</textarea>
          </details>
        </div>
      `;
    } else if (spec.modality === "writing") {
      const txt = typeof savedResp === "string" ? savedResp : "";
      const wc = (txt.trim().match(/\S+/g) || []).length;
      taskBody = `
        ${item.passage ? `<div class="exam-box" style="background:#fff;font-size:15px;line-height:1.7;">${esc(item.passage)}</div>` : ""}
        ${item.promptText ? `<div class="exam-box" style="background:#fff;font-size:15px;line-height:1.65;">${esc(item.promptText)}</div>` : ""}
        <textarea id="examWriteArea" class="input-area" rows="8" placeholder="Write your response here...">${esc(txt)}</textarea>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);">
          <span>Word Count: <strong id="examWriteWc">${wc}</strong></span>
          <span>${item.type === "summarize_written_text" ? "Rule: Strictly 1 sentence · 5–75 words" : item.type === "summarize_spoken_text" ? "Rule: 50–70 words (<40 or >100 zeroes score)" : "Rule: 200–300 words (<120 or >380 zeroes score)"}</span>
        </div>
      `;
    } else if (item.type === "reading_writing_fib") {
      const vals = Array.isArray(savedResp) ? savedResp : [];
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => {
        const idx = Number(idxStr);
        const opts = (item.blankDropdowns && item.blankDropdowns[idx]) || [];
        return `<select class="blank-inline-select" data-blank-idx="${idx}"><option value="">-- select --</option>${opts
          .map((o) => `<option value="${esc(o)}" ${vals[idx] === o ? "selected" : ""}>${esc(o)}</option>`)
          .join("")}</select>`;
      });
      taskBody = `<div class="exam-box" style="background:#fff;font-size:16px;line-height:2;">${rendered}</div>`;
    } else if (item.type === "reading_fib_drag") {
      const vals = Array.isArray(savedResp) ? savedResp : (item.expectedBlanks || []).map(() => "");
      state.examAnswers[item.id] = vals;
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => {
        const idx = Number(idxStr);
        return `<input type="text" class="blank-inline-input" style="width:128px;" data-blank-idx="${idx}" value="${esc(vals[idx] || "")}" placeholder="blank ${idx + 1}" />`;
      });
      taskBody = `
        <div class="exam-box" style="background:#fff;font-size:16px;line-height:2;">${rendered}</div>
        <div class="exam-box">
          <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px;">Word Bank (click to insert into next empty blank):</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;" id="examWordBank">
            ${(item.wordBank || []).map((w) => `<button type="button" class="bank-chip" data-bank-word="${esc(w)}">${esc(w)}</button>`).join("")}
          </div>
        </div>
      `;
    } else if (item.type === "listening_fib") {
      const vals = Array.isArray(savedResp) ? savedResp : [];
      const rendered = esc(item.blankTemplate || "").replace(/___(\d+)___/g, (_m, idxStr) => {
        const idx = Number(idxStr);
        return `<input type="text" class="blank-inline-input" style="width:132px;" data-blank-idx="${idx}" value="${esc(vals[idx] || "")}" placeholder="type word" />`;
      });
      taskBody = `<div class="exam-box" style="background:#fff;font-size:16px;line-height:2;">${rendered}</div>`;
    } else if (item.type === "reorder_paragraphs") {
      const order = Array.isArray(savedResp) ? savedResp : (item.paragraphs || []).map((p) => p.id);
      state.examAnswers[item.id] = order;
      const byId = Object.fromEntries((item.paragraphs || []).map((p) => [p.id, p]));
      taskBody = `
        <div class="stack-sm" id="examReorderList">
          ${order
            .map(
              (pid, i) => `
            <div class="reorder-card">
              <div style="font-size:14px;"><strong>${esc(pid)}.</strong> ${esc(byId[pid]?.text || "")}</div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm btn-secondary" data-move-up="${i}" ${i === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="btn btn-sm btn-secondary" data-move-down="${i}" ${i === order.length - 1 ? "disabled" : ""}>↓</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (item.type === "highlight_incorrect_words") {
      const picked = new Set(Array.isArray(savedResp) ? savedResp.map(Number) : []);
      state.examAnswers[item.id] = [...picked];
      taskBody = `
        <div class="exam-box" style="background:#fff;line-height:1.9;">
          ${(item.displayedWords || [])
            .map((w) => `<button type="button" class="hiw-word ${picked.has(w.index) ? "selected" : ""}" data-hiw-idx="${w.index}">${esc(w.text)}</button>`)
            .join(" ")}
        </div>
      `;
    } else if (item.type === "write_from_dictation") {
      taskBody = `
        <textarea id="examWfdArea" class="input-area" rows="4" placeholder="Type the exact sentence you heard...">${esc(typeof savedResp === "string" ? savedResp : "")}</textarea>
      `;
    } else if (item.type === "reading_mcq_multiple" || item.type === "listening_mcq_multiple") {
      const picked = new Set(Array.isArray(savedResp) ? savedResp : []);
      taskBody = `
        ${item.passage ? `<div class="exam-box" style="background:#fff;font-size:15px;line-height:1.7;">${esc(item.passage)}</div>` : ""}
        ${item.promptText ? `<div style="font-weight:600;">${esc(item.promptText)}</div>` : ""}
        <div class="stack-sm">
          ${(item.options || [])
            .map(
              (o) => `
            <label class="choice-row">
              <input type="checkbox" value="${esc(o.id)}" data-mcq-multi ${picked.has(o.id) ? "checked" : ""} />
              <span><strong>${esc(o.id)}.</strong> ${esc(o.text)}</span>
            </label>
          `
            )
            .join("")}
        </div>
      `;
    } else {
      // Single choice: reading_mcq_single, listening_mcq_single, highlight_correct_summary, select_missing_word
      const chosen = typeof savedResp === "string" ? savedResp : "";
      taskBody = `
        ${item.passage ? `<div class="exam-box" style="background:#fff;font-size:15px;line-height:1.7;">${esc(item.passage)}</div>` : ""}
        ${item.promptText ? `<div style="font-weight:600;">${esc(item.promptText)}</div>` : ""}
        <div class="stack-sm">
          ${(item.options || [])
            .map(
              (o) => `
            <label class="choice-row">
              <input type="radio" name="examSingleChoice" value="${esc(o.id)}" ${chosen === o.id ? "checked" : ""} />
              <span><strong>${esc(o.id)}.</strong> ${esc(o.text)}</span>
            </label>
          `
            )
            .join("")}
        </div>
      `;
    }

    stage.innerHTML = `
      <div style="font-size:15px;line-height:1.55;">
        <strong>${esc(spec.title)}</strong> — ${esc(spec.instructions)}
      </div>
      ${audioBlock}
      ${taskBody}
    `;

    // Footer Navigation (Part 1 & 3 lock Back; Part 2 Reading allows Back)
    const canGoBack = spec.allowBackNav && state.examIdx > 0 && bp.items[state.examIdx - 1]?.spec.part === spec.part;
    const isLast = state.examIdx === total - 1;
    document.getElementById("examFooter").innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <button type="button" class="btn btn-secondary btn-sm" id="btnExamSaveExit">Save &amp; Pause</button>
        ${
          canGoBack
            ? `<button type="button" class="btn btn-secondary" id="btnExamPrev">← Previous</button>`
            : `<span style="font-size:13px;color:var(--muted);">Previous (Locked in Part ${spec.part})</span>`
        }
      </div>
      <button type="button" class="btn btn-primary" id="btnExamNext">${isLast ? "Finish &amp; Score Exam →" : "Next →"}</button>
    `;

    // Wire item interactive handlers
    const playBtn = document.getElementById("btnPlayExamAudio");
    if (playBtn) {
      playBtn.onclick = async () => {
        playBtn.disabled = true;
        try {
          await api(`/api/exam/${encodeURIComponent(state.exam.id)}/audio-played`, { itemId: item.id });
          state.examPlayed.add(item.id);
          const lbl = document.getElementById("examAudioLabel");
          const prog = document.getElementById("examAudioProg");
          if (lbl) lbl.textContent = "Playing Stimulus Audio (Single-Play)...";
          if (prog) prog.style.width = "55%";
          playStimulusAudio({
            itemId: item.id,
            text: item.audioScript,
            accent: "en-AU",
            rate: 1.0,
            onEnd: () => {
              if (lbl) lbl.textContent = "Audio Completed · Single-Play Locked";
              if (prog) { prog.style.width = "100%"; prog.style.background = "#94a3b8"; }
              playBtn.remove();
            }
          });
        } catch (err) {
          playBtn.textContent = err.message;
        }
      };
    }

    const writeEl = document.getElementById("examWriteArea");
    if (writeEl) {
      writeEl.oninput = () => {
        state.examAnswers[item.id] = writeEl.value;
        const wcEl = document.getElementById("examWriteWc");
        if (wcEl) wcEl.textContent = String((writeEl.value.trim().match(/\S+/g) || []).length);
      };
    }

    const wfdEl = document.getElementById("examWfdArea");
    if (wfdEl) wfdEl.oninput = () => { state.examAnswers[item.id] = wfdEl.value; };

    const speakFb = document.getElementById("examSpeakFallback");
    if (speakFb) speakFb.oninput = () => { state.examAnswers[item.id] = speakFb.value; };

    const recToggle = document.getElementById("btnExamRecToggle");
    if (recToggle) {
      recToggle.onclick = () => {
        if (state.speakingStage === "recording") stopExamMicRecording("Stopped manually");
        else startExamMicRecording(entry);
      };
    }

    stage.querySelectorAll("[data-blank-idx]").forEach((el) => {
      const handler = () => {
        const arr = Array.isArray(state.examAnswers[item.id]) ? [...state.examAnswers[item.id]] : [];
        arr[Number(el.dataset.blankIdx)] = el.value;
        state.examAnswers[item.id] = arr;
      };
      el.onchange = handler;
      el.oninput = handler;
    });

    stage.querySelectorAll("[data-bank-word]").forEach((btn) => {
      btn.onclick = () => {
        const inputs = [...stage.querySelectorAll("input[data-blank-idx]")];
        const empty = inputs.find((inp) => !inp.value.trim()) || inputs[0];
        if (!empty) return;
        empty.value = btn.dataset.bankWord;
        empty.dispatchEvent(new Event("input"));
      };
    });

    stage.querySelectorAll("[data-move-up]").forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.moveUp);
        const arr = [...state.examAnswers[item.id]];
        [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        state.examAnswers[item.id] = arr;
        renderExamHeaderAndStage(entry);
      };
    });

    stage.querySelectorAll("[data-move-down]").forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.moveDown);
        const arr = [...state.examAnswers[item.id]];
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        state.examAnswers[item.id] = arr;
        renderExamHeaderAndStage(entry);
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
      };
    });

    stage.querySelectorAll("[data-mcq-multi]").forEach((cb) => {
      cb.onchange = () => {
        const vals = [...stage.querySelectorAll("[data-mcq-multi]:checked")].map((x) => x.value);
        state.examAnswers[item.id] = vals;
      };
    });

    stage.querySelectorAll('input[name="examSingleChoice"]').forEach((r) => {
      r.onchange = () => { state.examAnswers[item.id] = r.value; };
    });

    document.getElementById("btnExamSaveExit").onclick = async () => {
      await api(`/api/exam/${encodeURIComponent(state.exam.id)}/checkpoint`, {
        currentIndex: state.examIdx,
        readingRemainingSec: state.readingLeft,
        listeningRemainingSec: state.listeningLeft
      }).catch(() => {});
      closeExamOverlay();
    };

    const prevBtn = document.getElementById("btnExamPrev");
    if (prevBtn) prevBtn.onclick = () => loadExamItem(state.examIdx - 1);

    document.getElementById("btnExamNext").onclick = () => submitCurrentExamItemAndAdvance(entry);
  }

  function startExamItemTimers(entry) {
    const { spec } = entry;
    state.tickHandle = setInterval(() => {
      if (spec.modality === "speaking") {
        if (state.speakingStage === "idle" && state.prepLeft > 0) {
          state.prepLeft -= 1;
          const el = document.getElementById("tPrep");
          if (el) el.textContent = fmtTime(state.prepLeft);
          const st = document.getElementById("examRecStatusText");
          if (st) st.textContent = state.prepLeft > 0 ? `Recording opens in ${state.prepLeft} seconds` : "Opening microphone...";
          if (state.prepLeft <= 0) startExamMicRecording(entry);
        } else if (state.speakingStage === "recording" && state.recordLeft > 0) {
          state.recordLeft -= 1;
          const el = document.getElementById("tRecord");
          if (el) el.textContent = fmtTime(state.recordLeft);
          if (state.recordLeft <= 0) stopExamMicRecording("Time limit reached");
        }
      } else if (spec.individualTimerSeconds > 0 && state.itemTimerLeft > 0) {
        state.itemTimerLeft -= 1;
        const el = document.getElementById("tItem");
        if (el) el.textContent = fmtTime(state.itemTimerLeft);
      } else if (spec.sharedTimerGroup === "reading" && state.readingLeft > 0) {
        state.readingLeft -= 1;
        const el = document.getElementById("tShared");
        if (el) el.textContent = fmtTime(state.readingLeft);
      } else if (spec.sharedTimerGroup === "listening_remainder" && state.listeningLeft > 0) {
        state.listeningLeft -= 1;
        const el = document.getElementById("tShared");
        if (el) el.textContent = fmtTime(state.listeningLeft);
      }
    }, 1000);
  }

  async function startExamMicRecording(entry) {
    const status = document.getElementById("examRecStatusText");
    const toggleBtn = document.getElementById("btnExamRecToggle");
    const pill = document.getElementById("examRecPill");
    state.speakingStage = "recording";
    state.recStartMs = Date.now();
    state.silenceStartMs = Date.now();
    state.mediaChunks = [];
    if (toggleBtn) toggleBtn.textContent = "Stop Recording";
    if (pill) {
      pill.className = "rec-state-pill live";
      pill.innerHTML = `<span class="rec-live-dot"></span><span>Recording Live</span>`;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.mediaStream = stream;
      state.mediaRecorder = new MediaRecorder(stream);
      state.recordedMime = state.mediaRecorder.mimeType || "audio/webm";
      state.mediaRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) state.mediaChunks.push(ev.data); };
      state.mediaRecorder.onstop = async () => {
        if (state.mediaChunks.length > 0) {
          const blob = new Blob(state.mediaChunks, { type: state.recordedMime });
          state.recordedBase64 = await blobToBase64(blob);
          state.recordedDuration = Math.max(2, Math.round((Date.now() - state.recStartMs) / 1000));
        }
      };
      state.mediaRecorder.start();

      // Live volume meter + 3-second silence auto-stop
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      state.audioCtx = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      let heardSpeech = false;

      const monitor = () => {
        if (state.speakingStage !== "recording") return;
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
        const bar = document.getElementById("examMicMeter");
        if (bar) bar.style.width = `${Math.min(100, Math.round(avg * 2))}%`;
        if (avg > 12) {
          heardSpeech = true;
          state.silenceStartMs = Date.now();
        } else if (heardSpeech && Date.now() - state.silenceStartMs >= (entry.spec.silenceStopSeconds || 3) * 1000) {
          stopExamMicRecording("Auto-stopped after 3.0s silence");
          return;
        }
        state.analyserRaf = requestAnimationFrame(monitor);
      };
      monitor();
      if (status) status.textContent = "Recording active — speak clearly (auto-stops on 3s silence)";
    } catch {
      state.speakingStage = "done";
      if (status) status.textContent = "Microphone unavailable — use the Keyboard / Transcript Fallback below.";
      if (toggleBtn) toggleBtn.textContent = "Mic Unavailable";
      if (pill) {
        pill.className = "rec-state-pill";
        pill.textContent = "Keyboard Fallback";
      }
    }
  }

  function stopExamMicRecording(reason) {
    if (state.speakingStage !== "recording") return;
    state.speakingStage = "done";
    stopMicStream();
    const status = document.getElementById("examRecStatusText");
    const toggleBtn = document.getElementById("btnExamRecToggle");
    const pill = document.getElementById("examRecPill");
    if (status) status.textContent = `Recording completed (${reason}). Click Next to submit.`;
    if (toggleBtn) toggleBtn.textContent = "Recorded ✓";
    if (pill) {
      pill.className = "rec-state-pill done";
      pill.textContent = "Captured ✓";
    }
  }

  async function submitCurrentExamItemAndAdvance(entry) {
    const nextBtn = document.getElementById("btnExamNext");
    if (nextBtn) { nextBtn.disabled = true; nextBtn.textContent = "Saving..."; }
    if (state.speakingStage === "recording") {
      stopExamMicRecording("Submitted");
      await new Promise((r) => setTimeout(r, 150));
    }
    const { item, spec } = entry;
    const response = state.examAnswers[item.id] ?? "";
    const bp = state.exam.blueprint;
    const isLast = state.examIdx === bp.items.length - 1;

    try {
      await api(`/api/exam/${encodeURIComponent(state.exam.id)}/submit`, {
        itemId: item.id,
        response,
        ...(state.recordedBase64 ? { audioBase64: state.recordedBase64, mimeType: state.recordedMime } : {}),
        durationSeconds: state.recordedDuration || 18,
        nextIndex: isLast ? state.examIdx : state.examIdx + 1,
        readingRemainingSec: state.readingLeft,
        listeningRemainingSec: state.listeningLeft
      });
      state.examSubmitted.add(item.id);
    } catch (err) {
      // Allow moving past already-submitted locked items if resumed
      if (err.data?.error !== "no_back_navigation") {
        if (nextBtn) { nextBtn.disabled = false; nextBtn.textContent = isLast ? "Finish & Score Exam →" : "Next →"; }
        alert(err.message);
        return;
      }
    }

    if (isLast) {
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
    } else {
      const nextIdx = state.examIdx + 1;
      const nextEntry = bp.items[nextIdx];
      // Silently preload next audio clip from disk ($0) when upcoming item has stimulus audio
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
    const ruleText =
      nextPart === 2
        ? `Shared Reading timer (${fmtTime(state.readingLeft)}). Back and Next navigation are unlocked inside Part 2.`
        : `Listening section starts now. Every audio clip plays once only with no replay or backward navigation.`;

    const stepClass = (p) => (p < nextPart ? "done" : p === nextPart ? "next" : "");
    const stepMark = (p) => (p < nextPart ? "✓ " : "");

    document.getElementById("examTopbar").innerHTML = `
      <div>
        <strong>Syfour Prep · ${esc(bp.title)}</strong>
        <div><span class="exam-part-pill">Section Transition</span></div>
      </div>
      <div style="font-weight:600;font-size:14px;">Part ${prevPart} Complete → Part ${nextPart}</div>
    `;
    document.getElementById("examStageInner").innerHTML = `
      <div class="section-transition-card stack">
        <div class="part-stepper">
          <span class="part-step-pill ${stepClass(1)}">${stepMark(1)}Part 1 · Speaking &amp; Writing</span>
          <span class="part-step-pill ${stepClass(2)}">${stepMark(2)}Part 2 · Reading</span>
          <span class="part-step-pill ${stepClass(3)}">${stepMark(3)}Part 3 · Listening</span>
        </div>
        <h2 style="margin:0;font-size:24px;letter-spacing:-0.02em;">Starting Part ${nextPart}: ${esc(nextPartName)}</h2>
        <p style="margin:0;color:var(--muted);font-size:14px;line-height:1.6;">${esc(ruleText)}</p>
        <div style="margin-top:6px;">
          <button type="button" class="btn btn-primary" id="btnContinueNextPart">Continue to Part ${nextPart} →</button>
        </div>
      </div>
    `;
    document.getElementById("examFooter").innerHTML = `
      <span style="font-size:12px;color:var(--muted);">Timer is paused briefly during this section transition.</span>
      <button type="button" class="btn btn-primary" id="btnFooterContinuePart">Begin Part ${nextPart} →</button>
    `;
    const go = () => loadExamItem(nextIdx);
    document.getElementById("btnContinueNextPart").onclick = go;
    document.getElementById("btnFooterContinuePart").onclick = go;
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
    const enVals = enablingList.map(([k, label]) => ({ key: k, label, val: d.enablingSkills?.[k] ?? 65 }));
    const minEn = Math.min(...enVals.map((e) => e.val));

    // Score Trajectory SVG points
    const ptsData = (d.history && d.history.length >= 2)
      ? d.history.map((h, i) => ({ label: `Mock ${i + 1}`, score: h.overallScore }))
      : [
          { label: "Baseline", score: Math.max(50, d.overallScore - 8) },
          { label: "Week 2", score: Math.max(54, d.overallScore - 4) },
          { label: "Week 3", score: Math.max(56, d.overallScore - 2) },
          { label: "Current", score: d.overallScore }
        ];
    const minY = Math.min(50, d.targetBand - 10, ...ptsData.map((p) => p.score)) - 3;
    const maxY = Math.max(85, d.targetBand + 8, ...ptsData.map((p) => p.score)) + 3;
    const mapX = (i) => 42 + (i * 330) / Math.max(1, ptsData.length - 1);
    const mapY = (v) => 150 - ((v - minY) / Math.max(1, maxY - minY)) * 124;
    const polyPts = ptsData.map((p, i) => `${mapX(i).toFixed(1)},${mapY(p.score).toFixed(1)}`).join(" ");
    const targetY = mapY(d.targetBand).toFixed(1);

    const openMistakes = (d.mistakes || []).filter((m) => !m.resolved);
    const filteredMistakes = state.mistakeFilter === "all"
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
                <strong style="color:var(--emerald);font-size:15px;">✓ Session Complete · ${dr.cleared} Mistake${dr.cleared === 1 ? "" : "s"} Cleared!</strong>
                <div style="font-size:12px;color:var(--muted);margin-top:3px;">Your Daily Study Plan and Personal Mistake Bank have been updated.</div>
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
                <strong style="color:var(--blue);">Clear-${dr.queue.length} Mistake Drill · Card ${dr.idx + 1} of ${dr.queue.length}</strong>
                <div class="drill-dots">
                  ${dr.queue.map((_, i) => `<span class="drill-dot ${i < dr.idx ? "done" : i === dr.idx ? "current" : ""}"></span>`).join("")}
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="btnCloseDrill">Close Drill</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px;">
              <span class="chip ${badgeTone(cur.category)}">${esc(cur.badge)}</span>
              <strong>${esc(cur.summary)}</strong>
              ${cur.category === "spelling" || cur.category === "consonants" ? `<button type="button" class="btn btn-sm btn-soft" id="btnDrillAudio" data-listen-word="${esc(listenWord)}">▶ Hear Word</button>` : ""}
            </div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">${esc(cur.detail)} — ${promptHint}</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <input type="text" id="mistakeDrillInput" class="input-area" style="flex:1;min-width:200px;padding:9px 12px;font-size:13px;" placeholder="Type corrected fix..." value="${esc(dr.input || "")}" />
              <button type="button" class="btn btn-primary btn-sm" id="btnDrillVerify">Verify &amp; Clear</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnDrillSkip">Skip →</button>
            </div>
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
          <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:6px;">Completed Timed Exams (click any run to inspect its full Score Report &amp; Item Review):</div>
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
      const visaTarget = (d.visaTargets || []).find((v) => v.band === d.targetBand) || { minPerSkill: d.targetBand, label: `${d.targetBand}+` };
      const commPairs = [
        ["Speaking", rep.communicativeSkills?.speaking?.score],
        ["Writing", rep.communicativeSkills?.writing?.score],
        ["Reading", rep.communicativeSkills?.reading?.score],
        ["Listening", rep.communicativeSkills?.listening?.score]
      ];
      const belowFloor = commPairs.filter(([, sc]) => typeof sc === "number" && sc < visaTarget.minPerSkill);
      const anyHighTemplate = reviews.some((r) => r.templateRisk === "high");

      const scoredReviews = reviews.filter((r) => r.scored);
      const filteredReviews = scoredReviews.filter((r) => {
        if (state.reviewFilter === "needs_work") return r.ratio < 0.75;
        if (state.reviewFilter === "human") return r.humanReviewed;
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

        return `
          <div class="review-item-card">
            <button type="button" class="review-item-head" data-toggle-review="${esc(it.itemId)}">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="chip chip-blue">${esc(it.shortTitle)}</span>
                <strong>${esc(it.title)}</strong>
                <span style="font-size:12px;color:var(--muted);">Part ${it.part}</span>
                ${it.humanReviewed ? `<span class="chip" style="background:var(--violet-soft);color:var(--violet);">Human+AI</span>` : ""}
                ${it.templateRisk === "high" ? `<span class="chip chip-err">Template Zero-Out</span>` : ""}
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="chip ${ratioTone}">${it.score} / ${it.maxScore}</span>
                <span class="no-print" style="font-size:12px;color:var(--muted);">${isOpen ? "Hide ▲" : "Review ▼"}</span>
              </div>
            </button>
            ${
              isOpen
                ? `
              <div class="review-item-body">
                <div class="review-prompt-box"><strong>Prompt:</strong> ${esc(it.promptPreview)}</div>
                <div class="review-compare">
                  <div class="review-pane">
                    <div class="review-pane-label">Your Response</div>
                    <div>${esc(it.studentAnswer)}</div>
                    ${wfdChips}
                    ${blanksChips}
                    ${inlineCorrs}
                  </div>
                  <div class="review-pane model">
                    <div class="review-pane-label">Band 79+ Model / Answer Key</div>
                    <div>${esc(it.modelAnswer)}</div>
                    ${
                      it.fixes?.length
                        ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #cce8d8;font-size:12px;color:var(--ink);"><strong>Top Fixes:</strong><ul style="margin:4px 0 0 16px;padding:0;">${it.fixes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`
                        : ""
                    }
                  </div>
                </div>
                <div class="no-print" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                  <span style="font-size:12px;color:var(--muted);">${esc(it.summaryNote)}</span>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-soft" data-coach-explain="${esc(it.itemId)}">Ask AI Coach Why</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-open-studio="${esc(it.recommendedStudio)}">Open Matching Studio</button>
                    <button type="button" class="btn btn-sm btn-primary" data-drill-type="${esc(it.type)}">Practice Similar Task →</button>
                  </div>
                </div>
                ${(() => {
                  const ck = `${state.lastExamReport.examId}:${it.itemId}`;
                  const ex = state.coachExplanations[ck];
                  if (!ex) return "";
                  return `
                    <div class="coach-why-box">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                        <strong style="color:var(--blue);">AI Coach Explanation</strong>
                        <span class="chip chip-blue">${ex.mode === "live" ? "Live AI" : "Coach Rubric"}</span>
                      </div>
                      <ul style="margin:0 0 6px 16px;padding:0;">
                        ${(ex.bullets || []).map((b) => `<li>${esc(b)}</li>`).join("")}
                      </ul>
                      <div style="font-weight:600;color:var(--emerald);">Exam Habit: ${esc(ex.tip || "")}</div>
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
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--blue);">Syfour Prep · Official-Style PTE Academic Score Report</div>
              <h3 class="card-title" style="font-size:19px;margin-top:3px;">${esc(state.lastExamReport.title)}</h3>
              <p class="card-sub">Candidate: ${esc(d.displayName)} · Completed ${state.lastExamReport.finishedAt ? new Date(state.lastExamReport.finishedAt).toLocaleString() : "Recently"} · Post-Aug-2025 Rubric</p>
            </div>
            <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-secondary" id="btnExpandAllReviews">Expand All Items</button>
              <button type="button" class="btn btn-sm btn-primary" id="btnPrintScoreReport">Print / Save PDF Report</button>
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
                  ${belowFloor.length === 0 ? `✓ Cleared ${esc(visaTarget.label)} Floor` : `⚠ ${belowFloor.length} skill${belowFloor.length === 1 ? "" : "s"} below ${visaTarget.minPerSkill}`}
                </span>
              </div>
            </div>

            <div class="stack-sm">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
                <strong style="font-size:13px;">Communicative Skills (Target min ${visaTarget.minPerSkill}/90)</strong>
                <span class="chip ${anyHighTemplate ? "chip-err" : "chip-ok"}">
                  ${anyHighTemplate ? "⚠ Template Penalty Triggered" : "✓ Clean Post-2025 Human+AI Integrity"}
                </span>
              </div>
              ${commPairs
                .map(([lbl, sc]) => {
                  const val = typeof sc === "number" ? sc : null;
                  const pct = val !== null ? Math.max(6, Math.min(100, Math.round(((val - 10) / 80) * 100))) : 0;
                  const repFloorPct = Math.round(((visaTarget.minPerSkill - 10) / 80) * 100);
                  const gap = val !== null ? val - visaTarget.minPerSkill : null;
                  const tone = gap !== null && gap < 0 ? "amber" : "blue";
                  const deltaHtml = gap === null ? "" : gap < 0 ? `<span class="skill-delta gap">${gap}</span>` : `<span class="skill-delta ok">✓</span>`;
                  return `
                    <div class="skill-bar-row">
                      <span class="skill-bar-label">${lbl}</span>
                      <div class="skill-track">
                        <div class="skill-fill ${tone}" style="width:${pct}%"></div>
                        <div class="skill-floor-tick" style="left:${repFloorPct}%" title="Min ${visaTarget.minPerSkill}"></div>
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
              <h4 class="card-title" style="margin:0;">Post-Exam Item-by-Item Review (${scoredReviews.length} Scored Item${scoredReviews.length === 1 ? "" : "s"})</h4>
              <p class="card-sub">Compare your exact response side-by-side against Band 79+ models &amp; answer keys.</p>
            </div>
            <div class="segmented no-print">
              ${[
                ["all", `All (${scoredReviews.length})`],
                ["needs_work", `Needs Work (${scoredReviews.filter((r) => r.ratio < 0.75).length})`],
                ["human", `Human-Reviewed (${scoredReviews.filter((r) => r.humanReviewed).length})`],
                ["perfect", `Perfect (${scoredReviews.filter((r) => r.ratio >= 0.99).length})`]
              ]
                .map(([k, lbl]) => `<button type="button" class="seg-btn ${state.reviewFilter === k ? "active" : ""}" data-rfilter="${k}">${lbl}</button>`)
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
          <h3 class="card-title">Post-Exam Score Report &amp; Item-by-Item Review</h3>
          <p class="card-sub" style="margin-bottom:12px;">Complete any Quick Timed Exam or Section Sprint to generate your Official-Style Printable Score Report with side-by-side Band 79+ model answers.</p>
          <button type="button" class="btn btn-primary btn-sm" data-go-view="exams">Launch Express Mini-Mock →</button>
        </div>
      `;
    }

    const areaPts = `${mapX(0).toFixed(1)},152 ${polyPts} ${mapX(ptsData.length - 1).toFixed(1)},152`;

    document.getElementById("progressContent").innerHTML = `
      <div class="stack">
        ${historyPillsHtml}
        ${latestReportHtml}

        <div class="grid-equal-2 no-print">
          <!-- Left: 6 Enabling Skills Breakdown -->
          <div class="card">
            <h2 class="card-title" style="margin-bottom:14px;">Enabling Skills Breakdown</h2>
            <div class="stack-sm">
              ${enVals
                .map((e) => {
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
          <div class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Score Trajectory</h2>
            <svg viewBox="0 0 410 185" style="width:100%;height:auto;display:block;" role="img" aria-label="PTE score trajectory chart">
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
            </svg>
          </div>
        </div>

        <!-- Personal Mistake Bank -->
        <div class="card no-print">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
            <div>
              <h2 class="card-title">Personal Mistake Bank · ${openMistakes.length} Active Fix${openMistakes.length === 1 ? "" : "es"}</h2>
              <p class="card-sub">Automatically collected from your Exam Runner &amp; Learn Studio checks.</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              ${openMistakes.length > 0 && !state.mistakeDrill ? `<button type="button" class="btn btn-primary btn-sm" id="btnStartMistakeDrill">Start Clear-${Math.min(5, openMistakes.length)} Drill →</button>` : ""}
              <div class="segmented">
                ${[
                  ["all", "All"],
                  ["spelling", "Spelling"],
                  ["consonants", "Consonants"],
                  ["collocations", "Collocations"],
                  ["grammar_form", "Grammar"]
                ]
                  .map(([k, lbl]) => `<button type="button" class="seg-btn ${state.mistakeFilter === k ? "active" : ""}" data-mfilter="${k}">${lbl}</button>`)
                  .join("")}
              </div>
            </div>
          </div>

          ${mistakeDrillHtml}

          <div>
            ${
              filteredMistakes.length === 0
                ? `<div class="coach-callout" style="color:var(--muted);">No active mistakes in this filter yet. Run a Learn Studio check (like Write from Dictation or Read Aloud) or a Quick Timed Exam to populate personalized fixes automatically.</div>`
                : filteredMistakes
                    .map(
                      (m) => `
                  <div class="mistake-row">
                    <div class="mistake-left">
                      <span class="chip ${badgeTone(m.category)}">${esc(m.badge)}</span>
                      <div>
                        <div style="font-weight:600;color:var(--ink);">${esc(m.summary)}</div>
                        <div style="font-size:12px;color:var(--muted);">${esc(m.detail)}</div>
                      </div>
                    </div>
                    <div style="display:flex;gap:8px;flex-shrink:0;">
                      <button type="button" class="btn btn-sm btn-secondary" data-open-studio="${esc(m.studio)}">Open Studio</button>
                      <button type="button" class="btn btn-sm btn-soft" data-resolve-mistake="${esc(m.id)}">Mark Fixed</button>
                    </div>
                  </div>
                `
                    )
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
      b.onclick = () => {
        startNewExam({ mode: "targeted_drill", questionTypes: [b.dataset.drillType], includePersonalIntro: false });
      };
    });

    const startDrillBtn = document.getElementById("btnStartMistakeDrill");
    if (startDrillBtn) {
      startDrillBtn.onclick = () => {
        state.mistakeDrill = {
          queue: openMistakes.slice(0, 5),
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
    if (drillVerifyBtn && state.mistakeDrill) {
      drillVerifyBtn.onclick = async () => {
        const dr = state.mistakeDrill;
        const cur = dr.queue[dr.idx];
        if (!cur) return;
        const out = await api("/api/student/mistakes/drill-check", {
          learnerId: LEARNER_ID,
          mistakeId: cur.id,
          attemptText: dr.input || ""
        });
        dr.lastFeedback = out;
        if (out.passed) {
          dr.cleared += 1;
          dr.idx += 1;
          dr.input = "";
          await refreshDashboard();
        }
        renderProgress();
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

    document.querySelectorAll("[data-coach-explain]").forEach((b) => {
      b.onclick = async () => {
        if (!state.lastExamReport?.examId) return;
        const itemId = b.dataset.coachExplain;
        b.disabled = true;
        b.textContent = "Explaining...";
        try {
          const out = await api(`/api/exam/${encodeURIComponent(state.lastExamReport.examId)}/coach-explain`, { itemId });
          state.coachExplanations[`${state.lastExamReport.examId}:${itemId}`] = out;
          renderProgress();
        } catch (err) {
          b.disabled = false;
          b.textContent = err.message || "Try again";
        }
      };
    });

    document.querySelectorAll("[data-mfilter]").forEach((b) => {
      b.onclick = () => { state.mistakeFilter = b.dataset.mfilter; renderProgress(); };
    });
    document.querySelectorAll("[data-open-studio]").forEach((b) => {
      b.onclick = () => { setView("learn"); setStudio(b.dataset.openStudio); };
    });
    document.querySelectorAll("[data-resolve-mistake]").forEach((b) => {
      b.onclick = async () => {
        await api("/api/student/mistakes/resolve", { learnerId: LEARNER_ID, mistakeId: b.dataset.resolveMistake, resolved: true });
        await refreshDashboard();
        renderProgress();
      };
    });
  }

  // ---------- Profile, Exam Countdown & Cross-Device Handle Switch Modal ----------
  function openProfileModal() {
    const d = state.dashboard;
    document.getElementById("profNameInput").value = d?.displayName || "";
    document.getElementById("profDateInput").value = d?.examDate || "";
    document.getElementById("profBandSelect").value = String(d?.targetBand || 65);
    document.getElementById("profCurrentId").textContent = LEARNER_ID;
    document.getElementById("profSwitchInput").value = "";
    document.getElementById("profModalStatus").textContent = "";
    document.getElementById("profileModal").classList.remove("hidden");
  }

  function closeProfileModal() {
    document.getElementById("profileModal").classList.add("hidden");
  }

  function bindGoViewButtons() {
    document.querySelectorAll("[data-go-view]").forEach((btn) => {
      btn.onclick = () => setView(btn.dataset.goView);
    });
  }

  // ---------- Event Wiring & Startup ----------
  document.getElementById("btnOpenProfileModal").addEventListener("click", openProfileModal);
  document.getElementById("btnMobileProfile").addEventListener("click", openProfileModal);
  document.getElementById("btnCloseProfileModal").addEventListener("click", closeProfileModal);
  document.getElementById("profileModal").addEventListener("click", (ev) => {
    if (ev.target && ev.target.id === "profileModal") closeProfileModal();
  });

  document.getElementById("btnSaveProfile").addEventListener("click", async () => {
    const displayName = document.getElementById("profNameInput").value.trim();
    const examDate = document.getElementById("profDateInput").value.trim() || null;
    const targetBand = Number(document.getElementById("profBandSelect").value);
    const statusEl = document.getElementById("profModalStatus");
    await api("/api/student/profile", { learnerId: LEARNER_ID, displayName, examDate, targetBand });
    await refreshDashboard();
    statusEl.textContent = "✓ Profile & exam countdown saved.";
    setTimeout(closeProfileModal, 500);
  });

  document.getElementById("btnSwitchProfile").addEventListener("click", async () => {
    const handle = document.getElementById("profSwitchInput").value.trim();
    const statusEl = document.getElementById("profModalStatus");
    if (handle.length < 2) {
      statusEl.textContent = "Enter at least 2 characters (e.g. name or email).";
      return;
    }
    const out = await api("/api/student/switch", { handle });
    LEARNER_ID = out.learnerId;
    try { localStorage.setItem("syfour_pte_learner_id", LEARNER_ID); } catch {}
    state.lastExamReport = null;
    state.mistakeDrill = null;
    state.coachExplanations = {};
    await refreshDashboard();
    document.getElementById("profCurrentId").textContent = LEARNER_ID;
    document.getElementById("profNameInput").value = out.displayName;
    document.getElementById("profDateInput").value = out.examDate || "";
    statusEl.textContent = out.existed ? `✓ Synced existing profile "${out.displayName}".` : `✓ Created new study profile "${out.displayName}".`;
  });

  document.querySelectorAll(".nav-item, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  document.querySelectorAll(".studio-tab").forEach((btn) => {
    btn.addEventListener("click", () => setStudio(btn.dataset.studio));
  });

  document.querySelectorAll("[data-target-band]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetBand = Number(btn.dataset.targetBand);
      await api("/api/student/target", { learnerId: LEARNER_ID, targetBand });
      await refreshDashboard();
    });
  });

  document.getElementById("btnHomeQuickExam").addEventListener("click", () => {
    startNewExam({ mode: "quick_express_mock", includePersonalIntro: false });
  });
  document.getElementById("btnHomeFullExam").addEventListener("click", () => {
    startNewExam({ mode: "realistic_full_mock", includePersonalIntro: true });
  });

  // Keyboard shortcut: Ctrl/Cmd + Enter submits/advances in Clinical Exam Runner (non-speaking tasks)
  document.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter" && state.exam && state.examPhase === "running") {
      const entry = state.exam.blueprint.items[state.examIdx];
      if (entry && entry.spec.modality !== "speaking") {
        const nextBtn = document.getElementById("btnExamNext");
        if (nextBtn && !nextBtn.disabled) {
          ev.preventDefault();
          nextBtn.click();
        }
      }
    }
  });

  bindGoViewButtons();
  refreshDashboard().catch((err) => {
    console.error("Failed to initialize Syfour Prep:", err);
  });
})();

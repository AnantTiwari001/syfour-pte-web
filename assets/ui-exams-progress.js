/* ============================================================================
 * Syfour Prep PTE v2 — Slice C: Exams Hub, Hardened Exam Runner & Progress Hub
 * Exposes window.SyfourViewsExamsProgress
 * ============================================================================ */
(function (global) {
  'use strict';

  var root = global;
  var _boundOnce = false;
  var _runnerCtx = null;

  /* Local runtime caches (never persisted as secrets) */
  var _signedRecordingUrlCache = Object.create(null);
  var _localExamRecordings = Object.create(null);
  var _reportCache = Object.create(null);
  var _coachExplainState = Object.create(null);
  var _drillUi = {
    active: false,
    queue: [],
    index: 0,
    completedCount: 0,
    xpEarned: 0,
    celebrating: false,
    typeFallback: false,
    recording: false,
    scoring: false,
    lastFeedback: null,
    itemShownAtMs: 0,
    attemptId: '',
    confidence: null
  };

  /* Active Exam Runner State */
  var _exam = null;
  var _tickerTimer = null;
  var _viewportCleanup = null;
  var _popstateHandler = null;
  var _beforeUnloadHandler = null;

  /* Readable task labels — zero duplicated acronym prefixes */
  var TASK_META = {
    personal_introduction: { part: 1, skill: 'speaking', name: 'Personal Introduction', short: 'Unscored Warm-up', mins: 1, highImpact: false },
    read_aloud: { part: 1, skill: 'speaking', name: 'Read Aloud', short: 'Speaking & Reading fluency', mins: 3, highImpact: true },
    repeat_sentence: { part: 1, skill: 'speaking', name: 'Repeat Sentence', short: 'Memory & clear pronunciation', mins: 3, highImpact: true },
    describe_image: { part: 1, skill: 'speaking', name: 'Describe Image', short: 'Charts, trends & structure', mins: 3, highImpact: false },
    retell_lecture: { part: 1, skill: 'speaking', name: 'Retell Lecture', short: 'Summarize spoken audio', mins: 3, highImpact: false },
    answer_short_question: { part: 1, skill: 'speaking', name: 'Answer Short Question', short: 'Quick vocabulary recall', mins: 2, highImpact: false },
    summarize_group_discussion: { part: 1, skill: 'speaking', name: 'Summarize Group Discussion', short: 'Multi-speaker synthesis', mins: 4, highImpact: false },
    respond_to_situation: { part: 1, skill: 'speaking', name: 'Respond to a Situation', short: 'Natural real-life reply', mins: 3, highImpact: false },
    summarize_written_text: { part: 1, skill: 'writing', name: 'Summarize Written Text', short: 'One sentence · 5–75 words', mins: 10, highImpact: true },
    write_essay: { part: 1, skill: 'writing', name: 'Write Essay', short: 'Structured essay · 200–300 words', mins: 20, highImpact: true },
    reading_writing_fib: { part: 2, skill: 'reading', name: 'Reading & Writing: Fill in the Blanks', short: 'Context vocabulary & grammar', mins: 4, highImpact: true },
    reading_mcq_multiple: { part: 2, skill: 'reading', name: 'Multiple Choice (Multiple)', short: 'Select all true statements', mins: 3, highImpact: false },
    reorder_paragraphs: { part: 2, skill: 'reading', name: 'Re-order Paragraphs', short: 'Logical cohesion & flow', mins: 4, highImpact: true },
    reading_fib_drag: { part: 2, skill: 'reading', name: 'Reading: Fill in the Blanks', short: 'Drag words into passage', mins: 4, highImpact: true },
    reading_mcq_single: { part: 2, skill: 'reading', name: 'Multiple Choice (Single)', short: 'Find main detail or purpose', mins: 2, highImpact: false },
    summarize_spoken_text: { part: 3, skill: 'listening', name: 'Summarize Spoken Text', short: '10-min audio summary · 50–70w', mins: 10, highImpact: true },
    listening_mcq_multiple: { part: 3, skill: 'listening', name: 'Listening: Multiple Choice (Multiple)', short: 'Pick every correct option', mins: 3, highImpact: false },
    listening_fib: { part: 3, skill: 'listening', name: 'Listening: Fill in the Blanks', short: 'Type exact missing words', mins: 3, highImpact: true },
    highlight_correct_summary: { part: 3, skill: 'listening', name: 'Highlight Correct Summary', short: 'Best overall lecture match', mins: 3, highImpact: false },
    listening_mcq_single: { part: 3, skill: 'listening', name: 'Listening: Multiple Choice (Single)', short: 'Single best answer', mins: 2, highImpact: false },
    select_missing_word: { part: 3, skill: 'listening', name: 'Select Missing Word', short: 'Predict final beeped phrase', mins: 2, highImpact: false },
    highlight_incorrect_words: { part: 3, skill: 'listening', name: 'Highlight Incorrect Words', short: 'Spot transcript mismatches', mins: 3, highImpact: true },
    write_from_dictation: { part: 3, skill: 'listening', name: 'Write from Dictation', short: 'Highest-impact listening task', mins: 3, highImpact: true }
  };

  var LEARN_SESSION_BY_TASK = {
    read_aloud: 'speaking_fluency',
    repeat_sentence: 'speaking_fluency',
    answer_short_question: 'speaking_fluency',
    describe_image: 'speaking_describe_retell',
    retell_lecture: 'speaking_describe_retell',
    respond_to_situation: 'speaking_describe_retell',
    summarize_group_discussion: 'speaking_describe_retell',
    summarize_written_text: 'writing_swt_essay',
    write_essay: 'writing_swt_essay',
    reading_writing_fib: 'reading_core',
    reading_mcq_multiple: 'reading_core',
    reorder_paragraphs: 'reading_core',
    reading_fib_drag: 'reading_core',
    reading_mcq_single: 'reading_core',
    summarize_spoken_text: 'listening_core',
    listening_mcq_multiple: 'listening_core',
    listening_fib: 'listening_core',
    highlight_correct_summary: 'listening_core',
    listening_mcq_single: 'listening_core',
    select_missing_word: 'listening_core',
    highlight_incorrect_words: 'listening_core',
    write_from_dictation: 'listening_core',
    speaking: 'speaking_fluency',
    writing: 'writing_swt_essay',
    reading: 'reading_core',
    listening: 'listening_core'
  };

  var LEARN_SESSION_BY_NODE = {
    'read-aloud': 'read-aloud',
    'repeat-sentence': 'repeat-sentence',
    'describe-retell': 'describe-image',
    'summarize-group-discussion': 'summarize-group-discussion',
    'respond-to-situation': 'respond-to-situation',
    'summarize-written-text': 'summarize-written-text',
    'write-essay': 'write-essay',
    'reading-collocation-fib': 'fill-in-blanks',
    'reading-discourse-reorder': 'reorder-paragraphs',
    'listening-dictation-sst': 'write-from-dictation'
  };

  var ROOT_NODE_TITLES = {
    'read-aloud': 'Read Aloud',
    'repeat-sentence': 'Repeat Sentence & ASQ',
    'describe-retell': 'Describe Image & Retell Lecture',
    'summarize-group-discussion': 'Summarize Group Discussion',
    'respond-to-situation': 'Respond to a Situation',
    'summarize-written-text': 'Summarize Written Text',
    'write-essay': 'Write Essay',
    'reading-collocation-fib': 'Reading Fill in the Blanks & Collocations',
    'reading-discourse-reorder': 'Reorder Paragraphs & Reading MCQ',
    'listening-dictation-sst': 'Write from Dictation, SST & Listening'
  };

  var MISCONCEPTION_LABELS = {
    'np-dropped-final-consonants': 'Final -s/-ed/-t drop',
    'np-flat-stress': 'Flat syllable stress',
    'np-repeat-final-consonant-drop': 'Ending -s/-ed drop',
    'np-describe-image-template-filler': 'Generic DI template',
    'np-retell-missing-cause': 'Missing causal links',
    'np-template-overuse-sgd': 'Missing speaker attribution',
    'np-template-overuse-rts': 'Off-register / stiff tone',
    'np-template-overuse-essay': 'Recycled essay template',
    'np-template-overuse-swt': 'Copied clauses / >1 sentence',
    'np-fib-meaning-over-collocation': 'Meaning vs. collocation trap',
    'np-fib-grammar-agreement': 'Grammar / preposition slip',
    'np-reorder-topic-before-pronoun': 'Pronoun before antecedent',
    'np-wfd-inflection-drop': 'Missed articles / -s / -ed',
    'np-sst-verbatim-copy': 'Verbatim copy / >70w'
  };

  var CERTAINTY_CHIPS = [
    { val: 0.25, label: 'Guessing' },
    { val: 0.6, label: 'Pretty sure' },
    { val: 0.95, label: 'Very sure' }
  ];

  var SUBSKILL_LABELS = [
    { key: 'oral_fluency', label: 'Oral Fluency', desc: 'Smooth pacing, natural rhythm, zero long pauses.' },
    { key: 'pronunciation', label: 'Pronunciation', desc: 'Clear consonants, vowels, and stress understood by speech engines.' },
    { key: 'grammar', label: 'Grammar', desc: 'Clean sentence structure, tense agreement, and clause control.' },
    { key: 'vocabulary', label: 'Vocabulary', desc: 'Accurate academic word choice and collocations.' },
    { key: 'spelling', label: 'Spelling', desc: 'Zero typos across essays, summaries, and Write from Dictation.' },
    { key: 'written_discourse', label: 'Written Discourse', desc: 'Cohesive ideas, clear paragraphing, and balanced reasoning.' }
  ];

  /* ------------------------------------------------------------------------
   * Defensive Context & Shared Utilities
   * ------------------------------------------------------------------------ */
  function getState(ctx) {
    if (ctx && ctx.state) return ctx.state;
    if (!root.__syfourFallbackState) {
      root.__syfourFallbackState = {
        learnerId: 'student',
        accent: 'australian',
        nepaliCoach: false,
        progressTab: 'overview',
        progressSkillFilter: 'overall',
        customPart: 1,
        customSelectedTypes: ['read_aloud', 'repeat_sentence', 'write_from_dictation'],
        reportFilter: 'all',
        reportExpandAll: false,
        mistakeSkillFilter: 'all',
        mistakeCategoryFilter: 'all',
        mistakeShowResolved: false,
        hardwareChecked: false
      };
    }
    return root.__syfourFallbackState;
  }

  function esc(val) {
    if (_runnerCtx && typeof _runnerCtx.esc === 'function') return _runnerCtx.esc(val);
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtTime(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var rem = s % 60;
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
    return String(m) + ':' + String(rem).padStart(2, '0');
  }

  function fmtDurationMins(mins) {
    var m = Math.max(1, Math.round(Number(mins) || 0));
    if (m >= 60) {
      var h = Math.floor(m / 60);
      var r = m % 60;
      return r ? h + 'h ' + r + 'm' : h + 'h';
    }
    return m + ' min';
  }

  function fmtShortDate(iso) {
    if (!iso) return 'Recent';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function plural(n, singular, pluralWord) {
    var num = Number(n) || 0;
    return num + ' ' + (num === 1 ? singular : (pluralWord || singular + 's'));
  }

  function resolveTemplateBlankIndex(tpl, numStr) {
    var hasZero = /___0___/.test(String(tpl || ''));
    var n = Number(numStr);
    return hasZero ? Math.max(0, n) : Math.max(0, n - 1);
  }

  function humanizeBlanks(str) {
    var raw = String(str || '');
    return esc(raw).replace(/___(\d+)___/g, function (_, numStr) {
      var idx = resolveTemplateBlankIndex(raw, numStr);
      return '<span class="chip chip-neutral" style="padding:1px 8px;font-size:12px;">[Blank ' + (idx + 1) + ']</span>';
    });
  }

  function fmtBlanks(str) {
    return humanizeBlanks(str);
  }

  function icon(name, cls) {
    if (_runnerCtx && typeof _runnerCtx.icon === 'function') {
      try {
        var out = _runnerCtx.icon(name, cls);
        if (out && (name !== 'exit' || out !== _runnerCtx.icon('__unknown_icon_probe__', cls))) return out;
      } catch (_) {}
    }
    var c = cls ? ' ' + esc(cls) : '';
    var map = {
      play: '<polygon points="6 3 20 12 6 21 6 3"/>',
      pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
      stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
      mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
      volume2: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
      check: '<polyline points="20 6 9 17 4 12"/>',
      x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
      exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
      alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
      flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
      sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
      trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
      clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
      chevLeft: '<polyline points="15 18 9 12 15 6"/>',
      chevRight: '<polyline points="9 18 15 12 9 6"/>',
      chevUp: '<polyline points="18 15 12 9 6 15"/>',
      chevDown: '<polyline points="6 9 12 15 18 9"/>',
      share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
      trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
      help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
      target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
      arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
      zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
      book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
      headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
      grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
      layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'
    };
    var body = map[name] || map.sparkles;
    return '<svg class="ico' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  function toast(ctx, message, kind) {
    if (ctx && typeof ctx.toast === 'function') return ctx.toast(message, kind);
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = String(message || '');
    el.className = 'toast show ' + (kind === 'err' ? 'toast-err' : kind === 'ok' ? 'toast-ok' : '');
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 3400);
  }

  function announce(msg) {
    if (_runnerCtx && typeof _runnerCtx.announce === 'function') return _runnerCtx.announce(msg);
    var region = document.getElementById('srAnnounce');
    if (region) region.textContent = String(msg || '');
  }

  function telEmit(event, detail) {
    try {
      if (_runnerCtx && typeof _runnerCtx.telEmit === 'function') return _runnerCtx.telEmit(event, detail);
      if (root.SyfourTelemetry && typeof root.SyfourTelemetry.emit === 'function') {
        root.SyfourTelemetry.emit(event, detail || {});
      }
    } catch (_) {}
  }

  function api(ctx, path, opts) {
    if (ctx && typeof ctx.api === 'function') return ctx.api(path, opts);
    var st = getState(ctx);
    var sep = path.indexOf('?') >= 0 ? '&' : '?';
    var url = (opts && opts.skipLearner) || path.indexOf('learnerId=') >= 0
      ? path
      : path + sep + 'learnerId=' + encodeURIComponent(st.learnerId || 'student');
    var hdrs = Object.assign({ 'Content-Type': 'application/json' }, (opts && opts.headers) || {});
    var fetchOpts = {
      method: (opts && opts.method) || 'GET',
      headers: hdrs,
      credentials: 'same-origin'
    };
    if (opts && opts.cache) fetchOpts.cache = opts.cache;
    if (opts && opts.body !== undefined) {
      fetchOpts.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    if (opts && opts.signal) fetchOpts.signal = opts.signal;
    return fetch(url, fetchOpts).then(function (res) {
      return res.text().then(function (txt) {
        var data = {};
        try { data = txt ? JSON.parse(txt) : {}; } catch (_) { data = { raw: txt }; }
        if (!res.ok) {
          var err = new Error(data.message || data.error || ('Request failed (' + res.status + ')'));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function makeAttemptId(prefix) {
    var cleanPrefix = String(prefix || 'att').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
    try {
      if (root.crypto && typeof root.crypto.randomUUID === 'function') {
        return cleanPrefix + '_' + root.crypto.randomUUID();
      }
    } catch (_) {}
    return cleanPrefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function resolveLearnSessionForNode(nodeOrSession) {
    var k = String(nodeOrSession || '').trim().toLowerCase();
    if (LEARN_SESSION_BY_NODE[k]) return LEARN_SESSION_BY_NODE[k];
    if (LEARN_SESSION_BY_TASK[k]) return LEARN_SESSION_BY_TASK[k];
    return k || 'read-aloud';
  }

  function openCoreTrickSession(nodeOrSession, ctx) {
    var sessionId = resolveLearnSessionForNode(nodeOrSession);
    if (ctx && typeof ctx.openLearnSession === 'function') {
      return ctx.openLearnSession(sessionId);
    }
    if (ctx && typeof ctx.openSession === 'function') {
      return ctx.openSession(sessionId);
    }
    if (ctx && typeof ctx.navigate === 'function') {
      return ctx.navigate('learn', { sessionId: sessionId });
    }
    try { window.location.hash = '#/learn/' + encodeURIComponent(sessionId); } catch (_) {}
  }

  function fmtMisconceptionLabel(id) {
    var key = String(id || '').trim();
    if (!key) return '';
    if (MISCONCEPTION_LABELS[key]) return MISCONCEPTION_LABELS[key];
    return key.replace(/^np-/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function renderCertaintyBarHtml(selectedVal, attrName) {
    var attr = attrName || 'data-cert-val';
    var chips = CERTAINTY_CHIPS.map(function (c) {
      var active = typeof selectedVal === 'number' && Math.abs(selectedVal - c.val) < 0.05;
      return '<button type="button" class="pte-cert-chip' + (active ? ' is-active' : '') + '" ' + attr + '="' + c.val + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(c.label) + '</button>';
    }).join('');
    return '<div class="pte-cert-bar" role="group" aria-label="Confidence check (optional)">' +
      '<span class="pte-cert-label">How sure are you? <span>(optional)</span></span>' +
      '<div class="pte-cert-chips">' + chips + '</div>' +
    '</div>';
  }

  function withBusy(ctx, btn, fn) {
    if (ctx && typeof ctx.withBusy === 'function') return ctx.withBusy(btn, fn);
    if (!btn) return Promise.resolve().then(fn);
    if (btn.disabled || btn.classList.contains('is-busy')) return Promise.resolve();
    var prevHtml = btn.innerHTML;
    var labelText = (btn.textContent || 'Working').trim().slice(0, 28);
    btn.disabled = true;
    btn.classList.add('is-busy');
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>' + esc(labelText) + '</span>';
    return Promise.resolve()
      .then(fn)
      .finally(function () {
        btn.disabled = false;
        btn.classList.remove('is-busy');
        if (btn.isConnected) btn.innerHTML = prevHtml;
      });
  }

  function confirmDialog(ctx, opts) {
    if (ctx && typeof ctx.confirmDialog === 'function') return ctx.confirmDialog(opts);
    var backdrop = document.getElementById('confirmBackdrop');
    var titleEl = document.getElementById('confirmTitle');
    var bodyEl = document.getElementById('confirmBody');
    var actionsEl = document.getElementById('confirmActions');
    if (!backdrop || !titleEl || !bodyEl || !actionsEl) {
      return Promise.resolve(false);
    }
    return new Promise(function (resolve) {
      titleEl.textContent = opts.title || 'Confirm action';
      bodyEl.textContent = opts.body || '';
      actionsEl.innerHTML =
        '<button type="button" class="btn btn-secondary" id="cfCancelBtn">' + esc(opts.cancelLabel || 'Cancel') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" id="cfOkBtn">' + esc(opts.confirmLabel || 'Confirm') + '</button>';
      backdrop.classList.remove('hidden');
      var done = function (val) {
        backdrop.classList.add('hidden');
        resolve(val);
      };
      var okBtn = document.getElementById('cfOkBtn');
      var cancelBtn = document.getElementById('cfCancelBtn');
      if (okBtn) okBtn.onclick = function () { done(true); };
      if (cancelBtn) cancelBtn.onclick = function () { done(false); };
    });
  }

  function seededShuffle(items, seedStr) {
    if (_runnerCtx && typeof _runnerCtx.seededShuffle === 'function') {
      return _runnerCtx.seededShuffle(items, seedStr);
    }
    var arr = (items || []).slice();
    var h = 2166136261;
    var s = String(seedStr || 'syfour');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (var j = arr.length - 1; j > 0; j--) {
      h += 0x6d2b79f5;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      var r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      var k = Math.floor(r * (j + 1));
      var tmp = arr[j];
      arr[j] = arr[k];
      arr[k] = tmp;
    }
    return arr;
  }

  function readableTaskName(typeOrSpec) {
    var id = typeof typeOrSpec === 'string' ? typeOrSpec : (typeOrSpec && (typeOrSpec.id || typeOrSpec.type)) || '';
    if (TASK_META[id]) return TASK_META[id].name;
    var raw = (typeOrSpec && (typeOrSpec.title || typeOrSpec.shortTitle)) || id.replace(/_/g, ' ');
    return String(raw).replace(/\s*\([A-Z]{2,5}\)\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  /* Word / Sentence / ALL-CAPS checks synchronized 100% with layers/syfour-pte/scoring.ts */
  function countWordsPte(text) {
    var s = String(text || '').trim();
    if (!s) return 0;
    try {
      var m = s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
      return m ? m.length : 0;
    } catch (_) {
      var fb = s.match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g);
      return fb ? fb.length : 0;
    }
  }

  function countSentencesPte(text) {
    var s = String(text || '').trim();
    if (!s) return 0;
    var cleaned = s
      .replace(/\b(Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|e\.g|i\.e|etc|vs|U\.S|U\.K|A\.M|P\.M)\./gi, '$1')
      .replace(/(\d)\.(\d)/g, '$1$2');
    var chunks = cleaned.split(/[.!?]+/).map(function (c) { return c.trim(); }).filter(function (c) { return countWordsPte(c) >= 2; });
    if (!chunks.length && countWordsPte(s) > 0) return 1;
    return chunks.length;
  }

  function isAllCapsPte(text) {
    var letters = String(text || '').replace(/[^a-zA-Z]/g, '');
    if (letters.length < 10) return false;
    var upper = (letters.match(/[A-Z]/g) || []).length;
    return upper / letters.length >= 0.9;
  }

  function writingZoneInfo(type, words, sentences, allCaps, rawText) {
    if (allCaps) {
      return { label: 'Avoid ALL CAPS', detail: 'ALL CAPS scores 0 on Form — write with normal capitalization.', cls: 'wc-zone-err' };
    }
    if (type === 'summarize_written_text') {
      var trimmed = String(rawText || '').trim();
      var endsPunct = /[.!?]$/.test(trimmed);
      if (words === 0) return { label: 'Target 5–75 words · 1 sentence', detail: 'Write one clear complex sentence ending with a full stop.', cls: 'wc-zone-warn' };
      if (words < 5 || words > 75) return { label: 'Outside 5–75 word rule', detail: 'Form scores 0 outside 5–75 words.', cls: 'wc-zone-err' };
      if (sentences > 1) return { label: sentences + ' sentences (must be 1!)', detail: 'Combine into ONE sentence separated by commas or semicolons.', cls: 'wc-zone-err' };
      if (!endsPunct) return { label: 'Add a final full stop (.)', detail: 'End your single sentence with a period.', cls: 'wc-zone-warn' };
      if (words >= 30 && words <= 55) return { label: 'Sweet spot (1 sentence)', detail: 'Ideal 30–55 word length and strict 1-sentence format.', cls: 'wc-zone-ok' };
      return { label: 'Within 5–75 rule', detail: 'Format check passed (' + words + ' words, 1 sentence).', cls: 'wc-zone-ok' };
    }
    if (type === 'summarize_spoken_text') {
      if (words === 0) return { label: 'Target 50–70 words', detail: 'Keep your audio summary tight and concise.', cls: 'wc-zone-warn' };
      if (words < 40 || words > 100) return { label: 'Outside 40–100 range', detail: 'Form loses full points below 40 or above 100 words.', cls: 'wc-zone-err' };
      if (words >= 50 && words <= 70) return { label: 'Sweet spot (50–70 words)', detail: 'Full Form credit range achieved.', cls: 'wc-zone-ok' };
      return { label: 'Acceptable (aim 50–70w)', detail: words < 50 ? 'Add 1 brief point to reach 50 words.' : 'Trim lightly toward 70 words.', cls: 'wc-zone-warn' };
    }
    if (words === 0) return { label: 'Target 200–300 words', detail: 'Plan intro, 2 clear body paragraphs, and short conclusion.', cls: 'wc-zone-warn' };
    if (words < 120 || words > 380) return { label: 'Outside 120–380 range', detail: 'Form scores 0 under 120 or over 380 words.', cls: 'wc-zone-err' };
    if (words >= 200 && words <= 300) return { label: 'Sweet spot (200–300 words)', detail: 'Ideal academic essay length.', cls: 'wc-zone-ok' };
    return { label: 'Acceptable (aim 200–300w)', detail: words < 200 ? 'Develop one supporting example to cross 200 words.' : 'Tighten repetition toward 300 words.', cls: 'wc-zone-warn' };
  }

  function getActiveTarget(ctx) {
    if (ctx && typeof ctx.getActiveTarget === 'function') return ctx.getActiveTarget();
    var st = getState(ctx);
    var d = st.dashboard || {};
    if (d.activeTarget && d.activeTarget.skillFloors) return d.activeTarget;
    var band = Number(d.targetBand || 65);
    return {
      id: d.targetPreset || 'custom',
      label: 'Target ' + band,
      band: band,
      minOverall: band,
      skillFloors: d.skillTargets || { speaking: band, writing: band, reading: band, listening: band }
    };
  }

  /* Resolve DI SVG — handles pre-rendered SVG markup OR structured chart JSON */
  function renderDescribeImageSvg(chart, ctx) {
    if (!chart) return '';
    if (ctx && typeof ctx.renderDescribeImageSvg === 'function') {
      try {
        var r = ctx.renderDescribeImageSvg(chart);
        if (r) return r;
      } catch (_) {}
    }
    if (typeof chart === 'string' && chart.trim().indexOf('<svg') === 0) {
      return chart;
    }
    var kind = String(chart.kind || 'bar');
    var title = esc(chart.title || 'Visual Data');
    var subtitle = esc(chart.subtitle || chart.yLabel || '');
    var labels = Array.isArray(chart.labels) ? chart.labels : [];
    var series = Array.isArray(chart.series) ? chart.series : [];
    var palette = ['#2563eb', '#10b981', '#f59e0b', '#7c3aed', '#ec4899'];

    if (kind === 'process' && Array.isArray(chart.steps)) {
      var steps = chart.steps.slice(0, 6);
      var sw = 540;
      var boxW = Math.floor((sw - 40 - (steps.length - 1) * 16) / Math.max(1, steps.length));
      var nodes = steps.map(function (stText, idx) {
        var x = 20 + idx * (boxW + 16);
        var arrow = idx < steps.length - 1
          ? '<path d="M' + (x + boxW + 3) + ' 110 L' + (x + boxW + 13) + ' 110" stroke="#2563eb" stroke-width="2.5" marker-end="url(#diArr)"/>'
          : '';
        return '<rect x="' + x + '" y="76" width="' + boxW + '" height="68" rx="10" fill="#eff6ff" stroke="#93c5fd" stroke-width="2"/>' +
          '<text x="' + (x + boxW / 2) + '" y="97" text-anchor="middle" font-size="11" font-weight="800" fill="#1d4ed8">Step ' + (idx + 1) + '</text>' +
          '<text x="' + (x + boxW / 2) + '" y="117" text-anchor="middle" font-size="11" font-weight="600" fill="#0f172a">' + esc(String(stText).slice(0, 20)) + '</text>' + arrow;
      }).join('');
      return '<svg viewBox="0 0 540 210" role="img" aria-label="' + title + '">' +
        '<defs><marker id="diArr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#2563eb"/></marker></defs>' +
        '<rect width="540" height="210" rx="12" fill="#ffffff"/>' +
        '<text x="20" y="28" font-size="14" font-weight="800" fill="#0f172a">' + title + '</text>' +
        '<text x="20" y="46" font-size="11" fill="#64748b">' + subtitle + '</text>' +
        nodes + '</svg>';
    }

    if ((kind === 'pie' || kind === 'donut') && Array.isArray(chart.slices)) {
      var total = chart.slices.reduce(function (s, x) { return s + (Number(x.value) || 0); }, 0) || 1;
      var cx = 135, cy = 128, rOut = 72;
      var angle = -Math.PI / 2;
      var paths = '';
      var legend = '';
      chart.slices.forEach(function (sl, idx) {
        var val = Number(sl.value) || 0;
        var sweep = (val / total) * Math.PI * 2;
        var x1 = cx + rOut * Math.cos(angle);
        var y1 = cy + rOut * Math.sin(angle);
        angle += sweep;
        var x2 = cx + rOut * Math.cos(angle);
        var y2 = cy + rOut * Math.sin(angle);
        var large = sweep > Math.PI ? 1 : 0;
        var color = palette[idx % palette.length];
        paths += '<path d="M' + cx + ' ' + cy + ' L' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A' + rOut + ' ' + rOut + ' 0 ' + large + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' Z" fill="' + color + '" stroke="#ffffff" stroke-width="2"/>';
        var ly = 72 + idx * 24;
        legend += '<rect x="255" y="' + ly + '" width="12" height="12" rx="3" fill="' + color + '"/>' +
          '<text x="275" y="' + (ly + 10) + '" font-size="12" font-weight="600" fill="#0f172a">' + esc(sl.label || '') + ' (' + val + '%)</text>';
      });
      var innerHole = kind === 'donut' ? '<circle cx="' + cx + '" cy="' + cy + '" r="34" fill="#ffffff"/>' : '';
      return '<svg viewBox="0 0 540 230" role="img" aria-label="' + title + '">' +
        '<rect width="540" height="230" rx="12" fill="#ffffff"/>' +
        '<text x="20" y="28" font-size="14" font-weight="800" fill="#0f172a">' + title + '</text>' +
        '<text x="20" y="45" font-size="11" fill="#64748b">' + subtitle + '</text>' +
        paths + innerHole + legend + '</svg>';
    }

    if (kind === 'table' && Array.isArray(chart.rows)) {
      var headers = Array.isArray(chart.headers) ? chart.headers : [];
      var rowH = 26;
      var svgH = Math.max(180, 74 + (chart.rows.length + 1) * rowH);
      var cols = Math.max(1, headers.length || (chart.rows[0] ? chart.rows[0].length : 3));
      var colW = Math.floor(500 / cols);
      var out = '<svg viewBox="0 0 540 ' + svgH + '" role="img" aria-label="' + title + '"><rect width="540" height="' + svgH + '" rx="12" fill="#ffffff"/>' +
        '<text x="20" y="28" font-size="14" font-weight="800" fill="#0f172a">' + title + '</text>' +
        '<text x="20" y="45" font-size="11" fill="#64748b">' + subtitle + '</text>';
      if (headers.length) {
        out += '<rect x="20" y="56" width="500" height="' + rowH + '" rx="6" fill="#eff6ff"/>';
        headers.forEach(function (h, ci) {
          out += '<text x="' + (30 + ci * colW) + '" y="73" font-size="11.5" font-weight="800" fill="#1e3a8a">' + esc(h) + '</text>';
        });
      }
      chart.rows.forEach(function (row, ri) {
        var y = 56 + (ri + 1) * rowH;
        out += '<line x1="20" y1="' + y + '" x2="520" y2="' + y + '" stroke="#e2e8f0" stroke-width="1"/>';
        (row || []).forEach(function (cell, ci) {
          out += '<text x="' + (30 + ci * colW) + '" y="' + (y + 17) + '" font-size="11.5" fill="#0f172a">' + esc(cell) + '</text>';
        });
      });
      return out + '</svg>';
    }

    /* Bar / Grouped Bar / Line / Map fallback */
    var vals = [];
    series.forEach(function (s) {
      (s.values || []).forEach(function (v) { vals.push(Number(v) || 0); });
    });
    if (!vals.length && Array.isArray(chart.values)) {
      vals = chart.values.map(function (v) { return Number(v) || 0; });
      series = [{ name: chart.yLabel || 'Value', values: vals }];
    }
    var maxV = Math.max.apply(null, vals.concat([10]));
    var chartW = 450, chartH = 130, ox = 58, oy = 186;
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var gy = oy - (chartH * g) / 4;
      var gv = Math.round((maxV * g) / 4);
      grid += '<line x1="' + ox + '" y1="' + gy + '" x2="' + (ox + chartW) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-dasharray="3 3"/>' +
        '<text x="' + (ox - 8) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="10.5" fill="#64748b">' + gv + '</text>';
    }
    var nLabels = Math.max(1, labels.length);
    var groupW = chartW / nLabels;
    var marks = '';
    if (kind === 'line') {
      series.forEach(function (s, si) {
        var color = palette[si % palette.length];
        var pts = (s.values || []).map(function (v, idx) {
          var px = ox + idx * groupW + groupW / 2;
          var py = oy - ((Number(v) || 0) / maxV) * chartH;
          return px.toFixed(1) + ',' + py.toFixed(1);
        });
        if (pts.length) {
          marks += '<polyline fill="none" stroke="' + color + '" stroke-width="2.8" points="' + pts.join(' ') + '"/>';
          (s.values || []).forEach(function (v, idx) {
            var px = ox + idx * groupW + groupW / 2;
            var py = oy - ((Number(v) || 0) / maxV) * chartH;
            marks += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4" fill="' + color + '" stroke="#fff" stroke-width="1.5"/>';
          });
        }
      });
    } else {
      var sCount = Math.max(1, series.length);
      var barW = Math.min(34, Math.max(10, (groupW - 14) / sCount));
      series.forEach(function (s, si) {
        var color = palette[si % palette.length];
        (s.values || []).forEach(function (v, idx) {
          var bh = ((Number(v) || 0) / maxV) * chartH;
          var bx = ox + idx * groupW + (groupW - barW * sCount) / 2 + si * barW;
          var by = oy - bh;
          marks += '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + (barW - 2).toFixed(1) + '" height="' + Math.max(2, bh).toFixed(1) + '" rx="4" fill="' + color + '"/>' +
            '<text x="' + (bx + barW / 2 - 1).toFixed(1) + '" y="' + Math.max(54, by - 4).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">' + esc(v) + '</text>';
        });
      });
    }
    var xLabels = labels.map(function (lb, idx) {
      var lx = ox + idx * groupW + groupW / 2;
      return '<text x="' + lx.toFixed(1) + '" y="' + (oy + 17) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#475569">' + esc(String(lb).slice(0, 14)) + '</text>';
    }).join('');
    var leg = series.length > 1
      ? series.map(function (s, si) {
          var lx = 20 + si * 135;
          return '<rect x="' + lx + '" y="218" width="10" height="10" rx="2" fill="' + palette[si % palette.length] + '"/><text x="' + (lx + 15) + '" y="227" font-size="10.5" fill="#475569">' + esc(s.name || ('Series ' + (si + 1))) + '</text>';
        }).join('')
      : '';
    return '<svg viewBox="0 0 540 240" role="img" aria-label="' + title + '">' +
      '<rect width="540" height="240" rx="12" fill="#ffffff"/>' +
      '<text x="20" y="26" font-size="14" font-weight="800" fill="#0f172a">' + title + '</text>' +
      '<text x="20" y="42" font-size="11" fill="#64748b">' + subtitle + '</text>' +
      grid + marks + xLabels + leg + '</svg>';
  }

  /* ------------------------------------------------------------------------
   * Knowledge Guide Drawer & Learn Navigation Helpers
   * ------------------------------------------------------------------------ */
  function openKnowledgeGuide(ctx, topic) {
    if (ctx && typeof ctx.openKnowledgeGuide === 'function') return ctx.openKnowledgeGuide(topic);
    if (ctx && typeof ctx.openGuide === 'function') return ctx.openGuide(topic);
    var drawer = document.getElementById('guideDrawer');
    var backdrop = document.getElementById('guideDrawerBackdrop');
    var titleEl = document.getElementById('guideDrawerTitle');
    var tabsEl = document.getElementById('guideDrawerTabs');
    var bodyEl = document.getElementById('guideDrawerBody');
    var closeBtn = document.getElementById('btnCloseGuideDrawer');
    var doneBtn = document.getElementById('btnGuideDrawerDone');
    if (!drawer || !bodyEl) return;

    var topics = [
      {
        id: 'sub-skills',
        label: '6 Sub-skills',
        title: 'How PTE Enabling Sub-skills Work',
        html:
          '<p>PTE measures <strong>6 sub-skills</strong> inside your Speaking and Writing tasks on a 10–90 scale alongside your 4 main skills:</p>' +
          '<ul class="stack-xs" style="padding-left:18px;">' +
          '<li><strong>Oral Fluency:</strong> Natural pace with minimal pauses or restarts during Read Aloud, Describe Image, and Retell Lecture.</li>' +
          '<li><strong>Pronunciation:</strong> Clear vowels, final consonants (-s, -ed, -t), and word stress.</li>' +
          '<li><strong>Grammar:</strong> Accurate sentence structure, verb tense, and clauses in summaries and essays.</li>' +
          '<li><strong>Vocabulary:</strong> Context-appropriate academic words in Writing and Reading Fill in the Blanks.</li>' +
          '<li><strong>Spelling:</strong> Zero typos in essays, spoken summaries, and Write from Dictation.</li>' +
          '<li><strong>Written Discourse:</strong> Clear paragraph organization, topic sentences, and cohesive linking.</li>' +
          '</ul>'
      },
      {
        id: 'smart-review',
        label: 'Smart Review',
        title: 'How Smart Review Locks Mistakes In',
        html:
          '<p>Every missed word, blank, or pronunciation slip from practice or mocks enters your Smart Review bank.</p>' +
          '<div class="guide-demo-box stack-xs">' +
          '<strong>4-Stage Mastery Progress (●○○○ → ●●●●)</strong>' +
          '<p style="margin:0;">Instead of repeating random exercises, each item progresses through 4 spaced review checkpoints. Clear it right 4 times as intervals widen, and it moves to <strong>Mastered</strong>.</p>' +
          '</div>'
      },
      {
        id: 'pte-scoring',
        label: 'Scoring & Format',
        title: 'Official PTE Academic Test Rules',
        html:
          '<p>PTE Academic runs in 3 timed parts on a <strong>10–90 scale</strong>:</p>' +
          '<div class="guide-table-wrap"><table class="guide-table"><thead><tr><th>Part</th><th>Focus</th><th>Timing Style</th></tr></thead><tbody>' +
          '<tr><td><strong>Part 1</strong></td><td>Speaking &amp; Writing</td><td>Strict per-question timers; 3s mic silence cutoff</td></tr>' +
          '<tr><td><strong>Part 2</strong></td><td>Reading</td><td>One shared clock across all reading items; forward only</td></tr>' +
          '<tr><td><strong>Part 3</strong></td><td>Listening</td><td>10m own clock for Spoken Summary, then shared clock + one-play audio</td></tr>' +
          '</tbody></table></div>'
      }
    ];
    var activeTopic = topic && topics.some(function (t) { return t.id === topic; }) ? topic : 'sub-skills';
    var renderTab = function (id) {
      activeTopic = id;
      var t = topics.find(function (x) { return x.id === id; }) || topics[0];
      if (titleEl) titleEl.textContent = t.title;
      if (tabsEl) {
        tabsEl.innerHTML = topics.map(function (tab) {
          return '<button type="button" class="guide-tab-pill' + (tab.id === activeTopic ? ' active' : '') + '" data-g-tab="' + tab.id + '">' + esc(tab.label) + '</button>';
        }).join('');
        tabsEl.querySelectorAll('[data-g-tab]').forEach(function (b) {
          b.onclick = function () { renderTab(b.getAttribute('data-g-tab')); };
        });
      }
      bodyEl.innerHTML = t.html;
    };
    renderTab(activeTopic);
    drawer.classList.remove('hidden');
    if (backdrop) backdrop.classList.remove('hidden');
    var closeFn = function () {
      drawer.classList.add('hidden');
      if (backdrop) backdrop.classList.add('hidden');
    };
    if (closeBtn) closeBtn.onclick = closeFn;
    if (doneBtn) doneBtn.onclick = closeFn;
    if (backdrop) backdrop.onclick = closeFn;
  }

  function goToLearnSession(ctx, taskOrSkill) {
    var st = getState(ctx);
    var sessionId = LEARN_SESSION_BY_TASK[taskOrSkill] || 'speaking_fluency';
    if (ctx && typeof ctx.openLearnSession === 'function') {
      return ctx.openLearnSession(sessionId, taskOrSkill);
    }
    st.learnSessionId = sessionId;
    st.learnFocus = taskOrSkill;
    if (ctx && typeof ctx.navigate === 'function') {
      return ctx.navigate('learn', { sessionId: sessionId, focus: taskOrSkill });
    }
    var navBtn = document.querySelector('.nav-item[data-tab="learn"], .mobile-nav-btn[data-tab="learn"]');
    if (navBtn) navBtn.click();
  }

  function isRealMockEntry(h) {
    if (!h) return false;
    var m = String(h.mode || '');
    if (m === 'realistic_full_mock' || m === 'full_mock' || m === 'quick_express_mock' || m === 'mini_mock' || m === 'section_sprint') {
      return true;
    }
    if (m === 'targeted_drill') return false;
    /* Legacy entries without explicit single-drill flag */
    var total = Number(h.totalItems || 0);
    return total === 0 || total >= 2;
  }

  function examModeBadgeLabel(mode, title) {
    if (mode === 'realistic_full_mock' || mode === 'full_mock') return 'Full Mock';
    if (mode === 'quick_express_mock' || mode === 'mini_mock') return 'Express Mock';
    if (mode === 'section_sprint') {
      var low = String(title || '').toLowerCase();
      if (low.indexOf('speak') >= 0) return 'Speaking Sprint';
      if (low.indexOf('writ') >= 0) return 'Writing Sprint';
      if (low.indexOf('read') >= 0) return 'Reading Sprint';
      if (low.indexOf('listen') >= 0) return 'Listening Sprint';
      return 'Section Sprint';
    }
    return 'Practice Mock';
  }

  /* ------------------------------------------------------------------------
   * PART 1: RECOMMENDATION-FIRST #/EXAMS HUB + SUBORDINATE FORMAT TRAY
   * ------------------------------------------------------------------------ */
  function normalizeExamQuestionTypes(d) {
    var raw = (d && Array.isArray(d.questionTypes) && d.questionTypes.length)
      ? d.questionTypes
      : Object.keys(TASK_META).filter(function (k) { return k !== 'personal_introduction'; });
    return raw.map(function (q) {
      var id = typeof q === 'string' ? q : (q && q.id) || '';
      var meta = TASK_META[id] || {};
      return {
        id: id,
        part: Number((q && q.part) || meta.part || 1),
        title: (q && (q.title || q.shortTitle)) || meta.name || id
      };
    }).filter(function (q) { return Boolean(q.id) && q.id !== 'personal_introduction'; });
  }

  function formatDifficultyTierLabel(tier) {
    var t = String(tier || 'matched').toLowerCase();
    if (t === 'foundation') return 'Foundation';
    if (t === 'stretch') return 'Stretch';
    return 'Matched';
  }

  function readCommSkillScore(comm, key) {
    if (!comm || !key) return null;
    var raw = comm[key];
    if (typeof raw === 'number' && isFinite(raw)) return raw;
    if (raw && typeof raw.score === 'number' && isFinite(raw.score)) return raw.score;
    return null;
  }

  function resolveRecommendedExamPlan(d, ctx, allTypes) {
    var availTypes = Array.isArray(allTypes) && allTypes.length ? allTypes : normalizeExamQuestionTypes(d);
    var availIds = availTypes.map(function (q) { return q.id; });
    var availSet = new Set(availIds);

    if (d && d.recommendedExam && typeof d.recommendedExam === 'object' &&
        (d.recommendedExam.title || (Array.isArray(d.recommendedExam.selectedTypes) && d.recommendedExam.selectedTypes.length))) {
      var rec = d.recommendedExam;
      var tier = String(rec.difficultyTier || 'matched').toLowerCase();
      var selTypes = Array.isArray(rec.selectedTypes) ? rec.selectedTypes.filter(Boolean) : [];
      var itemCount = Number(rec.itemCount) || (Array.isArray(rec.selectedItemIds) && rec.selectedItemIds.length) || selTypes.length || 7;
      var estMins = Number(rec.estimatedMinutes) || Math.max(8, Math.min(20, selTypes.reduce(function (s, id) {
        return s + (TASK_META[id] ? TASK_META[id].mins : 2);
      }, 0) || 12));
      var tierLbl = formatDifficultyTierLabel(tier);
      return {
        title: rec.title || 'Personalized Adaptive Mini-Exam',
        subtitle: rec.subtitle || (tierLbl + ' · ~' + estMins + ' min · Tailored calibration mix'),
        difficultyTier: tier,
        difficultyLabel: tierLbl,
        estimatedMinutes: estMins,
        itemCount: itemCount,
        selectedTypes: selTypes,
        whyReasons: Array.isArray(rec.whyReasons) ? rec.whyReasons : [],
        dataNeedsAddressed: Array.isArray(rec.dataNeedsAddressed) ? rec.dataNeedsAddressed : []
      };
    }

    /* Deterministic client fallback when recommendedExam is absent or offline */
    var target = getActiveTarget(ctx);
    var floors = (d && d.skillTargets) || target.skillFloors || { speaking: 65, writing: 65, reading: 65, listening: 65 };
    var comm = (d && d.communicativeSkills) || {};
    var prov = (d && d.skillProvenance && d.skillProvenance.communicative) || {};
    var skills = ['speaking', 'writing', 'reading', 'listening'];
    var labels = { speaking: 'Speaking', writing: 'Writing', reading: 'Reading', listening: 'Listening' };
    var skillDefaults = {
      speaking: ['read_aloud', 'repeat_sentence', 'describe_image'],
      writing: ['summarize_written_text', 'write_essay'],
      reading: ['reading_writing_fib', 'reorder_paragraphs', 'reading_fib_drag'],
      listening: ['write_from_dictation', 'summarize_spoken_text', 'listening_fib']
    };

    var missingSkills = [];
    var deficits = {};
    var priority = {};
    var needs = [];
    var numericScores = [];
    var maxDeficit = 0;

    skills.forEach(function (sk) {
      var sc = readCommSkillScore(comm, sk);
      if (sc !== null) numericScores.push(sc);
      var hasMock = Boolean(prov[sk]) || (Boolean(d && d.hasRealHistory) && sc !== null);
      var floor = Number(floors[sk] || target.band || 65);
      var def = sc === null ? Math.max(10, Math.round((floor - 50) * 0.5 + 10)) : Math.max(0, floor - sc);
      deficits[sk] = def;
      if (def > maxDeficit) maxDeficit = def;
      if (!hasMock) {
        missingSkills.push(sk);
        needs.push(labels[sk] + ' calibration (no timed mock sample yet)');
      } else if (def > 0) {
        needs.push(labels[sk] + ' gap (-' + def + ' pts vs target ' + floor + ')');
      }
      priority[sk] = def * 1.65 + (!hasMock ? 20 : 0);
    });

    var focusSkills = skills.slice().sort(function (a, b) {
      if (priority[b] !== priority[a]) return priority[b] - priority[a];
      return skills.indexOf(a) - skills.indexOf(b);
    });

    var meanSc = numericScores.length
      ? numericScores.reduce(function (sum, v) { return sum + v; }, 0) / numericScores.length
      : null;
    var anchor = (d && typeof d.overallScore === 'number' && isFinite(d.overallScore))
      ? d.overallScore
      : (meanSc !== null ? meanSc : (Number(target.band || 65) >= 79 ? 66 : 56));
    var rawTheta = (anchor - 58) / 26 - (maxDeficit >= 20 ? 0.12 : 0) + (maxDeficit <= 5 && anchor >= 68 ? 0.1 : 0);
    var tierKey = rawTheta < -0.2 ? 'foundation' : (rawTheta > 0.42 ? 'stretch' : 'matched');
    var tierLabel = formatDifficultyTierLabel(tierKey);

    var rawDays = d && typeof d.daysUntilExam === 'number' && isFinite(d.daysUntilExam)
      ? Math.max(0, Math.round(d.daysUntilExam))
      : null;

    var hasAnyHistory = Boolean(
      (d && d.hasRealHistory) ||
      (d && Array.isArray(d.history) && d.history.some(isRealMockEntry)) ||
      skills.some(function (sk) { return Boolean(prov[sk]); })
    );

    var itemCount = 7;
    if (missingSkills.length >= 2 || !hasAnyHistory) {
      if (rawDays !== null && rawDays <= 3) itemCount = 6;
      else if (missingSkills.length >= 3) itemCount = 8;
      else itemCount = 7;
    } else if (rawDays !== null && rawDays <= 5) {
      itemCount = 6;
    }

    var pickedTypes = [];
    var pickedSet = new Set();
    var addType = function (id) {
      if (!id || pickedSet.has(id) || pickedTypes.length >= itemCount) return;
      if (availSet.size && !availSet.has(id)) return;
      pickedSet.add(id);
      pickedTypes.push(id);
    };

    var orderedSkills = missingSkills.length ? missingSkills.concat(focusSkills) : focusSkills;
    orderedSkills.forEach(function (sk) {
      var list = (skillDefaults[sk] || []).filter(function (id) { return !availSet.size || availSet.has(id); });
      if (list.length) addType(list[0]);
    });
    focusSkills.forEach(function (sk) {
      (skillDefaults[sk] || []).forEach(addType);
    });
    availIds.forEach(addType);

    var rankIndex = new Map();
    availIds.forEach(function (id, i) { rankIndex.set(id, i); });
    pickedTypes.sort(function (a, b) {
      var pa = (TASK_META[a] && TASK_META[a].part) || 1;
      var pb = (TASK_META[b] && TASK_META[b].part) || 1;
      if (pa !== pb) return pa - pb;
      return (rankIndex.get(a) || 99) - (rankIndex.get(b) || 99);
    });

    var secTotal = pickedTypes.reduce(function (sec, id) {
      if (id === 'write_essay') return sec + 240;
      if (id === 'summarize_spoken_text' || id === 'summarize_written_text') return sec + 180;
      if (id === 'reading_writing_fib' || id === 'reading_fib_drag' || id === 'reorder_paragraphs') return sec + 105;
      return sec + 75;
    }, 0);
    var estMinutes = Math.max(8, Math.min(18, Math.round(secTotal / 60) || 12));
    var actualCount = Math.max(pickedTypes.length, Math.min(itemCount, pickedTypes.length ? itemCount : 6));
    var topFocus = focusSkills[0];
    var topTwoLabels = [labels[focusSkills[0]], labels[focusSkills[1]]];
    var partCount = new Set(pickedTypes.map(function (id) { return (TASK_META[id] && TASK_META[id].part) || 1; })).size || 1;

    var title;
    if (missingSkills.length >= 3 || !hasAnyHistory) {
      title = 'Full-Signal Diagnostic Mini-Exam (' + actualCount + ' Tasks)';
    } else if (deficits[topFocus] >= 12) {
      title = labels[topFocus] + ' Boost & Calibration (' + actualCount + ' Tasks)';
    } else {
      title = topTwoLabels.join(' & ') + ' Adaptive Check (' + actualCount + ' Tasks)';
    }

    var whyReasons = [];
    if (missingSkills.length > 0) {
      whyReasons.push('Calibrating ' + missingSkills.map(function (s) { return labels[s]; }).join(', ') + ' where no timed exam sample exists yet.');
    }
    var topScore = readCommSkillScore(comm, topFocus);
    if (deficits[topFocus] > 0 && topScore !== null) {
      whyReasons.push('Targeting ' + deficits[topFocus] + '-pt gap in ' + labels[topFocus] + ' (' + topScore + ' vs ' + (floors[topFocus] || target.band || 65) + ').');
    }
    if (rawDays !== null && rawDays <= 14) {
      whyReasons.push('Compact ' + estMinutes + '-minute sprint paced for ' + rawDays + ' day(s) until exam.');
    }
    if (!whyReasons.length) {
      whyReasons.push('Balanced ' + tierLabel.toLowerCase() + ' mix targeting ' + topTwoLabels.join(' & ') + '.');
    }

    return {
      title: title,
      subtitle: tierLabel + ' · ~' + estMinutes + ' min · Prioritizes ' + topTwoLabels.join(' & ') + ' across ' + partCount + ' exam ' + (partCount === 1 ? 'part' : 'parts'),
      difficultyTier: tierKey,
      difficultyLabel: tierLabel,
      estimatedMinutes: estMinutes,
      itemCount: actualCount,
      selectedTypes: pickedTypes,
      whyReasons: whyReasons,
      dataNeedsAddressed: needs.length ? needs : ['Balanced calibration across ' + topTwoLabels.join(' & ')]
    };
  }

  function renderExams(container, ctx) {
    if (!container) return;
    _runnerCtx = ctx || _runnerCtx;
    var st = getState(ctx);
    var d = st.dashboard || {};
    var history = Array.isArray(d.history) ? d.history : [];
    var realMocks = history.filter(isRealMockEntry);

    var expressRuns = realMocks.filter(function (h) { return h.mode === 'quick_express_mock' || h.mode === 'mini_mock'; });
    var lastExpress = expressRuns.length ? expressRuns[expressRuns.length - 1] : null;
    var fullRuns = realMocks.filter(function (h) { return h.mode === 'realistic_full_mock' || h.mode === 'full_mock'; });
    var bestFull = fullRuns.length ? Math.max.apply(null, fullRuns.map(function (h) { return Number(h.overallScore) || 0; })) : null;

    var allTypes = normalizeExamQuestionTypes(d);

    /* Initialize Single-Type / Combo Builder defaults cleanly once */
    if (!st._examsCustomInit) {
      st._examsCustomInit = true;
      if (typeof st.customComboMode !== 'boolean') st.customComboMode = false;
      if (st.customPart !== 'all' && st.customPart !== 1 && st.customPart !== 2 && st.customPart !== 3) {
        st.customPart = 'all';
      } else if (st.customPart === 1 && !st._examsPartChosen) {
        st.customPart = 'all';
      }
      if (!st.customComboMode && Array.isArray(st.customSelectedTypes) &&
          st.customSelectedTypes.length === 3 &&
          st.customSelectedTypes[0] === 'read_aloud' &&
          st.customSelectedTypes[1] === 'repeat_sentence' &&
          st.customSelectedTypes[2] === 'write_from_dictation') {
        st.customSelectedTypes = ['read_aloud'];
      }
    }

    var activeTab = st.examSecondaryTab;
    if (activeTab !== 'benchmarks' && activeTab !== 'sprints' && activeTab !== 'custom') {
      activeTab = st.customBuilderOpen ? 'custom' : 'benchmarks';
      st.examSecondaryTab = activeTab;
    }

    var activeBannerHtml = '';
    if (d.activeExam) {
      var ae = d.activeExam;
      activeBannerHtml =
        '<section class="resume-banner" aria-label="Resume in-progress exam">' +
          '<div class="nudge-left">' +
            '<div class="nudge-icon">' + icon('play') + '</div>' +
            '<div>' +
              '<div class="nudge-title">Exam in progress: ' + esc(ae.title || 'Mock Exam') + '</div>' +
              '<div class="nudge-sub">' + esc(String(ae.completedItems || 0)) + ' of ' + esc(String(ae.totalItems || '?')) + ' questions answered — your timers and responses are saved.</div>' +
            '</div>' +
          '</div>' +
          '<div class="nudge-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnResumeActiveExam">' + icon('play') + '<span>Resume Exam</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="btnDiscardActiveExam">' + icon('trash') + '<span>Discard</span></button>' +
          '</div>' +
        '</section>';
    }

    /* Hero Focal Point: AI Recommended Next Exam */
    var plan = resolveRecommendedExamPlan(d, ctx, allTypes);
    var needPills = [];
    var seenNeed = new Set();
    (plan.dataNeedsAddressed || []).concat(plan.whyReasons || []).forEach(function (txt) {
      var clean = String(txt || '').trim();
      if (!clean || seenNeed.has(clean) || needPills.length >= 3) return;
      seenNeed.add(clean);
      needPills.push(clean);
    });
    var needsHtml = needPills.map(function (txt) {
      return '<span class="exam-need-pill">' + esc(txt) + '</span>';
    }).join('');

    var uniqueMixTypes = [];
    var seenMix = new Set();
    (plan.selectedTypes || []).forEach(function (tId) {
      if (!tId || seenMix.has(tId)) return;
      seenMix.add(tId);
      uniqueMixTypes.push(tId);
    });
    var mixChipsHtml = uniqueMixTypes.map(function (tId) {
      return '<span class="exam-mix-chip">' + esc(readableTaskName(tId)) + '</span>';
    }).join('');

    var heroHtml =
      '<section class="exam-hero-recommended" aria-label="AI Recommended Next Exam">' +
        '<div class="exam-hero-top">' +
          '<span class="exam-hero-kicker">' + icon('sparkles') + '<span>AI Recommended Next Exam</span></span>' +
          '<span class="exam-hero-meta">' + esc(plan.difficultyLabel) + ' &middot; ~' + esc(String(plan.estimatedMinutes)) + ' min &middot; ' + esc(plural(plan.itemCount, 'question')) + '</span>' +
        '</div>' +
        '<h2 class="exam-hero-title">' + esc(plan.title) + '</h2>' +
        '<p class="exam-hero-sub">' + esc(plan.subtitle) + '</p>' +
        (needsHtml ? '<div class="exam-hero-needs" aria-label="Calibration priorities">' + needsHtml + '</div>' : '') +
        '<div class="exam-hero-foot">' +
          '<div class="exam-hero-mix" aria-label="Included task types">' + mixChipsHtml + '</div>' +
          '<button type="button" class="btn btn-primary btn-lg exam-hero-cta" id="btnStartRecommendedExam">Start Personalized Mini-Exam &rarr;</button>' +
        '</div>' +
      '</section>';

    /* Subordinate Tab 1: Quiet Benchmarks */
    var benchmarksPanelHtml =
      '<div class="exam-benchmarks-grid">' +
        '<article class="exam-bench-card">' +
          '<div class="stack-xs">' +
            '<div class="card-head-row">' +
              '<span class="chip chip-neutral">' + icon('clock') + '<span>25 min &middot; 18 questions</span></span>' +
              (lastExpress ? '<span class="chip chip-blue">Last: ' + esc(String(lastExpress.overallScore || 0)) + ' / 90</span>' : '<span class="chip chip-neutral">All 4 skills</span>') +
            '</div>' +
            '<h3 class="card-title">Express Mock</h3>' +
            '<p class="card-sub">Fast all-4-skill checkpoint with instant speaking, writing, reading, and listening scores — ideal for weekly check-ins.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-full" id="btnStartExpressMock">' + icon('zap') + '<span>Start Express Mock</span></button>' +
        '</article>' +
        '<article class="exam-bench-card">' +
          '<div class="stack-xs">' +
            '<div class="card-head-row">' +
              '<span class="chip chip-neutral">' + icon('clock') + '<span>2h 15m &middot; 65 questions</span></span>' +
              (bestFull !== null ? '<span class="chip chip-violet">Best: ' + esc(String(bestFull)) + ' / 90</span>' : '<span class="chip chip-neutral">Part 1 (~60m) &middot; Part 2 (~30m) &middot; Part 3 (~45m)</span>') +
            '</div>' +
            '<h3 class="card-title">Full PTE Academic Mock</h3>' +
            '<p class="card-sub">Complete timed simulation with Part 1 Speaking &amp; Writing, Part 2 shared-clock Reading, and Part 3 Listening.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-full" id="btnStartFullMock">' + icon('play') + '<span>Start Full Mock</span></button>' +
        '</article>' +
      '</div>';

    /* Subordinate Tab 2: Balanced 2x2 Section Sprints */
    var sprints = [
      {
        section: 'speaking',
        title: 'Speaking Sprint',
        duration: '12 min · 9 tasks',
        badge: 'Speaking',
        chipCls: 'chip-blue',
        summary: 'Practice reading clearly, repeating sentences, and describing visuals with timed mics.',
        btnCls: 'btn-soft'
      },
      {
        section: 'writing',
        title: 'Writing Sprint',
        duration: '25 min · 2 tasks',
        badge: 'Writing',
        chipCls: 'chip-violet',
        summary: 'Write a tight one-sentence summary and a full 200–300 word academic essay.',
        btnCls: 'btn-soft'
      },
      {
        section: 'reading',
        title: 'Reading Sprint',
        duration: '12 min · 8 tasks',
        badge: 'Reading',
        chipCls: 'chip-teal',
        summary: 'Sharpen fill-in-the-blanks, paragraph ordering, and shared Part 2 time pacing.',
        btnCls: 'btn-soft'
      },
      {
        section: 'listening',
        title: 'Listening Sprint',
        duration: '15 min · 7 tasks',
        badge: 'Listening',
        chipCls: 'chip-flame',
        summary: 'Train spoken summaries, spotting errors in transcripts, and exact sentence dictation.',
        btnCls: 'btn-soft'
      }
    ];
    var sprintsPanelHtml = '<div class="sprints-grid">' + sprints.map(function (sp) {
      return (
        '<article class="sprint-card">' +
          '<div class="stack-xs" style="flex:1;min-width:0;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<span class="chip ' + sp.chipCls + '">' + esc(sp.badge) + '</span>' +
              '<span class="chip chip-neutral">' + icon('clock') + '<span>' + esc(sp.duration) + '</span></span>' +
            '</div>' +
            '<h3 class="card-title" style="margin-top:2px;">' + esc(sp.title) + '</h3>' +
            '<p class="card-sub">' + esc(sp.summary) + '</p>' +
          '</div>' +
          '<button type="button" class="btn ' + sp.btnCls + ' btn-sm" data-sprint="' + esc(sp.section) + '" style="flex-shrink:0;">' +
            '<span>Start</span>' + icon('arrowRight') +
          '</button>' +
        '</article>'
      );
    }).join('') + '</div>';

    /* Subordinate Tab 3: Single-Type / Combo Builder */
    var comboMode = Boolean(st.customComboMode);
    var customPart = (st.customPart === 1 || st.customPart === 2 || st.customPart === 3) ? st.customPart : 'all';
    var selectedSet = new Set(Array.isArray(st.customSelectedTypes) ? st.customSelectedTypes : []);
    var partTypes = customPart === 'all'
      ? allTypes
      : allTypes.filter(function (q) { return Number(q.part) === customPart; });
    var estMins = Array.from(selectedSet).reduce(function (sum, id) { return sum + (TASK_META[id] ? TASK_META[id].mins : 3); }, 0);
    var estMinsText = estMins > 0 ? Math.max(2, estMins) : 0;

    var partFilters = [
      { key: 'all', label: 'All' },
      { key: 1, label: 'Part 1 · Speaking & Writing' },
      { key: 2, label: 'Part 2 · Reading' },
      { key: 3, label: 'Part 3 · Listening' }
    ];
    var partTabsHtml = partFilters.map(function (pf) {
      var isActive = customPart === pf.key;
      var selCount = pf.key === 'all'
        ? selectedSet.size
        : allTypes.filter(function (q) { return Number(q.part) === pf.key && selectedSet.has(q.id); }).length;
      return '<button type="button" class="drill-part-tab' + (isActive ? ' active' : '') + '" data-cpart="' + esc(String(pf.key)) + '">' +
        '<span>' + esc(pf.label) + '</span>' +
        (selCount > 0 ? '<span class="drill-part-count">' + selCount + '</span>' : '') +
      '</button>';
    }).join('');

    var typeChipsHtml = partTypes.map(function (q) {
      var checked = selectedSet.has(q.id);
      return '<button type="button" class="builder-type-chip' + (!comboMode ? ' is-single-mode' : '') + (checked ? ' selected' : '') + '" data-ctype="' + esc(q.id) + '" aria-pressed="' + (checked ? 'true' : 'false') + '">' +
        (checked ? icon('check') : '') +
        '<span>' + esc(readableTaskName(q)) + '</span>' +
      '</button>';
    }).join('');

    var customPanelHtml =
      '<div class="custom-builder-card">' +
        '<div class="custom-builder-head">' +
          '<div class="builder-presets">' +
            '<button type="button" class="builder-preset-btn" id="btnPresetWeakest">Weakest Tasks</button>' +
            '<button type="button" class="builder-preset-btn" id="btnPresetHighImpact">High-Impact</button>' +
            '<button type="button" class="builder-preset-btn is-ghost" id="btnPresetClear">Clear</button>' +
          '</div>' +
          '<button type="button" class="builder-combo-toggle" id="btnToggleComboMode" aria-pressed="' + (comboMode ? 'true' : 'false') + '">' +
            '<span class="builder-combo-dot" aria-hidden="true"></span>' +
            '<span class="builder-combo-label">' + (comboMode ? 'Combo Mode: On (Multi-Type Mix)' : 'Combo Mode: Off (1-Click Single Type)') + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="drill-part-bar"><div class="drill-part-tabs">' + partTabsHtml + '</div></div>' +
        '<div class="builder-type-grid">' + typeChipsHtml + '</div>' +
        '<div class="drill-selected-bar">' +
          '<span class="card-sub" style="margin:0;"><strong>' + esc(plural(selectedSet.size, 'task type')) + '</strong>' + (estMinsText ? ' &middot; ~' + estMinsText + ' min' : '') + '</span>' +
          '<button type="button" class="btn btn-primary" id="btnStartCustomPractice"' + (selectedSet.size === 0 ? ' disabled' : '') + '>' +
            (selectedSet.size === 0
              ? 'Select at least 1 task'
              : (selectedSet.size === 1 && !comboMode
                  ? 'Start Single-Type Practice &rarr;'
                  : 'Start Custom Practice (~' + estMinsText + 'm) &rarr;')) +
          '</button>' +
        '</div>' +
      '</div>';

    var activePanelHtml = activeTab === 'sprints'
      ? sprintsPanelHtml
      : (activeTab === 'custom' ? customPanelHtml : benchmarksPanelHtml);

    var secondaryTrayHtml =
      '<section class="exam-secondary-tray" aria-label="More exam formats">' +
        '<div class="exam-secondary-head">' +
          '<h2 class="exam-secondary-title">Or choose a specific format</h2>' +
          '<div class="exam-secondary-tabs" role="tablist" aria-label="Exam mode options">' +
            '<button type="button" role="tab" class="exam-sec-tab' + (activeTab === 'benchmarks' ? ' active' : '') + '" data-exam-tab="benchmarks" aria-selected="' + (activeTab === 'benchmarks' ? 'true' : 'false') + '">Benchmarks</button>' +
            '<button type="button" role="tab" class="exam-sec-tab' + (activeTab === 'sprints' ? ' active' : '') + '" data-exam-tab="sprints" aria-selected="' + (activeTab === 'sprints' ? 'true' : 'false') + '">Section Sprints</button>' +
            '<button type="button" role="tab" class="exam-sec-tab' + (activeTab === 'custom' ? ' active' : '') + '" data-exam-tab="custom" aria-selected="' + (activeTab === 'custom' ? 'true' : 'false') + '">Single-Type / Combo Builder</button>' +
          '</div>' +
        '</div>' +
        '<div class="exam-secondary-panel" role="tabpanel">' + activePanelHtml + '</div>' +
      '</section>';

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Mock Exams</h1>' +
          '<p class="page-sub">Start with your AI-calibrated mini-exam, or choose a benchmark, section sprint, or custom task mix.</p>' +
        '</div>' +
        '<button type="button" class="guide-trigger-link" id="btnExamRulesGuide">' + icon('help') + '<span>Test format &amp; rules</span></button>' +
      '</div>' +
      activeBannerHtml +
      heroHtml +
      secondaryTrayHtml;

    /* Bind Page Header, Active Resume, Hero CTA, and Secondary Tabs */
    var guideBtn = document.getElementById('btnExamRulesGuide');
    if (guideBtn) guideBtn.onclick = function () { openKnowledgeGuide(ctx, 'pte-scoring'); };

    var resumeBtn = document.getElementById('btnResumeActiveExam');
    if (resumeBtn && d.activeExam) {
      resumeBtn.onclick = function () {
        withBusy(ctx, resumeBtn, function () { return resumeExamById(d.activeExam.examId, ctx); });
      };
    }

    var discardBtn = document.getElementById('btnDiscardActiveExam');
    if (discardBtn && d.activeExam) {
      discardBtn.onclick = function () {
        confirmDialog(ctx, {
          title: 'Discard saved exam?',
          body: 'This cancels your unfinished attempt so you can start fresh. Completed mocks in Mock Reports are untouched.',
          confirmLabel: 'Discard Attempt',
          cancelLabel: 'Keep It',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          return withBusy(ctx, discardBtn, function () {
            return api(ctx, '/api/exam/' + encodeURIComponent(d.activeExam.examId) + '/discard', {
              method: 'POST',
              body: { learnerId: st.learnerId }
            }).then(function () {
              toast(ctx, 'Unfinished exam discarded.', 'ok');
              if (ctx && typeof ctx.loadDashboard === 'function') return ctx.loadDashboard();
            }).then(function () {
              renderExams(container, ctx);
            });
          });
        }).catch(function (err) {
          toast(ctx, err.message || 'Could not discard exam.', 'err');
        });
      };
    }

    var recBtn = document.getElementById('btnStartRecommendedExam');
    if (recBtn) {
      recBtn.onclick = function () {
        withBusy(ctx, recBtn, function () {
          return launchExam({ mode: 'adaptive_smart_exam', includePersonalIntro: false }, ctx);
        });
      };
    }

    container.querySelectorAll('[data-exam-tab]').forEach(function (btn) {
      btn.onclick = function () {
        var nextTab = btn.getAttribute('data-exam-tab') || 'benchmarks';
        st.examSecondaryTab = nextTab;
        st.customBuilderOpen = nextTab === 'custom';
        renderExams(container, ctx);
      };
    });

    var expBtn = document.getElementById('btnStartExpressMock');
    if (expBtn) {
      expBtn.onclick = function () {
        withBusy(ctx, expBtn, function () {
          return launchExam({ mode: 'quick_express_mock', includePersonalIntro: false }, ctx);
        });
      };
    }

    var fullBtn = document.getElementById('btnStartFullMock');
    if (fullBtn) {
      fullBtn.onclick = function () {
        withBusy(ctx, fullBtn, function () {
          return launchExam({ mode: 'realistic_full_mock', includePersonalIntro: true }, ctx);
        });
      };
    }

    container.querySelectorAll('[data-sprint]').forEach(function (btn) {
      btn.onclick = function () {
        var sec = btn.getAttribute('data-sprint');
        withBusy(ctx, btn, function () {
          return launchExam({ mode: 'section_sprint', sprintSection: sec, includePersonalIntro: false }, ctx);
        });
      };
    });

    var comboBtn = document.getElementById('btnToggleComboMode');
    if (comboBtn) {
      comboBtn.onclick = function () {
        st.customComboMode = !st.customComboMode;
        if (!st.customComboMode && Array.isArray(st.customSelectedTypes) && st.customSelectedTypes.length > 1) {
          st.customSelectedTypes = [st.customSelectedTypes[0]];
        }
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        renderExams(container, ctx);
      };
    }

    container.querySelectorAll('[data-cpart]').forEach(function (btn) {
      btn.onclick = function () {
        var rawPart = btn.getAttribute('data-cpart');
        st._examsPartChosen = true;
        st.customPart = rawPart === 'all' ? 'all' : Number(rawPart || 1);
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        renderExams(container, ctx);
      };
    });

    container.querySelectorAll('[data-ctype]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-ctype');
        if (!id) return;
        if (!st.customComboMode) {
          st.customSelectedTypes = [id];
        } else {
          var list = Array.isArray(st.customSelectedTypes) ? st.customSelectedTypes.slice() : [];
          var pos = list.indexOf(id);
          if (pos >= 0) list.splice(pos, 1);
          else list.push(id);
          st.customSelectedTypes = list;
        }
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        renderExams(container, ctx);
      };
    });

    var btnWeak = document.getElementById('btnPresetWeakest');
    if (btnWeak) {
      btnWeak.onclick = function () {
        var weakest = findWeakestSkillKey(ctx);
        var picks = Object.keys(TASK_META).filter(function (id) {
          return id !== 'personal_introduction' && TASK_META[id].skill === weakest;
        }).slice(0, 4);
        if (!picks.length) picks = ['read_aloud', 'repeat_sentence', 'write_from_dictation'];
        st.customSelectedTypes = picks;
        st.customComboMode = picks.length > 1;
        st.customPart = 'all';
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        toast(ctx, 'Picked highest-value ' + weakest + ' tasks for you.', 'ok');
        renderExams(container, ctx);
      };
    }

    var btnHigh = document.getElementById('btnPresetHighImpact');
    if (btnHigh) {
      btnHigh.onclick = function () {
        st.customSelectedTypes = ['read_aloud', 'repeat_sentence', 'reading_writing_fib', 'write_from_dictation'];
        st.customComboMode = true;
        st.customPart = 'all';
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        renderExams(container, ctx);
      };
    }

    var btnClear = document.getElementById('btnPresetClear');
    if (btnClear) {
      btnClear.onclick = function () {
        st.customSelectedTypes = [];
        st.examSecondaryTab = 'custom';
        st.customBuilderOpen = true;
        renderExams(container, ctx);
      };
    }

    var btnCustomStart = document.getElementById('btnStartCustomPractice');
    if (btnCustomStart) {
      btnCustomStart.onclick = function () {
        var picks = Array.isArray(st.customSelectedTypes) ? st.customSelectedTypes : [];
        if (!picks.length) return;
        withBusy(ctx, btnCustomStart, function () {
          return launchExam({ mode: 'targeted_drill', questionTypes: picks, includePersonalIntro: false }, ctx);
        });
      };
    }
  }

  function findWeakestSkillKey(ctx) {
    var st = getState(ctx);
    var d = st.dashboard || {};
    if (d.readiness && d.readiness.weakestSkill) return d.readiness.weakestSkill;
    var comm = d.communicativeSkills || {};
    var target = getActiveTarget(ctx);
    var worstKey = 'speaking';
    var worstGap = -Infinity;
    ['speaking', 'writing', 'reading', 'listening'].forEach(function (k) {
      var val = readCommSkillScore(comm, k);
      var floor = (target.skillFloors && target.skillFloors[k]) || target.band || 65;
      var gap = val === null ? 5 : (floor - val);
      if (gap > worstGap) { worstGap = gap; worstKey = k; }
    });
    return worstKey;
  }

  /* ------------------------------------------------------------------------
   * PART 2: HARDENED CLINICAL EXAM RUNNER
   * ------------------------------------------------------------------------ */
  function bindExamRunner(ctx) {
    _runnerCtx = ctx || _runnerCtx;
    if (_boundOnce) return;
    _boundOnce = true;

    var bugBtn = document.getElementById('btnExamBug');
    if (bugBtn) {
      bugBtn.addEventListener('click', function () {
        if (_exam) _exam.paused = true;
        if (_runnerCtx && typeof _runnerCtx.openBugModal === 'function') {
          var cur = _exam && _exam.blueprint && _exam.blueprint.items[_exam.currentIndex];
          _runnerCtx.openBugModal({
            examId: _exam ? _exam.examId : null,
            itemId: cur ? cur.item.id : null,
            questionType: cur ? cur.item.type : null,
            phase: _exam ? _exam.phase : null,
            onClose: function () { if (_exam && !_exam.pauseDialogOpen && !_exam.frozen) _exam.paused = false; }
          });
        } else {
          var fallbackTrigger = document.getElementById('btnOpenBugModal');
          if (fallbackTrigger) fallbackTrigger.click();
          var cancelBug = document.getElementById('btnCancelBugModal');
          if (cancelBug) {
            var unpauseOnce = function () {
              if (_exam && !_exam.pauseDialogOpen && !_exam.frozen) _exam.paused = false;
              cancelBug.removeEventListener('click', unpauseOnce);
            };
            cancelBug.addEventListener('click', unpauseOnce);
          }
        }
      });
    }
  }

  function launchExam(payloadOrPreset, ctx) {
    _runnerCtx = ctx || _runnerCtx;
    bindExamRunner(_runnerCtx);
    var st = getState(_runnerCtx);
    var body = Object.assign({ learnerId: st.learnerId || 'student' }, payloadOrPreset || {});
    return api(_runnerCtx, '/api/exam/start', { method: 'POST', body: body })
      .then(function (data) {
        telEmit('exam_launched', { mode: body.mode, sprintSection: body.sprintSection, examId: data.examId });
        openExamSession({
          examId: data.examId,
          blueprint: data.blueprint,
          currentIndex: 0,
          evaluations: {},
          rawResponses: {},
          playedAudioIds: [],
          readingRemainingSec: data.blueprint.timers.readingSharedSeconds,
          listeningRemainingSec: data.blueprint.timers.listeningRemainderSeconds,
          isResume: false
        }, _runnerCtx);
      })
      .catch(function (err) {
        toast(_runnerCtx, err.message || 'Unable to start exam.', 'err');
      });
  }

  function resumeExamById(examId, ctx) {
    _runnerCtx = ctx || _runnerCtx;
    bindExamRunner(_runnerCtx);
    var st = getState(_runnerCtx);
    return api(_runnerCtx, '/api/exam/' + encodeURIComponent(examId) + '/state?learnerId=' + encodeURIComponent(st.learnerId || 'student'))
      .then(function (data) {
        if (data.finishedAt) {
          toast(_runnerCtx, 'That exam is already finished — opening your scorecard.', 'ok');
          st.progressTab = 'reports';
          st.selectedReportExamId = examId;
          if (_runnerCtx && typeof _runnerCtx.navigate === 'function') _runnerCtx.navigate('progress');
          return;
        }
        openExamSession({
          examId: data.examId,
          blueprint: data.blueprint,
          currentIndex: Number(data.currentIndex || 0),
          evaluations: data.evaluations || {},
          rawResponses: data.rawResponses || {},
          playedAudioIds: Array.isArray(data.playedAudioIds) ? data.playedAudioIds : [],
          readingRemainingSec: data.readingRemainingSec,
          listeningRemainingSec: data.listeningRemainingSec,
          isResume: true
        }, _runnerCtx);
      })
      .catch(function (err) {
        toast(_runnerCtx, err.message || 'Could not load saved exam.', 'err');
      });
  }

  function clearExamTimers() {
    if (_tickerTimer) {
      clearInterval(_tickerTimer);
      _tickerTimer = null;
    }
  }

  var _hwSampleAudio = null;
  var _unregisterHwSampleAudio = null;

  function clearHwAudioElement(audioEl) {
    if (!audioEl) return;
    try {
      if (typeof audioEl.pause === 'function') audioEl.pause();
    } catch (_) {}
    try {
      if ('currentTime' in audioEl) audioEl.currentTime = 0;
    } catch (_) {}
    try {
      audioEl.src = '';
      if (typeof audioEl.removeAttribute === 'function') audioEl.removeAttribute('src');
    } catch (_) {}
    try {
      if (typeof audioEl.load === 'function') audioEl.load();
    } catch (_) {}
  }

  function registerHwSampleAudio(audioEl, onCleanup) {
    if (!audioEl) return;
    var eng = root.SyfourAudioEngine;
    if (eng && typeof eng.registerTransientAudio === 'function') {
      try {
        _unregisterHwSampleAudio = eng.registerTransientAudio(audioEl, function () {
          if (_hwSampleAudio === audioEl) _hwSampleAudio = null;
          if (_exam && _exam.micCheck) _exam.micCheck.playingSample = false;
          if (typeof onCleanup === 'function') {
            try { onCleanup(); } catch (_) {}
          }
        });
      } catch (_) {}
    }
  }

  function stopHwSamplePlayback() {
    var target = _hwSampleAudio;
    var domEl = typeof document !== 'undefined' ? document.getElementById('hwSampleAudioEl') : null;
    if (typeof _unregisterHwSampleAudio === 'function') {
      var unreg = _unregisterHwSampleAudio;
      _unregisterHwSampleAudio = null;
      try { unreg(); } catch (_) {}
    }
    clearHwAudioElement(target);
    if (domEl && domEl !== target) clearHwAudioElement(domEl);
    _hwSampleAudio = null;
    if (_exam && _exam.micCheck) {
      _exam.micCheck.playingSample = false;
    }
  }

  function stopExamAudioAndMic() {
    stopHwSamplePlayback();
    var eng = root.SyfourAudioEngine;
    if (eng) {
      try {
        if (typeof eng.releaseAllTransientAudio === 'function') eng.releaseAllTransientAudio();
      } catch (_) {}
      try { eng.stop(); } catch (_) {}
      try { eng.cancelRecording(); } catch (_) {}
    }
  }

  function isExamOpen() {
    return Boolean(_exam && !_exam.closing);
  }

  function pauseExam() {
    if (_exam) _exam.paused = true;
  }

  function setExamFrozen(frozen) {
    if (!_exam || _exam.closing) return false;
    if (frozen) {
      _exam.frozen = true;
      _exam.paused = true;
      return true;
    }
    _exam.frozen = false;
    if (!_exam.pauseDialogOpen && _exam.phase !== 'transition' && _exam.phase !== 'scoring') {
      _exam.paused = false;
    }
    return false;
  }

  function closeExamOverlay() {
    clearExamTimers();
    stopExamAudioAndMic();
    var eng = root.SyfourAudioEngine;
    if (eng && typeof eng.releaseAllTransientAudio === 'function') {
      try { eng.releaseAllTransientAudio(); } catch (_) {}
    }
    if (_viewportCleanup) {
      _viewportCleanup();
      _viewportCleanup = null;
    }
    if (_popstateHandler) {
      window.removeEventListener('popstate', _popstateHandler);
      _popstateHandler = null;
    }
    if (_beforeUnloadHandler) {
      window.removeEventListener('beforeunload', _beforeUnloadHandler);
      _beforeUnloadHandler = null;
    }
    var footer = document.getElementById('examFooter');
    if (footer) footer.style.marginBottom = '';
    document.documentElement.style.removeProperty('--vvh');
    var overlay = document.getElementById('examOverlay');
    if (overlay) overlay.classList.add('hidden');
    document.body.classList.remove('exam-open');
    var hadPushedState = Boolean(_exam && _exam.historyPushed && window.history.state && window.history.state.pteExam);
    if (_exam) _exam.closing = true;
    _exam = null;
    if (hadPushedState) {
      try { window.history.back(); } catch (_) {}
    }
  }

  function openExamSession(init, ctx) {
    closeExamOverlay();
    var overlay = document.getElementById('examOverlay');
    if (!overlay) return;

    var bp = init.blueprint;
    var items = Array.isArray(bp.items) ? bp.items : [];
    var hasAudioOrMic = items.some(function (x) {
      return x.spec.modality === 'speaking' || x.spec.modality === 'listening' || x.spec.modality === 'objective_listening';
    });
    var needsHardwareCheck = !init.isResume && hasAudioOrMic;

    _exam = {
      examId: init.examId,
      blueprint: bp,
      currentIndex: Math.min(Math.max(0, Number(init.currentIndex || 0)), Math.max(0, items.length - 1)),
      evaluations: init.evaluations || {},
      rawResponses: init.rawResponses || {},
      playedAudioSet: new Set(init.playedAudioIds || []),
      readingLeft: typeof init.readingRemainingSec === 'number' ? init.readingRemainingSec : (bp.timers.readingSharedSeconds || 0),
      listeningLeft: typeof init.listeningRemainingSec === 'number' ? init.listeningRemainingSec : (bp.timers.listeningRemainderSeconds || 0),
      prepLeft: 0,
      itemLeft: 0,
      audioWaitLeft: 0,
      phase: needsHardwareCheck ? 'mic_check' : 'init',
      paused: false,
      pauseDialogOpen: false,
      submitting: false,
      timeLocked: false,
      currentAnswer: null,
      notepadText: '',
      pendingRetry: null,
      lastItemRec: null,
      silenceWarnVisible: false,
      itemShownAtMs: 0,
      attemptId: '',
      itemConfidence: null,
      micCheck: {
        tonePlayed: false,
        heardConfirmed: false,
        recording: false,
        stopping: false,
        playingSample: false,
        secondsLeft: 3,
        sampleUrl: null,
        softTip: null,
        errorMsg: null
      },
      historyPushed: false,
      closing: false
    };

    document.body.classList.add('exam-open');
    overlay.classList.remove('hidden');

    /* History guard — single clean confirm without double prompt */
    try {
      window.history.pushState({ pteExam: _exam.examId }, '');
      _exam.historyPushed = true;
    } catch (_) {}

    _popstateHandler = function () {
      if (!_exam || _exam.closing) return;
      try { window.history.pushState({ pteExam: _exam.examId }, ''); } catch (_) {}
      if (!_exam.pauseDialogOpen) promptPauseAndLeave(ctx);
    };
    window.addEventListener('popstate', _popstateHandler);

    _beforeUnloadHandler = function (e) {
      if (_exam && !_exam.closing) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', _beforeUnloadHandler);

    /* Responsive visualViewport listener keeping .exam-footer & --vvh above mobile keyboards */
    if (window.visualViewport) {
      var onViewportResize = function () {
        if (!document.body.classList.contains('exam-open')) return;
        document.documentElement.style.setProperty('--vvh', Math.round(window.visualViewport.height) + 'px');
        var fEl = document.getElementById('examFooter');
        if (!fEl) return;
        var inset = Math.max(0, window.innerHeight - window.visualViewport.height - (window.visualViewport.offsetTop || 0));
        fEl.style.marginBottom = inset > 40 ? inset + 'px' : '';
      };
      onViewportResize();
      window.visualViewport.addEventListener('resize', onViewportResize);
      window.visualViewport.addEventListener('scroll', onViewportResize);
      _viewportCleanup = function () {
        window.visualViewport.removeEventListener('resize', onViewportResize);
        window.visualViewport.removeEventListener('scroll', onViewportResize);
      };
    }

    if (needsHardwareCheck) {
      renderExamTopbar(ctx);
      renderHardwareCheckStage(ctx);
      renderExamFooter(ctx);
    } else {
      loadExamItem(_exam.currentIndex, ctx);
    }
    startExamTicker(ctx);
  }

  function promptPauseAndLeave(ctx) {
    if (!_exam || _exam.pauseDialogOpen) return;
    _exam.pauseDialogOpen = true;
    _exam.paused = true;
    var engSt = root.SyfourAudioEngine && root.SyfourAudioEngine.getState ? root.SyfourAudioEngine.getState() : null;
    var wasPlaying = Boolean(engSt && (engSt.status === 'playing' || engSt.state === 'playing'));
    if (wasPlaying) {
      try { root.SyfourAudioEngine.pause(); } catch (_) {}
    }

    confirmDialog(ctx, {
      title: 'Save & exit exam?',
      body: 'Your completed answers and remaining section timers are saved. All countdowns stay paused while this window is open.',
      confirmLabel: 'Save & Exit',
      cancelLabel: 'Continue Exam'
    }).then(function (leave) {
      if (!_exam) return;
      _exam.pauseDialogOpen = false;
      if (!leave) {
        _exam.paused = false;
        if (wasPlaying) {
          try { root.SyfourAudioEngine.resume(); } catch (_) {}
        }
        return;
      }
      var st = getState(ctx);
      api(ctx, '/api/exam/' + encodeURIComponent(_exam.examId) + '/checkpoint', {
        method: 'POST',
        body: {
          learnerId: st.learnerId,
          currentIndex: _exam.currentIndex,
          readingRemainingSec: _exam.readingLeft,
          listeningRemainingSec: _exam.listeningLeft
        }
      }).catch(function () {}).finally(function () {
        closeExamOverlay();
        if (ctx && typeof ctx.loadDashboard === 'function') {
          ctx.loadDashboard().then(function () {
            if (ctx.renderCurrentView) ctx.renderCurrentView();
          }).catch(function () {});
        }
      });
    });
  }

  function buildContextRulesList(items) {
    var hasSpeak = items.some(function (x) { return x.spec.modality === 'speaking'; });
    var hasWrite = items.some(function (x) { return x.spec.modality === 'writing'; });
    var hasRead = items.some(function (x) { return x.spec.part === 2; });
    var hasListen = items.some(function (x) { return x.spec.part === 3; });
    var rules = [];
    if (hasSpeak) rules.push('Speaking tasks open the microphone automatically right after the beep. More than 3 seconds of continuous silence stops recording.');
    if (hasWrite) rules.push('Writing tasks show a single live word & sentence guide; keep normal capitalization (ALL CAPS scores 0 on Form).');
    if (hasRead) rules.push('Reading uses one shared Part 2 clock and moves forward only once you click Next.');
    if (hasListen) rules.push('Listening clips play once only. Your Listening timer waits until audio starts playing.');
    if (!rules.length) rules.push('Questions move forward cleanly once answered; use Exit anytime to save and take a break.');
    return rules;
  }

  function renderHardwareCheckStage(ctx) {
    var inner = document.getElementById('examStageInner');
    if (!inner || !_exam) return;
    var mc = _exam.micCheck;
    var items = _exam.blueprint.items || [];
    var hasSpeak = items.some(function (x) { return x.spec.modality === 'speaking'; });
    var rules = buildContextRulesList(items);

    /* Never pre-highlight Yes before user tests sound! */
    var heardActions = !mc.tonePlayed
      ? '<span class="chip chip-neutral">Click &ldquo;Play test tone&rdquo; first</span>'
      : '<button type="button" class="btn ' + (mc.heardConfirmed ? 'btn-emerald' : 'btn-primary') + ' btn-sm" id="btnConfirmToneYes">' + icon('check') + '<span>' + (mc.heardConfirmed ? 'Sound confirmed' : 'Yes, I heard it') + '</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="btnConfirmToneNo">No sound</button>';

    var micSection = '';
    if (hasSpeak) {
      micSection =
        '<div class="exam-box" style="margin-top:16px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">' +
            '<strong>Step 2 &middot; Microphone Record &amp; Playback (3 seconds)</strong>' +
            (mc.sampleUrl ? '<span class="chip chip-ok">' + icon('check') + '<span>Sample ready</span></span>' : '<span class="chip chip-neutral">Recommended</span>') +
          '</div>' +
          '<p class="card-sub" style="margin-bottom:12px;">Say <em>&ldquo;Testing my microphone one, two, three&rdquo;</em> and listen to how your headset sounds before the scored questions begin.</p>' +
          '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
            '<button type="button" class="btn ' + (mc.recording ? 'btn-danger' : 'btn-secondary') + ' btn-sm" id="btnHwRecord3s"' + (mc.stopping ? ' disabled' : '') + '>' +
              (mc.stopping
                ? '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>'
                : (mc.recording
                    ? icon('stop') + '<span>Stop now</span>'
                    : icon('mic') + '<span>' + (mc.sampleUrl ? 'Re-test mic (3s)' : 'Record 3-sec check') + '</span>')) +
            '</button>' +
            (!mc.recording && mc.sampleUrl
              ? '<button type="button" class="btn btn-primary btn-sm" id="btnHwPlaySample">' +
                  icon(mc.playingSample ? 'pause' : 'play') +
                  '<span>' + (mc.playingSample ? 'Pause recording' : 'Play my recording') + '</span>' +
                '</button>' +
                '<audio controls class="recorded-playback-audio" id="hwSampleAudioEl" src="' + esc(mc.sampleUrl) + '"></audio>'
              : '') +
          '</div>' +
          (mc.recording
            ? '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;">' +
                '<span class="chip chip-warn" id="hwMicCountdown" style="font-variant-numeric:tabular-nums;">Recording (' + mc.secondsLeft + 's)…</span>' +
                '<div class="hw-mic-meter" aria-label="Live microphone input level">' +
                  '<div class="hw-mic-meter-fill" id="hwMicLevelFill" style="width:0%"></div>' +
                '</div>' +
              '</div>'
            : '') +
          (mc.softTip && !mc.errorMsg ? '<div class="notice notice-info" id="hwMicSoftTip" style="margin-top:10px;"><span>' + esc(mc.softTip) + '</span></div>' : '') +
          (mc.errorMsg ? '<div class="notice notice-warn" style="margin-top:10px;"><span>' + esc(mc.errorMsg) + '</span></div>' : '') +
        '</div>';
    }

    inner.innerHTML =
      '<div class="exam-box" style="max-width:740px;margin:0 auto;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
          '<span class="chip chip-blue">' + icon('headphones') + '<span>Pre-Exam Hardware Check</span></span>' +
          '<span class="chip chip-neutral">' + esc(_exam.blueprint.title) + '</span>' +
        '</div>' +
        '<h2 class="task-title">Check Your Headset &amp; Mic</h2>' +
        '<p class="task-instruction" style="margin-top:4px;">Takes 15 seconds and unlocks smooth browser audio before Question 1 starts.</p>' +
        '<div class="exam-box" style="margin-top:16px;background:var(--surface-tint);">' +
          '<strong>Step 1 &middot; Audio Output Check</strong>' +
          '<p class="card-sub" style="margin:4px 0 12px;">Click Play test tone to hear a crisp beep through your speakers or headphones.</p>' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnPlayTestTone">' + icon('volume2') + '<span>Play test tone</span></button>' +
            heardActions +
          '</div>' +
          (mc.errorMsg && !hasSpeak ? '<p class="field-warn" style="margin-top:8px;">' + esc(mc.errorMsg) + '</p>' : '') +
        '</div>' +
        micSection +
        '<div class="exam-box" style="margin-top:16px;">' +
          '<strong>Rules for this session</strong>' +
          '<ul class="stack-xs" style="margin:8px 0 0;padding-left:18px;font-size:13.5px;color:var(--ink-soft);">' +
            rules.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') +
          '</ul>' +
        '</div>' +
      '</div>';

    var playToneBtn = document.getElementById('btnPlayTestTone');
    if (playToneBtn) {
      playToneBtn.onclick = function () {
        var eng = root.SyfourAudioEngine;
        Promise.resolve()
          .then(function () { return eng ? eng.unlockAudio() : null; })
          .then(function () { return eng ? eng.playBeep(880, 300, { decayBufferMs: 80, gain: 0.14 }) : null; })
          .then(function () {
            mc.tonePlayed = true;
            mc.errorMsg = null;
            renderHardwareCheckStage(ctx);
            renderExamFooter(ctx);
          })
          .catch(function () {
            mc.tonePlayed = true;
            mc.errorMsg = 'Audio output could not start — check browser volume or device mute.';
            renderHardwareCheckStage(ctx);
          });
      };
    }

    var yesBtn = document.getElementById('btnConfirmToneYes');
    if (yesBtn) {
      yesBtn.onclick = function () {
        mc.heardConfirmed = true;
        renderHardwareCheckStage(ctx);
        renderExamFooter(ctx);
      };
    }

    var noBtn = document.getElementById('btnConfirmToneNo');
    if (noBtn) {
      noBtn.onclick = function () {
        mc.heardConfirmed = false;
        mc.errorMsg = 'Check device volume, headphone plug, or Bluetooth output, then play the test tone again.';
        renderHardwareCheckStage(ctx);
      };
    }

    var hwAudioEl = document.getElementById('hwSampleAudioEl');
    var hwPlayBtn = document.getElementById('btnHwPlaySample');
    if (hwPlayBtn && mc.sampleUrl) {
      var syncHwPlayBtn = function (playing) {
        mc.playingSample = Boolean(playing);
        hwPlayBtn.innerHTML = icon(playing ? 'pause' : 'play') + '<span>' + (playing ? 'Pause recording' : 'Play my recording') + '</span>';
      };
      if (hwAudioEl) {
        hwAudioEl.onplay = function () {
          _hwSampleAudio = hwAudioEl;
          registerHwSampleAudio(hwAudioEl, function () { syncHwPlayBtn(false); });
          syncHwPlayBtn(true);
        };
        hwAudioEl.onpause = function () {
          syncHwPlayBtn(false);
        };
        hwAudioEl.onended = function () {
          syncHwPlayBtn(false);
          clearHwAudioElement(hwAudioEl);
          if (_hwSampleAudio === hwAudioEl) _hwSampleAudio = null;
        };
        hwAudioEl.onerror = function () {
          syncHwPlayBtn(false);
          clearHwAudioElement(hwAudioEl);
          if (_hwSampleAudio === hwAudioEl) _hwSampleAudio = null;
        };
        _hwSampleAudio = hwAudioEl;
        registerHwSampleAudio(hwAudioEl, function () { syncHwPlayBtn(false); });
      }
      hwPlayBtn.onclick = function () {
        var target = document.getElementById('hwSampleAudioEl');
        if (target && typeof target.play === 'function') {
          if (!target.paused && !target.ended) {
            if (typeof target.pause === 'function') target.pause();
            syncHwPlayBtn(false);
          } else {
            var curSrc = (typeof target.getAttribute === 'function' ? target.getAttribute('src') : null) || target.src;
            if (!curSrc && mc.sampleUrl) {
              target.src = mc.sampleUrl;
              if (typeof target.load === 'function') target.load();
            }
            _hwSampleAudio = target;
            registerHwSampleAudio(target, function () { syncHwPlayBtn(false); });
            if (target.ended) {
              try { target.currentTime = 0; } catch (_) {}
            }
            syncHwPlayBtn(true);
            var playRes = target.play();
            if (playRes && typeof playRes.catch === 'function') {
              playRes.catch(function () { syncHwPlayBtn(false); });
            }
          }
          return;
        }
        if (_hwSampleAudio && !_hwSampleAudio.paused) {
          stopHwSamplePlayback();
          syncHwPlayBtn(false);
          return;
        }
        stopHwSamplePlayback();
        if (typeof root.Audio === 'function') {
          var a = new root.Audio(mc.sampleUrl);
          _hwSampleAudio = a;
          a.onended = function () {
            syncHwPlayBtn(false);
            clearHwAudioElement(a);
            if (_hwSampleAudio === a) _hwSampleAudio = null;
          };
          a.onerror = function () {
            syncHwPlayBtn(false);
            clearHwAudioElement(a);
            if (_hwSampleAudio === a) _hwSampleAudio = null;
          };
          registerHwSampleAudio(a, function () { syncHwPlayBtn(false); });
          syncHwPlayBtn(true);
          var fp = a.play && a.play();
          if (fp && typeof fp.catch === 'function') {
            fp.catch(function () {
              syncHwPlayBtn(false);
              clearHwAudioElement(a);
              if (_hwSampleAudio === a) _hwSampleAudio = null;
            });
          }
        }
      };
    }

    var hwRecBtn = document.getElementById('btnHwRecord3s');
    if (hwRecBtn && root.SyfourAudioEngine) {
      hwRecBtn.onclick = function () {
        if (mc.recording) {
          finishHwCheckRecording(ctx);
          return;
        }
        stopHwSamplePlayback();
        mc.recording = true;
        mc.stopping = false;
        mc.secondsLeft = 3;
        mc.errorMsg = null;
        mc.softTip = null;
        renderHardwareCheckStage(ctx);
        root.SyfourAudioEngine.startRecording({
          playBeepFirst: false,
          maxDurationSec: 3,
          silenceAutoStopMs: 0,
          autoStopInitialSilence: false,
          onLevel: function (level) {
            var fill = document.getElementById('hwMicLevelFill');
            if (fill) {
              var pct = Math.max(0, Math.min(100, Math.round((Number(level) || 0) * 100)));
              fill.style.width = pct + '%';
            }
          },
          onTick: function (elapsedSec) {
            if (!_exam) return;
            mc.secondsLeft = Math.max(0, Math.ceil(3 - elapsedSec));
            var cd = document.getElementById('hwMicCountdown');
            if (cd) cd.textContent = 'Recording (' + mc.secondsLeft + 's)…';
          },
          onAutoStop: function (recResult) {
            finishHwCheckRecording(ctx, recResult);
          }
        }).then(function (res) {
          if (res && res.cancelled) {
            mc.recording = false;
            mc.stopping = false;
            renderHardwareCheckStage(ctx);
          }
        }).catch(function (err) {
          mc.recording = false;
          mc.stopping = false;
          mc.errorMsg = (err && err.message) || 'Microphone permission denied. Allow mic access in browser settings.';
          renderHardwareCheckStage(ctx);
        });
      };
    }
  }

  function finishHwCheckRecording(ctx, preCapturedRec) {
    if (!_exam || !root.SyfourAudioEngine) return;
    if (_exam.micCheck.stopping && !preCapturedRec) return;
    _exam.micCheck.stopping = true;
    var recBtn = document.getElementById('btnHwRecord3s');
    if (recBtn && !preCapturedRec) {
      recBtn.disabled = true;
      recBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>';
    }
    var recPromise = preCapturedRec
      ? Promise.resolve(preCapturedRec)
      : root.SyfourAudioEngine.stopRecording('hw_check');
    Promise.resolve(recPromise).then(function (rec) {
      if (!_exam || _exam.closing || _exam.phase !== 'mic_check') return;
      _exam.micCheck.recording = false;
      _exam.micCheck.stopping = false;
      if (rec && rec.audioUrl) {
        _exam.micCheck.sampleUrl = rec.audioUrl;
        _exam.micCheck.errorMsg = null;
        if (rec.acousticMetrics && !rec.acousticMetrics.heardSpeech && (rec.acousticMetrics.peakRms || 0) < 0.006) {
          _exam.micCheck.softTip = 'Mic volume sounded very soft — play back your recording to verify clarity.';
        } else {
          _exam.micCheck.softTip = null;
        }
      } else {
        _exam.micCheck.softTip = null;
        _exam.micCheck.errorMsg = 'Recording was too quiet or empty — please check your microphone input.';
      }
      renderHardwareCheckStage(ctx);
    }).catch(function () {
      if (!_exam || _exam.closing || _exam.phase !== 'mic_check') return;
      _exam.micCheck.recording = false;
      _exam.micCheck.stopping = false;
      renderHardwareCheckStage(ctx);
    });
  }

  function loadExamItem(idx, ctx) {
    if (!_exam) return;
    stopExamAudioAndMic();
    var items = _exam.blueprint.items || [];
    if (idx >= items.length) {
      finishExam(ctx);
      return;
    }

    var prevEntry = _exam.currentIndex !== idx ? items[_exam.currentIndex] : null;
    _exam.currentIndex = idx;
    var entry = items[idx];
    var item = entry.item;
    var spec = entry.spec;

    /* Celebratory Part Transition screen between Parts 1 -> 2 -> 3 */
    if (prevEntry && prevEntry.spec.part !== spec.part && !_exam.skipTransitionOnce) {
      _exam.phase = 'transition';
      _exam.paused = true;
      _exam.pendingTransitionPrevPart = prevEntry.spec.part;
      renderExamTopbar(ctx);
      renderTransitionStage(prevEntry.spec.part, spec.part, ctx);
      renderExamFooter(ctx);
      return;
    }
    _exam.skipTransitionOnce = false;
    _exam.paused = false;
    _exam.pendingRetry = null;
    _exam.lastItemRec = null;
    _exam.silenceWarnVisible = false;
    _exam.submitting = false;
    _exam.itemShownAtMs = Date.now();
    _exam.attemptId = makeAttemptId('exam_' + _exam.examId + '_' + item.id);
    _exam.itemConfidence = null;

    /* Restore or initialize response cleanly */
    var saved = _exam.rawResponses[item.id];
    if (saved !== undefined && saved !== null) {
      _exam.currentAnswer = saved;
    } else if (item.type === 'reading_fib_drag') {
      var blankNums = parseBlankNumbersFromTemplate(item.blankTemplate);
      _exam.currentAnswer = blankNums.map(function () { return ''; });
    } else if (item.type === 'reading_writing_fib' || item.type === 'listening_fib') {
      var bNums = parseBlankNumbersFromTemplate(item.blankTemplate);
      _exam.currentAnswer = bNums.map(function () { return ''; });
    } else if (item.type === 'reorder_paragraphs') {
      var shuffled = seededShuffle(item.paragraphs || [], _exam.examId + ':' + item.id);
      _exam.currentAnswer = shuffled.map(function (p) { return p.id; });
    } else if (item.type === 'reading_mcq_multiple' || item.type === 'listening_mcq_multiple' || item.type === 'highlight_incorrect_words') {
      _exam.currentAnswer = [];
    } else {
      _exam.currentAnswer = '';
    }

    /* Sticky Timer Lock Fix: NEVER reset timeLocked if shared clock already expired! */
    if (spec.sharedTimerGroup === 'reading' && _exam.readingLeft <= 0) {
      _exam.timeLocked = true;
    } else if (spec.sharedTimerGroup === 'listening_remainder' && _exam.listeningLeft <= 0) {
      _exam.timeLocked = true;
    } else {
      _exam.timeLocked = false;
    }

    /* Prefetch current & next audio using SyfourAudioEngine cleanly (NO HEAD probes!) */
    var eng = root.SyfourAudioEngine;
    var st = getState(ctx);
    var accent = st.accent || 'australian';
    if (eng) {
      if (item.audioUrl || spec.modality === 'listening' || spec.modality === 'objective_listening' || item.type === 'repeat_sentence' || item.type === 'retell_lecture' || item.type === 'answer_short_question' || item.type === 'summarize_group_discussion') {
        eng.preload({ clipId: item.id, url: item.audioUrl, accent: accent }).catch(function () {});
      }
      var nextEntry = items[idx + 1];
      if (nextEntry && nextEntry.item && nextEntry.item.audioUrl) {
        eng.prefetchNext(nextEntry.item.audioUrl, { accent: accent });
      }
    }

    /* Set phase & timers for item */
    var hasStimulusAudio = Boolean(
      item.audioUrl ||
      spec.modality === 'listening' ||
      spec.modality === 'objective_listening' ||
      item.type === 'repeat_sentence' ||
      item.type === 'retell_lecture' ||
      item.type === 'answer_short_question' ||
      item.type === 'summarize_group_discussion'
    );
    var alreadyPlayed = _exam.playedAudioSet.has(item.id) && spec.singlePlayAudio;

    if (spec.sharedTimerGroup === 'reading') {
      _exam.prepLeft = 0;
      _exam.itemLeft = 0;
      _exam.audioWaitLeft = 0;
      _exam.phase = 'ready';
    } else if (spec.modality === 'writing') {
      _exam.prepLeft = 0;
      _exam.itemLeft = spec.individualSeconds || (item.type === 'summarize_written_text' ? 600 : 1200);
      _exam.audioWaitLeft = 0;
      _exam.phase = 'ready';
    } else if (spec.id === 'summarize_spoken_text') {
      _exam.itemLeft = spec.individualSeconds || 600;
      _exam.prepLeft = 0;
      _exam.audioWaitLeft = alreadyPlayed ? 0 : 3;
      _exam.phase = alreadyPlayed ? 'ready' : 'audio_wait';
    } else if (spec.part === 3) {
      _exam.prepLeft = 0;
      _exam.itemLeft = 0;
      _exam.audioWaitLeft = alreadyPlayed ? 0 : 3;
      _exam.phase = alreadyPlayed ? 'ready' : 'audio_wait';
    } else if (hasStimulusAudio) {
      _exam.prepLeft = spec.prepSeconds || 1;
      _exam.itemLeft = spec.recordSeconds || 40;
      _exam.audioWaitLeft = alreadyPlayed ? 0 : 2;
      _exam.phase = alreadyPlayed ? 'prep' : 'audio_wait';
    } else {
      /* Read Aloud, Describe Image, Respond to Situation, Personal Intro */
      _exam.prepLeft = spec.prepSeconds || 25;
      _exam.itemLeft = spec.recordSeconds || 40;
      _exam.audioWaitLeft = 0;
      _exam.phase = _exam.prepLeft > 0 ? 'prep' : 'recording';
    }

    renderExamTopbar(ctx);
    renderExamStage(ctx);
    renderExamFooter(ctx);

    if (_exam.phase === 'recording') {
      beginSpeakingRecording(ctx);
    }
  }

  function parseBlankNumbersFromTemplate(tpl) {
    var nums = [];
    var rx = /___(\d+)___/g;
    var m;
    while ((m = rx.exec(String(tpl || ''))) !== null) {
      nums.push(Number(m[1]));
    }
    return nums;
  }

  function startExamTicker(ctx) {
    clearExamTimers();
    _tickerTimer = setInterval(function () {
      if (!_exam || _exam.closing || _exam.paused || _exam.submitting) return;
      if (_exam.phase === 'mic_check' || _exam.phase === 'transition' || _exam.phase === 'scoring') return;

      var entry = _exam.blueprint.items[_exam.currentIndex];
      if (!entry) return;
      var spec = entry.spec;

      /* CRITICAL FIX: NEVER decrement Listening or SST timers while waiting before audio, loading audio, or blocked! */
      if (_exam.phase === 'audio_wait') {
        if (_exam.audioWaitLeft > 0) {
          _exam.audioWaitLeft -= 1;
          updateAudioWaitDom();
          if (_exam.audioWaitLeft <= 0) {
            startItemAudioPlayback(ctx);
          }
        }
        return;
      }
      if (_exam.phase === 'audio_loading' || _exam.phase === 'audio_blocked') {
        return;
      }

      /* Part 2 Shared Reading Clock */
      if (spec.sharedTimerGroup === 'reading') {
        if (_exam.readingLeft > 0) {
          _exam.readingLeft -= 1;
          updateTimerPillsDom();
          if (_exam.readingLeft <= 0) {
            _exam.timeLocked = true;
            toast(ctx, 'Part 2 Reading time is up — submit or advance to continue.', 'err');
            renderExamStage(ctx);
            renderExamFooter(ctx);
          }
        }
        return;
      }

      /* Part 3 Shared Listening Remainder Clock — ticks ONLY during active answering / playback */
      if (spec.sharedTimerGroup === 'listening_remainder') {
        if (_exam.listeningLeft > 0) {
          _exam.listeningLeft -= 1;
          updateTimerPillsDom();
          if (_exam.listeningLeft <= 0) {
            _exam.timeLocked = true;
            toast(ctx, 'Part 3 Listening time is up — submit your progress to see your report.', 'err');
            renderExamStage(ctx);
            renderExamFooter(ctx);
          }
        }
        return;
      }

      /* Speaking prep -> beep -> open mic strictly after beep settles */
      if (_exam.phase === 'prep') {
        if (_exam.prepLeft > 0) {
          _exam.prepLeft -= 1;
          updateTimerPillsDom();
          updatePhasePillDom();
          if (_exam.prepLeft <= 0) {
            beginSpeakingRecording(ctx);
          }
        }
        return;
      }

      /* Individual timer (Writing, SST, or Speaking recording limit) */
      if ((spec.modality === 'writing' || spec.id === 'summarize_spoken_text') && _exam.itemLeft > 0) {
        _exam.itemLeft -= 1;
        updateTimerPillsDom();
        if (_exam.itemLeft <= 0) {
          _exam.timeLocked = true;
          toast(ctx, 'Time is up for this task — submitting your saved response.', 'err');
          submitCurrentExamItem(ctx);
        }
        return;
      }

      if (_exam.phase === 'recording' && _exam.itemLeft > 0) {
        _exam.itemLeft -= 1;
        updateTimerPillsDom();
        if (_exam.itemLeft <= 0) {
          submitCurrentExamItem(ctx);
        }
      }
    }, 1000);
  }

  function startItemAudioPlayback(ctx) {
    if (!_exam || _exam.closing) return;
    var entry = _exam.blueprint.items[_exam.currentIndex];
    if (!entry) return;
    var item = entry.item;
    var spec = entry.spec;
    var eng = root.SyfourAudioEngine;
    var st = getState(ctx);
    var accent = st.accent || 'australian';

    if (!eng) {
      afterStimulusAudioDone(ctx);
      return;
    }

    _exam.phase = 'audio_loading';
    updatePhasePillDom();
    renderAudioBoxStatus('Loading audio...', 'loading');

    /* Mark audio played on server if singlePlayAudio applies */
    api(ctx, '/api/exam/' + encodeURIComponent(_exam.examId) + '/audio-played', {
      method: 'POST',
      body: { learnerId: st.learnerId, itemId: item.id }
    }).catch(function () {});
    _exam.playedAudioSet.add(item.id);

    eng.playPassage({
      url: item.audioUrl || undefined,
      clipId: item.id,
      accent: accent,
      ttsEnabled: false,
      allowBrowserTtsFallback: false,
      beepEnding: Boolean(item.audioBeepEnding),
      onLoading: function () {
        if (!_exam) return;
        _exam.phase = 'audio_loading';
        renderAudioBoxStatus('Preparing audio...', 'loading');
      },
      onStart: function (durSec) {
        if (!_exam) return;
        _exam.phase = 'audio_playing';
        updatePhasePillDom();
        renderAudioBoxStatus('Playing stimulus audio...', 'playing');
        var engState = eng && typeof eng.getState === 'function' ? eng.getState() : null;
        var dur = (engState && Number(engState.durationSec) > 0) ? Number(engState.durationSec) : (Number(durSec) > 0 ? Number(durSec) : 0);
        if (dur > 0) {
          var timeEl = document.getElementById('examAudioTime');
          if (timeEl) timeEl.textContent = fmtTime(0) + ' / ' + fmtTime(dur);
        }
      },
      onProgress: function (frac, cur, dur) {
        if (!_exam) return;
        var fill = document.getElementById('examAudioFill');
        var timeEl = document.getElementById('examAudioTime');
        var total = Number(dur) || 0;
        var pos = Number(cur) || 0;
        var ratio = (typeof frac === 'number' && isFinite(frac)) ? frac : (total > 0 ? pos / total : 0);
        var pct = Math.max(0, Math.min(100, ratio * 100));
        if (fill) fill.style.width = pct.toFixed(1) + '%';
        if (timeEl) timeEl.textContent = fmtTime(pos) + ' / ' + fmtTime(total);
      },
      onEnd: function () {
        if (!_exam || _exam.closing) return;
        afterStimulusAudioDone(ctx);
      },
      onBlocked: function () {
        if (!_exam || _exam.closing) return;
        _exam.phase = 'audio_blocked';
        renderExamStage(ctx);
      },
      onError: function () {
        if (!_exam || _exam.closing) return;
        toast(ctx, 'Audio file unavailable — continuing to task prompt.', 'err');
        afterStimulusAudioDone(ctx);
      }
    });
  }

  function afterStimulusAudioDone(ctx) {
    if (!_exam) return;
    var entry = _exam.blueprint.items[_exam.currentIndex];
    if (!entry) return;
    var spec = entry.spec;

    renderAudioBoxStatus('Audio finished', 'locked');
    if (spec.modality === 'speaking') {
      _exam.prepLeft = spec.prepSeconds || 1;
      if (_exam.prepLeft > 0) {
        _exam.phase = 'prep';
        renderExamStage(ctx);
        renderExamFooter(ctx);
      } else {
        beginSpeakingRecording(ctx);
      }
    } else {
      _exam.phase = 'ready';
      renderExamStage(ctx);
      renderExamFooter(ctx);
    }
  }

  function beginSpeakingRecording(ctx) {
    if (!_exam || _exam.closing) return;
    var entry = _exam.blueprint.items[_exam.currentIndex];
    if (!entry) return;
    var spec = entry.spec;
    var eng = root.SyfourAudioEngine;
    var maxSec = spec.recordSeconds || 40;

    _exam.phase = 'recording_starting';
    _exam.silenceWarnVisible = false;
    updatePhasePillDom();
    renderExamStage(ctx);

    if (!eng) {
      _exam.phase = 'recording';
      return;
    }

    var tokenExamId = _exam.examId;
    var tokenIdx = _exam.currentIndex;

    /* Explicitly await beep + 80ms decay BEFORE opening mic so beep NEVER trips heardSpeech */
    Promise.resolve()
      .then(function () { return eng.playBeep(880, 260, { decayBufferMs: 80 }); })
      .then(function () {
        if (!_exam || _exam.closing || _exam.examId !== tokenExamId || _exam.currentIndex !== tokenIdx) {
          return { cancelled: true };
        }
        return eng.startRecording({
          playBeepFirst: false,
          maxDurationSec: maxSec,
          silenceAutoStopMs: 3000,
          initialSilenceAutoStopMs: 3000,
          autoStopInitialSilence: true,
          silenceWarningMs: 1500,
          onStart: function () {
            if (!_exam || _exam.closing) return;
            _exam.phase = 'recording';
            _exam.itemLeft = maxSec;
            updatePhasePillDom();
            updateRecorderVisual('recording', 0, maxSec);
          },
          onLevel: function (level) {
            updateMicLevelBars(level);
          },
          onTick: function (elapsedSec) {
            if (!_exam) return;
            _exam.itemLeft = Math.max(0, Math.ceil(maxSec - elapsedSec));
            updateRecorderVisual('recording', elapsedSec, maxSec);
            updateTimerPillsDom();
          },
          onSilenceWarning: function (silMs, remMs) {
            var totalCutoff = typeof remMs === 'number' && remMs >= 0 ? (silMs + remMs) : 3000;
            updateSilenceGuardBar(true, silMs, totalCutoff);
          },
          onSilenceCleared: function () {
            updateSilenceGuardBar(false, 0, 3000);
          },
          onAutoStop: function (recResult, reason) {
            if (!_exam || _exam.closing || _exam.submitting) return;
            updateSilenceGuardBar(false, 0, 3000);
            var resolvedRec = (recResult && typeof recResult === 'object') ? recResult : null;
            var stopReason = reason || (typeof recResult === 'string' ? recResult : (resolvedRec && resolvedRec.stopReason)) || '';
            if (stopReason === 'silence_cutoff' || stopReason === 'initial_silence' || stopReason === 'silence') {
              toast(ctx, '3 seconds of silence detected — saving response.', 'ok');
            }
            submitCurrentExamItem(ctx, resolvedRec);
          }
        });
      })
      .then(function (res) {
        if (!_exam) return;
        if (res && res.cancelled && !_exam.closing && _exam.phase === 'recording_starting') {
          _exam.phase = 'ready';
          renderExamStage(ctx);
        }
      })
      .catch(function () {
        if (!_exam) return;
        _exam.phase = 'ready';
        _exam.micUnavailable = true;
        toast(ctx, 'Microphone unavailable — use the typed fallback box below to respond.', 'err');
        renderExamStage(ctx);
      });
  }

  function updateSilenceGuardBar(show, silenceMs, cutoffMs) {
    var bar = document.getElementById('examSilenceGuard');
    if (!bar) return;
    if (!show) {
      bar.classList.add('hidden');
      bar.classList.remove('danger');
      return;
    }
    var ms = Math.max(0, Number(silenceMs) || 0);
    var total = Number(cutoffMs) || 3000;
    var warnAt = Math.min(1200, total * 0.45);
    var pct = Math.min(100, Math.max(5, Math.round(((ms - warnAt) / Math.max(1, total - warnAt)) * 100)));
    var remSec = Math.max(0, (total - ms) / 1000).toFixed(1);
    bar.classList.remove('hidden');
    if (total - ms <= 800) bar.classList.add('danger');
    else bar.classList.remove('danger');
    var label = bar.querySelector('.silence-guard-label');
    var fill = bar.querySelector('.silence-guard-fill');
    if (label) label.textContent = 'Silence detected — microphone stops automatically in ' + remSec + 's';
    if (fill) fill.style.width = pct + '%';
  }

  function updateMicLevelBars(level) {
    var bars = document.getElementById('examLevelBars');
    if (!bars) return;
    var lvl = Math.min(1, Math.max(0, Number(level) || 0));
    var heights = [0.55, 0.95, 1.0, 0.78, 0.45];
    bars.querySelectorAll('span').forEach(function (sp, idx) {
      var h = Math.round(4 + lvl * 18 * (heights[idx % heights.length] || 0.7));
      sp.style.height = Math.max(4, Math.min(22, h)) + 'px';
    });
  }

  function updateRecorderVisual(stateName, elapsedSec, maxSec) {
    var box = document.getElementById('examRecorder');
    if (box) {
      box.setAttribute('data-state', stateName);
      var micBtn = document.getElementById('btnExamMicAction');
      var micIcon = box.querySelector('.mic-fab-icon');
      var hintEl = box.querySelector('.recorder-hint');
      if (micBtn) {
        micBtn.disabled = stateName === 'saving';
        micBtn.setAttribute('aria-label', stateName === 'saving' ? 'Saving recording' : (stateName === 'recording' ? 'Stop recording' : 'Finish speaking early'));
      }
      if (micIcon) {
        var mode = stateName === 'saving' ? 'spinner' : (stateName === 'recording' ? 'stop' : 'mic');
        if (micIcon.getAttribute('data-mode') !== mode) {
          micIcon.setAttribute('data-mode', mode);
          micIcon.innerHTML = mode === 'spinner'
            ? '<span class="spinner" aria-hidden="true"></span>'
            : icon(mode);
        }
      }
      if (hintEl) {
        hintEl.textContent = stateName === 'saving'
          ? 'Processing audio — moving to next question…'
          : (stateName === 'prep'
            ? 'Microphone opens automatically right after the beep.'
            : 'Tap the stop button when finished, or pause 3s to auto-save.');
      }
    }
    var timerEl = document.getElementById('examRecTimer');
    if (timerEl) timerEl.textContent = fmtTime(elapsedSec || 0) + ' / ' + fmtTime(maxSec || 0);
    var labelEl = document.getElementById('examRecLabel');
    if (labelEl) {
      labelEl.textContent = stateName === 'saving'
        ? 'Saving & scoring your recording…'
        : (stateName === 'recording'
          ? 'Recording your answer...'
          : (stateName === 'prep' ? 'Read prompt silently & prepare' : 'Ready'));
    }
  }

  function updateAudioWaitDom() {
    if (!_exam) return;
    var el = document.getElementById('examAudioWaitCount');
    if (el) el.textContent = 'Starting in ' + _exam.audioWaitLeft + 's...';
  }

  function renderAudioBoxStatus(text, stateName) {
    var box = document.getElementById('examAudioBox');
    var lbl = document.getElementById('examAudioLabel');
    if (box && stateName) box.setAttribute('data-state', stateName);
    if (lbl) lbl.textContent = text;
  }

  function updateTimerPillsDom() {
    if (!_exam) return;
    var prepEl = document.getElementById('timerPrep');
    if (prepEl) prepEl.textContent = fmtTime(_exam.prepLeft);
    var itemEl = document.getElementById('timerItem');
    if (itemEl) {
      itemEl.textContent = fmtTime(_exam.itemLeft);
      if (_exam.itemLeft <= 10) itemEl.closest('.exam-timer').classList.add('warn');
      else itemEl.closest('.exam-timer').classList.remove('warn');
    }
    var readEl = document.getElementById('timerRead');
    if (readEl) {
      readEl.textContent = fmtTime(_exam.readingLeft);
      if (_exam.readingLeft <= 60) readEl.closest('.exam-timer').classList.add('warn');
    }
    var listenEl = document.getElementById('timerListen');
    if (listenEl) {
      listenEl.textContent = fmtTime(_exam.listeningLeft);
      if (_exam.listeningLeft <= 60) listenEl.closest('.exam-timer').classList.add('warn');
    }
  }

  function updatePhasePillDom() {
    if (!_exam) return;
    var pill = document.getElementById('examPhasePill');
    if (!pill) return;
    if (_exam.submitting) {
      pill.className = 'phase-pill phase-prep';
      pill.textContent = 'Saving…';
      return;
    }
    var p = _exam.phase;
    pill.className = 'phase-pill ' + (p === 'prep' || p === 'recording_starting' ? 'phase-prep' : p === 'recording' ? 'phase-rec' : p.indexOf('audio') === 0 ? 'phase-listen' : 'phase-done');
    pill.textContent = p === 'prep' ? 'Preparation (' + _exam.prepLeft + 's)'
      : p === 'recording_starting' ? 'Opening mic after beep...'
      : p === 'recording' ? 'Recording'
      : p === 'audio_wait' ? 'Audio starts soon'
      : p === 'audio_loading' ? 'Loading audio...'
      : p === 'audio_playing' ? 'Listen carefully'
      : p === 'audio_blocked' ? 'Tap to play audio'
      : 'Ready';
  }

  function renderExamTopbar(ctx) {
    var slot = document.getElementById('examTopbarContent') || document.getElementById('examTopbar');
    var fill = document.getElementById('examProgressFill');
    if (!slot || !_exam) return;
    var items = _exam.blueprint.items || [];
    var idx = _exam.currentIndex;
    var pct = items.length ? Math.round(((idx + 1) / items.length) * 100) : 0;
    if (fill) fill.style.width = pct + '%';

    if (_exam.phase === 'mic_check') {
      slot.innerHTML =
        '<div class="exam-top-left">' +
          '<button type="button" class="btn-exam-exit" id="btnExamPause" title="Cancel hardware check" aria-label="Cancel hardware check">' + icon('exit') + '</button>' +
          '<strong>' + esc(_exam.blueprint.title) + '</strong>' +
        '</div>' +
        '<div class="exam-top-center"><span class="exam-part-pill">Hardware Check</span></div>' +
        '<div class="exam-timers"></div>';
    } else {
      var entry = items[idx] || {};
      var spec = entry.spec || {};
      var timersHtml = '';
      if (spec.sharedTimerGroup === 'reading') {
        timersHtml = '<div class="exam-timer' + (_exam.readingLeft <= 60 ? ' warn' : '') + '"><span>Reading</span><strong id="timerRead">' + fmtTime(_exam.readingLeft) + '</strong></div>';
      } else if (spec.sharedTimerGroup === 'listening_remainder') {
        timersHtml = '<div class="exam-timer' + (_exam.listeningLeft <= 60 ? ' warn' : '') + '"><span>Listening</span><strong id="timerListen">' + fmtTime(_exam.listeningLeft) + '</strong></div>';
      } else if (spec.modality === 'writing' || spec.id === 'summarize_spoken_text') {
        timersHtml = '<div class="exam-timer' + (_exam.itemLeft <= 60 ? ' warn' : '') + '"><span>Task Time</span><strong id="timerItem">' + fmtTime(_exam.itemLeft) + '</strong></div>';
      } else if (spec.modality === 'speaking') {
        timersHtml =
          (_exam.phase === 'prep' ? '<div class="exam-timer"><span>Prep</span><strong id="timerPrep">' + fmtTime(_exam.prepLeft) + '</strong></div>' : '') +
          '<div class="exam-timer"><span>Speak Time</span><strong id="timerItem">' + fmtTime(_exam.itemLeft) + '</strong></div>';
      }
      slot.innerHTML =
        '<div class="exam-top-left">' +
          '<button type="button" class="btn-exam-exit" id="btnExamPause" title="Save progress and exit exam" aria-label="Save and exit exam">' + icon('exit') + '</button>' +
          '<span class="exam-part-pill">Part ' + esc(String(spec.part || 1)) + ' &middot; ' + esc(spec.partName || 'Section') + '</span>' +
        '</div>' +
        '<div class="exam-top-center"><strong>Question ' + (idx + 1) + ' of ' + items.length + '</strong></div>' +
        '<div class="exam-timers">' + timersHtml + '</div>';
    }

    var pauseBtn = document.getElementById('btnExamPause');
    if (pauseBtn) {
      pauseBtn.onclick = function () {
        if (_exam && _exam.phase === 'mic_check') {
          closeExamOverlay();
        } else {
          promptPauseAndLeave(ctx);
        }
      };
    }
  }

  function renderTransitionStage(donePart, nextPart, ctx) {
    var inner = document.getElementById('examStageInner');
    if (!inner) return;
    var names = { 1: 'Speaking & Writing', 2: 'Reading', 3: 'Listening' };
    var tips = {
      2: 'Part 2 shares a single Reading timer across all questions and moves forward only.',
      3: 'Part 3 clips play once only. Your Listening timer waits until each audio clip starts.'
    };
    var rows = [1, 2, 3].map(function (p) {
      var cls = p <= donePart ? 'done' : p === nextPart ? 'current' : '';
      return '<li class="' + cls + '">' +
        '<span>Part ' + p + ': ' + esc(names[p]) + '</span>' +
        '<strong>' + (p <= donePart ? 'Complete ✓' : p === nextPart ? 'Up Next' : 'Pending') + '</strong>' +
      '</li>';
    }).join('');
    inner.innerHTML =
      '<div class="transition-card">' +
        '<span class="chip chip-ok" style="margin-bottom:10px;">' + icon('trophy') + '<span>Section Complete</span></span>' +
        '<h2 class="task-title">Part ' + donePart + ' Finished!</h2>' +
        '<p class="task-instruction" style="margin-top:6px;">' + esc(tips[nextPart] || 'Take a quick breath before continuing.') + '</p>' +
        '<ul class="transition-parts">' + rows + '</ul>' +
        '<button type="button" class="btn btn-primary btn-lg" id="btnContinueNextPart" style="margin-top:18px;">Start Part ' + nextPart + ' &rarr;</button>' +
      '</div>';
    var btn = document.getElementById('btnContinueNextPart');
    if (btn) {
      btn.onclick = function () {
        _exam.skipTransitionOnce = true;
        _exam.paused = false;
        loadExamItem(_exam.currentIndex, ctx);
      };
    }
  }

  function renderExamStage(ctx) {
    var inner = document.getElementById('examStageInner');
    if (!inner || !_exam) return;
    var items = _exam.blueprint.items || [];
    var entry = items[_exam.currentIndex];
    if (!entry) return;
    var item = entry.item;
    var spec = entry.spec;

    /* Pending HTTP 503 Retryable Recovery Banner */
    if (_exam.pendingRetry) {
      inner.innerHTML =
        '<div class="exam-box" style="max-width:640px;margin:0 auto;">' +
          '<div class="notice notice-warn">' +
            icon('alert') +
            '<div class="notice-body">' +
              '<strong>Audio transcription service is temporarily busy</strong>' +
              '<span>Your recorded voice response is safely preserved — tap Retry so you do not lose marks.</span>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;">' +
            '<button type="button" class="btn btn-primary" id="btnRetrySubmit503">' + icon('refresh') + '<span>Retry submission</span></button>' +
            '<button type="button" class="btn btn-secondary" id="btnFallbackTyped503">Type summary instead</button>' +
          '</div>' +
        '</div>';
      var rBtn = document.getElementById('btnRetrySubmit503');
      if (rBtn) {
        rBtn.onclick = function () {
          withBusy(ctx, rBtn, function () { return executeSubmissionPayload(_exam.pendingRetry.payload, ctx); });
        };
      }
      var fBtn = document.getElementById('btnFallbackTyped503');
      if (fBtn) {
        fBtn.onclick = function () {
          _exam.pendingRetry = null;
          _exam.micUnavailable = true;
          renderExamStage(ctx);
          renderExamFooter(ctx);
        };
      }
      return;
    }

    var qStripPills = items.map(function (it, qIdx) {
      var answered = Boolean(_exam.evaluations && _exam.evaluations[it.item.id]);
      var cls = qIdx === _exam.currentIndex ? ' current' : (answered ? ' answered' : '');
      return '<span class="q-strip-pill' + cls + '" title="Question ' + (qIdx + 1) + '">' + (qIdx + 1) + '</span>';
    }).join('');
    var qStripHtml = items.length > 1 ? '<div class="exam-q-strip" aria-label="Question progress">' + qStripPills + '</div>' : '';

    var lockBanner = qStripHtml + (_exam.timeLocked
      ? '<div class="time-locked-banner">' + icon('clock') + '<span>Section time has expired. Click Submit &amp; Continue to record your saved answers.</span></div>'
      : '');

    var taskHeading =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<h2 class="task-title">' + esc(readableTaskName(spec)) + '</h2>' +
        (spec.modality === 'speaking' || spec.part === 3 ? '<span class="phase-pill phase-listen" id="examPhasePill">Ready</span>' : '') +
      '</div>' +
      '<p class="task-instruction">' + esc(item.promptText && item.type !== 'read_aloud' ? item.promptText : (spec.instruction || item.title || '')) + '</p>';

    /* Speaking Tasks */
    if (spec.modality === 'speaking') {
      var bodyHtml = '';
      if (item.type === 'read_aloud') {
        var raText = item.passage || item.promptText || '';
        bodyHtml = '<div class="passage-card">' + esc(raText) + '</div>';
      } else if (item.type === 'describe_image') {
        bodyHtml = '<div class="di-svg-stage">' + renderDescribeImageSvg(item.svgChart, ctx) + '</div>';
      } else if (item.audioUrl || item.type === 'repeat_sentence' || item.type === 'retell_lecture' || item.type === 'answer_short_question' || item.type === 'summarize_group_discussion') {
        bodyHtml = renderExamAudioBoxHtml(item, true);
      } else if (item.passage) {
        bodyHtml = '<div class="passage-card">' + esc(item.passage) + '</div>';
      }

      var recState = _exam.submitting ? 'saving' : (_exam.phase === 'recording' ? 'recording' : (_exam.phase === 'prep' ? 'prep' : 'idle'));
      var fabMode = recState === 'saving' ? 'spinner' : (recState === 'recording' ? 'stop' : 'mic');
      var fabHtml = fabMode === 'spinner'
        ? '<span class="spinner" aria-hidden="true"></span>'
        : icon(fabMode);
      var recLabelText = recState === 'saving'
        ? 'Saving &amp; scoring your recording…'
        : (_exam.phase === 'recording'
          ? 'Recording your answer...'
          : (_exam.phase === 'prep' ? 'Prepare your response' : 'Audio prompt stage'));
      var recHintText = recState === 'saving'
        ? 'Processing audio — moving to next question…'
        : (_exam.phase === 'prep'
          ? 'Microphone opens automatically right after the beep.'
          : 'Tap the stop button when finished, or pause 3s to auto-save.');
      var recorderHtml =
        '<div class="recorder" id="examRecorder" data-state="' + recState + '" style="margin-top:16px;">' +
          '<button type="button" class="mic-fab" id="btnExamMicAction" aria-label="' + (recState === 'saving' ? 'Saving recording' : (recState === 'recording' ? 'Stop recording' : 'Finish speaking early')) + '"' + (recState === 'saving' ? ' disabled' : '') + '>' +
            '<span class="mic-fab-icon" data-mode="' + fabMode + '">' + fabHtml + '</span>' +
          '</button>' +
          '<div class="recorder-meta">' +
            '<div class="recorder-label" id="examRecLabel">' + recLabelText + '</div>' +
            '<div class="recorder-hint">' + recHintText + '</div>' +
            '<div class="recorder-live">' +
              '<span class="rec-timer" id="examRecTimer">0:00 / ' + fmtTime(spec.recordSeconds || 40) + '</span>' +
              '<div class="level-bars" id="examLevelBars"><span></span><span></span><span></span><span></span><span></span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="silence-guard-bar hidden" id="examSilenceGuard">' +
          '<div class="silence-guard-label">Silence detected — microphone stops automatically in 1.5s</div>' +
          '<div class="silence-guard-track"><div class="silence-guard-fill" style="width:20%;"></div></div>' +
        '</div>' +
        '<details class="typed-fallback" style="margin-top:12px;"' + (_exam.micUnavailable ? ' open' : '') + '>' +
          '<summary>Microphone unavailable? Type a text response</summary>' +
          '<textarea class="input-area" id="examTypedFallbackInput" rows="3" placeholder="Only use if your mic fails..."' + (_exam.timeLocked ? ' disabled' : '') + '>' + esc(typeof _exam.currentAnswer === 'string' ? _exam.currentAnswer : '') + '</textarea>' +
        '</details>';

      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading + '<div style="margin-top:14px;">' + bodyHtml + '</div>' + recorderHtml + '</div>';
      updatePhasePillDom();
      bindExamAudioControls(ctx);
      var fb = document.getElementById('examTypedFallbackInput');
      if (fb) fb.oninput = function () { _exam.currentAnswer = fb.value; };
      var micBtn = document.getElementById('btnExamMicAction');
      if (micBtn) {
        micBtn.onclick = function () {
          if (_exam.phase === 'prep') {
            _exam.prepLeft = 0;
            beginSpeakingRecording(ctx);
          } else if (_exam.phase === 'recording') {
            submitCurrentExamItem(ctx);
          }
        };
      }
      return;
    }

    /* Writing & Summarize Spoken Text */
    if (spec.modality === 'writing' || item.type === 'summarize_spoken_text') {
      var val = typeof _exam.currentAnswer === 'string' ? _exam.currentAnswer : '';
      var promptPane = '';
      if (item.type === 'summarize_spoken_text') {
        promptPane = renderExamAudioBoxHtml(item, true);
      } else {
        promptPane = '<div class="passage-card">' + esc(item.passage || item.promptText || '') + '</div>';
      }
      var wc = countWordsPte(val);
      var sc = countSentencesPte(val);
      var zone = writingZoneInfo(item.type, wc, sc, isAllCapsPte(val), val);

      inner.innerHTML =
        lockBanner +
        '<div class="stage-grid">' +
          '<div class="exam-box">' + taskHeading + '<div style="margin-top:14px;">' + promptPane + '</div></div>' +
          '<div class="exam-box">' +
            '<div class="editor-toolbar">' +
              '<div class="editor-actions">' +
                '<button type="button" class="editor-btn" data-ed="cut">Cut</button>' +
                '<button type="button" class="editor-btn" data-ed="copy">Copy</button>' +
                '<button type="button" class="editor-btn" data-ed="paste">Paste</button>' +
              '</div>' +
              '<span class="card-sub" style="margin:0;">Single unified status</span>' +
            '</div>' +
            '<textarea class="input-area" id="examWritingInput" rows="12" placeholder="Write your response here..."' + (_exam.timeLocked ? ' disabled' : '') + '>' + esc(val) + '</textarea>' +
            '<div class="wc-row" id="examWritingStatusRow">' +
              '<span><strong>Words:</strong> <span id="examWcNum">' + wc + '</span> &middot; <strong>Sentences:</strong> <span id="examScNum">' + sc + '</span></span>' +
              '<span class="wc-zone-pill ' + zone.cls + '" id="examWcZone">' + esc(zone.label) + '</span>' +
            '</div>' +
            '<p class="card-sub" id="examWcHint" style="margin-top:6px;">' + esc(zone.detail) + '</p>' +
          '</div>' +
        '</div>';

      updatePhasePillDom();
      bindExamAudioControls(ctx);
      var ta = document.getElementById('examWritingInput');
      if (ta) {
        ta.oninput = function () {
          _exam.currentAnswer = ta.value;
          var w = countWordsPte(ta.value);
          var s = countSentencesPte(ta.value);
          var z = writingZoneInfo(item.type, w, s, isAllCapsPte(ta.value), ta.value);
          var wn = document.getElementById('examWcNum');
          var sn = document.getElementById('examScNum');
          var zp = document.getElementById('examWcZone');
          var zh = document.getElementById('examWcHint');
          if (wn) wn.textContent = String(w);
          if (sn) sn.textContent = String(s);
          if (zp) { zp.className = 'wc-zone-pill ' + z.cls; zp.textContent = z.label; }
          if (zh) zh.textContent = z.detail;
        };
        inner.querySelectorAll('[data-ed]').forEach(function (btn) {
          btn.onclick = function () {
            var act = btn.getAttribute('data-ed');
            var start = ta.selectionStart || 0;
            var end = ta.selectionEnd || 0;
            var selected = ta.value.slice(start, end);
            if (act === 'copy' && selected && navigator.clipboard) {
              navigator.clipboard.writeText(selected).catch(function () {});
            } else if (act === 'cut' && selected && !_exam.timeLocked) {
              if (navigator.clipboard) navigator.clipboard.writeText(selected).catch(function () {});
              ta.setRangeText('', start, end, 'end');
              ta.dispatchEvent(new Event('input'));
            } else if (act === 'paste' && !_exam.timeLocked && navigator.clipboard && navigator.clipboard.readText) {
              navigator.clipboard.readText().then(function (clip) {
                ta.setRangeText(clip, start, end, 'end');
                ta.dispatchEvent(new Event('input'));
              }).catch(function () {});
            }
          };
        });
      }
      return;
    }

    /* Reading & Listening Objective Tasks */
    renderObjectiveStage(inner, lockBanner, taskHeading, item, spec, ctx);
    if (!_exam.timeLocked && (spec.modality === 'objective_reading' || spec.modality === 'objective_listening')) {
      var boxEl = inner.querySelector('.exam-box');
      if (boxEl && !boxEl.querySelector('.pte-cert-bar')) {
        var certWrap = document.createElement('div');
        certWrap.innerHTML = renderCertaintyBarHtml(_exam.itemConfidence, 'data-exam-cert');
        var barEl = certWrap.firstElementChild;
        if (barEl) {
          boxEl.appendChild(barEl);
          barEl.querySelectorAll('[data-exam-cert]').forEach(function (chipBtn) {
            chipBtn.onclick = function () {
              if (!_exam || _exam.timeLocked) return;
              var val = Number(chipBtn.getAttribute('data-exam-cert'));
              _exam.itemConfidence = (_exam.itemConfidence !== null && Math.abs(_exam.itemConfidence - val) < 0.05) ? null : val;
              barEl.querySelectorAll('[data-exam-cert]').forEach(function (other) {
                var ov = Number(other.getAttribute('data-exam-cert'));
                var on = _exam.itemConfidence !== null && Math.abs(_exam.itemConfidence - ov) < 0.05;
                other.classList.toggle('is-active', on);
                other.setAttribute('aria-pressed', on ? 'true' : 'false');
              });
            };
          });
        }
      }
    }
  }

  function renderExamAudioBoxHtml(item, showSkipWait) {
    if (_exam.phase === 'audio_blocked') {
      return '<div class="notice notice-info" style="justify-content:space-between;">' +
        '<div class="notice-body"><strong>Audio needs a tap to start</strong><span>Your browser paused auto-play. Tap below — your section timer stays paused until audio plays.</span></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="btnExamTapPlay">' + icon('play') + '<span>Tap to play audio</span></button>' +
      '</div>';
    }
    var stateAttr = _exam.phase === 'audio_playing' ? 'playing' : (_exam.playedAudioSet.has(item.id) && _exam.phase === 'ready' ? 'locked' : 'idle');
    var waitBanner = _exam.phase === 'audio_wait'
      ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;">' +
          '<span class="audio-countdown" id="examAudioWaitCount">Starting in ' + _exam.audioWaitLeft + 's...</span>' +
          (showSkipWait ? '<button type="button" class="link-btn" id="btnSkipAudioWait">Skip wait &middot; Play now &rarr;</button>' : '') +
        '</div>'
      : '';
    return '<div class="aplayer" id="examAudioBox" data-mode="exam" data-state="' + stateAttr + '">' +
      '<button type="button" class="aplayer-btn" disabled aria-label="Exam audio status">' + icon('volume2') + '</button>' +
      '<div class="aplayer-main">' +
        '<div class="aplayer-top">' +
          '<span class="aplayer-label" id="examAudioLabel">' + (_exam.phase === 'audio_playing' ? 'Playing stimulus audio...' : (_exam.phase === 'ready' ? 'Audio finished' : 'Audio preparing...')) + '</span>' +
          '<span class="aplayer-time" id="examAudioTime">0:00 / 0:00</span>' +
        '</div>' +
        '<div class="aplayer-track"><div class="aplayer-fill" id="examAudioFill"></div></div>' +
        waitBanner +
      '</div>' +
      '<span class="aplayer-badge">Plays once</span>' +
    '</div>';
  }

  function bindExamAudioControls(ctx) {
    var skipBtn = document.getElementById('btnSkipAudioWait');
    if (skipBtn) {
      skipBtn.onclick = function () {
        if (_exam && _exam.phase === 'audio_wait') {
          _exam.audioWaitLeft = 0;
          startItemAudioPlayback(ctx);
        }
      };
    }
    var tapBtn = document.getElementById('btnExamTapPlay');
    if (tapBtn) {
      tapBtn.onclick = function () {
        var eng = root.SyfourAudioEngine;
        Promise.resolve()
          .then(function () { return eng ? eng.unlockAudio() : null; })
          .then(function () { startItemAudioPlayback(ctx); });
      };
    }
  }

  function renderObjectiveStage(inner, lockBanner, taskHeading, item, spec, ctx) {
    var disabledAttr = _exam.timeLocked ? ' disabled' : '';
    var audioHeader = (spec.part === 3) ? '<div style="margin-bottom:14px;">' + renderExamAudioBoxHtml(item, true) + '</div>' : '';

    /* 1. Reading Fill in the Blanks (Drag & Tap) — In-Place DOM Patching */
    if (item.type === 'reading_fib_drag') {
      var ans = Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : [];
      var bankWords = Array.isArray(item.wordBank) ? item.wordBank : [];
      var tplHtml = esc(item.blankTemplate || '').replace(/___(\d+)___/g, function (_, numStr) {
        var idx = resolveTemplateBlankIndex(item.blankTemplate, numStr);
        var word = ans[idx] || '';
        return '<button type="button" class="rfib-blank' + (word ? ' filled' : '') + '" data-blank-idx="' + idx + '"' + disabledAttr + '>' + (word ? esc(word) : ('Blank ' + (idx + 1))) + '</button>';
      });
      var bankHtml = bankWords.map(function (w, wi) {
        var isUsed = ans.indexOf(w) >= 0;
        return '<button type="button" class="word-chip' + (isUsed ? ' used' : '') + '" draggable="' + (_exam.timeLocked || isUsed ? 'false' : 'true') + '" data-word-idx="' + wi + '" data-word="' + esc(w) + '"' + (isUsed || _exam.timeLocked ? ' disabled' : '') + '>' + esc(w) + '</button>';
      }).join('');

      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading +
        '<div class="passage-card" style="margin-top:14px;line-height:2.1;">' + tplHtml + '</div>' +
        '<div class="word-bank" id="rfibWordBank">' + bankHtml + '</div>' +
        '<p class="card-sub" style="margin-top:8px;">Drag a word into a blank, or tap a blank then tap a word. Tap a filled blank to return its word.</p>' +
      '</div>';

      wireRfibInPlaceDom(inner, disabledAttr);
      return;
    }

    /* 2. Reading & Writing FIB / Listening FIB */
    if (item.type === 'reading_writing_fib' || item.type === 'listening_fib') {
      var fAns = Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : [];
      var fHtml = esc(item.blankTemplate || '').replace(/___(\d+)___/g, function (_, numStr) {
        var idx = resolveTemplateBlankIndex(item.blankTemplate, numStr);
        var val = fAns[idx] || '';
        if (item.type === 'reading_writing_fib') {
          var dropdownList = (item.blankDropdowns && Array.isArray(item.blankDropdowns[idx])) ? item.blankDropdowns[idx] : [];
          var opts = '<option value="">Choose...</option>' + dropdownList.map(function (o) {
            return '<option value="' + esc(o) + '"' + (val === o ? ' selected' : '') + '>' + esc(o) + '</option>';
          }).join('');
          return '<select class="blank-inline-select" data-fblank="' + idx + '" aria-label="Blank ' + (idx + 1) + '"' + disabledAttr + '>' + opts + '</select>';
        }
        return '<input type="text" class="blank-inline-input" data-fblank="' + idx + '" value="' + esc(val) + '" placeholder="Blank ' + (idx + 1) + '" aria-label="Blank ' + (idx + 1) + '"' + disabledAttr + '/>';
      });
      var fibHelperHtml = item.type === 'reading_writing_fib'
        ? '<p class="card-sub" style="margin:6px 0 0;">Official PTE format: select the best word from each dropdown menu in the passage.</p>'
        : '<p class="card-sub" style="margin:6px 0 0;">Official PTE format: type each missing word you hear in the audio.</p>';
      var fibAudioHtml = audioHeader ? '<div style="margin-top:12px;">' + audioHeader + '</div>' : '';

      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading + fibHelperHtml + fibAudioHtml +
        '<div class="passage-card" style="margin-top:14px;line-height:2.15;">' + fHtml + '</div>' +
      '</div>';
      updatePhasePillDom();
      bindExamAudioControls(ctx);
      inner.querySelectorAll('[data-fblank]').forEach(function (el) {
        var evt = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(evt, function () {
          var i = Number(el.getAttribute('data-fblank'));
          if (!Array.isArray(_exam.currentAnswer)) _exam.currentAnswer = [];
          _exam.currentAnswer[i] = el.value;
        });
      });
      return;
    }

    /* 3. Re-order Paragraphs — In-Place DOM Patching (zero full-stage rebuild!) */
    if (item.type === 'reorder_paragraphs') {
      var orderIds = Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : [];
      var byId = Object.create(null);
      (item.paragraphs || []).forEach(function (p) { byId[p.id] = p.text; });
      var rowsHtml = orderIds.map(function (pid, idx) {
        return '<li class="reorder-item" draggable="' + (_exam.timeLocked ? 'false' : 'true') + '" data-pid="' + esc(pid) + '">' +
          '<span class="reorder-grip">' + icon('grip') + '</span>' +
          '<span class="reorder-pos">' + (idx + 1) + '</span>' +
          '<span class="reorder-text">' + esc(byId[pid] || '') + '</span>' +
          '<div class="reorder-btns">' +
            '<button type="button" class="btn btn-secondary btn-icon" data-move="up" title="Move up"' + (_exam.timeLocked || idx === 0 ? ' disabled' : '') + '>' + icon('chevUp') + '</button>' +
            '<button type="button" class="btn btn-secondary btn-icon" data-move="down" title="Move down"' + (_exam.timeLocked || idx === orderIds.length - 1 ? ' disabled' : '') + '>' + icon('chevDown') + '</button>' +
          '</div>' +
        '</li>';
      }).join('');

      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading +
        '<ul class="reorder-list" id="reorderListInPlace" style="margin-top:14px;">' + rowsHtml + '</ul>' +
      '</div>';
      wireReorderInPlaceDom();
      return;
    }

    /* 4. Highlight Incorrect Words — Inline Editorial Serif Prose + Highlighted Counter */
    if (item.type === 'highlight_incorrect_words') {
      var words = Array.isArray(item.displayedWords) ? item.displayedWords : [];
      var picked = new Set(Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer.map(Number) : []);
      var passageWords = words.map(function (w, idx) {
        var on = picked.has(idx);
        return '<button type="button" class="hiw-word' + (on ? ' selected' : '') + '" data-hiw-idx="' + idx + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + disabledAttr + '>' + esc(w) + '</button> ';
      }).join('');

      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading + audioHeader +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0 8px;">' +
          '<span class="card-sub" style="margin:0;">Click any word that differs from what the speaker says.</span>' +
          '<span class="chip chip-blue" id="hiwCountBadge">Highlighted: ' + plural(picked.size, 'word') + '</span>' +
        '</div>' +
        '<div class="passage-card hiw-passage">' + passageWords + '</div>' +
      '</div>';
      updatePhasePillDom();
      bindExamAudioControls(ctx);
      inner.querySelectorAll('[data-hiw-idx]').forEach(function (btn) {
        btn.onclick = function () {
          if (_exam.timeLocked) return;
          var wi = Number(btn.getAttribute('data-hiw-idx'));
          var set = new Set(Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer.map(Number) : []);
          if (set.has(wi)) set.delete(wi); else set.add(wi);
          _exam.currentAnswer = Array.from(set).sort(function (a, b) { return a - b; });
          var nowOn = set.has(wi);
          btn.classList.toggle('selected', nowOn);
          btn.setAttribute('aria-pressed', nowOn ? 'true' : 'false');
          var badge = document.getElementById('hiwCountBadge');
          if (badge) badge.textContent = 'Highlighted: ' + plural(set.size, 'word');
        };
      });
      return;
    }

    /* 5. Write from Dictation */
    if (item.type === 'write_from_dictation') {
      var wVal = typeof _exam.currentAnswer === 'string' ? _exam.currentAnswer : '';
      inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading + audioHeader +
        '<label class="field-label" for="wfdExamInput">Type the exact sentence you heard</label>' +
        '<textarea class="input-area" id="wfdExamInput" rows="3" placeholder="Type carefully with accurate spelling..."' + disabledAttr + '>' + esc(wVal) + '</textarea>' +
        '<div class="wc-row"><span>Words typed: <strong id="wfdWordCount">' + countWordsPte(wVal) + '</strong></span></div>' +
      '</div>';
      updatePhasePillDom();
      bindExamAudioControls(ctx);
      var wi = document.getElementById('wfdExamInput');
      if (wi) {
        wi.oninput = function () {
          _exam.currentAnswer = wi.value;
          var c = document.getElementById('wfdWordCount');
          if (c) c.textContent = String(countWordsPte(wi.value));
        };
      }
      return;
    }

    /* 6. Single & Multiple Choice (Reading or Listening) */
    var isMulti = item.type === 'reading_mcq_multiple' || item.type === 'listening_mcq_multiple';
    var options = Array.isArray(item.options) ? item.options : [];
    var selMulti = isMulti ? new Set(Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : []) : null;
    var selSingle = !isMulti && typeof _exam.currentAnswer === 'string' ? _exam.currentAnswer : '';

    var optsHtml = options.map(function (opt) {
      var oid = String(opt.id);
      var checked = isMulti ? selMulti.has(oid) : selSingle === oid;
      return '<label class="opt' + (checked ? ' selected' : '') + '">' +
        '<input type="' + (isMulti ? 'checkbox' : 'radio') + '" name="examMcqOpt" value="' + esc(oid) + '"' + (checked ? ' checked' : '') + disabledAttr + '/>' +
        '<span>' + esc(opt.text) + '</span>' +
      '</label>';
    }).join('');

    inner.innerHTML = lockBanner + '<div class="exam-box">' + taskHeading + audioHeader +
      (item.passage ? '<div class="passage-card" style="margin:12px 0 14px;">' + esc(item.passage) + '</div>' : '') +
      '<div class="opt-list">' + optsHtml + '</div>' +
    '</div>';
    updatePhasePillDom();
    bindExamAudioControls(ctx);

    inner.querySelectorAll('input[name="examMcqOpt"]').forEach(function (inp) {
      inp.onchange = function () {
        if (isMulti) {
          var arr = [];
          inner.querySelectorAll('input[name="examMcqOpt"]:checked').forEach(function (c) { arr.push(c.value); });
          _exam.currentAnswer = arr;
          inner.querySelectorAll('.opt').forEach(function (lbl) {
            var ch = lbl.querySelector('input');
            lbl.classList.toggle('selected', Boolean(ch && ch.checked));
          });
        } else {
          _exam.currentAnswer = inp.value;
          inner.querySelectorAll('.opt').forEach(function (lbl) {
            var ch = lbl.querySelector('input');
            lbl.classList.toggle('selected', Boolean(ch && ch.checked));
          });
        }
      };
    });
  }

  function wireRfibInPlaceDom(container, disabledAttr) {
    var activeBlankIdx = null;
    var dragWord = null;

    var patchDom = function () {
      var ans = Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : [];
      var usedSet = new Set(ans.filter(Boolean));
      container.querySelectorAll('.rfib-blank[data-blank-idx]').forEach(function (el) {
        var idx = Number(el.getAttribute('data-blank-idx'));
        var val = ans[idx] || '';
        el.textContent = val || ('Blank ' + (idx + 1));
        el.classList.toggle('filled', Boolean(val));
        el.classList.toggle('selected', activeBlankIdx === idx);
      });
      container.querySelectorAll('#rfibWordBank .word-chip').forEach(function (chip) {
        var w = chip.getAttribute('data-word');
        var used = usedSet.has(w);
        chip.classList.toggle('used', used);
        chip.disabled = Boolean(disabledAttr) || used;
        chip.setAttribute('draggable', Boolean(disabledAttr) || used ? 'false' : 'true');
      });
    };

    container.querySelectorAll('.rfib-blank[data-blank-idx]').forEach(function (blankBtn) {
      blankBtn.onclick = function () {
        if (_exam.timeLocked) return;
        var idx = Number(blankBtn.getAttribute('data-blank-idx'));
        if (!Array.isArray(_exam.currentAnswer)) _exam.currentAnswer = [];
        if (_exam.currentAnswer[idx]) {
          _exam.currentAnswer[idx] = '';
          activeBlankIdx = idx;
        } else {
          activeBlankIdx = activeBlankIdx === idx ? null : idx;
        }
        patchDom();
      };
      blankBtn.addEventListener('dragover', function (e) {
        if (_exam.timeLocked) return;
        e.preventDefault();
        blankBtn.classList.add('drop-hover');
      });
      blankBtn.addEventListener('dragleave', function () {
        blankBtn.classList.remove('drop-hover');
      });
      blankBtn.addEventListener('drop', function (e) {
        e.preventDefault();
        blankBtn.classList.remove('drop-hover');
        if (_exam.timeLocked || !dragWord) return;
        var idx = Number(blankBtn.getAttribute('data-blank-idx'));
        if (!Array.isArray(_exam.currentAnswer)) _exam.currentAnswer = [];
        _exam.currentAnswer[idx] = dragWord;
        activeBlankIdx = null;
        dragWord = null;
        patchDom();
      });
    });

    container.querySelectorAll('#rfibWordBank .word-chip').forEach(function (chip) {
      chip.addEventListener('dragstart', function () {
        dragWord = chip.getAttribute('data-word');
      });
      chip.onclick = function () {
        if (_exam.timeLocked) return;
        var w = chip.getAttribute('data-word');
        if (!Array.isArray(_exam.currentAnswer)) _exam.currentAnswer = [];
        var targetIdx = activeBlankIdx;
        if (targetIdx === null) {
          targetIdx = _exam.currentAnswer.findIndex(function (x) { return !x; });
        }
        if (targetIdx >= 0) {
          _exam.currentAnswer[targetIdx] = w;
          activeBlankIdx = _exam.currentAnswer.findIndex(function (x) { return !x; });
          if (activeBlankIdx < 0) activeBlankIdx = null;
          patchDom();
        }
      };
    });
  }

  function wireReorderInPlaceDom() {
    var list = document.getElementById('reorderListInPlace');
    if (!list || !_exam) return;
    var dragPid = null;

    var syncOrderDom = function () {
      var order = Array.isArray(_exam.currentAnswer) ? _exam.currentAnswer : [];
      var byPid = Object.create(null);
      Array.from(list.children).forEach(function (li) {
        byPid[li.getAttribute('data-pid')] = li;
      });
      order.forEach(function (pid, idx) {
        var li = byPid[pid];
        if (!li) return;
        list.appendChild(li);
        var pos = li.querySelector('.reorder-pos');
        if (pos) pos.textContent = String(idx + 1);
        var up = li.querySelector('[data-move="up"]');
        var dn = li.querySelector('[data-move="down"]');
        if (up) up.disabled = _exam.timeLocked || idx === 0;
        if (dn) dn.disabled = _exam.timeLocked || idx === order.length - 1;
      });
    };

    var moveByOffset = function (pid, delta) {
      if (_exam.timeLocked) return;
      var order = _exam.currentAnswer.slice();
      var from = order.indexOf(pid);
      var to = from + delta;
      if (from < 0 || to < 0 || to >= order.length) return;
      var tmp = order[from];
      order[from] = order[to];
      order[to] = tmp;
      _exam.currentAnswer = order;
      syncOrderDom();
    };

    Array.from(list.children).forEach(function (li) {
      var pid = li.getAttribute('data-pid');
      var up = li.querySelector('[data-move="up"]');
      var dn = li.querySelector('[data-move="down"]');
      if (up) up.onclick = function () { moveByOffset(pid, -1); };
      if (dn) dn.onclick = function () { moveByOffset(pid, 1); };

      li.addEventListener('dragstart', function () {
        if (_exam.timeLocked) return;
        dragPid = pid;
        li.classList.add('dragging');
      });
      li.addEventListener('dragend', function () {
        dragPid = null;
        li.classList.remove('dragging');
        Array.from(list.children).forEach(function (x) { x.classList.remove('drag-over'); });
      });
      li.addEventListener('dragover', function (e) {
        if (_exam.timeLocked || !dragPid || dragPid === pid) return;
        e.preventDefault();
        li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', function () { li.classList.remove('drag-over'); });
      li.addEventListener('drop', function (e) {
        e.preventDefault();
        li.classList.remove('drag-over');
        if (_exam.timeLocked || !dragPid || dragPid === pid) return;
        var order = _exam.currentAnswer.slice();
        var from = order.indexOf(dragPid);
        var to = order.indexOf(pid);
        if (from >= 0 && to >= 0) {
          order.splice(from, 1);
          order.splice(to, 0, dragPid);
          _exam.currentAnswer = order;
          syncOrderDom();
        }
      });
    });
  }

  function renderExamFooter(ctx) {
    var footer = document.getElementById('examFooter');
    if (!footer || !_exam) return;

    if (_exam.phase === 'mic_check') {
      footer.innerHTML =
        '<div class="exam-footer-left"><span class="card-sub" style="margin:0;">Ensure your sound works cleanly before starting.</span></div>' +
        '<div class="exam-footer-right">' +
          '<button type="button" class="btn btn-primary" id="btnBeginExamFromHwCheck">Begin Exam &rarr;</button>' +
        '</div>';
      var bBtn = document.getElementById('btnBeginExamFromHwCheck');
      if (bBtn) {
        bBtn.onclick = function () {
          var eng = root.SyfourAudioEngine;
          Promise.resolve()
            .then(function () { return eng ? eng.unlockAudio() : null; })
            .finally(function () {
              if (!_exam) return;
              if (_exam.micCheck.recording) {
                finishHwCheckRecording(ctx);
              }
              var st = getState(ctx);
              st.hardwareChecked = true;
              loadExamItem(_exam.currentIndex || 0, ctx);
            });
        };
      }
      return;
    }

    if (_exam.phase === 'transition') {
      footer.innerHTML =
        '<div class="exam-footer-left"><span class="chip chip-ok">Progress saved automatically</span></div>' +
        '<div class="exam-footer-right"></div>';
      return;
    }

    var items = _exam.blueprint.items || [];
    var isLast = _exam.currentIndex >= items.length - 1;
    var nextLabel = isLast ? 'Finish &amp; See Scorecard' : 'Submit &amp; Next &rarr;';

    /* Previous hidden/locked on scored parts matching Pearson PTE Academic forward-only exam flow */
    footer.innerHTML =
      '<div class="exam-footer-left">' +
        '<span class="chip chip-neutral" title="Like Pearson PTE Academic, completed answers move forward only.">Forward only</span>' +
      '</div>' +
      '<div class="exam-footer-right">' +
        '<button type="button" class="btn btn-primary" id="btnExamNext"' + (_exam.submitting ? ' disabled' : '') + '>' +
          (_exam.submitting
            ? '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>'
            : '<span>' + nextLabel + '</span>') +
        '</button>' +
      '</div>';

    var nxtBtn = document.getElementById('btnExamNext');
    if (nxtBtn) {
      nxtBtn.onclick = function () {
        withBusy(ctx, nxtBtn, function () { return submitCurrentExamItem(ctx); });
      };
    }
  }

  function setExamSavingUi(isSaving, ctx) {
    if (!_exam) return;
    var recBox = document.getElementById('examRecorder');
    var micBtn = document.getElementById('btnExamMicAction');
    var micIcon = recBox ? recBox.querySelector('.mic-fab-icon') : null;
    var recLabel = document.getElementById('examRecLabel');
    var recHint = recBox ? recBox.querySelector('.recorder-hint') : null;
    var phasePill = document.getElementById('examPhasePill');
    var nxtBtn = document.getElementById('btnExamNext');

    if (isSaving) {
      if (recBox) recBox.setAttribute('data-state', 'saving');
      if (micBtn) {
        micBtn.disabled = true;
        micBtn.setAttribute('aria-label', 'Saving recording');
      }
      if (micIcon) {
        micIcon.setAttribute('data-mode', 'spinner');
        micIcon.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      }
      if (recLabel) recLabel.textContent = 'Saving & scoring your recording…';
      if (recHint) recHint.textContent = 'Processing audio — moving to next question…';
      if (phasePill) {
        phasePill.className = 'phase-pill phase-prep';
        phasePill.textContent = 'Saving…';
      }
      if (nxtBtn) {
        nxtBtn.disabled = true;
        nxtBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>';
      }
      return;
    }

    var eng = root.SyfourAudioEngine;
    if ((_exam.phase === 'recording' || _exam.phase === 'recording_starting') && (!eng || !eng.isRecording || !eng.isRecording())) {
      _exam.phase = 'ready';
    }
    var items = _exam.blueprint.items || [];
    var entry = items[_exam.currentIndex];
    var maxSec = (entry && entry.spec && entry.spec.recordSeconds) || 40;
    var elapsed = Math.max(0, maxSec - (_exam.itemLeft || 0));
    var fallbackState = _exam.phase === 'recording' ? 'recording' : (_exam.phase === 'prep' ? 'prep' : 'idle');
    updateRecorderVisual(fallbackState, elapsed, maxSec);
    updatePhasePillDom();
    renderExamFooter(ctx);
  }

  function submitCurrentExamItem(ctx, preCapturedRec) {
    if (!_exam || _exam.submitting || _exam.closing) return Promise.resolve();
    var items = _exam.blueprint.items || [];
    var entry = items[_exam.currentIndex];
    if (!entry) return Promise.resolve();
    var item = entry.item;
    var spec = entry.spec;
    var st = getState(ctx);
    _exam.submitting = true;
    updateSilenceGuardBar(false, 0, 3000);
    setExamSavingUi(true, ctx);

    var eng = root.SyfourAudioEngine;
    var isSpeakingRec = spec.modality === 'speaking' || item.type === 'answer_short_question';

    var recPromise = Promise.resolve(null);
    if (isSpeakingRec) {
      if (preCapturedRec && preCapturedRec.base64) {
        recPromise = Promise.resolve(preCapturedRec);
      } else if (_exam.lastItemRec && _exam.lastItemRec.itemId === item.id && _exam.lastItemRec.rec && _exam.lastItemRec.rec.base64) {
        recPromise = Promise.resolve(_exam.lastItemRec.rec);
      } else if (eng) {
        recPromise = Promise.resolve()
          .then(function () {
            if (eng.isRecording && eng.isRecording()) return eng.stopRecording('next');
            if (typeof eng.whenRecordingSettled === 'function') return eng.whenRecordingSettled();
            return null;
          })
          .catch(function () { return null; });
      }
    }

    return recPromise.then(function (rec) {
      if (!_exam || _exam.closing) return;
      if (isSpeakingRec && (_exam.phase === 'recording' || _exam.phase === 'recording_starting')) {
        _exam.phase = 'ready';
      }
      var typed = typeof _exam.currentAnswer === 'string' ? _exam.currentAnswer.trim() : _exam.currentAnswer;
      var nextIdx = Math.min(_exam.currentIndex + 1, items.length);

      if (rec && rec.audioUrl) {
        _localExamRecordings[_exam.examId + ':' + item.id] = {
          url: rec.audioUrl,
          recordingId: rec.recordingId || null
        };
      }
      if (rec && rec.base64) {
        _exam.lastItemRec = { itemId: item.id, rec: rec };
      }

      var latencyMs = _exam.itemShownAtMs ? Math.max(0, Date.now() - _exam.itemShownAtMs) : 0;
      var attemptId = _exam.attemptId || makeAttemptId('exam_' + _exam.examId + '_' + item.id);
      var payload = {
        learnerId: st.learnerId || 'student',
        itemId: item.id,
        response: typed,
        responseMode: rec && rec.base64 ? 'audio' : 'typed',
        nextIndex: nextIdx,
        readingRemainingSec: _exam.readingLeft,
        listeningRemainingSec: _exam.listeningLeft,
        latencyMs: latencyMs,
        attemptId: attemptId
      };
      if (typeof _exam.itemConfidence === 'number' && isFinite(_exam.itemConfidence)) {
        payload.confidence = _exam.itemConfidence;
      }
      if (rec && rec.base64) {
        payload.audioBase64 = rec.base64;
        payload.mimeType = rec.mimeType || 'audio/webm';
        payload.audioMimeType = rec.mimeType || 'audio/webm';
        payload.durationSeconds = rec.durationSec || 1;
        payload.durationMs = Math.round((rec.durationSec || 1) * 1000);
        payload.spokenDurationMs = Math.round((rec.spokenDurationSec || 0) * 1000);
        if (rec.wordTimestamps) payload.wordTimestamps = rec.wordTimestamps;
        if (rec.acousticMetrics) payload.acousticMetrics = rec.acousticMetrics;
      }

      _exam.pendingRetry = { payload: payload, itemId: item.id, rec: rec };
      return executeSubmissionPayload(payload, ctx);
    }).catch(function (err) {
      if (_exam) {
        _exam.submitting = false;
        setExamSavingUi(false, ctx);
      }
      toast(ctx, (err && err.message) || 'Could not submit response.', 'err');
    });
  }

  function executeSubmissionPayload(payload, ctx) {
    if (!_exam || _exam.closing) return Promise.resolve();
    _exam.submitting = true;
    return api(ctx, '/api/exam/' + encodeURIComponent(_exam.examId) + '/submit', {
      method: 'POST',
      body: payload
    }).then(function (res) {
      if (!_exam || _exam.closing) return;
      _exam.pendingRetry = null;
      _exam.lastItemRec = null;
      _exam.submitting = false;
      if (res && res.evaluation) _exam.evaluations[payload.itemId] = res.evaluation;
      if (res && res.rootIntelligence && ctx && ctx.state && ctx.state.dashboard) {
        ctx.state.dashboard.rootIntelligence = res.rootIntelligence;
      }
      _exam.rawResponses[payload.itemId] = payload.response;

      var items = _exam.blueprint.items || [];
      if (_exam.currentIndex + 1 >= items.length) {
        return finishExam(ctx);
      }
      loadExamItem(_exam.currentIndex + 1, ctx);
    }).catch(function (err) {
      if (!_exam || _exam.closing) return;
      _exam.submitting = false;
      var retryable = err.status === 503 || (err.data && err.data.retryable === true);
      if (retryable && _exam.pendingRetry) {
        renderExamStage(ctx);
        renderExamFooter(ctx);
        toast(ctx, 'Speech engine is busy — tap Retry submission to keep your audio marks.', 'err');
        return;
      }
      _exam.pendingRetry = null;
      setExamSavingUi(false, ctx);
      toast(ctx, err.message || 'Submission failed — please retry.', 'err');
    });
  }

  function finishExam(ctx) {
    if (!_exam || _exam.closing) return Promise.resolve();
    _exam.phase = 'scoring';
    _exam.paused = true;
    clearExamTimers();
    stopExamAudioAndMic();

    var inner = document.getElementById('examStageInner');
    if (inner) {
      inner.innerHTML =
        '<div class="scoring-overlay">' +
          '<div class="spinner spinner-lg" aria-hidden="true"></div>' +
          '<h2 class="task-title">Scoring Your Exam...</h2>' +
          '<p class="card-sub">Calculating your 10–90 skill scores, sub-skills, and detailed feedback.</p>' +
        '</div>';
    }
    var st = getState(ctx);
    return api(ctx, '/api/exam/' + encodeURIComponent(_exam.examId) + '/finish', {
      method: 'POST',
      body: { learnerId: st.learnerId || 'student' }
    }).then(function (reportData) {
      _reportCache[reportData.examId] = reportData;
      st.latestReport = reportData;
      st.latestExamBlueprint = _exam ? _exam.blueprint : null;
      st.selectedReportExamId = reportData.examId;
      st.progressTab = 'reports';
      closeExamOverlay();
      telEmit('exam_finished', { examId: reportData.examId, overall: reportData.report && reportData.report.overallScore });
      if (ctx && typeof ctx.loadDashboard === 'function') {
        return ctx.loadDashboard().then(function () {
          if (typeof ctx.navigate === 'function') ctx.navigate('progress');
        });
      }
      if (ctx && typeof ctx.navigate === 'function') ctx.navigate('progress');
    }).catch(function (err) {
      toast(ctx, err.message || 'Could not finalize exam.', 'err');
      closeExamOverlay();
    });
  }

  /* ------------------------------------------------------------------------
   * PART 3: REDESIGNED 3-TAB PROGRESS HUB (Overview · Mock Reports · Mistake Bank)
   * ------------------------------------------------------------------------ */
  function renderProgress(container, ctx) {
    if (!container) return;
    _runnerCtx = ctx || _runnerCtx;
    var st = getState(ctx);
    var d = st.dashboard || {};
    var tab = st.progressTab || 'overview';
    var dueCount = Number(d.dueMistakesCount != null ? d.dueMistakesCount : ((d.mistakes || []).filter(function (m) { return !m.resolved; }).length));

    var tabsHtml =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Progress &amp; Mastery</h1>' +
          '<p class="page-sub">Track continuous readiness, inspect official-style scorecards, and clear recurring mistakes.</p>' +
        '</div>' +
      '</div>' +
      '<div class="progress-tabs" role="tablist" aria-label="Progress sections">' +
        '<button type="button" role="tab" class="progress-tab' + (tab === 'overview' ? ' active' : '') + '" data-prog-tab="overview" aria-selected="' + (tab === 'overview') + '">Overview</button>' +
        '<button type="button" role="tab" class="progress-tab' + (tab === 'reports' ? ' active' : '') + '" data-prog-tab="reports" aria-selected="' + (tab === 'reports') + '">Mock Reports</button>' +
        '<button type="button" role="tab" class="progress-tab' + (tab === 'mistakes' ? ' active' : '') + '" data-prog-tab="mistakes" aria-selected="' + (tab === 'mistakes') + '">Mistake Bank' + (dueCount > 0 ? '<span class="progress-tab-count">' + dueCount + '</span>' : '') + '</button>' +
      '</div>' +
      '<div id="progressTabBody"></div>';

    container.innerHTML = tabsHtml;
    container.querySelectorAll('[data-prog-tab]').forEach(function (btn) {
      btn.onclick = function () {
        st.progressTab = btn.getAttribute('data-prog-tab') || 'overview';
        renderProgress(container, ctx);
      };
    });

    var body = document.getElementById('progressTabBody');
    if (tab === 'reports') return renderMockReportsTab(body, ctx);
    if (tab === 'mistakes') return renderMistakeBankTab(body, ctx);
    return renderOverviewTab(body, ctx);
  }

  function fmtCalibrationReading(reading) {
    var r = String(reading || 'unknown').toLowerCase();
    if (r === 'over_confident') return 'Over-confident';
    if (r === 'under_confident') return 'Under-confident';
    if (r === 'calibrated') return 'Well-calibrated';
    if (r === 'mixed') return 'Mixed';
    return 'Calibrating';
  }

  function resolveStandingBadge(sk) {
    if (sk.isHeld || sk.standing === 'held') return { cls: 'is-held', label: 'Solid (7d Held)' };
    if (sk.standing === 'on_track') return { cls: 'is-ontrack', label: 'On Track' };
    if (sk.standing === 'unsteady' || sk.status === 'needs_another_look') return { cls: 'is-unsteady', label: 'Unsteady' };
    if (sk.standing === 'to_check' || sk.status === 'learned') return { cls: 'is-tocheck', label: 'To Check' };
    if (sk.status === 'learning' || sk.status === 'practised' || Number(sk.attempts || 0) > 0) {
      return { cls: 'is-learning', label: 'Learning' };
    }
    return { cls: 'is-new', label: 'New' };
  }

  function buildRootIntelligenceSectionHtml(d, ctx) {
    var ri = d && d.rootIntelligence && typeof d.rootIntelligence === 'object' ? d.rootIntelligence : null;
    if (!ri || !Array.isArray(ri.skills) || ri.skills.length === 0) return '';

    var skills = ri.skills;
    var totalSkills = Number(ri.totalSkills || skills.length || 10);
    var heldCount = Number(ri.heldCount || 0);
    var learnedCount = Number(ri.learnedCount || 0);
    var cal = ri.calibration && typeof ri.calibration === 'object' ? ri.calibration : null;
    var calPillHtml = '';
    if (cal && Number(cal.n || 0) > 0) {
      var gapPct = Math.round((Number(cal.gap) || 0) * 100);
      var gapText = (gapPct >= 0 ? '+' : '') + gapPct + '% gap';
      var calReadingCls = cal.reading === 'calibrated' ? 'chip-ok' : (cal.reading === 'over_confident' ? 'chip-warn' : 'chip-blue');
      calPillHtml =
        '<span class="chip ' + calReadingCls + '" data-cal-reading="' + esc(cal.reading || 'unknown') + '" title="Calibration reading: ' + esc(cal.reading || 'unknown') + '">' +
          icon('target') +
          '<span>Calibration: ' + esc(fmtCalibrationReading(cal.reading)) + ' &middot; ' + esc(gapText) + ' (' + esc(String(cal.n)) + ')</span>' +
        '</span>';
    }

    /* High-Confidence Trap Slips Banner */
    var confidentErrors = Array.isArray(ri.confidentErrors) ? ri.confidentErrors : [];
    var trapBannerHtml = '';
    if (confidentErrors.length > 0) {
      var seenTrapNodes = Object.create(null);
      var trapList = [];
      confidentErrors.forEach(function (ce) {
        if (!ce || !ce.node) return;
        var pct = Math.round(Math.max(0, Math.min(1, Number(ce.confidence || 0.75))) * 100);
        if (!seenTrapNodes[ce.node]) {
          seenTrapNodes[ce.node] = { node: ce.node, pct: pct };
          trapList.push(seenTrapNodes[ce.node]);
        } else if (pct > seenTrapNodes[ce.node].pct) {
          seenTrapNodes[ce.node].pct = pct;
        }
      });
      if (trapList.length > 0) {
        var trapChipsHtml = trapList.map(function (t) {
          var nodeTitle = ROOT_NODE_TITLES[t.node] || t.node;
          var sess = resolveLearnSessionForNode(t.node);
          return '<button type="button" class="pte-core-trick-btn" data-core-trick-session="' + esc(sess) + '">' +
            icon('zap') +
            '<span>' + esc(nodeTitle) + ' (' + esc(String(t.pct)) + '% sure) &middot; 2-min Core Trick</span>' +
          '</button>';
        }).join('');
        trapBannerHtml =
          '<div class="pte-trap-callout" role="status">' +
            '<div class="pte-trap-head">' +
              '<span class="chip chip-warn">' + icon('alert') + '<span>High-Confidence Trap Slips</span></span>' +
              '<span class="pte-trap-count">' + esc(plural(confidentErrors.length, 'slip')) + ' (&ge; 75% sure)</span>' +
            '</div>' +
            '<p class="pte-trap-desc">These items felt right at submission&mdash;take a quick Core Trick + delayed check tomorrow to clear the trap permanently.</p>' +
            '<div class="pte-trap-actions">' + trapChipsHtml + '</div>' +
          '</div>';
      }
    }

    /* Actionable Coaching Chips for Engagement Signals & Confusions */
    var signals = Array.isArray(ri.engagementSignals) ? ri.engagementSignals : [];
    var confusions = Array.isArray(ri.confusions) ? ri.confusions : [];
    var coachChips = [];
    signals.forEach(function (sig) {
      if (!sig || !sig.signal) return;
      var nTitle = sig.node ? (ROOT_NODE_TITLES[sig.node] || sig.node) : '';
      var prefix = nTitle ? nTitle + ': ' : '';
      var sess = sig.node ? resolveLearnSessionForNode(sig.node) : 'read-aloud';
      if (sig.signal === 'very_fast') {
        coachChips.push('<span class="chip chip-warn pte-wrap-chip" data-signal-chip="very_fast">' + icon('clock') + '<span>' + esc(prefix) + 'Slow down on rapid guesses</span></span>');
      } else if (sig.signal === 'wheel_spinning') {
        coachChips.push('<button type="button" class="chip chip-flame pte-coach-chip-btn pte-wrap-chip" data-core-trick-session="' + esc(sess) + '">' + icon('zap') + '<span>' + esc(prefix) + 'Switch to 2-min Core Trick</span></button>');
      } else if (sig.signal === 'many_hints') {
        coachChips.push('<span class="chip chip-blue pte-wrap-chip" data-signal-chip="many_hints">' + icon('help') + '<span>' + esc(prefix) + 'Try an unaided check next</span></span>');
      } else if (sig.signal === 'lapsing') {
        coachChips.push('<button type="button" class="chip chip-violet pte-coach-chip-btn pte-wrap-chip" data-core-trick-session="' + esc(sess) + '">' + icon('refresh') + '<span>' + esc(prefix) + 'Quick refresh due</span></button>');
      }
    });
    confusions.forEach(function (conf) {
      if (!conf || !Array.isArray(conf.pair) || conf.pair.length < 2) return;
      var aTitle = ROOT_NODE_TITLES[conf.pair[0]] || conf.pair[0];
      var bTitle = ROOT_NODE_TITLES[conf.pair[1]] || conf.pair[1];
      var sess = resolveLearnSessionForNode(conf.pair[0]);
      coachChips.push(
        '<button type="button" class="chip chip-violet pte-coach-chip-btn pte-wrap-chip" data-core-trick-session="' + esc(sess) + '">' +
          icon('layers') +
          '<span>Review confused pair: ' + esc(aTitle) + ' vs ' + esc(bTitle) + '</span>' +
        '</button>'
      );
    });
    var coachingRowHtml = coachChips.length
      ? '<div class="pte-coaching-row" aria-label="Coaching suggestions">' + coachChips.join('') + '</div>'
      : '';

    /* 10 Core Skill Cards */
    var cardsHtml = skills.map(function (sk) {
      var stBadge = resolveStandingBadge(sk);
      var enTitle = sk.englishTitle || sk.title || ROOT_NODE_TITLES[sk.node] || sk.node;
      var neTitle = sk.nepaliTitle || '';
      var masteryPct = Math.round(Math.max(0, Math.min(1, Number(sk.mastery || 0))) * 100);
      var recallPct = Math.round(Math.max(0, Math.min(1, Number(sk.recallNow || 0))) * 100);
      var sessionTarget = resolveLearnSessionForNode(sk.node);

      var proofMetaHtml = '';
      var hp = sk.heldProgress;
      var missing = Array.isArray(sk.missingProofs) ? sk.missingProofs : [];
      if (hp && (sk.status === 'learned' || sk.isHeld || Number(hp.have || 0) > 0)) {
        proofMetaHtml += '<span class="chip ' + (sk.isHeld ? 'chip-ok' : 'chip-blue') + '">Held checks: ' + esc(String(hp.have || 0)) + ' / ' + esc(String(hp.need || 3)) + '</span>';
      }
      if (!sk.isHeld && missing.length > 0) {
        missing.forEach(function (mp) {
          var label = String(mp || '').toLowerCase() === 'resist' ? 'Resist' : (String(mp || '').toLowerCase() === 'apply' ? 'Apply' : String(mp));
          proofMetaHtml += '<span class="chip chip-neutral">Needs ' + esc(label) + '</span>';
        });
      }

      var traps = Array.isArray(sk.openMisconceptions) ? sk.openMisconceptions : [];
      var trapsHtml = traps.length
        ? '<div class="pte-solid-traps">' + traps.map(function (mId) {
            return '<span class="chip chip-err">' + icon('alert') + '<span>' + esc(fmtMisconceptionLabel(mId)) + '</span></span>';
          }).join('') + '</div>'
        : '';

      return '<article class="pte-solid-card ' + stBadge.cls + '" data-skill-node="' + esc(sk.node) + '">' +
        '<div class="pte-solid-card-top">' +
          '<div class="pte-solid-titles">' +
            '<h3 class="pte-solid-en">' + esc(enTitle) + '</h3>' +
            (neTitle ? '<div class="pte-solid-ne">' + esc(neTitle) + '</div>' : '') +
          '</div>' +
          '<span class="pte-stand-pill ' + stBadge.cls + '">' + esc(stBadge.label) + '</span>' +
        '</div>' +

        '<div class="pte-solid-bars">' +
          '<div class="pte-solid-metric">' +
            '<div class="pte-solid-metric-head"><span>Mastery</span><strong>' + masteryPct + '%</strong></div>' +
            '<div class="pte-solid-bar" role="progressbar" aria-label="Mastery" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + masteryPct + '"><div class="pte-solid-bar-fill is-mastery" style="width:' + masteryPct + '%;"></div></div>' +
          '</div>' +
          '<div class="pte-solid-metric">' +
            '<div class="pte-solid-metric-head"><span>Live Recall</span><strong>' + recallPct + '%</strong></div>' +
            '<div class="pte-solid-bar" role="progressbar" aria-label="Live recall" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + recallPct + '"><div class="pte-solid-bar-fill is-recall" style="width:' + recallPct + '%;"></div></div>' +
          '</div>' +
        '</div>' +

        (proofMetaHtml ? '<div class="pte-solid-proofs">' + proofMetaHtml + '</div>' : '') +
        trapsHtml +

        '<div class="pte-solid-card-foot">' +
          '<span class="pte-solid-attempts">' + esc(plural(sk.attempts || 0, 'check')) + (sk.dueNow ? ' &middot; Due now' : '') + '</span>' +
          '<button type="button" class="btn btn-soft btn-sm pte-core-trick-btn" data-core-trick-session="' + esc(sessionTarget) + '">' +
            icon('zap') +
            '<span>2-min Core Trick</span>' +
          '</button>' +
        '</div>' +
      '</article>';
    }).join('');

    return '<section class="card pte-solid-section" aria-label="10 Core PTE Skills — Learned vs. Solid">' +
      '<div class="card-head-row" style="margin-bottom:12px;">' +
        '<div>' +
          '<span class="eyebrow">Root Learning Intelligence &middot; 7-Day Verification</span>' +
          '<h2 class="card-title">10 Core PTE Skills &mdash; Learned vs. Solid (7-Day Held)</h2>' +
          '<p class="card-sub">Learned marks initial mastery; Solid confirms recall &amp; trap resistance held at least 7 days later.</p>' +
        '</div>' +
        '<div class="pte-solid-kpis">' +
          '<span class="chip chip-ok">Solid (7d Held): <strong>' + esc(String(heldCount)) + ' / ' + esc(String(totalSkills)) + '</strong></span>' +
          '<span class="chip chip-blue">Learned: <strong>' + esc(String(learnedCount)) + ' / ' + esc(String(totalSkills)) + '</strong></span>' +
          calPillHtml +
        '</div>' +
      '</div>' +
      trapBannerHtml +
      coachingRowHtml +
      '<div class="pte-solid-grid">' + cardsHtml + '</div>' +
    '</section>';
  }

  function wireRootIntelligenceEvents(container, ctx) {
    if (!container) return;
    container.querySelectorAll('[data-core-trick-session]').forEach(function (btn) {
      btn.onclick = function () {
        var sess = btn.getAttribute('data-core-trick-session');
        openCoreTrickSession(sess, ctx);
      };
    });
  }

  /* ---- Tab 1: Overview ---- */
  function renderOverviewTab(container, ctx) {
    var st = getState(ctx);
    var d = st.dashboard || {};
    var cr = d.readiness || null;
    var history = Array.isArray(d.history) ? d.history : [];
    var realMocks = history.filter(isRealMockEntry);
    var practicedCount = Number(d.uniqueItemsPracticed || 0);
    var hasPractice = Boolean((cr && cr.hasPracticeSignals) || practicedCount > 0);
    var target = getActiveTarget(ctx);
    var rootIntelHtml = buildRootIntelligenceSectionHtml(d, ctx);

    /* Single unified motivating empty state when 0 practice & 0 mocks */
    if (!realMocks.length && !hasPractice && !st.latestReport) {
      var emptyCardHtml =
        '<div class="card empty-state">' +
          icon('sparkles') +
          '<h3>Your progress roadmap unlocks after one quick session</h3>' +
          '<p>Take a 25-minute Express Mock or complete a 5-minute Learn drill to see your live 10–90 trajectory, priority bottlenecks, and 6 sub-skills.</p>' +
          '<div class="empty-state-actions">' +
            '<button type="button" class="btn btn-primary" id="btnProgEmptyExpress">' + icon('zap') + '<span>Take 25-min Express Mock</span></button>' +
            '<button type="button" class="btn btn-secondary" id="btnProgEmptyLearn">' + icon('book') + '<span>Try a 5-min Practice Drill</span></button>' +
          '</div>' +
        '</div>';
      container.innerHTML = rootIntelHtml
        ? ('<div class="stack">' + rootIntelHtml + emptyCardHtml + '</div>')
        : emptyCardHtml;
      wireRootIntelligenceEvents(container, ctx);
      var e1 = document.getElementById('btnProgEmptyExpress');
      if (e1) e1.onclick = function () { withBusy(ctx, e1, function () { return launchExam({ mode: 'quick_express_mock', includePersonalIntro: false }, ctx); }); };
      var e2 = document.getElementById('btnProgEmptyLearn');
      if (e2) e2.onclick = function () { goToLearnSession(ctx, 'read_aloud'); };
      return;
    }

    /* Trajectory chart points: ONLY real mocks + daily readiness snapshots (never 1-item drills as Mock 1!) */
    var skillFilter = st.progressSkillFilter || 'overall';
    var skillFloor = skillFilter === 'overall'
      ? Number(target.minOverall || target.band || 65)
      : Number((target.skillFloors && target.skillFloors[skillFilter]) || target.band || 65);

    var snapshots = Array.isArray(d.readinessSnapshots) ? d.readinessSnapshots : (cr && Array.isArray(cr.snapshots) ? cr.snapshots : []);
    var points = [];
    snapshots.forEach(function (snap) {
      var val = skillFilter === 'overall' ? snap.overallScore : (snap.communicativeSkills && snap.communicativeSkills[skillFilter]);
      if (typeof val === 'number' && val > 0) {
        points.push({ kind: 'snapshot', label: fmtShortDate(snap.snapshotDate || snap.at), score: val });
      }
    });
    realMocks.forEach(function (h, idx) {
      var val = skillFilter === 'overall' ? h.overallScore : (h.communicative && h.communicative[skillFilter]);
      if (typeof val === 'number' && val > 0) {
        points.push({ kind: 'mock', label: examModeBadgeLabel(h.mode, h.title) + ' #' + (idx + 1), date: fmtShortDate(h.completedAt), score: val });
      }
    });
    /* If practice signals exist today with no snapshots yet, add today's live readiness dot */
    if (!points.length && hasPractice) {
      var curComm = (cr && cr.communicativeSkills) || d.communicativeSkills || {};
      var curScore = skillFilter === 'overall' ? (cr ? cr.overallScore : d.overallScore) : (curComm[skillFilter] && curComm[skillFilter].score);
      if (typeof curScore === 'number' && curScore > 0) {
        points.push({ kind: 'snapshot', label: 'Today (Practice)', score: curScore });
      }
    }

    var filterPillsHtml = [
      { id: 'overall', label: 'Overall' },
      { id: 'speaking', label: 'Speaking' },
      { id: 'writing', label: 'Writing' },
      { id: 'reading', label: 'Reading' },
      { id: 'listening', label: 'Listening' }
    ].map(function (f) {
      return '<button type="button" class="seg-btn' + (skillFilter === f.id ? ' active' : '') + '" data-traj-skill="' + f.id + '">' + esc(f.label) + '</button>';
    }).join('');

    var chartSvgHtml = buildTrajectorySvg(points, skillFloor);

    /* Top Strengths & Priority Bottlenecks */
    var strengths = (st.latestReport && st.latestReport.report && st.latestReport.report.strengths) || (cr && cr.strengths) || [];
    var weakSpots = (st.latestReport && st.latestReport.report && st.latestReport.report.weakSpots) || (cr && cr.weakSpots) || [];
    if (!strengths.length || !weakSpots.length) {
      var derived = deriveStrengthsAndWeakSpots(d, target);
      if (!strengths.length) strengths = derived.strengths;
      if (!weakSpots.length) weakSpots = derived.weakSpots;
    }

    var strengthsHtml = strengths.length
      ? strengths.slice(0, 3).map(function (s) {
          var ratioPct = typeof s.ratio === 'number' ? Math.round(s.ratio * 100) + '%' : (s.score ? s.score + ' / 90' : 'Strong');
          return '<li style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--emerald-line);">' +
            '<div><strong>' + esc(s.title || s.label || readableTaskName(s.type || '')) + '</strong><div class="card-sub" style="margin:0;">' + esc(s.note || s.reason || 'Above your target pace') + '</div></div>' +
            '<span class="chip chip-ok">' + esc(ratioPct) + '</span>' +
          '</li>';
        }).join('')
      : '<p class="card-sub">Complete a mock or practice drill to surface your highest-scoring tasks.</p>';

    var weakHtml = weakSpots.length
      ? weakSpots.slice(0, 3).map(function (w) {
          var focusKey = w.type || w.recommendedStudio || w.skill || 'read_aloud';
          return '<li style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--coral-line);">' +
            '<div style="min-width:0;flex:1;"><strong>' + esc(w.title || w.label || readableTaskName(w.type || '')) + '</strong><div class="card-sub" style="margin:0;">' + esc(w.note || w.reason || 'High leverage for fast score gain') + '</div></div>' +
            '<button type="button" class="btn btn-soft btn-sm" data-fix-learn="' + esc(focusKey) + '">Fix in Practice &rarr;</button>' +
          '</li>';
        }).join('')
      : '<p class="card-sub">No priority gaps right now — keep maintaining momentum!</p>';

    /* 6 Enabling Sub-skills: highlight ALL sub-skills below target! */
    var enabling = (st.latestReport && st.latestReport.report && st.latestReport.report.enablingSkills) || (cr && cr.enablingSkills) || d.enablingSkills || {};
    var subTarget = Number(target.band || 65);
    var enablingHtml = SUBSKILL_LABELS.map(function (meta) {
      var entry = enabling[meta.key];
      var sc = entry && typeof entry.score === 'number' ? Math.round(entry.score) : (typeof entry === 'number' ? Math.round(entry) : null);
      var pct = sc !== null ? Math.max(8, Math.min(100, Math.round((sc / 90) * 100))) : 0;
      var below = sc !== null && sc < subTarget;
      var gap = below ? (subTarget - sc) : 0;
      return '<div class="enabling-row">' +
        '<div class="enabling-head' + (below ? ' low' : '') + '">' +
          '<span>' + esc(meta.label) + '</span>' +
          '<span style="display:inline-flex;align-items:center;gap:6px;">' +
            (below ? '<span class="chip chip-warn" style="padding:1px 7px;font-size:11px;">-' + gap + ' vs ' + subTarget + '</span>' : '') +
            '<strong>' + (sc !== null ? sc + ' / 90' : '—') + '</strong>' +
          '</span>' +
        '</div>' +
        '<div class="skill-track" style="height:8px;">' +
          '<div class="skill-fill ' + (sc === null ? '' : (below ? 'bar-low' : 'emerald')) + '" style="width:' + pct + '%;"></div>' +
          '<div class="skill-floor-tick" style="left:' + Math.round((subTarget / 90) * 100) + '%;" title="Target ' + subTarget + '"></div>' +
        '</div>' +
        '<span class="card-sub" style="margin:0;font-size:12px;">' + esc(meta.desc) + '</span>' +
      '</div>';
    }).join('');

    container.innerHTML =
      '<div class="stack">' +
        rootIntelHtml +
        '<section class="card trajectory-card">' +
          '<div class="card-head-row" style="margin-bottom:12px;">' +
            '<div>' +
              '<span class="eyebrow">Continuous Multi-Signal Readiness</span>' +
              '<h2 class="card-title">Score Trajectory (10–90)</h2>' +
            '</div>' +
            '<div class="segmented" role="group" aria-label="Filter trajectory by skill">' + filterPillsHtml + '</div>' +
          '</div>' +
          '<div class="trajectory-svg-wrap">' + chartSvgHtml + '</div>' +
          '<div class="trajectory-legend">' +
            '<span class="chip chip-blue">Solid dots: Mock Exams &amp; Sprints</span>' +
            '<span class="chip chip-violet">Ringed dots: Daily Readiness</span>' +
            '<span class="chip chip-ok">Dashed line: Your Target (' + esc(String(skillFloor)) + ')</span>' +
          '</div>' +
        '</section>' +

        '<section class="strengths-weaknesses-grid">' +
          '<article class="card strengths-card">' +
            '<div class="card-head-row" style="margin-bottom:8px;">' +
              '<h2 class="card-title" style="color:var(--emerald-ink);">Top Strengths</h2>' +
              '<span class="chip chip-ok">' + icon('check') + '<span>Scoring well</span></span>' +
            '</div>' +
            '<ul style="list-style:none;margin:0;padding:0;">' + strengthsHtml + '</ul>' +
          '</article>' +
          '<article class="card weaknesses-card">' +
            '<div class="card-head-row" style="margin-bottom:8px;">' +
              '<h2 class="card-title" style="color:var(--coral-ink);">Priority Bottlenecks</h2>' +
              '<span class="chip chip-err">' + icon('target') + '<span>Fastest gains</span></span>' +
            '</div>' +
            '<ul style="list-style:none;margin:0;padding:0;">' + weakHtml + '</ul>' +
          '</article>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head-row" style="margin-bottom:16px;">' +
            '<div>' +
              '<h2 class="card-title">6 Enabling Sub-skills</h2>' +
              '<p class="card-sub">Every sub-skill under your target (' + esc(String(subTarget)) + ') is flagged in amber so nothing hides.</p>' +
            '</div>' +
            '<button type="button" class="guide-trigger-link" id="btnWhatSubskills">' + icon('help') + '<span>What are sub-skills?</span></button>' +
          '</div>' +
          '<div class="enabling-grid">' + enablingHtml + '</div>' +
        '</section>' +
      '</div>';

    wireRootIntelligenceEvents(container, ctx);
    container.querySelectorAll('[data-traj-skill]').forEach(function (b) {
      b.onclick = function () {
        st.progressSkillFilter = b.getAttribute('data-traj-skill') || 'overall';
        renderOverviewTab(container, ctx);
      };
    });
    container.querySelectorAll('[data-fix-learn]').forEach(function (b) {
      b.onclick = function () { goToLearnSession(ctx, b.getAttribute('data-fix-learn')); };
    });
    var subBtn = document.getElementById('btnWhatSubskills');
    if (subBtn) subBtn.onclick = function () { openKnowledgeGuide(ctx, 'sub-skills'); };
  }

  function buildTrajectorySvg(points, targetFloor) {
    var w = 640, h = 215, padL = 42, padR = 24, padT = 18, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var yMin = 10, yMax = 90;
    var yFor = function (score) {
      var clamped = Math.max(yMin, Math.min(yMax, Number(score) || yMin));
      return padT + plotH - ((clamped - yMin) / (yMax - yMin)) * plotH;
    };

    var ticks = [30, 50, 70, 90].map(function (t) {
      var y = yFor(t).toFixed(1);
      return '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="#e2e8f0" stroke-width="1"/>' +
        '<text x="' + (padL - 8) + '" y="' + (Number(y) + 4) + '" text-anchor="end" font-size="11" font-weight="700" fill="#64748b">' + t + '</text>';
    }).join('');

    var tY = yFor(targetFloor).toFixed(1);
    var targetLine = '<line x1="' + padL + '" y1="' + tY + '" x2="' + (w - padR) + '" y2="' + tY + '" stroke="#059669" stroke-width="2" stroke-dasharray="6 4"/>' +
      '<rect x="' + (w - padR - 86) + '" y="' + (Number(tY) - 18) + '" width="86" height="17" rx="6" fill="#ecfdf5" stroke="#a7f3d0"/>' +
      '<text x="' + (w - padR - 43) + '" y="' + (Number(tY) - 6) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="#065f46">Target: ' + targetFloor + '</text>';

    if (!points.length) {
      return '<svg class="trajectory-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Score trajectory chart">' +
        ticks + targetLine +
        '<text x="' + (w / 2) + '" y="' + (h / 2 + 8) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#64748b">No completed scores for this skill yet</text>' +
      '</svg>';
    }

    var coords = points.map(function (pt, idx) {
      var x = points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
      var y = yFor(pt.score);
      return { x: x, y: y, pt: pt };
    });

    var linePts = coords.map(function (c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
    var polyHtml = coords.length > 1
      ? '<polyline fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' + linePts + '"/>'
      : '';

    var dotsHtml = coords.map(function (c) {
      var isMock = c.pt.kind === 'mock';
      var fill = isMock ? '#2563eb' : '#ffffff';
      var stroke = isMock ? '#ffffff' : '#7c3aed';
      return '<g>' +
        '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="6" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5"><title>' + esc(c.pt.label + ': ' + c.pt.score) + '</title></circle>' +
        '<text x="' + c.x.toFixed(1) + '" y="' + Math.max(14, c.y - 11).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">' + c.pt.score + '</text>' +
        '<text x="' + c.x.toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle" font-size="10.5" fill="#64748b">' + esc(c.pt.label.slice(0, 12)) + '</text>' +
      '</g>';
    }).join('');

    return '<svg class="trajectory-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Score trajectory chart">' +
      ticks + targetLine + polyHtml + dotsHtml +
    '</svg>';
  }

  function deriveStrengthsAndWeakSpots(d, target) {
    var comm = d.communicativeSkills || {};
    var entries = ['speaking', 'writing', 'reading', 'listening'].map(function (k) {
      var sc = comm[k] && typeof comm[k].score === 'number' ? comm[k].score : null;
      var floor = (target.skillFloors && target.skillFloors[k]) || target.band || 65;
      return { skill: k, title: k.charAt(0).toUpperCase() + k.slice(1), score: sc, diff: sc === null ? -999 : sc - floor };
    }).filter(function (x) { return x.score !== null; });
    entries.sort(function (a, b) { return b.diff - a.diff; });
    var strengths = entries.filter(function (x) { return x.diff >= 0; }).map(function (x) {
      return { title: x.title, score: x.score, note: '+' + x.diff + ' above target floor' };
    });
    var weakSpots = entries.filter(function (x) { return x.diff < 0; }).reverse().map(function (x) {
      return { skill: x.skill, type: x.skill, title: x.title, note: Math.abs(x.diff) + ' pts below your goal (' + x.score + ' vs ' + ((target.skillFloors && target.skillFloors[x.skill]) || target.band) + ')' };
    });
    return { strengths: strengths, weakSpots: weakSpots };
  }

  /* ---- Tab 2: Mock Reports ---- */
  function renderMockReportsTab(container, ctx) {
    var st = getState(ctx);
    var d = st.dashboard || {};
    var realMocks = (d.history || []).filter(isRealMockEntry).slice().reverse();

    if (!realMocks.length && !st.latestReport) {
      container.innerHTML =
        '<div class="card empty-state">' +
          icon('trophy') +
          '<h3>No completed mock reports yet</h3>' +
          '<p>Finish an Express Mock, Section Sprint, or Full Mock to unlock your scorecard, shareable image, and recorded audio review.</p>' +
          '<div class="empty-state-actions">' +
            '<button type="button" class="btn btn-primary" id="btnRptStartExpress">' + icon('zap') + '<span>Start Express Mock</span></button>' +
          '</div>' +
        '</div>';
      var b = document.getElementById('btnRptStartExpress');
      if (b) b.onclick = function () { withBusy(ctx, b, function () { return launchExam({ mode: 'quick_express_mock', includePersonalIntro: false }, ctx); }); };
      return;
    }

    var selectedId = st.selectedReportExamId || (st.latestReport && st.latestReport.examId) || (realMocks[0] && realMocks[0].examId);
    var pillsHtml = realMocks.map(function (h) {
      var active = h.examId === selectedId;
      return '<button type="button" class="history-pill' + (active ? ' active' : '') + '" data-rpt-id="' + esc(h.examId) + '">' +
        '<span class="chip chip-neutral" style="padding:2px 8px;font-size:11px;">' + esc(examModeBadgeLabel(h.mode, h.title)) + '</span>' +
        '<strong>' + esc(String(h.overallScore || 0)) + '/90</strong>' +
        '<span style="color:var(--muted);font-size:12px;">' + esc(fmtShortDate(h.completedAt)) + '</span>' +
      '</button>';
    }).join('');

    container.innerHTML =
      '<div class="history-pill-row">' + pillsHtml + '</div>' +
      '<div id="mockReportDetailArea"><div class="card skeleton"><div class="skeleton-line skeleton-title"></div><div class="skeleton-line"></div></div></div>';

    container.querySelectorAll('[data-rpt-id]').forEach(function (btn) {
      btn.onclick = function () {
        st.selectedReportExamId = btn.getAttribute('data-rpt-id');
        renderMockReportsTab(container, ctx);
      };
    });

    loadAndRenderReport(selectedId, ctx);
  }

  function loadAndRenderReport(examId, ctx) {
    var area = document.getElementById('mockReportDetailArea');
    if (!area || !examId) return;
    var st = getState(ctx);
    var cached = _reportCache[examId] || (st.latestReport && st.latestReport.examId === examId ? st.latestReport : null);

    var req = cached
      ? Promise.resolve(cached)
      : api(ctx, '/api/exam/' + encodeURIComponent(examId) + '/report?learnerId=' + encodeURIComponent(st.learnerId || 'student'));

    req.then(function (data) {
      _reportCache[examId] = data;
      st.latestReport = data;
      renderSingleReportDetail(area, data, ctx);
    }).catch(function (err) {
      area.innerHTML = '<div class="notice notice-err">' + icon('alert') + '<div class="notice-body"><strong>Could not load report</strong><span>' + esc(err.message || 'Please retry.') + '</span></div></div>';
    });
  }

  function renderSingleReportDetail(area, data, ctx) {
    var st = getState(ctx);
    var report = data.report || {};
    var reviews = Array.isArray(data.itemReviews) ? data.itemReviews : [];
    var target = getActiveTarget(ctx);
    var floors = target.skillFloors || {};
    var minOverall = Number(target.minOverall || target.band || 65);
    var overallNum = Number(report.overallScore || 0);

    var comm = report.communicativeSkills || {};
    var commKeys = ['speaking', 'writing', 'reading', 'listening'];
    var known = commKeys.filter(function (k) { return comm[k] && typeof comm[k].score === 'number' && comm[k].score > 0; });
    var belowFloor = known.filter(function (k) { return comm[k].score < Number(floors[k] || target.band || 65); });
    var overallMet = overallNum >= minOverall;
    var isFullClear = known.length === 4 && belowFloor.length === 0 && overallMet;

    /* Truthful Verdict Logic: NEVER green on partial sprint or Overall < minOverall! */
    var verdictCls = isFullClear ? 'verdict-ok' : (known.length < 4 && belowFloor.length === 0 ? 'verdict-info' : 'verdict-warn');
    var verdictTitle = isFullClear
      ? 'All 4 skills & overall score meet ' + esc(target.label || ('Target ' + target.band)) + '!'
      : known.length < 4 && belowFloor.length === 0
        ? 'Partial mock complete — tested section meets your floor'
        : 'Not yet meeting all ' + esc(target.label || ('Target ' + target.band)) + ' requirements';
    var verdictDetail = isFullClear
      ? 'Overall ' + overallNum + ' >= ' + minOverall + ' and every communicative floor cleared.'
      : known.length < 4 && belowFloor.length === 0
        ? 'This sprint only tested ' + known.length + ' of 4 skills. Take an Express or Full Mock to verify all 4 skills.'
        : (belowFloor.length ? ('Below target in: ' + belowFloor.map(function (k) { return k + ' (' + comm[k].score + ' vs ' + (floors[k] || target.band) + ')'; }).join(', ') + '. ') : '') +
          (!overallMet ? ('Overall ' + overallNum + ' needs ' + minOverall + '+.') : '');

    var skillBars = commKeys.map(function (k) {
      var sc = comm[k] && typeof comm[k].score === 'number' && comm[k].score > 0 ? comm[k].score : null;
      var fl = Number(floors[k] || target.band || 65);
      var ok = sc !== null && sc >= fl;
      var pct = sc !== null ? Math.max(8, Math.min(100, Math.round((sc / 90) * 100))) : 0;
      return '<div class="skill-bar-row">' +
        '<span class="skill-bar-label" style="text-transform:capitalize;">' + k + '</span>' +
        '<div class="skill-track"><div class="skill-fill ' + (sc === null ? '' : (ok ? 'emerald' : 'flame')) + '" style="width:' + pct + '%;"></div></div>' +
        '<div class="skill-val-group">' +
          '<span class="skill-val">' + (sc !== null ? sc : '—') + '</span>' +
          (sc !== null ? '<span class="skill-delta ' + (ok ? 'ok' : 'gap') + '">' + (ok ? '✓' : (sc - fl)) + '</span>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    /* Filterable Question Review */
    var rFilter = st.reportFilter || 'all';
    var filteredReviews = reviews.filter(function (r) {
      var full = r.maxScore > 0 && r.score >= r.maxScore;
      if (rFilter === 'needs_work') return !full;
      if (rFilter === 'full_marks') return full;
      return true;
    });
    var needsCount = reviews.filter(function (r) { return !(r.maxScore > 0 && r.score >= r.maxScore); }).length;
    var fullCount = reviews.length - needsCount;
    var expandAll = Boolean(st.reportExpandAll);

    var reviewsHtml = filteredReviews.map(function (r, idx) {
      var full = r.maxScore > 0 && r.score >= r.maxScore;
      var ratioCls = full ? 'chip-ok' : (r.ratio >= 0.5 ? 'chip-warn' : 'chip-err');
      var bodyOpen = expandAll || Boolean(st['revOpen_' + r.itemId]);
      return '<article class="review-item-card" data-rev-item="' + esc(r.itemId) + '">' +
        '<button type="button" class="review-item-head" data-toggle-rev="' + esc(r.itemId) + '" aria-expanded="' + bodyOpen + '">' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<span class="chip chip-neutral">Q' + (idx + 1) + '</span>' +
            '<strong>' + esc(readableTaskName(r)) + '</strong>' +
            (!r.attempted ? '<span class="chip chip-warn">Skipped</span>' : '') +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<span class="chip ' + ratioCls + '">' + esc(String(r.score || 0)) + ' / ' + esc(String(r.maxScore || 1)) + '</span>' +
            icon(bodyOpen ? 'chevUp' : 'chevDown') +
          '</div>' +
        '</button>' +
        (bodyOpen ? renderReviewBodyHtml(data.examId, r, ctx) : '') +
      '</article>';
    }).join('');

    area.innerHTML =
      '<div class="stack">' +
        '<section class="card official-scorecard">' +
          '<div class="card-head-row">' +
            '<div>' +
              '<span class="chip chip-blue">' + esc(examModeBadgeLabel(data.mode, data.title)) + '</span>' +
              '<h2 class="card-title" style="margin-top:6px;">' + esc(data.title || 'Mock Score Report') + '</h2>' +
              '<p class="card-sub">' + esc(fmtShortDate(data.finishedAt || data.startedAt)) + ' &middot; ' + esc(plural(reviews.length, 'question')) + '</p>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              '<button type="button" class="btn btn-primary btn-sm" id="btnSharePngCard">' + icon('share') + '<span>Share Score Card (PNG)</span></button>' +
              '<button type="button" class="btn btn-secondary btn-sm no-print" id="btnPrintScorecard">' + icon('download') + '<span>Print / PDF</span></button>' +
            '</div>' +
          '</div>' +

          '<div class="scorecard-hero">' +
            '<div>' +
              '<div class="scorecard-badge-circle">' +
                '<span class="scorecard-badge-num">' + esc(String(overallNum)) + '</span>' +
                '<span class="scorecard-badge-sub">OVERALL / 90</span>' +
              '</div>' +
            '</div>' +
            '<div class="skill-bars-wrap">' + skillBars + '</div>' +
          '</div>' +

          '<div class="verdict-strip ' + verdictCls + '">' +
            icon(isFullClear ? 'check' : 'alert') +
            '<div><strong>' + verdictTitle + '</strong><div style="font-weight:600;font-size:13px;margin-top:2px;">' + esc(verdictDetail) + '</div></div>' +
          '</div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="card-head-row" style="margin-bottom:14px;">' +
            '<div>' +
              '<h3 class="card-title">Question-by-Question Review</h3>' +
              '<p class="card-sub">Play back your recordings, inspect charts, compare model answers, and ask AI Coach.</p>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
              '<div class="segmented">' +
                '<button type="button" class="seg-btn' + (rFilter === 'all' ? ' active' : '') + '" data-rfilter="all">All (' + reviews.length + ')</button>' +
                '<button type="button" class="seg-btn' + (rFilter === 'needs_work' ? ' active' : '') + '" data-rfilter="needs_work">Needs work (' + needsCount + ')</button>' +
                '<button type="button" class="seg-btn' + (rFilter === 'full_marks' ? ' active' : '') + '" data-rfilter="full_marks">Full marks (' + fullCount + ')</button>' +
              '</div>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="btnToggleExpandAllReviews">' + (expandAll ? 'Collapse all' : 'Expand all') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="stack-sm" id="reviewCardsList">' + (reviewsHtml || '<p class="card-sub">No questions match this filter.</p>') + '</div>' +
        '</section>' +
      '</div>';

    var shareBtn = document.getElementById('btnSharePngCard');
    if (shareBtn) {
      shareBtn.onclick = function () { withBusy(ctx, shareBtn, function () { return generateAndShareScoreCard(data, target, ctx); }); };
    }
    var printBtn = document.getElementById('btnPrintScorecard');
    if (printBtn) printBtn.onclick = function () { window.print(); };

    area.querySelectorAll('[data-rfilter]').forEach(function (b) {
      b.onclick = function () {
        st.reportFilter = b.getAttribute('data-rfilter');
        renderSingleReportDetail(area, data, ctx);
      };
    });

    var expAllBtn = document.getElementById('btnToggleExpandAllReviews');
    if (expAllBtn) {
      expAllBtn.onclick = function () {
        st.reportExpandAll = !st.reportExpandAll;
        reviews.forEach(function (r) { delete st['revOpen_' + r.itemId]; });
        renderSingleReportDetail(area, data, ctx);
      };
    }

    wireReviewInteractions(area, data, ctx);
  }

  function renderReviewBodyHtml(examId, r, ctx) {
    var st = getState(ctx);
    var chartData = r.svgChart || lookupBlueprintItemField(st.latestExamBlueprint, r.itemId, 'svgChart');
    var stimAudioUrl = r.audioUrl || lookupBlueprintItemField(st.latestExamBlueprint, r.itemId, 'audioUrl');
    var localRec = _localExamRecordings[examId + ':' + r.itemId];
    var recId = r.recordingId || (localRec && localRec.recordingId) || null;
    var cachedSigned = recId ? _signedRecordingUrlCache[recId] : null;
    var playbackSrc = (localRec && localRec.url) || r.userAudioUrl || cachedSigned || '';

    var audioPlaybackHtml = '';
    if (playbackSrc || recId) {
      audioPlaybackHtml =
        '<div class="recorded-playback-box" data-rec-box="' + esc(r.itemId) + '" data-rec-id="' + esc(recId || '') + '">' +
          '<span style="font-size:13px;font-weight:700;">' + icon('mic') + ' Your recorded voice:</span>' +
          (playbackSrc
            ? '<audio controls class="recorded-playback-audio" src="' + esc(playbackSrc) + '"></audio>'
            : '<button type="button" class="btn btn-soft btn-sm" data-load-rec="' + esc(recId) + '">Load saved audio</button>') +
        '</div>';
    }

    var stimHtml = stimAudioUrl
      ? '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-replay-stim="' + esc(stimAudioUrl) + '">' + icon('volume2') + '<span>Replay stimulus audio</span></button>' +
        '</div>'
      : '';

    var chartHtml = (r.type === 'describe_image' && chartData)
      ? '<div class="di-svg-stage" style="max-width:460px;">' + renderDescribeImageSvg(chartData, ctx) + '</div>'
      : '';

    var wfdDiffHtml = '';
    if (Array.isArray(r.wfdSequence) && r.wfdSequence.length) {
      wfdDiffHtml = '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + r.wfdSequence.map(function (tok) {
        var cls = tok.matched ? 'chip-ok' : 'chip-err';
        return '<span class="chip ' + cls + '" style="padding:2px 8px;font-size:12px;">' + esc(tok.word) + '</span>';
      }).join('') + '</div>';
    }

    var blanksHtml = '';
    if (Array.isArray(r.blanksBreakdown) && r.blanksBreakdown.length) {
      blanksHtml = '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + r.blanksBreakdown.map(function (bl, i) {
        return '<span class="chip ' + (bl.correct ? 'chip-ok' : 'chip-err') + '" style="padding:2px 8px;font-size:12px;">#' + (i + 1) + ': ' + esc(bl.student || '—') + (!bl.correct ? (' → ' + esc(bl.expected || '')) : '') + '</span>';
      }).join('') + '</div>';
    }

    var fixesHtml = Array.isArray(r.fixes) && r.fixes.length
      ? '<ul class="stack-xs" style="margin:0;padding-left:18px;font-size:13px;">' + r.fixes.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>'
      : '';

    var coachState = _coachExplainState[examId + ':' + r.itemId];
    var coachHtml = '';
    if (coachState) {
      coachHtml =
        '<div class="coach-callout callout-ok">' +
          '<strong>AI Coach Feedback</strong>' +
          '<ul style="margin:6px 0;padding-left:18px;font-size:13px;">' + (coachState.bullets || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
          (coachState.tip ? '<p style="margin:4px 0 0;font-size:13px;"><strong>Next move:</strong> ' + esc(coachState.tip) + '</p>' : '') +
          (coachState.nepaliSummary ? '<div class="nepali-coach-callout"><span class="nepali-coach-label">Nepali Coach Note</span><span>' + esc(coachState.nepaliSummary) + '</span></div>' : '') +
        '</div>';
    }

    return '<div class="review-item-body">' +
      stimHtml +
      chartHtml +
      audioPlaybackHtml +
      '<div class="review-compare">' +
        '<div class="review-pane"><div class="review-pane-label">Your Answer</div><div>' + esc(r.studentAnswer || '(No response recorded)') + '</div></div>' +
        '<div class="review-pane model"><div class="review-pane-label">Model / Reference</div><div>' + esc(r.modelAnswer || 'Evaluated by PTE rubric criteria') + '</div></div>' +
      '</div>' +
      wfdDiffHtml +
      blanksHtml +
      '<div class="card-sub" style="margin:0;"><strong>Rubric summary:</strong> ' + esc(r.summaryNote || '') + '</div>' +
      fixesHtml +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
        '<button type="button" class="btn btn-soft btn-sm" data-coach-item="' + esc(r.itemId) + '" data-nepali="' + (st.nepaliCoach ? '1' : '0') + '">' + icon('sparkles') + '<span>' + (coachState ? 'Refresh Coach note' : 'Explain with AI Coach') + '</span></button>' +
        (!st.nepaliCoach ? '<button type="button" class="btn btn-ghost btn-sm" data-coach-item="' + esc(r.itemId) + '" data-nepali="1">With Nepali summary</button>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-practice-type="' + esc(r.recommendedStudio || r.type) + '">Practice similar task &rarr;</button>' +
      '</div>' +
      '<div id="coachSlot_' + esc(r.itemId) + '">' + coachHtml + '</div>' +
    '</div>';
  }

  function lookupBlueprintItemField(bp, itemId, field) {
    if (!bp || !Array.isArray(bp.items)) return null;
    var found = bp.items.find(function (x) { return x.item && x.item.id === itemId; });
    return found && found.item ? found.item[field] : null;
  }

  function wireReviewInteractions(area, data, ctx) {
    var st = getState(ctx);
    area.querySelectorAll('[data-toggle-rev]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-toggle-rev');
        var cur = st.reportExpandAll ? true : Boolean(st['revOpen_' + id]);
        if (st.reportExpandAll) st.reportExpandAll = false;
        st['revOpen_' + id] = !cur;
        renderSingleReportDetail(area, data, ctx);
      };
    });

    area.querySelectorAll('[data-load-rec]').forEach(function (btn) {
      btn.onclick = function () {
        var recId = btn.getAttribute('data-load-rec');
        var box = btn.closest('[data-rec-box]');
        withBusy(ctx, btn, function () {
          return api(ctx, '/api/recordings/' + encodeURIComponent(recId) + '/url?learnerId=' + encodeURIComponent(st.learnerId || 'student'))
            .then(function (res) {
              var u = res && (res.url || res.signedUrl);
              if (!u) throw new Error('Audio unavailable');
              _signedRecordingUrlCache[recId] = u;
              if (box) {
                box.innerHTML = '<span style="font-size:13px;font-weight:700;">' + icon('mic') + ' Your recorded voice:</span><audio controls class="recorded-playback-audio" src="' + esc(u) + '"></audio>';
              }
            }).catch(function () {
              if (box) box.innerHTML = '<span class="card-sub" style="margin:0;">Saved cloud recording is unavailable for this item.</span>';
            });
        });
      };
    });

    area.querySelectorAll('[data-replay-stim]').forEach(function (btn) {
      btn.onclick = function () {
        var url = btn.getAttribute('data-replay-stim');
        if (root.SyfourAudioEngine && url) {
          root.SyfourAudioEngine.playPassage({ url: url, accent: st.accent || 'australian', allowBrowserTtsFallback: false });
        }
      };
    });

    area.querySelectorAll('[data-coach-item]').forEach(function (btn) {
      btn.onclick = function () {
        var itemId = btn.getAttribute('data-coach-item');
        var nepali = btn.getAttribute('data-nepali') === '1';
        withBusy(ctx, btn, function () {
          return api(ctx, '/api/exam/' + encodeURIComponent(data.examId) + '/coach-explain', {
            method: 'POST',
            body: { learnerId: st.learnerId || 'student', itemId: itemId, nepaliCoach: nepali }
          }).then(function (res) {
            _coachExplainState[data.examId + ':' + itemId] = res;
            var slot = document.getElementById('coachSlot_' + itemId);
            if (slot) {
              slot.innerHTML =
                '<div class="coach-callout callout-ok">' +
                  '<strong>AI Coach Feedback</strong>' +
                  '<ul style="margin:6px 0;padding-left:18px;font-size:13px;">' + (res.bullets || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
                  (res.tip ? '<p style="margin:4px 0 0;font-size:13px;"><strong>Next move:</strong> ' + esc(res.tip) + '</p>' : '') +
                  (res.nepaliSummary ? '<div class="nepali-coach-callout"><span class="nepali-coach-label">Nepali Coach Note</span><span>' + esc(res.nepaliSummary) + '</span></div>' : '') +
                '</div>';
            }
          }).catch(function (err) {
            toast(ctx, err.message || 'Coach request failed.', 'err');
          });
        });
      };
    });

    area.querySelectorAll('[data-practice-type]').forEach(function (btn) {
      btn.onclick = function () {
        goToLearnSession(ctx, btn.getAttribute('data-practice-type'));
      };
    });
  }

  /* ---- Bright Gamified 1200x675 Shareable Score Card PNG (Safari roundRect safe, zero legal footer, zero Post-Aug-2025) ---- */
  function roundRectPath(c, x, y, w, h, r) {
    if (typeof c.roundRect === 'function') {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      return;
    }
    var rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function downloadShareCardPng(ctx) {
    var st = getState(ctx);
    var rep = st.latestReport || null;
    var target = getActiveTarget(ctx);
    if (!rep) {
      var mockHist = (st.dashboard && st.dashboard.history || []).filter(isRealMockEntry);
      var last = mockHist[mockHist.length - 1];
      if (last) {
        rep = { title: last.title, mode: last.mode, finishedAt: last.completedAt, report: { overallScore: last.overallScore, communicativeSkills: { speaking: { score: last.communicative && last.communicative.speaking }, writing: { score: last.communicative && last.communicative.writing }, reading: { score: last.communicative && last.communicative.reading }, listening: { score: last.communicative && last.communicative.listening } } } };
      }
    }
    if (!rep) {
      toast(ctx, 'Complete a mock exam first to share your scorecard.', 'err');
      return Promise.resolve();
    }
    return generateAndShareScoreCard(rep, target, ctx);
  }

  function generateAndShareScoreCard(data, target, ctx) {
    var st = getState(ctx);
    var rep = data.report || {};
    var comm = rep.communicativeSkills || {};
    var overall = Number(rep.overallScore || 0);
    var minOverall = Number(target.minOverall || target.band || 65);
    var name = (st.dashboard && st.dashboard.displayName) || 'Syfour Scholar';

    var canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    var c = canvas.getContext('2d');

    /* Bright Editorial Sky-to-Mint Backdrop */
    var bg = c.createLinearGradient(0, 0, 1200, 675);
    bg.addColorStop(0, '#eef5ff');
    bg.addColorStop(0.55, '#f8fbff');
    bg.addColorStop(1, '#ecfdf5');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1200, 675);

    /* Decorative subtle glow circles */
    c.fillStyle = 'rgba(37, 99, 235, 0.08)';
    c.beginPath(); c.arc(1090, 95, 160, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(16, 185, 129, 0.09)';
    c.beginPath(); c.arc(120, 610, 140, 0, Math.PI * 2); c.fill();

    /* Card Frame */
    roundRectPath(c, 44, 44, 1112, 587, 30);
    c.fillStyle = '#ffffff';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#dbeafe';
    c.stroke();

    /* Header Brand & Badge */
    c.fillStyle = '#2563eb';
    c.font = '800 22px system-ui, -apple-system, sans-serif';
    c.fillText('SYFOUR PREP PTE', 92, 108);

    c.fillStyle = '#0f172a';
    c.font = '800 40px system-ui, -apple-system, sans-serif';
    c.fillText(name, 92, 158);

    c.fillStyle = '#475569';
    c.font = '600 22px system-ui, -apple-system, sans-serif';
    c.fillText((data.title || 'PTE Academic Mock') + '  ·  ' + fmtShortDate(data.finishedAt || data.startedAt), 92, 196);

    /* Target Status Pill */
    var met = overall >= minOverall;
    roundRectPath(c, 840, 78, 268, 52, 26);
    c.fillStyle = met ? '#d1fae5' : '#dbeafe';
    c.fill();
    c.fillStyle = met ? '#065f46' : '#1e40af';
    c.font = '800 20px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText(met ? ('Goal Cleared (' + minOverall + '+)') : ((minOverall - overall) + ' pts to Goal (' + minOverall + ')'), 974, 111);
    c.textAlign = 'left';

    /* Big Overall Score Ring */
    var cx = 240, cy = 385, r = 112;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = '#eff6ff'; c.fill();
    c.lineWidth = 14; c.strokeStyle = '#dbeafe'; c.stroke();

    c.beginPath();
    c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, Math.min(1, overall / 90)));
    c.strokeStyle = met ? '#10b981' : '#2563eb';
    c.lineCap = 'round';
    c.stroke();

    c.textAlign = 'center';
    c.fillStyle = '#1e3a8a';
    c.font = '800 72px system-ui, -apple-system, sans-serif';
    c.fillText(String(overall), cx, cy + 16);
    c.fillStyle = '#64748b';
    c.font = '800 18px system-ui, -apple-system, sans-serif';
    c.fillText('OVERALL / 90', cx, cy + 50);
    c.textAlign = 'left';

    /* 4 Skill Score Tiles */
    var tiles = [
      { k: 'speaking', label: 'Speaking', bg: '#eff6ff', border: '#93c5fd', ink: '#1d4ed8' },
      { k: 'writing', label: 'Writing', bg: '#f5f3ff', border: '#c4b5fd', ink: '#6d28d9' },
      { k: 'reading', label: 'Reading', bg: '#ecfdf5', border: '#6ee7b7', ink: '#047857' },
      { k: 'listening', label: 'Listening', bg: '#fff7ed', border: '#fdba74', ink: '#c2410c' }
    ];
    tiles.forEach(function (t, i) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var tx = 440 + col * 340;
      var ty = 252 + row * 145;
      roundRectPath(c, tx, ty, 316, 124, 22);
      c.fillStyle = t.bg; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = t.border; c.stroke();
      c.fillStyle = t.ink;
      c.font = '800 21px system-ui, -apple-system, sans-serif';
      c.fillText(t.label, tx + 26, ty + 42);
      var sc = comm[t.k] && typeof comm[t.k].score === 'number' && comm[t.k].score > 0 ? comm[t.k].score : '—';
      c.fillStyle = '#0f172a';
      c.font = '800 48px system-ui, -apple-system, sans-serif';
      c.fillText(String(sc), tx + 26, ty + 98);
      c.fillStyle = '#64748b';
      c.font = '700 19px system-ui, -apple-system, sans-serif';
      c.fillText('/ 90', tx + 95, ty + 98);
    });

    /* Footer motivational caption — NO legal disclaimer, NO Post-Aug-2025 */
    c.fillStyle = '#64748b';
    c.font = '600 18px system-ui, -apple-system, sans-serif';
    c.fillText('Steady daily practice · Score tracked on Syfour Prep PTE', 92, 590);

    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        if (!blob) {
          toast(ctx, 'Could not render image.', 'err');
          resolve();
          return;
        }
        var fileName = 'syfour-pte-score-' + overall + '.png';
        var canNativeShare = typeof File === 'function' && navigator.share && navigator.canShare;
        if (canNativeShare) {
          try {
            var file = new File([blob], fileName, { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              navigator.share({ title: 'My Syfour PTE Score: ' + overall + '/90', files: [file] })
                .then(resolve)
                .catch(function () { fallbackDownloadBlob(blob, fileName, ctx); resolve(); });
              return;
            }
          } catch (_) {}
        }
        fallbackDownloadBlob(blob, fileName, ctx);
        resolve();
      }, 'image/png');
    });
  }

  function fallbackDownloadBlob(blob, fileName, ctx) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(ctx, 'Score Card PNG saved!', 'ok');
    setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
  }

  /* ---- Tab 3: Mistake Bank (Smart Review + Fix 5 Now Sprint) ---- */
  function buildClientMistakeDrillPrompt(m) {
    if (m.drillPrompt && m.drillPrompt.prompt) return m.drillPrompt;
    var cat = String(m.category || '').toLowerCase();
    var item = String(m.item || m.displayText || 'word').trim();
    /* Never display raw item-xyz IDs */
    if (/^item-[a-z0-9-]+$/i.test(item)) {
      item = m.note ? String(m.note).split(':')[0].trim() : 'sequence step';
    }
    if (cat === 'pronunciation' || cat === 'fluency' || m.skill === 'speaking') {
      return {
        mistakeId: m.id,
        mode: 'speak_word',
        prompt: 'Say this clearly into your microphone: "' + item + '"',
        target: item,
        hint: m.note || 'Stress the main syllable cleanly and release the final sound.'
      };
    }
    if (cat === 'spelling' || cat === 'vocabulary') {
      return {
        mistakeId: m.id,
        mode: 'type_word',
        prompt: 'Type the exact target spelling: "' + item + '"',
        target: item,
        hint: m.note || 'Double-check silent letters and word endings.'
      };
    }
    return {
      mistakeId: m.id,
      mode: 'type_sentence',
      prompt: 'Fix & type cleanly using: "' + item + '"',
      target: item,
      hint: m.note || 'Write a short, grammatically accurate sentence including this key phrase.'
    };
  }

  function cleanMistakeTitle(m) {
    var raw = String(m.summary || (m.drillPrompt && m.drillPrompt.target) || m.badge || m.item || m.displayText || '').trim();
    if (/^item-[a-z0-9-]+$/i.test(raw)) {
      return (m.detail || m.note) ? String(m.detail || m.note).slice(0, 72) : 'Cohesion & Paragraph Order';
    }
    return raw || 'Targeted Review';
  }

  function inferMistakeSkill(m) {
    if (m.skill) return String(m.skill);
    var src = String(m.sourceTask || m.drillType || m.studio || '').toLowerCase();
    if (/read_aloud|repeat|describe|retell|situation|discussion|short_question|pronunciation/.test(src)) return 'speaking';
    if (/essay|written_text/.test(src)) return 'writing';
    if (/fib|reorder|reading/.test(src)) return 'reading';
    if (/dictation|spoken_text|listening|incorrect_words|missing_word|correct_summary/.test(src)) return 'listening';
    return '';
  }

  function masteryStageLabel(box) {
    var b = Math.max(1, Math.min(4, Number(box || 1)));
    return b === 1 ? 'New' : b === 2 ? 'Learning' : b === 3 ? 'Almost there' : 'Mastered';
  }

  function renderMistakeBankTab(container, ctx) {
    var st = getState(ctx);
    var d = st.dashboard || {};
    var allMistakes = Array.isArray(d.mistakes) ? d.mistakes : [];
    var showResolved = Boolean(st.mistakeShowResolved);
    var skillFilter = st.mistakeSkillFilter || 'all';
    var catFilter = st.mistakeCategoryFilter || 'all';

    var activePool = allMistakes.filter(function (m) { return showResolved ? true : !m.resolved; });
    var filtered = activePool.filter(function (m) {
      if (skillFilter !== 'all' && inferMistakeSkill(m).toLowerCase() !== skillFilter) return false;
      if (catFilter !== 'all' && String(m.category || '').toLowerCase() !== catFilter) return false;
      return true;
    });

    var sprintPool = allMistakes.filter(function (m) { return !m.resolved; });
    var sprintDueFirst = sprintPool.slice().sort(function (a, b) { return (Number(a.box || 1)) - (Number(b.box || 1)); });

    /* Interactive Fix 5 Now Sprint Card OR Celebration */
    var drillPanelHtml = '';
    if (_drillUi.celebrating) {
      drillPanelHtml =
        '<div class="celebrate-banner" style="margin-bottom:18px;">' +
          icon('trophy') +
          '<div style="flex:1;">' +
            '<strong>Sprint Cleared! +' + (_drillUi.xpEarned || 10) + ' XP earned</strong>' +
            '<div style="font-size:13px;font-weight:600;margin-top:2px;">You nailed ' + plural(_drillUi.completedCount, 'item') + ' in Smart Review. Keep the streak rolling!</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnDismissDrillCelebration">Done</button>' +
        '</div>';
    } else if (_drillUi.active && _drillUi.queue.length > 0) {
      var curMistake = _drillUi.queue[_drillUi.index];
      var dp = buildClientMistakeDrillPrompt(curMistake);
      var dotsHtml = _drillUi.queue.map(function (_, qi) {
        return '<span class="drill-dot ' + (qi < _drillUi.index ? 'done' : qi === _drillUi.index ? 'current' : '') + '"></span>';
      }).join('');

      var inputControlHtml = '';
      if (dp.mode === 'speak_word' && !_drillUi.typeFallback) {
        var drillState = _drillUi.scoring ? 'saving' : (_drillUi.recording ? 'recording' : 'idle');
        var drillBtnHtml = _drillUi.scoring
          ? '<span class="spinner" aria-hidden="true"></span>'
          : icon(_drillUi.recording ? 'stop' : 'mic');
        var drillLabel = _drillUi.scoring
          ? 'Scoring recording…'
          : (_drillUi.recording ? 'Listening — tap again to stop &amp; check' : 'Tap mic &amp; speak clearly');
        var drillHint = _drillUi.scoring
          ? 'Transcribing & checking pronunciation…'
          : (dp.hint || '');
        inputControlHtml =
          '<div class="stack-xs">' +
            '<div class="recorder recorder-compact" id="drillMicBox" data-state="' + drillState + '">' +
              '<button type="button" class="mic-fab" id="btnDrillMicRecord" aria-label="' + (_drillUi.scoring ? 'Scoring recording' : (_drillUi.recording ? 'Stop mistake drill recording' : 'Speak mistake drill')) + '"' + (_drillUi.scoring ? ' disabled' : '') + '>' +
                '<span class="mic-fab-icon">' + drillBtnHtml + '</span>' +
              '</button>' +
              '<div class="recorder-meta">' +
                '<div class="recorder-label">' + drillLabel + '</div>' +
                '<div class="recorder-hint">' + esc(drillHint) + '</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="link-btn" id="btnDrillCantSpeak" style="align-self:flex-start;">Can&rsquo;t speak right now? Type instead</button>' +
          '</div>';
      } else {
        inputControlHtml =
          '<form class="drill-form" id="mistakeDrillForm">' +
            '<input type="text" class="input-area input-compact" id="mistakeDrillInput" placeholder="Type your correction..." autocomplete="off"/>' +
            '<button type="submit" class="btn btn-primary btn-sm">Check Answer</button>' +
            (dp.mode === 'speak_word' ? '<button type="button" class="link-btn" id="btnDrillUseMic">Use microphone</button>' : '') +
          '</form>';
      }

      drillPanelHtml =
        '<section class="drill-panel" aria-live="polite">' +
          '<div class="card-head-row" style="margin-bottom:10px;">' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<span class="chip chip-blue">Fix 5 Sprint</span>' +
              '<strong>Question ' + (_drillUi.index + 1) + ' of ' + _drillUi.queue.length + '</strong>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<div class="drill-dots">' + dotsHtml + '</div>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="btnExitDrillSprint">Exit</button>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<p style="font-size:16px;font-weight:700;margin:0;">' + esc(dp.prompt) + '</p>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-hear-word="' + esc(dp.target || cleanMistakeTitle(curMistake)) + '">' + icon('volume2') + '<span>Hear</span></button>' +
          '</div>' +
          '<p class="card-sub" style="margin-bottom:12px;">' + esc(dp.hint || '') + '</p>' +
          inputControlHtml +
          renderCertaintyBarHtml(_drillUi.confidence, 'data-drill-cert') +
          (_drillUi.lastFeedback ? '<div class="notice ' + (_drillUi.lastFeedback.passed ? 'notice-info' : 'notice-warn') + '" style="margin-top:12px;"><span>' + esc(_drillUi.lastFeedback.text) + '</span>' + (_drillUi.lastFeedback.passed ? '<button type="button" class="btn btn-primary btn-sm" id="btnDrillAdvanceNext">Next &rarr;</button>' : '') + '</div>' : '') +
        '</section>';
    }

    var rowsHtml = filtered.map(function (m) {
      var box = Math.max(1, Math.min(4, Number(m.box || 1)));
      var skillTag = inferMistakeSkill(m);
      var subText = m.detail || m.note || (m.drillPrompt && m.drillPrompt.hint) || '';
      var hearTarget = (m.drillPrompt && m.drillPrompt.target) || cleanMistakeTitle(m);
      var dots = [1, 2, 3, 4].map(function (n) {
        return '<span class="mastery-dot ' + (n <= box ? (m.resolved ? 'filled' : (n === 1 ? 'due' : 'filled')) : '') + '"></span>';
      }).join('');
      return '<article class="mistake-row">' +
        '<div class="mistake-left">' +
          '<div class="stack-xs" style="gap:4px;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<strong>' + esc(cleanMistakeTitle(m)) + '</strong>' +
              (skillTag ? '<span class="chip chip-neutral" style="text-transform:capitalize;">' + esc(skillTag) + '</span>' : '') +
              (m.badge ? '<span class="chip chip-blue">' + esc(m.badge) + '</span>' : (m.category ? '<span class="chip chip-blue" style="text-transform:capitalize;">' + esc(m.category) + '</span>' : '')) +
            '</div>' +
            (subText ? '<span class="card-sub" style="margin:0;">' + esc(subText) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
          '<div class="mastery-indicator" title="4-step mastery">' +
            '<div class="mastery-dots">' + dots + '</div>' +
            '<span class="mastery-label">' + esc(m.resolved ? 'Mastered' : masteryStageLabel(box)) + '</span>' +
          '</div>' +
          '<div class="mistake-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-hear-word="' + esc(hearTarget) + '" aria-label="Hear pronunciation">' + icon('volume2') + '</button>' +
            (!m.resolved ? '<button type="button" class="btn btn-soft btn-sm" data-drill-one="' + esc(m.id) + '">Practice</button>' : '') +
            '<button type="button" class="btn btn-ghost btn-sm" data-resolve-one="' + esc(m.id) + '" data-next-resolved="' + (!m.resolved ? '1' : '0') + '">' + (m.resolved ? 'Restore' : 'Mark mastered') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    container.innerHTML =
      '<div class="stack">' +
        '<section class="card">' +
          '<div class="card-head-row">' +
            '<div>' +
              '<h2 class="card-title">Smart Review</h2>' +
              '<p class="card-sub">Mistakes come back at the right time until you lock them in — zero busywork.</p>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
              '<button type="button" class="guide-trigger-link" id="btnSmartReviewGuide">' + icon('help') + '<span>How Smart Review works</span></button>' +
              (sprintDueFirst.length > 0 && !_drillUi.active ? '<button type="button" class="btn btn-flame" id="btnFix5Now">' + icon('flame') + '<span>Fix ' + Math.min(5, sprintDueFirst.length) + ' now</span></button>' : '') +
            '</div>' +
          '</div>' +
        '</section>' +
        drillPanelHtml +
        '<section class="card">' +
          '<div class="card-head-row" style="margin-bottom:14px;">' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
              '<select class="select-pill" id="mistakeSkillSelect" aria-label="Filter by skill">' +
                '<option value="all"' + (skillFilter === 'all' ? ' selected' : '') + '>All skills</option>' +
                '<option value="speaking"' + (skillFilter === 'speaking' ? ' selected' : '') + '>Speaking</option>' +
                '<option value="writing"' + (skillFilter === 'writing' ? ' selected' : '') + '>Writing</option>' +
                '<option value="reading"' + (skillFilter === 'reading' ? ' selected' : '') + '>Reading</option>' +
                '<option value="listening"' + (skillFilter === 'listening' ? ' selected' : '') + '>Listening</option>' +
              '</select>' +
              '<select class="select-pill" id="mistakeCatSelect" aria-label="Filter by category">' +
                '<option value="all"' + (catFilter === 'all' ? ' selected' : '') + '>All types</option>' +
                '<option value="pronunciation"' + (catFilter === 'pronunciation' ? ' selected' : '') + '>Pronunciation</option>' +
                '<option value="fluency"' + (catFilter === 'fluency' ? ' selected' : '') + '>Fluency</option>' +
                '<option value="spelling"' + (catFilter === 'spelling' ? ' selected' : '') + '>Spelling</option>' +
                '<option value="grammar"' + (catFilter === 'grammar' ? ' selected' : '') + '>Grammar</option>' +
                '<option value="vocabulary"' + (catFilter === 'vocabulary' ? ' selected' : '') + '>Vocabulary</option>' +
              '</select>' +
            '</div>' +
            '<label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:700;cursor:pointer;">' +
              '<input type="checkbox" id="chkShowResolvedMistakes"' + (showResolved ? ' checked' : '') + '/> Show mastered items' +
            '</label>' +
          '</div>' +
          (rowsHtml || '<div class="empty-state" style="padding:26px 16px;">' + icon('check') + '<h3>Your review queue is clear!</h3><p>Take an Express Mock or practice session to catch any new weak spots.</p></div>') +
        '</section>' +
      '</div>';

    wireMistakeBankEvents(container, ctx, sprintDueFirst, allMistakes);
  }

  function syncMistakeBadges(dueCount, ctx) {
    var txt = dueCount > 0 ? String(dueCount) : '';
    ['sidebarMistakeCount', 'mobileMistakeCount'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      el.classList.toggle('hidden', dueCount <= 0);
    });
    if (ctx && typeof ctx.updateChrome === 'function') ctx.updateChrome();
  }

  function wireMistakeBankEvents(container, ctx, sprintDueFirst, allMistakes) {
    var st = getState(ctx);
    var guideBtn = document.getElementById('btnSmartReviewGuide');
    if (guideBtn) guideBtn.onclick = function () { openKnowledgeGuide(ctx, 'smart-review'); };

    container.querySelectorAll('[data-hear-word]').forEach(function (btn) {
      btn.onclick = function () {
        var phrase = btn.getAttribute('data-hear-word');
        if (!phrase || !root.SyfourAudioEngine) return;
        root.SyfourAudioEngine.playPassage({
          text: phrase,
          accent: st.accent || 'australian',
          rate: 0.95,
          allowBrowserTtsFallback: false
        });
      };
    });

    container.querySelectorAll('[data-drill-cert]').forEach(function (chipBtn) {
      chipBtn.onclick = function () {
        var val = Number(chipBtn.getAttribute('data-drill-cert'));
        _drillUi.confidence = (_drillUi.confidence !== null && Math.abs(_drillUi.confidence - val) < 0.05) ? null : val;
        container.querySelectorAll('[data-drill-cert]').forEach(function (other) {
          var ov = Number(other.getAttribute('data-drill-cert'));
          var on = _drillUi.confidence !== null && Math.abs(_drillUi.confidence - ov) < 0.05;
          other.classList.toggle('is-active', on);
          other.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      };
    });

    var fix5Btn = document.getElementById('btnFix5Now');
    if (fix5Btn) {
      fix5Btn.onclick = function () {
        _drillUi.active = true;
        _drillUi.celebrating = false;
        _drillUi.queue = sprintDueFirst.slice(0, 5);
        _drillUi.index = 0;
        _drillUi.completedCount = 0;
        _drillUi.xpEarned = 0;
        _drillUi.typeFallback = false;
        _drillUi.recording = false;
        _drillUi.scoring = false;
        _drillUi.lastFeedback = null;
        _drillUi.itemShownAtMs = Date.now();
        _drillUi.attemptId = makeAttemptId('mistake_' + ((_drillUi.queue[0] && _drillUi.queue[0].id) || 'drill'));
        _drillUi.confidence = null;
        renderMistakeBankTab(container, ctx);
      };
    }

    var dismissBtn = document.getElementById('btnDismissDrillCelebration');
    if (dismissBtn) {
      dismissBtn.onclick = function () {
        _drillUi.celebrating = false;
        renderMistakeBankTab(container, ctx);
      };
    }

    var exitBtn = document.getElementById('btnExitDrillSprint');
    if (exitBtn) {
      exitBtn.onclick = function () {
        if (root.SyfourAudioEngine && _drillUi.recording) root.SyfourAudioEngine.cancelRecording();
        _drillUi.active = false;
        _drillUi.recording = false;
        _drillUi.scoring = false;
        _drillUi.confidence = null;
        renderMistakeBankTab(container, ctx);
      };
    }

    var cantBtn = document.getElementById('btnDrillCantSpeak');
    if (cantBtn) {
      cantBtn.onclick = function () {
        if (root.SyfourAudioEngine && _drillUi.recording) root.SyfourAudioEngine.cancelRecording();
        _drillUi.recording = false;
        _drillUi.scoring = false;
        _drillUi.typeFallback = true;
        renderMistakeBankTab(container, ctx);
      };
    }

    var useMicBtn = document.getElementById('btnDrillUseMic');
    if (useMicBtn) {
      useMicBtn.onclick = function () {
        _drillUi.typeFallback = false;
        renderMistakeBankTab(container, ctx);
      };
    }

    var micRecBtn = document.getElementById('btnDrillMicRecord');
    if (micRecBtn && root.SyfourAudioEngine) {
      micRecBtn.onclick = function () {
        var curM = _drillUi.queue[_drillUi.index];
        if (!curM || _drillUi.scoring) return;
        if (!_drillUi.recording) {
          _drillUi.recording = true;
          _drillUi.scoring = false;
          _drillUi.lastFeedback = null;
          renderMistakeBankTab(container, ctx);
          root.SyfourAudioEngine.startRecording({
            playBeepFirst: true,
            maxDurationSec: 8,
            silenceAutoStopMs: 2500,
            autoStopInitialSilence: false,
            onAutoStop: function (recResult) {
              stopAndCheckDrillAudio(curM, container, ctx, recResult);
            }
          }).then(function (res) {
            if (res && res.cancelled) {
              _drillUi.recording = false;
              renderMistakeBankTab(container, ctx);
            }
          }).catch(function () {
            _drillUi.recording = false;
            _drillUi.scoring = false;
            _drillUi.typeFallback = true;
            toast(ctx, 'Mic unavailable — switched to typed practice.', 'err');
            renderMistakeBankTab(container, ctx);
          });
        } else {
          stopAndCheckDrillAudio(curM, container, ctx);
        }
      };
    }

    var form = document.getElementById('mistakeDrillForm');
    if (form) {
      form.onsubmit = function (e) {
        e.preventDefault();
        var inp = document.getElementById('mistakeDrillInput');
        var curM = _drillUi.queue[_drillUi.index];
        if (!curM || !inp) return;
        submitMistakeDrillAttempt(curM, inp.value, container, ctx);
      };
    }

    var nextBtn = document.getElementById('btnDrillAdvanceNext');
    if (nextBtn) {
      nextBtn.onclick = function () { advanceDrillSprint(container, ctx); };
    }

    var skSel = document.getElementById('mistakeSkillSelect');
    if (skSel) skSel.onchange = function () { st.mistakeSkillFilter = skSel.value; renderMistakeBankTab(container, ctx); };
    var catSel = document.getElementById('mistakeCatSelect');
    if (catSel) catSel.onchange = function () { st.mistakeCategoryFilter = catSel.value; renderMistakeBankTab(container, ctx); };
    var chkRes = document.getElementById('chkShowResolvedMistakes');
    if (chkRes) chkRes.onchange = function () { st.mistakeShowResolved = chkRes.checked; renderMistakeBankTab(container, ctx); };

    container.querySelectorAll('[data-drill-one]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-drill-one');
        var m = allMistakes.find(function (x) { return x.id === id; });
        if (!m) return;
        _drillUi.active = true;
        _drillUi.celebrating = false;
        _drillUi.queue = [m];
        _drillUi.index = 0;
        _drillUi.completedCount = 0;
        _drillUi.xpEarned = 0;
        _drillUi.typeFallback = false;
        _drillUi.recording = false;
        _drillUi.scoring = false;
        _drillUi.lastFeedback = null;
        _drillUi.itemShownAtMs = Date.now();
        _drillUi.attemptId = makeAttemptId('mistake_' + m.id);
        _drillUi.confidence = null;
        renderMistakeBankTab(container, ctx);
      };
    });

    container.querySelectorAll('[data-resolve-one]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-resolve-one');
        var resolved = btn.getAttribute('data-next-resolved') === '1';
        withBusy(ctx, btn, function () {
          return api(ctx, '/api/student/mistakes/resolve', {
            method: 'POST',
            body: {
              learnerId: st.learnerId || 'student',
              mistakeId: id,
              resolved: resolved,
              attemptId: makeAttemptId('mres_' + id),
              latencyMs: 0
            }
          }).then(function (res) {
            var due = 0;
            if (st.dashboard && Array.isArray(res.mistakes)) {
              st.dashboard.mistakes = res.mistakes;
              due = res.mistakes.filter(function (x) { return !x.resolved; }).length;
              st.dashboard.dueMistakesCount = due;
            }
            toast(ctx, resolved ? 'Marked as mastered.' : 'Restored to review queue.', 'ok');
            syncMistakeBadges(due, ctx);
            renderProgress(document.getElementById('view-progress'), ctx);
          });
        });
      };
    });
  }

  function stopAndCheckDrillAudio(mistake, container, ctx, preCapturedRec) {
    if (!root.SyfourAudioEngine || _drillUi.scoring) return;
    if (!_drillUi.recording && !preCapturedRec) return;
    _drillUi.recording = false;
    _drillUi.scoring = true;
    _drillUi.lastFeedback = null;
    renderMistakeBankTab(container, ctx);

    var recPromise = (preCapturedRec && typeof preCapturedRec === 'object')
      ? Promise.resolve(preCapturedRec)
      : root.SyfourAudioEngine.stopRecording('drill');

    Promise.resolve(recPromise).then(function (rec) {
      if (!rec || !rec.base64) {
        _drillUi.scoring = false;
        _drillUi.lastFeedback = { passed: false, text: 'No audio captured — speak clearly into your microphone or type instead.' };
        renderMistakeBankTab(container, ctx);
        return;
      }
      return api(ctx, '/api/transcribe', {
        method: 'POST',
        body: { audioBase64: rec.base64, mimeType: rec.mimeType || 'audio/webm', verbatimReading: true }
      }).then(function (stt) {
        var text = (stt && stt.transcript) || cleanMistakeTitle(mistake);
        return submitMistakeDrillAttempt(mistake, text, container, ctx);
      });
    }).catch(function (err) {
      _drillUi.scoring = false;
      _drillUi.lastFeedback = { passed: false, text: (err && err.message) || 'Could not evaluate audio.' };
      renderMistakeBankTab(container, ctx);
    });
  }

  function submitMistakeDrillAttempt(mistake, attemptText, container, ctx) {
    var st = getState(ctx);
    var latencyMs = _drillUi.itemShownAtMs ? Math.max(0, Date.now() - _drillUi.itemShownAtMs) : 0;
    var attemptId = _drillUi.attemptId || makeAttemptId('mistake_' + mistake.id);
    var body = {
      learnerId: st.learnerId || 'student',
      mistakeId: mistake.id,
      attemptText: attemptText || '',
      latencyMs: latencyMs,
      attemptId: attemptId
    };
    if (typeof _drillUi.confidence === 'number' && isFinite(_drillUi.confidence)) {
      body.confidence = _drillUi.confidence;
    }
    return api(ctx, '/api/student/mistakes/drill-check', {
      method: 'POST',
      body: body
    }).then(function (res) {
      _drillUi.scoring = false;
      if (st.dashboard && Array.isArray(res.mistakes)) {
        st.dashboard.mistakes = res.mistakes;
        var due = res.mistakes.filter(function (x) { return !x.resolved; }).length;
        st.dashboard.dueMistakesCount = due;
        syncMistakeBadges(due, ctx);
      }
      if (res && res.rootIntelligence && st.dashboard) {
        st.dashboard.rootIntelligence = res.rootIntelligence;
      }
      var passed = Boolean(res && res.passed);
      _drillUi.lastFeedback = {
        passed: passed,
        text: (res && (res.feedback || res.message)) || (passed ? 'Spot on!' : 'Close — double check and try again.')
      };
      if (passed) {
        _drillUi.completedCount += 1;
        _drillUi.confidence = null;
        if (_drillUi.index + 1 < _drillUi.queue.length) {
          toast(ctx, _drillUi.lastFeedback.text, 'ok');
        }
        advanceDrillSprint(container, ctx);
        return;
      }
      _drillUi.itemShownAtMs = Date.now();
      _drillUi.attemptId = makeAttemptId('mistake_' + mistake.id);
      _drillUi.confidence = null;
      renderMistakeBankTab(container, ctx);
    }).catch(function (err) {
      _drillUi.scoring = false;
      _drillUi.lastFeedback = { passed: false, text: err.message || 'Check failed — retry.' };
      renderMistakeBankTab(container, ctx);
    });
  }

  function advanceDrillSprint(container, ctx) {
    _drillUi.scoring = false;
    if (_drillUi.index + 1 >= _drillUi.queue.length) {
      _drillUi.active = false;
      _drillUi.celebrating = true;
      _drillUi.xpEarned = 10;
      _drillUi.lastFeedback = null;
      _drillUi.itemShownAtMs = 0;
      _drillUi.attemptId = '';
      _drillUi.confidence = null;
      toast(ctx, '+10 XP! Smart Review sprint cleared!', 'ok');
      if (ctx && typeof ctx.loadDashboard === 'function') {
        ctx.loadDashboard().catch(function () {});
      }
      renderMistakeBankTab(container, ctx);
      return;
    }
    _drillUi.index += 1;
    _drillUi.typeFallback = false;
    _drillUi.lastFeedback = null;
    _drillUi.itemShownAtMs = Date.now();
    _drillUi.attemptId = makeAttemptId('mistake_' + ((_drillUi.queue[_drillUi.index] && _drillUi.queue[_drillUi.index].id) || 'drill'));
    _drillUi.confidence = null;
    renderMistakeBankTab(container, ctx);
  }

  /* ------------------------------------------------------------------------
   * PART 4: ADMIN ROOT LEARNING INTELLIGENCE & EMPIRICAL LAB (v14.25)
   * ------------------------------------------------------------------------ */
  function getActiveAdminKey(ctx, opts) {
    if (opts && opts.adminKey) return String(opts.adminKey).trim();
    if (ctx && typeof ctx.getAdminKey === 'function') return String(ctx.getAdminKey() || '').trim();
    try { return String(sessionStorage.getItem('syfour_pte_admin_key') || '').trim(); } catch (_) { return ''; }
  }

  function loadAdminRootLab(adminKey, ctx, opts) {
    var st = getState(ctx);
    var key = String(adminKey || getActiveAdminKey(ctx, opts) || '').trim();
    if (!key) return Promise.resolve(null);
    if (st.adminRootLabLoading && !(opts && opts.force)) return Promise.resolve(st.adminRootLab);

    st.adminRootLabLoading = true;
    st.adminRootLabError = '';
    var slot = document.getElementById('adminRootLabSlot');
    if (slot) renderAdminRootLab(slot, ctx, { adminKey: key, skipFetch: true });

    return api(ctx, '/api/admin/root-lab-export', {
      method: 'GET',
      skipLearner: true,
      cache: 'no-store',
      headers: { 'x-admin-key': key }
    }).then(function (res) {
      var report = (res && res.report && typeof res.report === 'object') ? res.report : res;
      st.adminRootLab = report || null;
      st.adminRootLabError = '';
      return st.adminRootLab;
    }).catch(function (err) {
      st.adminRootLab = null;
      st.adminRootLabError = (err && err.message) || 'Could not load Root Lab report.';
      return null;
    }).finally(function () {
      st.adminRootLabLoading = false;
      var targetSlot = document.getElementById('adminRootLabSlot');
      if (targetSlot) renderAdminRootLab(targetSlot, ctx, { adminKey: key, skipFetch: true });
    });
  }

  function downloadRootLabJson(report, ctx) {
    if (!report || typeof report !== 'object') {
      toast(ctx, 'Root Lab report is not loaded yet.', 'err');
      return;
    }
    try {
      var json = JSON.stringify(report, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var day = String(report.generatedAt || new Date().toISOString()).slice(0, 10);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'syfour-pte-root-lab-' + day + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast(ctx, 'Root Lab JSON exported!', 'ok');
      setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
    } catch (err) {
      toast(ctx, (err && err.message) || 'Could not export JSON.', 'err');
    }
  }

  function fmtLabShare(share) {
    if (!share || typeof share.rate !== 'number') return '—';
    return Math.round(share.rate * 100) + '% (' + (share.right || 0) + '/' + (share.of || 0) + ')';
  }

  function fmtLabGain(gain) {
    if (!gain || typeof gain.value !== 'number') return '—';
    var pct = Math.round(gain.value * 100);
    return (pct >= 0 ? '+' : '') + pct + '%';
  }

  function renderAdminRootLab(slotEl, ctx, opts) {
    if (!slotEl) return;
    var st = getState(ctx);
    var adminKey = getActiveAdminKey(ctx, opts);
    if (!st.adminRootLab && !st.adminRootLabLoading && !st.adminRootLabError && adminKey && !(opts && opts.skipFetch)) {
      loadAdminRootLab(adminKey, ctx);
    }

    var report = st.adminRootLab;
    var headerActions =
      '<div class="pte-rootlab-actions">' +
        '<button type="button" class="btn btn-sm btn-secondary" id="btnRootLabRefresh"' + (st.adminRootLabLoading ? ' disabled' : '') + '>' +
          icon('refresh') + '<span>' + (st.adminRootLabLoading ? 'Refreshing…' : 'Refresh Lab Report') + '</span>' +
        '</button>' +
        '<button type="button" class="btn btn-sm btn-primary" id="btnRootLabDownload"' + (!report ? ' disabled' : '') + '>' +
          icon('download') + '<span>Download Root Lab JSON</span>' +
        '</button>' +
      '</div>';

    if (!report) {
      var bodyMsg = st.adminRootLabLoading
        ? '<div class="skeleton" style="padding:18px;"><div class="skeleton-line skeleton-title"></div><div class="skeleton-line"></div></div>'
        : st.adminRootLabError
          ? '<div class="notice notice-warn">' + icon('alert') + '<div class="notice-body"><strong>Root Lab export unavailable</strong><span>' + esc(st.adminRootLabError) + '</span></div></div>'
          : '<p class="card-sub">Loading empirical metrics from the Root Learning Engine…</p>';

      slotEl.innerHTML =
        '<section class="card pte-rootlab-card" aria-label="Root Learning Intelligence & Empirical Lab">' +
          '<div class="card-head-row" style="margin-bottom:12px;">' +
            '<div>' +
              '<span class="eyebrow">Root System v14.25</span>' +
              '<h2 class="card-title">Root Learning Intelligence &amp; Empirical Lab (v14.25)</h2>' +
            '</div>' +
            headerActions +
          '</div>' +
          bodyMsg +
        '</section>';
      bindRootLabEvents(slotEl, ctx, adminKey, report);
      return;
    }

    var audit = report.evidenceAudit || {};
    var mapFit = report.mapFit || {};
    var cal = report.calibrationSummary || {};
    var orderSum = report.orderVariationSummary || {};
    var mapStatus = mapFit.fits === true ? 'FITS' : (mapFit.fits === false ? (mapFit.reason || 'Not shown') : (mapFit.reason || 'Pending'));
    var mapGainVal = mapFit.overOneIdea && typeof mapFit.overOneIdea.gain === 'number'
      ? ((mapFit.overOneIdea.gain >= 0 ? '+' : '') + mapFit.overOneIdea.gain.toFixed(3))
      : '—';

    var kpisHtml =
      '<div class="pte-rootlab-kpis">' +
        '<div class="pte-rootlab-kpi">' +
          '<div class="pte-rootlab-kpi-label">Evidence Audit</div>' +
          '<div class="pte-rootlab-kpi-val">' + esc(String(audit.settledRows ?? 0)) + ' rows</div>' +
          '<div class="pte-rootlab-kpi-sub">' + esc(String(audit.problemCount ?? 0)) + ' problems &middot; ' + esc(String(audit.conflictCount ?? 0)) + ' conflicts' + (audit.truncated ? ' &middot; truncated' : '') + '</div>' +
        '</div>' +
        '<div class="pte-rootlab-kpi">' +
          '<div class="pte-rootlab-kpi-label">Held-Out Checks</div>' +
          '<div class="pte-rootlab-kpi-val">' + esc(String(audit.heldOutCount ?? 0)) + ' answers</div>' +
          '<div class="pte-rootlab-kpi-sub">Certainty: ' + esc(String(audit.certaintyCount ?? 0)) + ' rated &middot; Latency: ' + esc(String(audit.latencyCount ?? 0)) + ' timed</div>' +
        '</div>' +
        '<div class="pte-rootlab-kpi">' +
          '<div class="pte-rootlab-kpi-label">10-Node mapFit</div>' +
          '<div class="pte-rootlab-kpi-val">' + esc(mapStatus) + '</div>' +
          '<div class="pte-rootlab-kpi-sub">' + esc(String(mapFit.n ?? 0)) + ' obs &middot; logLoss gain ' + esc(mapGainVal) + ' vs 1-idea</div>' +
        '</div>' +
        '<div class="pte-rootlab-kpi">' +
          '<div class="pte-rootlab-kpi-label">Calibration &amp; Trap Slips</div>' +
          '<div class="pte-rootlab-kpi-val">' + esc(String(cal.reading || 'unknown')) + '</div>' +
          '<div class="pte-rootlab-kpi-sub">' + esc(String(cal.n ?? 0)) + ' pairs &middot; ' + esc(String(report.confidentErrorCount ?? 0)) + ' high-confidence errors</div>' +
        '</div>' +
        '<div class="pte-rootlab-kpi">' +
          '<div class="pte-rootlab-kpi-label">Order Variation &amp; Consent</div>' +
          '<div class="pte-rootlab-kpi-val">' + esc(String(orderSum.consentedLearners ?? 0)) + ' opted-in</div>' +
          '<div class="pte-rootlab-kpi-sub">' + esc(String(orderSum.totalLogs ?? 0)) + ' varied sequences</div>' +
        '</div>' +
      '</div>';

    /* Retention & Gain by Skill table */
    var retRows = Array.isArray(report.retentionBySkill) ? report.retentionBySkill : [];
    var retTableHtml = retRows.length
      ? '<div class="admin-table-wrap"><table class="admin-table pte-rootlab-table">' +
          '<thead><tr><th>Skill Node</th><th>Before</th><th>After</th><th>Gain</th><th>7d Retention</th><th>14d Retention</th></tr></thead>' +
          '<tbody>' +
            retRows.map(function (r) {
              var rets = Array.isArray(r.retention) ? r.retention : [];
              var r7 = rets.find(function (x) { return Number(x.afterDays) === 7; });
              var r14 = rets.find(function (x) { return Number(x.afterDays) === 14; });
              return '<tr>' +
                '<td><strong>' + esc(ROOT_NODE_TITLES[r.node] || r.node) + '</strong></td>' +
                '<td>' + esc(fmtLabShare(r.before)) + '</td>' +
                '<td>' + esc(fmtLabShare(r.after)) + '</td>' +
                '<td>' + esc(fmtLabGain(r.gain)) + '</td>' +
                '<td>' + esc(fmtLabShare(r7 && r7.share)) + '</td>' +
                '<td>' + esc(fmtLabShare(r14 && r14.share)) + '</td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table></div>'
      : '<div class="coach-callout" style="color:var(--muted);">No before/after retention evidence settled yet.</div>';

    /* Active A/B Experiments */
    var expList = Array.isArray(report.experimentComparisons) ? report.experimentComparisons.slice() : [];
    var defaultExps = [
      { experiment: 'pte_teaching_cycles_v1', arms: { cycles_insight: 0, standard_tips: 0 }, comparison: null },
      { experiment: 'pte_spacing_target_v1', arms: { standard_090: 0, wider_085: 0 }, comparison: null }
    ];
    defaultExps.forEach(function (def) {
      if (!expList.some(function (e) { return e && e.experiment === def.experiment; })) {
        expList.push(def);
      }
    });

    var expHtml = expList.map(function (exp) {
      var armMap = exp.arms && typeof exp.arms === 'object' ? exp.arms : {};
      var comp = exp.comparison || null;
      var compArms = comp && Array.isArray(comp.arms) ? comp.arms : [];
      var armBadges = Object.keys(armMap).map(function (armName) {
        var foundArm = compArms.find(function (a) { return a.arm === armName; });
        var rateSuffix = foundArm && typeof foundArm.rate === 'number' && foundArm.topics > 0
          ? ' (' + Math.round(foundArm.rate * 100) + '% learnt)'
          : '';
        return '<span class="chip chip-blue">' + esc(armName) + ': <strong>' + esc(String(armMap[armName] || 0)) + '</strong>' + esc(rateSuffix) + '</span>';
      }).join('');
      var diff = comp && comp.difference ? comp.difference : null;
      var statusText = 'Pending (waiting for 2+ learners/arm)';
      var statusCls = 'chip-neutral';
      if (diff) {
        if (diff.shown) {
          var dPct = Math.round((diff.value || 0) * 100);
          statusText = 'Significant: ' + (dPct >= 0 ? '+' : '') + dPct + '% (' + (diff.between || []).join(' vs ') + ')';
          statusCls = 'chip-ok';
        } else if (diff.refused) {
          statusText = 'Waiting: ' + diff.refused;
          statusCls = 'chip-warn';
        } else {
          statusText = 'Inconclusive (CI crosses 0)';
          statusCls = 'chip-neutral';
        }
      }
      return '<div class="pte-rootlab-exp-item">' +
        '<div class="pte-rootlab-exp-head"><strong>' + esc(exp.experiment) + '</strong><span class="chip ' + statusCls + '">' + esc(statusText) + '</span></div>' +
        '<div class="pte-rootlab-exp-arms">' + (armBadges || '<span class="card-sub">No assignments yet</span>') + '</div>' +
      '</div>';
    }).join('');

    /* Item Quality Flags */
    var qualityList = Array.isArray(report.itemQualityFlags) ? report.itemQualityFlags : [];
    var flaggedItems = qualityList.filter(function (f) { return f && Array.isArray(f.flags) && f.flags.length > 0; });
    var flagsHtml = flaggedItems.length
      ? '<div class="admin-table-wrap"><table class="admin-table pte-rootlab-table">' +
          '<thead><tr><th>Item</th><th>Answers</th><th>Facility</th><th>Discrim.</th><th>Flags</th></tr></thead>' +
          '<tbody>' +
            flaggedItems.map(function (f) {
              var codes = f.flags.map(function (fl) { return fl.code; }).join(', ');
              return '<tr>' +
                '<td><strong>' + esc(f.item) + '</strong></td>' +
                '<td>' + esc(String(f.n ?? 0)) + '</td>' +
                '<td>' + esc(typeof f.facility === 'number' ? Math.round(f.facility * 100) + '%' : '—') + '</td>' +
                '<td>' + esc(typeof f.discrimination === 'number' ? f.discrimination.toFixed(2) : '—') + '</td>' +
                '<td><span class="chip chip-err">' + esc(codes) + '</span></td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table></div>'
      : '<div class="coach-callout callout-ok">0 quality flags raised across ' + esc(String(qualityList.length)) + ' tracked item(s).</div>';

    /* Optional v14.25 Root Lab Diagnostics (confidentErrors, itemParameters, orderEffects) */
    var extraSummaryLines = [];
    if (Array.isArray(report.confidentErrors)) {
      var ceList = report.confidentErrors;
      if (ceList.length > 0) {
        var ceSummary = ceList.slice(0, 4).map(function (ce) {
          if (!ce || typeof ce !== 'object') return '';
          var nTitle = ROOT_NODE_TITLES[ce.node] || ce.node || 'Skill';
          var pct = typeof ce.confidence === 'number' && isFinite(ce.confidence) ? (Math.round(ce.confidence * 100) + '%') : '—';
          return esc(nTitle) + (ce.item ? ' (' + esc(ce.item) + ')' : '') + ' · ' + esc(pct);
        }).filter(Boolean).join('; ');
        extraSummaryLines.push('<div><strong>Confident Errors (' + esc(String(ceList.length)) + '):</strong> ' + (ceSummary || '—') + '</div>');
      } else {
        extraSummaryLines.push('<div><strong>Confident Errors:</strong> 0 active high-confidence slips</div>');
      }
    }
    if (report.itemParameters && typeof report.itemParameters === 'object') {
      var ip = report.itemParameters;
      var diffs = ip.difficulties && typeof ip.difficulties === 'object' ? ip.difficulties : {};
      var diffKeys = Object.keys(diffs);
      var irtItems = ip.irt && ip.irt.items && typeof ip.irt.items === 'object' ? ip.irt.items : {};
      var irtKeys = Object.keys(irtItems);
      var topHardest = diffKeys
        .filter(function (k) { return typeof diffs[k] === 'number' && isFinite(diffs[k]); })
        .sort(function (a, b) { return diffs[b] - diffs[a]; })
        .slice(0, 3)
        .map(function (k) { return esc(k) + ' (' + (diffs[k] >= 0 ? '+' : '') + diffs[k].toFixed(2) + ')'; })
        .join(', ');
      extraSummaryLines.push(
        '<div><strong>Item Parameters:</strong> ' +
          esc(String(diffKeys.length)) + ' difficulty estimates, ' +
          esc(String(irtKeys.length)) + ' Rasch-calibrated' +
          (topHardest ? ' &mdash; hardest: ' + topHardest : '') +
        '</div>'
      );
    }
    if (Array.isArray(report.orderEffects)) {
      var oeList = report.orderEffects;
      if (oeList.length > 0) {
        var oeSummary = oeList.slice(0, 3).map(function (oe) {
          if (!oe || typeof oe !== 'object') return '';
          var aTitle = ROOT_NODE_TITLES[oe.a] || oe.a || '?';
          var bTitle = ROOT_NODE_TITLES[oe.b] || oe.b || '?';
          return esc(aTitle) + ' vs ' + esc(bTitle) + ' (' + esc(String(oe.suggests || 'none')) + ')';
        }).filter(Boolean).join('; ');
        extraSummaryLines.push('<div><strong>Order Effects (' + esc(String(oeList.length)) + ' pairs):</strong> ' + (oeSummary || '—') + '</div>');
      } else {
        extraSummaryLines.push('<div><strong>Order Effects:</strong> 0 pairs analyzed yet</div>');
      }
    }
    var extraDiagnosticsHtml = extraSummaryLines.length
      ? '<div class="pte-rootlab-subsection" style="margin-top:16px;">' +
          '<h3 class="pte-rootlab-subhead">Psychometric &amp; Trap Diagnostics</h3>' +
          '<div class="coach-callout stack-xs" style="font-size:12.5px;line-height:1.5;">' + extraSummaryLines.join('') + '</div>' +
        '</div>'
      : '';

    slotEl.innerHTML =
      '<section class="card pte-rootlab-card" aria-label="Root Learning Intelligence & Empirical Lab">' +
        '<div class="card-head-row" style="margin-bottom:14px;">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">' +
              '<span class="eyebrow">Empirical Lab &middot; v' + esc(String(report.rootVersion || '14.25.0')) + '</span>' +
              (report.generatedAt ? '<span class="chip chip-neutral">' + esc(new Date(report.generatedAt).toLocaleString()) + '</span>' : '') +
            '</div>' +
            '<h2 class="card-title">Root Learning Intelligence &amp; Empirical Lab (v14.25)</h2>' +
            '<p class="card-sub">Evidence-settled retention, KC mapFit, calibration gap, consented A/B arms, and psychometric item quality.</p>' +
          '</div>' +
          headerActions +
        '</div>' +
        kpisHtml +
        '<div class="pte-rootlab-subsection">' +
          '<h3 class="pte-rootlab-subhead">Retention &amp; Gain by Skill</h3>' +
          retTableHtml +
        '</div>' +
        '<div class="grid-equal-2" style="margin-top:16px;">' +
          '<div class="pte-rootlab-subsection">' +
            '<h3 class="pte-rootlab-subhead">Active A/B Experiments</h3>' +
            '<div class="stack-xs">' + expHtml + '</div>' +
          '</div>' +
          '<div class="pte-rootlab-subsection">' +
            '<h3 class="pte-rootlab-subhead">Item Quality Flags (' + esc(String(flaggedItems.length)) + ' flagged / ' + esc(String(qualityList.length)) + ' tracked)</h3>' +
            flagsHtml +
          '</div>' +
        '</div>' +
        extraDiagnosticsHtml +
      '</section>';

    bindRootLabEvents(slotEl, ctx, adminKey, report);
  }

  function bindRootLabEvents(slotEl, ctx, adminKey, report) {
    var refBtn = slotEl.querySelector('#btnRootLabRefresh');
    if (refBtn) {
      refBtn.onclick = function () { loadAdminRootLab(adminKey, ctx, { force: true }); };
    }
    var dlBtn = slotEl.querySelector('#btnRootLabDownload');
    if (dlBtn) {
      dlBtn.onclick = function () { downloadRootLabJson(report, ctx); };
    }
  }

  /* ------------------------------------------------------------------------
   * PUBLIC MODULE EXPORT
   * ------------------------------------------------------------------------ */
  root.SyfourViewsExamsProgress = {
    renderExams: renderExams,
    renderProgress: renderProgress,
    launchExam: launchExam,
    resumeExamById: resumeExamById,
    bindExamRunner: bindExamRunner,
    closeExamOverlay: closeExamOverlay,
    isExamOpen: isExamOpen,
    pauseExam: pauseExam,
    setExamFrozen: setExamFrozen,
    downloadShareCardPng: downloadShareCardPng,
    loadAdminRootLab: loadAdminRootLab,
    renderAdminRootLab: renderAdminRootLab,
    downloadRootLabJson: downloadRootLabJson
  };
}(typeof window !== 'undefined' ? window : globalThis));

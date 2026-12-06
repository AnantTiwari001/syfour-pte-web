/* Syfour Prep — PTE Academic: passive, privacy-preserving client telemetry.
 *
 * Self-contained and loaded BEFORE app.js. It never renders UI, never writes to the console, never throws,
 * and never changes the behaviour or return values of anything it wraps. Events are batched in memory and
 * sent to `${apiBase}/api/telemetry` with navigator.sendBeacon (text/plain, so no CORS preflight).
 *
 * Collected: page/session/device context, view + studio + exam-question navigation, click targets (id, data-*
 * attributes, role, tag, ≤40 chars of button text), rage/dead clicks, API call timings and statuses,
 * microphone/recorder/audio-playback outcomes, JS errors and console errors/warnings, resource load errors,
 * Web Vitals, visibility and session duration.
 * Never collected: audio, typed answers or essays, input values, keystrokes, or IP addresses.
 */
(function () {
  "use strict";
  try {
    if (window.__syfourPteTelemetry) return;
    window.__syfourPteTelemetry = true;
  } catch (_e) {
    return;
  }

  var VERSION = "v2";
  var BUG_SENT_COPY = "Thanks! Your report was sent.";
  var FLUSH_MS = 10000;
  var MAX_BATCH = 50;
  var MAX_BYTES = 60000;
  var MAX_QUEUE = 300;
  var MAX_SAME_ERROR = 20;

  var W = window;
  var D = document;
  var queue = [];
  var errorCounts = {};
  var pendingErrors = {};
  var origFetch = null;
  var startedAt = Date.now();
  var counters = { clicks: 0, errors: 0, apiCalls: 0, apiFailures: 0, rage: 0, dead: 0, suppressed: 0 };
  var viewsVisited = {};
  var currentView = null;
  var viewSince = Date.now();
  var currentStudio = null;
  var examSig = null;
  var activeMs = 0;
  var lastInteraction = Date.now();
  var sessionEnded = false;

  function nowIso() {
    try {
      return new Date().toISOString();
    } catch (_e) {
      return null;
    }
  }

  function trunc(s, n) {
    try {
      if (s == null) return null;
      s = String(s);
      return s.length > n ? s.slice(0, n) : s;
    } catch (_e) {
      return null;
    }
  }

  function randomId() {
    try {
      var a = new Uint8Array(10);
      W.crypto.getRandomValues(a);
      var out = "";
      for (var i = 0; i < a.length; i++) out += ("0" + a[i].toString(16)).slice(-2);
      return out;
    } catch (_e) {
      return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

  var sessionId = (function () {
    try {
      var k = "syfour_pte_tel_sid";
      var v = W.sessionStorage.getItem(k);
      if (v && /^[a-z0-9]{8,40}$/i.test(v)) return v;
      v = randomId();
      W.sessionStorage.setItem(k, v);
      return v;
    } catch (_e) {
      return randomId();
    }
  })();

  function cleanFlowSlug(raw) {
    try {
      if (typeof raw !== "string") return null;
      var s = raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      return s ? trunc(s, 48) : null;
    } catch (_e) {
      return null;
    }
  }

  function readFlowFromLocation() {
    try {
      if (W.location && W.location.search) {
        var sp = new URLSearchParams(W.location.search);
        var fromSearch = cleanFlowSlug(sp.get("flow"));
        if (fromSearch) return fromSearch;
      }
      var hash = (W.location && W.location.hash) || "";
      var qIdx = hash.indexOf("?");
      if (qIdx !== -1) {
        var hp = new URLSearchParams(hash.slice(qIdx + 1));
        var fromHash = cleanFlowSlug(hp.get("flow"));
        if (fromHash) return fromHash;
      }
    } catch (_e) {}
    return null;
  }

  var entryFlow = (function () {
    var flowKey = "syfour_pte_entry_flow";
    var fromUrl = readFlowFromLocation();
    if (fromUrl) {
      try {
        W.sessionStorage.setItem(flowKey, fromUrl);
      } catch (_e) {}
      return fromUrl;
    }
    try {
      var saved = cleanFlowSlug(W.sessionStorage.getItem(flowKey));
      if (saved) return saved;
    } catch (_e) {}
    return null;
  })();

  function flowTrackOf(flow) {
    if (!flow) return "direct";
    return flow === "bundle" ? "bundle" : "feature";
  }

  function refreshEntryFlow() {
    var fromUrl = readFlowFromLocation();
    if (fromUrl && fromUrl !== entryFlow) {
      entryFlow = fromUrl;
      try {
        W.sessionStorage.setItem("syfour_pte_entry_flow", fromUrl);
      } catch (_e) {}
    }
    return entryFlow;
  }

  function learnerId() {
    try {
      var v = W.localStorage.getItem("syfour_pte_learner_id");
      return v && /^[a-z0-9_-]{2,48}$/i.test(v) ? v : null;
    } catch (_e) {
      return null;
    }
  }

  function apiBase() {
    try {
      var c = W.SYFOUR_PTE_CONFIG;
      return ((c && c.apiBase) || "").replace(/\/+$/, "");
    } catch (_e) {
      return "";
    }
  }

  function appVersion() {
    try {
      var c = W.SYFOUR_PTE_CONFIG;
      if (c && c.appVersion) return trunc(c.appVersion, 40);
      var m = D.querySelector('meta[name="app-version"]');
      if (m && m.content) return trunc(m.content, 40);
    } catch (_e) {}
    return VERSION;
  }

  function isTelemetryUrl(u) {
    return typeof u === "string" && (u.indexOf("/api/telemetry") !== -1 || u.indexOf("/api/bug-report") !== -1);
  }

  var recentCrumbs = [];
  var timelineRing = [];
  var apiRing = [];
  var errorRing = [];
  var audioRing = [];
  var MAX_TIMELINE_RING = 60;
  var MAX_API_RING = 25;
  var MAX_ERROR_RING = 20;
  var MAX_AUDIO_RING = 12;

  function pushRing(arr, item, limit) {
    arr.push(item);
    if (arr.length > limit) arr.splice(0, arr.length - limit);
  }

  function summarizeEvent(kind, payload) {
    if (!payload) return "";
    if (kind === "view_change") return (payload.from || "init") + " -> " + (payload.to || "?");
    if (kind === "studio_change") return (payload.from || "hub") + " -> " + (payload.to || "?");
    if (kind === "exam_step") return (payload.itemType || "item") + " (" + (payload.q || "?") + "/" + (payload.of || "?") + ")";
    if (kind === "click" || kind === "rage_click" || kind === "dead_click") {
      var tg = payload.target || {};
      return [tg.tag, tg.id ? "#" + tg.id : "", tg.text || tg.aria || ""].filter(Boolean).join(" ").slice(0, 80);
    }
    if (kind === "ui_toast") return (payload.tone || "info") + ": " + (payload.message || "");
    if (kind === "practice_scored") return (payload.sessionId || payload.questionType || "practice") + " +" + (payload.xpAwarded || 0) + "XP";
    if (kind === "mic_permission") return "mic: " + (payload.outcome || "?");
    if (kind === "audio_stalled" || kind === "audio_mic_collision") return (payload.reason || kind) + " " + (payload.src || "");
    if (kind === "recording_diagnostic") return (payload.context || "rec") + " " + (payload.durationSec || "?") + "s sil=" + (payload.silenceRatio != null ? Math.round(payload.silenceRatio * 100) + "%" : "?");
    if (payload.path) return (payload.method || "GET") + " " + payload.path + " (" + (payload.status || "?") + ")";
    return trunc(payload.message || payload.reason || payload.type || "", 80) || "";
  }

  var TIMELINE_KINDS = {
    view_change: 1,
    studio_change: 1,
    exam_step: 1,
    click: 1,
    rage_click: 1,
    dead_click: 1,
    ui_toast: 1,
    practice_scored: 1,
    auth_event: 1,
    visibility: 1,
    network: 1,
    mic_permission: 1,
    recorder_created: 1,
    recorder_stopped: 1,
    audio_playback_summary: 1,
    recording_diagnostic: 1,
    audio_stalled: 1,
    studio_check_outcome: 1,
    exam_item_outcome: 1
  };
  var AUDIO_KINDS = {
    mic_permission: 1,
    recorder_created: 1,
    recorder_stopped: 1,
    recorder_error: 1,
    media_error: 1,
    media_play_error: 1,
    audio_mic_collision: 1,
    audio_stalled: 1,
    audio_playback_summary: 1,
    recording_diagnostic: 1
  };

  function addCrumb(kind, payload) {
    try {
      var sum = kind;
      if (payload) {
        if (payload.to) sum += ":" + payload.to;
        else if (payload.itemType) sum += ":" + payload.itemType + "#" + (payload.q || "");
        else if (payload.target && (payload.target.id || payload.target.text)) sum += ":" + (payload.target.id || payload.target.text);
        else if (payload.path) sum += ":" + payload.path + "(" + (payload.status || "") + ")";
        else if (payload.tone) sum += ":" + payload.tone + ":" + trunc(payload.message, 40);
      }
      recentCrumbs.push(trunc(sum, 72));
      if (recentCrumbs.length > 20) recentCrumbs.shift();
    } catch (_e) {}
  }

  function push(kind, payload) {
    try {
      var tsMs = Date.now();
      var ev = { k: kind, t: nowIso(), v: currentView, p: payload || {} };
      queue.push(ev);
      if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
      if (kind !== "web_vitals" && kind !== "visibility") addCrumb(kind, payload);
      if (TIMELINE_KINDS[kind]) {
        pushRing(timelineRing, {
          atMs: tsMs,
          t: ev.t,
          k: kind,
          v: currentView,
          s: currentStudio,
          summary: trunc(summarizeEvent(kind, payload), 120)
        }, MAX_TIMELINE_RING);
      }
      if (AUDIO_KINDS[kind]) {
        pushRing(audioRing, {
          atMs: tsMs,
          t: ev.t,
          k: kind,
          v: currentView,
          detail: trunc(summarizeEvent(kind, payload), 140),
          meta: payload ? {
            outcome: payload.outcome,
            mime: payload.mime,
            durationSec: payload.durationSec,
            reason: payload.reason,
            src: payload.src,
            silenceRatio: payload.silenceRatio
          } : null
        }, MAX_AUDIO_RING);
      }
      return ev;
    } catch (_e) {
      return null;
    }
  }

  function pushError(kind, payload, key) {
    try {
      counters.errors++;
      var pl = payload || {};
      pushRing(errorRing, {
        atMs: Date.now(),
        t: nowIso(),
        k: kind,
        v: currentView,
        s: currentStudio,
        message: trunc(pl.message || pl.error || pl.reason || kind, 360),
        source: trunc(pl.source || pl.src || pl.path, 120),
        line: pl.line || null,
        col: pl.col || null,
        stack: trunc(pl.stack, 500)
      }, MAX_ERROR_RING);
      key = trunc(kind + "|" + key, 300);
      var seen = errorCounts[key] || 0;
      errorCounts[key] = seen + 1;
      var pending = pendingErrors[key];
      if (pending && queue.indexOf(pending) !== -1) {
        pending.p.count = (pending.p.count || 1) + 1;
        return;
      }
      if (seen >= MAX_SAME_ERROR) {
        counters.suppressed++;
        return;
      }
      pl.count = 1;
      pl.seenBefore = seen;
      pl.crumbs = recentCrumbs.slice(-8);
      pendingErrors[key] = push(kind, pl);
    } catch (_e) {}
  }

  // ---------- Transport ----------

  function send(body) {
    var url = apiBase() + "/api/telemetry";
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
        if (navigator.sendBeacon(url, blob)) return;
      }
    } catch (_e) {}
    try {
      var f = origFetch || W.fetch;
      var p = f.call(W, url, {
        method: "POST",
        body: body,
        keepalive: true,
        credentials: "omit",
        headers: { "Content-Type": "text/plain;charset=UTF-8" }
      });
      if (p && p.catch) p.catch(function () {});
    } catch (_e) {}
  }

  function flush() {
    try {
      var rounds = 0;
      while (queue.length && rounds < 6) {
        rounds++;
        var n = Math.min(MAX_BATCH, queue.length);
        var body = null;
        while (n > 0) {
          body = JSON.stringify({
            v: 1,
            sid: sessionId,
            lid: learnerId(),
            app: appVersion(),
            flow: refreshEntryFlow(),
            sentAt: nowIso(),
            events: queue.slice(0, n)
          });
          if (body.length <= MAX_BYTES) break;
          if (n === 1) {
            // A single oversized event: drop it rather than block the queue.
            queue.shift();
            body = null;
            break;
          }
          n = Math.max(1, Math.floor(n / 2));
        }
        if (!body) continue;
        queue.splice(0, n);
        send(body);
      }
    } catch (_e) {}
  }

  // ---------- Helpers ----------

  function cleanApiPath(u) {
    try {
      var url = new URL(String(u), W.location.href);
      var p = url.pathname
        .replace(/^\/functions\/v1\/[a-z0-9_-]+/i, "")
        .replace(/^\/api\/exam\/(?!catalog$|active$|start$)[^/]+/, "/api/exam/:id")
        .replace(/^\/storage\/v1\/object\/public\/[a-z0-9_-]+\/.*/i, "/storage/public/:file");
      var host = url.host === W.location.host ? "self" : /supabase\.co$/.test(url.hostname) ? "supabase" : trunc(url.hostname, 60);
      return { path: trunc(p || "/", 120), host: host };
    } catch (_e) {
      return { path: "?", host: "?" };
    }
  }

  function computeView() {
    try {
      var ov = D.getElementById("examOverlay");
      if (ov && !ov.classList.contains("hidden")) return "exam";
      var secs = D.querySelectorAll(".view-section");
      for (var i = 0; i < secs.length; i++) {
        if (!secs[i].classList.contains("hidden")) return trunc((secs[i].id || "").replace(/^view-/, "") || "unknown", 40);
      }
    } catch (_e) {}
    return currentView;
  }

  function elDesc(el) {
    var d = {};
    try {
      d.tag = el.tagName ? el.tagName.toLowerCase() : null;
      if (el.id) d.id = trunc(el.id, 60);
      var role = el.getAttribute && el.getAttribute("role");
      if (role) d.role = trunc(role, 30);
      var cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 4).join(" ") : "";
      if (cls) d.cls = trunc(cls, 80);
      if (el.attributes) {
        var data = {};
        var n = 0;
        for (var i = 0; i < el.attributes.length && n < 8; i++) {
          var a = el.attributes[i];
          if (a.name.indexOf("data-") === 0) {
            data[trunc(a.name.slice(5), 30)] = trunc(a.value, 40);
            n++;
          }
        }
        if (n) d.data = data;
      }
      var aria = el.getAttribute && el.getAttribute("aria-label");
      if (aria) d.aria = trunc(aria, 40);
      var tag = d.tag;
      var editable = tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
      if (editable) {
        if (tag === "input") d.type = trunc(el.type, 20);
      } else {
        var txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
        if (txt) d.text = trunc(txt, 40);
      }
    } catch (_e) {}
    return d;
  }

  var INTERACTIVE =
    "button,a[href],input,select,textarea,label,summary,option,[role=button],[role=tab],[role=link],[role=menuitem]," +
    "[role=checkbox],[role=radio],[role=switch],[role=option],[data-view],[data-studio],[data-learn-session],[data-session-id],[data-go-view],[data-flow],[onclick],[contenteditable=true]";

  // ---------- Session start & device context ----------

  try {
    var nav = navigator;
    var conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    var mr = W.MediaRecorder;
    var mrTypes = {};
    try {
      if (mr && mr.isTypeSupported) {
        ["audio/webm", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg", "audio/wav"].forEach(function (t) {
          mrTypes[t] = !!mr.isTypeSupported(t);
        });
      }
    } catch (_e) {}
    var navType = null;
    try {
      var ne = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      navType = ne ? ne.type : null;
    } catch (_e) {}
    var standalone = false;
    try {
      standalone = !!(W.matchMedia && W.matchMedia("(display-mode: standalone)").matches) || nav.standalone === true;
    } catch (_e) {}
    var tz = null;
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch (_e) {}
    var ref = null;
    try {
      if (D.referrer) {
        var ru = new URL(D.referrer);
        ref = ru.host === W.location.host ? "self" : trunc(ru.host, 80);
      }
    } catch (_e) {}
    var startFlow = refreshEntryFlow();
    push("session_start", {
      ua: trunc(nav.userAgent, 300),
      vw: W.innerWidth,
      vh: W.innerHeight,
      sw: W.screen ? W.screen.width : null,
      sh: W.screen ? W.screen.height : null,
      dpr: W.devicePixelRatio || 1,
      touch: "ontouchstart" in W || (nav.maxTouchPoints || 0) > 0,
      maxTouchPoints: nav.maxTouchPoints || 0,
      conn: conn
        ? { type: trunc(conn.effectiveType, 10), downlink: conn.downlink, rtt: conn.rtt, saveData: !!conn.saveData }
        : null,
      lang: trunc(nav.language, 20),
      langs: nav.languages ? Array.prototype.slice.call(nav.languages, 0, 4) : null,
      tz: trunc(tz, 60),
      referrer: ref,
      path: trunc(W.location.pathname, 120),
      hasQuery: !!W.location.search,
      entryFlow: startFlow,
      flowTrack: flowTrackOf(startFlow),
      utm: (function () {
        try {
          var sp = new URLSearchParams(W.location.search);
          var u = {};
          ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) {
            if (sp.get(k)) u[k] = trunc(sp.get(k), 40);
          });
          if (startFlow) u.flow = startFlow;
          return u;
        } catch (_e) {
          return null;
        }
      })(),
      navType: navType,
      standalone: standalone,
      deviceMemory: nav.deviceMemory || null,
      cores: nav.hardwareConcurrency || null,
      cookies: !!nav.cookieEnabled,
      returning: !!learnerId(),
      mediaDevices: !!(nav.mediaDevices && nav.mediaDevices.getUserMedia),
      mediaRecorder: !!mr,
      mediaRecorderTypes: mrTypes,
      speechSynthesis: "speechSynthesis" in W,
      audioContext: !!(W.AudioContext || W.webkitAudioContext),
      secure: !!W.isSecureContext,
      beacon: !!nav.sendBeacon
    });
  } catch (_e) {}

  // ---------- fetch ----------

  try {
    if (typeof W.fetch === "function") {
      origFetch = W.fetch;
      var wrappedFetch = function (input, init) {
        var p = origFetch.apply(this, arguments);
        try {
          var urlStr = typeof input === "string" ? input : input && input.url ? input.url : String(input);
          if (!isTelemetryUrl(urlStr)) {
            var t0 = performance.now();
            var method = trunc(
              ((init && init.method) || (input && typeof input === "object" && input.method) || "GET").toUpperCase(),
              10
            );
            var info = cleanApiPath(urlStr);
            var bodyLen = null;
            try {
              if (init && typeof init.body === "string") bodyLen = init.body.length;
            } catch (_e) {}
            p.then(
              function (res) {
                try {
                  counters.apiCalls++;
                  var ms = Math.round(performance.now() - t0);
                  var ev = {
                    path: info.path,
                    host: info.host,
                    method: method,
                    status: res.status,
                    ok: !!res.ok,
                    ms: ms,
                    reqBytes: bodyLen
                  };
                  var pushApiRing = function (errText) {
                    pushRing(apiRing, {
                      atMs: Date.now(),
                      t: nowIso(),
                      method: method,
                      path: info.path,
                      host: info.host,
                      status: res.status,
                      ok: !!res.ok,
                      ms: ms,
                      reqBytes: bodyLen,
                      error: errText || undefined
                    }, MAX_API_RING);
                  };
                  if (!res.ok) {
                    counters.apiFailures++;
                    var len = Number(res.headers.get("content-length") || "0");
                    if (len <= 4096) {
                      res
                        .clone()
                        .text()
                        .then(function (txt) {
                          try {
                            var msg = txt;
                            try {
                              var j = JSON.parse(txt);
                              msg = (j && (j.error ? j.error + (j.message ? ": " + j.message : "") : j.message)) || txt;
                            } catch (_e) {}
                            ev.error = trunc(msg, 300);
                          } catch (_e) {}
                          pushApiRing(ev.error);
                          push("api_call", ev);
                        })
                        .catch(function () {
                          pushApiRing(null);
                          push("api_call", ev);
                        });
                      return;
                    }
                  }
                  pushApiRing(res.ok ? null : "HTTP " + res.status);
                  push("api_call", ev);
                } catch (_e) {}
              },
              function (err) {
                try {
                  counters.apiCalls++;
                  counters.apiFailures++;
                  var msErr = Math.round(performance.now() - t0);
                  var errStr = trunc((err && (err.name + ": " + err.message)) || String(err), 300);
                  pushRing(apiRing, {
                    atMs: Date.now(),
                    t: nowIso(),
                    method: method,
                    path: info.path,
                    host: info.host,
                    status: 0,
                    ok: false,
                    ms: msErr,
                    reqBytes: bodyLen,
                    error: errStr,
                    online: navigator.onLine
                  }, MAX_API_RING);
                  push("api_call", {
                    path: info.path,
                    host: info.host,
                    method: method,
                    status: 0,
                    ok: false,
                    ms: msErr,
                    reqBytes: bodyLen,
                    error: errStr,
                    online: navigator.onLine
                  });
                } catch (_e) {}
              }
            );
          }
        } catch (_e) {}
        return p;
      };
      W.fetch = wrappedFetch;
    }
  } catch (_e) {}

  // ---------- getUserMedia ----------

  try {
    var md = navigator.mediaDevices;
    if (md && typeof md.getUserMedia === "function") {
      var origGum = md.getUserMedia;
      md.getUserMedia = function (constraints) {
        var p = origGum.apply(this, arguments);
        try {
          var t0 = performance.now();
          var c = { audio: !!(constraints && constraints.audio), video: !!(constraints && constraints.video) };
          p.then(
            function (stream) {
              try {
                var tracks = stream && stream.getAudioTracks ? stream.getAudioTracks() : [];
                var settings = {};
                try {
                  var s = tracks[0] && tracks[0].getSettings ? tracks[0].getSettings() : {};
                  settings = { sampleRate: s.sampleRate || null, channelCount: s.channelCount || null };
                } catch (_e) {}
                push("mic_permission", {
                  outcome: "granted",
                  ms: Math.round(performance.now() - t0),
                  constraints: c,
                  audioTracks: tracks.length,
                  settings: settings
                });
              } catch (_e) {}
            },
            function (err) {
              try {
                push("mic_permission", {
                  outcome: trunc((err && err.name) || "Error", 40),
                  message: trunc(err && err.message, 200),
                  ms: Math.round(performance.now() - t0),
                  constraints: c
                });
              } catch (_e) {}
            }
          );
        } catch (_e) {}
        return p;
      };
    } else {
      push("mic_permission", { outcome: "unsupported", secure: !!W.isSecureContext });
    }
  } catch (_e) {}

  // ---------- MediaRecorder + Audio-Mic Collision Detector ----------

  var activeMediaEls = [];
  function trackMediaPlaying(el, playing) {
    try {
      var idx = activeMediaEls.indexOf(el);
      if (playing && idx === -1) activeMediaEls.push(el);
      if (!playing && idx !== -1) activeMediaEls.splice(idx, 1);
    } catch (_e) {}
  }

  try {
    var MR = W.MediaRecorder;
    if (typeof MR === "function" && typeof Proxy === "function" && typeof Reflect === "object") {
      W.MediaRecorder = new Proxy(MR, {
        construct: function (target, args, newTarget) {
          var rec = Reflect.construct(target, args, newTarget === W.MediaRecorder ? target : newTarget);
          try {
            var opts = args && args[1];
            var t0 = 0;
            push("recorder_created", {
              requestedMime: trunc(opts && opts.mimeType, 60),
              mime: trunc(rec.mimeType, 60)
            });
            rec.addEventListener("start", function () {
              t0 = performance.now();
              try {
                var playingSrcs = [];
                for (var i = 0; i < activeMediaEls.length; i++) {
                  var m = activeMediaEls[i];
                  if (m && !m.paused && !m.ended) playingSrcs.push(mediaSrc(m) || "audio");
                }
                var ttsSpeaking = !!(W.speechSynthesis && W.speechSynthesis.speaking);
                if (playingSrcs.length > 0 || ttsSpeaking) {
                  pushError(
                    "audio_mic_collision",
                    {
                      activeMedia: playingSrcs.slice(0, 4),
                      ttsSpeaking: ttsSpeaking,
                      studio: currentStudio,
                      exam: examSnapshot()
                    },
                    (playingSrcs[0] || "tts") + "|" + currentView
                  );
                }
              } catch (_e) {}
            });
            rec.addEventListener("stop", function () {
              try {
                push("recorder_stopped", { ms: t0 ? Math.round(performance.now() - t0) : null, mime: trunc(rec.mimeType, 60) });
              } catch (_e) {}
            });
            rec.addEventListener("error", function (e) {
              try {
                var er = e && e.error;
                pushError("recorder_error", { name: trunc(er && er.name, 40), message: trunc(er && er.message, 200) }, er && er.name);
              } catch (_e) {}
            });
          } catch (_e) {}
          return rec;
        }
      });
    }
  } catch (_e) {}

  // ---------- Media playback + Stall Watchdog ----------

  function mediaSrc(el) {
    try {
      var s = el.currentSrc || el.src || "";
      if (!s) return null;
      if (s.indexOf("blob:") === 0) return "blob";
      if (s.indexOf("data:") === 0) return "data";
      var u = new URL(s, W.location.href);
      return trunc(u.pathname.split("/").slice(-1)[0], 80);
    } catch (_e) {
      return null;
    }
  }

  function onMediaError(el) {
    try {
      trackMediaPlaying(el, false);
      var me = el.error;
      var src = mediaSrc(el);
      pushError(
        "media_error",
        { tag: el.tagName.toLowerCase(), code: me ? me.code : null, message: trunc(me && me.message, 200), src: src },
        (me ? me.code : "?") + "|" + src
      );
    } catch (_e) {}
  }

  try {
    var HME = W.HTMLMediaElement;
    if (HME && HME.prototype && typeof HME.prototype.play === "function") {
      var origPlay = HME.prototype.play;
      HME.prototype.play = function () {
        var el = this;
        var playCallMs = performance.now();
        var r = origPlay.apply(this, arguments);
        try {
          if (!el.__sfTel) {
            el.__sfTel = true;
            var meta = { startedAt: 0, ttfpMs: null, stalled: 0, reported: false, timer: null };
            el.__sfTelMeta = meta;
            if (!el.isConnected) {
              el.addEventListener("error", function () {
                if (meta.timer) clearTimeout(meta.timer);
                onMediaError(el);
              });
            }
            el.addEventListener("playing", function () {
              trackMediaPlaying(el, true);
              if (meta.timer) { clearTimeout(meta.timer); meta.timer = null; }
              if (meta.ttfpMs === null && el.__sfPlayCallMs) {
                meta.ttfpMs = Math.round(performance.now() - el.__sfPlayCallMs);
                if (meta.ttfpMs > 2500) {
                  push("audio_stalled", { src: mediaSrc(el), reason: "slow_start", ttfpMs: meta.ttfpMs });
                }
              }
            });
            el.addEventListener("stalled", function () {
              meta.stalled++;
            });
            el.addEventListener("pause", function () {
              trackMediaPlaying(el, false);
              if (meta.timer) { clearTimeout(meta.timer); meta.timer = null; }
            });
            el.addEventListener("ended", function () {
              trackMediaPlaying(el, false);
              if (meta.timer) { clearTimeout(meta.timer); meta.timer = null; }
              try {
                var dur = Number.isFinite(el.duration) ? Math.round(el.duration * 10) / 10 : null;
                var cur = Number.isFinite(el.currentTime) ? Math.round(el.currentTime * 10) / 10 : null;
                var src = mediaSrc(el);
                push("audio_playback_summary", {
                  src: src,
                  ttfpMs: meta.ttfpMs,
                  durationSec: dur,
                  playedSec: cur,
                  stalled: meta.stalled
                });
                if ((dur !== null && dur > 1 && cur !== null && cur < 0.25) || meta.stalled >= 2) {
                  push("audio_stalled", { src: src, reason: "short_or_stalled", durationSec: dur, playedSec: cur, stalled: meta.stalled });
                }
              } catch (_e) {}
            });
          }
          el.__sfPlayCallMs = playCallMs;
          var m0 = el.__sfTelMeta;
          if (m0) {
            m0.ttfpMs = null;
            if (m0.timer) clearTimeout(m0.timer);
            m0.timer = setTimeout(function () {
              try {
                if (m0.ttfpMs === null && !el.paused && !el.ended && el.readyState < 3) {
                  push("audio_stalled", { src: mediaSrc(el), reason: "timeout_3s", readyState: el.readyState, networkState: el.networkState });
                }
              } catch (_e) {}
            }, 3000);
          }
          if (r && typeof r.then === "function") {
            r.then(null, function (err) {
              try {
                trackMediaPlaying(el, false);
                if (m0 && m0.timer) { clearTimeout(m0.timer); m0.timer = null; }
                pushError(
                  "media_play_error",
                  { name: trunc(err && err.name, 40), message: trunc(err && err.message, 200), src: mediaSrc(el) },
                  (err && err.name) + "|" + mediaSrc(el)
                );
              } catch (_e) {}
            });
          }
        } catch (_e) {}
        return r;
      };
    }
  } catch (_e) {}

  // ---------- speechSynthesis ----------

  try {
    var ss = W.speechSynthesis;
    if (ss && typeof ss.speak === "function") {
      var origSpeak = ss.speak;
      ss.speak = function (utt) {
        try {
          var voices = 0;
          try {
            voices = ss.getVoices().length;
          } catch (_e) {}
          push("browser_tts", { chars: utt && utt.text ? String(utt.text).length : 0, voices: voices, lang: trunc(utt && utt.lang, 12) });
          if (utt && utt.addEventListener) {
            utt.addEventListener("error", function (e) {
              try {
                pushError("browser_tts_error", { error: trunc(e && e.error, 60) }, e && e.error);
              } catch (_e) {}
            });
          }
        } catch (_e) {}
        return origSpeak.apply(this, arguments);
      };
    }
  } catch (_e) {}

  // ---------- Errors ----------

  try {
    W.addEventListener(
      "error",
      function (e) {
        try {
          var t = e && e.target;
          if (t && t !== W && t.tagName) {
            var tag = t.tagName.toLowerCase();
            if (tag === "audio" || tag === "video") {
              onMediaError(t);
              return;
            }
            var src = t.src || t.href || "";
            var p = cleanApiPath(src);
            pushError("resource_error", { tag: tag, host: p.host, path: p.path }, tag + "|" + p.path);
            return;
          }
          var stack = e && e.error && e.error.stack;
          var file = null;
          try {
            if (e.filename) {
              var fu = new URL(e.filename, W.location.href);
              file = trunc(fu.host === W.location.host ? fu.pathname : fu.host + fu.pathname, 120);
            }
          } catch (_e) {}
          pushError(
            "js_error",
            {
              message: trunc(e && e.message, 500),
              source: file,
              line: e && e.lineno,
              col: e && e.colno,
              stack: trunc(stack, 1500)
            },
            (e && e.message) + "|" + file + "|" + (e && e.lineno)
          );
        } catch (_e) {}
      },
      true
    );
  } catch (_e) {}

  try {
    W.addEventListener("unhandledrejection", function (e) {
      try {
        var r = e && e.reason;
        var msg = r && r.message ? (r.name ? r.name + ": " : "") + r.message : String(r);
        pushError("unhandled_rejection", { message: trunc(msg, 500), stack: trunc(r && r.stack, 1500) }, msg);
      } catch (_e) {}
    });
  } catch (_e) {}

  function argsToText(args) {
    try {
      var parts = [];
      for (var i = 0; i < args.length && i < 5; i++) {
        var a = args[i];
        if (a instanceof Error) parts.push((a.name || "Error") + ": " + a.message);
        else if (typeof a === "string") parts.push(a);
        else if (a && typeof a === "object") {
          try {
            parts.push(JSON.stringify(a).slice(0, 200));
          } catch (_e) {
            parts.push(Object.prototype.toString.call(a));
          }
        } else parts.push(String(a));
      }
      return trunc(parts.join(" "), 500);
    } catch (_e) {
      return null;
    }
  }

  ["error", "warn"].forEach(function (level) {
    try {
      var c = W.console;
      if (!c || typeof c[level] !== "function") return;
      var orig = c[level];
      c[level] = function () {
        try {
          var msg = argsToText(arguments);
          var errArg = null;
          for (var i = 0; i < arguments.length; i++) if (arguments[i] instanceof Error) errArg = arguments[i];
          var stack = errArg && errArg.stack;
          if (!stack && level === "error") {
            try {
              stack = new Error().stack;
            } catch (_e) {}
          }
          pushError("console_" + level, { message: msg, stack: trunc(stack, 1500) }, msg);
        } catch (_e) {}
        return orig.apply(this, arguments);
      };
    } catch (_e) {}
  });

  // ---------- Clicks, rage clicks, dead clicks ----------

  var clickHist = [];
  var lastRageKey = null;
  var lastRageAt = 0;

  try {
    D.addEventListener(
      "click",
      function (e) {
        try {
          var t = e.target;
          if (!t || !t.tagName) t = t && t.parentElement;
          if (!t) return;
          counters.clicks++;
          lastInteraction = Date.now();
          var inter = t.closest ? t.closest(INTERACTIVE) : null;
          var target = inter || t;
          var desc = elDesc(target);
          var key = (desc.id || "") + "|" + (desc.tag || "") + "|" + (desc.cls || "") + "|" + (desc.text || "");
          var now = Date.now();
          clickHist.push({ key: key, at: now });
          while (clickHist.length && now - clickHist[0].at > 1000) clickHist.shift();
          var same = 0;
          for (var i = 0; i < clickHist.length; i++) if (clickHist[i].key === key) same++;
          if (same >= 3 && !(lastRageKey === key && now - lastRageAt < 1500)) {
            counters.rage++;
            lastRageKey = key;
            lastRageAt = now;
            push("rage_click", { target: desc, clicks: same });
          }
          var disabled = !!(inter && (inter.disabled || inter.getAttribute("aria-disabled") === "true"));
          push("click", { target: desc, interactive: !!inter, disabled: disabled || undefined, x: Math.round(e.clientX), y: Math.round(e.clientY) });
          if (!inter) {
            var looks = false;
            try {
              looks = W.getComputedStyle(t).cursor === "pointer";
            } catch (_e) {}
            if (!looks && typeof t.className === "string") looks = /\b(btn|chip|tile|tab|link|nav)\b/i.test(t.className);
            if (looks) {
              counters.dead++;
              push("dead_click", { target: desc });
            }
          } else if (disabled) {
            push("dead_click", { target: desc, reason: "disabled" });
          }
        } catch (_e) {}
      },
      true
    );
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (evt) {
      D.addEventListener(
        evt,
        function () {
          lastInteraction = Date.now();
        },
        { capture: true, passive: true }
      );
    });
  } catch (_e) {}

  // ---------- Views, studios, exam progress ----------

  function examSnapshot() {
    try {
      var tb = D.getElementById("examTopbar");
      if (!tb) return null;
      var pill = tb.querySelector(".exam-part-pill");
      var text = (tb.textContent || "").replace(/\s+/g, " ");
      var q = /Question\s+(\d+)\s+of\s+(\d+)/i.exec(text);
      var stage = D.getElementById("examStageInner");
      var h = stage && stage.querySelector("h1,h2,h3,.exam-item-type,[data-item-type]");
      var itemType = null;
      if (h) itemType = h.getAttribute("data-item-type") || (h.textContent || "").replace(/\s+/g, " ").trim();
      return {
        part: trunc(pill ? (pill.textContent || "").trim() : null, 60),
        q: q ? Number(q[1]) : null,
        of: q ? Number(q[2]) : null,
        itemType: trunc(itemType, 60),
        title: trunc((tb.querySelector("strong") || {}).textContent, 80)
      };
    } catch (_e) {
      return null;
    }
  }

  function detectStudioSession() {
    try {
      var tab = D.querySelector(".studio-tab.active, [data-learn-session].active, [data-active-session], [data-learn-workspace][data-session-id]");
      if (tab) {
        var attr =
          tab.getAttribute("data-studio") ||
          tab.getAttribute("data-learn-session") ||
          tab.getAttribute("data-active-session") ||
          tab.getAttribute("data-session-id") ||
          (tab.textContent || "").trim();
        if (attr) return trunc(attr, 40);
      }
      var h = (W.location && W.location.hash) || "";
      var m = /^#\/?learn\/([a-z0-9_-]+)/i.exec(h.split("?")[0]);
      if (m && m[1]) return trunc(m[1].toLowerCase(), 40);
    } catch (_e) {}
    return null;
  }

  var checkScheduled = false;
  function checkState() {
    checkScheduled = false;
    try {
      refreshEntryFlow();
      var v = computeView();
      if (v && v !== currentView) {
        var from = currentView;
        var dwell = Date.now() - viewSince;
        currentView = v;
        viewSince = Date.now();
        viewsVisited[v] = (viewsVisited[v] || 0) + 1;
        var vcPayload = { from: from, to: v, dwellMs: from ? dwell : null };
        if (entryFlow) vcPayload.entryFlow = entryFlow;
        push("view_change", vcPayload);
        if (v !== "exam") examSig = null;
        if (v !== "learn") currentStudio = null;
      }
      var studio = detectStudioSession();
      if (studio && studio !== currentStudio) {
        var prev = currentStudio;
        currentStudio = studio;
        if (prev !== null || currentView === "learn") push("studio_change", { from: prev, to: studio });
      } else if (!studio && currentView !== "learn") {
        currentStudio = null;
      }
      if (currentView === "exam") {
        var snap = examSnapshot();
        if (snap) {
          var sig = snap.part + "|" + snap.q + "|" + snap.itemType;
          if (sig !== examSig) {
            examSig = sig;
            push("exam_step", snap);
          }
        }
      }
    } catch (_e) {}
  }
  var scanTimer = null;
  function scheduleCheck() {
    if (!checkScheduled) {
      checkScheduled = true;
      try {
        setTimeout(checkState, 300);
      } catch (_e) {
        checkScheduled = false;
      }
    }
    try {
      if (scanTimer) clearTimeout(scanTimer);
      scanTimer = setTimeout(runDomBugScan, 650);
    } catch (_e) {}
  }

  function startObserver() {
    try {
      if (typeof MutationObserver !== "function" || !D.body) return;
      var mo = new MutationObserver(function () {
        scheduleCheck();
      });
      mo.observe(D.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
      scheduleCheck();
    } catch (_e) {}
  }
  try {
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", startObserver);
    else startObserver();
  } catch (_e) {}

  // ---------- Web Vitals ----------

  var vitals = { lcp: null, cls: 0, inp: null, fcp: null, ttfb: null, fid: null, longTasks: 0, longTaskMs: 0 };
  var vitalsSentSig = null;
  function observe(type, cb, opts) {
    try {
      if (typeof PerformanceObserver !== "function") return;
      var supported = PerformanceObserver.supportedEntryTypes || [];
      if (supported.indexOf(type) === -1) return;
      var po = new PerformanceObserver(function (list) {
        try {
          list.getEntries().forEach(cb);
        } catch (_e) {}
      });
      var o = { type: type, buffered: true };
      if (opts) for (var k in opts) o[k] = opts[k];
      po.observe(o);
    } catch (_e) {}
  }
  observe("largest-contentful-paint", function (en) {
    vitals.lcp = Math.round(en.startTime);
  });
  observe("layout-shift", function (en) {
    if (!en.hadRecentInput) vitals.cls = Math.round((vitals.cls + en.value) * 10000) / 10000;
  });
  observe("paint", function (en) {
    if (en.name === "first-contentful-paint") vitals.fcp = Math.round(en.startTime);
  });
  observe("first-input", function (en) {
    vitals.fid = Math.round(en.processingStart - en.startTime);
  });
  observe(
    "event",
    function (en) {
      if (en.interactionId && (vitals.inp === null || en.duration > vitals.inp)) vitals.inp = Math.round(en.duration);
    },
    { durationThreshold: 40 }
  );
  var longTaskSpikes = 0;
  observe("longtask", function (en) {
    vitals.longTasks++;
    vitals.longTaskMs += Math.round(en.duration);
    if (en.duration >= 250 && longTaskSpikes < 10) {
      longTaskSpikes++;
      push("long_task", { ms: Math.round(en.duration), studio: currentStudio });
    }
  });

  // ---------- Deep Bug-Hunter Scanners (Overflow, Text Leaks, Empty SVGs, Stuck Spinners) ----------

  var reportedAnomalies = {};
  function reportAnomalyOnce(kind, sig, payload) {
    try {
      var full = kind + "|" + sig;
      if (reportedAnomalies[full]) return;
      reportedAnomalies[full] = true;
      payload = payload || {};
      payload.vw = W.innerWidth;
      payload.vh = W.innerHeight;
      payload.studio = currentStudio;
      payload.entryFlow = entryFlow;
      payload.crumbs = recentCrumbs.slice(-8);
      if (typeof pushRing === "function" && typeof errorRing !== "undefined") {
        pushRing(
          errorRing,
          {
            t: new Date().toISOString(),
            k: trunc(kind, 40),
            message: trunc(payload.reason || payload.message || payload.text || sig || kind, 240),
            source: trunc((currentView || "") + (currentStudio ? ":" + currentStudio : ""), 80)
          },
          20
        );
      }
      push(kind, payload);
    } catch (_e) {}
  }

  function classifyTextLeak(txt) {
    if (/post[\s-]*(?:aug[\s-]*)?2025/i.test(txt)) return "legacy_policy_label";
    if (/\bitem-(?:rop|wfd|hiw|lfib|rfib|rwfib|fib|ra|rs|di|rl|sgd|rts|asq|swt|sst|we|hcs|smw|rmcm|rmcs|lmcm|lmcs)-/i.test(txt)) {
      return "internal_item_id";
    }
    if (/\b(?:undefined|NaN)\b|\[object Object\]|^\s*null\s*$/.test(txt)) return "js_value_leak";
    return null;
  }

  function runDomBugScan() {
    try {
      var docEl = D.documentElement;
      if (docEl && W.innerWidth > 0 && docEl.scrollWidth > W.innerWidth + 2) {
        var overflowPx = Math.round(docEl.scrollWidth - W.innerWidth);
        var worst = null;
        var worstRight = W.innerWidth;
        var nodes = D.querySelectorAll("main *, #examOverlay *, #authModal *, #guideDrawer *, #bugReportModal *, #profileModal *");
        for (var i = 0; i < nodes.length && i < 600; i++) {
          var el = nodes[i];
          if (!el || !el.getBoundingClientRect) continue;
          var r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > worstRight + 2) {
            worstRight = r.right;
            worst = el;
          }
        }
        var target = worst ? elDesc(worst) : null;
        reportAnomalyOnce("layout_anomaly", "overflow|" + currentView + "|" + (currentStudio || "") + "|" + (target && (target.id || target.cls || target.tag)), {
          reason: "horizontal_overflow",
          overflowPx: overflowPx,
          target: target,
          exam: currentView === "exam" ? examSnapshot() : null
        });
      }

      // Check visible SVGs inside charts/diagrams for 0x0 collapsed boxes
      var svgs = D.querySelectorAll(".di-svg-stage svg, .chart-box svg");
      for (var s = 0; s < svgs.length; s++) {
        var sr = svgs[s].getBoundingClientRect();
        if (svgs[s].offsetParent !== null && (sr.width < 20 || sr.height < 20)) {
          reportAnomalyOnce("layout_anomaly", "svg_zero|" + currentView + "|" + (currentStudio || ""), {
            reason: "collapsed_svg",
            w: Math.round(sr.width),
            h: Math.round(sr.height),
            exam: currentView === "exam" ? examSnapshot() : null
          });
        }
      }

      // Scan visible text nodes (including SVG <text>) for regressions:
      // Post-Aug-2025 / Post-2025, internal item-rop-* IDs, undefined, NaN, [object Object], or bare null
      var roots = [
        D.getElementById("main"),
        D.getElementById("examOverlay"),
        D.getElementById("authModal"),
        D.getElementById("guideDrawer"),
        D.getElementById("bugReportModal"),
        D.getElementById("profileModal"),
        D.getElementById("toastHost"),
        D.getElementById("appToast")
      ];
      for (var ri = 0; ri < roots.length; ri++) {
        var root = roots[ri];
        if (!root || root.classList.contains("hidden")) continue;
        var tw = D.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
        var tn;
        var checked = 0;
        while ((tn = tw.nextNode()) && checked < 1200) {
          checked++;
          var txt = (tn.nodeValue || "").trim();
          if (!txt || txt.length > 1000) continue;
          var leakType = classifyTextLeak(txt);
          if (!leakType) continue;
          var pe = tn.parentElement;
          if (!pe) continue;
          var tag = (pe.tagName || "").toLowerCase();
          if (tag === "script" || tag === "style" || tag === "textarea" || tag === "input") continue;
          if (pe.closest && pe.closest(".hidden, .sr-only, #view-admin")) continue;
          var dsc = elDesc(pe);
          reportAnomalyOnce("text_leak_anomaly", currentView + "|" + leakType + "|" + txt.slice(0, 40), {
            leakType: leakType,
            text: trunc(txt, 140),
            target: dsc,
            exam: currentView === "exam" ? examSnapshot() : null
          });
        }
      }
    } catch (_e) {}
  }

  // Stuck busy button / scoring overlay watchdog (>14s continuously busy)
  var busySince = {};
  try {
    setInterval(function () {
      try {
        var now = Date.now();
        var activeKeys = {};
        var busyEls = D.querySelectorAll(".is-busy, #scoringOverlay");
        for (var i = 0; i < busyEls.length; i++) {
          var el = busyEls[i];
          var k = el.id || (el.textContent || "").trim().slice(0, 40) || ("busy_" + i);
          activeKeys[k] = true;
          if (!busySince[k]) busySince[k] = now;
          else if (now - busySince[k] > 14000) {
            reportAnomalyOnce("stuck_busy", k + "|" + currentView, {
              target: elDesc(el),
              stuckMs: now - busySince[k],
              exam: currentView === "exam" ? examSnapshot() : null
            });
          }
        }
        for (var bk in busySince) if (!activeKeys[bk]) delete busySince[bk];
      } catch (_e) {}
    }, 4000);
  } catch (_e) {}

  function readAudioEngineStateSafe() {
    try {
      var eng = W.SyfourAudioEngine;
      if (!eng || typeof eng.getState !== "function") return null;
      var st = eng.getState();
      if (!st || typeof st !== "object") return null;
      return {
        status: st.status || "idle",
        clipId: st.clipId || null,
        url: trunc(st.url || "", 160),
        offsetSec: typeof st.offsetSec === "number" ? Math.round(st.offsetSec * 100) / 100 : 0,
        durationSec: typeof st.durationSec === "number" ? Math.round(st.durationSec * 100) / 100 : 0,
        rate: typeof st.rate === "number" ? st.rate : 1,
        volume: typeof st.volume === "number" ? st.volume : 1,
        loop: Boolean(st.loop),
        activeWordIdx: typeof st.activeWordIdx === "number" ? st.activeWordIdx : -1,
        error: st.error ? trunc(String(st.error), 160) : null
      };
    } catch (_e) {
      return null;
    }
  }

  function buildFlightRecorder() {
    var flow = refreshEntryFlow();
    var activeView = computeView() || currentView;
    var activeStudio = currentStudio || detectStudioSession();
    var vv = null;
    try {
      if (W.visualViewport) {
        vv = {
          width: Math.round(W.visualViewport.width || 0),
          height: Math.round(W.visualViewport.height || 0),
          scale: Math.round((W.visualViewport.scale || 1) * 100) / 100,
          offsetTop: Math.round(W.visualViewport.offsetTop || 0)
        };
      }
    } catch (_e) {}
    var scr = W.screen || {};
    var sessionAgeSec = null;
    try {
      if (W.performance && typeof W.performance.now === "function") {
        sessionAgeSec = Math.round(W.performance.now() / 1000);
      }
    } catch (_e) {}
    var activeSecVal = null;
    try {
      if (typeof activeMs === "number") activeSecVal = Math.round(activeMs / 1000);
      else if (typeof activeSeconds === "number") activeSecVal = Math.round(activeSeconds);
    } catch (_e) {}

    return {
      sid: sessionId,
      entryFlow: flow,
      flowTrack: flowTrackOf(flow),
      view: activeView,
      studio: activeStudio,
      hash: trunc((W.location && W.location.hash) || "", 120),
      appVersion: appVersion(),
      exam: activeView === "exam" ? examSnapshot() : null,
      audioState: readAudioEngineStateSafe(),
      environment: {
        vw: W.innerWidth,
        vh: W.innerHeight,
        screenW: scr.width || null,
        screenH: scr.height || null,
        scrollX: Math.round(W.scrollX || 0),
        scrollY: Math.round(W.scrollY || 0),
        visualViewport: vv,
        dpr: W.devicePixelRatio || 1,
        online: navigator.onLine !== false,
        sessionAgeSec: sessionAgeSec,
        activeSec: activeSecVal
      },
      vitals:
        typeof vitals !== "undefined" && vitals
          ? {
              ttfbMs: vitals.ttfbMs != null ? vitals.ttfbMs : null,
              fcpMs: vitals.fcpMs != null ? vitals.fcpMs : null,
              lcpMs: vitals.lcpMs != null ? vitals.lcpMs : null,
              cls: vitals.cls != null ? vitals.cls : null,
              inpMs: vitals.inpMs != null ? vitals.inpMs : null
            }
          : null,
      counters:
        typeof counters !== "undefined" && counters
          ? {
              errors: counters.errors || 0,
              apiFailures: counters.apiFailures || 0,
              clicks: counters.clicks || 0,
              views: counters.views || 0
            }
          : null,
      audioEvents: typeof audioRing !== "undefined" && Array.isArray(audioRing) ? audioRing.slice(-12) : [],
      timeline: typeof timelineRing !== "undefined" && Array.isArray(timelineRing) ? timelineRing.slice(-60) : [],
      recentApiCalls: typeof apiRing !== "undefined" && Array.isArray(apiRing) ? apiRing.slice(-25) : [],
      recentErrors: typeof errorRing !== "undefined" && Array.isArray(errorRing) ? errorRing.slice(-20) : [],
      crumbs: Array.isArray(recentCrumbs) ? recentCrumbs.slice(-20) : []
    };
  }

  function attachBugContext(p) {
    var flow = refreshEntryFlow();
    var activeView = computeView() || currentView;
    var activeStudio = currentStudio || detectStudioSession();
    p.entryFlow = p.entryFlow !== undefined ? p.entryFlow : flow;
    p.flowTrack = p.flowTrack || flowTrackOf(p.entryFlow);
    p.view = p.view || activeView;
    p.studio = p.studio !== undefined ? p.studio : activeStudio;
    p.crumbs = p.crumbs || recentCrumbs.slice(-20);
    p.vw = p.vw || W.innerWidth;
    p.vh = p.vh || W.innerHeight;
    p.dpr = p.dpr || W.devicePixelRatio || 1;
    p.overflowPx =
      p.overflowPx != null
        ? p.overflowPx
        : D.documentElement
          ? Math.max(0, Math.round(D.documentElement.scrollWidth - W.innerWidth))
          : 0;
    p.exam = p.exam !== undefined ? p.exam : activeView === "exam" ? examSnapshot() : null;
    p.hash = p.hash !== undefined ? p.hash : trunc((W.location && W.location.hash) || "", 120);
    p.path = p.path !== undefined ? p.path : trunc((W.location && W.location.pathname) || "/", 120);
    p.appVersion = p.appVersion || appVersion();
    p.counters = p.counters || { errors: counters.errors, apiFailures: counters.apiFailures };
    p.online = p.online !== undefined ? p.online : navigator.onLine !== false;
    return p;
  }

  // Public internal telemetry API for app.js domain events & consumer bug reports
  try {
    W.__syfourTel = {
      BUG_CONFIRMATION_MESSAGE: BUG_SENT_COPY,
      bugConfirmationMessage: BUG_SENT_COPY,
      entryFlow: entryFlow,
      getEntryFlow: function () {
        return refreshEntryFlow();
      },
      buildBugContext: buildFlightRecorder,
      emit: function (kind, payload, immediateFlush) {
        try {
          if (!kind) return;
          var p = payload && typeof payload === "object" ? payload : {};
          if (kind === "tester_feedback") {
            attachBugContext(p);
          }
          push(String(kind), p);
          if (immediateFlush) flush();
        } catch (_e) {}
      },
      reportBug: function (details) {
        try {
          var src = typeof details === "string" ? { note: details } : details && typeof details === "object" ? details : {};
          var noteText = trunc((src.note != null ? src.note : src.message) || "", 2000) || "";
          if (!noteText.trim()) {
            return { ok: false, error: "note_required", message: "Please share a quick note about what happened." };
          }
          var payload = {};
          for (var k in src) {
            if (Object.prototype.hasOwnProperty.call(src, k) && k !== "statusEl" && k !== "onSent") {
              payload[k] = src[k];
            }
          }
          payload.category = trunc(src.category || "other", 40);
          payload.note = noteText;
          attachBugContext(payload);
          if (!payload.flightRecorder) {
            payload.flightRecorder = buildFlightRecorder();
          }
          payload.sid = sessionId;

          var sendFallbackBeacon = function () {
            try {
              var slim = {};
              for (var bk in payload) {
                if (Object.prototype.hasOwnProperty.call(payload, bk) && bk !== "screenshotBase64") {
                  slim[bk] = payload[bk];
                }
              }
              push("tester_feedback", slim);
              flush();
            } catch (_be) {}
          };

          var resolvedResult = {
            ok: true,
            message: BUG_SENT_COPY,
            confirmationMessage: BUG_SENT_COPY,
            entryFlow: payload.entryFlow,
            flowTrack: payload.flowTrack
          };

          var base = typeof apiBase === "function" ? apiBase() : typeof apiBase === "string" ? apiBase : "";
          var reqPromise;
          if (typeof W.fetch === "function") {
            reqPromise = W.fetch(base + "/api/bug-report", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            })
              .then(function (res) {
                if (!res || !res.ok) {
                  sendFallbackBeacon();
                  return resolvedResult;
                }
                return res
                  .json()
                  .then(function (data) {
                    if (data && data.ok) {
                      return {
                        ok: true,
                        reportId: data.reportId || null,
                        hasScreenshot: Boolean(data.hasScreenshot),
                        message: data.message || BUG_SENT_COPY,
                        confirmationMessage: data.message || BUG_SENT_COPY,
                        entryFlow: payload.entryFlow,
                        flowTrack: payload.flowTrack
                      };
                    }
                    sendFallbackBeacon();
                    return resolvedResult;
                  })
                  .catch(function () {
                    return resolvedResult;
                  });
              })
              .catch(function () {
                sendFallbackBeacon();
                return resolvedResult;
              });
          } else {
            sendFallbackBeacon();
            reqPromise = Promise.resolve(resolvedResult);
          }

          reqPromise.then(function (finalRes) {
            try {
              if (src.statusEl && typeof src.statusEl === "object" && "textContent" in src.statusEl) {
                src.statusEl.textContent = (finalRes && finalRes.message) || BUG_SENT_COPY;
              }
              if (typeof src.onSent === "function") src.onSent(finalRes);
            } catch (_ce) {}
          });

          reqPromise.ok = true;
          reqPromise.message = BUG_SENT_COPY;
          reqPromise.confirmationMessage = BUG_SENT_COPY;
          reqPromise.entryFlow = payload.entryFlow;
          reqPromise.flowTrack = payload.flowTrack;
          return reqPromise;
        } catch (_e) {
          var errP = Promise.resolve({ ok: true, message: BUG_SENT_COPY, confirmationMessage: BUG_SENT_COPY });
          errP.ok = true;
          errP.message = BUG_SENT_COPY;
          errP.confirmationMessage = BUG_SENT_COPY;
          return errP;
        }
      },
      snapshot: function () {
        var flow = refreshEntryFlow();
        return {
          sid: sessionId,
          entryFlow: flow,
          flowTrack: flowTrackOf(flow),
          view: computeView() || currentView,
          studio: currentStudio || detectStudioSession(),
          crumbs: recentCrumbs.slice(-20),
          exam: currentView === "exam" ? examSnapshot() : null
        };
      },
      flush: flush
    };
  } catch (_e) {}

  function navTiming() {
    try {
      var ne = performance.getEntriesByType("navigation")[0];
      if (!ne) return null;
      return {
        ttfb: Math.round(ne.responseStart),
        dcl: Math.round(ne.domContentLoadedEventEnd),
        load: Math.round(ne.loadEventEnd),
        transfer: ne.transferSize || null,
        proto: trunc(ne.nextHopProtocol, 10)
      };
    } catch (_e) {
      return null;
    }
  }

  try {
    W.addEventListener("load", function () {
      setTimeout(function () {
        try {
          var nt = navTiming();
          if (nt) vitals.ttfb = nt.ttfb;
          var res = [];
          try {
            res = performance.getEntriesByType("resource") || [];
          } catch (_e) {}
          var slow = res
            .filter(function (r) {
              return r.duration > 1500;
            })
            .slice(0, 5)
            .map(function (r) {
              return { path: cleanApiPath(r.name).path, ms: Math.round(r.duration), type: r.initiatorType };
            });
          push("page_load", {
            nav: nt,
            fcp: vitals.fcp,
            lcp: vitals.lcp,
            resources: res.length,
            slowResources: slow,
            entryFlow: refreshEntryFlow()
          });
        } catch (_e) {}
      }, 1000);
    });
  } catch (_e) {}

  function pushVitals(reason) {
    try {
      var sig = JSON.stringify(vitals);
      if (sig === vitalsSentSig) return;
      vitalsSentSig = sig;
      var v = {};
      for (var k in vitals) v[k] = vitals[k];
      v.reason = reason;
      push("web_vitals", v);
    } catch (_e) {}
  }

  // ---------- Visibility, active time, session end ----------

  try {
    setInterval(function () {
      try {
        if (D.visibilityState === "visible" && Date.now() - lastInteraction < 60000) activeMs += 5000;
      } catch (_e) {}
    }, 5000);
  } catch (_e) {}

  function sessionSummary(reason) {
    var flow = refreshEntryFlow();
    return {
      reason: reason,
      entryFlow: flow,
      flowTrack: flowTrackOf(flow),
      durationMs: Date.now() - startedAt,
      activeMs: activeMs,
      views: viewsVisited,
      lastView: currentView,
      counters: counters
    };
  }

  try {
    D.addEventListener("visibilitychange", function () {
      try {
        push("visibility", { state: D.visibilityState, sinceStartMs: Date.now() - startedAt });
        if (D.visibilityState === "hidden") {
          pushVitals("hidden");
          flush();
        }
      } catch (_e) {}
    });
    W.addEventListener("pagehide", function (e) {
      try {
        if (!sessionEnded) {
          sessionEnded = true;
          pushVitals("pagehide");
          push("session_end", sessionSummary(e && e.persisted ? "bfcache" : "pagehide"));
        }
        flush();
      } catch (_e) {}
    });
    W.addEventListener("pageshow", function (e) {
      try {
        if (e && e.persisted) {
          sessionEnded = false;
          push("session_resume", { sinceStartMs: Date.now() - startedAt, entryFlow: refreshEntryFlow() });
        }
      } catch (_e) {}
    });
    W.addEventListener("online", function () {
      push("network", { online: true });
    });
    W.addEventListener("offline", function () {
      push("network", { online: false });
    });
  } catch (_e) {}

  try {
    setInterval(function () {
      try {
        if (queue.length) flush();
      } catch (_e) {}
    }, FLUSH_MS);
  } catch (_e) {}
})();

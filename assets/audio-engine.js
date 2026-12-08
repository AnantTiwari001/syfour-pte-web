/* Syfour Prep — PTE Academic: Zero-Lag Web Audio & Recording Engine (v2)
 *
 * Self-contained, zero-dependency classic browser script exposing `window.SyfourAudioEngine`.
 *
 * Solves all P0 audio & microphone defects:
 * 1. Single shared AudioContext (never leaks unclosed contexts on iOS Safari) + Promise-based
 *    playBeep() with +80ms acoustic decay tail so the mic never records beep bleed.
 * 2. 6-slot LRU AudioBuffer cache + manifest-driven URL resolution (ZERO HEAD probes) +
 *    cached live /api/tts fallback + zero rogue window.speechSynthesis leakage.
 * 3. Monotonic playbackId + AbortController cancellation at every await & catch + JS-memory
 *    observable state with true Pause/Resume, live speed/volume/loop, and word-sync rAF.
 * 4. <10ms zero-overhead word-level slicing (`playWordSlice` & `playUserWordSlice`) with 10ms
 *    anti-click linear gain ramps + adaptive RMS speech-island word alignment fallback.
 * 5. Hardened mutual-exclusion MediaRecorder (32 kbps Opus/AAC, 1000ms timeslice, async
 *    recordingToken guard across getUserMedia) + 50ms real-time adaptive noise-floor VAD &
 *    live acoustic metrics (eliminates the 2.5s post-stop drop-to-zero race).
 */
(function (global) {
  "use strict";

  var ENGINE_VERSION = "2.0.0";

  // -------------------------------------------------------------------------
  // Pure Utility Helpers (No DOM / Global Side Effects)
  // -------------------------------------------------------------------------

  function clamp(n, min, max) {
    if (!Number.isFinite(n)) return min;
    return n < min ? min : n > max ? max : n;
  }

  function roundTo(n, digits) {
    var f = Math.pow(10, digits || 0);
    return Math.round((Number.isFinite(n) ? n : 0) * f) / f;
  }

  function hashString(str) {
    var h = 2166136261;
    var s = String(str || "");
    for (var i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function base64ToArrayBuffer(b64) {
    var clean = String(b64 || "").replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
    var binary = typeof atob === "function" ? atob(clean) : "";
    var len = binary.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      if (!blob) {
        resolve("");
        return;
      }
      if (typeof FileReader !== "undefined") {
        var reader = new FileReader();
        reader.onloadend = function () {
          var res = String(reader.result || "");
          var comma = res.indexOf(",");
          resolve(comma >= 0 ? res.slice(comma + 1) : res);
        };
        reader.onerror = function () {
          reject(reader.error || new Error("file_reader_failed"));
        };
        reader.readAsDataURL(blob);
        return;
      }
      if (typeof blob.arrayBuffer === "function") {
        blob.arrayBuffer().then(function (ab) {
          var bytes = new Uint8Array(ab);
          var parts = [];
          var chunk = 0x8000;
          for (var i = 0; i < bytes.length; i += chunk) {
            parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunk)));
          }
          resolve(typeof btoa === "function" ? btoa(parts.join("")) : "");
        }, reject);
        return;
      }
      resolve("");
    });
  }

  function percentile(sorted, p) {
    if (!sorted || sorted.length === 0) return 0;
    var idx = clamp(p, 0, 1) * (sorted.length - 1);
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }

  function tokenizeWords(input) {
    if (Array.isArray(input)) {
      var list = [];
      for (var i = 0; i < input.length; i += 1) {
        var tok = String(input[i] == null ? "" : input[i]).trim();
        if (tok) list.push(tok);
      }
      return list;
    }
    var text = String(input || "").trim();
    if (!text) return [];
    return text.split(/\s+/).filter(Boolean);
  }

  /**
   * Estimate spoken duration weight of an English word using vowel-cluster syllable count,
   * consonant-cluster length, and trailing punctuation breath weight.
   */
  function estimateWordWeight(word) {
    var raw = String(word || "").trim();
    if (!raw) return 1;
    var alpha = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!alpha) return 0.6;
    if (/^\d+$/.test(alpha)) {
      return Math.max(1.2, alpha.length * 0.9);
    }
    var trimmed = alpha.length > 3 ? alpha.replace(/e$/, "") : alpha;
    var vowelGroups = trimmed.match(/[aeiouy]+/g);
    var syllables = Math.max(1, vowelGroups ? vowelGroups.length : 1);
    var weight = syllables * 1.0 + alpha.length * 0.14;
    if (/[,;:]$/.test(raw)) weight += 0.25;
    if (/[.!?]$/.test(raw)) weight += 0.35;
    return Math.max(0.8, weight);
  }

  /**
   * Detect active speech islands from an AudioBuffer using an adaptive RMS noise floor.
   * Bridges brief voiceless plosive closures (<140ms) and drops tiny clicks (<40ms).
   */
  function detectSpeechIslands(audioBuffer, frameMs) {
    var durationSec = audioBuffer && Number.isFinite(audioBuffer.duration) ? audioBuffer.duration : 0;
    if (!audioBuffer || durationSec <= 0.05) {
      return durationSec > 0 ? [{ startSec: 0, endSec: durationSec }] : [];
    }
    var channel = audioBuffer.getChannelData(0);
    var sr = audioBuffer.sampleRate || 24000;
    var fMs = frameMs || 20;
    var frameLen = Math.max(64, Math.round((sr * fMs) / 1000));
    var frameSec = frameLen / sr;
    var rmsList = [];
    var peakRms = 0;

    for (var offset = 0; offset < channel.length; offset += frameLen) {
      var end = Math.min(channel.length, offset + frameLen);
      var len = end - offset;
      var sum = 0;
      for (var j = offset; j < end; j += 1) {
        var v = channel[j];
        sum += v * v;
      }
      var rms = Math.sqrt(sum / Math.max(1, len));
      if (rms > peakRms) peakRms = rms;
      rmsList.push(rms);
    }

    if (rmsList.length === 0 || peakRms < 0.0015) {
      return [{ startSec: 0, endSec: durationSec }];
    }

    var sorted = rmsList.slice().sort(function (a, b) { return a - b; });
    var noiseFloor = percentile(sorted, 0.15);
    var rawThreshold = Math.max(0.008, noiseFloor * 2.4, peakRms * 0.10);
    var threshold = Math.min(rawThreshold, peakRms * 0.45);

    var rawIslands = [];
    var inSpeech = false;
    var startIdx = 0;
    for (var i = 0; i < rmsList.length; i += 1) {
      var active = rmsList[i] >= threshold;
      if (active && !inSpeech) {
        inSpeech = true;
        startIdx = i;
      } else if (!active && inSpeech) {
        inSpeech = false;
        rawIslands.push({
          startSec: startIdx * frameSec,
          endSec: Math.min(durationSec, i * frameSec)
        });
      }
    }
    if (inSpeech) {
      rawIslands.push({
        startSec: startIdx * frameSec,
        endSec: durationSec
      });
    }

    if (rawIslands.length === 0) {
      return [{ startSec: 0, endSec: durationSec }];
    }

    // Bridge short intra-word plosive closures (<140ms)
    var bridged = [rawIslands[0]];
    for (var k = 1; k < rawIslands.length; k += 1) {
      var prev = bridged[bridged.length - 1];
      var cur = rawIslands[k];
      if (cur.startSec - prev.endSec < 0.14) {
        prev.endSec = cur.endSec;
      } else {
        bridged.push({ startSec: cur.startSec, endSec: cur.endSec });
      }
    }

    // Discard transient micro-clicks (<40ms) unless all islands are tiny
    var filtered = bridged.filter(function (isl) {
      return isl.endSec - isl.startSec >= 0.04;
    });
    if (filtered.length === 0) filtered = bridged;
    return filtered;
  }

  /**
   * Align a list of words across active speech islands weighted by syllable/character length.
   * Skips inter-island silences so word boundaries sit tightly on actual speech energy.
   * Returns Array<{ w, i, s, e }> with s/e in integer milliseconds.
   */
  function alignWordsToIslands(words, islands, durationSec) {
    var tokens = tokenizeWords(words);
    var durationMs = Math.max(0, Math.round((durationSec || 0) * 1000));
    if (tokens.length === 0 || durationMs <= 0) return [];

    var activeIslands =
      islands && islands.length > 0
        ? islands
        : [{ startSec: 0, endSec: durationSec }];

    var totalSpeechSec = 0;
    for (var a = 0; a < activeIslands.length; a += 1) {
      totalSpeechSec += Math.max(0.01, activeIslands[a].endSec - activeIslands[a].startSec);
    }
    if (totalSpeechSec <= 0.02) {
      activeIslands = [{ startSec: 0, endSec: durationSec }];
      totalSpeechSec = durationSec;
    }

    // Map cumulative speech-domain time [0..totalSpeechSec] -> actual audio timeline
    var islandBounds = [];
    var accSpeech = 0;
    for (var b = 0; b < activeIslands.length; b += 1) {
      var isl = activeIslands[b];
      var span = Math.max(0.01, isl.endSec - isl.startSec);
      islandBounds.push({
        speechStart: accSpeech,
        speechEnd: accSpeech + span,
        audioStart: isl.startSec,
        audioEnd: isl.endSec
      });
      accSpeech += span;
    }

    function mapSpeechTimeToAudio(t) {
      var clamped = clamp(t, 0, totalSpeechSec);
      for (var m = 0; m < islandBounds.length; m += 1) {
        var seg = islandBounds[m];
        if (clamped <= seg.speechEnd || m === islandBounds.length - 1) {
          var local = clamp(clamped - seg.speechStart, 0, seg.speechEnd - seg.speechStart);
          return seg.audioStart + local;
        }
      }
      return durationSec;
    }

    function findIslandIndex(t) {
      var clamped = clamp(t, 0, totalSpeechSec);
      for (var m = 0; m < islandBounds.length; m += 1) {
        if (clamped <= islandBounds[m].speechEnd || m === islandBounds.length - 1) return m;
      }
      return islandBounds.length - 1;
    }

    var weights = [];
    var totalWeight = 0;
    for (var i = 0; i < tokens.length; i += 1) {
      var w = estimateWordWeight(tokens[i]);
      weights.push(w);
      totalWeight += w;
    }
    if (totalWeight <= 0) totalWeight = tokens.length;

    var out = [];
    var cursor = 0;
    for (var idx = 0; idx < tokens.length; idx += 1) {
      var share = (weights[idx] / totalWeight) * totalSpeechSec;
      var speechStart = cursor;
      var speechEnd = idx === tokens.length - 1 ? totalSpeechSec : cursor + share;
      cursor = speechEnd;

      var startIsl = findIslandIndex(speechStart);
      var endIsl = findIslandIndex(Math.max(speechStart, speechEnd - 0.0001));
      var sSec = mapSpeechTimeToAudio(speechStart);
      var eSec = mapSpeechTimeToAudio(speechEnd);

      // If a single word straddles a long silence gap between islands, snap it to whichever
      // island holds the larger portion of that word so playback never cuts across dead air.
      if (startIsl !== endIsl) {
        var firstPart = islandBounds[startIsl].speechEnd - speechStart;
        var secondPart = speechEnd - islandBounds[endIsl].speechStart;
        if (secondPart > firstPart) {
          sSec = islandBounds[endIsl].audioStart;
          eSec = Math.max(sSec + 0.04, mapSpeechTimeToAudio(speechEnd));
        } else {
          eSec = Math.max(sSec + 0.04, islandBounds[startIsl].audioEnd);
        }
      }

      var sMs = clamp(Math.round(sSec * 1000), 0, durationMs);
      var eMs = clamp(Math.round(eSec * 1000), sMs, durationMs);
      if (eMs - sMs < 35 && sMs + 35 <= durationMs) {
        eMs = sMs + 35;
      }
      out.push({ w: tokens[idx], i: idx, s: sMs, e: eMs });
    }
    return out;
  }

  function countWordSyllables(word) {
    var parts = String(word || "").toLowerCase().split(/[-/]+/);
    var total = 0;
    var countedParts = 0;
    for (var i = 0; i < parts.length; i += 1) {
      var p = parts[i].replace(/[^a-z]/g, "");
      if (!p) continue;
      countedParts += 1;
      var vg = p.match(/[aeiouy]+/g);
      var syl = vg ? vg.length : 1;
      if (syl > 1 && /[^aeiouy]e$/.test(p) && !/[^aeiouy]le$/.test(p)) {
        syl -= 1;
      } else if (syl > 1 && /ed$/.test(p) && !/[td]ed$/.test(p)) {
        syl -= 1;
      }
      total += Math.max(1, syl);
    }
    return countedParts > 0 ? Math.max(1, total) : 1;
  }

  function fallbackProportionalAlignment(tokens, weights, startMs, endMs) {
    var n = tokens.length;
    if (n === 0) return [];
    var sBase = Math.max(0, Math.round(startMs || 0));
    var eBase = Math.max(sBase + n * 35, Math.round(endMs || 0));
    var span = Math.max(1, eBase - sBase);
    var totalW = 0;
    for (var i = 0; i < n; i += 1) totalW += weights[i] > 0 ? weights[i] : 1;
    if (!(totalW > 0)) totalW = n;
    var out = [];
    var cursor = sBase;
    for (var k = 0; k < n; k += 1) {
      var w = weights[k] > 0 ? weights[k] : 1;
      var next = k === n - 1 ? eBase : Math.round(cursor + (w / totalW) * span);
      var sMs = clamp(Math.round(cursor), 0, Math.max(0, eBase - 35));
      var eMs = Math.max(sMs + 35, next);
      out.push({ w: tokens[k], i: k, s: sMs, e: eMs });
      cursor = next;
    }
    return out;
  }

  /**
   * Align a list of words to an AudioBuffer via dynamic programming over 10ms smoothed RMS
   * energy frames, keeping <90ms intra-word plosive closures inside words and snapping word
   * boundaries onto >=90ms pauses and local energy minima.
   * Returns Array<{ w, i, s, e }> with s/e in integer milliseconds.
   */
  function alignWordsToBufferDp(audioBuffer, words) {
    var tokens = tokenizeWords(words);
    var n = tokens.length;
    if (!audioBuffer || typeof audioBuffer.getChannelData !== "function" || n === 0) {
      return [];
    }
    var pcm = audioBuffer.getChannelData(0);
    if (!pcm || pcm.length === 0) return [];

    var sr = Number(audioBuffer.sampleRate) > 0 ? Number(audioBuffer.sampleRate) : 24000;
    var durationSec = Number.isFinite(audioBuffer.duration) && audioBuffer.duration > 0
      ? audioBuffer.duration
      : pcm.length / sr;
    var durationMs = Math.max(0, Math.round(durationSec * 1000));
    if (durationMs <= 0) return [];

    // 1. Compute 10ms RMS frames, apply 3-tap [0.25, 0.5, 0.25] smoothing, normalize by peak
    var step = Math.max(64, Math.round(sr * 0.010));
    var raw = [];
    for (var off = 0; off < pcm.length; off += step) {
      var end = Math.min(pcm.length, off + step);
      var count = end - off;
      var sum = 0;
      for (var j = off; j < end; j += 1) {
        var v = pcm[j];
        sum += v * v;
      }
      raw.push(Math.sqrt(sum / Math.max(1, count)));
    }
    var len = raw.length;
    if (len === 0) return [];

    var sm = new Float64Array(len);
    var peak = 0;
    for (var f = 0; f < len; f += 1) {
      var prevVal = f > 0 ? raw[f - 1] : raw[f];
      var nextVal = f + 1 < len ? raw[f + 1] : raw[f];
      var sVal = 0.25 * prevVal + 0.5 * raw[f] + 0.25 * nextVal;
      sm[f] = sVal;
      if (sVal > peak) peak = sVal;
    }

    var weights = new Float64Array(n);
    var minDurs = new Int32Array(n);
    for (var k = 0; k < n; k += 1) {
      var syl = countWordSyllables(tokens[k]);
      var cleanLen = tokens[k].toLowerCase().replace(/[^a-z0-9]/g, "").length;
      weights[k] = 0.30 + syl * 0.85 + cleanLen * 0.05;
      minDurs[k] = clamp(syl * 14, 12, 42);
      if (tokens[k].indexOf("-") !== -1) {
        weights[k] += 0.65;
        minDurs[k] += 6;
      }
    }

    if (!(peak > 1e-9)) {
      return fallbackProportionalAlignment(tokens, weights, 0, durationMs);
    }

    var normPeak = peak || 1;
    var norm = new Float64Array(len);
    for (var f = 0; f < len; f += 1) {
      norm[f] = sm[f] / normPeak;
    }

    // 2. Trim leading (norm < 0.035) and trailing (norm < 0.030) silence frames to [s0, eN]
    var s0 = 0;
    while (s0 < len && norm[s0] < 0.035) s0 += 1;
    if (s0 >= len) {
      return fallbackProportionalAlignment(tokens, weights, 0, durationMs);
    }
    var eN = len - 1;
    while (eN > s0 && norm[eN] < 0.030) eN -= 1;
    s0 = Math.max(0, s0 - 1);
    eN = Math.min(len - 1, eN + 2);

    var spanFrames = eN - s0;
    if (spanFrames <= 0 || spanFrames < n) {
      return fallbackProportionalAlignment(tokens, weights, s0 * 10, Math.max((s0 + 1) * 10, eN * 10 || durationMs));
    }

    // 3. Compute silence-run lengths silLen[f] (norm < 0.04); only runs >= 9 (>=90ms) are pauses
    var silLen = new Int32Array(len);
    var scanIdx = 0;
    while (scanIdx < len) {
      if (norm[scanIdx] < 0.04) {
        var runEnd = scanIdx + 1;
        while (runEnd < len && norm[runEnd] < 0.04) runEnd += 1;
        var runLen = runEnd - scanIdx;
        for (var r = scanIdx; r < runEnd; r += 1) {
          silLen[r] = runLen;
        }
        scanIdx = runEnd;
      } else {
        silLen[scanIdx] = 0;
        scanIdx += 1;
      }
    }

    var active = new Uint8Array(len);
    for (var f = 0; f < len; f += 1) {
      active[f] = silLen[f] >= 9 ? 0 : 1;
    }

    // 4. Ensure total minDurFrames doesn't exceed eN - s0 by scaling down proportionally
    var sumMin = 0;
    for (var k = 0; k < n; k += 1) sumMin += minDurs[k];
    if (sumMin > spanFrames) {
      var scale = spanFrames / sumMin;
      var running = 0;
      for (var k = 0; k < n; k += 1) {
        var scaled = Math.max(1, Math.floor(minDurs[k] * scale));
        minDurs[k] = scaled;
        running += scaled;
      }
      while (running > spanFrames) {
        var reduced = false;
        for (var k = 0; k < n && running > spanFrames; k += 1) {
          if (minDurs[k] > 1) {
            minDurs[k] -= 1;
            running -= 1;
            reduced = true;
          }
        }
        if (!reduced) break;
      }
    }

    var preMin = new Int32Array(n + 1);
    for (var k = 0; k < n; k += 1) preMin[k + 1] = preMin[k] + minDurs[k];
    var remMin = new Int32Array(n + 1);
    for (var k = n - 1; k >= 0; k -= 1) remMin[k] = remMin[k + 1] + minDurs[k];

    // 5. Project cumulative weights onto cumAct across [s0, eN) to get preds[0..n]
    var cumAct = new Int32Array(len + 1);
    for (var f = 0; f < len; f += 1) {
      cumAct[f + 1] = cumAct[f] + active[f];
    }
    var totalAct = cumAct[eN] - cumAct[s0];
    if (totalAct <= 0) {
      for (var f = s0; f < eN; f += 1) active[f] = 1;
      for (var f = 0; f < len; f += 1) cumAct[f + 1] = cumAct[f] + active[f];
      totalAct = Math.max(1, cumAct[eN] - cumAct[s0]);
    }

    var cumWeights = new Float64Array(n + 1);
    for (var k = 0; k < n; k += 1) cumWeights[k + 1] = cumWeights[k] + weights[k];
    var totalWeight = cumWeights[n] || n;

    var preds = new Int32Array(n + 1);
    preds[0] = s0;
    preds[n] = eN;
    var actCursor = s0;
    for (var k = 1; k < n; k += 1) {
      var targetAct = cumAct[s0] + (cumWeights[k] / totalWeight) * totalAct;
      while (actCursor < eN && cumAct[actCursor] < targetAct) {
        actCursor += 1;
      }
      preds[k] = clamp(actCursor, s0 + preMin[k], eN - remMin[k]);
    }

    // 6. Dynamic programming over boundaries k = 1..n
    var punctRe = /[,;:—–.?!]$/;
    function computeBoundaryCost(k, c) {
      if (k === n) return 0;
      var silBonus = silLen[c] >= 7 ? -Math.min(0.85, (silLen[c] - 5) * 0.10) : 0;
      var prevHasPunct = punctRe.test(tokens[k - 1]);
      if (prevHasPunct && silLen[c] >= 10) {
        silBonus -= 1.8;
      } else if (!prevHasPunct && silLen[c] >= 14) {
        if ((k >= 2 && punctRe.test(tokens[k - 2])) || punctRe.test(tokens[k])) {
          silBonus += 0.95;
        }
      }
      var plosivePenalty = 0;
      if (silLen[c] >= 1 && silLen[c] <= 6) {
        var leftMax = 0;
        var lStart = Math.max(0, c - 5);
        for (var lj = lStart; lj < c; lj += 1) {
          if (norm[lj] > leftMax) leftMax = norm[lj];
        }
        var rightMax = 0;
        var rEnd = Math.min(len - 1, c + 5);
        for (var rj = c + 1; rj <= rEnd; rj += 1) {
          if (norm[rj] > rightMax) rightMax = norm[rj];
        }
        if (rightMax >= 0.28 && leftMax >= 0.16) {
          plosivePenalty = 0.85;
        }
      }
      return norm[c] * 3.0 + silBonus + plosivePenalty;
    }

    var dp = new Array(n + 1);
    dp[0] = [{ f: s0, cost: 0, prev: -1 }];

    for (var k = 1; k <= n; k += 1) {
      var prevLayer = dp[k - 1];
      var md = minDurs[k - 1];
      var expAct = (weights[k - 1] / totalWeight) * totalAct;
      var denom = Math.max(6, expAct);

      var cands = [];
      if (k === n) {
        cands.push(eN);
      } else {
        var minB = s0 + preMin[k];
        var maxB = eN - remMin[k];
        var lo = Math.max(minB, preds[k] - 90);
        var hi = Math.min(maxB, preds[k] + 90);
        if (lo > hi) {
          lo = minB;
          hi = maxB;
        }
        for (var c = lo; c <= hi; c += 1) {
          if (
            c === preds[k] ||
            silLen[c] >= 4 ||
            (c > 0 && c + 1 < len && norm[c] <= norm[c - 1] && norm[c] <= norm[c + 1])
          ) {
            cands.push(c);
          }
        }
        if (cands.length === 0) {
          cands.push(clamp(preds[k], lo, hi));
        }
      }

      var cur = [];
      for (var ci = 0; ci < cands.length; ci += 1) {
        var c = cands[ci];
        var vCost = computeBoundaryCost(k, c);
        var drift = k === n ? 0 : Math.pow((c - preds[k]) / 42, 2) * 0.25;

        var bestCost = Infinity;
        var bestPrev = -1;
        for (var pi = 0; pi < prevLayer.length; pi += 1) {
          var pState = prevLayer[pi];
          var p = pState.f;
          if (c - p < md) continue;
          var actSpan = Math.max(1, cumAct[c] - cumAct[p]);
          var ratio = actSpan / denom;
          if (ratio < 0.52 || ratio > 1.95) continue;
          var stretch = Math.pow(Math.log(ratio), 2) * 2.1;
          var total = pState.cost + vCost + drift + stretch;
          if (total < bestCost) {
            bestCost = total;
            bestPrev = pi;
          }
        }
        if (bestPrev >= 0) {
          cur.push({ f: c, cost: bestCost, prev: bestPrev });
        }
      }

      if (cur.length === 0) {
        var fbCands = cands.slice();
        if (k < n) {
          var predClamped = clamp(preds[k], s0 + preMin[k], eN - remMin[k]);
          if (fbCands.indexOf(predClamped) < 0) fbCands.push(predClamped);
        }
        for (var ci = 0; ci < fbCands.length; ci += 1) {
          var c = fbCands[ci];
          var vCost = computeBoundaryCost(k, c);
          var drift = k === n ? 0 : Math.pow((c - preds[k]) / 42, 2) * 0.25;
          var bestCost = Infinity;
          var bestPrev = -1;
          for (var pi = 0; pi < prevLayer.length; pi += 1) {
            var pState = prevLayer[pi];
            var p = pState.f;
            if (c - p < md) continue;
            var actSpan = Math.max(1, cumAct[c] - cumAct[p]);
            var ratio = clamp(actSpan / denom, 0.1, 10.0);
            var stretch = Math.pow(Math.log(ratio), 2) * 2.1 + 4.0;
            var total = pState.cost + vCost + drift + stretch;
            if (total < bestCost) {
              bestCost = total;
              bestPrev = pi;
            }
          }
          if (bestPrev >= 0) {
            cur.push({ f: c, cost: bestCost, prev: bestPrev });
          }
        }
      }

      if (cur.length === 0) {
        var byFrame = new Map();
        var minAllowed = k === n ? eN : s0 + preMin[k];
        var maxAllowed = k === n ? eN : eN - remMin[k];
        for (var pi = 0; pi < prevLayer.length; pi += 1) {
          var pState = prevLayer[pi];
          var targetF = k === n ? eN : clamp(Math.max(pState.f + md, preds[k]), minAllowed, maxAllowed);
          var actSpan = Math.max(1, cumAct[targetF] - cumAct[pState.f]);
          var ratio = clamp(actSpan / denom, 0.1, 10.0);
          var total = pState.cost + Math.pow(Math.log(ratio), 2) * 2.1 + 8.0;
          var existing = byFrame.get(targetF);
          if (!existing || total < existing.cost) {
            byFrame.set(targetF, { f: targetF, cost: total, prev: pi });
          }
        }
        cur = Array.from(byFrame.values());
      }

      dp[k] = cur;
    }

    var b = new Array(n + 1);
    var lastLayer = dp[n];
    var bestEndIdx = 0;
    for (var li = 1; li < lastLayer.length; li += 1) {
      if (lastLayer[li].cost < lastLayer[bestEndIdx].cost) bestEndIdx = li;
    }
    var traceIdx = bestEndIdx;
    for (var k = n; k >= 0; k -= 1) {
      var st = dp[k][traceIdx];
      b[k] = st.f;
      traceIdx = st.prev;
    }

    // 7. Trim leading (norm < 0.030) and trailing (norm < 0.025) silence inside each [b[k], b[k+1]]
    var out = [];
    for (var k = 0; k < n; k += 1) {
      var rawWs = b[k];
      var rawWe = b[k + 1];
      var ws = rawWs;
      var we = rawWe;
      while (ws < we && norm[ws] < 0.030) ws += 1;
      while (we > ws && norm[we] < 0.025) we -= 1;
      if (ws >= rawWe) {
        ws = rawWs;
        we = rawWe;
      }
      var sMs = ws * 10;
      var eMs = Math.max(sMs + 35, we * 10);
      out.push({
        w: tokens[k],
        i: k,
        s: sMs,
        e: eMs
      });
    }
    return out;
  }

  function resolveFreshSameOriginTimingsUrl(timingsUrl) {
    var raw = String(timingsUrl || "").trim();
    if (!raw || /^\/assets\/audio\//i.test(raw)) return null;
    var loc = typeof location !== "undefined" ? location : (global && global.location ? global.location : null);
    if (!loc || !/^https?:$/i.test(String(loc.protocol || ""))) return null;
    if (loc.origin && raw.indexOf(loc.origin + "/assets/audio/") === 0) return null;
    var m = raw.match(/\/pte-prep-audio\/([^/?#]+\.timings\.json)(?:\?.*)?$/i);
    return m ? "/assets/audio/" + m[1] + "?v=v2-live-11" : null;
  }

  function normalizeTimingsPayload(raw, fallbackDurationMs) {
    if (!raw || typeof raw !== "object") return null;
    var rawWords = Array.isArray(raw.words) ? raw.words : Array.isArray(raw) ? raw : null;
    var rawScenes = Array.isArray(raw.scenes) ? raw.scenes : undefined;
    if ((!rawWords || rawWords.length === 0) && (!rawScenes || rawScenes.length === 0)) return null;
    var words = [];
    var maxEnd = 0;
    if (rawWords) {
      for (var i = 0; i < rawWords.length; i += 1) {
        var item = rawWords[i];
        if (!item || typeof item !== "object") continue;
        var w = String(item.w != null ? item.w : item.word != null ? item.word : "").trim();
        if (!w) continue;
        var s = Number(item.s != null ? item.s : item.startMs != null ? item.startMs : item.start != null ? item.start * 1000 : NaN);
        var e = Number(item.e != null ? item.e : item.endMs != null ? item.endMs : item.end != null ? item.end * 1000 : NaN);
        if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
        s = Math.max(0, Math.round(s));
        e = Math.max(s, Math.round(e));
        if (e > maxEnd) maxEnd = e;
        words.push({
          i: Number.isFinite(Number(item.i)) ? Number(item.i) : words.length,
          w: w,
          s: s,
          e: e
        });
      }
    }
    if (words.length === 0 && (!rawScenes || rawScenes.length === 0)) return null;
    var dur = Number(raw.durationMs);
    return {
      durationMs: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : Math.max(maxEnd, Math.round(fallbackDurationMs || 0)),
      words: words,
      speakerTurns: Array.isArray(raw.speakerTurns) ? raw.speakerTurns : undefined,
      scenes: rawScenes,
      aligned: typeof raw.aligned === "string" ? raw.aligned : null,
      source: "manifest"
    };
  }

  function findWordIndexAtMs(words, ms) {
    if (!words || words.length === 0) return -1;
    var lo = 0;
    var hi = words.length - 1;
    var best = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      var w = words[mid];
      if (ms < w.s) {
        hi = mid - 1;
      } else if (ms > w.e) {
        best = mid;
        lo = mid + 1;
      } else {
        return mid;
      }
    }
    // Between words: keep the word just spoken if within 220ms, else -1 before first word
    if (best >= 0 && ms <= words[best].e + 220) return best;
    return -1;
  }

  function pickRecorderMime() {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      return "";
    }
    var candidates = [
      "audio/webm;codecs=opus",
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/ogg;codecs=opus",
      "audio/webm"
    ];
    for (var i = 0; i < candidates.length; i += 1) {
      try {
        if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
      } catch (_err) {}
    }
    return "";
  }

  function isAutoplayBlockedError(err) {
    if (!err) return false;
    var name = String(err.name || "");
    var msg = String(err.message || "");
    return name === "NotAllowedError" || /notallowed|interact|autoplay|user gesture/i.test(msg);
  }

  // -------------------------------------------------------------------------
  // Engine Factory
  // -------------------------------------------------------------------------

  function createEngine(initialConfig) {
    var cfgFromWindow = (global && global.SYFOUR_PTE_CONFIG) || {};
    var config = {
      audioBase: String(cfgFromWindow.audioBase || "/audio").replace(/\/+$/, ""),
      apiBase: String(cfgFromWindow.apiBase || "").replace(/\/+$/, ""),
      ttsEndpoint: "/api/tts",
      manifestUrl: null,
      cacheSize: 6,
      userRecordingCacheSize: 8,
      volume: 0.9,
      learnerId: null,
      getAuthHeaders: null
    };

    function applyConfig(opts) {
      if (!opts || typeof opts !== "object") return;
      if (typeof opts.audioBase === "string") config.audioBase = opts.audioBase.replace(/\/+$/, "");
      if (typeof opts.apiBase === "string") config.apiBase = opts.apiBase.replace(/\/+$/, "");
      if (typeof opts.ttsEndpoint === "string") config.ttsEndpoint = opts.ttsEndpoint;
      if (typeof opts.manifestUrl === "string" || opts.manifestUrl === null) config.manifestUrl = opts.manifestUrl;
      if (Number.isFinite(Number(opts.cacheSize)) && Number(opts.cacheSize) >= 1) {
        config.cacheSize = Math.floor(Number(opts.cacheSize));
      }
      if (Number.isFinite(Number(opts.userRecordingCacheSize)) && Number(opts.userRecordingCacheSize) >= 1) {
        config.userRecordingCacheSize = Math.floor(Number(opts.userRecordingCacheSize));
      }
      if (Number.isFinite(Number(opts.volume))) {
        setVolume(Number(opts.volume));
      }
      if (typeof opts.learnerId === "string" || opts.learnerId === null) config.learnerId = opts.learnerId;
      if (typeof opts.getAuthHeaders === "function" || opts.getAuthHeaders === null) {
        config.getAuthHeaders = opts.getAuthHeaders;
      }
    }

    // -----------------------------------------------------------------------
    // 1. Shared Singleton AudioContext + Unlock + playBeep
    // -----------------------------------------------------------------------

    var sharedCtx = null;
    var masterGain = null;
    var gestureBound = false;

    function getAudioContext() {
      if (sharedCtx && sharedCtx.state !== "closed") return sharedCtx;
      var Ctx = global && (global.AudioContext || global.webkitAudioContext);
      if (!Ctx) return null;
      try {
        sharedCtx = new Ctx();
        masterGain = sharedCtx.createGain();
        masterGain.gain.value = clamp(config.volume, 0, 1);
        masterGain.connect(sharedCtx.destination);
        bindUnlockGestures();
        return sharedCtx;
      } catch (_err) {
        return null;
      }
    }

    function bindUnlockGestures() {
      if (gestureBound || typeof document === "undefined" || !document.addEventListener) return;
      gestureBound = true;
      var onGesture = function () {
        if (!sharedCtx) return;
        if (sharedCtx.state === "suspended" || sharedCtx.state === "interrupted") {
          try {
            sharedCtx.resume().catch(function () {});
          } catch (_e) {}
        }
      };
      var events = ["pointerdown", "touchstart", "keydown"];
      for (var i = 0; i < events.length; i += 1) {
        try {
          document.addEventListener(events[i], onGesture, { passive: true, capture: true });
        } catch (_e) {}
      }
    }

    async function unlockAudio() {
      var ctx = getAudioContext();
      if (!ctx) return false;
      if (ctx.state === "running") return true;
      try {
        await ctx.resume();
      } catch (_err) {}
      if (ctx.state === "running") return true;
      // iOS Safari subtle silent buffer unlock
      try {
        var silent = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
        var src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        if (ctx.state !== "running") await ctx.resume();
      } catch (_err) {}
      return ctx.state === "running";
    }

    function decodeAudioBuffer(ctx, arrayBuffer) {
      return new Promise(function (resolve, reject) {
        if (!ctx || !arrayBuffer) {
          reject(new Error("decode_unavailable"));
          return;
        }
        var copy = arrayBuffer.slice(0);
        var settled = false;
        var ok = function (decoded) {
          if (settled) return;
          settled = true;
          resolve(decoded);
        };
        var fail = function (err) {
          if (settled) return;
          settled = true;
          reject(err || new Error("decode_failed"));
        };
        try {
          var maybePromise = ctx.decodeAudioData(copy, ok, fail);
          if (maybePromise && typeof maybePromise.then === "function") {
            maybePromise.then(ok, fail);
          }
        } catch (err) {
          fail(err);
        }
      });
    }

    /**
     * Play a clean PTE start/end cue tone using the shared singleton AudioContext.
     * Resolves AFTER the beep finishes PLUS `decayBufferMs` (default 80ms) acoustic decay
     * buffer so a subsequently opened microphone never records the beep tail.
     */
    function playBeep(freq, durationMs, options) {
      var hz = Number.isFinite(Number(freq)) && Number(freq) > 40 ? Number(freq) : 880;
      var durMs = Number.isFinite(Number(durationMs)) && Number(durationMs) >= 30 ? Number(durationMs) : 260;
      var opts = options && typeof options === "object" ? options : {};
      var decayMs = Number.isFinite(Number(opts.decayBufferMs)) && Number(opts.decayBufferMs) >= 0 ? Number(opts.decayBufferMs) : 80;
      var peakGain = Number.isFinite(Number(opts.gain)) ? clamp(Number(opts.gain), 0.01, 0.5) : 0.12;

      return new Promise(function (resolve) {
        var ctx = getAudioContext();
        if (!ctx || !masterGain) {
          setTimeout(resolve, durMs + decayMs);
          return;
        }

        var startBeep = function () {
          if (!ctx || ctx.state !== "running") {
            setTimeout(resolve, durMs + decayMs);
            return;
          }
          try {
            var now = ctx.currentTime;
            var durSec = durMs / 1000;
            var attackSec = Math.min(0.008, durSec * 0.15);
            var releaseSec = Math.min(0.035, durSec * 0.3);

            var osc = ctx.createOscillator();
            var g = ctx.createGain();
            osc.type = opts.type || "sine";
            osc.frequency.setValueAtTime(hz, now);

            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(peakGain, now + attackSec);
            g.gain.setValueAtTime(peakGain, now + Math.max(attackSec, durSec - releaseSec));
            g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

            osc.connect(g);
            g.connect(masterGain);

            var done = false;
            var finish = function () {
              if (done) return;
              done = true;
              try { osc.disconnect(); } catch (_e) {}
              try { g.disconnect(); } catch (_e) {}
              setTimeout(resolve, decayMs);
            };
            osc.onended = finish;
            osc.start(now);
            osc.stop(now + durSec + 0.012);
            // Safety timer in case tab backgrounding delays onended
            setTimeout(finish, durMs + 60);
          } catch (_err) {
            setTimeout(resolve, durMs + decayMs);
          }
        };

        if (ctx.state === "running") {
          startBeep();
        } else {
          unlockAudio().then(startBeep, function () {
            setTimeout(resolve, durMs + decayMs);
          });
        }
      });
    }

    // -----------------------------------------------------------------------
    // 2. Manifest + 6-Slot LRU AudioBuffer Cache + Timings Cache
    // -----------------------------------------------------------------------

    var bufferCache = new Map();       // Map<string, AudioBuffer> (LRU)
    var bufferInFlight = new Map();    // Map<string, Promise<AudioBuffer>>
    var timingsCache = new Map();      // Map<string, TimingManifest>
    var timingsInFlight = new Map();   // Map<string, Promise<TimingManifest|null>>
    var dpAlignmentCache = typeof WeakMap === "function" ? new WeakMap() : null; // WeakMap<AudioBuffer, Map<string, Array>>
    var manifestData = null;
    var manifestPromise = null;
    var cacheHits = 0;
    var cacheMisses = 0;

    function cacheGet(key) {
      if (!key || !bufferCache.has(key)) return null;
      var buf = bufferCache.get(key);
      bufferCache.delete(key);
      bufferCache.set(key, buf);
      cacheHits += 1;
      return buf;
    }

    function cacheSet(key, buffer) {
      if (!key || !buffer) return;
      if (bufferCache.has(key)) bufferCache.delete(key);
      bufferCache.set(key, buffer);
      while (bufferCache.size > config.cacheSize) {
        var oldestKey = bufferCache.keys().next().value;
        if (oldestKey === undefined) break;
        bufferCache.delete(oldestKey);
      }
    }

    function isDirectUrl(str) {
      return /^(?:https?:\/\/|\/|blob:|data:)/i.test(String(str || ""));
    }

    function joinAudioPath(relPath) {
      if (!relPath) return null;
      if (isDirectUrl(relPath)) return relPath;
      return config.audioBase + "/" + String(relPath).replace(/^\/+/, "");
    }

    function loadManifest(customUrl) {
      if (manifestData && !customUrl) return Promise.resolve(manifestData);
      if (manifestPromise && !customUrl) return manifestPromise;
      if (typeof fetch !== "function") return Promise.resolve(null);
      var target = customUrl || config.manifestUrl || (config.audioBase + "/manifest.json");
      var p = fetch(target, { cache: "default" })
        .then(function (res) {
          if (!res.ok) return null;
          return res.json();
        })
        .then(function (json) {
          if (json && typeof json === "object" && json.clips && typeof json.clips === "object") {
            manifestData = json;
            return manifestData;
          }
          return null;
        })
        .catch(function () {
          return null;
        })
        .finally(function () {
          if (!customUrl && !manifestData) manifestPromise = null;
        });
      if (!customUrl) manifestPromise = p;
      return p;
    }

    function getManifest() {
      return manifestData;
    }

    function getManifestEntry(clipId) {
      if (!manifestData || !manifestData.clips || !clipId) return null;
      return manifestData.clips[clipId] || null;
    }

    function isTeachNepaliClipId(clipId) {
      return /^teach-ne-[a-z0-9-]+$/i.test(String(clipId || "").trim());
    }

    function hasStaticClip(clipId, accent) {
      if (isTeachNepaliClipId(clipId)) return true;
      var entry = getManifestEntry(clipId);
      if (!entry) return false;
      if (accent && entry.accents && entry.accents[accent]) {
        return Boolean(entry.accents[accent].mp3 || entry.accents[accent].wav);
      }
      return Boolean(entry.mp3 || entry.wav);
    }

    function resolveClipUrl(clipIdOrUrl, accent) {
      var input = String(clipIdOrUrl || "").trim();
      if (!input) {
        return { clipId: null, url: null, fallbackUrl: null, timingsUrl: null, inManifest: false, knownMissing: false, accentMatched: true };
      }
      if (isTeachNepaliClipId(input)) {
        return {
          clipId: input,
          url: "/assets/audio/" + input + ".mp3?v=v2-live-13",
          fallbackUrl: null,
          timingsUrl: "/assets/audio/" + input + ".timings.json?v=v2-live-13",
          inManifest: true,
          knownMissing: false,
          clipAccent: "ne-NP",
          accentMatched: true
        };
      }
      if (isDirectUrl(input)) {
        var timingsGuess = /\.(?:mp3|wav|ogg|m4a)(?:\?.*)?$/i.test(input)
          ? input.replace(/\.(?:mp3|wav|ogg|m4a)(\?.*)?$/i, ".timings.json$1")
          : null;
        return {
          clipId: null,
          url: input,
          fallbackUrl: (/\.mp3(?:\?.*)?$/i.test(input) && !/\/teach-ne-[a-z0-9-]+\.mp3/i.test(input))
            ? input.replace(/\.mp3(\?.*)?$/i, ".wav$1")
            : null,
          timingsUrl: timingsGuess,
          inManifest: false,
          knownMissing: false,
          accentMatched: true
        };
      }

      if (manifestData && manifestData.clips) {
        var entry = manifestData.clips[input] || null;
        if (!entry) {
          // Manifest is loaded and does not list this clipId — skip wasted static 404 probe
          return {
            clipId: input,
            url: null,
            fallbackUrl: null,
            timingsUrl: null,
            inManifest: false,
            knownMissing: true,
            accentMatched: true
          };
        }
        var hasVariant = Boolean(accent && entry.accents && entry.accents[accent]);
        var variant = hasVariant ? entry.accents[accent] : null;
        var entryAccent = entry.accent || "en-AU";
        var accentMatched = Boolean(hasVariant || !accent || accent === entryAccent);
        var primaryFile = (variant && (variant.mp3 || variant.wav)) || entry.mp3 || entry.wav || null;
        var secondaryFile =
          variant && variant.mp3 && variant.wav
            ? variant.wav
            : !variant && entry.mp3 && entry.wav
              ? entry.wav
              : null;
        var timingsFile = (variant && variant.timings) || entry.timings || null;
        return {
          clipId: input,
          url: joinAudioPath(primaryFile),
          fallbackUrl: joinAudioPath(secondaryFile),
          timingsUrl: joinAudioPath(timingsFile),
          clipAccent: hasVariant ? accent : entryAccent,
          accentMatched: accentMatched,
          inManifest: Boolean(primaryFile),
          knownMissing: !primaryFile
        };
      }

      // Manifest not loaded yet: prefer compressed .mp3 with direct .wav fallback (ZERO HEAD probes)
      var encoded = encodeURIComponent(input);
      return {
        clipId: input,
        url: config.audioBase + "/" + encoded + ".mp3",
        fallbackUrl: config.audioBase + "/" + encoded + ".wav",
        timingsUrl: config.audioBase + "/" + encoded + ".timings.json",
        inManifest: false,
        knownMissing: false,
        accentMatched: true
      };
    }

    function raceWithAbort(promise, signal) {
      if (!signal) return promise;
      if (signal.aborted) {
        var earlyErr = new Error("aborted");
        earlyErr.name = "AbortError";
        return Promise.reject(earlyErr);
      }
      return new Promise(function (resolve, reject) {
        var onAbort = function () {
          var err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        };
        if (typeof signal.addEventListener === "function") {
          signal.addEventListener("abort", onAbort, { once: true });
        }
        promise.then(
          function (val) {
            if (typeof signal.removeEventListener === "function") {
              signal.removeEventListener("abort", onAbort);
            }
            if (signal.aborted) {
              onAbort();
              return;
            }
            resolve(val);
          },
          function (err) {
            if (typeof signal.removeEventListener === "function") {
              signal.removeEventListener("abort", onAbort);
            }
            reject(err);
          }
        );
      });
    }

    function fetchAndDecodeUrl(url, signal) {
      var cached = cacheGet(url);
      if (cached) return Promise.resolve(cached);

      // Always deduplicate concurrent in-flight fetches (even when caller supplies an AbortSignal)
      if (bufferInFlight.has(url)) {
        return raceWithAbort(bufferInFlight.get(url), signal);
      }

      cacheMisses += 1;
      var ctx = getAudioContext();
      if (!ctx) {
        return Promise.reject(new Error("audio_context_unavailable"));
      }

      var sharedWork = fetch(url)
        .then(function (res) {
          if (!res.ok) {
            var err = new Error("audio_http_" + res.status);
            err.status = res.status;
            throw err;
          }
          return res.arrayBuffer();
        })
        .then(function (ab) {
          return decodeAudioBuffer(ctx, ab);
        })
        .then(function (decoded) {
          cacheSet(url, decoded);
          return decoded;
        });

      bufferInFlight.set(url, sharedWork);
      sharedWork.finally(function () {
        if (bufferInFlight.get(url) === sharedWork) bufferInFlight.delete(url);
      });
      // Prevent unhandled rejection if caller aborts before sharedWork rejects (e.g., 404)
      sharedWork.catch(function () {});

      return raceWithAbort(sharedWork, signal);
    }

    /**
     * Preload an audio URL or clipId into the 6-slot LRU AudioBuffer cache.
     * Zero HEAD probes; deduplicates concurrent fetches; falls back from .mp3 -> .wav on 404.
     */
    async function preload(urlOrOpts) {
      var opts = typeof urlOrOpts === "string" ? { url: urlOrOpts } : (urlOrOpts || {});
      var resolved = opts.url
        ? resolveClipUrl(opts.url, opts.accent)
        : opts.clipId
          ? resolveClipUrl(opts.clipId, opts.accent)
          : { url: null, fallbackUrl: null, timingsUrl: null };
      var primaryUrl = resolved.url;
      var fallbackUrl = opts.fallbackUrl !== undefined ? opts.fallbackUrl : resolved.fallbackUrl;
      if (!primaryUrl) return null;

      var cached = cacheGet(primaryUrl) || (fallbackUrl ? cacheGet(fallbackUrl) : null);
      if (cached) return cached;

      try {
        var buf = await fetchAndDecodeUrl(primaryUrl, opts.signal);
        return buf;
      } catch (err) {
        if (err && err.name === "AbortError") {
          if (opts.throwOnError) throw err;
          return null;
        }
        if (fallbackUrl && fallbackUrl !== primaryUrl && (!err || err.status === 404 || err.status === 415)) {
          try {
            var fbBuf = await fetchAndDecodeUrl(fallbackUrl, opts.signal);
            cacheSet(primaryUrl, fbBuf);
            return fbBuf;
          } catch (err2) {
            if (opts.throwOnError) throw err2;
            return null;
          }
        }
        if (opts.throwOnError) throw err;
        return null;
      }
    }

    /**
     * Non-blocking background prefetch of the next clip (+ optional timings JSON).
     */
    function prefetchNext(urlOrClipId, opts) {
      if (!urlOrClipId) return;
      var o = opts && typeof opts === "object" ? opts : {};
      var resolved = resolveClipUrl(urlOrClipId, o.accent);
      if (resolved.url && !bufferCache.has(resolved.url) && !bufferInFlight.has(resolved.url)) {
        preload({ url: resolved.url, fallbackUrl: resolved.fallbackUrl }).catch(function () {});
      }
      var tUrl = o.timingsUrl || resolved.timingsUrl;
      if (tUrl && !timingsCache.has(tUrl) && !timingsInFlight.has(tUrl)) {
        loadTimings(tUrl).catch(function () {});
      }
    }

    function alignWordsToBuffer(audioBuffer, words) {
      var tokens = tokenizeWords(words);
      if (!audioBuffer || typeof audioBuffer.getChannelData !== "function" || tokens.length === 0) {
        return [];
      }
      var joinedKey = tokens.join(" ");
      var byWords = null;
      if (dpAlignmentCache && (typeof audioBuffer === "object" || typeof audioBuffer === "function")) {
        byWords = dpAlignmentCache.get(audioBuffer);
        if (byWords && byWords.has(joinedKey)) {
          return byWords.get(joinedKey);
        }
      }
      var aligned = alignWordsToBufferDp(audioBuffer, tokens);
      if (aligned && aligned.length > 0 && dpAlignmentCache && (typeof audioBuffer === "object" || typeof audioBuffer === "function")) {
        if (!byWords) {
          byWords = new Map();
          dpAlignmentCache.set(audioBuffer, byWords);
        }
        byWords.set(joinedKey, aligned);
      }
      return aligned;
    }

    function buildFallbackTimings(audioBuffer, text) {
      if (!audioBuffer || !text) return null;
      var words = tokenizeWords(text);
      if (words.length === 0) return null;
      var aligned = alignWordsToBuffer(audioBuffer, words);
      if (!aligned || aligned.length !== words.length) {
        var islands = detectSpeechIslands(audioBuffer, 20);
        aligned = alignWordsToIslands(words, islands, audioBuffer.duration);
      }
      return {
        durationMs: Math.round(audioBuffer.duration * 1000),
        words: aligned,
        source: "estimated"
      };
    }

    function fetchAndNormalizeTimings(url, fallbackDurationMs) {
      if (typeof fetch !== "function") return Promise.resolve(null);
      return fetch(url, { cache: "default" })
        .then(function (res) {
          if (!res || !res.ok) return null;
          return res.json();
        })
        .then(function (json) {
          return normalizeTimingsPayload(json, fallbackDurationMs);
        })
        .catch(function () {
          return null;
        });
    }

    /**
     * Load word-boundary timings JSON (cached in Map). If missing/404, gracefully builds
     * fallback active-speech-energy word spans from `fallbackAudioBuffer` + `fallbackText`.
     */
    async function loadTimings(timingsUrl, fallbackAudioBuffer, fallbackText) {
      if (timingsUrl && timingsCache.has(timingsUrl)) {
        var cached = timingsCache.get(timingsUrl);
        if (cached) return cached;
        // Negative-cached 404 -> build fallback if buffer + text now available
        if (fallbackAudioBuffer && fallbackText) {
          return buildFallbackTimings(fallbackAudioBuffer, fallbackText);
        }
        return null;
      }

      if (timingsUrl) {
        var req = timingsInFlight.get(timingsUrl);
        if (!req) {
          var fallbackDurMs = fallbackAudioBuffer ? fallbackAudioBuffer.duration * 1000 : 0;
          var sameOriginUrl = resolveFreshSameOriginTimingsUrl(timingsUrl);
          req = (sameOriginUrl
            ? fetchAndNormalizeTimings(sameOriginUrl, fallbackDurMs).then(function (norm) {
                if (norm) return norm;
                return fetchAndNormalizeTimings(timingsUrl, fallbackDurMs);
              })
            : fetchAndNormalizeTimings(timingsUrl, fallbackDurMs)
          )
            .then(function (normalized) {
              timingsCache.set(timingsUrl, normalized);
              return normalized;
            })
            .catch(function () {
              timingsCache.set(timingsUrl, null);
              return null;
            })
            .finally(function () {
              if (timingsInFlight.get(timingsUrl) === req) timingsInFlight.delete(timingsUrl);
            });
          timingsInFlight.set(timingsUrl, req);
        }
        var loaded = await req;
        if (loaded) return loaded;
      }

      if (fallbackAudioBuffer && fallbackText) {
        return buildFallbackTimings(fallbackAudioBuffer, fallbackText);
      }
      return null;
    }

    function getCachedBuffer(key) {
      return cacheGet(key);
    }

    function clearCache() {
      bufferCache.clear();
      timingsCache.clear();
      dpAlignmentCache = typeof WeakMap === "function" ? new WeakMap() : null;
    }

    function getCacheStats() {
      return {
        size: bufferCache.size,
        maxSize: config.cacheSize,
        keys: Array.from(bufferCache.keys()),
        timingsCached: timingsCache.size,
        hits: cacheHits,
        misses: cacheMisses
      };
    }

    // -----------------------------------------------------------------------
    // 3. Passage Playback State Machine (True Pause/Resume, Strict Cancellation)
    // -----------------------------------------------------------------------

    var playbackId = 0;
    var activeAbortController = null;
    var activeSource = null;
    var activePassageGain = null;
    var activeBuffer = null;
    var activeCallbacks = null;
    var activeBeepEnding = false;
    var activeLoopGapMs = 800;
    var activeSpeechUtterance = null;
    var activeRafId = null;
    var activeLoopTimer = null;
    var activeFallbackTimer = null;
    var sourceStartCtxTime = 0;
    var sourceStartOffsetSec = 0;
    var sourceRate = 1.0;

    var state = {
      status: "idle", // "idle" | "loading" | "playing" | "paused"
      clipId: null,
      url: null,
      offsetSec: 0,
      durationSec: 0,
      rate: 1.0,
      volume: config.volume,
      loop: false,
      activeWordIdx: -1,
      playbackId: 0,
      timings: null,
      error: null
    };

    var listeners = new Set();
    var transientAudioEls = new Set();
    var boundMediaSession = null;
    var lifecycleBound = false;

    function getMediaSession() {
      try {
        var nav = (global && global.navigator) || (typeof navigator !== "undefined" ? navigator : null);
        if (nav && "mediaSession" in nav && nav.mediaSession) return nav.mediaSession;
      } catch (_e) {}
      return null;
    }

    function clearMediaSessionIfIdle() {
      var ms = getMediaSession();
      if (!ms) return;
      if (state.status !== "playing") {
        try { ms.playbackState = "none"; } catch (_e) {}
        try {
          if ("metadata" in ms && ms.metadata !== null) ms.metadata = null;
        } catch (_e) {}
      }
    }

    function syncMediaSessionPlaybackState() {
      var ms = getMediaSession();
      if (!ms) return;
      try {
        if (state.status === "playing") {
          ms.playbackState = "playing";
        } else if (state.status === "paused") {
          ms.playbackState = "paused";
        } else if (transientAudioEls.size === 0) {
          ms.playbackState = "none";
        }
      } catch (_e) {}
    }

    function cleanupTransientAudioEl(el) {
      if (!el) return;
      try {
        if (typeof el.pause === "function") el.pause();
      } catch (_e) {}
      try {
        if (typeof el.removeAttribute === "function") el.removeAttribute("src");
        else if ("src" in el) el.src = "";
      } catch (_e) {}
      try {
        if ("srcObject" in el && el.srcObject) el.srcObject = null;
      } catch (_e) {}
      try {
        if (typeof el.load === "function") el.load();
      } catch (_e) {}
    }

    function ensureMediaSessionHandlers() {
      var ms = getMediaSession();
      if (!ms || ms === boundMediaSession) return;
      boundMediaSession = ms;
      if (typeof ms.setActionHandler !== "function") return;
      try {
        ms.setActionHandler("play", function () {
          if (state.status === "paused" && activeBuffer) {
            resume();
            return;
          }
          releaseAllTransientAudio();
        });
      } catch (_e) {}
      try {
        ms.setActionHandler("pause", function () {
          if (state.status === "playing") {
            pause();
          } else {
            clearMediaSessionIfIdle();
          }
        });
      } catch (_e) {}
      try {
        ms.setActionHandler("stop", function () {
          stop();
          releaseAllTransientAudio();
        });
      } catch (_e) {}
    }

    function releaseAllTransientAudio() {
      ensureMediaSessionHandlers();
      var entries = Array.from(transientAudioEls);
      transientAudioEls.clear();
      for (var i = 0; i < entries.length; i += 1) {
        var entry = entries[i];
        if (!entry) continue;
        entry.released = true;
        if (entry.el && entry.onEnded && typeof entry.el.removeEventListener === "function") {
          try { entry.el.removeEventListener("ended", entry.onEnded); } catch (_e) {}
        }
        cleanupTransientAudioEl(entry.el);
        if (typeof entry.onCleanup === "function") {
          try { entry.onCleanup(); } catch (_e) {}
        }
      }
      clearMediaSessionIfIdle();
    }

    function registerTransientAudio(audioEl, onCleanup) {
      ensureMediaSessionHandlers();
      if (!audioEl || typeof audioEl !== "object") {
        return function () {};
      }

      transientAudioEls.forEach(function (existing) {
        if (existing && existing.el === audioEl) {
          if (existing.onEnded && typeof audioEl.removeEventListener === "function") {
            try { audioEl.removeEventListener("ended", existing.onEnded); } catch (_e) {}
          }
          transientAudioEls.delete(existing);
        }
      });

      var entry = {
        el: audioEl,
        onCleanup: typeof onCleanup === "function" ? onCleanup : null,
        released: false,
        onEnded: null
      };

      var onEnded = function () {
        if (entry.released) return;
        entry.released = true;
        if (typeof audioEl.removeEventListener === "function") {
          try { audioEl.removeEventListener("ended", onEnded); } catch (_e) {}
        }
        transientAudioEls.delete(entry);
        cleanupTransientAudioEl(audioEl);
        clearMediaSessionIfIdle();
      };
      entry.onEnded = onEnded;

      if (typeof audioEl.addEventListener === "function") {
        try { audioEl.addEventListener("ended", onEnded); } catch (_e) {}
      } else {
        var prevOnEnded = typeof audioEl.onended === "function" ? audioEl.onended : null;
        audioEl.onended = function (ev) {
          if (prevOnEnded) {
            try { prevOnEnded.call(audioEl, ev); } catch (_e) {}
          }
          onEnded();
        };
      }

      transientAudioEls.add(entry);

      return function unregisterTransientAudio() {
        if (entry.released) return;
        entry.released = true;
        if (typeof audioEl.removeEventListener === "function") {
          try { audioEl.removeEventListener("ended", onEnded); } catch (_e) {}
        }
        transientAudioEls.delete(entry);
        cleanupTransientAudioEl(audioEl);
        if (entry.onCleanup) {
          try { entry.onCleanup(); } catch (_e) {}
        }
        clearMediaSessionIfIdle();
      };
    }

    function bindTransientLifecycleListeners() {
      if (lifecycleBound) return;
      var winTarget = typeof window !== "undefined" ? window : global;
      if (!winTarget || typeof winTarget.addEventListener !== "function") return;
      lifecycleBound = true;
      var onHide = function () {
        releaseAllTransientAudio();
      };
      try { winTarget.addEventListener("pagehide", onHide); } catch (_e) {}
      try { winTarget.addEventListener("unload", onHide); } catch (_e) {}
    }

    function getState() {
      return {
        status: state.status,
        clipId: state.clipId,
        url: state.url,
        offsetSec: state.offsetSec,
        durationSec: state.durationSec,
        rate: state.rate,
        volume: state.volume,
        loop: state.loop,
        activeWordIdx: state.activeWordIdx,
        playbackId: state.playbackId,
        timings: state.timings,
        error: state.error
      };
    }

    function notifyState() {
      syncMediaSessionPlaybackState();
      var snap = getState();
      if (activeCallbacks && typeof activeCallbacks.onStateChange === "function") {
        try { activeCallbacks.onStateChange(snap); } catch (_e) {}
      }
      listeners.forEach(function (fn) {
        try { fn(snap); } catch (_e) {}
      });
    }

    function subscribe(listener) {
      if (typeof listener !== "function") return function () {};
      listeners.add(listener);
      return function () {
        listeners.delete(listener);
      };
    }

    function cancelAnimationLoop() {
      if (activeRafId != null) {
        if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(activeRafId);
        else clearTimeout(activeRafId);
        activeRafId = null;
      }
    }

    function clearPlaybackTimers() {
      cancelAnimationLoop();
      if (activeLoopTimer != null) {
        clearTimeout(activeLoopTimer);
        activeLoopTimer = null;
      }
      if (activeFallbackTimer != null) {
        clearTimeout(activeFallbackTimer);
        activeFallbackTimer = null;
      }
    }

    function stopActiveBufferSource() {
      var src = activeSource;
      var gainNode = activePassageGain;
      activeSource = null;
      activePassageGain = null;
      if (!src) return;
      try { src.onended = null; } catch (_e) {}
      var ctx = sharedCtx;
      if (gainNode && ctx && ctx.state === "running") {
        try {
          var now = ctx.currentTime;
          gainNode.gain.cancelScheduledValues(now);
          gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
          gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.008);
          src.stop(now + 0.012);
          setTimeout(function () {
            try { src.disconnect(); } catch (_e) {}
            try { gainNode.disconnect(); } catch (_e) {}
          }, 30);
          return;
        } catch (_err) {}
      }
      try { src.stop(0); } catch (_e) {}
      try { src.disconnect(); } catch (_e) {}
      if (gainNode) {
        try { gainNode.disconnect(); } catch (_e) {}
      }
    }

    function stopBrowserSpeechIfActive() {
      if (!activeSpeechUtterance) return;
      activeSpeechUtterance = null;
      if (global && "speechSynthesis" in global) {
        try { global.speechSynthesis.cancel(); } catch (_e) {}
      }
    }

    function computeCurrentOffsetSec() {
      if (state.status === "playing" && activeSource && sharedCtx) {
        var elapsed = (sharedCtx.currentTime - sourceStartCtxTime) * sourceRate;
        return clamp(sourceStartOffsetSec + Math.max(0, elapsed), 0, state.durationSec || 0);
      }
      return clamp(state.offsetSec, 0, state.durationSec || 0);
    }

    function startProgressLoop(myId) {
      cancelAnimationLoop();
      var schedule =
        typeof requestAnimationFrame === "function"
          ? requestAnimationFrame
          : function (cb) { return setTimeout(cb, 33); };

      var tick = function () {
        if (myId !== playbackId || state.status !== "playing") {
          activeRafId = null;
          return;
        }
        if (sharedCtx && (sharedCtx.state === "suspended" || sharedCtx.state === "interrupted")) {
          try { sharedCtx.resume().catch(function () {}); } catch (_e) {}
        }
        var cur = computeCurrentOffsetSec();
        var dur = state.durationSec || (activeBuffer ? activeBuffer.duration : 0);
        var frac = dur > 0 ? clamp(cur / dur, 0, 1) : 0;
        state.offsetSec = cur;

        if (activeCallbacks && typeof activeCallbacks.onProgress === "function") {
          try { activeCallbacks.onProgress(frac, cur, dur); } catch (_e) {}
        }

        if (state.timings && state.timings.words && state.timings.words.length > 0) {
          var wIdx = findWordIndexAtMs(state.timings.words, cur * 1000);
          if (wIdx !== state.activeWordIdx) {
            state.activeWordIdx = wIdx;
            if (activeCallbacks && typeof activeCallbacks.onWordChange === "function") {
              try {
                activeCallbacks.onWordChange(wIdx, frac, wIdx >= 0 ? state.timings.words[wIdx] : null);
              } catch (_e) {}
            }
          }
        }

        activeRafId = schedule(tick);
      };
      activeRafId = schedule(tick);
    }

    function startSourceAt(offsetSec, myId) {
      if (myId !== playbackId || !activeBuffer) return false;
      var ctx = getAudioContext();
      if (!ctx || !masterGain) return false;

      clearPlaybackTimers();
      stopActiveBufferSource();

      var dur = activeBuffer.duration || 0;
      var startAt = clamp(offsetSec, 0, Math.max(0, dur - 0.01));
      var src = ctx.createBufferSource();
      var pGain = ctx.createGain();
      src.buffer = activeBuffer;
      src.playbackRate.value = state.rate;

      var now = ctx.currentTime;
      pGain.gain.setValueAtTime(0.0001, now);
      pGain.gain.linearRampToValueAtTime(1.0, now + 0.006);

      src.connect(pGain);
      pGain.connect(masterGain);

      activeSource = src;
      activePassageGain = pGain;
      sourceStartCtxTime = now;
      sourceStartOffsetSec = startAt;
      sourceRate = state.rate;

      state.status = "playing";
      state.offsetSec = startAt;
      state.durationSec = dur;
      state.error = null;

      src.onended = function () {
        // Guard: ignore onended fired by pause(), seek(), stop(), or superseded playback
        if (myId !== playbackId || src !== activeSource || state.status !== "playing") return;
        activeSource = null;
        try { src.disconnect(); } catch (_e) {}
        if (activePassageGain === pGain) {
          activePassageGain = null;
          try { pGain.disconnect(); } catch (_e) {}
        }
        cancelAnimationLoop();

        if (activeCallbacks && typeof activeCallbacks.onProgress === "function") {
          try { activeCallbacks.onProgress(1, dur, dur); } catch (_e) {}
        }

        if (state.loop) {
          state.offsetSec = 0;
          state.activeWordIdx = -1;
          notifyState();
          // Replay directly from already-cached AudioBuffer after 800ms breathing gap — ZERO network re-fetch
          activeLoopTimer = setTimeout(function () {
            activeLoopTimer = null;
            if (myId !== playbackId || !state.loop || !activeBuffer || state.status !== "playing") return;
            startSourceAt(0, myId);
          }, activeLoopGapMs);
          return;
        }

        var finishPassage = function () {
          if (myId !== playbackId) return;
          state.status = "idle";
          state.offsetSec = 0;
          state.activeWordIdx = -1;
          notifyState();
          if (activeCallbacks && typeof activeCallbacks.onEnd === "function") {
            try { activeCallbacks.onEnd({ completed: true, durationSec: dur }); } catch (_e) {}
          }
        };

        if (activeBeepEnding) {
          playBeep().then(finishPassage);
        } else {
          finishPassage();
        }
      };

      src.start(now, startAt);
      notifyState();
      startProgressLoop(myId);
      return true;
    }

    async function fetchLiveTtsBuffer(opts, signal) {
      var text = String(opts.text || "").trim();
      if (!text) return null;
      var accent = opts.accent || "en-AU";
      var voice = opts.voice || "";
      var cacheKey = "tts::" + accent + "::" + (voice || "default") + "::" + hashString(text);

      var cached = cacheGet(cacheKey);
      if (cached) return cached;

      var ctx = getAudioContext();
      if (!ctx) return null;

      var payload = {
        text: text,
        accent: accent
      };
      if (voice) payload.voice = voice;
      var learnerId = opts.learnerId || config.learnerId;
      if (learnerId) payload.learnerId = learnerId;

      var data;
      if (typeof opts.ttsFetcher === "function") {
        data = await opts.ttsFetcher(payload, signal);
      } else {
        var headers = { "Content-Type": "application/json" };
        if (typeof config.getAuthHeaders === "function") {
          var extra = config.getAuthHeaders() || {};
          var keys = Object.keys(extra);
          for (var i = 0; i < keys.length; i += 1) {
            headers[keys[i]] = extra[keys[i]];
          }
        }
        var endpoint = config.apiBase + config.ttsEndpoint;
        var res = await fetch(endpoint, {
          method: "POST",
          headers: headers,
          body: JSON.stringify(payload),
          signal: signal
        });
        if (!res.ok) return null;
        data = await res.json().catch(function () { return null; });
      }

      if (signal && signal.aborted) return null;
      if (!data || !data.audioBase64) return null;

      var ab = base64ToArrayBuffer(data.audioBase64);
      if (signal && signal.aborted) return null;
      var decoded = await decodeAudioBuffer(ctx, ab);
      if (signal && signal.aborted) return null;

      // Cache under TTS key so looping or replaying NEVER calls /api/tts twice
      cacheSet(cacheKey, decoded);
      return decoded;
    }

    function playGuardedBrowserTts(opts, myId) {
      if (!global || !("speechSynthesis" in global) || !opts.text) {
        return { status: "error", error: "browser_tts_unavailable" };
      }
      stopBrowserSpeechIfActive();
      try {
        var u = new SpeechSynthesisUtterance(opts.text);
        u.lang = opts.accent || "en-AU";
        u.rate = state.rate;
        u.volume = state.volume;
        activeSpeechUtterance = u;

        var words = tokenizeWords(opts.text);
        var estSec = Math.max(1.5, Math.min(45, (words.length * 0.44) / Math.max(0.5, state.rate)));
        var startedMs = Date.now();
        state.status = "playing";
        state.durationSec = estSec;
        state.offsetSec = 0;
        notifyState();

        if (activeCallbacks && typeof activeCallbacks.onStart === "function") {
          try { activeCallbacks.onStart(estSec, null); } catch (_e) {}
        }

        var done = false;
        var finish = function () {
          if (done || myId !== playbackId) return;
          done = true;
          activeSpeechUtterance = null;
          clearPlaybackTimers();
          if (activeCallbacks && typeof activeCallbacks.onProgress === "function") {
            try { activeCallbacks.onProgress(1, estSec, estSec); } catch (_e) {}
          }
          var complete = function () {
            if (myId !== playbackId) return;
            state.status = "idle";
            state.offsetSec = 0;
            state.activeWordIdx = -1;
            notifyState();
            if (activeCallbacks && typeof activeCallbacks.onEnd === "function") {
              try { activeCallbacks.onEnd({ completed: true, durationSec: estSec, via: "speechSynthesis" }); } catch (_e) {}
            }
          };
          if (activeBeepEnding) playBeep().then(complete);
          else complete();
        };

        u.onend = finish;
        u.onerror = finish;
        global.speechSynthesis.speak(u);

        var poll = function () {
          if (done || myId !== playbackId) return;
          var elapsedSec = (Date.now() - startedMs) / 1000;
          state.offsetSec = Math.min(estSec, elapsedSec);
          if (activeCallbacks && typeof activeCallbacks.onProgress === "function") {
            try { activeCallbacks.onProgress(clamp(elapsedSec / estSec, 0, 0.98), elapsedSec, estSec); } catch (_e) {}
          }
          if (global.speechSynthesis && global.speechSynthesis.speaking && elapsedSec < estSec + 15) {
            activeFallbackTimer = setTimeout(poll, 180);
            return;
          }
          finish();
        };
        activeFallbackTimer = setTimeout(poll, 200);
        return { status: "playing", via: "speechSynthesis" };
      } catch (err) {
        if (myId !== playbackId) return { status: "cancelled" };
        state.status = "idle";
        state.error = String((err && err.message) || "browser_tts_failed");
        notifyState();
        return { status: "error", error: state.error };
      }
    }

    /**
     * Play a passage / exam stimulus clip with strict cancellation, LRU AudioBuffer cache,
     * true Pause/Resume, word-sync callbacks, and zero speechSynthesis leakage.
     */
    async function playPassage(options) {
      var opts = options && typeof options === "object" ? options : {};
      releaseAllTransientAudio();

      // Optional ergonomic toggle: resume seamlessly if same clip is already paused
      if (
        opts.resumeIfPaused &&
        state.status === "paused" &&
        activeBuffer &&
        ((opts.clipId && state.clipId === opts.clipId) || (opts.url && state.url === opts.url))
      ) {
        var resumed = await resume();
        return resumed ? { status: "playing", resumed: true, durationSec: state.durationSec, buffer: activeBuffer, timings: state.timings } : { status: "idle" };
      }

      // Mutual exclusion: stop/cancel any active recording before playback
      if (opts.cancelRecording !== false && isRecording()) {
        cancelRecording();
      }
      stopWordSlice();

      // Cancel any previous playback atomically
      stop();
      playbackId += 1;
      var myId = playbackId;
      var ac = typeof AbortController !== "undefined" ? new AbortController() : { signal: { aborted: false }, abort: function () { this.signal.aborted = true; } };
      activeAbortController = ac;

      var isStale = function () {
        return myId !== playbackId || ac.signal.aborted;
      };

      var isPreGeneratedNepali = Boolean(!opts.url && opts.clipId && isTeachNepaliClipId(opts.clipId));

      // If manifest.json is not loaded yet, wait briefly so we resolve exact paths & multi-accent eligibility upfront
      if (!manifestData && opts.clipId && !isPreGeneratedNepali) {
        if (opts.accent && opts.ttsEnabled !== false && opts.text) {
          await Promise.race([
            loadManifest(),
            new Promise(function (r) { setTimeout(r, 450); })
          ]);
          if (isStale()) return { status: "cancelled" };
        } else if (manifestPromise && !opts.url) {
          await Promise.race([
            manifestPromise,
            new Promise(function (r) { setTimeout(r, 150); })
          ]);
          if (isStale()) return { status: "cancelled" };
        }
      }

      var resolved = opts.url
        ? resolveClipUrl(opts.url, opts.accent)
        : opts.clipId
          ? resolveClipUrl(opts.clipId, opts.accent)
          : { clipId: null, url: null, fallbackUrl: null, timingsUrl: null, inManifest: false, knownMissing: false, accentMatched: true };

      var mEntry = (opts.clipId && !isPreGeneratedNepali) ? getManifestEntry(opts.clipId) : null;
      var needsLiveAccentTts = Boolean(
        !opts.audioBuffer &&
        opts.clipId &&
        opts.accent &&
        opts.ttsEnabled !== false &&
        opts.text &&
        mEntry &&
        !(mEntry.accents && mEntry.accents[opts.accent]) &&
        (mEntry.accent || "en-AU") !== opts.accent
      );

      var primaryUrl = resolved.url;
      var fallbackUrl = opts.fallbackUrl !== undefined ? opts.fallbackUrl : resolved.fallbackUrl;
      var timingsUrl = needsLiveAccentTts ? null : (opts.timingsUrl !== undefined ? opts.timingsUrl : resolved.timingsUrl);

      activeCallbacks = {
        onStateChange: opts.onStateChange,
        onLoading: opts.onLoading,
        onStart: opts.onStart,
        onProgress: opts.onProgress,
        onWordChange: opts.onWordChange,
        onEnd: opts.onEnd,
        onBlocked: opts.onBlocked,
        onError: opts.onError
      };
      activeBeepEnding = Boolean(opts.beepEnding);
      activeLoopGapMs = Number.isFinite(Number(opts.loopGapMs)) && Number(opts.loopGapMs) >= 0 ? Number(opts.loopGapMs) : 800;

      state.status = "loading";
      state.clipId = opts.clipId || resolved.clipId || null;
      state.url = needsLiveAccentTts ? null : (primaryUrl || null);
      state.offsetSec = Number.isFinite(Number(opts.startOffsetSec)) ? Math.max(0, Number(opts.startOffsetSec)) : 0;
      state.durationSec = 0;
      state.rate = clamp(Number(opts.rate != null ? opts.rate : state.rate || 1.0), 0.5, 2.0);
      if (opts.volume != null) setVolume(Number(opts.volume));
      state.loop = Boolean(opts.loop);
      state.activeWordIdx = -1;
      state.playbackId = myId;
      state.timings = null;
      state.error = null;
      notifyState();

      if (typeof opts.onLoading === "function") {
        try {
          opts.onLoading(needsLiveAccentTts ? ("Loading " + opts.accent + " voice…") : "Loading audio…");
        } catch (_e) {}
      }

      // Kick off timings JSON fetch in parallel with audio load (zero added latency!);
      // skip static timings when generating live TTS for an alternate accent.
      var timingsPromise = (!needsLiveAccentTts && timingsUrl) ? loadTimings(timingsUrl) : Promise.resolve(null);

      // Ensure AudioContext is unlocked
      var unlocked = await unlockAudio();
      if (isStale()) return { status: "cancelled" };

      var ctx = getAudioContext();
      if (ctx && !unlocked && ctx.state !== "running") {
        state.status = "idle";
        state.error = "autoplay_blocked";
        notifyState();
        if (typeof opts.onBlocked === "function") {
          try { opts.onBlocked(new Error("autoplay_blocked")); } catch (_e) {}
        }
        return { status: "blocked" };
      }

      var buffer = null;
      var static404 = Boolean(resolved.knownMissing);
      var triedLiveAccentTts = false;

      var loadStaticBuffer = async function () {
        if (!primaryUrl) return null;
        var cachedBuf = cacheGet(primaryUrl) || (fallbackUrl ? cacheGet(fallbackUrl) : null);
        if (cachedBuf) return cachedBuf;
        try {
          return await fetchAndDecodeUrl(primaryUrl, ac.signal);
        } catch (err) {
          if (isStale()) return null;
          if (isAutoplayBlockedError(err)) throw err;
          if (err && err.status === 404) {
            static404 = true;
          }
          if (fallbackUrl && fallbackUrl !== primaryUrl) {
            try {
              var fbBuf = await fetchAndDecodeUrl(fallbackUrl, ac.signal);
              if (fbBuf) {
                cacheSet(primaryUrl, fbBuf);
                static404 = false;
              }
              return fbBuf;
            } catch (err2) {
              if (isStale()) return null;
              if (isAutoplayBlockedError(err2)) throw err2;
              if (err2 && err2.status === 404) static404 = true;
            }
          }
        }
        return null;
      };

      try {
        // 1. Direct AudioBuffer passed in (e.g., user's own recorded buffer)
        if (opts.audioBuffer) {
          buffer = opts.audioBuffer;
        }
        // 2a. Multi-accent live TTS first for 1-accent studio clips when learner selected another accent
        else if (needsLiveAccentTts) {
          triedLiveAccentTts = true;
          try {
            buffer = await fetchLiveTtsBuffer(opts, ac.signal);
          } catch (_ttsErr) {
            if (isStale()) return { status: "cancelled" };
            buffer = null;
          }
          if (isStale()) return { status: "cancelled" };

          // Only if live TTS fails (offline/error), gracefully fall back to loading primaryUrl
          if (!buffer && primaryUrl) {
            state.url = primaryUrl;
            try {
              buffer = await loadStaticBuffer();
            } catch (err) {
              if (isStale()) return { status: "cancelled" };
              if (isAutoplayBlockedError(err)) {
                state.status = "idle";
                state.error = "autoplay_blocked";
                notifyState();
                if (typeof opts.onBlocked === "function") {
                  try { opts.onBlocked(err); } catch (_e) {}
                }
                return { status: "blocked" };
              }
            }
          }
        }
        // 2b. Static pre-generated audio (LRU cache -> GET compressed MP3 -> optional WAV fallback, ZERO HEAD probes)
        else if (primaryUrl) {
          try {
            buffer = await loadStaticBuffer();
          } catch (err) {
            if (isStale()) return { status: "cancelled" };
            if (isAutoplayBlockedError(err)) {
              state.status = "idle";
              state.error = "autoplay_blocked";
              notifyState();
              if (typeof opts.onBlocked === "function") {
                try { opts.onBlocked(err); } catch (_e) {}
              }
              return { status: "blocked" };
            }
          }
        }
        if (isStale()) return { status: "cancelled" };

        // 3. Fallback live /api/tts ONLY when static URL 404s or no static URL exists (cached in LRU!)
        var allowTts = opts.ttsEnabled !== false;
        if (!buffer && !triedLiveAccentTts && allowTts && opts.text && (!primaryUrl || static404)) {
          if (typeof opts.onLoading === "function") {
            try { opts.onLoading("Generating audio…"); } catch (_e) {}
          }
          try {
            buffer = await fetchLiveTtsBuffer(opts, ac.signal);
            if (isStale()) return { status: "cancelled" };
            if (buffer && primaryUrl) {
              cacheSet(primaryUrl, buffer);
            }
          } catch (ttsErr) {
            if (isStale()) return { status: "cancelled" };
            buffer = null;
          }
        }
        if (isStale()) return { status: "cancelled" };

        // 4. Optional browser SpeechSynthesis ONLY when explicitly opted in (`allowBrowserTtsFallback: true`)
        if (!buffer) {
          if (opts.allowBrowserTtsFallback === true && opts.text) {
            return playGuardedBrowserTts(opts, myId);
          }
          state.status = "idle";
          state.error = "audio_unavailable";
          notifyState();
          if (typeof opts.onError === "function") {
            try { opts.onError(new Error("audio_unavailable")); } catch (_e) {}
          }
          return { status: "error", error: "audio_unavailable" };
        }

        // Resolve timings (use manifest timings if available, else build fallback from decoded AudioBuffer energy!)
        var loadedTimings = null;
        try {
          loadedTimings = await timingsPromise;
        } catch (_e) {
          loadedTimings = null;
        }
        if (isStale()) return { status: "cancelled" };

        if (!loadedTimings && opts.timings) {
          loadedTimings = normalizeTimingsPayload(opts.timings, buffer.duration * 1000);
        }
        if (!loadedTimings && opts.text) {
          loadedTimings = buildFallbackTimings(buffer, opts.text);
        }

        activeBuffer = buffer;
        state.timings = loadedTimings;
        state.durationSec = buffer.duration;

        var hasTrustedAlignedTimings = Boolean(
          state.timings &&
          (state.timings.aligned === "whisper" || state.timings.aligned === "forced") &&
          Array.isArray(state.timings.words) &&
          state.timings.words.length > 0
        );
        if (!hasTrustedAlignedTimings) {
          var wordTokens =
            state.timings && Array.isArray(state.timings.words) && state.timings.words.length > 0
              ? state.timings.words
                  .map(function (item) {
                    return item && item.w != null ? String(item.w).trim() : "";
                  })
                  .filter(Boolean)
              : opts.text
                ? tokenizeWords(opts.text)
                : null;
          if (wordTokens && wordTokens.length > 0 && activeBuffer && typeof activeBuffer.getChannelData === "function") {
            var alignedWords = alignWordsToBuffer(activeBuffer, wordTokens);
            if (alignedWords && alignedWords.length === wordTokens.length) {
              state.timings = {
                durationMs: Math.round(activeBuffer.duration * 1000),
                words: alignedWords,
                speakerTurns: state.timings && state.timings.speakerTurns ? state.timings.speakerTurns : undefined,
                scenes: state.timings && state.timings.scenes ? state.timings.scenes : undefined,
                source: "dp"
              };
            }
          }
        }

        if (typeof opts.onStart === "function") {
          try { opts.onStart(buffer.duration, buffer); } catch (_e) {}
        }

        var started = startSourceAt(state.offsetSec, myId);
        if (!started) {
          if (isStale()) return { status: "cancelled" };
          state.status = "idle";
          state.error = "playback_start_failed";
          notifyState();
          return { status: "error", error: "playback_start_failed" };
        }
        return { status: "playing", durationSec: buffer.duration, buffer: buffer, timings: state.timings };
      } catch (err) {
        // CRITICAL: check cancellation in catch{} so Pause/Stop NEVER triggers fallback audio!
        if (isStale()) return { status: "cancelled" };
        state.status = "idle";
        state.error = String((err && err.message) || "playback_failed");
        notifyState();
        if (typeof opts.onError === "function") {
          try { opts.onError(err); } catch (_e) {}
        }
        return { status: "error", error: state.error };
      }
    }

    /**
     * True Pause: preserves exact offsetSec and cleanly stops the AudioBufferSourceNode
     * without triggering onEnd or rogue fallback TTS.
     */
    function pause() {
      ensureMediaSessionHandlers();
      if (state.status === "loading") {
        // Abort pending fetch cleanly without falling through to fallback TTS
        stop();
        return false;
      }
      if (state.status !== "playing") return false;

      if (activeSpeechUtterance) {
        stop();
        return false;
      }

      var cur = computeCurrentOffsetSec();
      state.offsetSec = cur;
      state.status = "paused";
      clearPlaybackTimers();
      stopActiveBufferSource();
      notifyState();
      return true;
    }

    /**
     * True Resume: creates a new AudioBufferSourceNode starting seamlessly at saved offsetSec.
     */
    async function resume() {
      ensureMediaSessionHandlers();
      if (state.status !== "paused" || !activeBuffer) return false;
      var myId = playbackId;
      var ok = await unlockAudio();
      if (myId !== playbackId || state.status !== "paused") return false;
      var ctx = getAudioContext();
      if (ctx && !ok && ctx.state !== "running") return false;

      var resumeAt = state.offsetSec >= state.durationSec - 0.05 ? 0 : state.offsetSec;
      return startSourceAt(resumeAt, myId);
    }

    function togglePause() {
      if (state.status === "playing") return Promise.resolve(pause());
      if (state.status === "paused") return resume();
      return Promise.resolve(false);
    }

    function seek(offsetSec) {
      if (!activeBuffer) return false;
      var clamped = clamp(Number(offsetSec) || 0, 0, activeBuffer.duration);
      state.offsetSec = clamped;
      if (state.timings && state.timings.words) {
        state.activeWordIdx = findWordIndexAtMs(state.timings.words, clamped * 1000);
      }
      if (state.status === "playing") {
        return startSourceAt(clamped, playbackId);
      }
      notifyState();
      if (activeCallbacks && typeof activeCallbacks.onProgress === "function") {
        var dur = state.durationSec || activeBuffer.duration;
        try { activeCallbacks.onProgress(dur > 0 ? clamped / dur : 0, clamped, dur); } catch (_e) {}
      }
      return true;
    }

    function stop() {
      playbackId += 1;
      if (activeAbortController) {
        try { activeAbortController.abort(); } catch (_e) {}
        activeAbortController = null;
      }
      clearPlaybackTimers();
      stopActiveBufferSource();
      stopBrowserSpeechIfActive();
      activeBuffer = null;
      activeCallbacks = null;
      activeBeepEnding = false;

      var wasActive = state.status !== "idle" || state.offsetSec !== 0 || state.activeWordIdx !== -1;
      state.status = "idle";
      state.offsetSec = 0;
      state.durationSec = 0;
      state.activeWordIdx = -1;
      state.playbackId = playbackId;
      state.error = null;
      releaseAllTransientAudio();
      if (wasActive) notifyState();
    }

    function setRate(rate) {
      var nextRate = clamp(Number(rate) || 1.0, 0.5, 2.0);
      if (state.status === "playing" && activeSource && sharedCtx) {
        // Re-anchor offset before changing rate so progress & word-sync stay exact
        var cur = computeCurrentOffsetSec();
        sourceStartOffsetSec = cur;
        sourceStartCtxTime = sharedCtx.currentTime;
        sourceRate = nextRate;
        try {
          activeSource.playbackRate.setValueAtTime(nextRate, sharedCtx.currentTime);
        } catch (_e) {
          activeSource.playbackRate.value = nextRate;
        }
      }
      state.rate = nextRate;
      notifyState();
      return nextRate;
    }

    function setVolume(vol) {
      var v = clamp(Number(vol), 0, 1);
      config.volume = v;
      state.volume = v;
      if (masterGain && sharedCtx) {
        try {
          masterGain.gain.setTargetAtTime(v, sharedCtx.currentTime, 0.015);
        } catch (_e) {
          masterGain.gain.value = v;
        }
      }
      notifyState();
      return v;
    }

    function setLoop(enabled) {
      state.loop = Boolean(enabled);
      if (!state.loop && activeLoopTimer != null) {
        clearTimeout(activeLoopTimer);
        activeLoopTimer = null;
        if (state.status === "playing" && !activeSource) {
          state.status = "idle";
          state.offsetSec = 0;
          state.activeWordIdx = -1;
        }
      }
      notifyState();
      return state.loop;
    }

    // -----------------------------------------------------------------------
    // 4. Zero-Overhead Instant Word-Level Slicing (<10ms, 10ms Anti-Click Ramp)
    // -----------------------------------------------------------------------

    var sliceToken = 0;
    var activeSliceSource = null;
    var activeSliceGain = null;
    var activeSliceResolve = null;

    function stopWordSlice() {
      sliceToken += 1;
      var src = activeSliceSource;
      var g = activeSliceGain;
      var resFn = activeSliceResolve;
      activeSliceSource = null;
      activeSliceGain = null;
      activeSliceResolve = null;

      if (src) {
        try { src.onended = null; } catch (_e) {}
        if (g && sharedCtx && sharedCtx.state === "running") {
          try {
            var now = sharedCtx.currentTime;
            g.gain.cancelScheduledValues(now);
            g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
            g.gain.linearRampToValueAtTime(0.0001, now + 0.008);
            src.stop(now + 0.012);
            setTimeout(function () {
              try { src.disconnect(); } catch (_e) {}
              try { g.disconnect(); } catch (_e) {}
            }, 25);
          } catch (_e) {
            try { src.stop(0); } catch (_e2) {}
          }
        } else {
          try { src.stop(0); } catch (_e) {}
          try { src.disconnect(); } catch (_e) {}
          if (g) { try { g.disconnect(); } catch (_e) {} }
        }
      }
      if (resFn) {
        try { resFn({ played: false, cancelled: true }); } catch (_e) {}
      }
    }

    async function playBufferSliceInternal(audioBuffer, startMs, endMs, rate, options) {
      var opts = options && typeof options === "object" ? options : {};
      if (!audioBuffer || !Number.isFinite(audioBuffer.duration) || audioBuffer.duration <= 0) {
        return { played: false, error: "invalid_audio_buffer" };
      }

      // Preserve main passage pause offset! If main passage is actively playing, pause it cleanly
      // (unless opts.pausePassage === false) without ever resetting its offsetSec.
      if (opts.pausePassage !== false && state.status === "playing") {
        pause();
      }

      stopWordSlice();
      var mySlice = sliceToken;

      var ok = await unlockAudio();
      if (mySlice !== sliceToken) return { played: false, cancelled: true };
      var ctx = getAudioContext();
      if (!ctx || !masterGain || (!ok && ctx.state !== "running")) {
        return { played: false, blocked: true };
      }

      var clampedRate = clamp(Number(rate != null ? rate : 1.0), 0.5, 2.0);
      var padBefore = opts.padBeforeSec != null && Number.isFinite(Number(opts.padBeforeSec)) ? Number(opts.padBeforeSec) : 0.018;
      var padAfter = opts.padAfterSec != null && Number.isFinite(Number(opts.padAfterSec)) ? Number(opts.padAfterSec) : 0.035;
      var sSec = Math.max(0, (Number(startMs) || 0) / 1000 - padBefore);
      var eSec = Math.min(audioBuffer.duration, (Number(endMs) || 0) / 1000 + padAfter);
      if (eSec <= sSec + 0.04) {
        eSec = Math.min(audioBuffer.duration, sSec + 0.08);
      }
      var sliceDur = Math.max(0.02, eSec - sSec);
      var realPlaybackDur = sliceDur / clampedRate;
      var rampSec = Math.min(0.010, realPlaybackDur * 0.25);

      return new Promise(function (resolve) {
        if (mySlice !== sliceToken) {
          resolve({ played: false, cancelled: true });
          return;
        }
        try {
          var src = ctx.createBufferSource();
          var g = ctx.createGain();
          src.buffer = audioBuffer;
          src.playbackRate.value = clampedRate;

          var now = ctx.currentTime;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(1.0, now + rampSec);
          g.gain.setValueAtTime(1.0, now + Math.max(rampSec, realPlaybackDur - rampSec));
          g.gain.linearRampToValueAtTime(0.0001, now + realPlaybackDur);

          src.connect(g);
          g.connect(masterGain);

          activeSliceSource = src;
          activeSliceGain = g;
          activeSliceResolve = resolve;

          var settled = false;
          var done = function () {
            if (settled) return;
            settled = true;
            if (activeSliceSource === src) {
              activeSliceSource = null;
              activeSliceGain = null;
              activeSliceResolve = null;
            }
            try { src.disconnect(); } catch (_e) {}
            try { g.disconnect(); } catch (_e) {}
            resolve({
              played: true,
              startSec: sSec,
              endSec: eSec,
              durationSec: realPlaybackDur
            });
          };

          src.onended = done;
          src.start(now, sSec, sliceDur);
          setTimeout(done, Math.ceil(realPlaybackDur * 1000) + 120);
        } catch (err) {
          resolve({ played: false, error: String((err && err.message) || "slice_failed") });
        }
      });
    }

    /**
     * Instantly slice [startMs - 18ms, endMs + 35ms] from a preloaded passage AudioBuffer
     * with a 10ms anti-click linear gain ramp. Zero extra network bytes, <10ms latency!
     */
    async function playWordSlice(urlOrClipOrBuffer, startMs, endMs, rate, options) {
      if (urlOrClipOrBuffer && typeof urlOrClipOrBuffer.getChannelData === "function") {
        return playBufferSliceInternal(urlOrClipOrBuffer, startMs, endMs, rate, options);
      }
      var opts = options && typeof options === "object" ? options : {};
      var key = String(urlOrClipOrBuffer || "").trim();
      if (!key) return { played: false, error: "missing_url" };

      var resolved = resolveClipUrl(key, opts.accent);
      var buf =
        cacheGet(key) ||
        (resolved.url ? cacheGet(resolved.url) : null) ||
        (resolved.fallbackUrl ? cacheGet(resolved.fallbackUrl) : null) ||
        (activeBuffer && (state.url === key || state.url === resolved.url || state.clipId === key) ? activeBuffer : null);

      if (!buf && resolved.url) {
        buf = await preload({ url: resolved.url, fallbackUrl: resolved.fallbackUrl });
      }
      if (!buf) {
        return { played: false, error: "buffer_not_loaded" };
      }
      return playBufferSliceInternal(buf, startMs, endMs, rate, opts);
    }

    /**
     * Play a word slice directly from the learner's own retained recording AudioBuffer
     * (also accepts a recording result object or Blob defensively).
     */
    async function playUserWordSlice(userAudioBufferOrResult, startMs, endMs, rate, options) {
      var buf = null;
      if (!userAudioBufferOrResult) {
        return { played: false, error: "missing_user_audio" };
      }
      if (typeof userAudioBufferOrResult.getChannelData === "function") {
        buf = userAudioBufferOrResult;
      } else if (typeof userAudioBufferOrResult === "string") {
        var entry = userRecordings.get(userAudioBufferOrResult);
        if (entry) {
          buf = entry.audioBuffer || (entry.audioBufferPromise ? await entry.audioBufferPromise : null);
        }
      } else if (typeof userAudioBufferOrResult === "object") {
        if (userAudioBufferOrResult.audioBuffer && typeof userAudioBufferOrResult.audioBuffer.getChannelData === "function") {
          buf = userAudioBufferOrResult.audioBuffer;
        } else if (userAudioBufferOrResult.audioBufferPromise) {
          buf = await userAudioBufferOrResult.audioBufferPromise;
        } else if (typeof userAudioBufferOrResult.arrayBuffer === "function") {
          var ctx = getAudioContext();
          if (ctx) {
            try {
              var ab = await userAudioBufferOrResult.arrayBuffer();
              buf = await decodeAudioBuffer(ctx, ab);
            } catch (_e) {}
          }
        }
      }
      if (!buf) {
        return { played: false, error: "user_buffer_unavailable" };
      }
      return playBufferSliceInternal(buf, startMs, endMs, rate, options);
    }

    /**
     * Fallback alignment when STT doesn't return word timestamps:
     * aligns `spokenWords` onto `audioBuffer` using the DP word-boundary aligner,
     * falling back to adaptive RMS speech islands only if empty/invalid.
     */
    function estimateUserWordTimestamps(audioBuffer, spokenWords) {
      var tokens = tokenizeWords(spokenWords);
      if (!audioBuffer || tokens.length === 0) return [];
      var dpAligned = alignWordsToBuffer(audioBuffer, tokens);
      if (Array.isArray(dpAligned) && dpAligned.length === tokens.length) {
        return dpAligned;
      }
      var islands = detectSpeechIslands(audioBuffer, 20);
      return alignWordsToIslands(tokens, islands, audioBuffer.duration);
    }

    // -----------------------------------------------------------------------
    // 5. Hardened Mutual-Exclusion Recorder + Real-Time Adaptive Noise-Floor VAD
    // -----------------------------------------------------------------------

    var recordingToken = 0;
    var activeRec = null;
    var activeStopPromise = null;
    var lastSettledRec = null; // { result: result, atMs: Date.now() }
    var recordingSeq = 0;
    var userRecordings = new Map(); // LRU Map<recordingId, { audioUrl, blob, audioBuffer, audioBufferPromise }>
    var trackedObjectUrls = [];

    function trackUserRecording(recId, entry) {
      if (userRecordings.has(recId)) userRecordings.delete(recId);
      userRecordings.set(recId, entry);
      if (entry.audioUrl) trackedObjectUrls.push(entry.audioUrl);
      while (userRecordings.size > config.userRecordingCacheSize) {
        var oldestId = userRecordings.keys().next().value;
        if (oldestId === undefined) break;
        var evicted = userRecordings.get(oldestId);
        userRecordings.delete(oldestId);
        if (evicted && evicted.audioUrl) {
          revokeAudioUrl(evicted.audioUrl);
        }
      }
    }

    function revokeAudioUrl(url) {
      if (!url) return;
      var idx = trackedObjectUrls.indexOf(url);
      if (idx >= 0) trackedObjectUrls.splice(idx, 1);
      if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        try { URL.revokeObjectURL(url); } catch (_e) {}
      }
    }

    function getUserRecording(recordingId) {
      return userRecordings.get(recordingId) || null;
    }

    function isRecording() {
      return Boolean(activeRec && (activeRec.status === "requesting" || activeRec.status === "recording"));
    }

    function getRecordingState() {
      if (!activeRec) {
        return {
          status: "idle",
          elapsedSec: 0,
          heardSpeech: false,
          silenceMs: 0,
          level: 0,
          noiseFloor: 0
        };
      }
      return {
        status: activeRec.status,
        elapsedSec: activeRec.startMs ? roundTo((Date.now() - activeRec.startMs) / 1000, 2) : 0,
        heardSpeech: activeRec.vad ? activeRec.vad.heardSpeech : false,
        silenceMs: activeRec.vad ? activeRec.vad.silenceMs : 0,
        level: activeRec.vad ? activeRec.vad.lastLevel : 0,
        noiseFloor: activeRec.vad ? roundTo(activeRec.vad.noiseFloor, 4) : 0
      };
    }

    function whenRecordingSettled() {
      if (activeStopPromise) return activeStopPromise;
      if (lastSettledRec && (Date.now() - lastSettledRec.atMs) < 2500) {
        return Promise.resolve(lastSettledRec.result);
      }
      return Promise.resolve(null);
    }

    function cleanupVadNodes(rec) {
      if (!rec) return;
      if (rec.vadTimer != null) {
        clearInterval(rec.vadTimer);
        rec.vadTimer = null;
      }
      if (rec.micSource) {
        try { rec.micSource.disconnect(); } catch (_e) {}
        rec.micSource = null;
      }
      if (rec.analyser) {
        try { rec.analyser.disconnect(); } catch (_e) {}
        rec.analyser = null;
      }
      if (rec.silentGain) {
        try { rec.silentGain.disconnect(); } catch (_e) {}
        rec.silentGain = null;
      }
    }

    function stopMediaTracks(stream) {
      if (!stream || typeof stream.getTracks !== "function") return;
      try {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i += 1) {
          try { tracks[i].stop(); } catch (_e) {}
        }
      } catch (_e) {}
    }

    function buildLiveAcousticMetrics(rec, totalDurationSec, stopReason) {
      var vad = rec.vad;
      var frameSec = 0.05;
      var durSec = roundTo(Math.max(0.3, totalDurationSec), 2);
      if (!vad || vad.totalFrames === 0) {
        return {
          durationSec: durSec,
          speakingSec: 0,
          spokenDurationSec: 0,
          silenceRatio: 1,
          continuityPct: 0,
          longPauses: 0,
          longPauseCount: 0,
          cutoffGaps: stopReason === "silence_cutoff" || stopReason === "initial_silence" ? 1 : 0,
          criticalPauseCount: stopReason === "silence_cutoff" || stopReason === "initial_silence" ? 1 : 0,
          longestPauseSec: 0,
          maxPauseSec: 0,
          energyVariation: 0,
          pauseTimestampsSec: [],
          noiseFloor: 0,
          heardSpeech: false,
          stopReason: stopReason
        };
      }

      var spokenSec = roundTo(Math.min(durSec, vad.speechFrames * frameSec), 2);
      var activeFrames =
        vad.firstSpeechFrame >= 0 && vad.lastSpeechFrame >= vad.firstSpeechFrame
          ? vad.lastSpeechFrame - vad.firstSpeechFrame + 1
          : vad.totalFrames;
      var silenceRatio =
        vad.heardSpeech && activeFrames > 0
          ? roundTo(clamp(1 - vad.speechFrames / activeFrames, 0, 1), 3)
          : 1;
      var continuityPct = Math.round(clamp((1 - silenceRatio) * 100, 0, 100));

      var cutoffGaps = vad.cutoffGaps;
      var longestPauseSec = vad.longestPauseSec;
      var trailingSilenceSec = vad.silenceMs / 1000;
      if (stopReason === "silence_cutoff" && trailingSilenceSec >= 2.8) {
        cutoffGaps = Math.max(1, cutoffGaps);
        if (trailingSilenceSec > longestPauseSec) longestPauseSec = trailingSilenceSec;
      }

      var energyVariation = 0;
      if (vad.speechRmsCount >= 2) {
        var mean = vad.speechRmsSum / vad.speechRmsCount;
        var variance = Math.max(0, vad.speechRmsSqSum / vad.speechRmsCount - mean * mean);
        energyVariation = roundTo(clamp(Math.sqrt(variance) / Math.max(0.001, mean), 0, 1.5), 3);
      }

      return {
        durationSec: durSec,
        speakingSec: spokenSec,
        spokenDurationSec: spokenSec,
        silenceRatio: silenceRatio,
        continuityPct: continuityPct,
        longPauses: vad.longPauses,
        longPauseCount: vad.longPauses,
        cutoffGaps: cutoffGaps,
        criticalPauseCount: cutoffGaps,
        longestPauseSec: roundTo(longestPauseSec, 2),
        maxPauseSec: roundTo(longestPauseSec, 2),
        energyVariation: energyVariation,
        pauseTimestampsSec: vad.pauseTimestampsSec.slice(0, 12),
        noiseFloor: roundTo(vad.noiseFloor, 4),
        heardSpeech: vad.heardSpeech,
        stopReason: stopReason
      };
    }

    function createVadTracker() {
      return {
        totalFrames: 0,
        calibrationSamples: [],
        calibrated: false,
        noiseFloor: 0.008,
        threshold: 0.022,
        consecutiveSpeechFrames: 0,
        heardSpeech: false,
        firstSpeechFrame: -1,
        lastSpeechFrame: -1,
        speechFrames: 0,
        midSilenceFrames: 0,
        silenceMs: 0,
        warningActive: false,
        longPauses: 0,
        cutoffGaps: 0,
        longestPauseSec: 0,
        pauseTimestampsSec: [],
        speechRmsSum: 0,
        speechRmsSqSum: 0,
        speechRmsCount: 0,
        lastLevel: 0
      };
    }

    function finalizeRecordingInternal(rec, reason) {
      if (!rec) return Promise.resolve(null);
      if (rec.stopPromise) return rec.stopPromise;

      rec.stopReason = reason || rec.stopReason || "manual";
      rec.status = "stopping";
      cleanupVadNodes(rec);

      var stopPromise = new Promise(function (resolve) {
        var settled = false;
        var finishAssembly = function () {
          if (settled) return;
          settled = true;
          stopMediaTracks(rec.stream);

          if (rec.cancelled) {
            if (activeRec === rec) activeRec = null;
            resolve(null);
            return;
          }

          var elapsedSec = rec.startMs ? Math.max(0.2, (Date.now() - rec.startMs) / 1000) : 0.2;
          var actualMime = rec.actualMime || (rec.recorder && rec.recorder.mimeType) || "audio/webm";
          var blob = new Blob(rec.chunks, { type: actualMime });
          var audioUrl =
            typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
              ? URL.createObjectURL(blob)
              : null;
          var acousticMetrics = buildLiveAcousticMetrics(rec, elapsedSec, rec.stopReason);
          var tooShort = blob.size < 600 || elapsedSec < 0.4;

          recordingSeq += 1;
          var recId = "rec-" + recordingSeq + "-" + Date.now().toString(36);

          // Decode AudioBuffer asynchronously (cached for instant <10ms word-slice replay!)
          var ctx = getAudioContext();
          var audioBufferPromise =
            ctx && blob.size >= 400 && typeof blob.arrayBuffer === "function"
              ? blob
                  .arrayBuffer()
                  .then(function (ab) { return decodeAudioBuffer(ctx, ab); })
                  .catch(function () { return null; })
              : Promise.resolve(null);

          blobToBase64(blob)
            .catch(function () { return ""; })
            .then(function (base64) {
              // Fast-path race (max 250ms) so short clips have `audioBuffer` populated immediately,
              // while 120s clips NEVER block submission waiting for decodeAudioData!
              return Promise.race([
                audioBufferPromise,
                new Promise(function (r) { setTimeout(function () { r(null); }, 250); })
              ]).then(function (maybeDecoded) {
                var result = {
                  recordingId: recId,
                  blob: blob,
                  base64: base64,
                  mimeType: blob.type || actualMime,
                  bytes: blob.size,
                  durationSec: acousticMetrics.durationSec,
                  spokenDurationSec: acousticMetrics.spokenDurationSec,
                  audioUrl: audioUrl,
                  audioBuffer: maybeDecoded,
                  audioBufferPromise: audioBufferPromise,
                  acousticMetrics: acousticMetrics,
                  stopReason: rec.stopReason,
                  heardSpeech: acousticMetrics.heardSpeech,
                  tooShort: tooShort
                };

                var cacheEntry = {
                  audioUrl: audioUrl,
                  blob: blob,
                  audioBuffer: maybeDecoded,
                  audioBufferPromise: audioBufferPromise
                };
                trackUserRecording(recId, cacheEntry);

                // When async decode finishes for longer clips, populate both result & cache entry
                audioBufferPromise.then(function (decoded) {
                  if (decoded) {
                    result.audioBuffer = decoded;
                    cacheEntry.audioBuffer = decoded;
                  }
                });

                rec.status = "stopped";
                if (activeRec === rec) activeRec = null;
                lastSettledRec = { result: result, atMs: Date.now() };
                resolve(result);
              });
            });
        };

        var recorder = rec.recorder;
        if (!recorder || recorder.state === "inactive") {
          finishAssembly();
          return;
        }

        recorder.onstop = finishAssembly;
        recorder.onerror = finishAssembly;
        try {
          if (typeof recorder.requestData === "function") {
            try { recorder.requestData(); } catch (_e) {}
          }
          recorder.stop();
        } catch (_err) {
          finishAssembly();
          return;
        }

        // Generous 8s emergency fallback only if a broken browser never fires onstop;
        // because recorder uses 1000ms timeslices, chunks are already populated!
        setTimeout(finishAssembly, 8000);
      });

      rec.stopPromise = stopPromise;
      activeStopPromise = stopPromise;
      stopPromise.finally(function () {
        if (activeStopPromise === stopPromise) activeStopPromise = null;
      });
      return stopPromise;
    }

    /**
     * Start hardened microphone recording with mutual exclusion, async recordingToken guard,
     * 32 kbps compressed Opus/AAC encoding, 1000ms timeslice, and 50ms real-time adaptive VAD.
     */
    async function startRecording(options) {
      var opts = options && typeof options === "object" ? options : {};
      lastSettledRec = null;

      // Mutual exclusion: always stop any active playback & word slice before recording
      stop();
      stopWordSlice();

      // Cancel any prior active recording cleanly
      if (activeRec) {
        cancelRecording();
      }

      recordingToken += 1;
      var myRecToken = recordingToken;

      if (!global || !global.navigator || !global.navigator.mediaDevices || typeof global.navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
        var unsup = new Error("Microphone recording is not supported in this browser.");
        unsup.name = "NotSupportedError";
        throw unsup;
      }

      var rec = {
        token: myRecToken,
        status: "requesting",
        cancelled: false,
        stream: null,
        recorder: null,
        chunks: [],
        actualMime: "",
        startMs: 0,
        stopReason: "manual",
        stopPromise: null,
        micSource: null,
        analyser: null,
        silentGain: null,
        vadTimer: null,
        vad: createVadTracker()
      };
      activeRec = rec;

      // Optional start beep (waits for beep + 80ms acoustic decay tail BEFORE opening mic!)
      if (opts.playBeepFirst) {
        await playBeep(opts.beepFreq, opts.beepDurationMs, { decayBufferMs: opts.beepDecayMs });
        if (myRecToken !== recordingToken || rec.cancelled) {
          if (activeRec === rec) activeRec = null;
          return { cancelled: true };
        }
      }

      var stream;
      try {
        var audioConstraints = opts.audioConstraints || {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        };
        stream = await global.navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      } catch (err) {
        if (activeRec === rec) activeRec = null;
        throw err;
      }

      // CRITICAL: async recordingToken guard — if user navigated away while OS permission dialog
      // was open, IMMEDIATELY kill the granted MediaStream tracks (zero orphaned live mics!).
      if (myRecToken !== recordingToken || rec.cancelled) {
        stopMediaTracks(stream);
        if (activeRec === rec) activeRec = null;
        return { cancelled: true };
      }

      rec.stream = stream;

      // Negotiate compressed 32 kbps MIME
      var prefMime = pickRecorderMime();
      var bitsPerSec = Number.isFinite(Number(opts.audioBitsPerSecond)) ? Number(opts.audioBitsPerSecond) : 32000;
      var recorder;
      try {
        var mrOpts = { audioBitsPerSecond: bitsPerSec };
        if (prefMime) mrOpts.mimeType = prefMime;
        recorder = new MediaRecorder(stream, mrOpts);
      } catch (_err) {
        try {
          recorder = prefMime ? new MediaRecorder(stream, { mimeType: prefMime }) : new MediaRecorder(stream);
        } catch (_err2) {
          recorder = new MediaRecorder(stream);
        }
      }

      rec.recorder = recorder;
      rec.actualMime = prefMime || recorder.mimeType || "audio/webm";
      recorder.ondataavailable = function (ev) {
        if (ev && ev.data && ev.data.size > 0) {
          rec.chunks.push(ev.data);
          if (ev.data.type) rec.actualMime = ev.data.type;
        }
      };

      // Attach live AnalyserNode using shared singleton AudioContext (zero context leaks)
      await unlockAudio();
      if (myRecToken !== recordingToken || rec.cancelled) {
        stopMediaTracks(stream);
        if (activeRec === rec) activeRec = null;
        return { cancelled: true };
      }

      var ctx = getAudioContext();
      var floatBuf = null;
      var byteBuf = null;
      if (ctx) {
        try {
          var micSrc = ctx.createMediaStreamSource(stream);
          var analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.2;
          // Connect through zero-gain sink so WebKit/Chromium always keeps pull graph active without echo
          var zeroGain = ctx.createGain();
          zeroGain.gain.value = 0;
          micSrc.connect(analyser);
          analyser.connect(zeroGain);
          zeroGain.connect(ctx.destination);
          rec.micSource = micSrc;
          rec.analyser = analyser;
          rec.silentGain = zeroGain;
          if (typeof analyser.getFloatTimeDomainData === "function") {
            floatBuf = new Float32Array(analyser.fftSize);
          } else {
            byteBuf = new Uint8Array(analyser.fftSize);
          }
        } catch (_e) {}
      }

      var maxSec = Number.isFinite(Number(opts.maxDurationSec)) && Number(opts.maxDurationSec) > 0 ? Number(opts.maxDurationSec) : 0;
      var silenceAutoStopMs = Number.isFinite(Number(opts.silenceAutoStopMs)) && Number(opts.silenceAutoStopMs) > 0 ? Number(opts.silenceAutoStopMs) : 0;
      var initialSilenceAutoStopMs =
        opts.initialSilenceAutoStopMs !== undefined
          ? Math.max(0, Number(opts.initialSilenceAutoStopMs) || 0)
          : opts.autoStopInitialSilence === false
            ? 0
            : silenceAutoStopMs;
      var silenceWarningMs =
        Number.isFinite(Number(opts.silenceWarningMs)) && Number(opts.silenceWarningMs) > 0
          ? Number(opts.silenceWarningMs)
          : 1500;
      var vadSensitivity = clamp(Number(opts.vadSensitivity != null ? opts.vadSensitivity : 1.0), 0.5, 2.0);
      var calibrationFrames = 5; // first 250ms (5 x 50ms)

      rec.startMs = Date.now();
      rec.status = "recording";
      var timesliceMs = Number.isFinite(Number(opts.timesliceMs)) && Number(opts.timesliceMs) >= 250 ? Number(opts.timesliceMs) : 1000;
      recorder.start(timesliceMs);

      var triggerAutoStop = function (reason) {
        if (myRecToken !== recordingToken || rec.status !== "recording") return;
        finalizeRecordingInternal(rec, reason).then(function (result) {
          if (result && typeof opts.onAutoStop === "function") {
            try { opts.onAutoStop(result, reason); } catch (_e) {}
          }
        });
      };

      // 50ms real-time adaptive noise-floor VAD & live acoustic telemetry loop
      rec.vadTimer = setInterval(function () {
        if (myRecToken !== recordingToken || rec.status !== "recording") return;
        if (global.__syfourPageFrozen) {
          rec.startMs += 50;
          if (rec.mediaRecorder && rec.mediaRecorder.state === "recording" && typeof rec.mediaRecorder.pause === "function") {
            try { rec.mediaRecorder.pause(); } catch (_e) {}
          }
          return;
        }
        if (rec.mediaRecorder && rec.mediaRecorder.state === "paused" && typeof rec.mediaRecorder.resume === "function") {
          try { rec.mediaRecorder.resume(); } catch (_e) {}
        }

        var vad = rec.vad;
        var elapsedMs = Date.now() - rec.startMs;
        var elapsedSec = elapsedMs / 1000;
        var rms = 0;

        if (rec.analyser) {
          if (floatBuf) {
            rec.analyser.getFloatTimeDomainData(floatBuf);
            var sumF = 0;
            for (var i = 0; i < floatBuf.length; i += 1) {
              var s = floatBuf[i];
              sumF += s * s;
            }
            rms = Math.sqrt(sumF / floatBuf.length);
          } else if (byteBuf) {
            rec.analyser.getByteTimeDomainData(byteBuf);
            var sumB = 0;
            for (var j = 0; j < byteBuf.length; j += 1) {
              var n = (byteBuf[j] - 128) / 128;
              sumB += n * n;
            }
            rms = Math.sqrt(sumB / byteBuf.length);
          }
        }

        vad.totalFrames += 1;
        var frameIdx = vad.totalFrames - 1;

        // Calibrate ambient room noise floor from first 250ms (5 frames)
        if (!vad.calibrated) {
          vad.calibrationSamples.push(rms);
          if (vad.calibrationSamples.length >= calibrationFrames) {
            var sortedCal = vad.calibrationSamples.slice().sort(function (a, b) { return a - b; });
            vad.noiseFloor = clamp(percentile(sortedCal, 0.5), 0.002, 0.08);
            vad.threshold = clamp((Math.max(0.014, vad.noiseFloor * 2.6 + 0.006)) / vadSensitivity, 0.010, 0.16);
            vad.calibrated = true;
          }
        } else if (rms < vad.noiseFloor) {
          // Gently track quieter ambient room floor downward
          vad.noiseFloor = vad.noiseFloor * 0.92 + rms * 0.08;
          vad.threshold = clamp((Math.max(0.014, vad.noiseFloor * 2.6 + 0.006)) / vadSensitivity, 0.010, 0.16);
        }

        var isSpeechFrame = rms >= vad.threshold;
        if (isSpeechFrame) {
          vad.consecutiveSpeechFrames += 1;
        } else {
          vad.consecutiveSpeechFrames = 0;
        }

        // Require 2 consecutive frames (100ms) for initial heardSpeech to reject desk clicks
        var speechConfirmed = vad.heardSpeech ? isSpeechFrame : vad.consecutiveSpeechFrames >= 2;

        if (speechConfirmed) {
          if (!vad.heardSpeech) {
            vad.heardSpeech = true;
            vad.firstSpeechFrame = Math.max(0, frameIdx - 1);
            vad.speechFrames += 1; // credit the preceding onset frame
          }
          // Close any completed mid-speech pause
          if (vad.midSilenceFrames > 0) {
            var pauseSec = vad.midSilenceFrames * 0.05;
            if (pauseSec > vad.longestPauseSec) vad.longestPauseSec = pauseSec;
            if (pauseSec >= 3.0) {
              vad.cutoffGaps += 1;
              if (vad.pauseTimestampsSec.length < 12) vad.pauseTimestampsSec.push(roundTo(elapsedSec - pauseSec, 1));
            } else if (pauseSec >= 1.2) {
              vad.longPauses += 1;
              if (vad.pauseTimestampsSec.length < 12) vad.pauseTimestampsSec.push(roundTo(elapsedSec - pauseSec, 1));
            }
            vad.midSilenceFrames = 0;
          }
          vad.lastSpeechFrame = frameIdx;
          vad.speechFrames += 1;
          vad.speechRmsSum += rms;
          vad.speechRmsSqSum += rms * rms;
          vad.speechRmsCount += 1;
          vad.silenceMs = 0;

          if (vad.warningActive) {
            vad.warningActive = false;
            if (typeof opts.onSilenceCleared === "function") {
              try { opts.onSilenceCleared(); } catch (_e) {}
            }
          }
        } else {
          vad.silenceMs += 50;
          if (vad.heardSpeech) {
            vad.midSilenceFrames += 1;
          }
        }

        // Perceptual waveform level (0..1) above ambient noise floor
        var aboveFloor = Math.max(0, rms - vad.noiseFloor * 1.1);
        var level = clamp(Math.sqrt(aboveFloor / 0.18), 0, 1);
        vad.lastLevel = level;

        if (typeof opts.onLevel === "function") {
          try {
            opts.onLevel(level, {
              rms: rms,
              noiseFloor: vad.noiseFloor,
              threshold: vad.threshold,
              isSpeech: speechConfirmed,
              heardSpeech: vad.heardSpeech,
              silenceMs: vad.silenceMs,
              elapsedSec: elapsedSec
            });
          } catch (_e) {}
        }

        if (typeof opts.onTick === "function") {
          try {
            opts.onTick(elapsedSec, maxSec, maxSec > 0 ? clamp(elapsedSec / maxSec, 0, 1) : 0);
          } catch (_e) {}
        }

        // Max duration guard
        if (maxSec > 0 && elapsedSec >= maxSec) {
          triggerAutoStop("max_duration");
          return;
        }

        // Silence warning (1500ms) + Auto-stop (e.g. 3000ms) for BOTH initial & mid-speech silence
        var activeLimitMs = vad.heardSpeech ? silenceAutoStopMs : initialSilenceAutoStopMs;
        if (activeLimitMs > 0) {
          var phase = vad.heardSpeech ? "trailing" : "initial";
          if (vad.silenceMs >= activeLimitMs) {
            triggerAutoStop(vad.heardSpeech ? "silence_cutoff" : "initial_silence");
            return;
          }
          if (vad.silenceMs >= silenceWarningMs) {
            vad.warningActive = true;
            if (typeof opts.onSilenceWarning === "function") {
              try {
                opts.onSilenceWarning(vad.silenceMs, Math.max(0, activeLimitMs - vad.silenceMs), phase);
              } catch (_e) {}
            }
          }
        }
      }, 50);

      if (typeof opts.onStart === "function") {
        try { opts.onStart({ mimeType: rec.actualMime, maxDurationSec: maxSec }); } catch (_e) {}
      }

      return {
        started: true,
        mimeType: rec.actualMime,
        token: myRecToken
      };
    }

    /**
     * Stop active recording cleanly, awaiting recorder.onstop with zero 2.5s drop-to-zero race.
     * If stopping is already in progress, returns the same settlement Promise cleanly.
     */
    function stopRecording(reason) {
      if (activeStopPromise) return activeStopPromise;
      if (!activeRec) return Promise.resolve(null);
      if (activeRec.status === "requesting") {
        cancelRecording();
        return Promise.resolve(null);
      }
      return finalizeRecordingInternal(activeRec, reason || "manual");
    }

    /**
     * Immediately cancel active or pending recording and kill all MediaStream tracks.
     */
    function cancelRecording() {
      recordingToken += 1;
      lastSettledRec = null;
      var rec = activeRec;
      activeRec = null;
      if (!rec) return;
      rec.cancelled = true;
      rec.status = "cancelled";
      cleanupVadNodes(rec);
      if (rec.recorder && rec.recorder.state !== "inactive") {
        try { rec.recorder.onstop = null; } catch (_e) {}
        try { rec.recorder.onerror = null; } catch (_e) {}
        try { rec.recorder.stop(); } catch (_e) {}
      }
      stopMediaTracks(rec.stream);
    }

    applyConfig(initialConfig);
    ensureMediaSessionHandlers();
    bindTransientLifecycleListeners();

    return {
      VERSION: ENGINE_VERSION,

      // Config & AudioContext
      configure: applyConfig,
      getAudioContext: getAudioContext,
      unlockAudio: unlockAudio,
      playBeep: playBeep,

      // Manifest, Preload & Timings Cache
      loadManifest: loadManifest,
      getManifest: getManifest,
      hasStaticClip: hasStaticClip,
      resolveClipUrl: resolveClipUrl,
      preload: preload,
      prefetchNext: prefetchNext,
      loadTimings: loadTimings,
      buildFallbackTimings: buildFallbackTimings,
      getCachedBuffer: getCachedBuffer,
      clearCache: clearCache,
      getCacheStats: getCacheStats,

      // Passage Playback & Observable State
      unlock: unlockAudio,
      playPassage: playPassage,
      pause: pause,
      resume: resume,
      togglePause: togglePause,
      seek: seek,
      stop: stop,
      setRate: setRate,
      setVolume: setVolume,
      setLoop: setLoop,
      getState: getState,
      subscribe: subscribe,
      registerTransientAudio: registerTransientAudio,
      releaseAllTransientAudio: releaseAllTransientAudio,

      // Instant Word-Level Slicing & Alignment
      playWordSlice: playWordSlice,
      playUserWordSlice: playUserWordSlice,
      stopWordSlice: stopWordSlice,
      alignWordsToBuffer: alignWordsToBuffer,
      estimateUserWordTimestamps: estimateUserWordTimestamps,

      // Hardened Mutual-Exclusion Recorder & Real-Time VAD
      pickRecorderMime: pickRecorderMime,
      startRecording: startRecording,
      stopRecording: stopRecording,
      cancelRecording: cancelRecording,
      isRecording: isRecording,
      getRecordingState: getRecordingState,
      whenRecordingSettled: whenRecordingSettled,
      getUserRecording: getUserRecording,
      revokeAudioUrl: revokeAudioUrl,

      // Factory for isolated instances/tests
      createEngine: createEngine
    };
  }

  var singleton = createEngine();

  if (global) {
    global.SyfourAudioEngine = singleton;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = singleton;
  }
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);

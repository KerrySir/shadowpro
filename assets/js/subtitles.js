/* Subtitle parsing: URL detection, SRT/VTT/XML/plain text, translations, merging. */
(function () {
  'use strict';

  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
  var URL_RE = /^(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[^\s]*)?$/i;

  var SIZE_RULES = {
    short: null,
    standard: { minWords: 8, maxWords: 14, maxDur: 6 },
    long: { minWords: 15, maxWords: 25, maxDur: 10 }
  };

  /* ------------------------------------------------------------------ urls */

  function parseVideoId(input) {
    if (!input) return '';
    var value = String(input).trim();
    if (!value) return '';
    if (ID_RE.test(value)) return value;

    var url;
    try {
      url = new URL(value.indexOf('//') === -1 ? 'https://' + value : value);
    } catch (err) {
      return '';
    }

    var host = url.hostname.replace(/^www\./i, '').toLowerCase();
    var allowed = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'youtu.be'];
    if (allowed.indexOf(host) < 0) return '';

    var id = '';
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (/^\/watch\/?$/.test(url.pathname)) {
      id = url.searchParams.get('v') || '';
    } else {
      var match = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
      if (match) id = match[1];
    }
    return ID_RE.test(id) ? id : '';
  }

  /**
   * True when the pasted text is a link rather than subtitles: a single URL,
   * a YouTube share link with tracking parameters, or nothing but URLs.
   */
  function isVideoLinkInput(raw) {
    var text = String(raw || '').trim();
    if (!text) return false;
    var tokens = text.split(/\s+/).filter(Boolean);
    if (tokens.length > 3) return false;
    var urls = tokens.filter(function (token) {
      return URL_RE.test(token) || /^(?:https?:\/\/)\S+$/i.test(token);
    });
    if (!urls.length) return false;
    // Any remaining token that is a real word means this is prose, not a link.
    var words = tokens.filter(function (token) {
      return tokens.indexOf(token) > -1 && urls.indexOf(token) === -1 && /[A-Za-z\u4e00-\u9fff]{2,}/.test(token);
    });
    if (words.length > 0) return false;
    return urls.length === tokens.length || tokens.length <= 2;
  }

  /* ----------------------------------------------------------------- text */

  function decodeEntities(text) {
    return String(text)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
  }

  /* YouTube 自动字幕会把 cue 定位串（align:start position:0% …）混进正文，必须先剥掉 */
  var CUE_SETTING_KEY = '(?:align|position|line|size|region|vertical|anchor|snapToLines|margin)';
  var CUE_SETTING_LEADING = new RegExp('^(?:' + CUE_SETTING_KEY + '\\s*:\\s*\\S+\\s*)+', 'i');
  var CUE_SETTING_INLINE = new RegExp('\\b' + CUE_SETTING_KEY + '\\s*:\\s*(?:\\d{1,3}(?:\\.\\d+)?%?|start|end|center|middle|left|right|top|bottom|ltr|rtl|auto)(?![\\w%.])', 'gi');
  var CUE_SETTING_ONLY = new RegExp('^(?:' + CUE_SETTING_KEY + '\\s*:\\s*\\S+\\s*)+$', 'i');

  function stripCueSettings(text) {
    var out = String(text);
    var guard = 0;
    while (guard < 4 && CUE_SETTING_LEADING.test(out)) {
      out = out.replace(CUE_SETTING_LEADING, '');
      guard += 1;
    }
    out = out.replace(CUE_SETTING_INLINE, ' ');
    return out;
  }

  function stripTags(text) {
    return stripCueSettings(decodeEntities(String(text).replace(/<[^>]*>/g, '')))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isCjk(text) {
    return CJK_RE.test(String(text || ''));
  }

  function splitSentences(line) {
    var trimmed = String(line).replace(/\s+/g, ' ').trim();
    if (!trimmed) return [];
    var parts = trimmed.match(/[^.!?。！？]+[.!?。！？]+[)"'\u201d\u2019]*|[^.!?。！？]+$/g);
    if (!parts) return [trimmed];
    return parts
      .map(function (part) {
        return part.trim();
      })
      .filter(function (part) {
        return part.length > 0;
      });
  }

  function parseTimestamp(raw) {
    var value = String(raw).trim().replace(',', '.');
    var parts = value.split(':');
    if (parts.length < 2 || parts.length > 3) return NaN;
    var seconds = 0;
    for (var i = 0; i < parts.length; i += 1) {
      var n = parseFloat(parts[i]);
      if (!isFinite(n)) return NaN;
      seconds = seconds * 60 + n;
    }
    return seconds;
  }

  /* --------------------------------------------------------------- parsing */

  function splitForTranslation(lines) {
    var foreign = [];
    var cjk = [];
    lines.forEach(function (line) {
      if (isCjk(line)) cjk.push(line);
      else foreign.push(line);
    });
    return { foreign: foreign, cjk: cjk };
  }

  function parseTimedBlocks(text) {
    var blocks = String(text)
      .replace(/^WEBVTT[^\n]*(\n|$)/i, '')
      .replace(/\r\n?/g, '\n')
      .split(/\n{2,}/);
    var cues = [];

    blocks.forEach(function (block) {
      var lines = block.split('\n').filter(function (line) {
        return line.trim() !== '';
      });
      var timingIndex = -1;
      for (var i = 0; i < lines.length; i += 1) {
        if (lines[i].indexOf('-->') > -1) {
          timingIndex = i;
          break;
        }
      }
      if (timingIndex < 0) return;

      var arrow = lines[timingIndex].split('-->');
      if (arrow.length < 2) return;
      var start = parseTimestamp(arrow[0]);
      var endRaw = arrow[1].trim().split(/\s+/)[0];
      var end = parseTimestamp(endRaw);
      if (!isFinite(start) || !isFinite(end) || end <= start) return;

      var bodyLines = lines
        .slice(timingIndex + 1)
        .filter(function (line) {
          return !CUE_SETTING_ONLY.test(line.trim());
        })
        .map(stripTags)
        .filter(Boolean);
      if (!bodyLines.length) return;

      var parts = splitForTranslation(bodyLines);
      var text = parts.foreign.join(' ');
      var zh = parts.cjk.join(' ');
      if (!text && zh) {
        text = zh;
        zh = '';
      }
      if (!text) return;

      cues.push({ start: start, end: end, text: text, zh: zh || '', untimed: false });
    });

    return pairBilingual(cues);
  }

  /** Pairs neighbouring cues that share timing and differ in script (EN / 中文). */
  function pairBilingual(cues) {
    var out = [];
    for (var i = 0; i < cues.length; i += 1) {
      var current = cues[i];
      var next = cues[i + 1];
      if (
        next &&
        !current.zh &&
        Math.abs(current.start - next.start) < 0.12 &&
        Math.abs(current.end - next.end) < 0.35 &&
        isCjk(current.text) !== isCjk(next.text)
      ) {
        if (isCjk(next.text) && !isCjk(current.text)) {
          current.zh = next.text;
        } else if (isCjk(current.text) && !isCjk(next.text)) {
          current.zh = current.text;
          current.text = next.text;
        }
        i += 1;
      }
      out.push(current);
    }
    return out;
  }

  function parseXml(text) {
    var parsed = [];
    if (typeof DOMParser !== 'undefined') {
      try {
        var doc = new DOMParser().parseFromString(String(text), 'text/xml');
        if (!doc.getElementsByTagName('parsererror').length) {
          var nodes = doc.getElementsByTagName('text');
          for (var i = 0; i < nodes.length; i += 1) {
            var start = parseFloat(nodes[i].getAttribute('start'));
            var dur = parseFloat(nodes[i].getAttribute('dur') || nodes[i].getAttribute('d') || '0');
            var clean = stripTags(nodes[i].textContent || '');
            if (isFinite(start) && clean) {
              parsed.push({
                start: start,
                end: start + (isFinite(dur) && dur > 0 ? dur : 2.4),
                text: clean,
                zh: '',
                untimed: false
              });
            }
          }
        }
      } catch (err) {
        parsed = [];
      }
    }
    if (parsed.length) return parsed;

    var re = /<text[^>]*start="([\d.]+)"[^>]*?(?:dur|d)="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
    var match;
    while ((match = re.exec(String(text))) !== null) {
      var s = parseFloat(match[1]);
      var d = parseFloat(match[2]);
      var body = stripTags(match[3]);
      if (isFinite(s) && body) {
        parsed.push({ start: s, end: s + (isFinite(d) && d > 0 ? d : 2.4), text: body, zh: '', untimed: false });
      }
    }
    return parsed;
  }

  function stripLineNoise(line) {
    return String(line)
      .replace(/^\s*(?:\d{1,3}[.)\]:-]?\s+)/, '')
      .replace(/^\s*[-–—•*]\s+/, '')
      .replace(/^\s*\d{1,3}\s*$/, '')
      .replace(/^\s*\[[^\]]*\]\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Plain text: one sentence per line, no timeline. Numbering and blank lines
   * are removed, and a line holding several sentences is split on end marks.
   */
  function plainCues(text) {
    var cues = [];
    String(text)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .forEach(function (rawLine) {
        var line = stripLineNoise(rawLine);
        if (!line) return;
        if (/^\d{1,2}:\d{2}(:\d{2})?([.,]\d{1,3})?\s*-->/.test(line)) return;
        splitSentences(line).forEach(function (sentence) {
          cues.push({ start: 0, end: 0, text: sentence, zh: '', untimed: true });
        });
      });
    return cues;
  }


  function parseAssTime(value) {
    var parts = String(value || '').trim().split(':');
    if (parts.length !== 3) return NaN;
    var h = parseFloat(parts[0]);
    var m = parseFloat(parts[1]);
    var sec = parseFloat(parts[2]);
    if (!isFinite(h) || !isFinite(m) || !isFinite(sec)) return NaN;
    return h * 3600 + m * 60 + sec;
  }

  /** Best-effort ASS/SSA parsing: Dialogue lines, override tags stripped. */
  function parseAss(text) {
    var columns = ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
    var cues = [];

    String(text)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .forEach(function (line) {
        var trimmed = line.trim();
        var format = trimmed.match(/^Format:\s*(.+)$/i);
        if (format) {
          columns = format[1].split(',').map(function (cell) {
            return cell.trim().toLowerCase();
          });
          return;
        }
        var dialogue = trimmed.match(/^Dialogue:\s*(.+)$/i);
        if (!dialogue) return;

        var rest = dialogue[1];
        var parts = [];
        for (var i = 0; i < columns.length - 1; i += 1) {
          var comma = rest.indexOf(',');
          if (comma === -1) break;
          parts.push(rest.slice(0, comma));
          rest = rest.slice(comma + 1);
        }
        parts.push(rest);

        var startIndex = columns.indexOf('start');
        var endIndex = columns.indexOf('end');
        var textIndex = columns.indexOf('text');
        if (startIndex < 0 || endIndex < 0 || textIndex < 0) {
          startIndex = 1;
          endIndex = 2;
          textIndex = columns.length - 1;
        }

        var start = parseAssTime(parts[startIndex]);
        var end = parseAssTime(parts[endIndex]);
        var bodyLines = String(parts[textIndex] || '')
          .replace(/\{[^}]*\}/g, '')
          .replace(/\\[Nn]/g, '\n')
          .replace(/\\h/g, ' ')
          .split('\n')
          .map(function (piece) {
            return piece.replace(/\s+/g, ' ').trim();
          })
          .filter(Boolean);

        if (!isFinite(start) || !isFinite(end) || end <= start || !bodyLines.length) return;

        var split = splitForTranslation(bodyLines);
        var english = split.foreign.join(' ');
        var chinese = split.cjk.join(' ');
        cues.push({
          start: start,
          end: end,
          text: english || chinese,
          zh: english ? chinese : '',
          untimed: false
        });
      });

    return pairBilingual(cues);
  }

  function parseSubtitles(raw) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [];

    var cues = [];
    if (/^\[script info\]|^\[events\]|^\s*dialogue:/im.test(text)) {
      cues = parseAss(text);
    }
    if (!cues.length && (/^WEBVTT/i.test(text) || text.indexOf('-->') > -1)) {
      cues = parseTimedBlocks(text);
    }
    if (!cues.length && /<transcript[\s>]|<text[\s>]/i.test(text)) {
      cues = parseXml(text);
    }
    if (!cues.length) {
      cues = plainCues(text);
    }

    return cues
      .filter(function (cue) {
        return cue && cue.text && (cue.untimed || (isFinite(cue.start) && isFinite(cue.end) && cue.end > cue.start));
      })
      .sort(function (a, b) {
        return a.start - b.start;
      });
  }

  /* ---------------------------------------------------------- timings */

  function wordCount(text) {
    return String(text || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }

  function assignTimings(cues, duration) {
    var total = Number(duration);
    if (!isFinite(total) || total <= 1 || !cues.length) return cues;
    var words = cues.reduce(function (sum, cue) {
      return sum + wordCount(cue.text);
    }, 0);
    if (!words) return cues;

    var clock = 0.3;
    var usable = Math.max(2, total - 0.8);
    cues.forEach(function (cue) {
      var share = wordCount(cue.text) / words;
      var length = Math.max(1.2, usable * share);
      cue.start = clock;
      cue.end = Math.min(total - 0.05, clock + length);
      if (cue.end <= cue.start) cue.end = cue.start + 0.8;
      cue.untimed = false;
      clock = cue.end + 0.05;
    });
    return cues;
  }

  function rescale(cues, duration) {
    if (!cues.length || !isFinite(duration) || duration <= 0) return cues;
    var last = cues[cues.length - 1].end;
    if (!last || last <= 0) return cues;
    var factor = (duration - 0.5) / last;
    if (factor <= 0.2 || factor > 4) return cues;
    return cues.map(function (cue) {
      return {
        start: cue.start * factor,
        end: cue.end * factor,
        text: cue.text,
        zh: cue.zh,
        untimed: cue.untimed
      };
    });
  }

  /* ------------------------------------------------------------- merging */

  function endsSentence(text) {
    return /[.!?。！？]["'\u201d\u2019)]?\s*$/.test(String(text || '').trim());
  }

  /**
   * Merges neighbouring cues so each line carries more language.
   * short: untouched; standard: 8-14 words / 6s; long: 15-25 words / 10s.
   * Text is joined with spaces, so no words are dropped.
   */
  function mergeCues(cues, mode) {
    var cfg = SIZE_RULES[mode];
    if (!cfg || !cues.length) return cues.slice();

    // Without a timeline there is no reliable span to merge across, and plain
    // text is specified to stay one sentence per line.
    var allUntimed = cues.every(function (cue) {
      return cue.untimed;
    });
    if (allUntimed) return cues.slice();

    var out = [];
    var buffer = [];

    function flush() {
      if (!buffer.length) return;
      var untimed = buffer.some(function (cue) {
        return cue.untimed;
      });
      var zhParts = buffer
        .map(function (cue) {
          return cue.zh;
        })
        .filter(Boolean);
      out.push({
        text: buffer
          .map(function (cue) {
            return cue.text;
          })
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim(),
        zh: zhParts.join(' '),
        start: untimed ? 0 : buffer[0].start,
        end: untimed ? 0 : buffer[buffer.length - 1].end,
        untimed: untimed
      });
      buffer = [];
    }

    cues.forEach(function (cue) {
      buffer.push(cue);
      var words = wordCount(
        buffer
          .map(function (item) {
            return item.text;
          })
          .join(' ')
      );
      var untimed = buffer.some(function (item) {
        return item.untimed;
      });
      var span = untimed ? 0 : buffer[buffer.length - 1].end - buffer[0].start;

      if (words >= cfg.maxWords || (cfg.maxDur && span > cfg.maxDur)) {
        flush();
      } else if (words >= cfg.minWords && endsSentence(cue.text)) {
        flush();
      }
    });

    flush();
    return out;
  }

  /* ---------------------------------------------------------------- sample */

  var SAMPLE = [
    ['Hey, before we start, let me ask you something.', '嘿，开始之前，我先问你一件事。', 0.6, 4.0],
    ['How long have you been learning English?', '你学英语多久了？', 4.3, 7.2],
    ['Most people say a few years, and then they go quiet.', '大多数人会说学了几年，然后就不吭声了。', 7.5, 11.6],
    ['Because reading is easy, and speaking is not.', '因为读容易，说可不容易。', 11.9, 15.2],
    ['You know the words, but your mouth does not.', '单词你都认识，但嘴巴还不认识。', 15.5, 19.2],
    ['That gap is not a vocabulary problem.', '这个差距不是词汇量的问题。', 19.5, 23.2],
    ['It is a rhythm problem.', '是节奏的问题。', 23.5, 25.6],
    ['Shadowing fixes rhythm.', '跟读练的就是节奏。', 25.9, 28.4],
    ['You play one short line, and you speak along with it.', '你放一小句，跟着它一起说。', 28.7, 33.4],
    ['Not after it. With it.', '不是听完再说，是跟它一起说。', 33.7, 36.2],
    ['At first you will be a beat behind.', '刚开始你总会慢半拍。', 36.5, 40.2],
    ['That is fine. Keep going.', '没关系，接着来。', 40.5, 43.0],
    ['Try to match the melody, not just the words.', '试着跟上语调，而不只是单词。', 43.3, 47.4],
    ['Listen to where the voice goes up.', '听它在哪儿往上走。', 47.7, 50.4],
    ['Listen to where it falls.', '听它在哪儿落下来。', 50.7, 53.0],
    ['Then copy that shape with your own voice.', '再用你自己的声音把这个形状复制出来。', 53.3, 57.2],
    ['Record yourself once, and play it back.', '录一遍自己，再放回来听。', 57.5, 61.2],
    ['It will sound strange at first.', '一开始听着会很怪。', 61.5, 64.4],
    ['Everyone sounds strange at first.', '谁刚开始听着都怪。', 64.7, 67.6],
    ['Do the same line five times, slowly.', '同一句话，慢慢来五遍。', 67.9, 72.4],
    ['Then do it once at full speed.', '然后再用正常速度来一遍。', 72.7, 76.2],
    ['That last one is the one that counts.', '最后那一遍才算数。', 76.5, 80.0],
    ['Come back tomorrow and do it again.', '明天再来练一遍。', 80.3, 84.4],
    ['That is how speaking becomes automatic.', '口语就是这么变成本能的。', 84.7, 88.6]
  ];

  function sampleCues() {
    return SAMPLE.map(function (row) {
      return { start: row[2], end: row[3], text: row[0], zh: row[1], untimed: false };
    });
  }

  /* ------------------------------------------------------------ auto fetch */

  function fetchOne(url, timeoutMs) {
    return new Promise(function (resolve) {
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
        resolve('');
      }, timeoutMs);

      var options = controller
        ? { signal: controller.signal, mode: 'cors', credentials: 'omit' }
        : { mode: 'cors' };
      fetch(url, options)
        .then(function (response) {
          if (!response.ok) return '';
          return response.text();
        })
        .then(function (body) {
          clearTimeout(timer);
          resolve(body || '');
        })
        .catch(function () {
          clearTimeout(timer);
          resolve('');
        });
    });
  }

  var DEFAULT_TUNNEL = 'https://8mxgrp-ip-58-48-159-70.tunnelmole.net';
  var CLOUD_ENDPOINT = '/.netlify/functions/tr?v=';
  var STATIC_ENDPOINTS = [
    'http://127.0.0.1:8787/?v='
  ];
  var TUNNEL_CONFIG_URL = '/tunnel.json';
  var TUNNEL_KEY = 'sp.tunnelBase';

  function isLocalPage() {
    var h = location.hostname;
    if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(h)) return true;
    /* 局域网直连（手机与电脑同 Wi-Fi）同样可用本机代理 */
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  }

  function localProxyEndpoint() {
    return 'http://' + location.hostname + ':8790/?v=';
  }

  function loadTunnelConfig(timeoutMs) {
    var cached = '';
    try { cached = localStorage.getItem(TUNNEL_KEY) || ''; } catch (e) { cached = ''; }
    if (cached) {
      window.SP = window.SP || {};
      window.SP.tunnelBase = cached;
    }
    return fetchJson(TUNNEL_CONFIG_URL, timeoutMs || 3500).then(function (cfg) {
      var b = cfg && cfg.base ? String(cfg.base).replace(/\/+$/, '') : '';
      if (b) {
        window.SP = window.SP || {};
        window.SP.tunnelBase = b;
        try { localStorage.setItem(TUNNEL_KEY, b); } catch (e) {}
      }
      return b || cached;
    }).catch(function () { return cached; });
  }

  function buildEndpoints() {
    var list = [];
    function push(x) {
      if (x && list.indexOf(x) === -1) list.push(x);
    }
    if (window.SP && window.SP.tunnelBase) {
      push(String(window.SP.tunnelBase).replace(/\/+$/, '') + '/?v=');
    }
    push(DEFAULT_TUNNEL + '/?v=');
    if (isLocalPage()) push(localProxyEndpoint());
    if (location.protocol === 'http:' || location.protocol === 'https:') push(CLOUD_ENDPOINT);
    return list;
  }

  function fetchJson(url, timeoutMs) {
    return new Promise(function (resolve) {
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
        resolve(null);
      }, timeoutMs);

      var options = controller
        ? { signal: controller.signal, mode: 'cors', credentials: 'omit' }
        : { mode: 'cors' };
      fetch(url, options)
        .then(function (response) {
          return response.ok ? response.json() : null;
        })
        .then(function (data) {
          clearTimeout(timer);
          resolve(data || null);
        })
        .catch(function () {
          clearTimeout(timer);
          resolve(null);
        });
    });
  }

  function fetchAuto(videoId, timeoutMs) {
    if (!videoId) return Promise.resolve([]);
    var budget = timeoutMs || 32000;
    var PER_TRY = 12000;

    return loadTunnelConfig(1200).catch(function () {}).then(function () {
      var endpoints = buildEndpoints();
      var started = Date.now();
      var index = 0;

      function next() {
        if (index >= endpoints.length) return Promise.resolve([]);
        var left = budget - (Date.now() - started);
        if (left <= 800) return Promise.resolve([]);
        var url = endpoints[index] + encodeURIComponent(videoId);
        index += 1;
        return fetchJson(url, Math.min(PER_TRY, left)).then(function (data) {
          if (data && data.ok === false) {
            window.SP = window.SP || {};
            window.SP.autoError = { code: data.code || '', message: data.message || '', videoId: videoId };
          }
          if (!data || !data.ok) return next();
          var cues = (data.cues || []).map(function (c) {
            return { start: c.start, end: c.end, text: c.text, untimed: false };
          });
          if (cues.length) {
            window.SP = window.SP || {};
            window.SP.lastMeta = { title: data.title || '', lang: data.lang || '', isAuto: !!data.isAuto };
            return cues;
          }
          return next();
        });
      }

      return next();
    }).catch(function () {
      return [];
    });
  }

  window.SP = window.SP || {};
  window.SP.subs = {
    parseVideoId: parseVideoId,
    isVideoLinkInput: isVideoLinkInput,
    parseSubtitles: parseSubtitles,
    sampleCues: sampleCues,
    assignTimings: assignTimings,
    mergeCues: mergeCues,
    rescale: rescale,
    wordCount: wordCount,
    isCjk: isCjk,
    fetchAuto: fetchAuto
  };
})();

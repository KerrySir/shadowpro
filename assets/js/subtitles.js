/* YouTube URL parsing, subtitle parsing and the built-in sample lesson. */
(function () {
  'use strict';

  var ID_RE = /^[A-Za-z0-9_-]{11}$/;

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

  function stripTags(text) {
    return decodeEntities(String(text).replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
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

  function parseTimedBlocks(text) {
    var blocks = String(text).replace(/\r\n?/g, '\n').split(/\n{2,}/);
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

      var timing = lines[timingIndex];
      var arrow = timing.split('-->');
      if (arrow.length < 2) return;
      var start = parseTimestamp(arrow[0]);
      var endRaw = arrow[1].trim().split(/\s+/)[0];
      var end = parseTimestamp(endRaw);
      if (!isFinite(start) || !isFinite(end) || end <= start) return;

      var body = lines.slice(timingIndex + 1).join(' ').trim();
      var clean = stripTags(body);
      if (!clean) return;
      cues.push({ start: start, end: end, text: clean });
    });
    return cues;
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
              parsed.push({ start: start, end: start + (isFinite(dur) && dur > 0 ? dur : 2.4), text: clean });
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
      if (isFinite(s) && body) parsed.push({ start: s, end: s + (isFinite(d) && d > 0 ? d : 2.4), text: body });
    }
    return parsed;
  }

  function estimateCues(lines) {
    var cues = [];
    var clock = 0.4;
    lines.forEach(function (line) {
      var text = line.replace(/^[-–—]\s*/, '').trim();
      if (!text) return;
      if (/^\d+$/.test(text)) return;
      if (/^\d{1,2}:\d{2}(:\d{2})?([.,]\d{1,3})?\s*-->/.test(text)) return;
      if (!/[A-Za-z\u00C0-\u024F\u0400-\u04FF]/.test(text)) return;
      var words = text.split(/\s+/).filter(Boolean).length;
      var duration = Math.min(6.5, Math.max(1.4, words * 0.38 + 0.6));
      cues.push({ start: clock, end: clock + duration, text: text, estimated: true });
      clock += duration + 0.2;
    });
    return cues;
  }

  function parseSubtitles(raw) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [];

    var cues = [];
    if (/^WEBVTT/i.test(text) || text.indexOf('-->') > -1) {
      cues = parseTimedBlocks(text.replace(/^WEBVTT[^\n]*\n?/i, ''));
    }
    if (!cues.length && /<transcript[\s>]|<text[\s>]/i.test(text)) {
      cues = parseXml(text);
    }
    if (!cues.length) {
      cues = estimateCues(text.split('\n'));
    }

    cues.sort(function (a, b) {
      return a.start - b.start;
    });

    return cues.filter(function (cue) {
      return cue.text && isFinite(cue.start) && isFinite(cue.end) && cue.end > cue.start;
    });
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
        estimated: cue.estimated
      };
    });
  }

  /* ---------------------------------------------------------------- sample */

  var SAMPLE = [
    ['Hey, before we start, let me ask you something.', 0.6, 4.0],
    ['How long have you been learning English?', 4.3, 7.2],
    ['Most people say a few years, and then they go quiet.', 7.5, 11.6],
    ['Because reading is easy, and speaking is not.', 11.9, 15.2],
    ['You know the words, but your mouth does not.', 15.5, 19.2],
    ['That gap is not a vocabulary problem.', 19.5, 23.2],
    ['It is a rhythm problem.', 23.5, 25.6],
    ['Shadowing fixes rhythm.', 25.9, 28.4],
    ['You play one short line, and you speak along with it.', 28.7, 33.4],
    ['Not after it. With it.', 33.7, 36.2],
    ['At first you will be a beat behind.', 36.5, 40.2],
    ['That is fine. Keep going.', 40.5, 43.0],
    ['Try to match the melody, not just the words.', 43.3, 47.4],
    ['Listen to where the voice goes up.', 47.7, 50.4],
    ['Listen to where it falls.', 50.7, 53.0],
    ['Then copy that shape with your own voice.', 53.3, 57.2],
    ['Record yourself once, and play it back.', 57.5, 61.2],
    ['It will sound strange at first.', 61.5, 64.4],
    ['Everyone sounds strange at first.', 64.7, 67.6],
    ['Do the same line five times, slowly.', 67.9, 72.4],
    ['Then do it once at full speed.', 72.7, 76.2],
    ['That last one is the one that counts.', 76.5, 80.0],
    ['Come back tomorrow and do it again.', 80.3, 84.4],
    ['That is how speaking becomes automatic.', 84.7, 88.6]
  ];

  function sampleCues() {
    return SAMPLE.map(function (row) {
      return { start: row[1], end: row[2], text: row[0] };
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

      var options = controller ? { signal: controller.signal, mode: 'cors', credentials: 'omit' } : { mode: 'cors' };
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

  /**
   * Tries YouTube's public caption endpoints. Failure is the normal outcome in
   * browsers (CORS), so this never rejects and never blocks the UI for long.
   */
  function fetchAuto(videoId, timeoutMs) {
    var budget = timeoutMs || 4000;
    if (!videoId) return Promise.resolve([]);
    var encoded = encodeURIComponent(videoId);
    var urls = [
      'https://www.youtube.com/api/timedtext?v=' + encoded + '&lang=en',
      'https://www.youtube.com/api/timedtext?v=' + encoded + '&lang=en&kind=asr',
      'https://video.google.com/timedtext?lang=en&v=' + encoded
    ];

    var started = Date.now();
    var index = 0;

    function next() {
      if (index >= urls.length) return Promise.resolve([]);
      var left = budget - (Date.now() - started);
      if (left <= 250) return Promise.resolve([]);
      var url = urls[index];
      index += 1;
      return fetchOne(url, Math.min(left, budget)).then(function (body) {
        var cues = body ? parseSubtitles(body) : [];
        if (cues.length) return cues;
        return next();
      });
    }

    return next().catch(function () {
      return [];
    });
  }

  window.SP = window.SP || {};
  window.SP.subs = {
    parseVideoId: parseVideoId,
    parseSubtitles: parseSubtitles,
    sampleCues: sampleCues,
    rescale: rescale,
    fetchAuto: fetchAuto
  };
})();
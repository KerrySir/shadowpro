/* SayFlow 网络工具：隧道地址、批量翻译、录音 WAV 采集与转写 */
(function () {
  'use strict';

  var DEFAULT_TUNNEL = 'https://8mxgrp-ip-58-48-159-70.tunnelmole.net';
  var TUNNEL_KEY = 'sp.tunnelBase';

  function candidateBases() {
    var raw = [];
    raw.push(window.SP && window.SP.tunnelBase);
    try {
      raw.push(localStorage.getItem(TUNNEL_KEY));
    } catch (err) {
      /* ignore */
    }
    raw.push(DEFAULT_TUNNEL);
    /* 局域网直连（手机与电脑同 Wi-Fi）时，优先用电脑上的本机代理 */
    if (/^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) {
      raw.push('http://' + location.hostname + ':8790');
    }
    var list = [];
    for (var i = 0; i < raw.length; i += 1) {
      var value = String(raw[i] || '').trim().replace(/\/+$/, '');
      if (value && list.indexOf(value) === -1) list.push(value);
    }
    return list;
  }

  function base() {
    var list = candidateBases();
    return list.length ? list[0] : '';
  }

  /* 依次尝试所有候选隧道地址，首个 2xx/JSON 成功即返回 */
  function requestJson(pathBuilder, init, ms) {
    var list = candidateBases();
    if (!list.length) return Promise.reject(new Error('no tunnel'));
    var index = 0;
    function attempt() {
      if (index >= list.length) return Promise.reject(new Error('all tunnels failed'));
      var host = list[index];
      index += 1;
      var task = fetch(pathBuilder(host), init).then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      });
      return withTimeout(task, ms).catch(function () {
        return attempt();
      });
    }
    return attempt();
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        reject(new Error('timeout'));
      }, ms);
      promise.then(
        function (value) {
          clearTimeout(timer);
          resolve(value);
        },
        function (err) {
          clearTimeout(timer);
          reject(err);
        }
      );
    });
  }

  /* ------------------------------------------------------------- translate */
  var zhCache = {};

  function translate(lines, tl) {
    if (!lines || !lines.length) return Promise.resolve([]);
    var q = lines.join('\n');
    return requestJson(
      function (host) {
        return host + '/tr?sl=en&tl=' + encodeURIComponent(tl || 'zh-CN') + '&q=' + encodeURIComponent(q);
      },
      { mode: 'cors', cache: 'no-store' },
      20000
    ).then(function (data) {
      if (!data || !data.ok || !data.lines) throw new Error('translate failed');
      return data.lines;
    });
  }

  function keyOf(text) {
    return String(text || '').trim();
  }

  function ensureZh(cue, tl, done) {
    if (!cue) return;
    var raw = keyOf(cue.text);
    if (!raw) return;
    if (cue.zh && cue.zhFrom === raw) {
      if (done) done(cue.zh);
      return;
    }
    if (zhCache[raw]) {
      cue.zh = zhCache[raw];
      cue.zhFrom = raw;
      if (done) done(cue.zh);
      return;
    }
    if (cue.zhPending) return;
    cue.zhPending = true;
    translate([raw], tl)
      .then(function (lines) {
        var value = (lines && lines[0]) || '';
        cue.zhPending = false;
        if (value) {
          zhCache[raw] = value;
          cue.zh = value;
          cue.zhFrom = raw;
          if (done) done(value);
        }
      })
      .catch(function () {
        cue.zhPending = false;
        if (cue.zhTries && cue.zhTries >= 2) return;
        cue.zhTries = (cue.zhTries || 0) + 1;
        setTimeout(function () {
          if (cue.zh && cue.zhFrom === raw) return;
          ensureZh(cue, tl, done);
        }, 600);
      });
  }

  /* ------------------------------------------------------------------- asr */
  function asr(blob, lang) {
    if (!blob) return Promise.resolve('');
    return requestJson(
      function (host) {
        return host + '/asr?lang=' + encodeURIComponent((lang || 'en').split('-')[0]);
      },
      {
        method: 'POST',
        mode: 'cors',
        cache: 'no-store',
        headers: { 'Content-Type': 'audio/wav' },
        body: blob
      },
      90000
    ).then(function (data) {
      if (!data || !data.ok) throw new Error((data && data.code) || 'asr failed');
      return String(data.text || '').trim();
    });
  }

  /* ------------------------------------------------------------- pcm -> wav */
  var pcm = {
    ctx: null,
    source: null,
    node: null,
    chunks: [],
    rate: 0,
    active: false
  };

  function encodeWav(samples, rate) {
    var buffer = new ArrayBuffer(44 + samples.length * 2);
    var view = new DataView(buffer);
    var writeString = function (offset, text) {
      for (var i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    var offset = 44;
    for (var i = 0; i < samples.length; i += 1) {
      var value = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, value < 0 ? value * 0x8000 : value * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function start(stream) {
    if (!stream || pcm.active) return false;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      pcm.ctx = new Ctx();
      pcm.source = pcm.ctx.createMediaStreamSource(stream);
      pcm.node = pcm.ctx.createScriptProcessor(4096, 1, 1);
      pcm.chunks = [];
      pcm.rate = pcm.ctx.sampleRate;
      pcm.active = true;
      pcm.node.onaudioprocess = function (event) {
        if (!pcm.active) return;
        var input = event.inputBuffer.getChannelData(0);
        pcm.chunks.push(new Float32Array(input));
      };
      pcm.source.connect(pcm.node);
      pcm.node.connect(pcm.ctx.destination);
      if (pcm.ctx.state === 'suspended' && pcm.ctx.resume) pcm.ctx.resume();
      return true;
    } catch (err) {
      pcm.active = false;
      return false;
    }
  }

  function stop() {
    if (!pcm.active) return null;
    pcm.active = false;
    var total = 0;
    pcm.chunks.forEach(function (chunk) {
      total += chunk.length;
    });
    var merged = new Float32Array(total);
    var offset = 0;
    pcm.chunks.forEach(function (chunk) {
      merged.set(chunk, offset);
      offset += chunk.length;
    });
    var rate = pcm.rate || 44100;
    var chunks = pcm.chunks;
    pcm.chunks = [];
    try {
      if (pcm.node) {
        pcm.node.onaudioprocess = null;
        pcm.node.disconnect();
      }
      if (pcm.source) pcm.source.disconnect();
      if (pcm.ctx && pcm.ctx.close) pcm.ctx.close();
    } catch (err) {
      /* ignore */
    }
    pcm.node = null;
    pcm.source = null;
    pcm.ctx = null;
    if (total < 1600) return null;
    return encodeWav(merged, rate);
  }

  window.SP = window.SP || {};
  window.SP.net = {
    base: base,
    translate: translate,
    ensureZh: ensureZh,
    asr: asr,
    cacheZh: function (text, value) {
      var raw = keyOf(text);
      if (raw && value) zhCache[raw] = value;
    }
  };
  window.SP.pcm = { start: start, stop: stop, isActive: function () { return pcm.active; } };
})();

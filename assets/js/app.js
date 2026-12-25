/* ShadowPro application: views, playback control, recording, progress. */
(function () {
  'use strict';

  var I18N = window.SP.i18n;
  var SUBS = window.SP.subs;
  var PLAYER = window.SP.player;
  var REC = window.SP.recorder;
  var t = I18N.t;

  var MAX_RECORD_MS = 30000;

  var state = {
    view: 'home',
    videoId: '',
    source: 'none',
    cues: [],
    index: 0,
    loop: false,
    rate: 1,
    player: null,
    playerFailed: false,
    sampleMode: false,
    done: [],
    sessionDone: {},
    recordings: {},
    recordCount: 0,
    sessionStart: Date.now(),
    ticker: null,
    audio: null,
    recording: false,
    recordingPending: false,
    imported: ''
  };

  var el = {};

  function $(id) {
    return document.getElementById(id);
  }

  function cacheEls() {
    el.views = document.querySelectorAll('[data-view]');
    el.urlForm = $('url-form');
    el.urlInput = $('url-input');
    el.urlError = $('url-error');
    el.pasteBtn = $('paste-btn');
    el.sampleBtn = $('sample-btn');
    el.playerFrame = $('player-frame');
    el.playerPlaceholder = $('player-placeholder');
    el.playerNotice = $('player-notice');
    el.videoId = $('video-id');
    el.cueText = $('cue-text');
    el.cueProgress = $('cue-progress');
    el.prevBtn = $('prev-btn');
    el.nextBtn = $('next-btn');
    el.playBtn = $('play-btn');
    el.loopBtn = $('loop-btn');
    el.speedBtns = document.querySelectorAll('.seg');
    el.subsInput = $('subs-input');
    el.subsError = $('subs-error');
    el.usePasted = $('use-pasted');
    el.useSample = $('use-sample');
    el.importBack = $('import-back');
    el.practiceBack = $('practice-back');
    el.finishBtn = $('finish-btn');
    el.sourceChips = document.querySelectorAll('[data-source]');
    el.sourceStatus = $('source-status');
    el.recArea = document.querySelector('.rec-area');
    el.recDot = $('rec-dot');
    el.recLabel = $('rec-label');
    el.recTimer = $('rec-timer');
    el.recordBtn = $('record-btn');
    el.playMine = $('play-mine');
    el.playOriginal = $('play-original');
    el.recError = $('rec-error');
    el.restartBtn = $('restart-btn');
    el.statSentences = $('stat-sentences');
    el.statRecordings = $('stat-recordings');
    el.statTime = $('stat-time');
    el.langBtns = document.querySelectorAll('.lang-btn');
  }

  /* --------------------------------------------------------------- helpers */

  function showView(name) {
    state.view = name;
    Array.prototype.forEach.call(el.views, function (view) {
      var match = view.getAttribute('data-view') === name;
      view.classList.toggle('is-active', match);
      view.hidden = !match;
    });
    var header = document.querySelector('.app-header');
    if (header && name !== 'home') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function setError(node, message) {
    if (!node) return;
    if (!message) {
      node.textContent = '';
      node.hidden = true;
      return;
    }
    node.textContent = message;
    node.hidden = false;
  }

  function flashNotice(message) {
    if (!el.playerNotice) return;
    el.playerNotice.textContent = message;
    el.playerNotice.hidden = false;
    if (state.noticeTimer) clearTimeout(state.noticeTimer);
    state.noticeTimer = setTimeout(function () {
      el.playerNotice.hidden = true;
    }, 4200);
  }

  function progressKey() {
    return 'shadowpro.progress.' + (state.videoId || 'sample');
  }

  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(progressKey());
      var parsed = raw ? JSON.parse(raw) : [];
      state.done = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      state.done = [];
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(progressKey(), JSON.stringify(state.done));
    } catch (err) {
      /* storage unavailable */
    }
  }

  function markDone(index) {
    if (index < 0 || index >= state.cues.length) return;
    if (state.done.indexOf(index) === -1) {
      state.done.push(index);
      saveProgress();
    }
    state.sessionDone[index] = true;
  }

  /* ---------------------------------------------------------------- player */

  function applyRate() {
    if (state.player) state.player.setRate(state.rate);
  }

  function initPlayer(videoId) {
    state.player = null;
    state.playerFailed = false;
    if (el.playerPlaceholder) {
      el.playerPlaceholder.hidden = false;
      el.playerPlaceholder.textContent = t('playerLoading');
    }
    if (el.playerNotice) el.playerNotice.hidden = true;

    if (!videoId) {
      state.playerFailed = true;
      if (el.playerPlaceholder) el.playerPlaceholder.textContent = t('sampleMode');
      return;
    }

    PLAYER.create({
      frameEl: el.playerFrame,
      videoId: videoId,
      onState: function (code) {
        if (code === 0) stopTicker();
      },
      onError: function () {
        state.player = null;
        state.playerFailed = true;
        if (el.playerPlaceholder) {
          el.playerPlaceholder.hidden = false;
          el.playerPlaceholder.textContent = t('playerUnavailable');
        }
      }
    })
      .then(function (player) {
        state.player = player;
        state.playerFailed = false;
        if (el.playerPlaceholder) el.playerPlaceholder.hidden = true;
        applyRate();
      })
      .catch(function () {
        state.player = null;
        state.playerFailed = true;
        if (el.playerPlaceholder) {
          el.playerPlaceholder.hidden = false;
          el.playerPlaceholder.textContent = t('playerUnavailable');
        }
      });
  }

  function stopTicker() {
    if (state.ticker) {
      clearInterval(state.ticker);
      state.ticker = null;
    }
  }

  function startTicker() {
    stopTicker();
    state.ticker = setInterval(function () {
      var player = state.player;
      var cue = state.cues[state.index];
      if (!player || !cue) {
        stopTicker();
        return;
      }
      var now = player.getTime();
      if (now >= cue.end - 0.06) {
        if (state.loop) {
          player.seek(cue.start + 0.02);
          player.play();
          markDone(state.index);
        } else {
          player.pause();
          stopTicker();
          markDone(state.index);
        }
      }
    }, 80);
  }

  function playCue() {
    var cue = state.cues[state.index];
    if (!cue) return;
    if (!state.player) {
      flashNotice(state.videoId ? t('playerUnavailable') : t('sampleMode'));
      return;
    }
    state.player.setRate(state.rate);
    state.player.seek(cue.start + 0.02);
    state.player.play();
    startTicker();
  }

  function playOriginal() {
    if (!state.player) {
      flashNotice(state.videoId ? t('playerUnavailable') : t('sampleMode'));
      return;
    }
    playCue();
  }

  /* ------------------------------------------------------------------- cues */

  function setCues(cues, source) {
    state.cues = cues || [];
    state.source = source;
    state.sampleMode = !state.videoId;
    loadProgress();
    state.index = 0;
    for (var i = 0; i < state.cues.length; i += 1) {
      if (state.done.indexOf(i) === -1) {
        state.index = i;
        break;
      }
    }
    renderCue();
    updateSourceUi();
    showView('practice');
  }

  function updateSourceUi() {
    Array.prototype.forEach.call(el.sourceChips, function (chip) {
      chip.classList.toggle('is-on', chip.getAttribute('data-source') === state.source);
    });
    if (!el.sourceStatus) return;
    if (state.source === 'auto') el.sourceStatus.textContent = t('sourceAuto') + ' · ' + state.cues.length;
    else if (state.source === 'paste') el.sourceStatus.textContent = t('statusManual') + ' · ' + state.cues.length;
    else if (state.source === 'sample') el.sourceStatus.textContent = t('statusSample') + ' · ' + state.cues.length;
    else el.sourceStatus.textContent = t('noCues');
  }

  function renderCue() {
    var cue = state.cues[state.index];
    if (!cue) {
      el.cueText.textContent = t('noCues');
      el.cueProgress.textContent = '0 / ' + state.cues.length;
      el.prevBtn.disabled = true;
      el.nextBtn.disabled = true;
      el.loopBtn.disabled = true;
      el.playBtn.disabled = true;
      if (el.recordBtn && !state.recording) el.recordBtn.textContent = recordLabel();
      return;
    }
    el.cueText.textContent = cue.text;
    el.cueProgress.textContent = state.index + 1 + ' / ' + state.cues.length;
    el.prevBtn.disabled = state.index === 0;
    el.nextBtn.disabled = false;
    el.loopBtn.disabled = false;
    el.playBtn.disabled = false;
    el.playMine.disabled = !state.recordings[state.index];
    if (el.recordBtn && !state.recording) el.recordBtn.textContent = recordLabel();
    el.videoId.textContent = state.videoId || t('statusSample');
  }

  function goTo(index) {
    if (index < 0) index = 0;
    if (index >= state.cues.length) {
      finishSession();
      return;
    }
    state.index = index;
    stopTicker();
    renderCue();
  }

  /* -------------------------------------------------------------- recording */

  function updateRecTimer(ms) {
    if (el.recTimer) el.recTimer.textContent = (ms / 1000).toFixed(1) + 's';
  }

  function recordLabel() {
    return state.recordings[state.index] ? t('reRecord') : t('record');
  }

  function setRecordingUi(active) {
    state.recording = active;
    state.recordingPending = false;
    if (el.recArea) el.recArea.classList.toggle('is-recording', active);
    if (el.recordBtn) {
      el.recordBtn.classList.toggle('is-recording', active);
      el.recordBtn.textContent = active ? t('recordStop') : recordLabel();
    }
    if (el.recLabel) el.recLabel.textContent = active ? t('recording') : t('recReady');
    if (!active) updateRecTimer(0);
  }

  function recordingError(code) {
    if (code === 'denied') setError(el.recError, t('micDenied'));
    else if (code === 'missing') setError(el.recError, t('micMissing'));
    else setError(el.recError, t('micUnsupported'));
  }

  function startRecording() {
    if (state.recording || state.recordingPending) return;
    setError(el.recError, '');
    state.recordingPending = true;
    if (el.recLabel) el.recLabel.textContent = t('micRequest');
    if (el.recTimer) el.recTimer.textContent = '0.0s';
    REC.start({
      maxMs: 999999,
      onTick: function (ms) {
        updateRecTimer(ms);
        if (ms >= MAX_RECORD_MS) stopRecording(true);
      }
    })
      .then(function () {
        state.recordingPending = false;
        setRecordingUi(true);
      })
      .catch(function (err) {
        state.recordingPending = false;
        if (el.recLabel) el.recLabel.textContent = t('recReady');
        recordingError(err && err.message);
      });
  }

  function stopRecording(autoStopped) {
    if (!state.recording) return;
    REC.stop()
      .then(function (result) {
        var index = state.index;
        if (state.recordings[index] && state.recordings[index].url) {
          try {
            URL.revokeObjectURL(state.recordings[index].url);
          } catch (err) {
            /* ignore */
          }
        }
        state.recordings[index] = { url: result.url, ms: result.ms };
        state.recordCount += 1;
        setRecordingUi(false);
        el.playMine.disabled = false;
        el.recLabel.textContent = t('recorded');
        if (autoStopped) flashNotice(t('recTooLong'));
        markDone(index);
      })
      .catch(function () {
        setRecordingUi(false);
      });
  }

  function toggleRecording() {
    if (state.recording) stopRecording(false);
    else startRecording();
  }

  function playMine() {
    var rec = state.recordings[state.index];
    if (!rec) {
      flashNotice(t('playMineMissing'));
      return;
    }
    if (state.audio) {
      try {
        state.audio.pause();
      } catch (err) {
        /* ignore */
      }
    }
    state.audio = new Audio(rec.url);
    state.audio.play().catch(function () {
      /* autoplay policies: ignore silently */
    });
  }

  /* ------------------------------------------------------------------ flows */

  function startWithVideo(videoId) {
    state.videoId = videoId;
    state.source = 'none';
    state.cues = [];
    state.index = 0;
    state.sampleMode = false;
    state.sessionStart = Date.now();
    el.videoId.textContent = videoId;
    showView('practice');
    renderCue();
    initPlayer(videoId);
    tryAuto(videoId);
  }

  function startSample() {
    state.videoId = '';
    state.source = 'sample';
    state.sessionStart = Date.now();
    showView('practice');
    initPlayer('');
    setCues(SUBS.sampleCues(), 'sample');
  }

  function tryAuto(videoId) {
    if (!videoId) {
      flashNotice(t('sampleMode'));
      return;
    }
    if (el.sourceStatus) el.sourceStatus.textContent = t('autoTrying');
    SUBS.fetchAuto(videoId, 4000)
      .then(function (cues) {
        if (cues && cues.length) {
          setCues(cues, 'auto');
        } else {
          if (el.sourceStatus) el.sourceStatus.textContent = t('autoFailed');
          showView('import');
          setError(el.subsError, '');
        }
      })
      .catch(function () {
        if (el.sourceStatus) el.sourceStatus.textContent = t('autoFailed');
        showView('import');
      });
  }

  function usePasted() {
    var text = el.subsInput ? el.subsInput.value.trim() : '';
    if (!text) {
      setError(el.subsError, t('subsEmpty'));
      return;
    }
    var cues = SUBS.parseSubtitles(text);
    if (!cues.length) {
      setError(el.subsError, t('subsParseFailed'));
      return;
    }
    setError(el.subsError, '');
    if (state.player && state.player.getDuration() > 0) {
      cues = SUBS.rescale(cues, state.player.getDuration());
    }
    setCues(cues, 'paste');
  }

  function finishSession() {
    stopTicker();
    var sentences = Object.keys(state.sessionDone).length;
    var seconds = Math.max(0, Math.round((Date.now() - state.sessionStart) / 1000));
    el.statSentences.textContent = String(sentences);
    el.statRecordings.textContent = String(state.recordCount);
    el.statTime.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    showView('done');
  }

  function restart() {
    stopTicker();
    REC.cancel();
    setRecordingUi(false);
    if (state.player && state.player.destroy) state.player.destroy();
    state.player = null;
    state.cues = [];
    state.index = 0;
    state.recordings = {};
    state.recordCount = 0;
    state.sessionDone = {};
    state.source = 'none';
    state.videoId = '';
    state.sampleMode = false;
    if (el.urlInput) el.urlInput.value = '';
    if (el.subsInput) el.subsInput.value = '';
    if (el.playerPlaceholder) {
      el.playerPlaceholder.hidden = false;
      el.playerPlaceholder.textContent = t('playerLoading');
    }
    if (el.playerNotice) el.playerNotice.hidden = true;
    updateRecTimer(0);
    showView('home');
  }

  /* ---------------------------------------------------------------- wiring */

  function bindEvents() {
    el.urlForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var raw = el.urlInput.value.trim();
      if (!raw) {
        setError(el.urlError, t('emptyUrl'));
        return;
      }
      var id = SUBS.parseVideoId(raw);
      if (!id) {
        setError(el.urlError, t('invalidUrl'));
        return;
      }
      setError(el.urlError, '');
      startWithVideo(id);
    });

    if (el.pasteBtn) {
      el.pasteBtn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard
            .readText()
            .then(function (text) {
              if (text) {
                el.urlInput.value = text.trim();
                setError(el.urlError, '');
                el.urlForm.dispatchEvent(new Event('submit', { cancelable: true }));
              }
            })
            .catch(function () {
              el.urlInput.focus();
            });
        } else {
          el.urlInput.focus();
        }
      });
    }

    if (el.sampleBtn) el.sampleBtn.addEventListener('click', startSample);
    if (el.usePasted) el.usePasted.addEventListener('click', usePasted);
    if (el.useSample) {
      el.useSample.addEventListener('click', function () {
        var cues = SUBS.sampleCues();
        if (!state.videoId) {
          state.cues = cues;
          state.source = 'sample';
          state.sampleMode = true;
          loadProgress();
          state.index = 0;
          renderCue();
          updateSourceUi();
          showView('practice');
        } else {
          setCues(cues, 'sample');
        }
      });
    }
    if (el.importBack) {
      el.importBack.addEventListener('click', function () {
        showView(state.cues.length ? 'practice' : 'home');
      });
    }
    if (el.practiceBack) el.practiceBack.addEventListener('click', function () {
      stopTicker();
      showView('home');
    });
    if (el.finishBtn) el.finishBtn.addEventListener('click', finishSession);
    if (el.restartBtn) el.restartBtn.addEventListener('click', restart);

    el.prevBtn.addEventListener('click', function () {
      goTo(state.index - 1);
    });
    el.nextBtn.addEventListener('click', function () {
      goTo(state.index + 1);
    });
    el.playBtn.addEventListener('click', playCue);
    el.loopBtn.addEventListener('click', function () {
      state.loop = !state.loop;
      el.loopBtn.classList.toggle('is-on', state.loop);
      el.loopBtn.setAttribute('aria-pressed', state.loop ? 'true' : 'false');
      if (state.loop) playCue();
      else stopTicker();
    });

    Array.prototype.forEach.call(el.speedBtns, function (btn) {
      btn.addEventListener('click', function () {
        state.rate = Number(btn.getAttribute('data-rate')) || 1;
        Array.prototype.forEach.call(el.speedBtns, function (other) {
          var on = other === btn;
          other.classList.toggle('is-on', on);
          other.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        applyRate();
      });
    });

    Array.prototype.forEach.call(el.sourceChips, function (chip) {
      chip.addEventListener('click', function () {
        var source = chip.getAttribute('data-source');
        if (source === 'auto') tryAuto(state.videoId);
        else if (source === 'paste') showView('import');
        else if (source === 'sample') {
          setCues(SUBS.sampleCues(), 'sample');
        }
      });
    });

    el.recordBtn.addEventListener('click', toggleRecording);
    el.playMine.addEventListener('click', playMine);
    el.playOriginal.addEventListener('click', playOriginal);

    Array.prototype.forEach.call(el.langBtns, function (btn) {
      btn.addEventListener('click', function () {
        I18N.setLang(btn.getAttribute('data-lang'));
      });
    });

    document.addEventListener('sp:lang', function () {
      updateSourceUi();
      if (state.recording) setRecordingUi(true);
      else if (el.recLabel) el.recLabel.textContent = t('recReady');
      if (!state.player && state.playerFailed && el.playerPlaceholder) {
        el.playerPlaceholder.textContent = state.videoId ? t('playerUnavailable') : t('sampleMode');
      }
      if (el.playerNotice && !el.playerNotice.hidden) {
        el.playerNotice.textContent = state.videoId ? t('playerUnavailable') : t('sampleMode');
      }
      if (state.cues.length) renderCue();
    });
  }

  function init() {
    cacheEls();
    I18N.apply(document);
    bindEvents();
    updateRecTimer(0);
    if (el.videoId) el.videoId.textContent = '—';
    renderCue();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
/* ShadowPro application: views, cue pipeline, playback, recording, progress. */
(function () {
  'use strict';

  var I18N = window.SP.i18n;
  var SUBS = window.SP.subs;
  var PLAYER = window.SP.player;
  var REC = window.SP.recorder;
  var t = I18N.t;

  var MAX_RECORD_MS = 30000;
  var KEY_SIZE = 'shadowpro.size';
  var KEY_TRANSLATE = 'shadowpro.translate';

  function readStored(key, fallback) {
    try {
      var value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function writeStored(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      /* storage unavailable */
    }
  }

  var state = {
    view: 'home',
    videoId: '',
    source: 'none',
    baseCues: [],
    cues: [],
    index: 0,
    size: ['short', 'standard', 'long'].indexOf(readStored(KEY_SIZE, 'standard')) > -1
      ? readStored(KEY_SIZE, 'standard')
      : 'standard',
    translate: readStored(KEY_TRANSLATE, '1') !== '0',
    loop: false,
    rate: 1,
    player: null,
    playerFailed: false,
    baseUntimed: false,
    autoUnavailable: false,
    done: [],
    sessionDone: {},
    recordings: {},
    recordCount: 0,
    recording: false,
    recordingPending: false,
    sessionStart: Date.now(),
    ticker: null,
    audio: null,
    audioIndex: -1,
    noticeTimer: null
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
    el.cueZh = $('cue-zh');
    el.cueProgress = $('cue-progress');
    el.prevBtn = $('prev-btn');
    el.nextBtn = $('next-btn');
    el.playBtn = $('play-btn');
    el.loopBtn = $('loop-btn');
    el.speedBtns = document.querySelectorAll('.seg');
    el.sizeSelect = $('size-select');
    el.translateToggle = $('translate-toggle');
    el.subsInput = $('subs-input');
    el.subsError = $('subs-error');
    el.fileInput = $('subs-file');
    el.fileName = $('file-name');
    el.uploadError = $('upload-error');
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
    el.myRec = $('my-rec');
    el.myDuration = $('my-duration');
    el.myRef = $('my-ref');
    el.myPlay = $('my-play');
    el.myRerecord = $('my-rerecord');
    el.myDelete = $('my-delete');
    el.restartBtn = $('restart-btn');
    el.statSentences = $('stat-sentences');
    el.statRecordings = $('stat-recordings');
    el.statTime = $('stat-time');
    el.langSelect = $('lang-select');
  }

  /* --------------------------------------------------------------- helpers */

  function showView(name) {
    state.view = name;
    Array.prototype.forEach.call(el.views, function (view) {
      var match = view.getAttribute('data-view') === name;
      view.classList.toggle('is-active', match);
      view.hidden = !match;
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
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

  function stickyNotice(message) {
    if (!el.playerNotice) return;
    if (state.noticeTimer) {
      clearTimeout(state.noticeTimer);
      state.noticeTimer = null;
    }
    el.playerNotice.textContent = message;
    el.playerNotice.hidden = false;
  }

  function hideNotice() {
    if (!el.playerNotice) return;
    if (state.noticeTimer) {
      clearTimeout(state.noticeTimer);
      state.noticeTimer = null;
    }
    el.playerNotice.hidden = true;
  }

  function currentCue() {
    return state.cues[state.index] || null;
  }

  function progressKey() {
    return 'shadowpro.progress.' + (state.videoId || 'sample') + '.' + state.size;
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
    writeStored(progressKey(), JSON.stringify(state.done));
  }

  function markDone(index) {
    if (index < 0 || index >= state.cues.length) return;
    if (state.done.indexOf(index) === -1) {
      state.done.push(index);
      saveProgress();
    }
    state.sessionDone[index] = true;
  }

  function firstUndoneIndex() {
    for (var i = 0; i < state.cues.length; i += 1) {
      if (state.done.indexOf(i) === -1) return i;
    }
    return 0;
  }

  function indexAtTime(seconds) {
    if (!state.cues.length) return 0;
    var value = Number(seconds) || 0;
    for (var i = 0; i < state.cues.length; i += 1) {
      var cue = state.cues[i];
      if (!cue.untimed && value >= cue.start && value < cue.end) return i;
    }
    var best = 0;
    var bestDiff = Infinity;
    state.cues.forEach(function (cue, index) {
      var start = cue.untimed ? 0 : cue.start;
      var diff = Math.abs(start - value);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = index;
      }
    });
    return best;
  }

  function currentAnchor() {
    if (state.player) {
      var time = state.player.getTime();
      if (time > 0) return time;
    }
    var cue = currentCue();
    return cue ? cue.start : 0;
  }

  /* ---------------------------------------------------------------- player */

  function applyRate() {
    if (state.player) state.player.setRate(state.rate);
  }

  function applyDurationIfPossible() {
    var duration = state.player ? state.player.getDuration() : 0;
    if (!duration || !state.baseUntimed || !state.baseCues.length) return false;
    SUBS.assignTimings(state.baseCues, duration);
    state.baseUntimed = false;
    return true;
  }

  function initPlayer(videoId) {
    state.player = null;
    state.playerFailed = false;
    if (el.playerPlaceholder) {
      el.playerPlaceholder.hidden = false;
      el.playerPlaceholder.textContent = t('playerLoading');
    }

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
        if (applyDurationIfPossible()) {
          rebuildCues(true);
          renderCue();
        }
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
      var cue = currentCue();
      if (!player || !cue) {
        stopTicker();
        return;
      }
      if (player.getTime() >= cue.end - 0.06) {
        if (state.loop) {
          player.seek(cue.start + 0.02);
          player.play();
          markDone(state.index);
        } else {
          player.pause();
          stopTicker();
          markDone(state.index);
          renderCue();
        }
      }
    }, 80);
  }

  function playCue() {
    var cue = currentCue();
    if (!cue) return;
    if (cue.untimed) {
      stickyNotice(t('noTimeline'));
      return;
    }
    if (!state.player) {
      flashNotice(state.videoId ? t('playerUnavailable') : t('sampleMode'));
      return;
    }
    state.player.setRate(state.rate);
    state.player.seek(cue.start + 0.02);
    state.player.play();
    startTicker();
  }

  /* ------------------------------------------------------------ cue pipeline */

  function rebuildCues(keepPosition) {
    var anchor = keepPosition ? currentAnchor() : null;
    state.cues = SUBS.mergeCues(state.baseCues, state.size);
    if (anchor !== null) {
      state.index = indexAtTime(anchor);
    }
    if (state.index >= state.cues.length) state.index = state.cues.length ? state.cues.length - 1 : 0;
  }

  function setBaseCues(cues, source) {
    state.baseCues = cues.map(function (cue) {
      return { start: cue.start, end: cue.end, text: cue.text, zh: cue.zh || '', untimed: Boolean(cue.untimed) };
    });
    state.baseUntimed = state.baseCues.some(function (cue) {
      return cue.untimed;
    });
    state.source = source;
    state.sampleMode = !state.videoId;
    applyDurationIfPossible();
    rebuildCues(false);
    loadProgress();
    state.index = firstUndoneIndex();
    renderCue();
    updateSourceUi();
    showView('practice');
  }

  function updateSourceUi() {
    Array.prototype.forEach.call(el.sourceChips, function (chip) {
      chip.classList.toggle('is-on', chip.getAttribute('data-source') === state.source);
    });
    if (!el.sourceStatus) return;
    var label =
      state.source === 'auto'
        ? t('sourceAuto')
        : state.source === 'paste'
        ? t('statusManual')
        : state.source === 'file'
        ? t('statusFile')
        : state.source === 'sample'
        ? t('statusSample')
        : t('noCues');
    el.sourceStatus.textContent = label + ' · ' + state.cues.length;
  }

  function updateTranslateButton() {
    if (!el.translateToggle) return;
    el.translateToggle.setAttribute('aria-pressed', state.translate ? 'true' : 'false');
    el.translateToggle.textContent = state.translate ? t('translateHide') : t('translateShow');
  }

  function renderCue() {
    var cue = currentCue();
    updateTranslateButton();

    if (!cue) {
      el.cueText.textContent = t('noCues');
      if (el.cueZh) {
        el.cueZh.hidden = true;
        el.cueZh.textContent = '';
      }
      el.cueProgress.textContent = '0 / 0';
      el.prevBtn.disabled = true;
      el.nextBtn.disabled = true;
      el.loopBtn.disabled = true;
      el.playBtn.disabled = true;
      el.playOriginal.disabled = true;
      updateRecordingUi();
      return;
    }

    el.cueText.textContent = cue.text;

    if (el.cueZh) {
      if (state.translate) {
        el.cueZh.hidden = false;
        el.cueZh.textContent = cue.zh || t('noTranslation');
        el.cueZh.classList.toggle('is-missing', !cue.zh);
      } else {
        el.cueZh.hidden = true;
      }
    }

    el.cueProgress.textContent = state.index + 1 + ' / ' + state.cues.length;
    el.prevBtn.disabled = state.index === 0;
    el.nextBtn.disabled = false;
    el.loopBtn.disabled = false;

    var playable = !cue.untimed;
    el.playBtn.disabled = !playable;
    el.playOriginal.disabled = !playable;
    if (!playable) stickyNotice(t('noTimeline'));
    else if (el.playerNotice && !el.playerNotice.hidden && el.playerNotice.textContent === t('noTimeline')) hideNotice();

    el.videoId.textContent = state.videoId || t('statusSample');
    updateRecordingUi();
  }

  function goTo(index) {
    if (index < 0) index = 0;
    if (index >= state.cues.length) {
      finishSession();
      return;
    }
    state.index = index;
    stopTicker();
    stopAudio();
    renderCue();
  }

  /* -------------------------------------------------------------- recording */

  function updateRecTimer(ms) {
    if (el.recTimer) el.recTimer.textContent = (ms / 1000).toFixed(1) + 's';
  }

  function setPlayState(on) {
    if (el.playMine) {
      el.playMine.textContent = on ? t('playing') : t('playMine');
      el.playMine.classList.toggle('is-playing', on);
    }
    if (el.myPlay) {
      el.myPlay.textContent = on ? t('playing') : t('playMine');
      el.myPlay.classList.toggle('is-playing', on);
    }
  }

  function updateRecordingUi() {
    var cue = currentCue();
    var take = state.recordings[state.index];

    if (el.playMine) el.playMine.disabled = !take;
    if (el.myRec) el.myRec.hidden = !take;

    if (take) {
      if (el.myDuration) el.myDuration.textContent = (take.ms / 1000).toFixed(1) + 's';
      if (el.myRef) el.myRef.textContent = cue ? cue.text : '';
      setPlayState(Boolean(state.audio) && state.audioIndex === state.index && !state.audio.paused);
    } else {
      setPlayState(false);
    }

    if (el.recordBtn && !state.recording && !state.recordingPending) {
      el.recordBtn.textContent = take ? t('reRecord') : t('record');
    }
  }

  function setRecordingUi(active) {
    state.recording = active;
    state.recordingPending = false;
    if (el.recArea) el.recArea.classList.toggle('is-recording', active);
    if (el.recordBtn) {
      el.recordBtn.classList.toggle('is-recording', active);
      el.recordBtn.textContent = active
        ? t('recordStop')
        : state.recordings[state.index]
        ? t('reRecord')
        : t('record');
    }
    if (el.recLabel) el.recLabel.textContent = active ? t('recording') : t('recReady');
    if (!active) updateRecTimer(0);
  }

  function stopAudio() {
    if (state.audio) {
      try {
        state.audio.pause();
      } catch (err) {
        /* ignore */
      }
    }
    state.audio = null;
    state.audioIndex = -1;
    setPlayState(false);
  }

  function playMyRecording() {
    var take = state.recordings[state.index];
    if (!take) return;

    if (state.audio && state.audioIndex === state.index && !state.audio.paused) {
      stopAudio();
      return;
    }

    stopAudio();
    var audio = new Audio(take.url);
    state.audio = audio;
    state.audioIndex = state.index;
    setPlayState(true);

    audio.addEventListener('ended', function () {
      if (state.audio === audio) {
        state.audio = null;
        state.audioIndex = -1;
        setPlayState(false);
      }
    });
    audio.addEventListener('pause', function () {
      if (state.audio === audio) setPlayState(false);
    });
    audio.play().catch(function () {
      setPlayState(false);
    });
  }

  function deleteRecording() {
    var take = state.recordings[state.index];
    if (!take) return;
    stopAudio();
    try {
      URL.revokeObjectURL(take.url);
    } catch (err) {
      /* ignore */
    }
    delete state.recordings[state.index];
    updateRecordingUi();
  }

  function recordingError(code) {
    if (el.recError) el.recError.dataset.code = code || '';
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
        if (el.recLabel) el.recLabel.textContent = t('recorded');
        if (autoStopped) flashNotice(t('recTooLong'));
        markDone(index);
        renderCue();
      })
      .catch(function () {
        setRecordingUi(false);
      });
  }

  function toggleRecording() {
    if (state.recording) stopRecording(false);
    else startRecording();
  }

  /* ------------------------------------------------------------------ flows */

  function startWithVideo(videoId) {
    state.videoId = videoId;
    state.source = 'none';
    state.baseCues = [];
    state.cues = [];
    state.index = 0;
    state.sessionStart = Date.now();
    hideNotice();
    el.videoId.textContent = videoId;
    showView('practice');
    renderCue();
    initPlayer(videoId);
    tryAuto(videoId);
  }

  function startSample() {
    state.videoId = '';
    state.sessionStart = Date.now();
    hideNotice();
    showView('practice');
    initPlayer('');
    setBaseCues(SUBS.sampleCues(), 'sample');
  }

  function tryAuto(videoId) {
    if (!videoId) {
      flashNotice(t('sampleMode'));
      return;
    }
    if (el.sourceStatus) el.sourceStatus.textContent = t('autoTrying');
    SUBS.fetchAuto(videoId, 25000)
      .then(function (cues) {
        if (cues && cues.length) {
          setBaseCues(cues, 'auto');
        } else {
          markAutoUnavailable();
          showView('import');
          setError(el.subsError, '');
        }
      })
      .catch(function () {
        markAutoUnavailable();
        showView('import');
      });
  }

  var MAX_FILE_BYTES = 5 * 1024 * 1024;
  var ALLOWED_EXT = ['srt', 'vtt', 'txt', 'ass'];

  function resetFileInput() {
    if (el.fileInput) el.fileInput.value = '';
  }

  function fileExt(name) {
    var parts = String(name || '').toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
  }

  function handleFile(file) {
    if (!file) return;
    setError(el.uploadError, '');
    if (el.fileName) {
      el.fileName.textContent = file.name;
      el.fileName.hidden = false;
    }

    if (ALLOWED_EXT.indexOf(fileExt(file.name)) === -1) {
      setError(el.uploadError, t('errFileType'));
      resetFileInput();
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(el.uploadError, t('errFileSize'));
      resetFileInput();
      return;
    }
    if (!file.size) {
      setError(el.uploadError, t('errFileEmpty'));
      resetFileInput();
      return;
    }

    var reader = new FileReader();
    reader.onerror = function () {
      setError(el.uploadError, t('errFileNoCues'));
      resetFileInput();
    };
    reader.onload = function () {
      var text = String(reader.result || '');
      if (!text.trim()) {
        setError(el.uploadError, t('errFileEmpty'));
        resetFileInput();
        return;
      }
      var cues = SUBS.parseSubtitles(text);
      var ext = fileExt(file.name);
      var needsTimeline = ext === 'srt' || ext === 'vtt' || ext === 'ass';
      var hasTimeline = cues.some(function (cue) {
        return !cue.untimed;
      });
      if (!cues.length || (needsTimeline && !hasTimeline)) {
        setError(el.uploadError, t('errFileNoCues'));
        resetFileInput();
        return;
      }
      resetFileInput();
      setBaseCues(cues, 'file');
      flashNotice(t('uploadOk'));
    };
    reader.readAsText(file, 'utf-8');
  }

  function markAutoUnavailable() {
    state.autoUnavailable = true;
    var chip = document.querySelector('.chip[data-source="auto"]');
    if (chip) {
      chip.disabled = true;
      chip.setAttribute('aria-disabled', 'true');
    }
    if (el.sourceStatus) el.sourceStatus.textContent = t('autoDisabled');
  }

  function usePasted() {
    var text = el.subsInput ? el.subsInput.value.trim() : '';
    if (!text) {
      setError(el.subsError, t('subsEmpty'));
      return;
    }
    if (SUBS.isVideoLinkInput(text)) {
      setError(el.subsError, t('errVideoLink'));
      return;
    }
    var cues = SUBS.parseSubtitles(text);
    if (!cues.length) {
      setError(el.subsError, t('subsParseFailed'));
      return;
    }
    setError(el.subsError, '');
    setBaseCues(cues, 'paste');
  }

  function finishSession() {
    stopTicker();
    stopAudio();
    var sentences = Object.keys(state.sessionDone).length;
    var seconds = Math.max(0, Math.round((Date.now() - state.sessionStart) / 1000));
    el.statSentences.textContent = String(sentences);
    el.statRecordings.textContent = String(state.recordCount);
    el.statTime.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    showView('done');
  }

  function restart() {
    stopTicker();
    stopAudio();
    REC.cancel();
    setRecordingUi(false);
    if (state.player && state.player.destroy) state.player.destroy();
    state.player = null;
    state.baseCues = [];
    state.cues = [];
    state.index = 0;
    state.recordings = {};
    state.recordCount = 0;
    state.sessionDone = {};
    state.source = 'none';
    state.videoId = '';
    state.baseUntimed = false;
    if (el.urlInput) el.urlInput.value = '';
    if (el.subsInput) el.subsInput.value = '';
    if (el.playerPlaceholder) {
      el.playerPlaceholder.hidden = false;
      el.playerPlaceholder.textContent = t('playerLoading');
    }
    hideNotice();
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

    if (el.fileInput) {
      el.fileInput.addEventListener('change', function () {
        var file = el.fileInput.files && el.fileInput.files[0];
        handleFile(file);
      });
    }

    if (el.sampleBtn) el.sampleBtn.addEventListener('click', startSample);
    if (el.usePasted) el.usePasted.addEventListener('click', usePasted);
    if (el.useSample) {
      el.useSample.addEventListener('click', function () {
        setBaseCues(SUBS.sampleCues(), 'sample');
      });
    }
    if (el.importBack) {
      el.importBack.addEventListener('click', function () {
        showView(state.cues.length ? 'practice' : 'home');
      });
    }
    if (el.practiceBack) {
      el.practiceBack.addEventListener('click', function () {
        stopTicker();
        stopAudio();
        showView('home');
      });
    }
    if (el.finishBtn) el.finishBtn.addEventListener('click', finishSession);
    if (el.restartBtn) el.restartBtn.addEventListener('click', restart);

    el.prevBtn.addEventListener('click', function () {
      goTo(state.index - 1);
    });
    el.nextBtn.addEventListener('click', function () {
      goTo(state.index + 1);
    });
    el.playBtn.addEventListener('click', playCue);
    el.playOriginal.addEventListener('click', playCue);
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

    if (el.sizeSelect) {
      el.sizeSelect.value = state.size;
      el.sizeSelect.addEventListener('change', function () {
        state.size = ['short', 'standard', 'long'].indexOf(el.sizeSelect.value) > -1
          ? el.sizeSelect.value
          : 'standard';
        writeStored(KEY_SIZE, state.size);
        loadProgress();
        rebuildCues(true);
        renderCue();
      });
    }

    if (el.translateToggle) {
      el.translateToggle.addEventListener('click', function () {
        state.translate = !state.translate;
        writeStored(KEY_TRANSLATE, state.translate ? '1' : '0');
        renderCue();
      });
    }

    Array.prototype.forEach.call(el.sourceChips, function (chip) {
      chip.addEventListener('click', function () {
        var source = chip.getAttribute('data-source');
        if (source === 'auto') tryAuto(state.videoId);
        else if (source === 'paste') showView('import');
        else if (source === 'sample') setBaseCues(SUBS.sampleCues(), 'sample');
      });
    });

    el.recordBtn.addEventListener('click', toggleRecording);
    el.playMine.addEventListener('click', playMyRecording);
    if (el.myPlay) el.myPlay.addEventListener('click', playMyRecording);
    if (el.myRerecord) el.myRerecord.addEventListener('click', startRecording);
    if (el.myDelete) el.myDelete.addEventListener('click', deleteRecording);

    if (el.langSelect) {
      el.langSelect.value = I18N.getLang();
      el.langSelect.addEventListener('change', function () {
        I18N.setLang(el.langSelect.value);
      });
    }

    document.addEventListener('sp:lang', function () {
      if (state.autoUnavailable && state.source === 'none' && el.sourceStatus) {
        el.sourceStatus.textContent = t('autoDisabled');
      } else {
        updateSourceUi();
      }
      updateTranslateButton();
      if (el.recLabel) {
        el.recLabel.textContent = state.recording
          ? t('recording')
          : state.recordingPending
          ? t('micRequest')
          : t('recReady');
      }
      if (el.recError && !el.recError.hidden && el.recError.dataset.code) {
        recordingError(el.recError.dataset.code);
      }
      if (!state.player && state.playerFailed && el.playerPlaceholder) {
        el.playerPlaceholder.textContent = state.videoId ? t('playerUnavailable') : t('sampleMode');
      }
      if (el.playerNotice && !el.playerNotice.hidden && currentCue() && currentCue().untimed) {
        stickyNotice(t('noTimeline'));
      }
      renderCue();
    });
  }

  function init() {
    cacheEls();
    I18N.apply(document);
    bindEvents();
    updateRecTimer(0);
    if (el.videoId) el.videoId.textContent = '—';
    updateTranslateButton();
    renderCue();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
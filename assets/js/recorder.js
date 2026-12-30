/* MediaRecorder wrapper: start / stop / auto-stop at a limit, clear errors. */
(function () {
  'use strict';

  var MIME_CANDIDATES = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/aac',
    'audio/ogg;codecs=opus'
  ];

  var state = {
    recorder: null,
    stream: null,
    chunks: [],
    startedAt: 0,
    timer: null,
    maxMs: 30000,
    onTick: null,
    onAutoStop: null,
    stopResolve: null,
    stopReject: null,
    stopping: false
  };

  function isSupported() {
    return Boolean(
      typeof window.MediaRecorder !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  }

  function pickMime() {
    if (!isSupported() || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    for (var i = 0; i < MIME_CANDIDATES.length; i += 1) {
      if (MediaRecorder.isTypeSupported(MIME_CANDIDATES[i])) return MIME_CANDIDATES[i];
    }
    return '';
  }

  function releaseStream() {
    if (state.stream) {
      state.stream.getTracks().forEach(function (track) {
        try {
          track.stop();
        } catch (err) {
          /* ignore */
        }
      });
      state.stream = null;
    }
  }

  function clearTimer() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
  }

  function elapsedMs() {
    return state.startedAt ? Date.now() - state.startedAt : 0;
  }

  function finishWithResult() {
    var elapsed = elapsedMs();
    var blob = new Blob(state.chunks, { type: state.recorder && state.recorder.mimeType ? state.recorder.mimeType : 'audio/webm' });
    var url = URL.createObjectURL(blob);
    state.chunks = [];
    var resolve = state.stopResolve;
    state.stopResolve = null;
    state.stopReject = null;
    state.stopping = false;
    if (resolve) resolve({ url: url, ms: elapsed, size: blob.size, mime: blob.type });
  }

  function internalStop(auto) {
    if (!state.recorder || state.stopping) return;
    state.stopping = true;
    clearTimer();
    try {
      state.recorder.stop();
    } catch (err) {
      state.stopping = false;
      return;
    }
    releaseStream();
    if (auto && typeof state.onAutoStop === 'function') {
      try {
        state.onAutoStop(elapsedMs());
      } catch (err) {
        /* ignore */
      }
    }
  }

  function start(options) {
    var opts = options || {};
    return new Promise(function (resolve, reject) {
      if (!isSupported()) {
        reject(new Error('unsupported'));
        return;
      }
      if (state.recorder) {
        reject(new Error('busy'));
        return;
      }

      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then(function (stream) {
          state.stream = stream;
          state.chunks = [];
          state.maxMs = opts.maxMs || 30000;
          state.onTick = opts.onTick || null;
          state.onAutoStop = opts.onAutoStop || null;

          var mime = pickMime();
          var recorder;
          try {
            recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
          } catch (err) {
            releaseStream();
            reject(new Error('unsupported'));
            return;
          }

          state.recorder = recorder;
          state.stopping = false;
          state.startedAt = Date.now();

          recorder.ondataavailable = function (event) {
            if (event.data && event.data.size > 0) state.chunks.push(event.data);
          };
          recorder.onstop = function () {
            state.recorder = null;
            finishWithResult();
          };
          recorder.onerror = function () {
            clearTimer();
            releaseStream();
            state.recorder = null;
            state.stopping = false;
          };

          try {
            recorder.start();
          } catch (err) {
            releaseStream();
            state.recorder = null;
            reject(new Error('unsupported'));
            return;
          }

          state.timer = setInterval(function () {
            var ms = elapsedMs();
            if (typeof state.onTick === 'function') {
              try {
                state.onTick(ms);
              } catch (err) {
                /* ignore */
              }
            }
            if (ms >= state.maxMs) internalStop(true);
          }, 100);

          resolve();
        })
        .catch(function (err) {
          var name = err && err.name ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
            reject(new Error('denied'));
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
            reject(new Error('missing'));
          } else {
            reject(new Error('unsupported'));
          }
        });
    });
  }

  function stop() {
    return new Promise(function (resolve, reject) {
      if (!state.recorder) {
        reject(new Error('idle'));
        return;
      }
      state.stopResolve = resolve;
      state.stopReject = reject;
      internalStop(false);
    });
  }

  function isRecording() {
    return Boolean(state.recorder);
  }

  function cancel() {
    clearTimer();
    if (state.recorder) {
      try {
        state.recorder.stop();
      } catch (err) {
        /* ignore */
      }
      state.recorder = null;
    }
    releaseStream();
    state.chunks = [];
    state.stopping = false;
    state.stopResolve = null;
  }

  window.SP = window.SP || {};
  window.SP.recorder = {
    isSupported: isSupported,
    start: start,
    stop: stop,
    isRecording: isRecording,
    currentStream: function () {
      return state.stream;
    },
    cancel: cancel
  };
})();

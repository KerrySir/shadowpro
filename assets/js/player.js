/* YouTube IFrame API wrapper with hard timeouts so the UI never hangs. */
(function () {
  'use strict';

  var API_SRC = 'https://www.youtube.com/iframe_api';
  var apiPromise = null;
  var mountCounter = 0;

  function apiAvailable() {
    return Boolean(window.YT && typeof window.YT.Player === 'function');
  }

  function loadApi(timeoutMs) {
    if (apiAvailable()) return Promise.resolve(true);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise(function (resolve) {
      var settled = false;
      var script = document.createElement('script');

      function finish(ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok && apiAvailable());
      }

      var timer = setTimeout(function () {
        finish(false);
      }, timeoutMs || 12000);

      var previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof previous === 'function') {
          try {
            previous();
          } catch (err) {
            /* ignore third-party handler errors */
          }
        }
        finish(true);
      };

      script.src = API_SRC;
      script.async = true;
      script.onerror = function () {
        finish(false);
      };
      document.head.appendChild(script);
    });

    apiPromise = apiPromise.then(function (ok) {
      if (!ok) apiPromise = null;
      return ok;
    });

    return apiPromise;
  }

  function originParam() {
    try {
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return location.origin;
      }
    } catch (err) {
      /* file:// */
    }
    return '';
  }

  function create(options) {
    var frameEl = options.frameEl;
    var videoId = options.videoId;
    var onState = options.onState || function () {};
    var onError = options.onError || function () {};

    if (!frameEl || !videoId) {
      return Promise.reject(new Error('missing'));
    }

    return loadApi(options.apiTimeout || 6000).then(function (ok) {
      if (!ok) throw new Error('api');

      return new Promise(function (resolve, reject) {
        var mount = document.createElement('div');
        mount.className = 'player-mount';
        mount.id = 'sp-player-' + (mountCounter += 1);
        mount.style.position = 'absolute';
        mount.style.inset = '0';
        mount.style.width = '100%';
        mount.style.height = '100%';
        frameEl.appendChild(mount);

        var readyTimer = setTimeout(function () {
          reject(new Error('ready-timeout'));
        }, options.readyTimeout || 8000);

        var seekTimer = null;
        var seekToken = 0;

        var playerVars = {
          enablejsapi: 1,
          rel: 0,
          playsinline: 1,
          modestbranding: 1,
          iv_load_policy: 3
        };
        if (originParam()) playerVars.origin = originParam();

        var instance;
        try {
          instance = new window.YT.Player(mount.id, {
            videoId: videoId,
            playerVars: playerVars,
            events: {
              onReady: function () {
                clearTimeout(readyTimer);
                resolve({
                  seek: function (seconds) {
                    var target = Math.max(0, seconds);
                    var tries = 0;
                    seekToken += 1;
                    var myToken = seekToken;
                    /* 新 seek 必须作废旧重试定时器，否则旧目标会把时间轴拉回去 */
                    if (seekTimer) {
                      clearInterval(seekTimer);
                      seekTimer = null;
                    }
                    function fire() {
                      try {
                        instance.seekTo(target, true);
                      } catch (err) {
                        /* ignore */
                      }
                    }
                    fire();
                    /* 播放器在缓冲/暂停态会丢弃 seekTo，重试直到时间轴跟上目标 */
                    seekTimer = setInterval(function () {
                      if (myToken !== seekToken) {
                        clearInterval(seekTimer);
                        seekTimer = null;
                        return;
                      }
                      tries += 1;
                      var current = 0;
                      try {
                        current = Number(instance.getCurrentTime()) || 0;
                      } catch (err) {
                        current = 0;
                      }
                      if (Math.abs(current - target) <= 2.5 || tries >= 6) {
                        clearInterval(seekTimer);
                        seekTimer = null;
                        return;
                      }
                      fire();
                    }, 800);
                  },
                  play: function () {
                    try {
                      instance.playVideo();
                    } catch (err) {
                      /* ignore */
                    }
                  },
                  pause: function () {
                    try {
                      instance.pauseVideo();
                    } catch (err) {
                      /* ignore */
                    }
                  },
                  setRate: function (rate) {
                    try {
                      instance.setPlaybackRate(rate);
                    } catch (err) {
                      /* ignore */
                    }
                  },
                  getTime: function () {
                    try {
                      return Number(instance.getCurrentTime()) || 0;
                    } catch (err) {
                      return 0;
                    }
                  },
                  getDuration: function () {
                    try {
                      return Number(instance.getDuration()) || 0;
                    } catch (err) {
                      return 0;
                    }
                  },
                  getState: function () {
                    try {
                      return Number(instance.getPlayerState());
                    } catch (err) {
                      return -1;
                    }
                  },
                  destroy: function () {
                    try {
                      instance.destroy();
                    } catch (err) {
                      /* ignore */
                    }
                  }
                });
              },
              onStateChange: function (event) {
                onState(event && event.data);
              },
              onError: function (event) {
                clearTimeout(readyTimer);
                onError(event && event.data);
                reject(new Error('player-error'));
              }
            }
          });
        } catch (err) {
          clearTimeout(readyTimer);
          reject(new Error('player-error'));
        }
      });
    });
  }

  window.SP = window.SP || {};
  window.SP.player = {
    create: create,
    apiAvailable: apiAvailable,
    loadApi: loadApi
  };
})();

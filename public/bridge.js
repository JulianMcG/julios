// Loaded first inside every game page. Lets the Julio's player pause and mute
// games that run on this site. Games shown from another website can't be reached.
(function () {
  if (window.__julios) return;

  // ---- no notifications, no other websites in your browser -----------------
  // (the player's sandbox already stops new windows and tabs; this is for frames
  // and windows the game makes or reaches)
  function denied() { return Promise.reject(new DOMException('Not allowed on Julio\u2019s', 'NotAllowedError')); }
  function lock(w) {
    try {
      if (!w || w.__juliosLocked) return;
      w.__juliosLocked = true;
      var Quiet = function () { var t = new w.EventTarget(); t.close = function () {}; return t; };
      Quiet.permission = 'denied';
      Quiet.requestPermission = function (cb) { if (typeof cb === 'function') cb('denied'); return Promise.resolve('denied'); };
      Object.defineProperty(w, 'Notification', { value: Quiet, writable: false, configurable: false });
      if (w.ServiceWorkerContainer) w.ServiceWorkerContainer.prototype.register = denied;
      if (w.PushManager) { w.PushManager.prototype.subscribe = denied; w.PushManager.prototype.permissionState = function () { return Promise.resolve('denied'); }; }
      w.open = function () { return null; };
      // no full screen: only the Julio's button above the game turns it on
      var E = w.Element && w.Element.prototype;
      if (E) ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen', 'mozRequestFullScreen', 'msRequestFullscreen'].forEach(function (name) {
        if (!E[name]) return;
        Object.defineProperty(E, name, { configurable: true, writable: true, value: function () {
          return name === 'requestFullscreen' ? Promise.reject(new w.TypeError('Full screen is turned on with the Julio\u2019s button')) : undefined;
        } });
      });
      var F = w.HTMLIFrameElement && w.HTMLIFrameElement.prototype;
      if (F) {
        var win = Object.getOwnPropertyDescriptor(F, 'contentWindow'), doc = Object.getOwnPropertyDescriptor(F, 'contentDocument');
        Object.defineProperty(F, 'contentWindow', { configurable: true, get: function () { var x = win.get.call(this); lock(x); return x; } });
        Object.defineProperty(F, 'contentDocument', { configurable: true, get: function () { var x = doc.get.call(this); if (x) lock(x.defaultView); return x; } });
      }
      // links to other websites go nowhere
      w.document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[href], area[href]');
        if (!a || /^(javascript|blob|data):/i.test(a.href)) return;
        try { if (new URL(a.href, w.location.href).origin === location.origin) return; } catch (x) { /* blocked below */ }
        e.preventDefault();
      }, true);
    } catch (e) { /* another website's frame: its own browser rules keep it quiet */ }
  }
  lock(window);
  // frames the game adds, as soon as they're in
  new MutationObserver(function (all) {
    all.forEach(function (m) { m.addedNodes.forEach(function (n) {
      if (n.tagName === 'IFRAME') { lock(n.contentWindow); n.addEventListener('load', function () { lock(n.contentWindow); }); }
    }); });
  }).observe(document, { childList: true, subtree: true });
  var paused = false;
  var muted = false;
  var queued = [];

  // ---- clock: while paused, time stands still for the game ---------------
  // Games measure time between frames; without this, resuming makes them
  // jump forward by however long the pause lasted.
  var pausedAt = 0, pausedTotal = 0;
  var perf = window.performance;
  var origNow = perf.now.bind(perf);
  perf.now = function () { return (paused ? pausedAt : origNow()) - pausedTotal; };

  // ---- sound ----------------------------------------------------------------
  // Every audio context the game makes gets a volume knob in front of the
  // speakers: mute turns it to zero, pause stops the context entirely.
  var contexts = [];
  var AC = window.AudioContext || window.webkitAudioContext;
  var origResume = AC && AC.prototype.resume;
  function knob(ctx) {
    if (!ctx.__juliosGain) {
      var g = ctx.createGain();
      g.gain.value = muted ? 0 : 1;
      origConnect.call(g, ctx.destination);
      ctx.__juliosGain = g;
      contexts.push(ctx);
      if (paused) try { ctx.suspend(); } catch (e) {}
    }
    return ctx.__juliosGain;
  }
  var origConnect = window.AudioNode && AudioNode.prototype.connect;
  if (origConnect) {
    AudioNode.prototype.connect = function (dest) {
      if (dest && dest instanceof AudioDestinationNode && this.context && dest === this.context.destination) {
        var args = [].slice.call(arguments); args[0] = knob(this.context);
        return origConnect.apply(this, args);
      }
      return origConnect.apply(this, arguments);
    };
  }
  if (AC) {
    // games often call resume() on every click to unlock sound; hold it while paused
    [window.AudioContext, window.webkitAudioContext].forEach(function (C) {
      if (!C || !C.prototype.resume) return;
      var r = C.prototype.resume;
      C.prototype.resume = function () {
        knob(this);
        if (paused) return Promise.resolve();
        return r.apply(this, arguments);
      };
    });
  }

  // <audio>/<video> elements, including ones never added to the page
  var media = new Set();
  var origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    media.add(this);
    if (muted) this.muted = true;
    if (paused) { this.__juliosWasPlaying = true; return Promise.resolve(); }
    return origPlay.apply(this, arguments);
  };

  function setAudio() {
    contexts.forEach(function (c) {
      try { c.__juliosGain.gain.value = muted ? 0 : 1; } catch (e) {}
      try { paused ? c.suspend() : origResume.call(c); } catch (e) {}
    });
    document.querySelectorAll('audio,video').forEach(function (m) { media.add(m); });
    media.forEach(function (m) {
      if (muted) { if (!m.muted) { m.__juliosMuted = true; m.muted = true; } }
      else if (m.__juliosMuted) { m.__juliosMuted = false; m.muted = false; }
    });
  }

  // ---- timers: hold game timers while paused --------------------------------
  var origSetTimeout = window.setTimeout.bind(window);
  var origSetInterval = window.setInterval.bind(window);
  var heldTimers = [];
  window.setTimeout = function (fn, ms) {
    if (typeof fn !== 'function') return origSetTimeout.apply(window, arguments);
    var rest = [].slice.call(arguments, 2);
    return origSetTimeout(function () {
      if (paused) heldTimers.push(function () { fn.apply(window, rest); });
      else fn.apply(window, rest);
    }, ms);
  };
  window.setInterval = function (fn, ms) {
    if (typeof fn !== 'function') return origSetInterval.apply(window, arguments);
    var rest = [].slice.call(arguments, 2);
    return origSetInterval(function () { if (!paused) fn.apply(window, rest); }, ms);
  };

  // ---- ambient light: a tiny live copy of the game picture -----------------
  // Copied right after the game draws a frame, because 3D (WebGL) games clear
  // their picture once the frame is shown.
  var sample = document.createElement('canvas');
  sample.width = 48; sample.height = 27;
  var sctx = sample.getContext('2d');
  var lastSample = 0;
  var sampled = 0;
  // (the player says when nobody needs the glow, ambient mode off or the game in full
  // screen: then nothing is copied at all, which keeps 3D games from stalling on it)
  var wantSample = true;

  // The game's picture: the biggest canvas or video. Nothing if a frame from
  // another website is bigger still (then that's the game, and a canvas here is
  // only decoration); the player lights those games another way.
  // (looked for again at most twice a second: measuring every element each time
  // made the page lay itself out again several times a second)
  var surface = null, surfaceAt = -1e9;
  function biggestSurface() {
    var now = performance.now();
    if (now - surfaceAt < 500 && (!surface || surface.isConnected)) return surface;
    surfaceAt = now;
    return (surface = findSurface());
  }
  function findSurface() {
    var best = null, area = 0;
    function scan(root) {
      var els = root.querySelectorAll('canvas,video,iframe');
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        var a = r.width * r.height;
        if (a > area) { area = a; best = els[i]; }
      }
      var hosts = root.querySelectorAll('ruffle-player,ruffle-object,ruffle-embed');
      for (var j = 0; j < hosts.length; j++) if (hosts[j].shadowRoot) scan(hosts[j].shadowRoot);
    }
    try { scan(document); } catch (e) {}
    return area > 4000 && best.tagName !== 'IFRAME' ? best : null;
  }

  // A 3D picture copied at the wrong moment comes out empty or all black; that's
  // not light. Checked only until the first real picture, on a tiny copy.
  var probe = document.createElement('canvas');
  probe.width = 8; probe.height = 5;
  var pctx = probe.getContext('2d', { willReadFrequently: true });
  var real = false;
  function hasPicture() {
    if (real) return true;
    try {
      pctx.clearRect(0, 0, 8, 5);
      pctx.drawImage(sample, 0, 0, 8, 5);
      var d = pctx.getImageData(0, 0, 8, 5).data;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 0) return (real = true);
      return false;
    } catch (e) { return (real = true); }   // uses another site's images, so it can't be checked
  }

  function takeSample(force) {
    if (!wantSample) return;
    var now = performance.now();
    if (!force && now - lastSample < 120) return;
    lastSample = now;
    var src = biggestSurface();
    if (!src) return;
    try { sctx.drawImage(src, 0, 0, 48, 27); if (hasPicture()) sampled = now; } catch (e) {}
  }

  // Hold animation frames while paused (this is what freezes most games).
  var origRaf = window.requestAnimationFrame.bind(window);
  var nextId = 1, wanted = {};
  function frame(cb, id) {
    return origRaf(function (t) {
      if (!wanted[id]) return;
      if (paused) { queued.push([cb, id]); return; }   // hold it until resume
      delete wanted[id];
      cb(t - pausedTotal);
      takeSample(false);
    });
  }
  window.requestAnimationFrame = function (cb) {
    var id = nextId++; wanted[id] = true;
    if (paused) queued.push([cb, id]); else frame(cb, id);
    return id;
  };
  window.cancelAnimationFrame = function (id) { delete wanted[id]; };
  // Games that draw on a timer instead of animation frames.
  origSetInterval(function () { if (!paused && performance.now() - sampled > 400) takeSample(true); }, 250);

  // ---- edge-to-edge: many game pages inset the game a few pixels, which shows
  // up as a border inside the Julio's player. Stretch the main surface to fill.
  var fillStyle = null;
  function biggestBlock() {
    var best = null, area = 0;
    var els = document.querySelectorAll('canvas,video,iframe,embed,object,ruffle-player,ruffle-embed,ruffle-object');
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width * r.height > area) { area = r.width * r.height; best = els[i]; }
    }
    return best;
  }
  function fillEdges() {
    var el = biggestBlock();
    if (!el || el.hasAttribute('data-julios-fill')) return;
    var host = el.getRootNode && el.getRootNode().host;   // Ruffle draws inside its player element
    if (host) el = host;
    var r = el.getBoundingClientRect();
    var W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
    var ins = [r.top, W - r.right, H - r.bottom, r.left];
    var small = ins.every(function (v) { return v > -3 && v <= 20; });
    var some = ins.some(function (v) { return v > 0.5; });
    if (!small || !some || r.width * r.height < W * H * 0.7) return;
    el.setAttribute('data-julios-fill', '');
    if (!fillStyle) {
      fillStyle = document.createElement('style');
      fillStyle.textContent =
        'html,body{background:#000!important;margin:0!important;overflow:hidden!important}' +
        '[data-julios-fill]{position:fixed!important;inset:0!important;left:0!important;top:0!important;' +
        'width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;' +
        'margin:0!important;border:0!important;border-radius:0!important;outline:0!important;' +
        'box-shadow:none!important;transform:none!important;z-index:2147483000!important}';
      (document.head || document.documentElement).appendChild(fillStyle);
    }
  }
  if (window.top !== window) {
    document.addEventListener('DOMContentLoaded', fillEdges);
    window.addEventListener('load', function () {
      fillEdges();
      [500, 1500, 3000, 6000].forEach(function (ms) { setTimeout(fillEdges, ms); });
    });
  }

  window.__julios = {
    pause: function () {
      if (paused) return;
      pausedAt = origNow();
      paused = true;
      setAudio();
      media.forEach(function (m) { if (!m.paused) { m.__juliosWasPlaying = true; m.pause(); } });
    },
    resume: function () {
      if (!paused) return;
      pausedTotal += origNow() - pausedAt;
      paused = false;
      setAudio();
      media.forEach(function (m) { if (m.__juliosWasPlaying) { m.__juliosWasPlaying = false; origPlay.call(m).catch(function () {}); } });
      var cbs = queued; queued = [];
      cbs.forEach(function (q) { frame(q[0], q[1]); });
      var held = heldTimers; heldTimers = [];
      held.forEach(function (fn) { origSetTimeout(fn, 0); });
    },
    setMuted: function (v) { muted = !!v; setAudio(); },
    setAmbient: function (v) { wantSample = !!v; if (wantSample) { surfaceAt = -1e9; takeSample(true); } },
    ambient: sample,
    get ambientTime() { return sampled; },
    get paused() { return paused; },
    get muted() { return muted; }
  };
})();

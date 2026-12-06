/* Nesian FM — live player, now-playing feed, Apia sky and diaspora clocks. No dependencies. */
(function () {
  'use strict';
  var STREAM = 'https://s88.radiolize.com/radio/8040/radio.mp3';
  var API = 'https://s88.radiolize.com/api/nowplaying/6';
  var LOGO = '/wp-content/uploads/2026/04/NESIAN-FM-LOGO-512-x-512-px.png';
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);

  /* ---------- Apia's sky, right now ---------- */
  function partsIn(tz, opts) {
    var out = {};
    new Intl.DateTimeFormat('en-NZ', Object.assign({ timeZone: tz }, opts)).formatToParts(new Date())
      .forEach(function (p) { out[p.type] = p.value; });
    return out;
  }
  function clock(tz) {
    var p = partsIn(tz, { hour: 'numeric', minute: '2-digit', hour12: true });
    return p.hour + ':' + p.minute + ' ' + String(p.dayPeriod || '').replace(/\./g, '').toLowerCase();
  }
  function apiaHour() {
    if (qs.has('h')) { var f = parseFloat(qs.get('h')); if (!isNaN(f)) return ((f % 24) + 24) % 24; }
    var p = partsIn('Pacific/Apia', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    return (parseInt(p.hour, 10) % 24) + parseInt(p.minute, 10) / 60;
  }
  function paintSky() {
    var h = apiaHour();
    var sky = h >= 5 && h < 7 ? 'dawn' : h < 5 || h >= 20 ? 'night' : h < 16.5 ? 'day' : h < 18.5 ? 'golden' : 'dusk';
    root.setAttribute('data-sky', sky);
    // The sun rides an arc from 6:00 to 18:30, then sinks behind the sea through dusk.
    // The moon takes the night shift (20:00 to 5:00); from 5:00 the sun climbs back up.
    var x, y;
    if (h >= 6 && h < 18.5) { var t = (h - 6) / 12.5; x = 10 + 80 * t; y = 62 - 46 * Math.sin(Math.PI * t); }
    else if (h >= 18.5 && h < 20) { x = 90; y = 62 + 14 * (h - 18.5) / 1.5; }
    else if (h >= 5 && h < 6) { x = 10; y = 76 - 14 * (h - 5); }
    else { var n = ((h - 20 + 24) % 24) / 9; x = 10 + 80 * n; y = 62 - 46 * Math.sin(Math.PI * n); }
    root.style.setProperty('--orb-x', x.toFixed(1) + '%');
    root.style.setProperty('--orb-y', y.toFixed(1) + '%');
    var line = $('home-line');
    if (line) {
      var say = h < 5 ? 'Home is asleep. The music isn’t.'
        : h < 7 ? 'The sun’s just coming up at home.'
        : h < 11.5 ? 'It’s morning at home.'
        : h < 14 ? 'The sun’s high over the islands.'
        : h < 16.5 ? 'It’s afternoon at home.'
        : h < 18.5 ? 'The sun’s getting low at home.'
        : h < 20 ? 'The sun’s just gone down at home.'
        : 'Home is asleep. The music isn’t.';
      var day = partsIn('Pacific/Apia', { weekday: 'long' }).weekday;
      line.textContent = 'Tālofa. It’s ' + clock('Pacific/Apia') + ' on ' + day + ' in Apia. ' + say;
    }
  }
  function paintClocks() {
    var mine = '';
    try { mine = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    document.querySelectorAll('.cities li[data-tz]').forEach(function (li) {
      var tz = li.getAttribute('data-tz');
      var t = li.querySelector('time');
      try { if (t) t.textContent = clock(tz); } catch (e) {}
      if (tz === mine && !li.classList.contains('home')) li.classList.add('you');
    });
  }
  function tickTime() { try { paintSky(); paintClocks(); } catch (e) {} }
  tickTime();
  setInterval(tickTime, 30000);

  /* ---------- the stream ---------- */
  var audio = new Audio();
  audio.preload = 'none';
  var wantPlay = false;
  var listenButtons = function () { return document.querySelectorAll('[data-nfm-listen]'); };
  var state = 'idle';
  function setState(s) { // idle | loading | playing
    state = s;
    root.classList.toggle('is-playing', s === 'playing');
    root.classList.toggle('is-loading', s === 'loading');
    var label = s === 'playing' ? 'Pause' : s === 'loading' ? 'Tuning in' : 'Listen live';
    document.querySelectorAll('[data-nfm-label]').forEach(function (el) { el.textContent = label; });
    listenButtons().forEach(function (b) {
      b.setAttribute('aria-pressed', s === 'playing' ? 'true' : 'false');
      if (b.hasAttribute('data-nfm-aria')) b.setAttribute('aria-label', s === 'playing' ? 'Pause Nesian FM' : 'Play Nesian FM live');
    });
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s === 'playing' ? 'playing' : 'paused';
  }
  function showError(msg) { var e = $('np-error'); if (e) { e.textContent = msg || ''; e.hidden = !msg; } }
  function play() {
    wantPlay = true; showError('');
    setState('loading');
    audio.src = STREAM;            // reconnect each time so "play" is always live, never a stale buffer
    var p = audio.play();
    if (p && p.catch) p.catch(function () { if (wantPlay) { wantPlay = false; setState('idle'); } });
  }
  function stop() {
    wantPlay = false;
    audio.pause(); audio.removeAttribute('src'); audio.load();
    setState('idle');
  }
  function toggle() { if (wantPlay) stop(); else play(); }
  audio.addEventListener('playing', function () { if (wantPlay) setState('playing'); });
  audio.addEventListener('waiting', function () { if (wantPlay) setState('loading'); });
  audio.addEventListener('error', function () {
    if (!wantPlay) return;
    wantPlay = false; setState('idle');
    showError('The stream didn’t connect. Check your connection and press play again.');
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-nfm-listen]');
    if (!b) return;
    e.preventDefault(); toggle();
  });
  var volSet = false;
  function bindVol() {
    var vol = $('vol');
    if (!vol || vol.nfmBound) return;
    vol.nfmBound = true;
    if (volSet) vol.value = Math.round(audio.volume * 100); else { audio.volume = vol.value / 100; volSet = true; }
    vol.addEventListener('input', function () { audio.volume = vol.value / 100; });
  }
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', stop);
      navigator.mediaSession.setActionHandler('stop', stop);
    } catch (e) {}
  }
  setState('idle');

  /* ---------- now playing ---------- */
  var np = { dur: 0, base: 0, at: 0, id: '' };
  var last = null; // latest now-playing payload, re-applied after a page swap
  var timer = null;
  function mmss(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function setText(id, v) { var el = $(id); if (el && el.textContent !== v) el.textContent = v; }
  function setArt(el, src) {
    if (!el) return;
    if (el.getAttribute('src') !== src) el.src = src;
    el.onerror = function () { el.onerror = null; el.src = LOGO; };
  }
  function ago(ts) {
    var m = Math.round((Date.now() / 1000 - ts) / 60);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60); return h + (h === 1 ? ' hr ago' : ' hrs ago');
  }
  function renderHistory(list) {
    var box = $('history');
    if (!box || !list || !list.length) return;
    var frag = document.createDocumentFragment();
    list.slice(0, 5).forEach(function (h) {
      var s = h.song || {};
      var li = document.createElement('li'); li.className = 'sleeve';
      var img = document.createElement('img');
      img.loading = 'lazy'; img.decoding = 'async'; img.width = 300; img.height = 300;
      img.alt = ''; setArt(img, s.art || LOGO);
      var meta = document.createElement('div');
      var b = document.createElement('b'); b.textContent = s.title || 'Nesian FM';
      var a = document.createElement('span'); a.textContent = s.artist || '';
      var t = document.createElement('span'); t.className = 'mono'; t.textContent = ago(h.played_at);
      meta.appendChild(b); meta.appendChild(a); meta.appendChild(t);
      li.appendChild(img); li.appendChild(meta); frag.appendChild(li);
    });
    box.replaceChildren(frag);
  }
  function apply(d) {
    var fresh = d !== last;
    last = d;
    var cur = d.now_playing || {}, s = cur.song || {};
    var title = s.title || 'Nesian FM', artist = s.artist || 'Island reggae and Pasifika, live';
    var art = s.art || LOGO;
    setText('np-title', title); setText('np-artist', artist);
    setText('mini-title', title); setText('mini-artist', artist);
    setArt($('np-art'), art); setArt($('mini-art'), art);
    if (fresh) { np.dur = cur.duration || 0; np.base = cur.elapsed || 0; np.at = Date.now(); }
    setText('np-dur', np.dur ? mmss(np.dur) : 'live');
    var nx = d.playing_next && d.playing_next.song;
    setText('np-next', nx ? (nx.artist ? nx.artist + ' — ' : '') + (nx.title || '') : 'More island reggae');
    renderHistory(d.song_history);
    if (np.id !== s.id) {
      np.id = s.id;
      if ('mediaSession' in navigator && window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: title, artist: artist, album: 'Nesian FM — The Frequency of Home',
          artwork: [{ src: art, sizes: '512x512' }]
        });
      }
    }
  }
  function poll() {
    clearTimeout(timer);
    fetch(API, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(apply)
      .catch(function () {})
      .then(function () {
        var left = np.dur ? np.dur - (np.base + (Date.now() - np.at) / 1000) : 15;
        timer = setTimeout(poll, Math.min(15000, Math.max(2500, (left + 1.5) * 1000)));
      });
  }
  setInterval(function () {
    if (!np.dur) return;
    var el = Math.min(np.dur, np.base + (Date.now() - np.at) / 1000);
    setText('np-el', mmss(el));
    var bar = $('np-fill'); if (bar) bar.style.width = (100 * el / np.dur).toFixed(2) + '%';
  }, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  poll();

  /* ---------- chrome: nav, mini player ---------- */
  var nav = $('nav'), mini = $('mini'), burger = $('burger');
  var hero, radio;
  function onScroll() { if (nav) nav.classList.toggle('solid', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  // Sit the horizon just above the big radio, whatever height it ends up at this width.
  function setHorizon() {
    if (!hero || !radio || !radio.classList.contains('radio')) { root.style.removeProperty('--horizon'); return; }
    var gap = hero.getBoundingClientRect().bottom - radio.getBoundingClientRect().top;
    root.style.setProperty('--horizon', Math.round(gap + 16) + 'px');
  }
  window.addEventListener('resize', setHorizon);
  window.addEventListener('load', setHorizon);
  function closeMenu() {
    if (nav && burger) { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
  }
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('.nav-links a')) closeMenu(); });
  }
  var io = mini && 'IntersectionObserver' in window
    ? new IntersectionObserver(function (en) { mini.classList.toggle('show', !en[en.length - 1].isIntersecting); }, { threshold: 0.15 })
    : null;

  // Everything that depends on what is inside <main>. Runs on load and again after every page swap.
  function initPage() {
    hero = $('top'); radio = $('radio');
    var here = location.pathname;
    document.querySelectorAll('.nav-links a').forEach(function (a) {
      var href = a.getAttribute('href');
      if (href !== '/' && here.indexOf(href) === 0) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    tickTime(); setHorizon(); setState(state); bindVol();
    if (last) apply(last);
    if (mini) {
      if (io) { io.disconnect(); if (radio) io.observe(radio); else mini.classList.add('show'); }
      else mini.classList.add('show');
    }
    onScroll();
  }
  initPage();

  /* ---------- page swaps: links load into <main>, so the stream never stops between pages ---------- */
  var swapping = false, path = location.pathname;
  function swap(doc, url) {
    var next = doc.getElementById('main'), cur = $('main');
    cur.replaceWith(document.adoptNode(next));
    document.title = doc.title;
    [['link[rel="canonical"]', 'href'], ['meta[name="description"]', 'content']].forEach(function (m) {
      var mine = document.head.querySelector(m[0]), theirs = doc.head.querySelector(m[0]);
      if (mine && theirs) mine.setAttribute(m[1], theirs.getAttribute(m[1]));
    });
    path = location.pathname;
    closeMenu(); initPage();
    var hash = new URL(url, location.href).hash, target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView(); else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    var m = $('main');
    if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); }
  }
  function go(url, push) {
    if (swapping) return;
    swapping = true;
    fetch(url).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc.getElementById('main') || !$('main')) throw 0;
      if (push) history.pushState({}, '', url);
      var run = function () { swap(doc, url); };
      if (document.startViewTransition) {
        var vt = document.startViewTransition(run), quiet = function () {};   // a newer swap may cut this one short
        if (vt.ready) vt.ready.catch(quiet);
        if (vt.finished) vt.finished.catch(quiet);
      } else run();
      if (new URL(url, location.href).searchParams.get('play') === '1' && !wantPlay) play();
      swapping = false;
    }).catch(function () { swapping = false; location.href = url; });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !/\/$/.test(u.pathname)) return;   // pages only, not files
    if (u.pathname === location.pathname) {
      if (u.hash) return;                                                   // in-page anchor: browser handles it
      e.preventDefault(); window.scrollTo({ top: 0, left: 0 }); return;     // already here
    }
    e.preventDefault(); go(u.href, true);
  });
  window.addEventListener('popstate', function () { if (location.pathname !== path) go(location.href, false); });

  /* ---------- /?play=1 (home-screen shortcut, "Listen Live" links from other pages) ---------- */
  if (qs.get('play') === '1') play();

  /* ---------- offline shell (not on localhost, so previews never go stale) ---------- */
  if ('serviceWorker' in navigator) {
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (local) {
      navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); });
    } else {
      window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
    }
  }
})();

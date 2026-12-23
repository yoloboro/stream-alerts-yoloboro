/* Riddlewick Arcane - interactive widget core. Shared by widget.html (OBS browser source), settings.html (preview)
   and the StreamElements custom widget. Needs engine.js + alerts-b.js loaded first (same folder or a hosted copy).
   An event = { type: follow|sub|gift|donation|raid|milestone, name, count, amount, viewers, detail }.
   Alerts play one at a time from a queue, with a short gap. No network, no accounts, no tokens. */
(function () {
  'use strict';
  const TYPES = ['follow', 'sub', 'gift', 'donation', 'raid', 'milestone'];
  const SOUND = { follow: 'sound/arcane-spark.ogg', sub: 'sound/summoning-portal.ogg', gift: 'sound/chain-lightning.ogg', donation: 'sound/meteor-impact.ogg', raid: 'sound/dragon-awakening.ogg', milestone: 'sound/legendary-ascension.ogg' };
  const LABEL = { follow: 'New Follower', sub: 'New Subscriber', gift: '', donation: 'Donation', raid: 'Raid', milestone: 'Milestone Reached' };
  const DEFAULTS = {
    theme: 'arcane', glow: '', metal: '', font: 'fraunces', volume: 70, sound: true, intensity: 'normal', motion: 'full',
    position: 'top', scale: 1, gap: 1.2, demo: false, demoEvery: 9,
    types: Object.fromEntries(TYPES.map(t => [t, { on: true, label: '', duration: 0 }])),
  };
  const DEMO = [
    { type: 'follow', name: 'MoonMoth_77' }, { type: 'sub', name: 'Wren the Bold', detail: '6 months' }, { type: 'donation', name: 'Sir Pixelot', amount: '€10.00' },
    { type: 'gift', name: 'Quillbeard', count: 5 }, { type: 'follow', name: 'NovaSpark' }, { type: 'raid', name: 'Mira Starfall', viewers: 128 },
    { type: 'milestone', name: '1,000 Followers' }, { type: 'sub', name: 'Hollow Fern' },
  ];
  function merge(base, over) {                                   // deep-ish merge for settings (types.* merged per key)
    const out = JSON.parse(JSON.stringify(base)); if (!over || typeof over !== 'object') return out;
    for (const k in over) { if (k === 'types' && over.types) { for (const t of TYPES) if (over.types[t]) out.types[t] = Object.assign(out.types[t], over.types[t]); } else if (over[k] !== undefined && over[k] !== '') out[k] = over[k]; }
    return out;
  }
  // settings travel in the browser-source URL as ?s=<base64url JSON>; plain keys (?theme=frost&demo=1) also work
  function encode(s) { return btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function decode(str) { try { return JSON.parse(decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } }
  function fromURL(search) {
    const q = new URLSearchParams(search), o = q.has('s') ? (decode(q.get('s')) || {}) : {};
    for (const k of ['theme', 'font', 'intensity', 'motion', 'position']) if (q.has(k)) o[k] = q.get(k);
    for (const k of ['volume', 'scale', 'gap', 'demoEvery']) if (q.has(k)) o[k] = +q.get(k);
    for (const k of ['sound', 'demo']) if (q.has(k)) o[k] = !/^(0|false|off)$/i.test(q.get(k));
    for (const k of ['glow', 'metal']) if (q.has(k)) o[k] = '#' + q.get(k).replace('#', '');
    return o;
  }

  function create(opts) {
    const A = window.ARCANE, canvas = opts.canvas, ctx = canvas.getContext('2d'), base = opts.base || '';
    let S = merge(DEFAULTS, opts.settings), queue = [], cur = null, t0 = 0, raf = 0, gapUntil = 0, demoTimer = 0, demoI = 0, onState = opts.onState || (() => {});
    const sounds = {}; const snd = type => { if (!sounds[type]) { const au = new Audio; au.preload = 'auto'; au.src = base + SOUND[type]; sounds[type] = au; } return sounds[type]; };
    function layout() {                                          // position + scale of the 1000x640 alert inside the page
      const st = canvas.style, p = S.position || 'top', sc = Math.max(.4, Math.min(1.6, +S.scale || 1));
      st.position = 'absolute'; st.width = 1000 * sc + 'px'; st.height = 640 * sc + 'px';
      st.left = /left/.test(p) ? '0' : /right/.test(p) ? '' : '50%'; st.right = /right/.test(p) ? '0' : '';
      st.top = /top/.test(p) ? '0' : /bottom/.test(p) ? '' : '50%'; st.bottom = /bottom/.test(p) ? '0' : '';
      st.transform = `translate(${/left|right/.test(p) ? 0 : -50}%, ${/top|bottom/.test(p) ? 0 : -50}%)`;
    }
    function cfgFor(e) {
      const ty = S.types[e.type] || {}, D = A.DEF[e.type];
      const reduced = S.motion === 'reduced' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      return { type: e.type, theme: S.theme, colors: { glow: S.glow, metal: S.metal }, intensity: S.intensity, motion: reduced ? 'reduced' : 'full', text: true,
        T: Math.min(D.max, Math.max(D.min, +ty.duration || D.T)), label: ty.label || (e.type === 'gift' ? '' : LABEL[e.type]),
        name: String(e.name || (e.type === 'milestone' ? '1,000 Followers' : 'Riddlewick')).slice(0, 40), count: +e.count || 1,
        amount: e.amount || '', viewers: +e.viewers || 0, detail: e.detail || '' };
    }
    function next(now) {
      if (cur || now < gapUntil) return; const e = queue.shift(); if (!e) { onState({ playing: null, queued: 0 }); return; }
      cur = cfgFor(e); t0 = now; onState({ playing: e, queued: queue.length });
      if (S.sound !== false && S.volume > 0) { const a = snd(e.type); try { a.currentTime = 0; a.volume = Math.min(1, S.volume / 100); a.play().catch(() => {}); } catch (x) {} }
    }
    function loop(now) {
      raf = requestAnimationFrame(loop); next(now);
      if (!cur) return; const t = (now - t0) / 1000;
      if (t > cur.T + .05) { ctx.clearRect(0, 0, canvas.width, canvas.height); cur = null; gapUntil = now + S.gap * 1000; return; }
      A.alerts[cur.type](ctx, t, cur);
    }
    function push(e) { if (!e || !TYPES.includes(e.type)) return false; if (S.types[e.type] && S.types[e.type].on === false) return false;
      if (queue.length >= 30) queue.shift(); queue.push(e); onState({ playing: cur, queued: queue.length }); return true; }
    function setDemo(on) { clearInterval(demoTimer); if (on) { const fire = () => push(DEMO[demoI++ % DEMO.length]); fire(); demoTimer = setInterval(fire, Math.max(4, +S.demoEvery || 9) * 1000); } }
    function apply(s) { S = merge(DEFAULTS, s); A.setNameFont(S.font); layout(); setDemo(!!S.demo); }
    function clear() { queue = []; cur = null; ctx.clearRect(0, 0, canvas.width, canvas.height); }
    canvas.width = 1000; canvas.height = 640;
    const ready = A.ready.then(() => document.fonts ? document.fonts.load('600 40px "RW Garamond"').catch(() => {}) : 0).then(() => { apply(S); raf = requestAnimationFrame(loop); return true; });
    return { push, apply, clear, setDemo, ready, get settings() { return JSON.parse(JSON.stringify(S)); }, get queued() { return queue.length; }, get playing() { return cur; } };
  }
  window.ArcaneWidget = { create, DEFAULTS, TYPES, DEMO, LABEL, merge, encode, decode, fromURL };
})();

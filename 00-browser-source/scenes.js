/* Riddlewick Arcane - phase C scenes (1920x1080 unless noted). Same rune / banner / tokens as the alerts.
   Every motion is periodic over L seconds, so rendered videos loop seamlessly; live mode (o.live) adds the
   intro (portal activates / closes). Loaded after engine.js. */
(function () {
  'use strict';
  const A = window.ARCANE, _ = A._;
  const { clamp, seg, eOutCubic, eInOut, eOutBack, rng, hexA, sprite, spriteR, rune, softGlow, plaque, label, FONT_NAME, FONT_LABEL } = _;
  const TAU = Math.PI * 2, L = 10, W = 1920, H = 1080;
  const ph = (t, k = 1) => TAU * k * t / L;                       // loop-safe phase
  // loop-safe rune angles (each part turns by its own symmetry per loop): hexagram 60 deg, tick bezel 30 deg (long tick every 5th), star 90 deg; glyph band sways
  const ang = (t, dir = 1, sp = 1) => ({ tri: dir * ph(t, sp / 6), tick: -dir * ph(t, sp / 12), glyph: .22 * Math.sin(ph(t)), star: -dir * ph(t, sp / 4) });

  function title(ctx, th, text, cx, cy, size, w) {
    ctx.save(); ctx.font = `600 ${size}px ${FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let s = size; while (ctx.measureText(text).width > w && s > 24) { s -= 2; ctx.font = `600 ${s}px ${FONT_NAME}`; }
    const g = ctx.createLinearGradient(0, cy - s * .55, 0, cy + s * .4); g.addColorStop(0, th.ink); g.addColorStop(.6, th.ink); g.addColorStop(1, th.metal);
    ctx.fillStyle = g; ctx.shadowColor = hexA(th.glow, .7); ctx.shadowBlur = 24; ctx.fillText(text, cx, cy + s * .06);
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; ctx.fillText(text, cx, cy + s * .06); ctx.restore();
  }
  function textW(ctx, text, size, font = FONT_NAME) { ctx.save(); ctx.font = `600 ${size}px ${font}`; const w = ctx.measureText(text).width; ctx.restore(); return w; }
  function bg(ctx, th, t, glowY = 500) {
    const g = ctx.createRadialGradient(W / 2, glowY, 60, W / 2, glowY, 1150); g.addColorStop(0, th.plate2); g.addColorStop(.55, th.plate); g.addColorStop(1, '#05030a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const r = rng(5); for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, s = r(), k = 1 + Math.floor(r() * 3), tw = .5 + .5 * Math.sin(ph(t, k) + i);
      ctx.fillStyle = hexA(s < .2 ? th.spark : th.line, (.08 + .35 * s * s) * tw); ctx.beginPath(); ctx.arc(x, y, .6 + s * 1.6, 0, TAU); ctx.fill(); }
  }
  function motes(ctx, th, t, n, x0, x1, y0, y1, seed, a = 1) {   // rise y0 -> y1, fade at both ends; periodic
    const r = rng(seed); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), k = 1 + Math.floor(r() * 2), off = r(), sz = 1 + r() * 2.4, gold = r() < .4, sway = 10 + r() * 30;
      const p = ((t / L) * k + off) % 1, y = y0 + (y1 - y0) * p, al = Math.sin(Math.PI * p) * a;
      ctx.fillStyle = hexA(gold ? th.spark : th.line, .75 * al); ctx.beginPath(); ctx.arc(x + Math.sin(ph(t, k) + i) * sway, y, sz, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function corners(ctx, th, a = .5) { ctx.save(); ctx.strokeStyle = hexA(th.metal, a); ctx.lineWidth = 1.5;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = sx > 0 ? 56 : W - 56, y = sy > 0 ? 56 : H - 56;
      ctx.beginPath(); ctx.moveTo(x, y + sy * 120); ctx.lineTo(x, y); ctx.lineTo(x + sx * 120, y); ctx.stroke(); ctx.beginPath(); ctx.arc(x + sx * 14, y + sy * 14, 5, 0, TAU); ctx.stroke(); }
    ctx.restore(); }
  function portalDisc(ctx, th, cx, cy, r, t, a = 1) {           // dark swirl disc, loop-safe
    if (r <= 1 || a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, '#000'); g.addColorStop(.6, hexA(th.plate, .97)); g.addColorStop(.92, hexA(th.plate2, .9)); g.addColorStop(1, hexA(th.glow, .6));
    ctx.fillStyle = g; ctx.fill(); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 48; i++) { const u = i / 48, an = k * TAU / 3 + ph(t) + u * 4.4, rr = r * (.06 + .92 * u); ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
      ctx.strokeStyle = hexA(th.line, .2); ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = hexA(th.glow, .1); ctx.lineWidth = 14; ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a; ctx.strokeStyle = hexA(th.glow, .6); ctx.lineWidth = 5; ctx.shadowColor = th.glow; ctx.shadowBlur = 26;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.restore();
  }

  // ---------- A Starting Soon: the portal activates, then idles ----------
  function starting(ctx, t, o) {
    const th = A.themeOf(o), cx = W / 2, cy = 500, act = o.live ? eOutCubic(seg(t, 0, 2.6)) : 1, pulse = .5 + .5 * Math.sin(ph(t, 2));
    bg(ctx, th, t); softGlow(ctx, cx, cy, 640, th.glow, (.16 + .06 * pulse) * act);
    spriteR(ctx, 'rays', th, ((t / L) * 3 * 64) % 64, cx, cy, 1100, 1100, 0, .16 * act, th.glow);
    portalDisc(ctx, th, cx, cy, 214 * eOutBack(seg(act, .2, 1), 1.3), t);
    rune(ctx, th, cx, cy, 360, o.live ? eInOut(seg(t, 0, 1.6)) : 1, ang(t), .55 + .25 * pulse, .55, 3);
    rune(ctx, th, cx, cy, 250, o.live ? eInOut(seg(t, .5, 2)) : 1, ang(t, -1, 2), .4, .22, 2);
    motes(ctx, th, t, 46, cx - 520, cx + 520, 1000, 120, 11, act);
    sprite(ctx, 'sparkle', th, (t * 24) % 48, cx - 560, cy - 170, 260, .55, th.spark); sprite(ctx, 'sparkle', th, (t * 24 + 23) % 48, cx + 590, cy + 120, 230, .5, th.spark);
    if (o.text !== false) {
      label(ctx, th, (o.kicker || 'The spell begins soon').toUpperCase(), cx, cy - 128, 1, 28, 10);
      const tw = Math.min(1200, Math.max(700, textW(ctx, o.title || 'Starting Soon', 104) + 160)); plaque(ctx, th, cx, cy, tw, 160, 1, 1); title(ctx, th, o.title || 'Starting Soon', cx, cy, 104, tw - 120);
      if (o.countdown) { plaque(ctx, th, cx, cy + 162, 230, 76, 1, 1); ctx.save(); ctx.font = `600 46px ${FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.metal; ctx.fillText(o.countdown, cx, cy + 166); ctx.restore(); }
      if (!o.generic || o.streamer) label(ctx, th, ((o.streamer || 'Riddlewick') + '  ·  live now').toUpperCase(), cx, H - 96, 1, 24, 8);
    } else if (!o.bare) plaque(ctx, th, cx, cy, 900, 160, 1, 1);
    corners(ctx, th);
  }

  // ---------- B Be Right Back: a floating spellbook turns its pages ----------
  function page(ctx, th, w, h, k, shade) {                      // one page from the spine (x=0) to x=w*k (k in -1..1)
    const x = w * k, top = -h / 2, bot = h / 2, curl = 18 * Math.abs(k);
    ctx.beginPath(); ctx.moveTo(0, top + 8); ctx.quadraticCurveTo(x * .5, top - curl, x, top); ctx.lineTo(x, bot); ctx.quadraticCurveTo(x * .5, bot - curl, 0, bot + 8); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, x || 1, 0); g.addColorStop(0, `rgba(${shade[0]},${shade[1]},${shade[2]},1)`); g.addColorStop(.12, th.ink); g.addColorStop(1, th.ink);
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = hexA(th.metal2, .6); ctx.lineWidth = 1; ctx.stroke();
  }
  function pageInk(ctx, th, w, h, side, seed, a) {              // lines of rune script + a small sigil
    if (a <= 0) return; const r = rng(seed); ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = hexA(th.plate2, .7); ctx.lineWidth = 2; ctx.lineCap = 'round';
    const x0 = side * 34, x1 = side * (w - 30);
    for (let l = 0; l < 9; l++) { const y = -h / 2 + 150 + l * 20; if (l === 4) continue; let x = x0; ctx.beginPath();
      while (side * (x1 - x) > 10) { const wd = 8 + r() * 24; ctx.moveTo(x, y); ctx.lineTo(x + side * wd, y + (r() - .5) * 3); x += side * (wd + 7); } ctx.stroke(); }
    rune(ctx, Object.assign({}, th, { line: th.plate2, glow: th.glow }), side * w / 2, -h / 2 + 76, 46, 1, seed, .1, .8, 1.4);
    ctx.restore();
  }
  function brb(ctx, t, o) {
    const th = A.themeOf(o), cx = W / 2, cy = 420, bob = Math.sin(ph(t, 2)) * 12, tilt = Math.sin(ph(t, 1)) * .025;
    bg(ctx, th, t, 420); softGlow(ctx, cx, cy + 40, 560, th.glow, .2);
    rune(ctx, th, cx, cy + 250, 300, 1, ang(t), .45, .3, 2.2);                // circle under the book
    motes(ctx, th, t, 34, cx - 300, cx + 300, cy + 120, cy - 330, 21);
    // floating sigils rising from the pages
    { const r = rng(31); for (let i = 0; i < 7; i++) { const off = r(), x = cx + (r() - .5) * 420, p = ((t / L) * (1 + (i % 2)) + off) % 1;
        rune(ctx, th, x + Math.sin(ph(t) + i) * 20, cy - 60 - 300 * p + bob, 16 + r() * 8, 1, ph(t, i % 2 ? 1 : -1), .6, Math.sin(Math.PI * p) * .8, 1.2); } }
    const w = 270, h = 350;
    ctx.save(); ctx.translate(cx, cy + bob); ctx.rotate(tilt);
    ctx.shadowColor = hexA(th.glow, .55); ctx.shadowBlur = 50;                  // cover
    ctx.fillStyle = th.plate2; ctx.beginPath(); ctx.roundRect(-w - 22, -h / 2 - 18, w * 2 + 44, h + 40, 14); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = th.metal; ctx.lineWidth = 2.5; ctx.stroke();
    const sh = [150, 140, 128];
    page(ctx, th, w, h, -1, sh); pageInk(ctx, th, w, h, -1, 3, 1);
    page(ctx, th, w, h, 1, sh); pageInk(ctx, th, w, h, 1, 7, 1);
    // page turn twice per loop: right -> left over 1.4 s
    const tp = (t % (L / 2)) / 1.4; if (tp < 1) { const e = eInOut(tp), k = Math.cos(Math.PI * e); const d = Math.round(110 + 110 * Math.abs(k));
      page(ctx, th, w, h, k, [d, d - 10, d - 20]); pageInk(ctx, th, w * Math.abs(k), h, Math.sign(k) || 1, k > 0 ? 7 : 13, Math.abs(k) > .25 ? (Math.abs(k) - .25) / .75 : 0); }
    ctx.restore();
    sprite(ctx, 'sparkle', th, (t * 24) % 48, cx + 330, cy - 120 + bob, 200, .55, th.spark); sprite(ctx, 'sparkle', th, (t * 24 + 29) % 48, cx - 340, cy + 60 + bob, 170, .5, th.spark);
    const py = 800;
    if (o.text !== false) { const tw = Math.min(1100, Math.max(640, textW(ctx, o.title || 'Be Right Back', 96) + 160));
      plaque(ctx, th, cx, py, tw, 140, 1, 1); title(ctx, th, o.title || 'Be Right Back', cx, py, 96, tw - 120);
      label(ctx, th, (o.message || 'Brewing a fresh potion').toUpperCase(), cx, py + 120, 1, 26, 9); }
    else plaque(ctx, th, cx, py, 760, 140, 1, 1);
    corners(ctx, th);
  }

  // ---------- C Stream Ending: the portal closes; thank-you + socials ----------
  function ending(ctx, t, o) {
    const th = A.themeOf(o), cx = W / 2, cy = 430, close = o.live ? eInOut(seg(t, .3, 3.2)) : 1, pulse = .5 + .5 * Math.sin(ph(t, 2));
    bg(ctx, th, t, 430); softGlow(ctx, cx, cy, 560 - 200 * close, th.glow, .2 - .06 * close);
    portalDisc(ctx, th, cx, cy, 214 * (1 - close) + 26 * close * (.85 + .15 * pulse), t, 1);
    if (close >= 1) { softGlow(ctx, cx, cy, 70, th.hot, .45 + .2 * pulse); }
    rune(ctx, th, cx, cy, 340 - 60 * close, 1, ang(t), .5 - .2 * close, .55 - .2 * close, 2.6);
    motes(ctx, th, t, 30, cx - 600, cx + 600, 1000, 200, 41, .7);
    if (o.text !== false) {
      const tt = o.title || 'Thanks for Watching', tw = Math.min(1250, Math.max(760, textW(ctx, tt, 100) + 160));
      plaque(ctx, th, cx, cy, tw, 150, 1, 1); title(ctx, th, tt, cx, cy, 100, tw - 120);
      label(ctx, th, (o.kicker || 'Until the next spell').toUpperCase(), cx, cy - 122, 1, 26, 10);
      const soc = (o.socials || (o.generic ? '' : '@yourname|discord.gg/yourcode|youtube.com/@yourname')).split('|').filter(Boolean).slice(0, 4);
      ctx.save(); ctx.font = `600 34px ${FONT_NAME}`; const ws = soc.map(s => ctx.measureText(s).width + 110); ctx.restore();
      const gap = 30, tot = ws.reduce((a, b) => a + b, 0) + gap * (soc.length - 1); let x = cx - tot / 2; const sy = 760;
      if (soc.length) label(ctx, th, 'FIND ME', cx, sy - 78, 1, 22, 9);
      soc.forEach((s, i) => { const w = ws[i], mx = x + w / 2; plaque(ctx, th, mx + 8, sy, w - 40, 70, 1, 1);
        ctx.save(); ctx.translate(x + 44, sy); ctx.rotate(Math.PI / 4); ctx.strokeStyle = th.metal; ctx.lineWidth = 2; ctx.strokeRect(-8, -8, 16, 16); ctx.fillStyle = th.glow; ctx.fillRect(-3, -3, 6, 6); ctx.restore();
        ctx.save(); ctx.font = `600 34px ${FONT_NAME}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.ink; ctx.fillText(s, x + 68, sy + 2); ctx.restore(); x += w + gap; });
      if (!o.generic || o.streamer) label(ctx, th, (o.streamer || 'Riddlewick').toUpperCase(), cx, H - 96, 1, 24, 8);
    } else plaque(ctx, th, cx, cy, 900, 150, 1, 1);
    corners(ctx, th);
  }

  // ---------- D Gameplay overlay (transparent; the middle stays clear) ----------
  function overlay(ctx, t, o) {
    const th = A.themeOf(o); ctx.clearRect(0, 0, W, H); corners(ctx, th, .6);
    if (o.cam !== false) { const cw = 480, ch = 270, x = 60, y = H - 60 - ch - (o.ticker !== false ? 40 : 0);
      ctx.save(); ctx.shadowColor = hexA(th.glow, .5); ctx.shadowBlur = 18; ctx.strokeStyle = th.metal; ctx.lineWidth = 3; ctx.strokeRect(x, y, cw, ch); ctx.restore();
      ctx.save(); ctx.strokeStyle = hexA(th.metal, .45); ctx.lineWidth = 1; ctx.strokeRect(x - 8, y - 8, cw + 16, ch + 16); ctx.restore();
      rune(ctx, th, x, y, 30, 1, ang(t), .6, 1, 1.4); rune(ctx, th, x + cw, y + ch, 22, 1, ang(t, -1), .5, .9, 1.2);
      if (o.text !== false) { plaque(ctx, th, x + cw / 2, y + ch + 2, 170, 40, 1, 1); ctx.save(); ctx.font = `600 18px ${FONT_LABEL}`; ctx.letterSpacing = '5px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.metal; ctx.fillText((o.camLabel || 'ON CAM').toUpperCase(), x + cw / 2 + 2, y + ch + 3); ctx.restore(); } }
    if (o.recent !== false) { const rows = [[o.followLabel || 'Latest follower', o.follower || 'MoonMoth_77'], [o.subLabel || 'Latest sub', o.subscriber || 'Wren the Bold']];
      rows.forEach(([k, v], i) => { const y = 92 + i * 92, x = W - 80 - 200; plaque(ctx, th, x, y, 300, 62, 1, 1);
        if (o.text !== false) { label(ctx, th, k.toUpperCase(), x, y - 44, 1, 15, 5);
          ctx.save(); ctx.font = `600 30px ${FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.ink; ctx.shadowColor = hexA(th.glow, .6); ctx.shadowBlur = 10; ctx.fillText(v, x, y + 2); ctx.restore(); } }); }
    if (o.ticker !== false) { const y = H - 46, x0 = 600, x1 = W - 60, hh = 38;
      ctx.save(); const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, hexA(th.plate, 0)); g.addColorStop(.06, hexA(th.plate, .88)); g.addColorStop(.94, hexA(th.plate, .88)); g.addColorStop(1, hexA(th.plate, 0));
      ctx.fillStyle = g; ctx.fillRect(x0, y - hh / 2, x1 - x0, hh); ctx.strokeStyle = hexA(th.metal, .5); ctx.beginPath(); ctx.moveTo(x0 + 40, y - hh / 2); ctx.lineTo(x1 - 40, y - hh / 2); ctx.stroke();
      if (o.text !== false) { ctx.beginPath(); ctx.rect(x0 + 30, y - hh / 2, x1 - x0 - 60, hh); ctx.clip();
        const msg = (o.tickerText || 'Welcome, traveller  ✦  Follow to join the circle  ✦  New spells every Friday') + '   ✦   ';
        ctx.font = `500 21px ${FONT_NAME}`; ctx.textBaseline = 'middle'; ctx.fillStyle = th.ink; const mw = ctx.measureText(msg).width;
        const off = o.live ? (t * 70) % mw : 0; for (let x = x0 + 30 - off; x < x1; x += mw) ctx.fillText(msg, x, y + 1); }
      ctx.restore(); }
  }

  // ---------- E Chat frame (its own canvas: o.w x o.h, default 480 x 800) ----------
  function chat(ctx, t, o) {
    const th = A.themeOf(o), w = ctx.canvas.width, h = ctx.canvas.height, op = clamp(o.opacity === undefined ? .55 : +o.opacity), m = 26;
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.beginPath(); ctx.roundRect(m, m + 30, w - 2 * m, h - 2 * m - 30, 10);
    const g = ctx.createLinearGradient(0, m, 0, h - m); g.addColorStop(0, hexA(th.plate2, op)); g.addColorStop(1, hexA(th.plate, op)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = th.metal; ctx.lineWidth = 2; ctx.shadowColor = hexA(th.glow, .45); ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = hexA(th.metal, .35); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(m + 8, m + 38, w - 2 * m - 16, h - 2 * m - 46, 6); ctx.stroke(); ctx.restore();
    plaque(ctx, th, w / 2, m + 30, Math.min(260, w - 140), 50, 1, 1);
    if (o.text !== false) { ctx.save(); ctx.font = `600 20px ${FONT_LABEL}`; ctx.letterSpacing = '7px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.metal; ctx.fillText((o.title || 'Chat').toUpperCase(), w / 2 + 3, m + 31); ctx.restore(); }
    rune(ctx, th, m + 4, h - m - 4, 22, 1, ang(t), .5, .9, 1.2); rune(ctx, th, w - m - 4, h - m - 4, 22, 1, ang(t, -1), .5, .9, 1.2);
  }

  // ---------- F Stinger (transparent, 1.6 s, full cover at 0.80 s = OBS transition point 800 ms) ----------
  const STING = { T: 1.6, cut: .8 };
  function stinger(ctx, t, o) {
    const th = A.themeOf(o), cx = W / 2, cy = H / 2, RMAX = 1180; ctx.clearRect(0, 0, W, H);
    if (t < .8) { const p = eInOut(seg(t, 0, .74)), r = 40 + RMAX * p;                         // portal grows until it covers the screen
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, th.plate2); g.addColorStop(.85, th.plate); g.addColorStop(1, hexA(th.glow, .7));
      ctx.fillStyle = p > .97 ? th.plate : g; ctx.globalAlpha = clamp(t / .12); ctx.fill(); ctx.restore();
      if (p > .97) { ctx.fillStyle = th.plate; ctx.fillRect(0, 0, W, H); }
      rune(ctx, th, cx, cy, Math.max(30, r * .92), eInOut(seg(t, 0, .5)), t * 1.2, 1.2, clamp(t / .1), 3); }
    else { const p = eInOut(seg(t, .86, 1.55)), r = RMAX * p;                                   // iris opens from the centre
      ctx.save(); ctx.fillStyle = th.plate; ctx.fillRect(0, 0, W, H); const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 700); g.addColorStop(0, th.plate2); g.addColorStop(1, hexA(th.plate2, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (r > 0) { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); }
      ctx.restore(); if (p < .02) rune(ctx, th, cx, cy, 200, 1, t * 1.2, 1.4, 1, 3);
      if (r > 0) rune(ctx, th, cx, cy, r + 30, 1, t * 1.2, 1, 1 - seg(t, 1.3, 1.6), 3);
      if (t < 1) sprite(ctx, 'burst', th, (t - .8) * 30, cx, cy, 900, .9); }
  }

  // ---------- G Panels (its own canvas 640 x 220 = 320 x 110 @2x) ----------
  function panel(ctx, t, o) {
    const th = A.themeOf(o), w = ctx.canvas.width, h = ctx.canvas.height; ctx.clearRect(0, 0, w, h);
    plaque(ctx, th, w / 2 + 34, h / 2, w - 200, h - 70, 1, 1);
    ctx.save(); ctx.beginPath(); ctx.arc(80, h / 2, 62, 0, TAU); ctx.fillStyle = th.plate; ctx.fill(); ctx.strokeStyle = th.metal; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    rune(ctx, th, 80, h / 2, 52, 1, .3, .6, 1, 1.8);
    if (o.text !== false && o.title) title(ctx, th, o.title, w / 2 + 50, h / 2, 64, w - 260);
  }

  A.scenes = { starting, brb, ending, overlay, chat, stinger, panel, L, STING };
})();

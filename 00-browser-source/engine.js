/* Riddlewick Arcane - shared engine (follower alert "Arcane Spark" + Starting Soon scene).
   One design, colour tokens per colourway. Deterministic: draw(t) gives the same frame every time (used by the
   WebM renderer and by the live browser source). No network, no build step, works from file:// in OBS.
   Effects: loot-fx burst_epic + sparkle_idle (Bomy Games own work) as grey atlases in fx/, tinted here. */
(function () {
  'use strict';
  const THEMES = {
    arcane:  { label: 'Arcane',  glow: '#9a63ff', line: '#d2b6ff', metal: '#e9c47a', metal2: '#8f6a2e', plate: '#150c28', plate2: '#2a1650', ink: '#fff7e8', hot: '#f6eeff', spark: '#ffd98a' },
    inferno: { label: 'Inferno', glow: '#ff3d2e', line: '#ffa27a', metal: '#ffbb5c', metal2: '#9a4b16', plate: '#1e0909', plate2: '#4a1410', ink: '#fff3e2', hot: '#fff1dc', spark: '#ffcf70' },
    frost:   { label: 'Frost',   glow: '#46b8ff', line: '#bfe9ff', metal: '#e4ecf4', metal2: '#7a8ca2', plate: '#08131f', plate2: '#123049', ink: '#f7fbff', hot: '#f0faff', spark: '#ffffff' },
    venom:   { label: 'Venom',   glow: '#1fd07a', line: '#93f5bd', metal: '#c3cdc7', metal2: '#56615b', plate: '#0e1211', plate2: '#1d2a24', ink: '#f2fff7', hot: '#eafff2', spark: '#d8ffe6' },
  };
  const W = 1000, H = 640;                                     // alert canvas (alerts usually sit centre-top in OBS)
  const BURST_AT = 1.40;                                       // sound is synced to this (see tools/sound.mjs)
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const eOutCubic = x => 1 - Math.pow(1 - x, 3);
  const eInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const eOutExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
  const eOutBack = (x, s = 1.9) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
  const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  // ---------- assets ----------
  const ATL = {}; const tintCache = {};
  const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
  const base = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  const META = { burst: [30, 384, 384, 6], sparkle: [48, 256, 256, 8], gold: [36, 384, 384, 6], column: [48, 320, 320, 8], rays: [64, 320, 320, 8], bolt: [24, 464, 152, 4] };
  const FX_FILES = { 'burst': 'fx/burst.png', 'burst-core': 'fx/burst-core.png', 'sparkle': 'fx/sparkle.png', 'sparkle-core': 'fx/sparkle-core.png', 'gold': 'fx/gold.png', 'gold-core': 'fx/gold-core.png', 'column': 'fx/column.png', 'column-core': 'fx/column-core.png', 'rays': 'fx/rays.png', 'rays-core': 'fx/rays-core.png', 'bolt': 'fx/bolt.png', 'bolt-core': 'fx/bolt-core.png', 'medal-arcane': 'fx/medal-arcane.png', 'medal-inferno': 'fx/medal-inferno.png', 'medal-frost': 'fx/medal-frost.png', 'medal-venom': 'fx/medal-venom.png' };   // every shipped atlas, listed literally
  const ready = Promise.all([
    ...Object.entries(FX_FILES).map(([k, f]) => load(base + f).then(i => ATL[k] = i)),
    document.fonts ? Promise.all([document.fonts.load('600 64px "RW Fraunces"'), document.fonts.load('600 24px "RW Cinzel"')]) : 0,
  ]);
  function tinted(name, col) {                                 // white+alpha atlas -> one colour (drawImage only: file:// safe)
    const k = name + col; if (tintCache[k]) return tintCache[k];
    const a = ATL[name], c = document.createElement('canvas'); c.width = a.width; c.height = a.height;
    const x = c.getContext('2d'); x.drawImage(a, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return tintCache[k] = c;
  }
  // draws one atlas frame additively, tinted col (+ white-hot core); w/h in px, rot in radians about the centre
  function spriteR(ctx, name, th, frame, cx, cy, w, h, rot, alpha, col) {
    const [n, cw, ch, cols] = META[name]; if (frame < 0 || frame >= n || alpha <= 0) return;
    const f = Math.floor(frame), sx = (f % cols) * cw, sy = Math.floor(f / cols) * ch;
    ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
    ctx.drawImage(tinted(name, col || th.glow), sx, sy, cw, ch, -w / 2, -h / 2, w, h);
    ctx.globalAlpha = alpha * .9; ctx.drawImage(tinted(name + '-core', th.hot), sx, sy, cw, ch, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function sprite(ctx, name, th, frame, cx, cy, size, alpha, col) { spriteR(ctx, name, th, frame, cx, cy, size, size, 0, alpha, col); }

  // ---------- the rune (vector, crisp at any size) ----------
  const GLYPHS = (() => { const r = rng(7331), g = [];          // 8 small original sigils from straight strokes + one arc
    for (let k = 0; k < 8; k++) { const s = []; s.push([[0, -1], [0, 1]]);
      const n = 1 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const y = -0.7 + r() * 1.4, l = r() < .5 ? -1 : 1; s.push([[0, y], [.6 * l, y - .35 + r() * .2]]); }
      if (r() < .6) s.push([[-.45, .75], [.45, .75]]);
      g.push({ s, arc: r() < .5 ? (r() < .5 ? -1 : 1) : 0, dot: r() < .5 }); }
    return g; })();
  function strokePart(ctx, pts, p, closed) {                   // draw first p (0..1) of a polyline
    const P = closed ? [...pts, pts[0]] : pts; let L = 0; const d = [];
    for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); d.push(l); L += l; }
    let rem = L * p; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length && rem > 0; i++) { const f = Math.min(1, rem / d[i - 1]); ctx.lineTo(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f); rem -= d[i - 1]; }
    ctx.stroke();
  }
  function arcPart(ctx, r, p, a0 = -Math.PI / 2) { if (p <= 0) return; ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + Math.PI * 2 * p); ctx.stroke(); }
  // prog: 0..1 build-up; spin: radians; glow: 0..1.5 extra light; lw: base line width
  function rune(ctx, th, cx, cy, R, prog, spin, glow, alpha, lw = 2.2) {
    if (alpha <= 0 || prog <= 0 || !(R > 0)) return;
    const SP = typeof spin === 'object' ? spin : { tick: -spin * .5, glyph: spin * .35, tri: spin, star: -spin * 1.5 };   // object = loop-safe angles (scenes)
    ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const pass = (light) => {
      ctx.strokeStyle = light ? th.glow : th.line; ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = light ? lw * 3.2 : lw; ctx.shadowColor = th.glow; ctx.shadowBlur = light ? 0 : 10 + 14 * glow;
      if (light) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * (.10 + .16 * glow); }
      else { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha; }
      arcPart(ctx, R, seg(prog, 0, .45));                       // outer ring
      ctx.lineWidth *= .55; arcPart(ctx, R * .9, seg(prog, .08, .5), Math.PI / 2);
      // tick bezel, turning against the inner pattern
      const tp = seg(prog, .2, .6); ctx.save(); ctx.rotate(SP.tick);
      for (let i = 0; i < 60 * tp; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 === 0 ? .07 : .035;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .9, Math.sin(a) * R * .9); ctx.lineTo(Math.cos(a) * R * (.9 + l), Math.sin(a) * R * (.9 + l)); ctx.stroke(); }
      ctx.restore();
      // glyph band
      ctx.save(); ctx.rotate(SP.glyph); ctx.lineWidth = lw * (light ? 2.6 : .85);
      for (let k = 0; k < 8; k++) { const gp = seg(prog, .3 + k * .035, .5 + k * .035); if (gp <= 0) continue;
        const a = k / 8 * Math.PI * 2, gx = Math.cos(a) * R * .76, gy = Math.sin(a) * R * .76, sc = R * .07, G = GLYPHS[k];
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(a + Math.PI / 2); ctx.globalAlpha *= gp;
        for (const s of G.s) strokePart(ctx, s.map(([x, y]) => [x * sc, y * sc]), 1);
        if (G.arc) { ctx.beginPath(); ctx.arc(0, 0, sc * .8, G.arc > 0 ? -1.2 : 1.9, G.arc > 0 ? 1.2 : 4.3); ctx.stroke(); }
        if (G.dot && !light) { ctx.beginPath(); ctx.arc(0, -sc * 1.45, lw * .9, 0, 7); ctx.fill(); }
        ctx.restore(); }
      ctx.restore();
      ctx.lineWidth = lw * (light ? 2.4 : .7); arcPart(ctx, R * .63, seg(prog, .25, .6));
      // interlocked triangles (turning)
      ctx.save(); ctx.rotate(SP.tri); ctx.lineWidth = lw * (light ? 2.8 : .8);
      for (let j = 0; j < 2; j++) { const pts = [0, 1, 2].map(i => { const a = -Math.PI / 2 + j * Math.PI + i * Math.PI * 2 / 3; return [Math.cos(a) * R * .62, Math.sin(a) * R * .62]; });
        strokePart(ctx, pts, seg(prog, .4 + j * .1, .78 + j * .1), true); }
      ctx.restore();
      ctx.lineWidth = lw * (light ? 2.4 : .6); arcPart(ctx, R * .31, seg(prog, .55, .85), Math.PI);
      // centre star
      const sp = eOutBack(seg(prog, .75, 1), 2.2); if (sp > 0 && !light) { ctx.save(); ctx.rotate(SP.star); ctx.fillStyle = th.hot; ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = (i % 2 ? .035 : .12) * R * sp; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
    };
    pass(true); pass(false);
    ctx.restore();
  }
  function softGlow(ctx, cx, cy, r, col, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, hexA(col, a)); g.addColorStop(.45, hexA(col, a * .35)); g.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.restore(); }

  // ---------- plaque (name banner) ----------
  function plaquePath(ctx, cx, cy, w, h) { const t = h * .42;
    ctx.beginPath(); ctx.moveTo(cx - w / 2 - t, cy); ctx.lineTo(cx - w / 2, cy - h / 2); ctx.lineTo(cx + w / 2, cy - h / 2); ctx.lineTo(cx + w / 2 + t, cy); ctx.lineTo(cx + w / 2, cy + h / 2); ctx.lineTo(cx - w / 2, cy + h / 2); ctx.closePath(); }
  function plaque(ctx, th, cx, cy, w, h, open, alpha) {
    if (open <= 0 || alpha <= 0) return; const ww = Math.max(2, w * open);
    ctx.save(); ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, hexA(th.plate2, .92)); g.addColorStop(.55, hexA(th.plate, .94)); g.addColorStop(1, hexA(th.plate, .97));
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4; plaquePath(ctx, cx, cy, ww, h); ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'transparent';
    const mg = ctx.createLinearGradient(cx - ww / 2, 0, cx + ww / 2, 0); mg.addColorStop(0, th.metal2); mg.addColorStop(.5, th.metal); mg.addColorStop(1, th.metal2);
    ctx.strokeStyle = mg; ctx.lineWidth = 2; plaquePath(ctx, cx, cy, ww, h); ctx.stroke();
    ctx.globalAlpha = alpha * .4; ctx.lineWidth = 1; plaquePath(ctx, cx, cy, ww - 14, h - 14); ctx.stroke();
    ctx.globalAlpha = alpha;
    // end jewels
    for (const s of [-1, 1]) { const x = cx + s * (ww / 2 + h * .42); ctx.save(); ctx.translate(x + s * 10, cy); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = th.metal; ctx.fillRect(-5, -5, 10, 10); ctx.fillStyle = th.plate; ctx.fillRect(-2, -2, 4, 4); ctx.restore(); }
    // light line along the lower edge
    ctx.globalCompositeOperation = 'lighter'; const lg = ctx.createLinearGradient(cx - ww / 2, 0, cx + ww / 2, 0);
    lg.addColorStop(0, hexA(th.glow, 0)); lg.addColorStop(.5, hexA(th.glow, .75)); lg.addColorStop(1, hexA(th.glow, 0));
    ctx.fillStyle = lg; ctx.fillRect(cx - ww / 2, cy + h / 2 - 1.5, ww, 3);
    ctx.restore();
  }

  // ---------- text ----------
  let FONT_NAME = '"RW Fraunces", Georgia, serif'; const FONT_LABEL = '"RW Cinzel", "Times New Roman", serif';
  let txtC = null;
  function nameText(ctx, th, name, cx, cy, maxW, t0, t, opts, fs0 = 66) {
    const reduced = opts.motion === 'reduced'; let fs = fs0; ctx.save(); ctx.font = `600 ${fs}px ${FONT_NAME}`;
    let wTot = ctx.measureText(name).width; if (wTot > maxW) { fs = Math.max(30, fs * maxW / wTot); ctx.font = `600 ${fs}px ${FONT_NAME}`; wTot = ctx.measureText(name).width; }
    ctx.restore();
    if (!txtC) txtC = document.createElement('canvas'); const PW = Math.ceil(maxW + 160), PH = 170; txtC.width = PW; txtC.height = PH;
    const x = txtC.getContext('2d'); x.font = `600 ${fs}px ${FONT_NAME}`; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    const g = x.createLinearGradient(0, PH / 2 - fs * .7, 0, PH / 2 + fs * .2); g.addColorStop(0, th.ink); g.addColorStop(.6, th.ink); g.addColorStop(1, th.metal);
    x.fillStyle = g; const chars = [...name]; let px = PW / 2 - wTot / 2, any = false; const base = PH / 2 + fs * .34;
    chars.forEach((ch, i) => { const cw = x.measureText(ch).width; const lt = t - t0 - i * (reduced ? 0 : .032); const p = seg(lt, 0, reduced ? .3 : .55);
      if (p > 0) { any = true; x.save(); x.globalAlpha = clamp(p * 2.5);
        const s = reduced ? 1 : eOutBack(p, 2.1), dy = reduced ? 0 : (1 - eOutCubic(p)) * 22;
        x.translate(px + cw / 2, base + dy); x.scale(s, s); x.fillText(ch, -cw / 2, 0); x.restore(); }
      px += cw; });
    if (!any) return;
    if (!reduced) { const sh = seg(t, t0 + .95, t0 + 1.75); if (sh > 0 && sh < 1) {          // one shimmer pass after landing
      x.globalCompositeOperation = 'source-atop'; const sx = -200 + (PW + 400) * eInOut(sh); const sg = x.createLinearGradient(sx - 90, 0, sx + 90, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = sg; x.fillRect(0, 0, PW, PH); } }
    ctx.save(); ctx.shadowColor = hexA(th.glow, .65); ctx.shadowBlur = 16; ctx.drawImage(txtC, cx - PW / 2, cy - PH / 2);
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2; ctx.drawImage(txtC, cx - PW / 2, cy - PH / 2); ctx.restore();
  }
  function label(ctx, th, text, cx, cy, p, size = 21, track = 7) {
    if (p <= 0 || !text) return; ctx.save(); ctx.globalAlpha = clamp(p); ctx.font = `600 ${size}px ${FONT_LABEL}`; ctx.fillStyle = th.metal; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tr = track * (0.4 + .6 * eOutCubic(p)); ctx.letterSpacing = tr + 'px'; const w = ctx.measureText(text).width;
    const bw = w + 150, bh = size * 1.55, bk = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);   // crisp ribbon, fades only at the ends
    bk.addColorStop(0, hexA(th.plate, 0)); bk.addColorStop(.18, hexA(th.plate, .88)); bk.addColorStop(.82, hexA(th.plate, .88)); bk.addColorStop(1, hexA(th.plate, 0));
    ctx.fillStyle = bk; ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh); ctx.fillStyle = th.metal;
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 6; ctx.fillText(text, cx + tr / 2, cy);
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = hexA(th.metal, .55); ctx.lineWidth = 1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * (w / 2 + 14), cy); ctx.lineTo(cx + s * (w / 2 + 14 + 46 * eOutCubic(p)), cy); ctx.stroke(); }
    ctx.restore();
  }

  // ---------- follower alert ----------
  // opts: name, label, T (3..5), theme, text(false = text-free), motion('reduced'), intensity('low'), colors {glow, metal}
  function themeOf(o) { const th = Object.assign({}, THEMES[o.theme] || THEMES.arcane); if (o.colors) for (const k in o.colors) if (/^#[0-9a-f]{6}$/i.test(o.colors[k])) th[k] = o.colors[k]; return th; }
  function follower(ctx, t, o) {
    const th = themeOf(o), T = clamp(+o.T || 4, 3, 5), low = o.intensity === 'low', reduced = o.motion === 'reduced';
    const cx = W / 2, cy = H / 2 + 6, R = 168, I = low ? .55 : 1;
    ctx.clearRect(0, 0, W, H);
    const exit = seg(t, T - .55, T), ex = eInOut(exit), A = 1 - ex;               // exit: lift, shrink, fade
    if (A <= 0) return;
    ctx.save(); ctx.translate(cx, cy - 10 * ex); ctx.scale(1 - .06 * ex, 1 - .06 * ex); ctx.translate(-cx, -cy);
    // 1 rune draws itself
    const build = reduced ? eOutCubic(seg(t, 0, .45)) : eInOut(seg(t, .05, 1.05));
    const gather = seg(t, .35, BURST_AT), burst = seg(t, BURST_AT, BURST_AT + .5);
    const punch = reduced ? 0 : Math.sin(Math.PI * seg(t, BURST_AT, BURST_AT + .35)) * .07;
    const spin = reduced ? 0 : t * .22 + eOutExpo(burst) * .5;
    const rs = (reduced ? 1 : .9 + .1 * eOutCubic(seg(t, 0, .9))) + punch;
    const runeA = (reduced ? 1 : clamp(t / .25)) * (1 - .45 * eOutCubic(seg(t, BURST_AT + .1, BURST_AT + .9)));   // dims behind the name
    const glow = (gather * gather * 1.2 + (1 - burst) * (t > BURST_AT ? .8 : 0)) * I;
    softGlow(ctx, cx, cy, R * 1.5, th.glow, (.10 + .25 * gather * gather) * I * (1 - .5 * burst) * clamp(t / .4));
    rune(ctx, th, cx, cy, R * rs, build, spin, glow, runeA, 2.4);
    // 2 energy gathers at its edges (motes spiral in from outside and land on the rim)
    if (!reduced) { const N = low ? 12 : 26, r = rng(91); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 0; i < N; i++) { const a0 = r() * Math.PI * 2, st = .35 + r() * .62, du = .38 + r() * .25, rr = 1.55 + r() * .6, gold = r() < .35, sz = 1.4 + r() * 1.6;
        const p = seg(t, st, st + du); if (p <= 0 || p >= 1) { if (p >= 1 && t < st + du + .18) { const q = seg(t, st + du, st + du + .18), aa = a0 + 1.5; // landing flick
              ctx.fillStyle = hexA(th.hot, (1 - q) * .9); ctx.beginPath(); ctx.arc(cx + Math.cos(aa) * R * rs, cy + Math.sin(aa) * R * rs, sz * (1 + 2.5 * q), 0, 7); ctx.fill(); } continue; }
        const pos = pp => { const e = eInOut(pp), rad = R * rs * (rr - (rr - 1) * e), a = a0 + 1.5 * e; return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]; };
        const [x1, y1] = pos(p), [x0, y0] = pos(Math.max(0, p - .09)); const col = gold ? th.spark : th.line;
        const lg = ctx.createLinearGradient(x0, y0, x1, y1); lg.addColorStop(0, hexA(col, 0)); lg.addColorStop(1, hexA(col, .85 * I + .15));
        ctx.strokeStyle = lg; ctx.lineWidth = sz; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.fillStyle = hexA(th.hot, .95); ctx.beginPath(); ctx.arc(x1, y1, sz * .9, 0, 7); ctx.fill(); }
      ctx.restore(); }
    // 3 burst (library sprite, tinted) reveals the name
    if (t >= BURST_AT) {
      if (reduced) softGlow(ctx, cx, cy, R * 1.6, th.glow, .5 * (1 - burst) * I);
      else sprite(ctx, 'burst', th, (t - BURST_AT) * 26, cx, cy, R * 3.7, low ? .5 : 1);
    }
    // 4 plaque + name
    const pw = 600, ph = 104, py = cy + 4;
    const open = reduced ? 1 : eOutExpo(seg(t, BURST_AT + .1, BURST_AT + .6)), pA = reduced ? seg(t, BURST_AT, BURST_AT + .3) : clamp(seg(t, BURST_AT + .08, BURST_AT + .2));
    let nameW = pw - 60;
    if (o.text !== false && o.name) { ctx.save(); ctx.font = `600 66px ${FONT_NAME}`; nameW = Math.min(pw - 60, ctx.measureText(o.name).width); ctx.restore(); }
    const plW = o.text === false ? pw : Math.max(300, nameW + 90);
    plaque(ctx, th, cx, py, plW, ph, open, pA);
    if (o.text !== false) {
      label(ctx, th, (o.label || 'NEW FOLLOWER').toUpperCase(), cx, py - ph / 2 - 30, seg(t, BURST_AT + .25, BURST_AT + .75));
      nameText(ctx, th, o.name || 'Riddlewick', cx, py + 2, pw - 60, BURST_AT + .2, t, o);
    }
    // 5 restrained twinkles at the plaque ends while it holds
    if (!low && !reduced && t > BURST_AT + .5) { const st = (t - BURST_AT - .5) * 24;
      sprite(ctx, 'sparkle', th, st % 48, cx - plW / 2 - 40, py - 30, 150, .55 * clamp((t - BURST_AT - .5) * 3), th.spark);
      sprite(ctx, 'sparkle', th, (st + 21) % 48, cx + plW / 2 + 40, py + 26, 130, .5 * clamp((t - BURST_AT - .8) * 3), th.spark); }
    ctx.restore();
    if (exit > 0 && !reduced) softGlow(ctx, cx, cy, 60 + 80 * (1 - ex), th.hot, .25 * Math.sin(Math.PI * exit) * I);
  }

  // ---------- Starting Soon (scene direction still, 1920x1080) ----------
  function starting(ctx, t, o) {
    const th = themeOf(o), w = 1920, h = 1080, cx = w / 2, cy = 500;
    const bg = ctx.createRadialGradient(cx, cy, 60, cx, cy, 1150); bg.addColorStop(0, th.plate2); bg.addColorStop(.55, th.plate); bg.addColorStop(1, '#05030a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const r = rng(5); ctx.save(); for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = r(), tw = .5 + .5 * Math.sin(t * 2 + i);
      ctx.fillStyle = hexA(s < .2 ? th.spark : th.line, (.08 + .35 * s * s) * tw); ctx.beginPath(); ctx.arc(x, y, .6 + s * 1.6, 0, 7); ctx.fill(); } ctx.restore();
    softGlow(ctx, cx, cy, 620, th.glow, .22);
    rune(ctx, th, cx, cy, 360, 1, t * .12, .7, .55, 3);
    rune(ctx, th, cx, cy, 250, 1, -t * .2 + 1, .4, .22, 2);
    sprite(ctx, 'sparkle', th, 10, cx - 560, cy - 170, 260, .55, th.spark);
    sprite(ctx, 'sparkle', th, 33, cx + 590, cy + 120, 230, .5, th.spark);
    label(ctx, th, 'THE SPELL BEGINS SOON', cx, cy - 128, 1, 28, 10);
    plaque(ctx, th, cx, cy, 900, 160, 1, 1);
    ctx.save(); ctx.font = `600 104px ${FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const g = ctx.createLinearGradient(0, cy - 50, 0, cy + 40); g.addColorStop(0, th.ink); g.addColorStop(.6, th.ink); g.addColorStop(1, th.metal); ctx.fillStyle = g;
    ctx.shadowColor = hexA(th.glow, .7); ctx.shadowBlur = 24; ctx.fillText(o.title || 'Starting Soon', cx, cy + 6); ctx.restore();
    plaque(ctx, th, cx, cy + 162, 230, 76, 1, 1);
    ctx.save(); ctx.font = `600 46px ${FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.metal; ctx.fillText(o.countdown || '05:00', cx, cy + 166); ctx.restore();
    label(ctx, th, (o.streamer || 'Riddlewick').toUpperCase() + '  ·  LIVE NOW', cx, h - 96, 1, 24, 8);
    ctx.save(); ctx.strokeStyle = hexA(th.metal, .5); ctx.lineWidth = 1.5;                // restrained corner filigree
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = sx > 0 ? 56 : w - 56, y = sy > 0 ? 56 : h - 56;
      ctx.beginPath(); ctx.moveTo(x, y + sy * 120); ctx.lineTo(x, y); ctx.lineTo(x + sx * 120, y); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + sx * 14, y + sy * 14, 5, 0, 7); ctx.stroke(); }
    ctx.restore();
  }

  const _ = { clamp, seg, eOutCubic, eInOut, eOutExpo, eOutBack, rng, hexA, sprite, spriteR, rune, softGlow, plaque, plaquePath, nameText, label, FONT_NAME, FONT_LABEL, ATL };
  // name font (widget setting): 'fraunces' (default) | 'cinzel' | 'garamond'
  const NAME_FONTS = { fraunces: '"RW Fraunces", Georgia, serif', cinzel: '"RW Cinzel", "Times New Roman", serif', garamond: '"RW Garamond", Georgia, serif' };
  function setNameFont(k) { FONT_NAME = NAME_FONTS[k] || NAME_FONTS.fraunces; _.FONT_NAME = FONT_NAME; }
  window.ARCANE = { THEMES, W, H, BURST_AT, ready, follower, starting, themeOf, _, setNameFont, NAME_FONTS };
})();

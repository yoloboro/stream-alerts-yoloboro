/* Riddlewick Arcane - phase B alerts: Summoning Portal (sub), Chain Lightning (gifted subs), Meteor Impact (donation),
   Dragon Awakening (raid), Legendary Ascension (milestone). Same rune / banner / tokens as Arcane Spark (engine.js, kept).
   Loaded after engine.js; uses window.ARCANE._ internals. Deterministic: draw(t) is a pure function of t + options. */
(function () {
  'use strict';
  const A = window.ARCANE, _ = A._, { W, H } = A;
  const { clamp, seg, eOutCubic, eInOut, eOutExpo, eOutBack, rng, hexA, sprite, spriteR, rune, softGlow, plaque, plaquePath, nameText, label, FONT_LABEL, ATL } = _;
  const TAU = Math.PI * 2;

  // timing per alert: default / min / max duration and the reveal "hit" (sound is synced to it)
  const DEF = {
    follow:    { T: 4, min: 3, max: 5, hit: 1.40 },
    sub:       { T: 5, min: 4, max: 6, hit: 1.30 },
    gift:      { T: 5, min: 4, max: 7, hit: 1.35 },
    donation:  { T: 5, min: 4, max: 7, hit: 1.05 },
    raid:      { T: 6, min: 5, max: 8, hit: 2.55 },
    milestone: { T: 6, min: 5, max: 8, hit: 2.25 },
  };
  const LABELS = { sub: 'New Subscriber', gift: 'Gifted Subs', donation: 'Donation', raid: 'Raid', milestone: 'Milestone Reached' };

  // ---------- shared pieces ----------
  let layer = null;
  function frame(ctx, t, T, cx, cy, draw) {                    // exit (lift, shrink, fade) via an offscreen layer, so inner globalAlpha can't undo the fade
    ctx.clearRect(0, 0, W, H); const exit = seg(t, T - .55, T), ex = eInOut(exit); if (ex >= 1) return;
    if (!layer) { layer = document.createElement('canvas'); layer.width = W; layer.height = H; }
    const L = layer.getContext('2d'); L.setTransform(1, 0, 0, 1, 0, 0); L.globalAlpha = 1; L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, W, H);
    draw(L);
    ctx.save(); ctx.globalAlpha = 1 - ex; ctx.translate(cx, cy - 10 * ex); ctx.scale(1 - .06 * ex, 1 - .06 * ex); ctx.translate(-cx, -cy); ctx.drawImage(layer, 0, 0); ctx.restore();
  }
  // the name banner, label, optional sub-plaque (amount / viewers / detail) and optional count seal; T0 = reveal time
  function card(ctx, th, o, t, T0, cx, py, c) {
    const reduced = o.motion === 'reduced', low = o.intensity === 'low', pw = 600, ph = 104;
    const open = reduced ? 1 : eOutExpo(seg(t, T0 + .1, T0 + .6)), pA = reduced ? seg(t, T0, T0 + .3) : clamp(seg(t, T0 + .08, T0 + .2));
    let nameW = pw - 60;
    if (o.text !== false && c.name) { ctx.save(); ctx.font = `600 66px ${_.FONT_NAME}`; nameW = Math.min(pw - 60, ctx.measureText(c.name).width); ctx.restore(); }
    const plW = o.text === false ? pw : Math.max(300, nameW + 90);
    if (c.rise && !reduced) { const r = eOutBack(seg(t, T0 + .05, T0 + .6), 1.6); ctx.save(); ctx.translate(cx, py); ctx.scale(.35 + .65 * r, .35 + .65 * r); ctx.translate(-cx, -py); }
    plaque(ctx, th, cx, py, plW, ph, c.rise ? 1 : open, pA);
    if (c.sub !== undefined) {                                   // small plaque under the banner
      const sp = reduced ? seg(t, T0 + .3, T0 + .6) : eOutBack(seg(t, T0 + .45, T0 + .95), 2);
      if (sp > 0) { ctx.save(); ctx.font = `600 44px ${_.FONT_NAME}`; const sw = Math.max(150, (o.text === false ? 150 : ctx.measureText(c.sub).width) + 50); ctx.restore();
        const sy = py + ph / 2 + 44; ctx.save(); ctx.translate(cx, sy); ctx.scale(sp, sp); ctx.translate(-cx, -sy);
        plaque(ctx, th, cx, sy, sw, 70, 1, clamp(sp));
        if (o.text !== false) { ctx.font = `600 42px ${_.FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.metal;
          ctx.shadowColor = hexA(th.glow, .6); ctx.shadowBlur = 12; ctx.fillText(c.sub, cx, sy + 2); }
        ctx.restore(); } }
    if (o.text !== false) {
      label(ctx, th, (c.label || '').toUpperCase(), cx, py - ph / 2 - 30, seg(t, T0 + .25, T0 + .75));
      nameText(ctx, th, c.name || 'Riddlewick', cx, py + 2, pw - 60, T0 + .2, t, o);
    }
    if (c.seal !== undefined) {                                  // count seal on the banner's left end
      const sp = reduced ? seg(t, T0 + .4, T0 + .7) : eOutBack(seg(t, T0 + .6, T0 + 1.05), 2.4);
      if (sp > 0) { const sx = cx - plW / 2 - 20, r = 50 * sp; ctx.save();
        ctx.beginPath(); ctx.arc(sx, py, r, 0, TAU); const g = ctx.createRadialGradient(sx, py - r * .4, 2, sx, py, r); g.addColorStop(0, th.plate2); g.addColorStop(1, th.plate);
        ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.lineWidth = 2.5; ctx.strokeStyle = th.metal; ctx.stroke(); ctx.lineWidth = 1; ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(sx, py, Math.max(0, r - 7), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
        if (o.text !== false) { const txt = '×' + c.seal; ctx.font = `600 ${txt.length > 3 ? 30 : 38}px ${_.FONT_NAME}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = th.ink;
          ctx.shadowColor = hexA(th.glow, .7); ctx.shadowBlur = 10; ctx.fillText(txt, sx, py + 2); }
        ctx.restore(); } }
    if (c.rise && !reduced) ctx.restore();
    if (!low && !reduced && t > T0 + .5) { const st = (t - T0 - .5) * 24;
      sprite(ctx, 'sparkle', th, st % 48, cx + plW / 2 + 40, py - 30, 140, .5 * clamp((t - T0 - .5) * 3), th.spark);
      if (c.seal === undefined) sprite(ctx, 'sparkle', th, (st + 21) % 48, cx - plW / 2 - 40, py + 26, 120, .45 * clamp((t - T0 - .8) * 3), th.spark); }
  }
  // portal: dark disc that opens inside the rune, with three swirling arms
  function portal(ctx, th, cx, cy, R, open, t, I, reduced) {
    if (open <= 0) return; const r = R * open;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, '#000000'); g.addColorStop(.55, hexA(th.plate, .96)); g.addColorStop(.9, hexA(th.plate2, .9)); g.addColorStop(1, hexA(th.glow, .55));
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    if (!reduced) { ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, a = k * TAU / 3 + t * 1.6 + u * 4.2, rr = r * (.08 + .9 * u); ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
        ctx.strokeStyle = hexA(th.line, .22 * I); ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = hexA(th.glow, .12 * I); ctx.lineWidth = 12; ctx.stroke(); } }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(th.glow, .55 * I); ctx.lineWidth = 6; ctx.shadowColor = th.glow; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.restore();
  }
  function ring(ctx, th, cx, cy, r, a, w = 3, col) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(col || th.line, a); ctx.lineWidth = w;
    ctx.shadowColor = th.glow; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.restore(); }

  // ---------- 1 Summoning Portal (sub, 4-6 s) ----------
  function sub(ctx, t, o) {
    const th = A.themeOf(o), d = DEF.sub, T = clamp(+o.T || d.T, d.min, d.max), low = o.intensity === 'low', reduced = o.motion === 'reduced', I = low ? .55 : 1;
    const cx = W / 2, cy = H / 2 + 6, R = 170, T0 = d.hit;
    frame(ctx, t, T, cx, cy, ctx => {
      const build = reduced ? eOutCubic(seg(t, 0, .45)) : eInOut(seg(t, 0, .7));
      const open = reduced ? seg(t, .3, .8) : eOutBack(seg(t, .45, 1.25), 1.4);
      if (!reduced) spriteR(ctx, 'rays', th, (t * 24) % 64, cx, cy, R * 3.4, R * 3.4, 0, (.25 + .2 * seg(t, .6, T0)) * I * clamp(t / .6), th.glow);
      softGlow(ctx, cx, cy, R * 1.6, th.glow, .18 * I * clamp(t / .5));
      portal(ctx, th, cx, cy, R * .86, open, t, I, reduced);
      rune(ctx, th, cx, cy, R, build, reduced ? 0 : t * .3, .6 * I + .6 * seg(t, .8, T0) * I, 1 - .4 * seg(t, T0 + .2, T0 + .9), 2.4);
      if (t >= T0) { if (reduced) softGlow(ctx, cx, cy, R * 1.5, th.glow, .45 * (1 - seg(t, T0, T0 + .5)) * I); else sprite(ctx, 'burst', th, (t - T0) * 26, cx, cy, R * 3.2, low ? .45 : .85); }
      card(ctx, th, o, t, T0, cx, cy + 4, { label: o.label || LABELS.sub, name: o.name, sub: o.detail || undefined, rise: true });
    });
  }

  // ---------- 2 Chain Lightning (gifted subs: count + gifter) ----------
  const NODES = [[-360, -190], [-130, -235], [130, -235], [360, -190]];
  function bolt(ctx, th, t, x0, y0, x1, y1, a, I) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    spriteR(ctx, 'bolt', th, Math.floor(t * 30) % 24, (x0 + x1) / 2, (y0 + y1) / 2, L * 1.12, 120, Math.atan2(dy, dx), a * I, th.line);
  }
  function gift(ctx, t, o) {
    const th = A.themeOf(o), d = DEF.gift, T = clamp(+o.T || d.T, d.min, d.max), low = o.intensity === 'low', reduced = o.motion === 'reduced', I = low ? .6 : 1;
    const cx = W / 2, cy = H / 2 + 40, T0 = d.hit, py = cy + 4;
    frame(ctx, t, T, cx, cy, ctx => {
      const nodeT = [0.10, 0.38, 0.62, 0.86];                   // node i lights when the bolt reaches it
      NODES.forEach(([nx, ny], i) => { const x = cx + nx, y = cy + ny, p = reduced ? seg(t, .1, .4) : eOutBack(seg(t, nodeT[i], nodeT[i] + .3), 2.4);
        const fade = 1 - .7 * seg(t, T0 + .3, T0 + 1.2);
        if (p > 0) { softGlow(ctx, x, y, 70, th.glow, .35 * I * fade); rune(ctx, th, x, y, 30 * p, 1, reduced ? 0 : t * .8 + i, .8, fade, 1.6);
          if (!reduced && !low) sprite(ctx, 'burst', th, (t - nodeT[i]) * 30, x, y, 160, .7); } });
      if (!reduced) {
        for (let i = 0; i < 3; i++) { const a = seg(t, nodeT[i] + .02, nodeT[i] + .1) * (1 - seg(t, nodeT[i + 1] + .12, nodeT[i + 1] + .35));
          if (a > 0) bolt(ctx, th, t, cx + NODES[i][0], cy + NODES[i][1], cx + NODES[i + 1][0], cy + NODES[i + 1][1], a, I); }
        // all four strike the banner centre together
        const s = seg(t, T0 - .18, T0 - .05) * (1 - seg(t, T0 + .1, T0 + .4));
        if (s > 0) NODES.forEach(([nx, ny]) => bolt(ctx, th, t + nx, cx + nx, cy + ny, cx, py, s * .9, I));
      }
      if (t >= T0) { if (reduced) softGlow(ctx, cx, py, 260, th.glow, .45 * (1 - seg(t, T0, T0 + .5)) * I); else sprite(ctx, 'burst', th, (t - T0) * 26, cx, py, 560, low ? .45 : .9); }
      const n = Math.max(1, Math.round(+o.count || 5));
      card(ctx, th, o, t, T0, cx, py, { label: o.label || `${n} Gifted Sub${n === 1 ? '' : 's'}`, name: o.name, seal: n });
    });
  }

  // ---------- 3 Meteor Impact (donation: name + amount) ----------
  function donation(ctx, t, o) {
    const th = A.themeOf(o), d = DEF.donation, T = clamp(+o.T || d.T, d.min, d.max), low = o.intensity === 'low', reduced = o.motion === 'reduced', I = low ? .6 : 1;
    const cx = W / 2, cy = H / 2 - 20, T0 = d.hit, ix = cx, iy = cy;
    frame(ctx, t, T, cx, cy, ctx => {
      // aim rune on the impact point
      rune(ctx, th, ix, iy, 150, reduced ? 1 : eInOut(seg(t, .05, .9)), reduced ? 0 : t * .4, .4 + .8 * seg(t, .5, T0), (reduced ? seg(t, 0, .3) : 1) * (1 - .5 * seg(t, T0 + .2, T0 + 1)), 2);
      const fall = seg(t, .25, T0);                              // meteor falls in from the upper right, speeding up
      if (!reduced && fall > 0 && fall < 1) { const e = fall * fall, sx = ix + 560, sy = iy - 470, x = sx + (ix - sx) * e, y = sy + (iy - sy) * e;
        const ang = Math.atan2(iy - sy, ix - sx), tl = 120 + 260 * e;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const tg = ctx.createLinearGradient(x - Math.cos(ang) * tl, y - Math.sin(ang) * tl, x, y); tg.addColorStop(0, hexA(th.glow, 0)); tg.addColorStop(.7, hexA(th.glow, .55)); tg.addColorStop(1, hexA(th.hot, .95));
        ctx.strokeStyle = tg; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * tl, y - Math.sin(ang) * tl); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = hexA(th.spark, .8); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * tl * .6, y - Math.sin(ang) * tl * .6); ctx.lineTo(x, y); ctx.stroke();
        const r = rng(17); for (let i = 0; i < (low ? 6 : 14); i++) { const k = r() * .9, px = x - Math.cos(ang) * tl * k + (r() - .5) * 18, py2 = y - Math.sin(ang) * tl * k + (r() - .5) * 18 + k * 20;
          ctx.fillStyle = hexA(r() < .5 ? th.spark : th.line, .8 * (1 - k)); ctx.beginPath(); ctx.arc(px, py2, 1.5 + r() * 2, 0, TAU); ctx.fill(); }
        ctx.restore(); softGlow(ctx, x, y, 70, th.hot, .8); softGlow(ctx, x, y, 140, th.glow, .35); }
      if (t >= T0) {
        const k = t - T0;
        if (reduced) softGlow(ctx, ix, iy, 300, th.metal, .5 * (1 - seg(t, T0, T0 + .6)) * I);
        else { sprite(ctx, 'gold', th, k * 24, ix, iy, 540, (low ? .35 : .6) * (k < .25 ? .55 + 1.8 * k : 1), th.metal);
          ring(ctx, th, ix, iy, 60 + 380 * eOutCubic(seg(k, 0, .7)), .7 * (1 - seg(k, 0, .7)) * I, 4);
          ring(ctx, th, ix, iy, 40 + 260 * eOutCubic(seg(k, .08, .8)), .45 * (1 - seg(k, .08, .8)) * I, 2, th.metal);
          if (!low) { const r = rng(23); ctx.save(); ctx.globalCompositeOperation = 'lighter';     // embers: up and out, then fall
            for (let i = 0; i < 18; i++) { const a = -Math.PI * (.1 + .8 * r()), v = 220 + 260 * r(), u = seg(k, 0, 1.4); if (u >= 1) continue;
              const tt = u * 1.4, ex = ix + Math.cos(a) * v * tt, ey = iy + Math.sin(a) * v * tt + 420 * tt * tt;
              ctx.fillStyle = hexA(r() < .6 ? th.spark : th.hot, .9 * (1 - u)); ctx.beginPath(); ctx.arc(ex, ey, 2 + r() * 1.5, 0, TAU); ctx.fill(); }
            ctx.restore(); } }
      }
      // tiny landing settle on the banner (2 px, not a shake)
      const settle = reduced ? 0 : Math.sin(seg(t, T0 + .1, T0 + .5) * Math.PI) * 3;
      card(ctx, th, o, t, T0, cx, cy + 4 + settle, { label: o.label || LABELS.donation, name: o.name, sub: o.amount || '€5.00' });
    });
  }

  // ---------- 4 Dragon Awakening (raid: raider + viewers) ----------
  // original front-facing dragon head silhouette, right half (x >= 0), mirrored; units ~ px at scale 1
  const DRAGON = [[0, -62], [22, -70], [44, -92], [70, -150], [96, -214], [88, -150], [74, -96], [80, -70], [112, -56], [168, -64], [126, -30], [150, -8], [112, -2],
    [120, 22], [92, 30], [84, 62], [64, 98], [50, 132], [30, 152], [14, 160], [0, 158]];
  const NECK = [[0, 150], [60, 120], [110, 170], [150, 300], [0, 300]];
  function dragonPath(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(-pts[i][0], pts[i][1]); ctx.closePath(); }
  function dragon(ctx, th, x, y, s, eyes, I) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const g = ctx.createLinearGradient(0, -210, 0, 300); g.addColorStop(0, hexA(th.plate2, 1)); g.addColorStop(.45, '#07050c'); g.addColorStop(1, '#000000');
    ctx.fillStyle = g; dragonPath(ctx, NECK); ctx.fill(); dragonPath(ctx, DRAGON); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(th.glow, .55 * I); ctx.lineWidth = 2.2 / s; ctx.shadowColor = th.glow; ctx.shadowBlur = 16; dragonPath(ctx, DRAGON); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = hexA(th.metal, .35); ctx.lineWidth = 1.4 / s;      // brow ridges + nose ridge
    for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 14, -44); ctx.quadraticCurveTo(sg * 50, -46, sg * 76, -30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sg * 18, 60); ctx.quadraticCurveTo(sg * 10, 110, sg * 12, 140); ctx.stroke(); }
    if (eyes > 0) { for (const sg of [-1, 1]) { ctx.save(); ctx.translate(sg * 44, -18); ctx.rotate(sg * .32);
        ctx.fillStyle = hexA(th.hot, eyes); ctx.shadowColor = th.glow; ctx.shadowBlur = 22; ctx.beginPath(); ctx.ellipse(0, 0, 17, 4.5, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
    ctx.restore();
    if (eyes > 0) for (const sg of [-1, 1]) softGlow(ctx, x + sg * 44 * s, y - 18 * s, 60 * s, th.glow, .55 * eyes * I);
  }
  function raid(ctx, t, o) {
    const th = A.themeOf(o), d = DEF.raid, T = clamp(+o.T || d.T, d.min, d.max), low = o.intensity === 'low', reduced = o.motion === 'reduced', I = low ? .6 : 1;
    const cx = W / 2, cy = 236, R = 190, T0 = d.hit, py = 470;
    frame(ctx, t, T, cx, cy, ctx => {
      const open = reduced ? seg(t, 0, .5) : eOutBack(seg(t, .2, 1.0), 1.3);
      softGlow(ctx, cx, cy, R * 1.7, th.glow, .2 * I * clamp(t / .5));
      portal(ctx, th, cx, cy, R * .9, open, t, I, reduced);
      // the dragon rises inside the portal (clipped to it)
      const rise = reduced ? seg(t, .5, 1.2) : eOutCubic(seg(t, .9, 2.1)), eyes = reduced ? seg(t, 1.2, 1.6) : clamp(seg(t, 2.15, 2.35) * 1.6 - .3 * seg(t, 2.35, 2.6));
      if (open > 0) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * .9 * open, 0, TAU); ctx.clip();       // light from deep in the portal, so the silhouette reads
        const bl = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy - 20, R * .95); bl.addColorStop(0, hexA(th.line, .75 * seg(t, .6, 1.6))); bl.addColorStop(.5, hexA(th.glow, .45 * seg(t, .6, 1.6))); bl.addColorStop(1, hexA(th.glow, 0));
        ctx.fillStyle = bl; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        if (rise > 0) { ctx.globalAlpha *= clamp(rise * 2); dragon(ctx, th, cx, cy + 70 + 240 * (1 - rise), .95, eyes, I); }
        ctx.restore(); }
      rune(ctx, th, cx, cy, R, reduced ? 1 : eInOut(seg(t, 0, .8)), reduced ? 0 : t * .2, .5 * I + .7 * eyes * I, 1 - .55 * rise, 2.4);
      if (t >= T0) { const k = t - T0;
        if (reduced) softGlow(ctx, cx, cy, R * 1.6, th.glow, .4 * (1 - seg(k, 0, .6)) * I);
        else { ring(ctx, th, cx, cy, R + 340 * eOutCubic(seg(k, 0, .8)), .75 * (1 - seg(k, 0, .8)) * I, 5);
          ring(ctx, th, cx, cy, R + 220 * eOutCubic(seg(k, .12, .9)), .45 * (1 - seg(k, .12, .9)) * I, 2.5, th.metal);
          sprite(ctx, 'burst', th, k * 24, cx, cy, R * 3.2, low ? .35 : .6); } }
      const v = Math.max(0, Math.round(+o.viewers || 42));
      card(ctx, th, o, t, T0, cx, py, { label: o.label || LABELS.raid, name: o.name, sub: `${v.toLocaleString('en-US')} viewer${v === 1 ? '' : 's'}` });
    });
  }

  // ---------- 5 Legendary Ascension (milestone; the most spectacular, still restrained) ----------
  function milestone(ctx, t, o) {
    const th = A.themeOf(o), d = DEF.milestone, T = clamp(+o.T || d.T, d.min, d.max), low = o.intensity === 'low', reduced = o.motion === 'reduced', I = low ? .6 : 1;
    const cx = W / 2, cy = 250, T0 = d.hit, py = 478;
    const med = ATL['medal-' + (o.theme in A.THEMES ? o.theme : 'arcane')];
    frame(ctx, t, T, cx, cy, ctx => {
      // two circles, counter-rotating
      rune(ctx, th, cx, cy, 215, reduced ? 1 : eInOut(seg(t, 0, 1.0)), reduced ? 0 : t * .18, .5 * I + .6 * seg(t, 1.2, T0) * I, .75, 2.2);
      rune(ctx, th, cx, cy, 128, reduced ? 1 : eInOut(seg(t, .3, 1.2)), reduced ? 0 : -t * .35 + 1, .6 * I, .8, 1.8);
      // light column
      const col = reduced ? 0 : seg(t, .8, 1.4) * (1 - .55 * seg(t, T0 + .5, T0 + 1.5));
      if (col > 0) spriteR(ctx, 'column', th, (t * 24) % 48, cx, cy - 150, 640, 640, 0, col * .9 * I, th.metal);
      if (!reduced) spriteR(ctx, 'rays', th, (t * 24) % 64, cx, cy, 560, 560, 0, .45 * seg(t, T0 - .1, T0 + .4) * I, th.metal);
      // the emblem descends the column and lands
      const land = reduced ? seg(t, .6, 1.1) : eOutBack(seg(t, 1.45, T0), 1.3), my = cy - 330 * (1 - land) - 4;
      if (land > 0 && med) { const ms = 190 + (reduced ? 0 : Math.sin(Math.PI * seg(t, T0, T0 + .35)) * 14);
        softGlow(ctx, cx, my, 170, th.metal, .45 * I * clamp(land * 2)); ctx.save(); ctx.globalAlpha *= clamp(land * 3); ctx.drawImage(med, cx - ms / 2, my - ms / 2, ms, ms); ctx.restore(); }
      if (t >= T0) { const k = t - T0;
        if (reduced) softGlow(ctx, cx, cy, 300, th.metal, .5 * (1 - seg(k, 0, .6)) * I);
        else { sprite(ctx, 'gold', th, k * 24, cx, cy, 620, (low ? .3 : .5) * (k < .25 ? .5 + 2 * k : 1), th.metal); ring(ctx, th, cx, cy, 120 + 360 * eOutCubic(seg(k, 0, .9)), .6 * (1 - seg(k, 0, .9)) * I, 3, th.metal); } }
      if (!reduced && !low && t > T0 + .3) { const st = (t - T0) * 24;          // gold motes linger round the emblem
        sprite(ctx, 'sparkle', th, st % 48, cx - 170, cy - 60, 170, .55, th.spark); sprite(ctx, 'sparkle', th, (st + 17) % 48, cx + 175, cy + 10, 150, .5, th.spark);
        sprite(ctx, 'sparkle', th, (st + 33) % 48, cx + 40, cy - 190, 130, .45, th.spark); }
      card(ctx, th, o, t, T0, cx, py, { label: o.label || LABELS.milestone, name: o.name || '1,000 Followers' });
    });
  }

  A.DEF = DEF; A.LABELS = LABELS;
  A.alerts = { follow: (c, t, o) => A.follower(c, t, o), sub, gift, donation, raid, milestone };
})();

// KUC3
(function (window) {
  var PRE = [
    { n: 'Abu-abu', f: '#8f959e', s: '#4b4f57', b: '#f6f4f0', css: '#8f959e', p: 0 },
    { n: 'Oranye', f: '#f2a24a', s: '#b8601a', b: '#fbeedd', css: '#f2a24a', p: 0 },
    { n: 'Hitam', f: '#2e2e35', s: '#17171b', b: '#f6f4f0', css: '#2e2e35', p: 0 },
    { n: 'Putih', f: '#f6f4f0', s: '#d9d3c9', b: '#ffffff', css: '#f6f4f0', p: 0 },
    { n: 'Belang tiga', f: '#f6f4f0', s: '#d9d3c9', b: '#ffffff', css: 'conic-gradient(#f4f2ee 0 33%,#ee9438 0 66%,#252428 0)', p: 1 }
  ];
  var EX = {
    n: { lid: 0, ps: 1, es: 1, ear: 0, br: 0, bo: 0, bl: .45, tilt: 0, dy: 0, tail: 1, m: 's', arc: 0 },
    h: { lid: 0, ps: 1.1, es: 1, ear: -3, br: 0, bo: 0, bl: 1, tilt: 4, dy: -3, tail: 2.4, m: 'o', arc: 1 },
    k: { lid: 0, ps: .5, es: 1.14, ear: -6, br: 0, bo: 0, bl: .3, tilt: 0, dy: -6, tail: .5, m: 'q', arc: 0 },
    a: { lid: .22, ps: .55, es: 1, ear: 18, br: -1, bo: 1, bl: 0, tilt: 0, dy: 5, tail: 2.8, m: 'f', arc: 0 },
    s: { lid: .12, ps: 1.35, es: 1, ear: 14, br: 1, bo: 1, bl: .2, tilt: -7, dy: 9, tail: .25, m: 'g', arc: 0 },
    z: { lid: .6, ps: 1, es: 1, ear: 6, br: 0, bo: 0, bl: .4, tilt: 5, dy: 4, tail: .4, m: 's', arc: 0 },
    d: { lid: 1, ps: 1, es: 1, ear: 8, br: 0, bo: 0, bl: .4, tilt: -12, dy: 16, tail: .15, m: 's', arc: 0 },
    y: { lid: .85, ps: 1, es: 1, ear: 0, br: 0, bo: 0, bl: .4, tilt: 0, dy: -2, tail: .6, m: 'y', arc: 0 },
    c: { lid: 0, ps: 1.3, es: 1.06, ear: -5, br: 0, bo: 0, bl: .5, tilt: -7, dy: -2, tail: 1.2, m: 's', arc: 0 }
  };
  var NK = ['lid', 'ps', 'es', 'ear', 'br', 'bo', 'bl', 'tilt', 'dy', 'tail'];
  var M = {
    s: { d: 'M150 162 L150 169 Q143 178 133 171 M150 169 Q157 178 167 171', f: 'none' },
    o: { d: 'M136 167 Q150 171 164 167 Q162 191 150 191 Q138 191 136 167Z', f: '#e0566a' },
    q: { d: 'M144 168 Q150 164 156 168 Q157 181 150 181 Q143 181 144 168Z', f: '#c4475a' },
    f: { d: 'M150 162 L150 168 M132 181 Q150 164 168 181', f: 'none' },
    g: { d: 'M150 162 L150 169 M139 179 Q150 171 161 179', f: 'none' },
    y: { d: 'M132 166 Q150 170 168 166 Q166 202 150 202 Q134 202 132 166Z', f: '#e0566a' }
  };
  var PH = ['Meong~', 'Purr purr...', 'Mau ikan dong...', 'Sudah minum air belum?', 'Istirahat sebentar yuk', 'Semangat nulisnya!', 'Ketik terus, aku jagain', 'Prrrt?'];
  var HIT = ['Hap!', 'Dapat!', 'Hiyaa!'];

  function eye(cx, k) {
    return '<clipPath id="ce' + k + '"><ellipse cx="' + cx + '" cy="128" rx="23" ry="26"/></clipPath>' +
      '<g id="eye' + k + '"><g clip-path="url(#ce' + k + ')">' +
      '<ellipse cx="' + cx + '" cy="128" rx="23" ry="26" fill="url(#gE)"/>' +
      '<ellipse id="pu' + k + '" cx="' + cx + '" cy="130" rx="11" ry="17" fill="#0d1b20"/>' +
      '<g id="hi' + k + '"><circle cx="' + (cx - 8) + '" cy="118" r="6.5" fill="#fff"/><circle cx="' + (cx + 9) + '" cy="139" r="3.2" fill="#fff"/></g>' +
      '<rect id="li' + k + '" class="fn" x="' + (cx - 25) + '" y="100" width="50" height="0"/>' +
      '<line id="le' + k + '" x1="' + (cx - 25) + '" x2="' + (cx + 25) + '" y1="100" y2="100" stroke="#22222a" stroke-width="3.5" style="display:none"/></g>' +
      '<ellipse cx="' + cx + '" cy="128" rx="23" ry="26" fill="none" stroke="#22222a" stroke-width="3.5"/></g>' +
      '<path id="cl' + k + '" d="M0 0" fill="none" stroke="#22222a" stroke-width="4.5" stroke-linecap="round" style="display:none"/>';
  }

  var TAILD = 'M205 300 Q285 300 272 225 Q266 195 246 205';
  var SVG = '<svg id="sv" viewBox="0 0 300 340" preserveAspectRatio="xMidYMax meet">' +
    '<defs><radialGradient id="gE" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#6ae6dc"/><stop offset="1" stop-color="#14979b"/></radialGradient>' +
    '<clipPath id="cH"><ellipse cx="150" cy="135" rx="88" ry="68"/></clipPath>' +
    '<clipPath id="cB"><ellipse cx="150" cy="240" rx="68" ry="78"/><ellipse cx="100" cy="268" rx="41" ry="49"/><ellipse cx="200" cy="268" rx="41" ry="49"/></clipPath></defs>' +
    '<rect id="fl" class="fl" x="-2000" y="298" width="4300" height="2500"/>' +
    '<ellipse id="sh" cx="150" cy="315" rx="105" ry="10" fill="#000" opacity=".14"/>' +
    '<g id="cat">' +
    '<g id="tail"><path d="' + TAILD + '" fill="none" stroke="#22222a" stroke-width="28" stroke-linecap="round"/>' +
    '<path class="fs" stroke-width="22" d="' + TAILD + '"/>' +
    '<path class="ss" stroke-width="22" stroke-dasharray="7 15" d="' + TAILD + '"/></g>' +
    '<g id="bodyg">' +
    '<ellipse class="fur" cx="88" cy="317" rx="25" ry="11"/><ellipse class="fur" cx="212" cy="317" rx="25" ry="11"/>' +
    '<ellipse class="fur" cx="100" cy="268" rx="41" ry="49"/><ellipse class="fur" cx="200" cy="268" rx="41" ry="49"/>' +
    '<ellipse class="fur" cx="150" cy="240" rx="68" ry="78"/>' +
    '<g id="ptB" clip-path="url(#cB)" style="display:none"><ellipse cx="100" cy="275" rx="46" ry="50" fill="#ee9438"/><ellipse cx="205" cy="250" rx="46" ry="52" fill="#25242a"/></g>' +
    '<ellipse class="bn" cx="150" cy="238" rx="27" ry="52"/>' +
    '<path class="st" d="M62 252 L82 256 M60 274 L82 275 M238 252 L218 256 M240 274 L218 275 M98 196 L110 208 M202 196 L190 208"/>' +
    '<g id="pawL"><path class="bn" d="M117 255 L117 305 Q117 318 132 318 Q147 318 147 305 L147 255Z"/><path class="ol" d="M117 255 L117 305 Q117 318 132 318 Q147 318 147 305 L147 255"/><path class="ol" stroke-width="2" d="M126 308 L126 317 M138 308 L138 317"/></g>' +
    '<g id="pawR"><path class="bn" d="M153 255 L153 305 Q153 318 168 318 Q183 318 183 305 L183 255Z"/><path class="ol" d="M153 255 L153 305 Q153 318 168 318 Q183 318 183 305 L183 255"/><path class="ol" stroke-width="2" d="M162 308 L162 317 M174 308 L174 317"/></g>' +
    '</g>' +
    '<g id="head">' +
    '<g id="eL"><path class="fur" d="M68 108 Q52 52 60 28 Q100 44 130 76Z"/><path d="M77 94 Q68 60 71 46 Q96 58 113 78Z" fill="#f29aa0"/></g>' +
    '<g id="eR"><path class="fur" d="M232 108 Q248 52 240 28 Q200 44 170 76Z"/><path d="M223 94 Q232 60 229 46 Q204 58 187 78Z" fill="#f29aa0"/></g>' +
    '<ellipse id="hh" class="fur" cx="150" cy="135" rx="88" ry="68"/>' +
    '<g id="ptH" clip-path="url(#cH)" style="display:none"><ellipse cx="92" cy="90" rx="50" ry="46" fill="#ee9438"/><ellipse cx="212" cy="92" rx="48" ry="44" fill="#25242a"/></g>' +
    '<path class="st" d="M150 70 L150 96 M133 73 L137 95 M167 73 L163 95 M64 128 L82 131 M63 142 L80 143 M236 128 L218 131 M237 142 L220 143"/>' +
    '<ellipse class="bn" cx="150" cy="168" rx="40" ry="25"/>' +
    '<g id="bls"><ellipse cx="82" cy="155" rx="14" ry="8" fill="#ff7a86"/><ellipse cx="218" cy="155" rx="14" ry="8" fill="#ff7a86"/></g>' +
    eye(112, 'L') + eye(188, 'R') +
    '<path id="bL" d="M88 88 L134 88" fill="none" stroke="#22222a" stroke-width="5" stroke-linecap="round" opacity="0"/>' +
    '<path id="bR" d="M212 88 L166 88" fill="none" stroke="#22222a" stroke-width="5" stroke-linecap="round" opacity="0"/>' +
    '<path d="M141 151 Q150 146 159 151 Q155 161 150 162 Q145 161 141 151Z" fill="#f08a95" stroke="#22222a" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path id="mo" d="M0 0" fill="none" stroke="#22222a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M110 164 L40 154 M110 170 L36 172 M112 176 L44 190 M190 164 L260 154 M190 170 L264 172 M188 176 L256 190" stroke="#3a3a42" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".7"/>' +
    '</g></g>' +
    '<g id="ball" style="display:none"><g id="bq"><circle r="16" fill="#e8546c" stroke="#22222a" stroke-width="3"/>' +
    '<g id="bs" fill="none" stroke="#fff" stroke-width="2.4" opacity=".65"><path d="M-12 -7 Q0 -15 12 -7"/><path d="M-15 1 Q0 -7 15 1"/><path d="M-12 10 Q0 3 12 10"/><path d="M-5 -15 Q9 0 -5 15"/></g></g>' +
    '<circle r="30" fill="#000" opacity="0"/></g>' +
    '</svg>';

  var sv, stg, E = {}, dark = false, raf = 0, lastDraw = 0;
  var S = { mode: 'sit', ball: false, col: 0 };
  var X = { lid: 0, ps: 1, es: 1, ear: 0, br: 0, bo: 0, bl: .45, tilt: 0, dy: 0, tail: 1 };
  var G = { x: 0, y: 0, tx: 0, ty: 0, rx: 0, ry: 0 };
  var cur = '', lastCur = '', mood = 'n', moodT = 3, gzT = 2, ptrT = -99999, forced = 'n', forcedT = 0;
  var blinkT = 0, nextBlink = 2, tp = 0, tw = { s: 1, t: -1 }, twT = 4;
  var pk = -1, sw = { s: 1, t: -1, hit: false }, cd = 0, bt = 0, zt = 2;
  var B = { x: 70, h: 0, vx: 0, vy: 0, rot: 0, idle: 0 };
  var P = { ph: 'hide', t: 1, slide: 0, x: 150, cx: 0, ty: 0 };
  var typedAt = -99999, typedLogged = false;

  function el(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(v, t, r, dt) { return v + (t - v) * (1 - Math.exp(-r * dt)); }
  function f(n) { return n.toFixed(2); }
  function set(e, v) { e.setAttribute('transform', v); }
  function fail(m) { var e = el('err'); e.textContent = m; e.style.display = 'block'; console.log('KUC3', m); }
  function vis() {
    var r = stg.getBoundingClientRect();
    var k = Math.min(r.width / 300, r.height / 340) || 1;
    var hw = r.width / k / 2;
    return { a: 150 - hw, b: 150 + hw };
  }
  function svgPt(e) {
    var p = sv.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    var m = sv.getScreenCTM();
    return m ? p.matrixTransform(m.inverse()) : { x: 150, y: 300 };
  }

  function say(t) {
    var b = el('bub');
    b.textContent = t;
    b.classList.add('show');
    clearTimeout(bt);
    bt = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }
  function puff(ch, n, color, bottom) {
    for (var i = 0; i < n; i++) {
      (function (k) {
        var h = document.createElement('span');
        h.className = 'ht';
        h.textContent = ch;
        h.style.color = color;
        h.style.bottom = bottom;
        h.style.left = (38 + Math.random() * 24) + '%';
        h.style.animationDelay = (k * 0.15) + 's';
        stg.appendChild(h);
        setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1800);
      })(i);
    }
  }

  function setColor(i) {
    S.col = i;
    var p = PRE[i];
    sv.style.setProperty('--f', p.f);
    sv.style.setProperty('--s', p.s);
    sv.style.setProperty('--b', p.b);
    E.ptB.style.display = p.p ? '' : 'none';
    E.ptH.style.display = p.p ? '' : 'none';
    var s = document.querySelectorAll('.sw');
    for (var k = 0; k < s.length; k++) s[k].classList.toggle('on', k === i);
    try { localStorage.setItem('kucing3_col', String(i)); } catch (e) { }
  }
  function setMode(s) {
    S.mode = s;
    forcedT = 0;
    if (s === 'sleep' || s === 'peek') { S.ball = false; el('ball').classList.remove('on'); sw.t = -1; }
    if (s === 'peek') { P.ph = 'hide'; P.t = .5; }
    var b = document.querySelectorAll('#ctl button[data-s]');
    for (var i = 0; i < b.length; i++) b[i].classList.toggle('on', b[i].getAttribute('data-s') === s);
  }
  function setBall(on) {
    if (on && (S.mode === 'sleep' || S.mode === 'peek')) setMode('sit');
    S.ball = on;
    el('ball').classList.toggle('on', on);
    if (on) {
      var v = vis();
      B.x = Math.random() < .5 ? v.a + 24 : v.b - 24;
      B.vx = 0; B.vy = 0; B.h = 0; B.idle = 0; cd = .8;
      say('Bola benang!');
    } else sw.t = -1;
  }
  function force(k, sec) {
    if (S.mode === 'sleep' || S.mode === 'peek') setMode('sit');
    forced = k; forcedT = sec;
  }
  function poke() {
    if (S.mode === 'sleep') { setMode('sit'); force('z', 1.6); say('Hoaam... ngantuk...'); }
    else { force('h', 1.8); say(PH[Math.floor(Math.random() * PH.length)]); }
    pk = 0;
    puff('\u2665', 3, '#e8546c', '52%');
  }
  function pickMood() {
    var r = Math.random();
    if (r < .4) { mood = 'n'; moodT = 2 + Math.random() * 3; }
    else if (r < .65) { mood = 'c'; moodT = 2.2; }
    else if (r < .8) { mood = 'y'; moodT = 1.8; }
    else if (r < .92) { mood = 'h'; moodT = 1.4; }
    else { mood = 'z'; moodT = 2; }
  }
  function look(e) {
    var r = E.hh.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    G.tx = clamp((e.clientX - cx) / (r.width * .9), -1, 1);
    G.ty = clamp((e.clientY - cy) / (r.height * .9), -1, 1);
    ptrT = performance.now();
  }

  function update(dt, time) {
    var v = vis(), now = performance.now(), m = S.mode;
    var key;
    if (m === 'sleep') key = 'd';
    else if (forcedT > 0) { forcedT -= dt; key = forced; }
    else if (m === 'peek') key = (P.ph === 'in' || P.ph === 'look') ? 'c' : 'n';
    else if (S.ball && sw.t >= 0) key = 'h';
    else if (S.ball && Math.abs(B.x - 150) < 130) key = 'c';
    else { moodT -= dt; if (moodT <= 0) pickMood(); key = mood; }
    cur = key;
    var T = EX[key];

    var gx = 0, gy = 0;
    if (m === 'sleep') { gx = 0; gy = .5; }
    else if (m === 'peek') { gx = P.ph === 'look' ? Math.sin(time * 1.4) * .9 : 0; gy = -.5; }
    else if (S.ball) { gx = clamp((B.x - 150) / 90, -1, 1); gy = .7; }
    else if (now - ptrT < 4000) { gx = G.tx; gy = G.ty; }
    else {
      gzT -= dt;
      if (gzT <= 0) { gzT = 1.5 + Math.random() * 2.5; G.rx = (Math.random() * 2 - 1) * .8; G.ry = Math.random() * 1.2 - .5; }
      gx = G.rx; gy = G.ry;
    }
    G.x = ease(G.x, gx, 9, dt);
    G.y = ease(G.y, gy, 9, dt);
    for (var i = 0; i < NK.length; i++) X[NK[i]] = ease(X[NK[i]], T[NK[i]], 7, dt);

    // intip
    if (m === 'peek') {
      var typing = (now - typedAt) < 2500;
      P.t -= dt;
      var tg = 0;
      if (P.ph === 'hide') {
        if (P.t <= 0 || typing) { P.ph = 'in'; P.t = .9; P.x = 90 + Math.random() * 120; }
      } else if (P.ph === 'in') {
        tg = 1;
        if (P.t <= 0) { P.ph = 'look'; P.t = 2.5 + Math.random() * 2; }
      } else if (P.ph === 'look') {
        tg = 1;
        if (P.t <= 0 && !typing) { P.ph = 'out'; P.t = .8; }
      } else {
        if (P.t <= 0) { P.ph = 'hide'; P.t = 2 + Math.random() * 3; }
      }
      P.slide = ease(P.slide, tg, 6, dt);
    } else P.slide = 0;
    P.ty = ease(P.ty, m === 'peek' ? 330 - 155 * P.slide : 0, 9, dt);
    P.cx = ease(P.cx, m === 'peek' ? P.x - 150 : 0, 8, dt);

    // bola benang
    var showBall = S.ball && m !== 'peek' && m !== 'sleep';
    var tiltX = 0, lf = 0;
    if (showBall) {
      var lo = v.a + 20, hi = v.b - 20;
      B.x += B.vx * dt;
      B.vy -= 900 * dt;
      B.h += B.vy * dt;
      if (B.h <= 0) {
        B.h = 0;
        if (B.vy < -140) B.vy = -B.vy * .5; else B.vy = 0;
        B.vx *= Math.exp(-.9 * dt);
      }
      if (B.x > hi) { B.x = hi; B.vx = -Math.abs(B.vx) * .7; }
      if (B.x < lo) { B.x = lo; B.vx = Math.abs(B.vx) * .7; }
      B.rot += B.vx * dt / 16;
      if (B.h === 0 && Math.abs(B.vx) < 8) {
        B.idle += dt;
        if (B.idle > 2.2) { B.idle = 0; B.vx = (B.x < 150 ? 1 : -1) * (100 + Math.random() * 40); }
      } else B.idle = 0;
      cd -= dt;
      if (sw.t < 0 && cd <= 0 && Math.abs(B.x - 150) < 100 && B.h < 45) {
        sw.t = 0; sw.s = B.x < 150 ? -1 : 1; sw.hit = false; cd = 1.2;
      }
      if (sw.t >= 0) {
        sw.t += dt;
        if (!sw.hit && sw.t > .16) {
          sw.hit = true;
          B.vx = sw.s * (170 + Math.random() * 90);
          B.vy = 240 + Math.random() * 120;
          say(HIT[Math.floor(Math.random() * HIT.length)]);
        }
        if (sw.t > .4) sw.t = -1;
        else lf = Math.sin(Math.min(1, sw.t / .4) * Math.PI);
      }
      tiltX = clamp((B.x - 150) / 100, -1, 1) * 5;
    } else sw.t = -1;

    // poke
    var by = 0, sy = 1, sx = 1;
    if (pk >= 0) {
      pk += dt;
      if (pk > .6) pk = -1;
      else {
        var u = pk / .6;
        by = -22 * Math.sin(Math.PI * u);
        sy = 1 - .06 * Math.sin(2 * Math.PI * u);
        sx = 1 + .04 * Math.sin(2 * Math.PI * u);
      }
    }

    // tidur: z melayang
    if (m === 'sleep') {
      zt -= dt;
      if (zt <= 0) { zt = 1.8; puff('z', 1, '#7d8794', '58%'); }
    }

    // kedip
    nextBlink -= dt;
    if (nextBlink <= 0) { blinkT = .14; nextBlink = 2 + Math.random() * 3.5; }
    var bl = 0;
    if (blinkT > 0) { bl = Math.sin(blinkT / .14 * Math.PI); blinkT -= dt; }
    var lidv = Math.max(X.lid, bl);

    // telinga berkedut
    twT -= dt;
    if (twT <= 0 && tw.t < 0) { tw.t = 0; tw.s = Math.random() < .5 ? -1 : 1; twT = 4 + Math.random() * 6; }
    var twv = 0;
    if (tw.t >= 0) {
      tw.t += dt;
      twv = Math.sin(Math.min(1, tw.t / .3) * Math.PI) * 14;
      if (tw.t > .3) tw.t = -1;
    }

    tp += dt * 2.4 * X.tail;
    var ta = (8 + 4 * Math.min(2.5, X.tail)) * Math.sin(tp);
    var br = Math.sin(time * (m === 'sleep' ? 1.5 : 2.3));

    // gambar
    set(E.cat, 'translate(' + f(P.cx) + ' ' + f(P.ty + by) + ') translate(150 316) scale(' + f(sx) + ' ' + f(sy) + ') translate(-150 -316)');
    set(E.bodyg, 'translate(150 316) scale(1 ' + f(1 + .014 * br) + ') translate(-150 -316)');
    set(E.tail, 'rotate(' + f(ta) + ' 205 300)');
    set(E.head, 'translate(' + f(G.x * 5) + ' ' + f(X.dy - 1.6 * br) + ') rotate(' + f(X.tilt + G.x * 3 + tiltX) + ' 150 175)');
    set(E.eL, 'rotate(' + f(-(X.ear + (tw.s < 0 ? twv : 0))) + ' 100 88)');
    set(E.eR, 'rotate(' + f(X.ear + (tw.s > 0 ? twv : 0)) + ' 200 88)');
    set(E.pawL, 'translate(' + f(sw.s < 0 ? -8 * lf : 0) + ' ' + f(sw.s < 0 ? -34 * lf : 0) + ')');
    set(E.pawR, 'translate(' + f(sw.s > 0 ? 8 * lf : 0) + ' ' + f(sw.s > 0 ? -34 * lf : 0) + ')');

    var arc = T.arc ? 1 : 0;
    var closed = !arc && lidv > .9;
    eyeUpd('L', 112, arc, closed, lidv);
    eyeUpd('R', 188, arc, closed, lidv);

    E.bL.setAttribute('d', 'M88 ' + f(88 + 6 * X.br) + ' L134 ' + f(88 - 6 * X.br));
    E.bR.setAttribute('d', 'M212 ' + f(88 + 6 * X.br) + ' L166 ' + f(88 - 6 * X.br));
    E.bL.setAttribute('opacity', f(clamp(X.bo, 0, 1)));
    E.bR.setAttribute('opacity', f(clamp(X.bo, 0, 1)));
    E.bls.setAttribute('opacity', f(clamp(X.bl * .75, 0, 1)));
    if (cur !== lastCur) {
      lastCur = cur;
      E.mo.setAttribute('d', M[T.m].d);
      E.mo.setAttribute('fill', M[T.m].f);
    }

    E.ball.style.display = showBall ? '' : 'none';
    if (showBall) {
      set(E.ball, 'translate(' + f(B.x) + ' ' + f(300 - B.h) + ')');
      set(E.bs, 'rotate(' + f(B.rot * 57.3) + ')');
    }
    var fo = f(clamp(1 - P.ty / 120, 0, 1));
    E.fl.setAttribute('opacity', fo);
    E.sh.setAttribute('opacity', f(.14 * fo));
  }
  function eyeUpd(k, cx, arc, closed, lidv) {
    var show = !arc && !closed;
    E['eye' + k].style.display = show ? '' : 'none';
    var c = E['cl' + k];
    c.style.display = (arc || closed) ? '' : 'none';
    if (arc) c.setAttribute('d', 'M' + (cx - 21) + ' 134 Q' + cx + ' 110 ' + (cx + 21) + ' 134');
    else if (closed) c.setAttribute('d', 'M' + (cx - 21) + ' 128 Q' + cx + ' 143 ' + (cx + 21) + ' 128');
    if (!show) return;
    set(E['eye' + k], 'translate(' + cx + ' 128) scale(' + f(X.es) + ') translate(' + (-cx) + ' -128)');
    var pu = E['pu' + k];
    pu.setAttribute('rx', f(11 * X.ps));
    pu.setAttribute('ry', f(17 * (.5 + .5 * X.ps)));
    set(pu, 'translate(' + f(G.x * 8) + ' ' + f(G.y * 6) + ')');
    set(E['hi' + k], 'translate(' + f(G.x * 3.5) + ' ' + f(G.y * 2.5) + ')');
    var lh = lidv * 54;
    E['li' + k].setAttribute('height', f(lh));
    var le = E['le' + k];
    le.style.display = lidv > .04 ? '' : 'none';
    le.setAttribute('y1', f(100 + lh));
    le.setAttribute('y2', f(100 + lh));
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (ts - lastDraw < 30) return;
    var dt = Math.min(.1, (ts - lastDraw) / 1000);
    lastDraw = ts;
    try { update(dt, ts / 1000); } catch (e) { cancelAnimationFrame(raf); fail('Error: ' + e.message); }
  }

  function theme(t) {
    dark = !!(t && t.type === 'dark');
    document.documentElement.classList.toggle('dk', dark);
  }
  window.Asc.plugin.onThemeChanged = theme;
  window.Asc.plugin.event_onTargetPositionChanged = function () {
    typedAt = performance.now();
    if (!typedLogged) { typedLogged = true; console.log('KUC3 typing event ok'); }
  };
  window.Asc.plugin.init = function () {
    try {
      if (window.Asc.plugin.theme) theme(window.Asc.plugin.theme);
      stg = el('stage');
      stg.insertAdjacentHTML('afterbegin', SVG);
      sv = el('sv');
      var ids = ['cat', 'bodyg', 'tail', 'head', 'eL', 'eR', 'hh', 'pawL', 'pawR', 'bL', 'bR', 'bls', 'mo', 'fl', 'sh', 'ball', 'bs', 'ptB', 'ptH'];
      var sd = ['L', 'R'], pf = ['eye', 'pu', 'hi', 'li', 'le', 'cl'];
      for (var a = 0; a < sd.length; a++) for (var c = 0; c < pf.length; c++) ids.push(pf[c] + sd[a]);
      for (var q = 0; q < ids.length; q++) E[ids[q]] = el(ids[q]);

      var swe = el('sw');
      for (var i = 0; i < PRE.length; i++) {
        (function (k) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'sw'; b.title = PRE[k].n;
          b.style.background = PRE[k].css;
          b.onclick = function () { setColor(k); };
          swe.appendChild(b);
        })(i);
      }
      var sv0 = 0;
      try { sv0 = parseInt(localStorage.getItem('kucing3_col') || '0', 10) || 0; } catch (e) { }
      if (sv0 < 0 || sv0 >= PRE.length) sv0 = 0;
      setColor(sv0);

      var b1 = document.querySelectorAll('#ctl button[data-s]');
      for (var j = 0; j < b1.length; j++) b1[j].onclick = function () { setMode(this.getAttribute('data-s')); };
      var b2 = document.querySelectorAll('#ex button');
      for (var n = 0; n < b2.length; n++) b2[n].onclick = function () { force(this.getAttribute('data-x'), 3.5); };
      el('ball').onclick = function () { setBall(!S.ball); };

      stg.addEventListener('pointermove', look);
      sv.addEventListener('pointerdown', function (e) {
        var t = e.target;
        var inBall = t.closest && t.closest('#ball');
        var inCat = t.closest && t.closest('#cat');
        if (inBall && S.ball) {
          var p = svgPt(e);
          B.vx = (p.x < B.x ? 1 : -1) * (200 + Math.random() * 120);
          B.vy = 360 + Math.random() * 100;
          say('Lempar!');
          return;
        }
        if (inCat) {
          if (S.mode === 'peek') {
            if (P.ph === 'in' || P.ph === 'look') { P.ph = 'out'; P.t = .8; say('Eh ketahuan!'); }
            return;
          }
          poke();
          return;
        }
        look(e);
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) cancelAnimationFrame(raf);
        else { lastDraw = 0; raf = requestAnimationFrame(loop); }
      });
      setMode('sit');
      raf = requestAnimationFrame(loop);
      console.log('KUC3 init');
    } catch (e) { fail('Init error: ' + e.message); }
  };
  window.Asc.plugin.button = function () {};
})(window);

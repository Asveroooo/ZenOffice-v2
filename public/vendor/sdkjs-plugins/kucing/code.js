// KUC2
(function (window) {
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform vec4 uP;
uniform vec4 uA;
uniform vec4 uH;
uniform vec4 uB;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uMode;
uniform float uBelly;
uniform vec3 uS1;
uniform vec3 uS2;
uniform vec3 uF;
const vec3 L = vec3(.402,.723,.562);

vec3 rotY(vec3 p,float a){float c=cos(a);float s=sin(a);return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
vec3 rotX(vec3 p,float a){float c=cos(a);float s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 rotZ(vec3 p,float a){float c=cos(a);float s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
float sdE(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-4);}
float sdC(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 pa=p-a;vec3 ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
vec2 un(vec2 a,vec2 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);return vec2(mix(b.x,a.x,h)-k*h*(1.-h),h>.5?a.y:b.y);}

vec3 foot(vec3 loaf,vec3 stand,float phi){
  vec3 f=mix(loaf,stand,uP.w);
  float s=uA.z+phi;
  f.z+=sin(s)*.2*uA.w;
  f.y+=max(0.,cos(s))*.11*uA.w;
  return f;
}
vec2 leg(vec3 p,vec3 hip,vec3 ft,float r){
  float d=sdC(p,hip,ft,r,r*.7);
  float pw=sdE(p-ft-vec3(0.,0.,.05),vec3(.1,.065,.14));
  return un(vec2(d,1.),vec2(pw,2.),.05);
}

vec2 map(vec3 w){
  vec3 p=rotY(w-vec3(uP.x,uP.y,0.),uP.z);
  float br=uA.x;
  float st=uP.w;
  float by=mix(.34,.70,st)+br*.012;
  vec2 res=vec2(sdE(p-vec3(0.,by,-.22),vec3(.36,mix(.30,.36,st)+br*.012,.60)),1.);
  vec3 q=vec3(abs(p.x),p.y,p.z);
  res=un(res,vec2(sdE(q-vec3(.25,by-.03,-.52),vec3(.2,mix(.26,.3,st),.3)),1.),.16);
  res=un(res,vec2(sdE(p-vec3(0.,by-.08,.34),vec3(.2,.2,.2)),2.),.12);

  vec3 hc=vec3(0.,by+.40,.5);
  vec3 h=rotZ(rotX(rotY(p-hc,uH.x),-uH.y),uH.z);
  float hb=length(h)-.78;
  if(hb>.12){
    res.x=min(res.x,hb);
  } else {
    vec3 hq=vec3(abs(h.x),h.y,h.z);
    vec2 hd=vec2(sdE(h,vec3(.42,.36,.38)),1.);
    hd=un(hd,vec2(sdE(h-vec3(0.,-.12,.3),vec3(.17,.12,.13)),2.),.08);
    hd=un(hd,vec2(length(h-vec3(0.,-.05,.405))-.04,3.),.02);
    hd=un(hd,vec2(sdC(hq,vec3(.2,.24,-.02),vec3(.3,.58,-.06),.15,.025),1.),.05);
    float ei=sdC(hq,vec3(.2,.25,.07),vec3(.28,.5,.03),.1,.012);
    if(ei<hd.x) hd=vec2(ei,3.);
    float ec=clamp(uH.w,0.,1.);
    float ed=sdE(hq-vec3(.17,.05,.325),vec3(.07,mix(.09,.012,ec),.05));
    if(ed<hd.x) hd=vec2(ed,4.);
    res=un(res,hd,.1);
  }

  res=un(res,leg(p,vec3(.17,by-.06,.32),foot(vec3(.15,.06,.62),vec3(.16,.06,.42),0.),.1),.08);
  res=un(res,leg(p,vec3(-.17,by-.06,.32),foot(vec3(-.15,.06,.62),vec3(-.16,.06,.42),3.14159),.1),.08);
  res=un(res,leg(p,vec3(.2,by-.06,-.5),foot(vec3(.27,.06,-.35),vec3(.2,.06,-.55),3.14159),.12),.08);
  res=un(res,leg(p,vec3(-.2,by-.06,-.5),foot(vec3(-.27,.06,-.35),vec3(-.2,.06,-.55),0.),.12),.08);

  float tb=length(p-vec3(0.,by+.5,-1.))-1.;
  if(tb>.12){
    res.x=min(res.x,tb);
  } else {
    float sw=uA.y;
    vec3 ta=vec3(0.,by+.04,-.78);
    vec3 tb1=vec3(sw*.1,by+.22,-1.02);
    vec3 tb2=vec3(sw*.3,by+.6,-1.02);
    vec3 tb3=vec3(sw*.62,by+.92,-.86);
    float td=min(sdC(p,ta,tb1,.085,.075),min(sdC(p,tb1,tb2,.075,.065),sdC(p,tb2,tb3,.065,.05)));
    res=un(res,vec2(td,1.),.05);
  }
  return res;
}

vec3 nor(vec3 p){
  vec2 e=vec2(.0025,-.0025);
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);
}
float cao(vec3 p,vec3 n){
  float o=0.;
  float s=1.;
  for(int i=1;i<=3;i++){
    float hh=.07*float(i);
    o+=(hh-map(p+n*hh).x)*s;
    s*=.65;
  }
  return clamp(1.-2.*o,0.,1.);
}
vec3 furCol(vec3 lp){
  vec3 c1=pow(uC1,vec3(2.2));
  vec3 c2=pow(uC2,vec3(2.2));
  vec3 c3=pow(uC3,vec3(2.2));
  if(uMode<.5){
    float s=sin(lp.y*18.+sin(lp.z*4.5)*1.3+sin(lp.x*7.)*.8);
    float m=smoothstep(.55,.85,s)*step(.14,lp.y);
    return mix(c1,c2,m*.9);
  } else if(uMode<1.5){
    float n=sin(lp.x*6.+lp.y*3.)*sin(lp.z*4.5-lp.y*2.)+.5*sin(lp.y*8.+lp.x*2.5+lp.z);
    vec3 c=mix(c1,c2,smoothstep(.2,.4,n));
    return mix(c,c3,smoothstep(-.3,-.5,n));
  }
  return c1;
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y*2.;
  vec3 ro=vec3(0.,1.65,6.2);
  vec3 ta=vec3(0.,.85,0.);
  vec3 ww=normalize(ta-ro);
  vec3 uu=normalize(cross(ww,vec3(0.,1.,0.)));
  vec3 vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+2.6*ww);
  vec3 s1=pow(uS1,vec3(2.2));
  vec3 s2=pow(uS2,vec3(2.2));
  vec3 fl=pow(uF,vec3(2.2));
  vec3 col=mix(s2,s1,clamp(rd.y*3.+.2,0.,1.));

  if(rd.y<-.001){
    float tf=-ro.y/rd.y;
    vec3 fp=ro+rd*tf;
    float ck=mod(floor(fp.x*1.1)+floor(fp.z*1.1),2.);
    vec3 fc=fl*(.93+.07*ck);
    float sh=smoothstep(1.,.15,length(vec2((fp.x-uP.x)/1.1,(fp.z+.05)/.8)))/(1.+uP.y*2.5);
    float sb=0.;
    if(uB.z>.5) sb=smoothstep(1.,.2,length(vec2(fp.x-uB.x,fp.z-uB.w)/.38));
    fc*=1.-.42*max(sh,sb);
    col=mix(s2,fc,exp(-max(tf-10.,0.)*.12));
  }

  float tc=1e5;
  float idc=-1.;
  vec3 oc=ro-vec3(uP.x,.95+uP.y,0.);
  float bq=dot(oc,rd);
  float cq=dot(oc,oc)-3.6;
  float hh=bq*bq-cq;
  if(hh>0.){
    float sq=sqrt(hh);
    float t=max(-bq-sq,0.);
    float t1=-bq+sq;
    for(int i=0;i<56;i++){
      vec2 m=map(ro+rd*t);
      if(m.x<.0015){tc=t;idc=m.y;break;}
      t+=m.x*.85;
      if(t>t1) break;
    }
  }

  float tb=1e5;
  if(uB.z>.5){
    vec3 ob=ro-vec3(uB.x,.3,uB.w);
    float b2=dot(ob,rd);
    float c2=dot(ob,ob)-.09;
    float h2=b2*b2-c2;
    if(h2>0.) tb=-b2-sqrt(h2);
    if(tb<0.) tb=1e5;
  }

  if(tc<tb && tc<1e4){
    vec3 p=ro+rd*tc;
    vec3 n=nor(p);
    vec3 lp=rotY(p-vec3(uP.x,uP.y,0.),uP.z);
    vec3 bc=furCol(lp);
    if(idc>1.5 && idc<2.5) bc=mix(pow(uC1,vec3(2.2)),vec3(.93,.85,.76),uBelly);
    else if(idc>2.5 && idc<3.5) bc=vec3(.9,.48,.55);
    else if(idc>3.5) bc=vec3(.02,.02,.03);
    float ao=cao(p,n);
    float dif=clamp((dot(n,L)+.3)/1.3,0.,1.);
    vec3 amb=mix(vec3(.16,.13,.12),s1*.8,.5+.5*n.y);
    float fre=pow(1.-clamp(dot(n,-rd),0.,1.),3.);
    col=bc*(dif*vec3(1.1,1.02,.92)*ao+amb*ao*.9)+fre*s1*.3*ao;
    if(idc>3.5){
      float sp=pow(clamp(dot(reflect(-L,n),-rd),0.,1.),30.);
      col+=vec3(sp);
    }
  } else if(tb<1e4){
    vec3 p=ro+rd*tb;
    vec3 bp=p-vec3(uB.x,.3,uB.w);
    vec3 n=normalize(bp);
    vec3 q=rotZ(bp,-uB.y);
    float s=sin(dot(q,vec3(26.,19.,23.)));
    vec3 bc=mix(vec3(.8,.12,.25),vec3(.95,.55,.65),smoothstep(-.2,.2,s));
    float dif=clamp((dot(n,L)+.3)/1.3,0.,1.);
    float fre=pow(1.-clamp(dot(n,-rd),0.,1.),3.);
    col=bc*(dif*vec3(1.1,1.02,.92)+vec3(.16,.14,.14))+fre*s1*.25;
  }

  col=col/(1.+col*.12);
  col=pow(col,vec3(.4545));
  gl_FragColor=vec4(col,1.);
}
`;

  var PRESETS = [
    { c1: [.96, .63, .29], c2: [.78, .42, .10], c3: [0, 0, 0], m: 0, b: .8, css: '#f5a14b' },
    { c1: [.13, .13, .15], c2: [.13, .13, .15], c3: [0, 0, 0], m: 2, b: .85, css: '#26262a' },
    { c1: [.96, .95, .93], c2: [.96, .95, .93], c3: [0, 0, 0], m: 2, b: 1, css: '#f4f2ee' },
    { c1: [.55, .58, .64], c2: [.38, .40, .46], c3: [0, 0, 0], m: 0, b: .75, css: '#8c949f' },
    { c1: [.96, .95, .93], c2: [.93, .58, .22], c3: [.14, .13, .15], m: 1, b: 1, css: 'conic-gradient(#f4f2ee 0 33%,#ee9438 0 66%,#252428 0)' }
  ];
  var NAMES = ['Oranye', 'Hitam', 'Putih', 'Abu-abu', 'Belang tiga'];
  var PH = ['Meong~', 'Purr purr...', 'Mau ikan dong...', 'Sudah minum air belum?', 'Istirahat sebentar yuk', 'Semangat nulisnya!', 'Ketik terus, aku jagain', 'Prrrt?'];
  var UN = ['uRes', 'uP', 'uA', 'uH', 'uB', 'uC1', 'uC2', 'uC3', 'uMode', 'uBelly', 'uS1', 'uS2', 'uF'];

  var gl = null, cv = null, U = {}, raf = 0, lastDraw = 0, ema = 33, emaT = 0, scale = 0.5;
  var S = { mode: 'sit', auto: true, ball: false, dirv: 1, side: -1, col: 0 };
  var A = { x: 0, yaw: .45, stand: 0, wa: 0, step: 0, look: 0, pitch: 0, roll: 0, eyes: 0, tail: 0, lift: 0, breath: 0 };
  var B = { x: 1, v: 0, rot: 0 };
  var P = { ph: 'hide', t: 1, slide: 0 };
  var jt = -1, kicked = true, kdir = 1, blinkT = 0, nextBlink = 2, cd = 1, tm = 0, bt = 0, typedAt = 0, typedLogged = false, zt = 0;
  var dark = false;

  function el(id) { return document.getElementById(id); }
  function ease(v, t, r, dt) { return v + (t - v) * (1 - Math.exp(-r * dt)); }
  function angEase(v, t, r, dt) { var d = Math.atan2(Math.sin(t - v), Math.cos(t - v)); return v + d * (1 - Math.exp(-r * dt)); }
  function fail(m) { var e = el('err'); e.textContent = m; e.style.display = 'block'; console.log('KUC2', m); }
  function aspect() { return cv.clientWidth / Math.max(1, cv.clientHeight); }
  function halfW() { return aspect() * 2.38; }
  function lim() { return Math.max(.35, halfW() - .95); }

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      fail('Shader error: ' + String(gl.getShaderInfoLog(s)).substring(0, 300));
      return null;
    }
    return s;
  }
  function initGL() {
    cv = el('gl');
    gl = cv.getContext('webgl', { antialias: false, alpha: false }) || cv.getContext('experimental-webgl');
    if (!gl) { fail('WebGL tidak tersedia'); return false; }
    var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs);
    gl.attachShader(pr, fs);
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { fail('Link error: ' + String(gl.getProgramInfoLog(pr)).substring(0, 200)); return false; }
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (var i = 0; i < UN.length; i++) U[UN[i]] = gl.getUniformLocation(pr, UN[i]);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail('Konteks WebGL hilang, tutup dan buka panel lagi'); });
    return true;
  }

  function say(t) {
    var b = el('bub');
    b.textContent = t;
    b.classList.add('show');
    clearTimeout(bt);
    bt = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }
  function puff(ch, n, color) {
    var stg = el('stage');
    var pct = 50 + (A.x / halfW()) * 50;
    for (var i = 0; i < n; i++) {
      (function (k) {
        var h = document.createElement('span');
        h.className = 'ht';
        h.textContent = ch;
        h.style.color = color;
        h.style.left = Math.max(5, Math.min(90, pct - 5 + Math.random() * 10)) + '%';
        h.style.animationDelay = (k * 0.15) + 's';
        stg.appendChild(h);
        setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1700);
      })(i);
    }
  }

  function setMode(s) {
    S.mode = s;
    S.auto = (s !== 'peek');
    if (s === 'walk') S.dirv = A.x > 0 ? -1 : 1;
    if (s === 'peek') { P.ph = 'hide'; P.t = .4; P.slide = 0; S.side = Math.random() < .5 ? -1 : 1; }
    var b = document.querySelectorAll('#ctl button');
    for (var i = 0; i < b.length; i++) b[i].classList.toggle('on', b[i].getAttribute('data-s') === s);
    clearTimeout(tm);
    tm = setTimeout(next, 4000 + Math.random() * 4000);
  }
  function next() {
    if (S.auto && !S.ball) {
      var r = Math.random(), s = r < .4 ? 'walk' : (r < .7 ? 'sit' : 'sleep');
      if (s === S.mode) s = S.mode === 'sit' ? 'walk' : 'sit';
      setMode(s);
    } else {
      clearTimeout(tm);
      tm = setTimeout(next, 4000 + Math.random() * 4000);
    }
  }
  function setBall(on) {
    S.ball = on;
    el('ball').classList.toggle('on', on);
    if (on) {
      if (S.mode === 'sleep' || S.mode === 'peek') setMode('sit');
      B.x = A.x > 0 ? -lim() : lim();
      B.v = 0;
      say('Bola benang!');
    }
  }
  function setColor(i) {
    S.col = i;
    var s = document.querySelectorAll('.sw');
    for (var k = 0; k < s.length; k++) s[k].classList.toggle('on', k === i);
    try { localStorage.setItem('kucing_col', String(i)); } catch (e) { }
  }
  function jump(kick) {
    if (jt >= 0) return;
    jt = 0;
    kicked = !kick;
  }
  function poke() {
    if (S.mode === 'sleep') { setMode('sit'); say('Hoaam... ngantuk...'); }
    else say(PH[Math.floor(Math.random() * PH.length)]);
    jump(false);
    puff('\u2665', 3, '#e8546c');
  }

  function update(dt, time) {
    var L = lim();
    var T = { yaw: A.yaw, stand: 0, wa: 0, look: 0, pitch: 0, roll: 0, eyes: 0, amp: 1 };
    var m = S.mode;
    var chasing = S.ball && m !== 'sleep' && m !== 'peek';

    // bola benang
    if (S.ball) {
      B.x += B.v * dt;
      B.v *= Math.exp(-.7 * dt);
      var bl = L + .4;
      if (B.x > bl) { B.x = bl; B.v = -Math.abs(B.v) * .7; }
      if (B.x < -bl) { B.x = -bl; B.v = Math.abs(B.v) * .7; }
      B.rot += B.v * dt / .3;
    }

    if (chasing) {
      var dx = B.x - A.x, ad = Math.abs(dx);
      kdir = dx > 0 ? 1 : -1;
      if (ad > .75 && jt < 0) {
        A.x += kdir * 1.3 * dt;
        T.stand = 1; T.wa = 1; T.yaw = kdir * Math.PI / 2;
      } else {
        T.stand = 1; T.wa = 0; T.yaw = kdir * 1.2; T.look = -kdir * .15;
        cd -= dt;
        if (cd <= 0 && jt < 0) { jump(true); cd = 1.3; }
      }
    } else if (m === 'walk') {
      A.x += S.dirv * .6 * dt;
      if (A.x > L) { A.x = L; S.dirv = -1; }
      if (A.x < -L) { A.x = -L; S.dirv = 1; }
      T.stand = 1; T.wa = 1; T.yaw = S.dirv * Math.PI / 2;
    } else if (m === 'sleep') {
      T.stand = 0; T.yaw = .55; T.pitch = .6; T.roll = .22; T.eyes = 1; T.amp = 1.8;
      zt -= dt;
      if (zt <= 0) { zt = 1.8; puff('z', 1, '#7d8794'); }
    } else if (m === 'peek') {
      var typing = (performance.now() - typedAt) < 2500;
      P.t -= dt;
      var tgt = 0;
      if (P.ph === 'hide') {
        if (P.t <= 0 || typing) { P.ph = 'in'; P.t = .9; S.side = Math.random() < .5 ? -1 : 1; }
      } else if (P.ph === 'in') {
        tgt = 1;
        if (P.t <= 0) { P.ph = 'look'; P.t = 2.5 + Math.random() * 2; }
      } else if (P.ph === 'look') {
        tgt = 1;
        if (P.t <= 0 && !typing) { P.ph = 'out'; P.t = .8; }
      } else {
        if (P.t <= 0) { P.ph = 'hide'; P.t = 2 + Math.random() * 3; }
      }
      P.slide = ease(P.slide, tgt, 5, dt);
      T.stand = 1; T.wa = 0;
      A.yaw = S.side < 0 ? Math.PI / 2 : -Math.PI / 2;
      T.yaw = A.yaw;
      A.x = S.side * (halfW() + .25 - P.slide * .95);
      T.look = S.side * (.8 + .25 * Math.sin(time * 1.7));
      T.pitch = -.08;
    } else {
      T.stand = 0; T.yaw = .45; T.look = Math.sin(time * .6) * .25;
    }
    if (m !== 'peek') A.x = Math.max(-L, Math.min(L, A.x));

    A.stand = ease(A.stand, T.stand, 6, dt);
    A.wa = ease(A.wa, T.wa, 8, dt);
    A.yaw = angEase(A.yaw, T.yaw, 7, dt);
    A.look = ease(A.look, T.look, 6, dt);
    A.pitch = ease(A.pitch, T.pitch, 4, dt);
    A.roll = ease(A.roll, T.roll, 4, dt);
    A.eyes = ease(A.eyes, T.eyes, 8, dt);
    A.step += dt * 7 * A.wa;
    A.breath = Math.sin(time * (m === 'sleep' ? 1.6 : 2.4)) * T.amp;
    A.tail = Math.sin(time * (A.wa > .5 ? 5 : 2)) * (m === 'sleep' ? .2 : .85);

    // lompat
    var lift = 0;
    if (jt >= 0) {
      jt += dt;
      var u = jt / .55;
      if (!kicked && u > .4) { kicked = true; B.v = kdir * (2.4 + Math.random() * 1.4); say('Hap!'); }
      if (u >= 1) jt = -1; else lift = Math.sin(u * Math.PI) * .75;
    }
    A.lift = lift + A.wa * Math.abs(Math.sin(A.step)) * .02;

    // kedip
    nextBlink -= dt;
    if (nextBlink <= 0) { blinkT = .14; nextBlink = 2 + Math.random() * 3; }
    var bl2 = 0;
    if (blinkT > 0) { bl2 = Math.sin(blinkT / .14 * Math.PI); blinkT -= dt; }
    A.eyesOut = Math.max(A.eyes, bl2);
  }

  function resize() {
    var w = Math.max(8, Math.round(cv.clientWidth * scale));
    var h = Math.max(8, Math.round(cv.clientHeight * scale));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function draw() {
    resize();
    var p = PRESETS[S.col];
    var s1 = dark ? [.15, .20, .30] : [.78, .89, .98];
    var s2 = dark ? [.22, .28, .40] : [.93, .97, 1];
    var f = dark ? [.28, .24, .20] : [.91, .85, .74];
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.uRes, cv.width, cv.height);
    gl.uniform4f(U.uP, A.x, A.lift, A.yaw, A.stand);
    gl.uniform4f(U.uA, A.breath, A.tail, A.step, A.wa);
    gl.uniform4f(U.uH, A.look, A.pitch, A.roll, A.eyesOut);
    gl.uniform4f(U.uB, B.x, B.rot, S.ball ? 1 : 0, .45);
    gl.uniform3f(U.uC1, p.c1[0], p.c1[1], p.c1[2]);
    gl.uniform3f(U.uC2, p.c2[0], p.c2[1], p.c2[2]);
    gl.uniform3f(U.uC3, p.c3[0], p.c3[1], p.c3[2]);
    gl.uniform1f(U.uMode, p.m);
    gl.uniform1f(U.uBelly, p.b);
    gl.uniform3f(U.uS1, s1[0], s1[1], s1[2]);
    gl.uniform3f(U.uS2, s2[0], s2[1], s2[2]);
    gl.uniform3f(U.uF, f[0], f[1], f[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (ts - lastDraw < 30) return;
    var iv = ts - lastDraw;
    var dt = Math.min(.1, iv / 1000);
    lastDraw = ts;
    ema = ema * .9 + Math.min(iv, 200) * .1;
    emaT += iv;
    if (emaT > 1500) {
      emaT = 0;
      if (ema > 45 && scale > .26) { scale = Math.max(.25, scale * .8); console.log('KUC2 skala', scale.toFixed(2)); }
    }
    update(dt, ts / 1000);
    draw();
  }

  function theme(t) {
    dark = !!(t && t.type === 'dark');
    document.documentElement.classList.toggle('dk', dark);
  }
  window.Asc.plugin.onThemeChanged = theme;
  window.Asc.plugin.event_onTargetPositionChanged = function () {
    typedAt = performance.now();
    if (!typedLogged) { typedLogged = true; console.log('KUC2 typing event ok'); }
  };
  window.Asc.plugin.init = function () {
    if (window.Asc.plugin.theme) theme(window.Asc.plugin.theme);
    var sw = el('sw');
    for (var i = 0; i < PRESETS.length; i++) {
      (function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sw';
        b.title = NAMES[k];
        b.style.background = PRESETS[k].css;
        b.onclick = function () { setColor(k); };
        sw.appendChild(b);
      })(i);
    }
    var sv = 0;
    try { sv = parseInt(localStorage.getItem('kucing_col') || '0', 10) || 0; } catch (e) { }
    if (sv < 0 || sv >= PRESETS.length) sv = 0;
    setColor(sv);
    var b = document.querySelectorAll('#ctl button');
    for (var j = 0; j < b.length; j++) b[j].onclick = function () { setMode(this.getAttribute('data-s')); };
    el('ball').onclick = function () { setBall(!S.ball); };
    if (!initGL()) return;
    el('gl').addEventListener('pointerdown', function (e) {
      var r = cv.getBoundingClientRect();
      var wx = ((e.clientX - r.left) / r.width * 2 - 1) * halfW();
      if (S.ball && Math.abs(wx - B.x) < .5 && Math.abs(wx - B.x) < Math.abs(wx - A.x)) {
        B.v = (wx < B.x ? 1 : -1) * 3;
        say('Lempar!');
        return;
      }
      if (S.mode === 'peek') {
        if (P.ph === 'in' || P.ph === 'look') { P.ph = 'out'; P.t = .8; say('Eh ketahuan!'); }
        return;
      }
      poke();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancelAnimationFrame(raf);
      else { lastDraw = 0; raf = requestAnimationFrame(loop); }
    });
    setMode('sit');
    raf = requestAnimationFrame(loop);
    console.log('KUC2 init');
  };
  window.Asc.plugin.button = function () {};
})(window);

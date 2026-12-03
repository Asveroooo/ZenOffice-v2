// KUC1
(function (window) {
  var PH = ['Meong~', 'Purr purr...', 'Mau ikan dong...', 'Sudah minum air belum?', 'Istirahat sebentar yuk', 'Semangat nulisnya!', 'Ketik terus, aku jagain', 'Prrrt?'];
  var st = 'sit', x = 0, dir = 1, last = 0, raf = 0, tm = 0, bt = 0;
  function el(id) { return document.getElementById(id); }
  function setState(s) {
    st = s;
    el('cat').setAttribute('class', 'cat ' + s);
    var b = document.querySelectorAll('#ctl button');
    for (var i = 0; i < b.length; i++) b[i].classList.toggle('on', b[i].getAttribute('data-s') === s);
    if (s === 'walk') dir = Math.random() < 0.5 ? -1 : 1;
    clearTimeout(tm);
    tm = setTimeout(next, 4000 + Math.random() * 4000);
  }
  function next() {
    var r = Math.random(), s = r < 0.4 ? 'walk' : (r < 0.7 ? 'sit' : 'sleep');
    if (s === st) s = st === 'sit' ? 'walk' : 'sit';
    setState(s);
  }
  function say(t) {
    var b = el('bub');
    b.textContent = t;
    b.classList.add('show');
    clearTimeout(bt);
    bt = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }
  function hearts(n) {
    var stg = el('stage');
    for (var i = 0; i < n; i++) {
      (function (k) {
        var h = document.createElement('span');
        h.className = 'ht';
        h.textContent = '\u2665';
        h.style.left = (35 + Math.random() * 30) + '%';
        h.style.animationDelay = (k * 0.15) + 's';
        stg.appendChild(h);
        setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1600);
      })(i);
    }
  }
  function poke() {
    var j = el('jump');
    j.classList.remove('on');
    void j.getBoundingClientRect();
    j.classList.add('on');
    if (st === 'sleep') { setState('sit'); say('Hoaam... ngantuk...'); }
    else say(PH[Math.floor(Math.random() * PH.length)]);
    hearts(3);
  }
  function loop(t) {
    var dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    if (st === 'walk') {
      x += dir * 34 * dt;
      if (x > 70) { x = 70; dir = -1; }
      else if (x < -70) { x = -70; dir = 1; }
      el('walker').setAttribute('transform', 'translate(' + x.toFixed(1) + ' 0)');
      el('flip').style.transform = 'scaleX(' + dir + ')';
    }
    raf = requestAnimationFrame(loop);
  }
  function theme(t) { document.documentElement.classList.toggle('dk', !!(t && t.type === 'dark')); }
  window.Asc.plugin.onThemeChanged = theme;
  window.Asc.plugin.init = function () {
    if (window.Asc.plugin.theme) theme(window.Asc.plugin.theme);
    var b = document.querySelectorAll('#ctl button');
    for (var i = 0; i < b.length; i++) b[i].onclick = function () { setState(this.getAttribute('data-s')); };
    el('cat').onclick = poke;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(raf); last = 0; }
      else { last = 0; raf = requestAnimationFrame(loop); }
    });
    setState('sit');
    raf = requestAnimationFrame(loop);
    console.log('KUC1 init');
  };
  window.Asc.plugin.button = function () {};
})(window);

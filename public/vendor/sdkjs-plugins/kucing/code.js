// KUC4
(function (window) {
  window.Asc.plugin.onThemeChanged = function (t) { document.body.classList.toggle('dk', !!t && t.type === 'dark'); };
  window.Asc.plugin.init = function () {
    if (window.Asc.plugin.theme) window.Asc.plugin.onThemeChanged(window.Asc.plugin.theme);
    var c = document.getElementById('c');
    c.onclick = function () {
      c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop');
      var h = document.createElement('span');
      h.className = 'h'; h.textContent = '\u2665';
      h.style.left = (35 + Math.random() * 30) + '%';
      document.body.appendChild(h);
      setTimeout(function () { h.remove(); }, 1300);
    };
  };
  window.Asc.plugin.button = function () {};
})(window);

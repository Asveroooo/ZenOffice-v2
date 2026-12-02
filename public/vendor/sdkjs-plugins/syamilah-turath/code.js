// SYT3
(function (window) {
  var API = 'https://api.turath.io/';
  var cache = {}, names = {};
  var S = { bid: 0, info: null, pg: 1, meta: null, text: '' };
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function msg(t) { stopTick(); el('msg').textContent = t || ''; }
  function http() {
    var list = [];
    try { list.push(window.top); } catch (e) { }
    var w = window;
    for (var i = 0; i < 6 && w; i++) {
      list.push(w);
      try { if (w === w.parent) break; w = w.parent; } catch (e2) { break; }
    }
    for (var j = 0; j < list.length; j++) {
      try {
        var c = list[j].Capacitor;
        if (c && c.Plugins && c.Plugins.CapacitorHttp) return c.Plugins.CapacitorHttp;
      } catch (e3) { }
    }
    return null;
  }
  var TK = null;
  function stopTick() { if (TK) { clearInterval(TK); TK = null; } }
  function tick(t) {
    stopTick();
    var s0 = Date.now();
    el('msg').textContent = t + '...';
    TK = setInterval(function () {
      el('msg').textContent = t + '... ' + Math.round((Date.now() - s0) / 1000) + ' dtk';
    }, 1000);
  }
  function wait(p, ms) {
    return new Promise(function (ok, no) {
      var t = setTimeout(function () { no(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); });
    });
  }
  function once(path) {
    var h = http(), p;
    if (h) {
      p = h.request({ url: API + path, method: 'GET', connectTimeout: 8000, readTimeout: 18000 }).then(function (r) {
        if (!r || r.status < 200 || r.status >= 300) throw new Error('http ' + (r && r.status));
        return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
      });
    } else {
      p = fetch(API + path).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      });
    }
    var t0 = Date.now();
    return wait(p, 20000).then(function (d) {
      console.log('SYT3 ok', path.substring(0, 30), Date.now() - t0, 'ms');
      return d;
    }, function (e) {
      console.log('SYT3 err', e.message, Date.now() - t0, 'ms');
      throw e;
    });
  }
  function get(path) {
    if (cache[path]) return Promise.resolve(cache[path]);
    return once(path).catch(function () { return once(path); }).then(function (d) { cache[path] = d; return d; });
  }
  function pm(m) {
    if (m && typeof m === 'object') return m;
    try { return JSON.parse(m); } catch (e) { return {}; }
  }
  function clean(html) {
    var s = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d)>/gi, '\n');
    var d = new DOMParser().parseFromString(s, 'text/html');
    return (d.body.textContent || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join('\n');
  }
  function hl(s) {
    return esc(s).replace(/&lt;em&gt;/g, '<mark>').replace(/&lt;\/em&gt;/g, '</mark>').replace(/&lt;[^&]*?&gt;/g, '');
  }
  function bookName(id) {
    if (names[id]) return Promise.resolve(names[id]);
    return get('book?id=' + id).then(function (d) { names[id] = (d.meta && d.meta.name) || ('#' + id); return names[id]; });
  }
  function search() {
    var q = el('q').value.trim();
    if (!q) return;
    tick('Mencari');
    el('view').style.display = 'none';
    el('res').style.display = 'block';
    get('search?q=' + encodeURIComponent(q)).then(function (d) {
      var rows = (d.data || []).slice(0, 10);
      var box = el('res');
      box.innerHTML = '';
      rows.forEach(function (r) {
        var m = pm(r.meta), hd = (m.headings && m.headings[0]) || '';
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'it';
        b.innerHTML = '<span class="rb" data-b="' + r.book_id + '">#' + r.book_id + '</span><span class="rh">' + esc(hd) + '</span><span class="rs">' + hl(r.snip || r.text || '') + '</span>';
        b.onclick = function () { openBook(r.book_id, m.page_id || null); };
        box.appendChild(b);
        bookName(r.book_id).then(function (n) { b.querySelector('.rb').textContent = n; }).catch(function () { });
      });
      msg(rows.length ? ('Menampilkan ' + rows.length + ' dari ' + d.count + ' hasil') : 'Tidak ada hasil');
    }).catch(function (e) { msg('Error: ' + (e.message === 'timeout' ? 'server lama merespons, coba lagi' : e.message)); });
  }
  function openBook(id, pg) {
    tick('Membuka kitab');
    get('book?id=' + id + '&include=indexes').then(function (d) {
      S.bid = id;
      S.info = d;
      var hs = (d.indexes && d.indexes.headings) || [];
      var sel = el('toc');
      sel.innerHTML = '';
      hs.forEach(function (h) {
        var o = document.createElement('option');
        o.value = h.page;
        o.textContent = new Array(Math.max(0, (h.level || 1) - 1) + 1).join('\u00a0\u00a0') + h.title;
        sel.appendChild(o);
      });
      el('res').style.display = 'none';
      el('view').style.display = 'flex';
      el('view').style.flexDirection = 'column';
      loadPage(pg || (hs[0] && hs[0].page) || 1);
    }).catch(function (e) { msg('Error: ' + (e.message === 'timeout' ? 'server lama merespons, coba lagi' : e.message)); });
  }
  function loadPage(pg) {
    tick('Memuat halaman');
    get('page?book_id=' + S.bid + '&pg=' + pg).then(function (d) {
      var m = pm(d.meta);
      S.pg = pg;
      S.meta = m;
      S.text = clean(d.text);
      el('ptxt').textContent = S.text;
      el('ptxt').scrollTop = 0;
      el('view').scrollTop = 0;
      el('phead').textContent = (m.book_name || '') + ' | ' + (m.author_name || '') + ' | juz ' + (m.vol || '-') + ' hlm. ' + (m.page || '-');
      msg('');
    }).catch(function (e) { msg('Error: ' + (e.message === 'timeout' ? 'server lama merespons, coba lagi' : e.message)); });
  }
  function chosen() {
    var s = '';
    try { s = String(window.getSelection().toString() || '').trim(); } catch (e) { }
    return s || S.text;
  }
  function insert() {
    var t = chosen();
    if (!t) { msg('Belum ada teks'); return; }
    var h = t.split('\n').map(function (l) {
      return '<p dir="rtl" style="text-align:right;direction:rtl">' + esc(l) + '</p>';
    }).join('');
    window.Asc.plugin.executeMethod('PasteHtml', [h]);
  }
  function footnote() {
    var m = S.meta || {};
    var txt = (m.author_name || '') + ', ' + (m.book_name || '') + ', juz ' + (m.vol || '-') + ', hlm. ' + (m.page || '-') + '.';
    window.Asc.scope = { text: txt };
    window.Asc.plugin.callCommand(function () {
      try {
        var fn = Api.GetDocument().AddFootnote();
        if (!fn) return false;
        fn.AddText(Asc.scope.text);
        fn.MoveCursorToNoteReference(false);
        return true;
      } catch (e) { return false; }
    }, false, true, function (ok) { msg(ok ? '' : 'Footnote gagal'); });
  }
  function theme(t) { document.documentElement.classList.toggle('dk', !!(t && t.type === 'dark')); }
  window.Asc.plugin.onThemeChanged = theme;
  window.Asc.plugin.init = function () {
    if (window.Asc.plugin.theme) theme(window.Asc.plugin.theme);
    el('go').onclick = search;
    el('q').onkeydown = function (e) { if (e.key === 'Enter') search(); };
    el('back').onclick = function () { el('view').style.display = 'none'; el('res').style.display = 'block'; };
    el('toc').onchange = function () { loadPage(parseInt(el('toc').value, 10)); };
    el('prev').onclick = function () { if (S.pg > 1) loadPage(S.pg - 1); };
    el('next').onclick = function () { loadPage(S.pg + 1); };
    el('ins').onclick = insert;
    el('fn').onclick = footnote;
    if (!http()) msg('Peringatan: HTTP native tidak ditemukan, memakai fetch (mungkin diblokir CORS)');
    console.log('SYT3 init', !!http());
  };
  window.Asc.plugin.button = function () {};
})(window);

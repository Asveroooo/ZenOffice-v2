// SHM1
(function (window) {
  var BASE = 'https://shamela.ws/';
  var UA = 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
  var ST = { tab: 1, bk: "", title: "", author: "", pid: "", pnum: "", prev: "", next: "", ref: "", t: "", more: null };
  var chain = Promise.resolve(), lastT = 0, GAP = 800, TK = null, SN = 0;
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function norm(s) { return String(s || "").replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, "").replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
  function stopTick() { if (TK) { clearInterval(TK); TK = null; } }
  function msg(t) { stopTick(); el('msg').textContent = t || ""; }
  function tick(t) {
    stopTick();
    var s0 = Date.now();
    el('msg').textContent = t + '...';
    TK = setInterval(function () { el('msg').textContent = t + '... ' + Math.round((Date.now() - s0) / 1000) + ' dtk'; }, 1000);
  }
  function errtxt(e) {
    var m = String((e && e.message) || e);
    if (m === 'timeout') return 'Error: server lama merespons, coba lagi';
    return 'Error: ' + m;
  }
  function plain(h) {
    var s = String(h || "").replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li)>/gi, '\n');
    var d = new DOMParser().parseFromString(s, 'text/html');
    return (d.body.textContent || "").split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join('\n');
  }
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
  function wait(p, ms) {
    return new Promise(function (ok, no) {
      var t = setTimeout(function () { no(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); });
    });
  }
  var FORM = 'application/x-www-form-urlencoded; charset=UTF-8';
  function rreq(m, u, body) {
    var h = http(), p, hd = { 'X-Requested-With': 'XMLHttpRequest' };
    if (body) hd['Content-Type'] = FORM;
    if (h) {
      hd['User-Agent'] = UA;
      p = h.request({ url: u, method: m, headers: hd, data: body || undefined, responseType: 'text', connectTimeout: 10000, readTimeout: 40000 }).then(function (r) {
        if (!r || r.status < 200 || r.status >= 300) throw new Error('http ' + (r && r.status));
        return typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
      });
    } else {
      p = fetch(u, { method: m, headers: hd, body: body || undefined }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); });
    }
    return wait(p, 60000);
  }
  function enc(o) {
    var p = [];
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (v === undefined || v === null || v === "") return;
      if (Array.isArray(v)) v.forEach(function (x) { p.push(encodeURIComponent(k + '[]') + '=' + encodeURIComponent(x)); });
      else p.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    });
    return p.join('&');
  }
  function srv(m, path, body) {
    var run = function () {
      var w = Math.max(0, lastT + GAP - Date.now());
      return new Promise(function (ok) { setTimeout(ok, w); }).then(function () {
        lastT = Date.now();
        var t0 = Date.now();
        return rreq(m, BASE + path, body).then(function (t) { console.log('SHM1 ok', m, path.slice(0, 60), Date.now() - t0, 'ms', t.length); return t; }, function (e) { console.log('SHM1 err', m, path.slice(0, 60), e.message); throw e; });
      });
    };
    var q = chain.then(run, run);
    chain = q.then(function () { }, function () { });
    return q;
  }
  function put(box, cls, txt) {
    var d = document.createElement('div');
    d.className = cls;
    d.textContent = txt;
    box.appendChild(d);
    return d;
  }
  function hl(node, txt, q) {
    txt = String(txt || ""); node.textContent = "";
    var T = norm(q).split(' ').filter(function (x) { return x; });
    var DI = /[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/;
    if (!T.length) { node.textContent = txt; return 0; }
    var n = "", mp = [], mk = [], i, j, c, p, s, e, cnt = 0, t, m;
    for (i = 0; i < txt.length; i++) {
      c = txt.charAt(i);
      if (DI.test(c)) continue;
      n += c.replace(/[أإآٱ]/, 'ا').replace('ى', 'ي').replace('ة', 'ه');
      mp.push(i);
    }
    for (j = 0; j < T.length; j++) {
      t = T[j]; p = n.indexOf(t);
      while (p >= 0) {
        s = mp[p]; e = mp[p + t.length - 1] + 1;
        while (e < txt.length && DI.test(txt.charAt(e))) e++;
        for (i = s; i < e; i++) mk[i] = 1;
        cnt++;
        p = n.indexOf(t, p + t.length);
      }
    }
    if (!cnt) { node.textContent = txt; return 0; }
    i = 0;
    while (i < txt.length) {
      s = i; c = mk[i] ? 1 : 0;
      while (i < txt.length && (mk[i] ? 1 : 0) === c) i++;
      if (c) { m = document.createElement('mark'); m.textContent = txt.slice(s, i); node.appendChild(m); }
      else node.appendChild(document.createTextNode(txt.slice(s, i)));
    }
    return cnt;
  }
  function applyHL() {
    var q = el('hf').value, a = el('out').querySelectorAll('.nt'), i, c = 0;
    for (i = 0; i < a.length; i++) c += hl(a[i], a[i].textContent, q);
    return c;
  }
  function parseRes(h) {
    var d = new DOMParser().parseFromString(h, 'text/html'), items = [], more = null;
    d.querySelectorAll('article.srch-result').forEach(function (a) {
      var lk = a.querySelector('.srch-result-title a'), m = lk && (lk.getAttribute('href') || "").match(/book\/(\d+)\/(\d+)/);
      if (!m) return;
      var t = a.querySelector('.text-primaryy'), au = lk.querySelector('.text-gray'), rf = a.querySelector('.srch-page-ref'), sn = a.querySelector('.srch-snippet-text');
      items.push({
        bk: m[1], pid: m[2],
        t: t ? t.textContent.trim() : "",
        a: au ? au.textContent.trim().replace(/^\[|\]$/g, "") : "",
        r: rf ? rf.textContent.trim().replace(/^\(|\)$/g, "") : "",
        sn: sn
      });
    });
    var mb = d.querySelector('#bu_srch_more');
    if (mb) {
      var sp = function (k) { return String(mb.getAttribute('data-' + k) || "").split(',').filter(function (x) { return x && x !== 'null' && x !== 'undefined'; }); };
      more = { term: mb.getAttribute('data-term') || "", page: mb.getAttribute('data-page'), aqsam: sp('aqsam'), decades: sp('decades'), authors: sp('authors'), books: sp('books') };
    }
    return { items: items, more: more };
  }
  function addCard(box, x, term) {
    var d = document.createElement('div');
    d.className = 'hit';
    put(d, 'rt', x.t);
    put(d, 'r', (x.a ? x.a : "") + (x.r ? (x.a ? ' | ' : "") + x.r : ""));
    var s = put(d, 't', "");
    if (x.sn) {
      x.sn.childNodes.forEach(function (n) {
        if (n.nodeType === 1 && n.tagName === 'EM') {
          var m = document.createElement('mark');
          m.textContent = n.textContent;
          s.appendChild(m);
        } else s.appendChild(document.createTextNode(n.textContent));
      });
    }
    d.onclick = function () { openPage(x.bk, x.pid, { t: x.t, a: x.a, r: x.r, term: term }); };
    box.appendChild(d);
  }
  function doFind(more) {
    var o, my;
    if (more && ST.more) {
      o = { term: ST.more.term, page: ST.more.page };
      ['aqsam', 'decades', 'authors', 'books'].forEach(function (k) { if (ST.more[k] && ST.more[k].length) o[k] = ST.more[k]; });
    } else {
      var term = el('sq').value.trim(), b = el('sb').value.trim();
      if (term.length < 2) { msg('Kata terlalu pendek'); return; }
      o = { term: term };
      if (b) o.books = [b];
    }
    my = ++SN;
    tick('Mencari');
    srv('POST', 'ajax/search', enc(o)).then(function (h) {
      if (my !== SN) return;
      var r = parseRes(h), box = el('out'), old, i;
      if (!more) { box.innerHTML = ""; put(box, 'hd', 'Cari: ' + o.term + (o.books ? ' | kitab ' + o.books[0] : "")); }
      else { old = el('mrb'); if (old) old.remove(); }
      for (i = 0; i < r.items.length; i++) addCard(box, r.items[i], o.term);
      ST.more = r.more;
      if (r.more) {
        var b2 = document.createElement('button');
        b2.type = 'button'; b2.id = 'mrb'; b2.textContent = 'Muat lagi';
        b2.style.cssText = 'margin:8px 0;flex:none';
        b2.onclick = function () { doFind(true); };
        box.appendChild(b2);
      }
      msg(r.items.length ? "" : 'Tidak ketemu');
    }).catch(function (x) { if (my === SN) msg(errtxt(x)); });
  }
  function render(text, hd) {
    var box = el('out');
    box.innerHTML = "";
    put(box, 'hd', hd);
    put(box, 'nt', text);
    ST.t = text;
    applyHL();
    box.scrollTop = 0;
  }
  function hdText(chap) {
    return (ST.title || ('kitab ' + ST.bk)) + (ST.author ? ' | ' + ST.author : "") + ' | ص ' + ST.pnum + (chap ? ' | ' + chap : "");
  }
  function openPage(bk, pid, meta) {
    setTab(2);
    var my = ++SN;
    meta = meta || {};
    el('bkid').value = bk;
    if (meta.term) el('hf').value = meta.term;
    tick('Memuat halaman');
    srv('GET', 'book/' + bk + (pid ? '/' + pid : "")).then(function (h) {
      if (my !== SN) return;
      var d = new DOMParser().parseFromString(h, 'text/html'), ns = d.querySelectorAll('.nass'), i, L = [];
      if (!ns.length) throw new Error('teks halaman tidak ditemukan');
      for (i = 0; i < ns.length; i++) L.push(plain(ns[i].innerHTML));
      var h1 = d.querySelector('h1'), au = d.querySelector('a[href*="/author/"]');
      ST.bk = bk;
      ST.title = meta.t || (h1 ? h1.textContent.replace(/^\s*كتاب\s+/, "").trim() : "");
      ST.author = meta.a || (au ? au.textContent.trim() : "");
      ST.pid = ns[0].getAttribute('data-page-id') || pid || "";
      ST.pnum = ns[0].getAttribute('data-page-num') || "";
      ST.ref = meta.r || ("ص " + ST.pnum);
      var pv = d.querySelector('#bu_load_prev'), nx = d.querySelector('#bu_load_next');
      ST.prev = pv ? (pv.getAttribute('data-prev-id') || "") : "";
      ST.next = nx ? (nx.getAttribute('data-next-id') || "") : "";
      render(L.join('\n\n'), hdText(""));
      msg("");
    }).catch(function (x) { if (my === SN) msg(errtxt(x)); });
  }
  function step(dir) {
    var id = dir < 0 ? ST.prev : ST.next;
    if (!ST.bk) { msg('Belum ada kitab'); return; }
    if (!id) { msg('Tidak ada halaman lagi'); return; }
    var my = ++SN;
    tick('Memuat halaman');
    srv('GET', 'ajax/pageContent/' + ST.bk + '/' + id).then(function (t) {
      if (my !== SN) return;
      var d = JSON.parse(t);
      if (!d || d.nass === undefined) throw new Error('balasan halaman tidak sesuai');
      ST.pid = String(d.pageId || id);
      ST.pnum = String(d.pageNum || "");
      ST.ref = "ص " + ST.pnum;
      ST.prev = d.prevId ? String(d.prevId) : "";
      ST.next = d.nextId ? String(d.nextId) : "";
      render(plain(d.nass), hdText(d.title || ""));
      msg("");
    }).catch(function (x) { if (my === SN) msg(errtxt(x)); });
  }
  function openBook() {
    var bk = el('bkid').value.trim(), num = el('pgn').value.trim();
    if (!/^\d+$/.test(bk)) { msg('Isi ID kitab (angka)'); return; }
    if (!num) { openPage(bk, "", null); return; }
    var my = ++SN;
    tick('Mencari halaman');
    srv('GET', 'ajax/pagenum2id/' + bk + '/' + (el('juz').value.trim() || 0) + '/' + encodeURIComponent(num)).then(function (t) {
      if (my !== SN) return;
      var id = String(t).trim();
      if (!id || Number(id) < 0) { msg('Halaman tidak ditemukan'); return; }
      openPage(bk, id, null);
    }).catch(function (x) { if (my === SN) msg(errtxt(x)); });
  }
  function setTab(n) {
    ST.tab = n;
    [1, 2].forEach(function (i) {
      el('p' + i).style.display = i === n ? 'block' : 'none';
      el('t' + i).classList.toggle('on', i === n);
    });
    el('nv').style.display = n === 2 ? "" : 'none';
  }
  function sel() {
    try { return String(window.getSelection().toString() || "").trim(); } catch (e) { return ""; }
  }
  function paste(t) {
    var h = t.split('\n').filter(function (l) { return l.trim(); }).map(function (l) {
      return '<p dir="rtl" style="text-align:right;direction:rtl;font-family:Amiri">' + esc(l) + '</p>';
    }).join("");
    window.Asc.plugin.executeMethod('PasteHtml', [h]);
  }
  function insText() {
    var t = sel() || ST.t;
    if (!t) { msg('Belum ada teks'); return; }
    paste(t);
  }
  function foot() {
    if (!ST.bk || !ST.t) { msg('Belum ada halaman'); return; }
    var t = [ST.author, ST.title, ST.ref].filter(Boolean).join(', ') + '.';
    window.Asc.scope = { text: t };
    window.Asc.plugin.callCommand(function () {
      try {
        var fn = Api.GetDocument().AddFootnote();
        if (!fn) return false;
        fn.AddText(Asc.scope.text);
        fn.MoveCursorToNoteReference(false);
        return true;
      } catch (e) { return false; }
    }, false, true, function (ok) { msg(ok ? "" : 'Footnote gagal'); });
  }
  function sync() {
    try {
      var P = window.parent, cs = P.getComputedStyle(P.document.documentElement), rs = document.documentElement.style;
      var M = [['--bg', '--background-normal'], ['--fg', '--text-normal'], ['--mut', '--text-secondary'], ['--bd', '--border-regular-control'], ['--dv', '--border-divider'], ['--hov', '--highlight-button-hover'], ['--sel', '--highlight-button-pressed'], ['--pri', '--background-primary-dialog-button'], ['--prih', '--highlight-primary-dialog-button-hover']];
      M.forEach(function (m) { var v = cs.getPropertyValue(m[1]).trim(); if (v) rs.setProperty(m[0], v); });
    } catch (e) { }
  }
  function theme() { sync(); setTimeout(sync, 100); setTimeout(sync, 500); }
  window.Asc.plugin.onThemeChanged = theme;
  window.Asc.plugin.init = function () {
    theme();
    el('t1').onclick = function () { setTab(1); };
    el('t2').onclick = function () { setTab(2); };
    el('sgo').onclick = function () { doFind(false); };
    el('sq').onkeydown = function (e) { if (e.key === 'Enter') doFind(false); };
    el('sb').onkeydown = function (e) { if (e.key === 'Enter') doFind(false); };
    el('bgo').onclick = openBook;
    el('bkid').onkeydown = function (e) { if (e.key === 'Enter') openBook(); };
    el('pgn').onkeydown = function (e) { if (e.key === 'Enter') openBook(); };
    el('bp').onclick = function () { step(-1); };
    el('bx').onclick = function () { step(1); };
    el('bs').onclick = function () { setTab(1); if (ST.bk) el('sb').value = ST.bk; el('sq').focus(); };
    el('hf').oninput = function () {
      var c = applyHL(), q = el('hf').value.trim();
      msg(q ? (c ? c + ' kecocokan' : 'Tidak ada kecocokan') : "");
    };
    el('it').onclick = insText;
    el('fn').onclick = foot;
    if (!http()) msg('Peringatan: HTTP native tidak ditemukan, shamela.ws kemungkinan diblokir CORS');
    console.log('SHM1 init', !!http());
    setTab(1);
  };
  window.Asc.plugin.button = function () { window.Asc.plugin.executeCommand('close', ""); };
})(window);

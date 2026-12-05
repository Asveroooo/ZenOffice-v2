// ZRSET1: gaya sitasi bersama ZenRef (ref-style, ref-lang)
(function(){
  var DEF = 'chicago-notes-bibliography';
  var POP = [DEF, 'chicago-author-date', 'apa', 'modern-language-association', 'harvard-cite-them-right', 'ieee', 'vancouver', 'american-medical-association'];
  var IX = null;
  function get(k, d){ try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function el(tag, text, cls){
    var e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    if (tag === 'button') e.type = 'button';
    return e;
  }
  function anim(e, frames, extra){
    var o = {duration:220, easing:'ease'};
    for (var k in extra) o[k] = extra[k];
    return e.animate(frames, o);
  }
  var IN = [{opacity:0, transform:'scale(.9)'}, {opacity:1, transform:'scale(1)'}];
  var OUT = [{opacity:1, transform:'scale(1)'}, {opacity:0, transform:'scale(.9)'}];
  function load(){
    if (IX) return Promise.resolve(IX);
    return fetch('../ref-manager/csl/index.json').then(function(r){
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function(d){ IX = d; return d; });
  }
  function item(text, on){
    var b = el('button', text, on ? 'pri' : '');
    b.style.cssText = 'flex:none;height:auto;min-height:30px;padding:5px 10px;text-align:left';
    return b;
  }
  function open(ix){
    if (document.getElementById('zrset')) return;
    var style = get('ref-style', DEF), lang = get('ref-lang', 'en-US'), closed = false;
    var ov = el('div'), box = el('div');
    ov.id = 'zrset';
    ov.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,.25);z-index:1000';
    box.style.cssText = 'width:100%;max-width:360px;max-height:100%;display:flex;flex-direction:column;gap:6px;padding:12px;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:12px;box-shadow:0 6px 12px rgba(0,0,0,.18)';
    function close(){
      if (closed) return;
      closed = true;
      anim(box, OUT, {fill:'forwards'});
      anim(ov, [{opacity:1}, {opacity:0}], {fill:'forwards'}).onfinish = function(){ ov.remove(); };
    }
    var search = el('input', '', 'field');
    search.placeholder = 'Cari style: APA, Chicago, MLA';
    search.style.cssText = 'flex:none;width:100%';
    var list = el('div');
    list.style.cssText = 'flex:1 1 auto;min-height:90px;max-height:240px;overflow:auto;display:flex;flex-direction:column;gap:4px';
    function fill(){
      var q = search.value.trim().toLowerCase(), m = {}, rows, n = 0;
      ix.s.forEach(function(r){ m[r[0]] = r; });
      rows = q ? ix.s.filter(function(r){ return (r[1] + ' ' + r[0]).toLowerCase().indexOf(q) >= 0; })
               : POP.map(function(k){ return m[k]; }).filter(Boolean);
      if (m[style]) rows = [m[style]].concat(rows.filter(function(r){ return r[0] !== style; }));
      list.textContent = '';
      rows.some(function(r){
        var b = item(r[1], r[0] === style);
        b.onclick = function(){
          style = r[0];
          Array.prototype.forEach.call(list.children, function(c){ c.className = c === b ? 'pri' : ''; });
        };
        list.appendChild(b);
        return ++n >= 60;
      });
      anim(list, [{opacity:0}, {opacity:1}]);
    }
    var names = null;
    try { names = new Intl.DisplayNames(['en'], {type:'language'}); } catch (e) {}
    function label(c){ var n = names ? names.of(c) : ''; return n && n !== c ? n + ' (' + c + ')' : c; }
    var lb = item('', false), langs = el('div'), shown = false;
    langs.style.cssText = 'display:none;flex:0 1 auto;max-height:180px;overflow:auto;flex-direction:column;gap:4px';
    function setLabel(){ lb.textContent = 'Bahasa: ' + label(lang) + (shown ? '  \u25B2' : '  \u25BC'); }
    function toggle(){
      shown = !shown; setLabel();
      if (shown) {
        langs.style.display = 'flex';
        anim(langs, [{opacity:0, transform:'translateY(-8px)'}, {opacity:1, transform:'none'}]);
      } else {
        anim(langs, [{opacity:1, transform:'none'}, {opacity:0, transform:'translateY(-8px)'}]).onfinish = function(){ langs.style.display = 'none'; };
      }
    }
    (ix.l || []).forEach(function(c){
      var b = item(label(c), c === lang);
      b.onclick = function(){
        lang = c;
        Array.prototype.forEach.call(langs.children, function(k){ k.className = k === b ? 'pri' : ''; });
        toggle();
      };
      langs.appendChild(b);
    });
    lb.onclick = toggle; setLabel();
    var done = item('Selesai', true), no = item('Batal', false);
    done.style.textAlign = no.style.textAlign = 'center';
    done.onclick = function(){
      try { localStorage.setItem('ref-style', style); localStorage.setItem('ref-lang', lang); close(); }
      catch (e) { done.textContent = 'GAGAL menyimpan'; }
    };
    no.onclick = close;
    search.oninput = fill;
    ov.onclick = function(e){ if (e.target === ov) close(); };
    [el('b', 'Gaya sitasi (sama dengan ZenRef)'), search, list, lb, langs, done, no].forEach(function(e){ box.appendChild(e); });
    ov.appendChild(box); document.body.appendChild(ov);
    fill();
    anim(ov, [{opacity:0}, {opacity:1}]);
    anim(box, IN);
  }
  function add(){
    var fn = document.getElementById('fn');
    if (!fn || document.getElementById('zg')) return;
    var b = el('button', 'Gaya');
    b.id = 'zg'; b.style.flex = '1';
    b.onclick = function(){
      load().then(open, function(e){ b.textContent = 'Daftar style gagal'; console.log('ZRSET1', e); });
    };
    fn.parentNode.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})();

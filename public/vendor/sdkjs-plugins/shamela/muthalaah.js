// MT1: tombol dan dialog Muthalaah
(function(){
  var cur = null, hooked = false;
  function host(){
    var p = window;
    while (p !== p.parent) { p = p.parent; if (p.DE) return p; }
    return null;
  }
  function dialogs(){
    var h = host();
    var c = h && h.DE.getController('Common.Controllers.Plugins');
    return (c && c.customPluginsDlg) || {};
  }
  function hook(){
    if (hooked) return;
    hooked = true;
    var old = window.Asc.plugin.button;
    window.Asc.plugin.button = function(id, wid){
      if (cur && wid === cur.win.id) { shut(); return; }
      return old && old.apply(this, arguments);
    };
  }
  function shut(){
    var c = cur;
    if (!c || c.closing) return;
    c.closing = true;
    function done(){ c.win.close(); cur = null; }
    if (!c.el || !c.el.animate) return done();
    c.el.animate([{opacity:1, transform:'scale(1)'}, {opacity:0, transform:'scale(.92)'}],
      {duration:200, easing:'ease', fill:'forwards'}).onfinish = done;
  }
  function open(){
    if (cur) return;
    hook();
    var h = host(), before = Object.keys(dialogs()), tries = 0;
    var w = h ? Math.min(640, h.innerWidth - 80) : 640;
    var t = h ? Math.min(700, h.innerHeight - 120) : 700;
    cur = {win: new window.Asc.PluginWindow()};
    cur.win.show({url: new URL('muthalaah.html', location.href).href + location.search,
      description: 'Muthalaah', isVisual: true, isModal: false, EditorsSupport: ['word'],
      size: [w, t], buttons: []});
    (function find(){
      var all = dialogs();
      var k = Object.keys(all).filter(function(x){ return before.indexOf(x) < 0; })[0];
      if (!k) {
        if (++tries < 180) requestAnimationFrame(find);
        else console.log('MT1 dialog tidak ketemu');
        return;
      }
      if (!cur) return;
      cur.el = all[k].$window[0];
      all[k].setResizable(true, [360, 360]);
      cur.el.animate([{opacity:0, transform:'scale(.92)'}, {opacity:1, transform:'scale(1)'}],
        {duration:200, easing:'ease'});
    })();
  }
  function add(){
    var t3 = document.getElementById('t3');
    if (!t3 || document.getElementById('mt')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tab'; b.id = 'mt'; b.style.flex = '1';
    b.textContent = 'Muthalaah'; b.onclick = open;
    t3.parentNode.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})();

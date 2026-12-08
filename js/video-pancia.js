// Pagina con la VSL «pancia» (/video-pancia), funnel «Instagram con VSL».
// Ci arriva chi viene da Instagram: link in bio o link che il team manda in chat dopo il GO.
// La pagina non conosce il contatto: gli eventi vanno solo al pixel del browser, una volta per
// dispositivo. Il content_name «VSL pancia» lo mandano solo queste pagine, cosi' le conversioni
// personalizzate di Meta contano solo questo funnel (regola del 17/11/2026).
(function () {
  'use strict';

  // Deve restare uguale al redirect /whatsapp-video-pancia di vercel.json: il test lo controlla.
  // Nell'HTML l'href e' gia' /whatsapp-video-pancia, cosi' il pulsante funziona anche senza JS.
  var WHATSAPP = 'https://wa.me/393295859935?text=Ciao%20Elena%21%20Ho%20visto%20il%20tuo%20video%20sulla%20pancia%20e%20vorrei%20sapere%20come%20funziona%20l%27X-Fit%20Academy.';
  var NOME = 'VSL pancia';
  var CATEGORIA = 'vsl-instagram';
  // Quote del video che contano: evento del pixel per ognuna.
  var QUOTE = [[0.25, 'VSLVista25'], [0.5, 'VSLVista50'], [0.75, 'VSLVista75'], [0.9, 'VSLFinita']];

  function eventId() {
    return 'vsl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
  }

  // Ogni evento parte una volta sola su questo dispositivo.
  function evento(nome, contentName) {
    var chiave = 'vsl-pancia-' + nome;
    try {
      if (localStorage.getItem(chiave)) return;
      localStorage.setItem(chiave, '1');
    } catch (e) {}
    if (typeof window.fbq !== 'function') return;
    try {
      window.fbq('trackCustom', nome, { content_name: contentName || NOME, content_category: CATEGORIA }, { eventID: eventId() });
    } catch (e) {}
  }

  function collegaWhatsapp() {
    document.querySelectorAll('[data-whatsapp]').forEach(function (a) {
      a.href = WHATSAPP;
      a.addEventListener('click', function () { evento('ClicWhatsApp', 'WhatsApp ' + NOME); });
    });
  }

  function minuti(s) {
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function collegaVideo() {
    var v = document.getElementById('vsl');
    if (!v) return;
    v.addEventListener('play', function () { evento('VSLAvviata'); });
    v.addEventListener('timeupdate', function () {
      if (!v.duration) return;
      var quota = v.currentTime / v.duration;
      QUOTE.forEach(function (q) { if (quota >= q[0]) evento(q[1]); });
    });
    v.addEventListener('ended', function () { evento('VSLFinita'); });

    // Capitoli: il pulsante porta il video al punto giusto e lo fa partire.
    document.querySelectorAll('[data-t]').forEach(function (b) {
      var t = parseFloat(b.getAttribute('data-t')) || 0;
      var ora = b.querySelector('.cap-ora');
      if (ora) ora.textContent = minuti(t);
      b.addEventListener('click', function () {
        try { v.currentTime = t; } catch (e) {}
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
        v.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  // La barra fissa si toglie quando un pulsante WhatsApp della pagina e' sullo schermo.
  function collegaBarra() {
    var barra = document.getElementById('barraFissa');
    if (!barra || !('IntersectionObserver' in window)) return;
    var visibili = new Set();
    var io = new IntersectionObserver(function (voci) {
      voci.forEach(function (x) { if (x.isIntersecting) visibili.add(x.target); else visibili.delete(x.target); });
      barra.classList.toggle('via', visibili.size > 0);
    });
    document.querySelectorAll('main [data-whatsapp]').forEach(function (a) { io.observe(a); });
  }

  // All'apertura titolo, video e pulsante WhatsApp della barra fissa devono stare insieme sullo schermo (Angelo 8/12/2026):
  // il video (4:5) si stringe quanto serve per finire sopra la barra. Sul telefono si rimisura solo quando cambia la
  // larghezza (rotazione), perche' mentre si scorre le barre del browser cambiano l'altezza e il video ballerebbe.
  function adattaVideo() {
    var box = document.querySelector('.video-box');
    var barra = document.getElementById('barraFissa');
    if (!box) return;
    var tocco = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var ultima = '';
    function misura(forza) {
      var chiave = tocco ? String(window.innerWidth) : window.innerWidth + 'x' + window.innerHeight;
      if (chiave === ultima && !forza) return;
      ultima = chiave;
      box.style.maxWidth = '';
      var sopra = box.getBoundingClientRect().top + window.pageYOffset;
      var spazio = window.innerHeight - sopra - (barra ? barra.offsetHeight : 0) - 8;
      var massimo = Math.floor(spazio * 4 / 5);
      if (massimo < box.offsetWidth) box.style.maxWidth = Math.max(220, massimo) + 'px';
    }
    misura(true);
    window.addEventListener('resize', function () { misura(false); });
    // il titolo cambia altezza quando arriva il suo font
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { misura(true); });
  }

  function avvia() {
    collegaWhatsapp();
    collegaVideo();
    collegaBarra();
    adattaVideo();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { WHATSAPP: WHATSAPP, NOME: NOME, QUOTE: QUOTE, minuti: minuti };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();
})();

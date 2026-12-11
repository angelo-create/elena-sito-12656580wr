'use strict';

// Landing della Sfida 7 Giorni: sceglie i testi giusti per la data italiana e mostra
// la barra fissa da telefono quando nessun pulsante della pagina è sullo schermo.
// Si carica nel <head> senza defer, così la versione giusta compare subito.
(() => {
  // natale: fino al 17/12/2026. Il giorno dell'acquisto è il Giorno 0 e si sblocca un
  // giorno alla volta: chi compra il 17 arriva al Giorno 7 il 24, chi compra il 18 il 25.
  // fine-anno: dal 18 al 31/12/2026. gennaio: dal 1/1/2027 in poi.
  const FINE_ANNO = Date.parse('2026-12-18T00:00:00+01:00');
  const GENNAIO = Date.parse('2027-01-01T00:00:00+01:00');
  const PERIODI = ['natale', 'fine-anno', 'gennaio'];

  function periodo(now) {
    if (now >= GENNAIO) return 'gennaio';
    if (now >= FINE_ANNO) return 'fine-anno';
    return 'natale';
  }

  // ?periodo=natale|fine-anno|gennaio mostra una versione a scelta (per i controlli).
  function scegli() {
    let forzato = null;
    try {
      forzato = new URLSearchParams(location.search).get('periodo');
    } catch {
      // Senza URLSearchParams vale la data.
    }
    document.documentElement.dataset.periodo = PERIODI.includes(forzato) ? forzato : periodo(Date.now());
  }

  scegli();
  window.s7gPeriodo = periodo;
  addEventListener('pageshow', event => {
    if (event.persisted) scegli();
  });

  addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('[data-pp-sticky]');
    const watched = document.querySelectorAll('[data-pp-hide-sticky]');
    if (!bar || !watched.length || !('IntersectionObserver' in window)) return;
    const onScreen = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      bar.classList.toggle('is-visible', onScreen.size === 0);
    });
    for (const el of watched) observer.observe(el);
  });
})();

'use strict';

// Landing della Challenge di Natale: stato della pagina (prima, aperto, chiuso),
// conto alla rovescia vero fino alla chiusura degli ingressi, pulsanti al carrello
// con gli stessi UTM, calendario dell'avvento con il giorno di oggi.
(() => {
  // Le date valgono per l'Italia: aperti da sabato 5/12, chiusi sabato 12/12 alle 23:59
  // (come endsAt in api/_lib/s7g.js).
  const OPENS_AT = Date.parse('2026-12-05T00:00:00+01:00');
  const CLOSES_AT = Date.parse('2026-12-13T00:00:00+01:00');
  // Il percorso del carrello sta nei pulsanti della pagina, non qui: lo slug resta solo nell'HTML.
  const CART = document.querySelector('[data-cn-cta]')?.getAttribute('href') || '/';
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  // ?anteprima=1 mostra la pagina aperta prima del 5/12 (per i controlli di Angelo).
  const preview = params.get('anteprima') === '1';
  const copy = window.cnCopy || {};

  function state(now = Date.now()) {
    if (now >= CLOSES_AT) return 'chiuso';
    if (now < OPENS_AT && !preview) return 'prima';
    return 'aperto';
  }

  function fill(template, n) {
    return String(template || '').replace('{n}', n.toLocaleString('it-IT'));
  }

  // «Mancano X giorni», nell'ultimo giorno «Mancano X ore», nell'ultima ora i minuti.
  function remainingText(ms) {
    const minutes = Math.ceil(ms / 60000);
    const hours = Math.ceil(ms / 3600000);
    const days = Math.floor(ms / 86400000);
    if (days >= 2) return fill(copy.giorni, days);
    if (days === 1) return copy.un_giorno;
    if (hours >= 2) return fill(copy.ore, hours);
    if (minutes > 60) return copy.un_ora;
    return fill(copy.minuti, Math.max(minutes, 1));
  }

  const ctas = document.querySelectorAll('[data-cn-cta]');
  const cartUrl = new URL(CART, location.origin);
  for (const [key, value] of params) if (key !== 'anteprima') cartUrl.searchParams.set(key, value);
  for (const link of ctas) {
    link.href = cartUrl.pathname + cartUrl.search;
    link.dataset.label = link.textContent.trim();
  }

  let current;
  function render() {
    const now = Date.now();
    const next = state(now);
    if (next !== current) {
      current = next;
      root.dataset.cnState = next;
      const closed = next === 'chiuso';
      for (const el of document.querySelectorAll('[data-cn-open]')) el.hidden = closed;
      for (const el of document.querySelectorAll('[data-cn-closed]')) el.hidden = !closed;
      for (const link of ctas) {
        const before = next === 'prima';
        link.setAttribute('aria-disabled', String(before));
        link.tabIndex = before ? -1 : 0;
        const label = link.querySelector('[data-cn-label]') || link;
        label.textContent = before ? copy.prima_apertura_cta || link.dataset.label : link.dataset.label;
      }
      if (closed) document.title = copy.chiuso_titolo || document.title;
    }
    for (const el of document.querySelectorAll('[data-cn-countdown]')) {
      el.textContent = next === 'prima' ? copy.prima_apertura : next === 'aperto' ? remainingText(CLOSES_AT - now) : '';
    }
    if (next !== 'chiuso') setTimeout(render, Math.min(30000, Math.max(1000, (next === 'prima' ? OPENS_AT : CLOSES_AT) - now)));
  }
  render();
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });

  // Calendario dell'avvento: i giorni passati colorati, oggi in oro (data italiana).
  const today = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date()).reduce((acc, part) => ({ ...acc, [part.type]: Number(part.value) }), {});
  if (today.year === 2026 && today.month === 12) {
    for (const day of document.querySelectorAll('[data-cn-day]')) {
      const n = Number(day.dataset.cnDay);
      if (n < today.day) day.classList.add('is-fatto');
      if (n === today.day) {
        day.classList.add('is-oggi');
        day.setAttribute('aria-current', 'date');
      }
    }
  }

  // Barra fissa da telefono: compare quando il pulsante della prima schermata esce dallo schermo.
  const bar = document.querySelector('[data-cn-fissa]');
  const heroCta = document.querySelector('[data-cn-hero-cta]');
  const price = document.querySelector('[data-cn-prezzo]');
  if (bar && heroCta && 'IntersectionObserver' in window) {
    const seen = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      const heroVisible = seen.get(heroCta) !== false;
      const priceVisible = seen.get(price) === true;
      bar.classList.toggle('is-visibile', !heroVisible && !priceVisible);
    });
    observer.observe(heroCta);
    if (price) observer.observe(price);
  }
})();

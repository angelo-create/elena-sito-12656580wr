'use strict';

// Landing della Sfida 7 Giorni, versione 2 (s7g-v2.html): misura, pulsanti, testi per data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 's7g-v2.html'), 'utf8');
const visible = html
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/<[^>]+>/g, ' ');

test('la pagina carica la misura della Sfida e sceglie i testi prima del body', () => {
  assert.match(html, /<body[^>]*data-s7g-page="landing"/);
  assert.match(html, /<script src="\/js\/s7g\.js\?v=\d+" defer><\/script>/);
  assert.match(html, /<script src="\/js\/utm-capture\.js" defer><\/script>/);
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /<script src="\/js\/s7g-periodo\.js\?v=\d+"><\/script>/, 'senza defer, così non cambia il testo sotto gli occhi');
  assert.match(html, /<html lang="it" data-periodo="natale">/);
});

test('tutti i pulsanti portano al carrello da 37 € con gli stessi UTM', () => {
  const buttons = [...html.matchAll(/<a class="pp-btn"[^>]*>/g)].map(match => match[0]);
  assert.ok(buttons.length >= 7);
  for (const button of buttons) {
    assert.match(button, /href="\/carrello-sfida-7giorni"/);
    assert.match(button, /data-s7g-query/);
  }
});

test('niente trattini come pausa, niente «gratis», niente cifra dell\'Academy', () => {
  assert.doesNotMatch(visible, /—|–/);
  assert.doesNotMatch(visible, / - /);
  assert.doesNotMatch(visible, /gratis/i);
  // Solo il prezzo della Sfida, il costo al giorno, i valori della pila e il loro totale.
  const allowed = new Set(['37', '5,30', '27', '47', '19', '9', '67', '290']);
  const prices = [...visible.matchAll(/(\d[\d.,]*)\s*€/g)].map(match => match[1]);
  for (const price of prices) assert.ok(allowed.has(price), `cifra non prevista: ${price} €`);
});

test('i valori della pila sommano al valore totale', () => {
  const values = [...html.matchAll(/class="pp-value">Valore (\d+) €/g)].map(match => Number(match[1]));
  assert.equal(values.length, 8, '6 voci e 2 regali');
  const total = Number(html.match(/Valore totale: <strong>(\d+) €<\/strong>/)[1]);
  assert.equal(values.reduce((a, b) => a + b, 0), total);
});

test('le versioni per data usano solo i tre periodi', () => {
  const values = [...html.matchAll(/data-solo="([^"]+)"/g)].flatMap(match => match[1].split(' '));
  assert.ok(values.length > 0);
  for (const value of values) assert.ok(['natale', 'fine-anno', 'gennaio'].includes(value), value);
  for (const period of ['natale', 'fine-anno', 'gennaio']) {
    assert.ok(values.includes(period), `manca il testo per ${period}`);
  }
});

test('il periodo cambia alla mezzanotte italiana del 18/12 e del 1/1', () => {
  const html = { dataset: {} };
  const context = {
    document: { documentElement: html },
    location: { search: '' },
    URLSearchParams,
    window: {},
    addEventListener() {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/s7g-periodo.js'), 'utf8'), context);
  const periodo = context.window.s7gPeriodo;
  assert.equal(periodo(Date.parse('2026-12-17T23:59:59+01:00')), 'natale');
  assert.equal(periodo(Date.parse('2026-12-18T00:00:00+01:00')), 'fine-anno');
  assert.equal(periodo(Date.parse('2026-12-31T23:59:59+01:00')), 'fine-anno');
  assert.equal(periodo(Date.parse('2027-01-01T00:00:00+01:00')), 'gennaio');

  context.location.search = '?periodo=gennaio';
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/s7g-periodo.js'), 'utf8'), context);
  assert.equal(html.dataset.periodo, 'gennaio');
});

test('prima di pubblicare non restano segnaposti da confermare', () => {
  const left = (html.match(/class="pp-tbd/g) || []).length;
  assert.equal(left, 0, `segnaposti da confermare rimasti: ${left}`);
});

test('le 3 testimonianze sono immagini presenti, con il testo nell\'alt', () => {
  const imgs = [...html.matchAll(/<figure class="pp-chat"><img src="([^"]+)"[^>]*alt="([^"]+)"/g)];
  assert.equal(imgs.length, 3);
  for (const [, src, alt] of imgs) {
    assert.ok(fs.existsSync(path.join(root, src)), src);
    assert.match(alt, /^Messaggio WhatsApp di /);
  }
});

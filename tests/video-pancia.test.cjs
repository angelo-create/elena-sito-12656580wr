// Pagina con la VSL «pancia» (/video-pancia), funnel «Instagram con VSL».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const leggi = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const pagina = leggi('video-pancia.html');
const vsl = require('../js/video-pancia.js');

test('il pulsante WhatsApp e il redirect /whatsapp-video-pancia aprono la stessa chat', () => {
  const redirect = JSON.parse(leggi('vercel.json')).redirects.find((x) => x.source === '/whatsapp-video-pancia');
  assert.ok(redirect, 'manca il redirect /whatsapp-video-pancia in vercel.json');
  assert.equal(redirect.permanent, false);
  assert.equal(redirect.destination, vsl.WHATSAPP);
  assert.match(vsl.WHATSAPP, /^https:\/\/wa\.me\/393295859935\?text=/, 'numero WhatsApp nuovo (dal 27/11/2026)');
  const testo = decodeURIComponent(vsl.WHATSAPP.split('?text=')[1]);
  assert.match(testo, /video sulla pancia/);
  assert.match(testo, /come funziona l'X-Fit Academy/);
});

test('tutti i pulsanti WhatsApp della pagina funzionano anche senza JS', () => {
  const bottoni = pagina.match(/<a [^>]*data-whatsapp[^>]*>/g) || [];
  assert.equal(bottoni.length, 3);
  for (const b of bottoni) assert.match(b, /href="\/whatsapp-video-pancia"/);
});

test('la pagina non si indicizza, manda ViewContent «VSL pancia» e non contiene cifre o candidatura', () => {
  assert.match(pagina, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(pagina, /fbq\('track', 'ViewContent', \{content_name: 'VSL pancia', content_category: 'vsl-instagram'\}\)/);
  const testo = pagina.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(testo, /€|euro|&euro;/i, 'nessun prezzo sulla pagina');
  assert.doesNotMatch(pagina, /selezione|calendario/i, 'la candidatura arriva dalla chat (regola del 20/11/2026)');
  assert.doesNotMatch(pagina, /[—–]/, 'niente trattini lunghi o medi');
  assert.doesNotMatch(testo, /\bposti\b|20 donne|\bscade|chiude il/i, 'pagina evergreen: niente posti o scadenze (Angelo 8/12/2026)');
});

test('video e copertina esistono, i sottotitoli sono dentro il video; i capitoli sono in ordine', () => {
  assert.doesNotMatch(pagina, /<track/, 'bozza 4: sottotitoli bruciati nel video, una traccia li raddoppierebbe');
  for (const f of ['vsl-pancia.mp4', 'poster.webp']) {
    assert.match(pagina, new RegExp('/assets/video/vsl-pancia/' + f.replace('.', '\\.')));
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'video', 'vsl-pancia', f)), f);
  }
  const tempi = [...pagina.matchAll(/data-t="([\d.]+)"/g)].map((m) => parseFloat(m[1]));
  assert.equal(tempi.length, 11);
  assert.equal(tempi[0], 0);
  for (let i = 1; i < tempi.length; i++) assert.ok(tempi[i] > tempi[i - 1], 'capitoli in ordine');
  // l'ora scritta nell'HTML corrisponde a data-t
  for (const m of pagina.matchAll(/data-t="([\d.]+)"><span class="cap-ora">([\d:]+)<\/span>/g)) {
    assert.equal(vsl.minuti(parseFloat(m[1])), m[2]);
  }
});

test('eventi del video: quote in ordine, l\'ultima e\' VSLFinita', () => {
  assert.deepEqual(vsl.QUOTE.map((q) => q[0]), [0.25, 0.5, 0.75, 0.9]);
  assert.equal(vsl.QUOTE[vsl.QUOTE.length - 1][1], 'VSLFinita');
  assert.equal(vsl.NOME, 'VSL pancia');
});

test('sul telefono titolo, video e pulsante stanno insieme: sopra il video solo il titolo', () => {
  const testata = pagina.match(/<header class="testa">([\s\S]*?)<\/header>/)[1];
  assert.match(testata, /<h1>/);
  assert.doesNotMatch(testata, /<p[ >]/, 'il paragrafo di presentazione va sotto il video (Angelo 8/12/2026)');
  assert.ok(pagina.indexOf('class="video-box"') < pagina.indexOf('class="presenta"'));
  assert.match(leggi('js/video-pancia.js'), /function adattaVideo\(\)/);
});


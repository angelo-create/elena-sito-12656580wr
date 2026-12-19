const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const leggi = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const landing = leggi('webinar-gennaio.html');
const grazie = leggi('webinar-gennaio-grazie.html');
const api = leggi('api/webinar-lead.js');
const vercel = JSON.parse(leggi('vercel.json'));

const SOURCE = 'webinar-12-13-14-gennaio-2027';
const CONTENT = 'Webinar 12-13-14 Gennaio 2027';

test('landing di gennaio: date 2027, tre moduli nativi, niente modulo GHL', () => {
  assert.match(landing, /Evento Live · 12-13-14 Gennaio · Ore 18:30/);
  assert.match(landing, /Ripartire nel 2027/);
  assert.equal((landing.match(/<form class="evento-form"/g) || []).length, 3);
  for (const vietato of ['<iframe', 'drewcompany', 'msgsndr', 'form_embed']) assert.ok(!landing.includes(vietato), vietato);
  assert.ok(!/13-14-15|Gennaio 2026|\b2026 con\b/.test(landing));
});

test('landing di gennaio: l\'iscrizione usa source e content_name del registro dell\'API', () => {
  assert.ok(landing.includes(`SOURCE='${SOURCE}'`));
  assert.ok(landing.includes(`CONTENT='${CONTENT}'`));
  assert.ok(landing.includes(`fbq('track', 'ViewContent', {content_name: '${CONTENT}'`));
  assert.ok(api.includes(`'${SOURCE}':`));
  assert.ok(api.includes(`contentName: '${CONTENT}'`));
  assert.ok(landing.includes("fetch('/api/webinar-lead'"));
  assert.ok(landing.includes('/js/utm-capture.js'));
});

test('landing di gennaio: il link Zoom non finisce nell\'indirizzo della pagina di grazie', () => {
  assert.ok(landing.includes("location.href='/webinar-gennaio-grazie?'"));
  assert.ok(!/qs\.set\('link'/.test(landing));
  assert.ok(!/zoom\.us/i.test(landing + grazie));
});

test('regole di copy: niente trattini lunghi, niente contatore finto, niente "non viene registrato"', () => {
  for (const pagina of [landing, grazie]) {
    assert.ok(!pagina.includes('—'));
    assert.ok(!/ – /.test(pagina));
    assert.ok(!/non (viene|verr[aà]) registrat/i.test(pagina));
    assert.ok(!pagina.includes('847'));
    assert.match(pagina, /noindex, nofollow/);
  }
  assert.match(landing, /Posti limitati/);
});

test('pagina di grazie: date 2027, numero WhatsApp nuovo, nessun segnaposto GHL, nessun Lead doppio', () => {
  assert.match(grazie, /12-13-14 Gennaio 2027/);
  assert.match(grazie, /wa\.me\/393295859935\?/);
  assert.ok(!grazie.includes('393773692181'));
  assert.ok(!grazie.includes('{{'));
  assert.ok(!/fbq\('track',\s*'Lead'/.test(grazie));
  assert.match(grazie, /dates=20270112T173000Z\/20270112T193000Z/);
  assert.match(grazie, /id="tyCodice" hidden/);
  assert.ok(grazie.includes('https://go.elenagiordani.com/webinar-gennaio?utm_source=referral'));
});

test('immagini della landing servite dal sito', () => {
  for (const f of ['elena.webp', 'sfondo.webp']) {
    assert.ok(landing.includes(`/assets/webinar-gennaio/${f}`));
    assert.ok(fs.existsSync(path.join(root, 'assets/webinar-gennaio', f)));
  }
});

test('vercel.json: landing su go, link corti con la campagna di gennaio, /selezione-email aggiornato', () => {
  const r = Object.fromEntries(vercel.redirects.filter(x => !x.has).map(x => [x.source, x.destination]));
  const host = vercel.redirects.find(x => x.source === '/webinar-gennaio');
  assert.equal(host.destination, 'https://go.elenagiordani.com/webinar-gennaio');
  assert.equal(host.has[0].type, 'host');
  const fonti = { '/ig-storie-gennaio': 'storie', '/ig-bio-gennaio': 'bio', '/wa-canale-gennaio': 'canale-whatsapp', '/chat-gennaio': 'chat-flinky', '/email-invito-gennaio': 'invito-webinar' };
  for (const [src, fonte] of Object.entries(fonti)) {
    const u = new URL(r[src]);
    assert.equal(u.origin + u.pathname, 'https://go.elenagiordani.com/webinar-gennaio');
    assert.equal(u.searchParams.get('utm_campaign'), SOURCE);
    assert.equal(u.searchParams.get('utm_content'), fonte);
    assert.ok(api.includes(`'${fonte}'`), `fonte ${fonte} non registrata nell'API`);
  }
  for (const src of ['/selezione-gennaio', '/selezione-email']) {
    const u = new URL(r[src]);
    assert.equal(u.origin + u.pathname, 'https://lp.elenagiordani.com/selezione');
    assert.equal(u.searchParams.get('utm_campaign'), SOURCE);
  }
});

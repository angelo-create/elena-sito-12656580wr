'use strict';

(() => {
  if (window.s7gOfferExpired) return;
  const offerKey = document.body.dataset.s7gOffer || 'standard';
  const isBf = offerKey === 'bf';
  const isNatale = offerKey === 'natale';
  // Challenge di Natale: ingressi chiusi sabato 12/12 alle 23:59, come in api/_lib/s7g.js.
  const nataleEndsAt = Date.parse('2026-12-13T00:00:00+01:00');
  // COPY-NATALE: microcopy del carrello scritto da Gemini 4 Neon (.context/challenge-natale-2026-12/copy-landing-neon.md).
  const copyNatale = {
    title: 'Completa l’iscrizione alla Challenge di Natale',
    subtitle: '37 € IVA inclusa, pagamento unico. Include la Sfida 7 Giorni e la sessione individuale con un consulente della X-Fit Academy.',
    emailHint: 'Controllala bene: a questo indirizzo arrivano subito il PDF e l’accesso alla Sfida 7 Giorni.',
    phoneHint: 'Serve solo per assisterti su WhatsApp se hai bisogno di aiuto dopo l’acquisto.',
    pay: 'Acquista la Challenge a 37 €',
    payHint: 'Subito dopo il pagamento ricevi un’email con il PDF da scaricare e l’accesso alla Sfida 7 Giorni.',
    closed: 'Gli ingressi per questa edizione della Challenge di Natale si sono chiusi sabato 12 dicembre alle 23:59. Non è più possibile completare il pagamento.'
  };
  const copyBf = {
    title: 'Il Primo Passo: la Sfida dei 7 giorni di Elena Giordani', // COPY-BF
    subtitle: 'Black Friday: 7 € invece di 37 € (prezzo più basso degli ultimi 30 giorni), pagamento unico, IVA inclusa. Offerta valida fino a lunedì 30 novembre alle 23:59.', // COPY-BF
    pay: 'Paga 7 € e inizia', // COPY-BF
    expired: 'L’offerta Black Friday è terminata il 30 novembre. Se vuoi partire subito, la mia Sfida dei 7 giorni ti aspetta a 37 €.', // COPY-BF
    expiredLink: 'Torna alla pagina della sfida' // COPY-BF
  };
  // Microcopy del carrello scritto da Gemini 4 Neon il 27/11/2026 (.context/s7g-go-2026-11-27/microcopy-carrello-neon.md).
  const copy = {
    title: 'Iscriviti alla mia sfida: «Il Primo Passo»',
    subtitle: 'Lasciami i tuoi dati e conferma: 37 € IVA inclusa, pagamento unico.',
    nameLabel: 'Nome e cognome',
    namePlaceholder: 'Laura Bianchi',
    emailLabel: 'Email',
    emailPlaceholder: 'laura.bianchi@esempio.it',
    emailHint: 'A questa email ti mando subito le credenziali di accesso.',
    phoneLabel: 'Numero di telefono',
    phonePlaceholder: '+39 347 123 4567',
    phoneHint: 'Uso questo numero per assisterti su WhatsApp nei 7 giorni.',
    paymentTitle: 'Scegli come pagare',
    pay: 'Paga 37 € e inizia',
    payHint: 'Appena paghi, ti mando subito via email le credenziali per app e browser.',
    privacy: 'Pagamento sicuro e dati protetti: non condivido mai i tuoi contatti.',
    privacyLink: 'Informativa sulla privacy',
    loading: 'Caricamento dei metodi di pagamento…',
    busy: 'Sto confermando il tuo pagamento...',
    nameError: 'Manca questo dato: compilalo prima di confermare il pagamento.',
    emailError: 'Questa email non sembra valida: ricontrollala così posso mandarti le credenziali.',
    phoneError: 'Inserisci un numero di telefono valido con il suo prefisso.',
    loadError: 'Il pagamento non è disponibile in questo momento.',
    reload: 'Ricarica la pagina',
    checkoutError: 'Non siamo riusciti ad avviare il pagamento. Riprova tra poco.',
    paymentError: 'Verifica i dati di pagamento e riprova.',
    declined: 'Il pagamento non è passato: controlla i dati o prova un altro metodo.',
    redirectFailed: 'Il pagamento non è stato completato. Puoi riprovare.',
    // Passo 1 del carrello: stessi testi del carrello di lp (lp.elenagiordani.com/carrello-sfida-7giorni).
    next: 'Vai allo Step #2',
    nextHint: 'Rispettiamo la tua privacy e le tue informazioni.',
    edit: 'Modifica',
    ...(isBf ? copyBf : {}),
    ...(isNatale ? copyNatale : {})
  };

  const form = document.getElementById('checkout-form');
  const pay = document.getElementById('pay');
  const next = document.getElementById('next');
  const steps = [document.getElementById('step-1'), document.getElementById('step-2')];
  const recap = document.getElementById('step-recap');
  const recapText = document.getElementById('recap-text');
  const SAVED = 's7g:dati';
  const status = document.getElementById('payment-status');
  const errorMessage = document.getElementById('payment-error');
  const fields = ['name', 'email', 'phone'].map(name => form.elements.namedItem(name));
  const inclusions = document.getElementById('inclusions');
  inclusions.open = matchMedia('(min-width: 800px)').matches;
  let stripe;
  let elements;
  let busy = false;
  let ready = false;
  let attempt;
  let step = 1;
  let mounted = false;
  let payment;

  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = copy[node.dataset.copy]; });
  if (offerKey === 'standard') document.title = 'Il Primo Passo · Carrello';
  fields.forEach(input => {
    input.placeholder = copy[`${input.name}Placeholder`];
    input.addEventListener('input', () => setFieldError(input, false));
  });

  // Chi torna al carrello (per esempio dal messaggio di recupero) ritrova i suoi dati,
  // solo su questo dispositivo. Il riepilogo li cancella dopo il pagamento.
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) || 'null');
    if (saved && typeof saved === 'object') {
      for (const input of fields) if (typeof saved[input.name] === 'string') input.value = saved[input.name];
    }
  } catch {
    // Storage non disponibile: si compila a mano.
  }

  function setFieldError(input, invalid) {
    const error = document.getElementById(`${input.name}-error`);
    input.setAttribute('aria-invalid', String(invalid));
    error.hidden = !invalid;
    error.textContent = invalid ? copy[`${input.name}Error`] : '';
  }

  function validate() {
    const name = fields[0].value.trim().replace(/\s+/g, ' ');
    const rawPhone = fields[2].value.trim();
    const digits = rawPhone.replace(/\D/g, '');
    const italianPrefix = rawPhone.startsWith('+39') || rawPhone.startsWith('0039');
    const phoneLength = rawPhone.startsWith('00') ? digits.length - 2 : digits.length;
    const invalid = [
      !/^[\p{L}\p{M} .’'\-]+$/u.test(name) || name.split(' ').length < 2 ||
        !name.split(' ').every(part => /\p{L}/u.test(part)),
      !fields[1].validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields[1].value.trim()),
      !/^\+?[\d\s().-]+$/.test(rawPhone) || phoneLength > 15 ||
        phoneLength < (italianPrefix ? 9 : rawPhone.startsWith('+') || rawPhone.startsWith('00') ? 8 : 7)
    ];
    fields.forEach((input, index) => setFieldError(input, invalid[index]));
    const first = fields[invalid.indexOf(true)];
    if (first) first.focus();
    return !first;
  }

  function showError(message, focus = true) {
    errorMessage.textContent = message;
    errorMessage.hidden = !message;
    if (message && focus) errorMessage.focus();
  }

  function stripeError(error) {
    if (error.code === 'card_declined') return copy.declined;
    return ['card_error', 'validation_error'].includes(error.type) && error.message
      ? error.message : copy.paymentError;
  }

  async function setup() {
    try {
      const response = await fetch('/api/stripe-config', { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error();
      const { publishableKey } = await response.json();
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://js.stripe.com/v3/';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
      stripe = window.Stripe(publishableKey, { locale: 'it' });
      elements = stripe.elements({
        mode: 'payment',
        amount: isBf ? 700 : 3700, // standard e natale: 37 €
        currency: 'eur',
        appearance: { variables: { colorPrimary: isNatale ? '#e21b23' : '#c01868', fontSizeBase: '16px', borderRadius: '10px' } }
      });
      payment = elements.create('payment', {
        fields: { billingDetails: { name: 'never', email: 'never', phone: 'never' } },
        layout: 'accordion'
      });
      payment.on('ready', () => {
        ready = true;
        pay.disabled = busy;
        status.hidden = true;
      });
      payment.on('loaderror', unavailable);
      if (step === 2) mountPayment();
    } catch {
      unavailable();
    }
  }

  // Il modulo di pagamento si monta quando il passo 2 è visibile.
  function mountPayment() {
    if (mounted || !payment) return;
    mounted = true;
    payment.mount('#payment-element');
  }

  function showStep(number) {
    step = number;
    steps.forEach((node, index) => { node.hidden = index + 1 !== number; });
    for (const item of form.querySelectorAll('[data-step]')) {
      if (Number(item.dataset.step) === number) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    }
    next.hidden = number !== 1;
    pay.hidden = number !== 2;
    document.getElementById('next-note').hidden = number !== 1;
    document.getElementById('pay-note').hidden = number !== 2;
    if (number === 2) {
      const [name, email] = fields.map(input => input.value.trim());
      recapText.textContent = `${name} · ${email}`;
      mountPayment();
      recap.focus({ preventScroll: true });
      form.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } else {
      fields[0].focus();
    }
  }

  function unavailable() {
    ready = false;
    pay.disabled = true;
    status.textContent = copy.loadError + ' ';
    const reload = document.createElement('a');
    reload.href = location.href;
    reload.textContent = copy.reload;
    status.append(reload);
    status.hidden = false;
  }

  function cookie(name) {
    return document.cookie.split('; ').find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) || '';
  }

  function prepareAttempt(details) {
    const fingerprint = JSON.stringify(details);
    if (fingerprint === attempt?.fingerprint) return attempt;
    const attribution = window.getAttribution();
    const current = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'msclkid']) {
      if (current.has(key)) attribution[key] = current.get(key);
    }
    const fbp = cookie('_fbp');
    const fbclid = attribution.fbclid;
    const savedFbc = cookie('_fbc');
    const fbc = fbclid && !savedFbc.endsWith(`.${fbclid}`) ? `fb.1.${Date.now()}.${fbclid}` : savedFbc;
    attempt = {
      fingerprint,
      details,
      payload: {
        ...attribution, ...details, fbp, fbc, event_id: `s7g_${crypto.randomUUID()}`,
        ...(offerKey !== 'standard' ? { offer: offerKey } : {})
      }
    };
    return attempt;
  }

  function setBusy(value) {
    busy = value;
    pay.disabled = value || !ready;
    next.disabled = value;
    pay.textContent = value && step === 2 ? copy.busy : copy.pay;
    form.setAttribute('aria-busy', String(value));
    fields.forEach(input => { input.readOnly = value; });
  }

  function orderUrl() {
    const url = new URL(document.body.dataset.s7gOrder || '/riepilogo-ordine', location.origin);
    url.search = location.search;
    for (const key of ['pagamento', 'payment_intent', 'payment_intent_client_secret', 'redirect_status']) {
      url.searchParams.delete(key);
    }
    return url;
  }

  function showOrder(intent) {
    if (!['succeeded', 'processing', 'requires_capture'].includes(intent?.status)) return false;
    const url = orderUrl();
    url.searchParams.set('payment_intent', intent.id);
    // Come nel ritorno da PayPal e Klarna: il riepilogo lo usa per i dati cifrati del pixel.
    if (intent.client_secret) url.searchParams.set('payment_intent_client_secret', intent.client_secret);
    location.assign(url);
    return true;
  }

  // Passo 1: contatto in GHL (tag s7g-go-carrello), InitiateCheckout e PaymentIntent.
  async function submitDetails() {
    if (!validate()) return;
    const details = Object.fromEntries(fields.map(input => [input.name, input.value.trim()]));
    setBusy(true);
    try {
      const current = prepareAttempt(details);
      if (!current.secret) {
        const { payload } = current;
        window.s7gTrackOnce('InitiateCheckout', payload.event_id);
        const response = await fetch('/api/s7g-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(30000)
        });
        if (response.status === 410 && isNatale) {
          closeCart();
          return;
        }
        if (response.status === 410 && isBf) {
          ready = false;
          showError(copyBf.expired + ' ', false);
          const link = document.createElement('a');
          link.href = '/s7g' + location.search;
          link.textContent = copyBf.expiredLink;
          errorMessage.append(link);
          errorMessage.focus();
          return;
        }
        const result = await response.json();
        if (result.fields) {
          for (const input of fields) setFieldError(input, Boolean(result.fields[input.name]));
          fields.find(input => result.fields[input.name])?.focus();
          return;
        }
        if (!response.ok || !result.client_secret) throw new Error();
        current.secret = result.client_secret;
      }
      try {
        localStorage.setItem(SAVED, JSON.stringify(details));
      } catch {
        // Senza storage si va avanti lo stesso.
      }
      showStep(2);
    } catch {
      showError(copy.checkoutError);
    } finally {
      setBusy(false);
    }
  }

  // Passo 2: pagamento sul PaymentIntent creato al passo 1.
  async function submitPayment() {
    if (!ready) return;
    const current = attempt;
    if (!current?.secret) {
      showStep(1);
      return;
    }
    setBusy(true);
    let navigating = false;
    try {
      // Primo await del clic: Apple Pay e Google Pay lo richiedono.
      const { error: submitError } = await elements.submit();
      if (submitError) {
        showError(stripeError(submitError));
        return;
      }
      if (current.confirmed) {
        const previous = await stripe.retrievePaymentIntent(current.secret);
        if (showOrder(previous.paymentIntent)) {
          navigating = true;
          return;
        }
        if (previous.paymentIntent?.status === 'canceled') {
          attempt = null;
          showError(copy.redirectFailed);
          showStep(1);
          return;
        }
      }
      current.confirmed = true;
      const { paymentIntent, error } = await stripe.confirmPayment({
        elements,
        clientSecret: current.secret,
        confirmParams: {
          return_url: orderUrl().href,
          payment_method_data: { billing_details: current.details }
        },
        redirect: 'if_required'
      });
      navigating = showOrder(paymentIntent || error?.payment_intent);
      if (!navigating) showError(error ? stripeError(error) : copy.paymentError);
    } catch {
      showError(copy.checkoutError);
    } finally {
      if (!navigating) setBusy(false);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    showError('');
    if (step === 1) submitDetails();
    else submitPayment();
  });

  document.getElementById('edit-details').addEventListener('click', () => {
    if (busy) return;
    showError('');
    showStep(1);
  });

  // Dopo la chiusura degli ingressi il carrello non carica Stripe e lo dice.
  function closeCart() {
    ready = false;
    pay.disabled = true;
    status.hidden = true;
    for (const node of form.querySelectorAll('.s7g-steps, .s7g-field, .s7g-payment, .s7g-pay, .s7g-note')) node.hidden = true;
    showError(copy.closed, false);
  }

  if (isNatale && Date.now() >= nataleEndsAt) {
    closeCart();
    return;
  }
  if (new URLSearchParams(location.search).get('pagamento') === 'fallito') showError(copy.redirectFailed, false);
  setup();
})();

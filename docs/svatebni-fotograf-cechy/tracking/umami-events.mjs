// Umami tracking helpers for svatebni-fotograf-cechy.cz
//
// Drop-in module for the website (Next.js). No dependencies. Call `initUmamiEvents()` once
// on the client (e.g. in a useEffect in _app / layout). Everything is defensive: when the
// Umami script is blocked or not loaded yet, nothing breaks and no error is thrown.
//
// Events (names match the existing `contact-form-submit` naming style):
//   phone-click        { placement, target }
//   email-click        { placement, target }
//   form-start         { placement }                     – first interaction with the form, once per page view
//   form-error         { placement, fields }             – client-side validation failed (comma-separated field names)
//   form-submit-error  { placement, reason }             – API / reCAPTCHA failure (call trackFormSubmitError)
//   contact-form-submit is sent by the server already; use `getAttribution()` to add
//   { landing, source } to it.

export const EVENTS = Object.freeze({
  phoneClick: 'phone-click',
  emailClick: 'email-click',
  formStart: 'form-start',
  formError: 'form-error',
  formSubmitError: 'form-submit-error',
});

const ATTRIBUTION_KEY = 'sfc-attribution';
const MAX_VALUE_LENGTH = 100; // keep event data small and free of personal data

/** Trim and cap a string value for event data. Returns '' for nullish input. */
export function clean(value) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, MAX_VALUE_LENGTH);
}

/**
 * Where on the site an element sits: the closest `data-placement` attribute, otherwise
 * the page path without query/hash, e.g. "/cenik". Never empty.
 */
export function getPlacement(el, locationLike = globalThis.location) {
  let node = el;
  while (node && node.getAttribute) {
    const p = node.getAttribute('data-placement');
    if (p) return clean(p);
    node = node.parentElement;
  }
  return clean(locationLike?.pathname) || '/';
}

/**
 * Classify the traffic source of the landing URL. Pure function, unit tested.
 * Order matters: click IDs beat UTM tags, UTM tags beat the referrer.
 */
export function classifySource(search = '', referrer = '') {
  const q = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  if (q.has('gclid') || q.has('gbraid') || q.has('wbraid') || q.get('gad_source')) return 'google-ads';
  if (q.has('fbclid') && !q.get('utm_source')) return 'meta';
  const utmSource = (q.get('utm_source') || '').toLowerCase();
  const utmMedium = (q.get('utm_medium') || '').toLowerCase();
  if (utmSource) {
    if (/^(facebook|fb|instagram|ig|meta)$/.test(utmSource)) return /paid|cpc|ads/.test(utmMedium) ? 'meta' : 'social';
    if (/firmy/.test(utmSource)) return 'firmy-cz';
    if (/mail|newsletter/.test(utmSource + utmMedium)) return 'email';
    return `utm:${clean(utmSource).slice(0, 40)}`;
  }
  let host = '';
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, '') : '';
  } catch {
    host = '';
  }
  if (!host) return 'direct';
  // webmail first: email.seznam.cz must not count as Seznam search
  if (/^(email|mail|posta)\./.test(host) || /^outlook\.live\.com$/.test(host)) return 'email';
  if (/(^|\.)google\./.test(host) || /seznam\.cz$/.test(host) || /bing\.com$/.test(host) || /duckduckgo\.com$/.test(host)) return 'organic';
  if (/(facebook|instagram)\.com$/.test(host)) return 'social';
  return 'referral';
}

/** Remember the first landing page and source of this browser session (first touch). */
export function rememberAttribution(storage = globalThis.sessionStorage, loc = globalThis.location, referrer = globalThis.document?.referrer) {
  try {
    if (!storage || storage.getItem(ATTRIBUTION_KEY)) return;
    storage.setItem(
      ATTRIBUTION_KEY,
      JSON.stringify({ landing: clean(loc?.pathname) || '/', source: classifySource(loc?.search || '', referrer || '') }),
    );
  } catch {
    /* storage can be blocked (Safari private mode) – attribution is optional */
  }
}

/** First-touch attribution for this session: { landing, source }. Safe defaults. */
export function getAttribution(storage = globalThis.sessionStorage) {
  try {
    const raw = storage?.getItem(ATTRIBUTION_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      return { landing: clean(v.landing) || '/', source: clean(v.source) || 'direct' };
    }
  } catch {
    /* ignore */
  }
  return { landing: clean(globalThis.location?.pathname) || '/', source: 'direct' };
}

/** Send an event if Umami is available. Returns true when it was handed to Umami. */
export function track(name, data, win = globalThis.window) {
  try {
    if (win?.umami && typeof win.umami.track === 'function') {
      win.umami.track(name, data);
      return true;
    }
  } catch {
    /* never break the page because of analytics */
  }
  return false;
}

/** Event data for a click on a tel:/mailto: link, or null for other links. */
export function contactLinkEvent(anchor, loc = globalThis.location) {
  const href = anchor?.getAttribute?.('href') || '';
  if (href.startsWith('tel:')) return { name: EVENTS.phoneClick, data: { placement: getPlacement(anchor, loc), target: 'phone' } };
  if (href.startsWith('mailto:')) return { name: EVENTS.emailClick, data: { placement: getPlacement(anchor, loc), target: 'email' } };
  return null;
}

/** Report client-side validation errors. `fields` = names of invalid fields (no values!). */
export function trackFormError(form, fields, win = globalThis.window) {
  const list = [...new Set((fields || []).map(clean).filter(Boolean))].sort().join(',');
  if (!list) return false;
  return track(EVENTS.formError, { placement: getPlacement(form, win?.location), fields: list }, win);
}

/** Report a failed submit (network, API 5xx, reCAPTCHA). `reason` is a short code. */
export function trackFormSubmitError(form, reason, win = globalThis.window) {
  return track(EVENTS.formSubmitError, { placement: getPlacement(form, win?.location), reason: clean(reason) || 'unknown' }, win);
}

/**
 * Wire up delegated listeners. Idempotent. `formSelector` targets the inquiry form(s).
 * Returns a cleanup function (for React effects / tests).
 */
export function initUmamiEvents({ win = globalThis.window, formSelector = 'form#poptavka, #poptavka form, form[data-inquiry]' } = {}) {
  const doc = win?.document;
  if (!doc || win.__sfcUmamiEvents) return () => {};
  win.__sfcUmamiEvents = true;
  rememberAttribution(win.sessionStorage, win.location, doc.referrer);

  const started = new WeakSet();

  const onClick = e => {
    const a = e.target?.closest?.('a[href^="tel:"], a[href^="mailto:"]');
    if (!a) return;
    const ev = contactLinkEvent(a, win.location);
    if (ev) track(ev.name, ev.data, win);
  };

  const onFocusIn = e => {
    const form = e.target?.closest?.(formSelector);
    if (!form || started.has(form)) return;
    const field = e.target;
    if (!field?.name || field.name === 'honeypot') return;
    started.add(form);
    track(EVENTS.formStart, { placement: getPlacement(form, win.location) }, win);
  };

  const onInvalid = e => {
    const form = e.target?.form;
    if (!form?.matches?.(formSelector)) return;
    // collect all invalid fields once per submit attempt
    if (form.__sfcInvalidPending) return;
    form.__sfcInvalidPending = true;
    win.setTimeout(() => {
      form.__sfcInvalidPending = false;
      const invalid = [...form.elements].filter(el => el.name && el.validity && !el.validity.valid).map(el => el.name);
      trackFormError(form, invalid, win);
    }, 0);
  };

  doc.addEventListener('click', onClick, true);
  doc.addEventListener('focusin', onFocusIn, true);
  doc.addEventListener('invalid', onInvalid, true);

  return () => {
    doc.removeEventListener('click', onClick, true);
    doc.removeEventListener('focusin', onFocusIn, true);
    doc.removeEventListener('invalid', onInvalid, true);
    win.__sfcUmamiEvents = false;
  };
}

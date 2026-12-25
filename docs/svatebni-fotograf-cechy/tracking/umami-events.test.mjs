// Unit tests: node --test docs/svatebni-fotograf-cechy/tracking/umami-events.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENTS,
  clean,
  classifySource,
  contactLinkEvent,
  getAttribution,
  getPlacement,
  rememberAttribution,
  track,
  trackFormError,
  trackFormSubmitError,
} from './umami-events.mjs';

// minimal element stub: attributes + parent chain
function el(attrs = {}, parent = null) {
  return { getAttribute: k => (k in attrs ? attrs[k] : null), parentElement: parent };
}
function memoryStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
function fakeWin(path = '/cenik') {
  const calls = [];
  return { calls, location: { pathname: path, search: '' }, umami: { track: (n, d) => calls.push([n, d]) } };
}

test('clean trims, collapses whitespace and caps length', () => {
  assert.equal(clean('  a \n b  '), 'a b');
  assert.equal(clean(null), '');
  assert.equal(clean(undefined), '');
  assert.equal(clean('x'.repeat(500)).length, 100);
});

test('classifySource: Google Ads click ids win over everything', () => {
  assert.equal(classifySource('?gad_source=1&gclid=abc', 'https://www.google.com/'), 'google-ads');
  assert.equal(classifySource('gbraid=x'), 'google-ads');
  assert.equal(classifySource('?wbraid=x&utm_source=facebook'), 'google-ads');
});

test('classifySource: Meta, social, utm and referrers', () => {
  assert.equal(classifySource('?utm_source=facebook&utm_medium=paid_social&utm_campaign=x'), 'meta');
  assert.equal(classifySource('?utm_source=ig&utm_medium=cpc'), 'meta');
  assert.equal(classifySource('?utm_source=instagram&utm_medium=bio'), 'social');
  assert.equal(classifySource('?fbclid=abc'), 'meta');
  assert.equal(classifySource('?utm_source=firmy.cz&utm_campaign=firmy.cz-2641547'), 'firmy-cz');
  assert.equal(classifySource('?utm_source=newsletter'), 'email');
  assert.equal(classifySource('?utm_source=partner-xyz'), 'utm:partner-xyz');
  assert.equal(classifySource('', 'https://www.google.com/'), 'organic');
  assert.equal(classifySource('', 'https://search.seznam.cz/?q=fotograf'), 'organic');
  assert.equal(classifySource('', 'https://email.seznam.cz/'), 'email');
  assert.equal(classifySource('', 'https://l.instagram.com/'), 'social');
  assert.equal(classifySource('', 'https://se-vezmou.cz/'), 'referral');
  assert.equal(classifySource('', ''), 'direct');
  assert.equal(classifySource('', 'not a url'), 'direct');
});

test('getPlacement: closest data-placement, else pathname, never empty', () => {
  const section = el({ 'data-placement': 'Ceník – balíček Celý den' });
  const button = el({}, el({}, section));
  assert.equal(getPlacement(button, { pathname: '/cenik' }), 'Ceník – balíček Celý den');
  assert.equal(getPlacement(el({}), { pathname: '/fotograf-na-svatbu' }), '/fotograf-na-svatbu');
  assert.equal(getPlacement(el({}), {}), '/');
});

test('contactLinkEvent maps tel: and mailto:, ignores other links', () => {
  const sticky = el({ 'data-placement': 'lepici-lista' });
  assert.deepEqual(contactLinkEvent(el({ href: 'tel:+420774955650' }, sticky), { pathname: '/' }), {
    name: EVENTS.phoneClick,
    data: { placement: 'lepici-lista', target: 'phone' },
  });
  assert.deepEqual(contactLinkEvent(el({ href: 'mailto:pavel@example.cz' }), { pathname: '/kontakt' }), {
    name: EVENTS.emailClick,
    data: { placement: '/kontakt', target: 'email' },
  });
  assert.equal(contactLinkEvent(el({ href: '/cenik' })), null);
  assert.equal(contactLinkEvent(null), null);
});

test('attribution is first-touch and survives later pages', () => {
  const s = memoryStorage();
  rememberAttribution(s, { pathname: '/fotograf-na-svatbu', search: '?gclid=1' }, 'https://www.google.com/');
  rememberAttribution(s, { pathname: '/cenik', search: '' }, 'https://svatebni-fotograf-cechy.cz/');
  assert.deepEqual(getAttribution(s), { landing: '/fotograf-na-svatbu', source: 'google-ads' });
});

test('attribution tolerates blocked storage', () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.doesNotThrow(() => rememberAttribution(broken, { pathname: '/', search: '' }, ''));
  assert.equal(getAttribution(broken).source, 'direct');
  assert.equal(getAttribution(undefined).source, 'direct');
});

test('track is a no-op without Umami and never throws', () => {
  assert.equal(track('x', {}, {}), false);
  assert.equal(track('x', {}, undefined), false);
  assert.equal(track('x', {}, { umami: { track() { throw new Error('boom'); } } }), false);
  const w = fakeWin();
  assert.equal(track('x', { a: 1 }, w), true);
  assert.deepEqual(w.calls, [['x', { a: 1 }]]);
});

test('trackFormError sends sorted unique field names only, skips empty', () => {
  const w = fakeWin('/kontakt');
  const form = el({ 'data-placement': 'Kontakt' });
  assert.equal(trackFormError(form, ['email', 'name', 'email', ''], w), true);
  assert.deepEqual(w.calls[0], [EVENTS.formError, { placement: 'Kontakt', fields: 'email,name' }]);
  assert.equal(trackFormError(form, [], w), false);
  assert.equal(w.calls.length, 1);
});

test('trackFormSubmitError defaults reason', () => {
  const w = fakeWin('/');
  trackFormSubmitError(el({}), '', w);
  trackFormSubmitError(el({}), 'recaptcha', w);
  assert.deepEqual(w.calls, [
    [EVENTS.formSubmitError, { placement: '/', reason: 'unknown' }],
    [EVENTS.formSubmitError, { placement: '/', reason: 'recaptcha' }],
  ]);
});

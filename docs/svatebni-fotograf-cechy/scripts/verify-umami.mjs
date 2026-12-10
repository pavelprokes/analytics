// Read-only check that the Umami configuration for svatebni-fotograf-cechy.cz matches the docs.
// Run: UMAMI_URL=https://analytics.pavelprokes.cz UMAMI_API_KEY=umami_xxx node docs/svatebni-fotograf-cechy/scripts/verify-umami.mjs
// (In the Claude cloud environment the key is injected by the proxy; any placeholder works.)
// Exits 1 when anything is missing or differs. Only GET requests.
import assert from 'node:assert/strict';

const BASE = (process.env.UMAMI_URL || 'https://analytics.pavelprokes.cz').replace(/\/$/, '');
const KEY = process.env.UMAMI_API_KEY || 'proxy-injected';
const WEBSITE = '58748295-3962-4cda-ad2b-50cf52a71f64';

export const EXPECTED = {
  goals: {
    'Odeslaná poptávka': { type: 'event', value: 'contact-form-submit' },
    'Klik na Ověřit termín': { type: 'path', value: '*#poptavka' },
    'Zobrazený ceník': { type: 'path', value: '/cenik*' },
    'Prohlédnuté portfolio': { type: 'path', value: '/portfolio*' },
    'Otevřený kontakt': { type: 'path', value: '/kontakt' },
    'Zablokovaný formulář': { type: 'event', value: 'contact-form-blocked' },
    // ready for the tracking in TRACKING-SPEC (0 until the website sends these events)
    'Klik na telefon': { type: 'event', value: 'phone-click' },
    'Klik na e-mail': { type: 'event', value: 'email-click' },
    'Začátek vyplňování formuláře': { type: 'event', value: 'form-start' },
  },
  funnels: {
    'Klik na formulář → poptávka (opuštění formuláře)': ['*#poptavka', 'contact-form-submit'],
    'Ceník → klik na formulář → poptávka': ['/cenik*', '*#poptavka', 'contact-form-submit'],
    'Portfolio → klik na formulář → poptávka': ['/portfolio*', '*#poptavka', 'contact-form-submit'],
    'Úvod → portfolio → klik na formulář → poptávka': ['/', '/portfolio*', '*#poptavka', 'contact-form-submit'],
    'Reklama /fotograf-na-svatbu → klik na formulář → poptávka': ['/fotograf-na-svatbu*', '*#poptavka', 'contact-form-submit'],
    'Reklama /svatebni-fotograf* → klik na formulář → poptávka': ['/svatebni-fotograf*', '*#poptavka', 'contact-form-submit'],
    'Začátek vyplňování → poptávka': ['form-start', 'contact-form-submit'],
    'Klik na formulář → začátek vyplňování → poptávka': ['*#poptavka', 'form-start', 'contact-form-submit'],
  },
  segments: ['Česko (bez botů)', 'Česko – mobil'],
  cohorts: ['Návštěvy z Google Ads (celá návštěva)', 'Návštěvy z Meta kampaní (celá návštěva)'],
  minAnnotations: 4,
};

async function get(path) {
  const res = await fetch(`${BASE}/api/websites/${WEBSITE}/${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
  if (!res.ok) throw new Error(`GET ${path} -> HTTP ${res.status}`);
  return res.json();
}

export function compare(expected, actual) {
  const problems = [];
  const goals = new Map(actual.goals.map(g => [g.name, g.parameters]));
  for (const [name, def] of Object.entries(expected.goals)) {
    const g = goals.get(name);
    if (!g) problems.push(`chybí cíl: ${name}`);
    else if (g.type !== def.type || g.value !== def.value) problems.push(`cíl ${name}: ${g.type}:${g.value} ≠ ${def.type}:${def.value}`);
  }
  const funnels = new Map(actual.funnels.map(f => [f.name, f.parameters]));
  for (const [name, steps] of Object.entries(expected.funnels)) {
    const f = funnels.get(name);
    if (!f) {
      problems.push(`chybí trychtýř: ${name}`);
      continue;
    }
    const got = (f.steps || []).map(s => s.value);
    if (JSON.stringify(got) !== JSON.stringify(steps)) problems.push(`trychtýř ${name}: ${got.join(' → ')}`);
    if (f.window !== 1440) problems.push(`trychtýř ${name}: okno ${f.window} min (čekám 1440)`);
  }
  for (const n of expected.segments) if (!actual.segments.includes(n)) problems.push(`chybí segment: ${n}`);
  for (const n of expected.cohorts) if (!actual.cohorts.includes(n)) problems.push(`chybí kohorta: ${n}`);
  if (actual.annotations < expected.minAnnotations) problems.push(`poznámek je ${actual.annotations}, čekám ≥ ${expected.minAnnotations}`);
  return problems;
}

async function main() {
  const [goals, funnels, segments, cohorts, annotations] = await Promise.all([
    get('goals?pageSize=100'),
    get('funnels?pageSize=100'),
    get('segments?type=segment'),
    get('segments?type=cohort'),
    get('annotations?pageSize=100'),
  ]);
  const actual = {
    goals: goals.data,
    funnels: funnels.data,
    segments: segments.data.map(s => s.name),
    cohorts: cohorts.data.map(s => s.name),
    annotations: annotations.count ?? annotations.data.length,
  };
  const problems = compare(EXPECTED, actual);

  // every saved funnel must also compute (stats endpoint), not just exist
  const now = Date.now();
  const startAt = Date.parse('2026-10-06T00:00:00Z');
  for (const f of funnels.data) {
    const r = await get(`funnels/${f.id}/stats?startAt=${startAt}&endAt=${now}&timezone=Europe/Prague`);
    const steps = Array.isArray(r) ? r : r.data || r.steps || [];
    if (!steps.length) problems.push(`trychtýř ${f.name} nevrací kroky`);
  }

  console.log(`cíle ${actual.goals.length}, trychtýře ${actual.funnels.length}, segmenty ${actual.segments.length}, kohorty ${actual.cohorts.length}, poznámky ${actual.annotations}`);
  if (problems.length) {
    console.log('PROBLÉMY:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  console.log('OK – konfigurace odpovídá dokumentaci');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => {
    console.error(e.message);
    process.exit(1);
  });
}

// node --test docs/svatebni-fotograf-cechy/scripts/verify-umami.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPECTED, compare } from './verify-umami.mjs';

function actualFromExpected() {
  return {
    goals: Object.entries(EXPECTED.goals).map(([name, parameters]) => ({ name, parameters: { ...parameters } })),
    funnels: Object.entries(EXPECTED.funnels).map(([name, steps]) => ({
      name,
      parameters: { window: 1440, steps: steps.map(value => ({ type: /^(contact-form|form-)/.test(value) ? 'event' : 'path', value })) },
    })),
    segments: [...EXPECTED.segments],
    cohorts: [...EXPECTED.cohorts],
    annotations: EXPECTED.minAnnotations,
  };
}

test('matching configuration has no problems', () => {
  assert.deepEqual(compare(EXPECTED, actualFromExpected()), []);
});

test('detects a missing goal, a changed goal and a missing cohort', () => {
  const a = actualFromExpected();
  a.goals = a.goals.filter(g => g.name !== 'Odeslaná poptávka');
  a.goals.find(g => g.name === 'Zobrazený ceník').parameters.value = '/cenik';
  a.cohorts = [];
  const p = compare(EXPECTED, a);
  assert.ok(p.includes('chybí cíl: Odeslaná poptávka'));
  assert.ok(p.some(x => x.startsWith('cíl Zobrazený ceník')));
  assert.equal(p.filter(x => x.startsWith('chybí kohorta')).length, 2);
});

test('detects changed funnel steps, window and too few annotations', () => {
  const a = actualFromExpected();
  const f = a.funnels.find(x => x.name.startsWith('Ceník'));
  f.parameters.steps.splice(1, 1);
  f.parameters.window = 60;
  a.annotations = 1;
  const p = compare(EXPECTED, a);
  assert.ok(p.some(x => x.includes('Ceník') && x.includes('→')));
  assert.ok(p.some(x => x.includes('okno 60')));
  assert.ok(p.some(x => x.startsWith('poznámek je 1')));
});

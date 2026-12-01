import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreResponses, resultToCsv, assertQuestionnaireIntegrity } from '../scoring.mjs';
import { ITEMS, REVERSED_ITEMS, SCALES } from '../questionnaire-data.mjs';

const fill = value => Array(60).fill(value);
const sums = result => Object.fromEntries(Object.entries(result.composites).map(([id, value]) => [id, value.sum]));

test('zestig unieke items, vijftien schalen en precies de drie omgepoolde items', () => {
  assert.equal(assertQuestionnaireIntegrity(), true);
  assert.equal(ITEMS.length, 60);
  assert.equal(SCALES.length, 15);
  assert.deepEqual(REVERSED_ITEMS, [19, 27, 38]);
  assert.equal(ITEMS[18].text, 'Ik vertrouw erop dat andere mensen eerlijk tegen mij zullen zijn.');
  assert.equal(ITEMS[26].text, 'Mijn gevoel van eigenwaarde is stabiel.');
  assert.equal(ITEMS[37].text, 'Ik fantaseer er zelden over beroemd en succesvol te zijn.');
});

test('uitsluitend geldige volledige antwoorden worden gescoord', () => {
  for (const invalid of [null, {}, [], fill(1).slice(1), [...fill(1), 1], Array(60)]) assert.throws(() => scoreResponses(invalid), RangeError);
  for (const value of [null, undefined, 0, 6, '3', 2.5, NaN, Infinity]) {
    const response = fill(3); response[18] = value;
    assert.throws(() => scoreResponses(response), RangeError);
  }
});

test('alle neutrale antwoorden: handmatig bepaalde controlewaarden', () => {
  const result = scoreResponses(fill(3));
  assert.ok(Object.values(result.scales).every(scale => scale.sum === 12 && scale.mean === 3));
  assert.deepEqual(sums(result), { extraversie: 48, antagonisme: 96, neuroticisme: 36, grandioos: 132, kwetsbaar: 48 });
  assert.equal(result.total.sum, 180);
});

test('alle enen en alle vijven: ompoling verandert de verwachte som', () => {
  const ones = scoreResponses(fill(1));
  assert.deepEqual(sums(ones), { extraversie: 20, antagonisme: 36, neuroticisme: 32, grandioos: 48, kwetsbaar: 24 });
  assert.equal(ones.total.sum, 72);
  const fives = scoreResponses(fill(5));
  assert.deepEqual(sums(fives), { extraversie: 76, antagonisme: 156, neuroticisme: 40, grandioos: 216, kwetsbaar: 72 });
  assert.equal(fives.total.sum, 288);
});

test('de grenzen 60 en 300 zijn bereikbaar na correcte itemcodering', () => {
  for (const value of [1, 5]) {
    const response = fill(value);
    REVERSED_ITEMS.forEach(id => { response[id - 1] = 6 - value; });
    const result = scoreResponses(response);
    assert.equal(result.total.sum, value * 60);
    assert.ok(Object.values(result.scales).every(scale => scale.sum === value * 4));
  }
});

test('onverschilligheid wordt alleen voor neuroticisme een tweede keer omgekeerd', () => {
  const low = fill(3); const high = fill(3);
  for (const id of [9, 24, 39, 54]) { low[id - 1] = 1; high[id - 1] = 5; }
  const a = scoreResponses(low); const b = scoreResponses(high);
  assert.equal(a.scales.onverschilligheid.sum, 4);
  assert.equal(b.scales.onverschilligheid.sum, 20);
  assert.equal(b.composites.neuroticisme.sum - a.composites.neuroticisme.sum, -16);
  assert.equal(b.composites.grandioos.sum - a.composites.grandioos.sum, 16);
  assert.equal(b.total.sum - a.total.sum, 16);
  for (const id of ['extraversie', 'antagonisme', 'kwetsbaar']) assert.equal(a.composites[id].sum, b.composites[id].sum);
});

test('beide uitersten van neuroticisme zijn bereikbaar', () => {
  for (const value of [1, 5]) {
    const response = fill(3);
    for (const id of [14, 29, 44, 59, 12, 42, 57]) response[id - 1] = value;
    response[26] = 6 - value;
    for (const id of [9, 24, 39, 54]) response[id - 1] = 6 - value;
    assert.equal(scoreResponses(response).composites.neuroticisme.sum, value * 12);
  }
});

test('ieder omgepoold item beïnvloedt uitsluitend de juiste schalen en factoren', () => {
  const baseline = scoreResponses(fill(3));
  const affected = { 19: ['antagonisme', 'kwetsbaar'], 27: ['neuroticisme', 'kwetsbaar'], 38: ['extraversie', 'grandioos'] };
  for (const [id, composites] of Object.entries(affected)) {
    const response = fill(3); response[Number(id) - 1] = 5;
    const result = scoreResponses(response);
    assert.equal(result.total.sum, 178);
    for (const key of Object.keys(result.composites)) {
      assert.equal(result.composites[key].sum - baseline.composites[key].sum, composites.includes(key) ? -2 : 0, `${id}: ${key}`);
    }
  }
});

test('handmatig berekend gemengd antwoordpatroon en onafhankelijk orakel', () => {
  const raw = Array.from({ length: 60 }, (_, i) => (i % 5) + 1);
  const result = scoreResponses(raw);
  // In dit patroon veranderen item 19 (4 naar 2) en 27 (2 naar 4);
  // item 38 blijft 3. De overige schaalwaarden volgen uit vier gelijke waarden.
  const expectedScales = [4, 8, 12, 14, 20, 4, 8, 12, 16, 20, 4, 10, 12, 16, 20];
  assert.deepEqual(SCALES.map(s => result.scales[s.id].sum), expectedScales);
  assert.deepEqual(sums(result), { extraversie: 32, antagonisme: 106, neuroticisme: 34, grandioos: 128, kwetsbaar: 52 });
  assert.equal(result.total.sum, 180);
});

test('somscores vormen de juiste partities voor verschillende antwoordpatronen', () => {
  let seed = 134213;
  for (let n = 0; n < 200; n++) {
    const response = Array.from({ length: 60 }, () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed % 5 + 1; });
    const result = scoreResponses(response);
    assert.equal(result.total.sum, result.composites.grandioos.sum + result.composites.kwetsbaar.sum);
    for (const score of [...Object.values(result.scales), ...Object.values(result.composites), result.total]) {
      assert.ok(score.sum >= score.min && score.sum <= score.max);
      assert.ok(score.mean >= 1 && score.mean <= 5);
    }
    assert.deepEqual(response, result.rawItems);
  }
});

test('CSV bevat één record met ruwe en gecodeerde antwoorden, alle schalen en somscores', () => {
  const response = fill(3); response[18] = 1;
  const result = scoreResponses(response);
  const csv = resultToCsv(result, new Date('2026-12-01T10:00:00Z'));
  assert.ok(csv.startsWith('\uFEFF'));
  const [header, record] = csv.slice(1).trimEnd().split('\r\n').map(line => line.split(';').map(cell => cell.slice(1, -1)));
  assert.equal(header.length, 143); assert.equal(record.length, 143);
  const row = Object.fromEntries(header.map((key, index) => [key, record[index]]));
  assert.equal(row.item_19_antwoord, '1'); assert.equal(row.item_19_gecodeerd, '5');
  assert.equal(row.somscore_neuroticisme, '36'); assert.equal(row.algemeen_narcisme, '182');
});

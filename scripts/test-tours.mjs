import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { collectTours, isUsableTourFeed, loadTourBaseline, normalizeCurated, parseTourDetail, tourPriceStatus } from './collect-tours.mjs';

const curated = JSON.parse(readFileSync(new URL('../config/curated-tours.json', import.meta.url), 'utf8'));
const entries = curated.items.map(normalizeCurated);
const original = entries.filter((item) => item.id !== 'curated-jeonju-craft-experience-paid'
  && item.id !== 'curated-jeonju-traddy-damso-paid'
  && item.id !== 'curated-jeonju-traddy-hanok-stage');
assert.equal(original.length, 8, 'existing curated programs must remain intact');
assert.equal(entries.length, 11, 'include the officially linked paid experiences and the Traddy Hanok Stage performance');
assert.equal(new Set(entries.map((item) => item.id)).size, entries.length);
assert.equal(entries.filter((item) => item.priceStatus === 'paid').length, 1);
assert.match(entries.find((item) => item.id === 'curated-jeonju-craft-experience-paid').priceNote, /무료 표기.*실제 비용/);
assert.equal(entries.filter((item) => item.priceStatus === 'unknown').length, 2,
  'a conflicting price and a performance without a stated fee stay unknown');
assert.equal(entries.filter((item) => item.priceStatus === 'free').length, 8);
assert.ok(entries.every((item) => item.lastCheckedAt === item.checkedAt));
assert.ok(entries.every((item) => item.availabilityStatus === 'unverified'));

assert.equal(tourPriceStatus({ price: '무료' }), 'free');
assert.equal(tourPriceStatus({ price: '1인 10,000원' }), 'paid');
assert.equal(tourPriceStatus({ price: '참가비 1만원' }), 'paid');
assert.equal(tourPriceStatus({ price: '8,000~20,000원' }), 'paid');
assert.equal(tourPriceStatus({ price: '비용 별도 문의' }), 'unknown');
assert.equal(tourPriceStatus({}), 'unknown', 'missing price does not mean free');
assert.equal(tourPriceStatus({ free: true, price: '10,000원' }), 'unknown', 'contradictory source price cannot be labelled free');
assert.equal(tourPriceStatus({ free: true, priceStatus: 'free', price: '10,000원' }), 'unknown');

const paidHtml = '<h3 class="evt_view_title">체험 프로그램</h3><dt>가격</dt><dd>10,000원</dd><div class="evt_view_editor">공예 체험을 진행합니다.</div>';
const freeHtml = '<span class="evt_free"></span><dt>가격</dt><dd>무료</dd><div class="evt_view_editor">무료 체험입니다.</div>';
const unknownHtml = '<h3 class="evt_view_title">미확인 체험</h3><div class="evt_view_editor">참가비는 현장 문의 바랍니다.</div>';
assert.equal(parseTourDetail(paidHtml).priceStatus, 'paid');
assert.equal(parseTourDetail(freeHtml).priceStatus, 'free');
assert.equal(parseTourDetail(unknownHtml).priceStatus, 'unknown');
const conflictingHtml = '<span class="evt_free"></span><h3 class="evt_view_title">가격 혼재</h3><dt>가격</dt><dd>무료</dd><div class="evt_view_editor">참가비 1만원의 실습 재료를 준비하세요.</div>';
assert.equal(parseTourDetail(conflictingHtml).priceStatus, 'unknown', 'explicit free badge conflicts with a priced activity');
assert.equal(normalizeCurated({ title: '미상 가격 투어' }).lastCheckedAt, null, 'generated date cannot masquerade as verification');

const prior = { items: [{
  id: 'jbct-existing', source: 'jbct', title: 'Previously seen culture tour',
  sourceUrl: 'https://example.org/old', price: '무료', free: true,
  checkedAt: '2026-11-17', lastCheckedAt: '2026-11-17'
}] };
const offline = await collectTours({ previousFeed: prior, persist: false,
  autoCollector: async (statuses) => { statuses.push({ source: '전북문화포털', status: 'failed', count: 0, message: 'Fixture network outage' }); return []; } });
const previous = offline.items.find((item) => item.id === 'jbct-existing');
assert.ok(previous, 'a failed source must not erase a previously reviewed item');
assert.equal(previous.lastCheckedAt, '2026-11-17', 'refresh time must not become a fictitious official verification date');
assert.equal(previous.sourceVerificationState, 'source_error');
assert.equal(previous.availabilityStatus, 'unverified');
assert.equal(offline.policy.freeOnly, false);

const genuineZero = await collectTours({ previousFeed: prior, persist: false,
  autoCollector: async (statuses) => { statuses.push({ source: '전북문화포털', status: 'ok', count: 0, message: 'No qualifying active events' }); return []; } });
assert.equal(genuineZero.items.some((item) => item.id === 'jbct-existing'), false,
  'a successful empty fetch must not be disguised as a source outage');

const partial = await collectTours({ previousFeed: prior, persist: false,
  autoCollector: async (statuses) => {
    statuses.push({ source: '전북문화포털', status: 'partial', count: 1, message: 'Some details unavailable' });
    return [{ ...prior.items[0], priceStatus: 'paid', price: '10,000원', free: false, checkedAt: '2026-11-21', lastCheckedAt: '2026-11-21' }];
  } });
assert.equal(partial.items.filter((item) => item.id === 'jbct-existing').length, 1);
assert.equal(partial.items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-21',
  'newly confirmed source record wins over an outage fallback duplicate');

const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'tour-baseline-'));
try {
  const output = path.join(tempRoot, 'public-tours.json');
  const baseline = path.join(tempRoot, 'docs-tours.json');
  const failedCollector = async (statuses) => {
    statuses.push({ source: '전북문화포털', status: 'failed', count: 0, message: 'Fixture network outage' });
    return [];
  };
  const okCollector = (items = []) => async (statuses) => {
    statuses.push({ source: '전북문화포털', status: 'ok', count: items.length, message: 'Fixture success' });
    return items;
  };
  const partialCollector = (items) => async (statuses) => {
    statuses.push({ source: '전북문화포털', status: 'partial', count: items.length, message: 'Fixture partial' });
    return items;
  };

  await assert.rejects(collectTours({ previousFeed: null, output, baseline, persist: true, autoCollector: failedCollector }),
    /이전 정상 투어 기준선이 없고/);
  assert.equal(existsSync(output), false, 'a first-run failure must not publish an empty tour feed');
  assert.equal(existsSync(baseline), false);

  await assert.rejects(collectTours({ previousFeed: { items: 'not-an-array' }, output, baseline, persist: true, autoCollector: failedCollector }),
    /이전 정상 투어 기준선이 없고/);

  // Local refresh (no baseline opt-in) keeps the original public-output-only
  // contract, including a first-run failure that writes curated data.
  await collectTours({ previousFeed: null, output, persist: true, autoCollector: failedCollector });
  assert.equal(existsSync(output), true, 'local refresh still writes public/tours.json');
  assert.equal(existsSync(baseline), false, 'local refresh must not create docs/tours.json');

  const storedBaseline = {
    updatedAt: '2026-11-20T00:00:00Z', checkedAt: '2026-11-20',
    items: prior.items,
    sourceStatus: [{ source: '전북문화포털', status: 'ok', count: 1, message: 'Fixture baseline' }]
  };
  await writeFile(baseline, JSON.stringify(storedBaseline), 'utf8');
  await writeFile(output, JSON.stringify(storedBaseline), 'utf8');
  assert.equal(isUsableTourFeed(storedBaseline), true);
  assert.equal(isUsableTourFeed({ items: storedBaseline.items }), false, 'items alone is not a verified baseline');
  assert.equal(isUsableTourFeed({ ...storedBaseline, sourceStatus: [] }), false, 'an empty sourceStatus is not verified');
  assert.equal(isUsableTourFeed({ ...storedBaseline, sourceStatus: [{ source: '전북문화포털', status: 'partial' }] }), false,
    'a degraded sourceStatus is not a baseline');
  assert.equal(isUsableTourFeed({ ...storedBaseline, items: [] }), true, 'a verified zero-result baseline is usable');
  assert.equal((await loadTourBaseline({ baseline })).updatedAt, storedBaseline.updatedAt,
    'CI reads the persistent baseline from disk');
  assert.equal(await loadTourBaseline({ baseline: path.join(tempRoot, 'missing-baseline.json') }), null,
    'a missing docs baseline is not replaced by public output');

  await writeFile(baseline, JSON.stringify({ ...storedBaseline, sourceStatus: [{ source: '전북문화포털', status: 'partial' }] }), 'utf8');
  assert.equal(await loadTourBaseline({ baseline }), null, 'a degraded docs baseline is rejected even when public output is valid');
  await writeFile(baseline, JSON.stringify({ ...storedBaseline, items: [] }), 'utf8');
  assert.equal((await loadTourBaseline({ baseline })).items.length, 0, 'a healthy zero-result docs baseline is accepted');
  await writeFile(baseline, JSON.stringify(storedBaseline), 'utf8');

  const failed = await collectTours({ previousFeed: await loadTourBaseline({ baseline }), output, baseline, persist: true, autoCollector: failedCollector });
  assert.equal(failed.items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-17');
  assert.deepEqual(JSON.parse(await readFile(baseline, 'utf8')), storedBaseline,
    'a failed refresh must not replace the persistent baseline');
  assert.equal(JSON.parse(await readFile(output, 'utf8')).items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-17');

  const partialItem = { ...prior.items[0], checkedAt: '2026-11-21', lastCheckedAt: '2026-11-21' };
  const partialFeed = await collectTours({ previousFeed: storedBaseline, output, baseline, persist: true, autoCollector: partialCollector([partialItem]) });
  assert.equal(partialFeed.items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-21');
  assert.deepEqual(JSON.parse(await readFile(baseline, 'utf8')), storedBaseline,
    'a partial refresh must keep the last verified baseline');

  const freshItem = { ...prior.items[0], checkedAt: '2026-11-22', lastCheckedAt: '2026-11-22' };
  await collectTours({ previousFeed: storedBaseline, output, baseline, persist: true, autoCollector: okCollector([freshItem]) });
  assert.equal(JSON.parse(await readFile(baseline, 'utf8')).items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-22',
    'a verified refresh replaces the baseline');
  assert.equal(JSON.parse(await readFile(output, 'utf8')).items.find((item) => item.id === 'jbct-existing').lastCheckedAt, '2026-11-22');

  await collectTours({ previousFeed: storedBaseline, output, baseline, persist: true, autoCollector: okCollector([]) });
  assert.equal(JSON.parse(await readFile(baseline, 'utf8')).items.some((item) => item.id === 'jbct-existing'), false,
    'a verified empty result is still a valid baseline');
  assert.equal(JSON.parse(await readFile(output, 'utf8')).items.some((item) => item.id === 'jbct-existing'), false);

  await writeFile(baseline, '{not valid json', 'utf8');
  assert.equal(await loadTourBaseline({ baseline }), null, 'corrupt baseline JSON is rejected');
  await assert.rejects(collectTours({ previousFeed: await loadTourBaseline({ baseline }), output, baseline, persist: true, autoCollector: failedCollector }),
    /이전 정상 투어 기준선이 없고/);
  await collectTours({ previousFeed: null, output, baseline, persist: true, autoCollector: okCollector([]) });
  assert.equal(JSON.parse(await readFile(baseline, 'utf8')).items.some((item) => item.id === 'jbct-existing'), false,
    'a malformed baseline is replaced only by a verified refresh');
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}

console.log('tour pricing, curated IDs, baseline, and verification-date tests passed');

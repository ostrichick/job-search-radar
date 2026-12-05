import assert from 'node:assert/strict';
import { enrichJobsWithKakao } from './kakao-enrichment.mjs';

const base = {
  marketScopes: ['domestic'],
  marketSegment: 'domestic',
  remote: false,
  workplaceMode: 'onsite'
};
const feed = {
  jobs: [
    { ...base, id: 'missing', workAddress: '전북특별자치도 전주시 완산구 전라감영로 55', domesticRegion: { precision: 'city' } },
    { ...base, id: 'road', workAddress: '전북특별자치도 전주시 덕진구 만성북로 21-26', domesticRegion: { lat: 35.8, lon: 127.1, coordinatePrecision: 'road' } },
    { ...base, id: 'known', workAddress: '전북특별자치도 전주시 덕진구 금암동 1', domesticRegion: { lat: 35.84, lon: 127.17, coordinatePrecision: 'address' } },
    { ...base, id: 'remote', remote: true, workplaceMode: 'remote', workAddress: '전북특별자치도 전주시 완산구 전라감영로 55', domesticRegion: null },
    { ...base, id: 'overseas', marketScopes: ['overseas_remote'], marketSegment: 'overseas_remote', workAddress: 'Seoul', domesticRegion: null },
    { ...base, id: 'no-address', domesticRegion: { precision: 'city' } },
    { ...base, id: 'failed', workAddress: '전북특별자치도 완주군 봉동읍 둔산리 924-31', domesticRegion: { precision: 'city' } }
  ]
};

const calls = [];
const geocode = async (address, { key }) => {
  calls.push({ address, key });
  if (address.includes('둔산리')) return null;
  return {
    lat: 35.9, lon: 127.2, precision: 'address', addressType: 'ROAD_ADDR',
    matchedAddress: address, source: 'Kakao Local API', checkedAt: '2026-12-05T00:00:00.000Z'
  };
};

const enriched = await enrichJobsWithKakao(feed, { key: 'test-key', geocode, concurrency: 2 });
assert.equal(calls.length, 3, 'only jobs without address-level coordinates are queried');
assert.ok(calls.every((call) => call.key === 'test-key'));
const byId = Object.fromEntries(enriched.jobs.map((job) => [job.id, job]));
assert.equal(byId.missing.domesticRegion.coordinatePrecision, 'address');
assert.equal(byId.road.domesticRegion.coordinatePrecision, 'address', 'road coordinates are replaced');
assert.equal(byId.known.domesticRegion.coordinatePrecision, 'address');
assert.equal(byId.failed.domesticRegion.coordinatePrecision, undefined, 'failed lookups stay unknown');
assert.equal(feed.jobs[0].domesticRegion.lat, undefined, 'the source feed is not mutated');

calls.length = 0;
await enrichJobsWithKakao(feed, { key: 'test-key', geocode, concurrency: 2 });
assert.equal(calls.length, 3, 'there is no cross-request TTL cache');

const noKey = await enrichJobsWithKakao(feed, { key: '', geocode });
assert.equal(noKey, feed, 'no key leaves the feed untouched');

console.log('Kakao enrichment tests passed');

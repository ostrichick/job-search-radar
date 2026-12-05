import assert from 'node:assert/strict';
import { geocodeAddressKakao } from './kakao-geocoder.mjs';

const response = (documents) => ({ ok: true, json: async () => ({ documents }) });
const doc = (overrides = {}) => ({
  address_type: 'ROAD_ADDR',
  x: '127.145886405287',
  y: '35.8165952746453',
  address_name: '전북특별자치도 전주시 완산구 전라감영로 55',
  road_address: { address_name: '전북특별자치도 전주시 완산구 전라감영로 55', main_building_no: '55', sub_building_no: '' },
  ...overrides
});

const calls = [];
const mockFetch = (documents) => async (url, options) => {
  calls.push({ url: String(url), auth: options.headers.Authorization });
  return response(documents);
};

const road = await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key', fetchImpl: mockFetch([doc()]), now: '2026-12-05T00:00:00.000Z'
});
assert.equal(road.precision, 'address');
assert.equal(road.lat, 35.8165952746453);
assert.equal(road.lon, 127.145886405287);
assert.equal(road.addressType, 'ROAD_ADDR');
assert.match(calls[0].url, /analyze_type=exact/);
assert.equal(calls[0].auth, 'KakaoAK test-key');

const parcel = await geocodeAddressKakao('전북특별자치도 완주군 봉동읍 둔산리 924-31', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_type: 'REGION_ADDR',
    x: '127.132120711566',
    y: '35.9601779454944',
    address_name: '전북특별자치도 완주군 봉동읍 둔산리 924-31',
    road_address: null
  })])
});
assert.equal(parcel.addressType, 'REGION_ADDR');
assert.equal(parcel.lat, 35.9601779454944);

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key', fetchImpl: mockFetch([doc({ address_type: 'ROAD' })])
}), null, 'road-centre results must be rejected');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key', fetchImpl: mockFetch([doc({ address_type: 'REGION' })])
}), null, 'region-centre results must be rejected');

const eupLot = await geocodeAddressKakao('전북특별자치도 완주군 봉동읍 870-4', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_type: 'REGION_ADDR',
    address_name: '전북특별자치도 완주군 봉동읍 870-4',
    road_address: null
  })])
});
assert.equal(eupLot?.addressType, 'REGION_ADDR', 'an eup/myeon lot address must be accepted');

const mountainLot = await geocodeAddressKakao('전북특별자치도 전주시 덕진구 원동 산 189-16', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_type: 'REGION_ADDR',
    address_name: '전북특별자치도 전주시 덕진구 원동 산 189-16',
    road_address: null
  })])
});
assert.equal(mountainLot?.addressType, 'REGION_ADDR', 'a mountain lot address must be accepted');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_name: '전북특별자치도 전주시 완산구 전라감영로 550',
    road_address: { address_name: '전북특별자치도 전주시 완산구 전라감영로 550', main_building_no: '550' }
  })])
}), null, 'a longer building number must be rejected (55 vs 550)');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_name: '전북특별자치도 전주시 완산구 전라감영로 55-1',
    road_address: { address_name: '전북특별자치도 전주시 완산구 전라감영로 55-1', main_building_no: '55', sub_building_no: '1' }
  })])
}), null, 'a sub-building number must be rejected when the query has none (55 vs 55-1)');

const subBuilding = await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55-1', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_name: '전북특별자치도 전주시 완산구 전라감영로 55-1',
    road_address: { address_name: '전북특별자치도 전주시 완산구 전라감영로 55-1', main_building_no: '55', sub_building_no: '1' }
  })])
});
assert.equal(subBuilding?.addressType, 'ROAD_ADDR', 'a matching sub-building number must be accepted');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 덕진구 금암동 12', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_type: 'REGION_ADDR',
    address_name: '전북특별자치도 전주시 덕진구 금암동 123',
    road_address: null
  })])
}), null, 'a longer lot number must be rejected (12 vs 123)');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key',
  fetchImpl: mockFetch([doc({
    address_name: '전북특별자치도 전주시 완산구 전라감영로 57',
    road_address: { address_name: '전북특별자치도 전주시 완산구 전라감영로 57', main_building_no: '57' }
  })])
}), null, 'a different building number must be rejected');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key',
  fetchImpl: mockFetch([doc(), doc({ x: '127.2', y: '35.9' })])
}), null, 'ambiguous coordinates must be rejected');

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key', fetchImpl: async () => ({ ok: false, status: 429 })
}), null);

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', {
  key: 'test-key', fetchImpl: async () => { throw new Error('timeout'); }
}), null);

assert.equal(await geocodeAddressKakao('전북특별자치도 전주시 완산구 전라감영로 55', { key: '' }), null);
assert.equal(await geocodeAddressKakao('전북특별자치도 전주시', { key: 'test-key' }), null);

console.log('Kakao geocoder tests passed');

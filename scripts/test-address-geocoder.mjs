import assert from 'node:assert/strict';
import { addressCacheKey, addressQuery, geocodeAddress } from './address-geocoder.mjs';

assert.equal(addressCacheKey('  전북  전주시\n덕진구  '), '전북 전주시 덕진구');
assert.equal(addressQuery('전북 전주시 완산구 홍산남로 59-19,202호'), '전북 전주시 완산구 홍산남로 59-19');
assert.equal(addressQuery('전북 전주시 완산구 용머리로 73, 2층 핵심인재평생교육원'), '전북 전주시 완산구 용머리로 73');

const calls = [];
const mockFetch = async (url) => {
  calls.push(String(url));
  return {
    ok: true,
    json: async () => [{
      lat: '35.8426855', lon: '127.0576629', category: 'highway', type: 'unclassified',
      addresstype: 'unclassified', display_name: '안전로, 덕진구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '안전로' }
    }]
  };
};
const result = await geocodeAddress('전북 전주시 덕진구 안전로 154, 3층 305호', {
  fetchImpl: mockFetch, now: '2026-11-10T00:00:00.000Z'
});
assert.equal(result.precision, 'road');
assert.equal(result.lat, 35.8426855);
assert.equal(result.checkedAt, '2026-11-10T00:00:00.000Z');
assert.match(calls[0], /street=%EC%95%88%EC%A0%84%EB%A1%9C/);

const residentialRoad = await geocodeAddress('전북 전주시 덕진구 시천로 65', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '35.8626783', lon: '127.1147511', category: 'highway', type: 'residential',
      addresstype: 'residential', display_name: '시천로, 덕진구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '시천로' }
    }]
  })
});
assert.equal(residentialRoad.precision, 'road', 'a residential road result without a house number is road-level, not an address');

const matchingAddress = await geocodeAddress('전북 전주시 덕진구 만성중앙로 55', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '35.8426455', lon: '127.0778802', category: 'building', type: 'house',
      addresstype: 'house', display_name: '만성중앙로 55, 덕진구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '만성중앙로', house_number: '55' }
    }]
  })
});
assert.equal(matchingAddress.precision, 'address');
assert.equal(matchingAddress.lat, 35.8426455);

const wrongBuildingNumber = await geocodeAddress('전북 전주시 덕진구 만성중앙로 55', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '35.8448524', lon: '127.0743233', category: 'building', type: 'house',
      addresstype: 'house', display_name: '만성중앙로 11, 덕진구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '만성중앙로', house_number: '11' }
    }]
  })
});
assert.equal(wrongBuildingNumber, null, 'a different building number must not be cached as this address');

const wrongRoad = await geocodeAddress('전북 전주시 덕진구 만성중앙로 55', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '35.8448524', lon: '127.0743233', category: 'building', type: 'house',
      addresstype: 'house', display_name: '홍산북로 15, 완산구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '홍산북로', house_number: '15' }
    }]
  })
});
assert.equal(wrongRoad, null, 'a result on another road must not be accepted for the requested workplace');

const wrongDistrict = await geocodeAddress('전북 전주시 덕진구 안전로 154', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '37.5', lon: '127.0', category: 'building', type: 'house',
      addresstype: 'house', display_name: '안전로 154, 강남구, 서울특별시, 대한민국',
      address: { country_code: 'kr', road: '안전로', house_number: '154', city: '서울특별시', city_district: '강남구' }
    }]
  })
});
assert.equal(wrongDistrict, null, 'the same road and number in another city/district must be rejected');

const buildingWithoutNumber = await geocodeAddress('전북 전주시 덕진구 만성중앙로 55', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{
      lat: '35.8448524', lon: '127.0743233', category: 'building', type: 'building',
      addresstype: 'building', display_name: '만성중앙로, 덕진구, 전주시, 대한민국',
      address: { country_code: 'kr', road: '만성중앙로' }
    }]
  })
});
assert.equal(buildingWithoutNumber, null, 'a building result without a confirmed house number is not an address-level point');

const outsideKorea = await geocodeAddress('Somewhere', {
  fetchImpl: async () => ({
    ok: true,
    json: async () => [{ lat: '40.0', lon: '127.0', address: { country_code: 'us' } }]
  })
});
assert.equal(outsideKorea, null);

console.log('address geocoder tests passed');

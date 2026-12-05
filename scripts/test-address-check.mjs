import assert from 'node:assert/strict';
import { addressCheckState, hasWorkplaceAddress } from '../public/munseong/address-check.js';

assert.equal(hasWorkplaceAddress('전주시 덕진구 백제대로 567'), true);
assert.equal(hasWorkplaceAddress('전북 완주군 상림리 산 12'), true, 'mountain lot counts as a workplace address');
assert.equal(hasWorkplaceAddress('서울특별시 구로구 디지털로３０길 ２８'), true, 'full-width digits are normalized');
assert.equal(hasWorkplaceAddress('전주시'), false);
assert.equal(hasWorkplaceAddress(''), false);

const domestic = { marketScopes: ['domestic'], remote: false, workplaceMode: 'onsite' };
const withCoords = (job) => ({ ...job, domesticRegion: { lat: 35.8, lon: 127.1, coordinatePrecision: 'address' } });

assert.equal(addressCheckState({ ...domestic, marketScopes: ['overseas_remote'], workAddress: '서울 어딘가' }), '', 'non-domestic cards are never flagged');
assert.equal(addressCheckState({ ...domestic, remote: true, workplaceMode: 'remote', workAddress: '' }), '', 'pure remote cards are never flagged');
assert.equal(addressCheckState({ ...domestic, workAddress: '' }), 'missing', 'no address');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시' }), 'missing', 'city-only address');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시 완산구 전라감영로 55' }), 'unverified', 'road address without coordinates');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시 완산구 중앙동4가 1-6' }), 'unverified', 'lot address ending in 가 is geocodable');
assert.equal(addressCheckState({ ...domestic, workAddress: '전북 완주군 상림리 산 12' }), 'unverified', 'mountain lot address is geocodable');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시 덕진구 백제대로 567', domesticRegion: { lat: 35.84, lon: 127.13, coordinatePrecision: 'address' } }), '', 'road address with coordinates');
assert.equal(addressCheckState(withCoords({ ...domestic, workAddress: '전북 완주군 상림리 산 12' })), '', 'mountain lot with coordinates');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시 덕진구 백제대로 567', domesticRegion: { lat: 35.84 } }), 'unverified', 'latitude only');
assert.equal(addressCheckState({ ...domestic, workAddress: '전주시 덕진구 백제대로 567', domesticRegion: { lat: 35.84, lon: 127.13, coordinatePrecision: 'city' } }), 'unverified', 'city precision is not an address coordinate');
assert.equal(addressCheckState({ ...domestic, workAddress: '서울특별시 구로구 디지털로３０길 ２８' }), 'unverified', 'full-width digits are normalized like the geocoder (geocodable, no coords)');
assert.equal(addressCheckState(withCoords({ ...domestic, workAddress: '서울특별시 구로구 디지털로３０길 ２８' })), '', 'full-width digits with coordinates are clean');
assert.equal(addressCheckState({ ...domestic, remote: false, workplaceMode: 'hybrid', workAddress: '전주시 덕진구 백제대로 567', domesticRegion: { lat: 35.84, lon: 127.13, coordinatePrecision: 'address' } }), '', 'hybrid with address coordinates');
console.log('address check state tests passed');

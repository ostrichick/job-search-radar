import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export const ADDRESS_CACHE_FILE = 'config/address-coordinates.json';

export function addressCacheKey(value) {
  return String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
}

export function addressQuery(value) {
  return addressCacheKey(value)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s*(?:\(주\)|주식회사|㈜)\s*/g, ' ')
    .replace(/,\s*(?:\d+층|\d+호|\d+-\d+호|지하\s*\d+층).*$/u, '')
    .replace(/\s*\d+층.*$/u, ' ')
    .replace(/\s*\.\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function loadAddressCache(file) {
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveAddressCache(file, cache) {
  const sorted = Object.fromEntries(Object.entries(cache).sort(([a], [b]) => a.localeCompare(b, 'ko')));
  const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
    await fs.rename(temporary, file);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

function addressParts(value) {
  const clean = addressQuery(value);
  const city = clean.match(/([가-힣]+(?:시|군))/)?.[1] || '';
  const district = clean.match(/([가-힣]+구)/)?.[1] || '';
  const road = clean.match(/([가-힣A-Za-z0-9]+(?:대로|로|길)\s*\d+(?:-\d+)?)/)?.[1] || '';
  const neighborhood = clean.match(/([가-힣0-9]+(?:동|읍|면|리)\s*\d+(?:-\d+)?)/)?.[1] || '';
  return { clean, city, district, road, neighborhood };
}

let lastGeocodeRequestAt = 0;
async function nominatimSearch(params, { fetchImpl, timeoutMs }) {
  const waitMs = 1100 - (Date.now() - lastGeocodeRequestAt);
  if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
  lastGeocodeRequestAt = Date.now();
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({ ...params, format: 'jsonv2', limit: '1', countrycodes: 'kr', addressdetails: '1' }).toString();
  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'ko',
      'User-Agent': 'job-search-radar/1.0 (personal job dashboard; address geocoding cache)'
    },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);
  const data = await response.json();
  return Array.isArray(data) ? data[0] : null;
}

function normalizeToken(value) {
  return String(value || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

// Reject a Nominatim result that describes a different road/building than the
// requested workplace address. A road-level match is allowed to come back as
// precision "road" (the dashboard never uses it for distance), but it must never
// be accepted as an address-level coordinate.
export function matchesRequestedAddress(result, { road = '', neighborhood = '', city = '', district = '' } = {}) {
  const target = road || neighborhood;
  if (!target) return false;
  const parsed = target.match(/^(.+?)\s*(?:산\s*)?(\d+(?:-\d+)?)$/);
  if (!parsed) return false;
  const [, requestedName, requestedNumber] = parsed;
  const details = result?.address || {};
  const returnedName = road
    ? details.road
    : (details.neighbourhood || details.suburb || details.quarter || details.village || '');
  if (!returnedName || normalizeToken(returnedName) !== normalizeToken(requestedName)) return false;
  const returnedNumber = String(details.house_number || '').trim();
  if (returnedNumber && normalizeToken(returnedNumber) !== normalizeToken(requestedNumber)) return false;
  // The returned point must sit in the same city/county and district as the
  // requested workplace; a same-named road in another region is a different site.
  const administrative = normalizeToken([
    details.province, details.state, details.region, details.city, details.town,
    details.municipality, details.county, details.city_district, details.district,
    details.borough, result?.display_name
  ].filter(Boolean).join(' '));
  if (city && !administrative.includes(normalizeToken(city))) return false;
  if (district && !administrative.includes(normalizeToken(district))) return false;
  return true;
}

export async function geocodeAddress(address, { fetchImpl = fetch, timeoutMs = 15000, now = new Date().toISOString() } = {}) {
  const { clean, city, district, road, neighborhood } = addressParts(address);
  if (!clean) return null;
  const variants = [];
  if (road) {
    variants.push({ street: road, ...(city ? { city } : {}), ...(district ? { county: district } : {}), country: 'South Korea' });
  } else if (neighborhood) {
    variants.push({ street: neighborhood, ...(city ? { city } : {}), ...(district ? { county: district } : {}), country: 'South Korea' });
  }
  const withoutProvince = clean.replace(/^(?:전북특별자치도|전라북도|전북)\s*/, '').replace(/\s*,\s*.*$/, '');
  if (withoutProvince && withoutProvince !== clean) variants.push({ q: withoutProvince });
  variants.push({ q: clean.replace(/\s*,\s*.*$/, '') });
  let result = null;
  for (const variant of variants) {
    result = await nominatimSearch(variant, { fetchImpl, timeoutMs });
    if (result) break;
  }
  const lat = Number(result?.lat);
  const lon = Number(result?.lon);
  const countryCode = String(result?.address?.country_code || '').toLowerCase();
  if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
      lat < 33 || lat > 39 || lon < 124 || lon > 132 || (countryCode && countryCode !== 'kr')) return null;
  const type = String(result?.addresstype || result?.type || '').toLowerCase();
  if (!matchesRequestedAddress(result, { road, neighborhood, city, district })) return null;
  const hasHouseNumber = Boolean(result?.address?.house_number);
  const roadLike = result?.category === 'highway' || ['road', 'street', 'footway', 'pedestrian', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'residential', 'service', 'living_street', 'motorway'].includes(type);
  const precision = hasHouseNumber || ['house', 'building', 'apartments'].includes(type)
    ? 'address'
    : roadLike
      ? 'road'
      : 'neighbourhood';
  // Address precision requires the building number to be confirmed by the
  // provider; otherwise the point is only the road/building centroid.
  if (precision === 'address' && !hasHouseNumber) return null;
  return {
    lat, lon,
    displayName: String(result?.display_name || clean).slice(0, 300),
    precision,
    source: 'OpenStreetMap Nominatim address search',
    checkedAt: now
  };
}

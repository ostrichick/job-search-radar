const ADDRESS_TYPES = new Set(['ROAD_ADDR', 'REGION_ADDR']);
const KAKAO_ADDRESS_URL = 'https://dapi.kakao.com/v2/local/search/address.json';

export function normalizeAddress(value) {
  return String(value || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

function coreAddress(value) {
  const text = String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  const city = text.match(/([가-힣]{2,}(?:시|군|구))/)?.[1] || '';
  const district = text.match(/([가-힣]{2,}구)/)?.[1] || '';
  const road = text.match(/([가-힣0-9]+(?:로|길))\s*(\d+(?:-\d+)?)/);
  if (road) {
    return {
      token: `${road[1]} ${road[2]}`,
      city,
      district,
      query: text.slice(0, road.index + road[0].length).trim()
    };
  }
  const lot = text.match(/([가-힣0-9]+(?:동|리|가|읍|면))\s*(산\s*)?(\d+(?:-\d+)?)/);
  if (lot) {
    const mountain = lot[2] ? '산 ' : '';
    return {
      token: `${lot[1]} ${mountain}${lot[3]}`.replace(/\s+/g, ' ').trim(),
      city,
      district,
      query: text.slice(0, lot.index + lot[0].length).trim()
    };
  }
  return null;
}

function documentText(doc) {
  return [
    doc.address_name,
    doc.road_address?.address_name,
    doc.address?.address_name
  ].filter(Boolean).join(' ');
}

function matchesCore(doc, core) {
  const text = normalizeAddress(documentText(doc));
  const needle = normalizeAddress(core.token);
  let index = text.indexOf(needle);
  while (index >= 0) {
    const after = text.slice(index + needle.length);
    // "55" must not match "550" or "55-1"; the extra digits belong to another address.
    if (!/^\d/.test(after) && !/^-\d/.test(after)) {
      if (core.city && !text.includes(normalizeAddress(core.city))) return false;
      if (core.district && !text.includes(normalizeAddress(core.district))) return false;
      return true;
    }
    index = text.indexOf(needle, index + 1);
  }
  return false;
}

export async function geocodeAddressKakao(address, {
  fetchImpl = fetch,
  key = process.env.KAKAO_REST_API_KEY,
  timeoutMs = 3000,
  now = new Date().toISOString()
} = {}) {
  const query = String(address || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  const core = coreAddress(query);
  if (!key || !query || !core) return null;

  const url = new URL(KAKAO_ADDRESS_URL);
  url.search = new URLSearchParams({ query: core.query || query, analyze_type: 'exact', size: '5' }).toString();
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { Authorization: `KakaoAK ${key}` },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  let data;
  try { data = await response.json(); } catch { return null; }

  const documents = (Array.isArray(data?.documents) ? data.documents : [])
    .filter((doc) => ADDRESS_TYPES.has(doc.address_type))
    .filter((doc) => matchesCore(doc, core));
  const unique = new Map(documents.map((doc) => [`${doc.x},${doc.y}`, doc]));
  if (unique.size !== 1) return null;

  const doc = [...unique.values()][0];
  const lat = Number(doc.y);
  const lon = Number(doc.x);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    lat,
    lon,
    precision: 'address',
    addressType: doc.address_type,
    matchedAddress: doc.address_name || doc.road_address?.address_name || query,
    source: 'Kakao Local API',
    checkedAt: now
  };
}

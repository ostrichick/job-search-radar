import { geocodeAddressKakao } from './kakao-geocoder.mjs';

const ADDRESS_COORDINATE_PRECISIONS = new Set(['address', 'building', 'exact', 'coordinates']);

export function hasAddressCoordinates(region) {
  return Number.isFinite(region?.lat) && Number.isFinite(region?.lon)
    && ADDRESS_COORDINATE_PRECISIONS.has(region?.coordinatePrecision || '');
}

export function isKakaoTarget(job) {
  if (!job?.workAddress) return false;
  if (job.workplaceMode === 'remote' || job.remote === true) return false;
  if (!(job.marketScopes || []).includes('domestic')) return false;
  return !hasAddressCoordinates(job.domesticRegion);
}

// Coordinates are resolved live for the current response and never written to
// disk. There is deliberately no cross-request cache.
export async function enrichJobsWithKakao(feed, {
  key = process.env.KAKAO_REST_API_KEY,
  fetchImpl = fetch,
  concurrency = 8,
  geocode = geocodeAddressKakao
} = {}) {
  if (!key || !Array.isArray(feed?.jobs)) return feed;
  const jobs = feed.jobs.map((job) => ({ ...job }));
  const targets = jobs.filter(isKakaoTarget);
  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), targets.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= targets.length) return;
      const job = targets[index];
      let result = null;
      try {
        result = await geocode(job.workAddress, { key, fetchImpl });
      } catch {
        result = null;
      }
      if (!result) continue;
      job.domesticRegion = {
        ...(job.domesticRegion || {}),
        lat: result.lat,
        lon: result.lon,
        coordinatePrecision: 'address',
        coordinateLabel: job.workAddress,
        coordinateSource: result.source,
        coordinateCheckedAt: result.checkedAt,
        coordinateAddressType: result.addressType
      };
    }
  });
  await Promise.all(workers);
  return { ...feed, jobs };
}

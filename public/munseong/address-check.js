const ROAD_ADDRESS = /([가-힣0-9]+(?:로|길))\s*(\d+(?:-\d+)?)/;
const LOT_ADDRESS = /([가-힣0-9]+(?:동|리|가|읍|면))\s*(산\s*)?(\d+(?:-\d+)?)/;
const ADDRESS_PRECISIONS = new Set(['address', 'building', 'exact', 'coordinates']);

// Single source of truth for "does this workplace address have a building
// number the geocoder can resolve?". Mirrors the Kakao geocoder rules and
// normalizes full-width digits first.
export function hasWorkplaceAddress(value) {
  const address = String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  return ROAD_ADDRESS.test(address) || LOT_ADDRESS.test(address);
}

export function addressCheckState(job) {
  if (!job || !Array.isArray(job.marketScopes) || !job.marketScopes.includes('domestic')) return '';
  if (job.remote && !/hybrid/i.test(job.workplaceMode || '')) return '';
  if (!hasWorkplaceAddress(job.workAddress)) return 'missing';
  const region = job.domesticRegion || {};
  const hasAddressCoordinates = Number.isFinite(region.lat)
    && Number.isFinite(region.lon)
    && ADDRESS_PRECISIONS.has(region.coordinatePrecision || '');
  return hasAddressCoordinates ? '' : 'unverified';
}

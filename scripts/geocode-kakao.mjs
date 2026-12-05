import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADDRESS_CACHE_FILE, addressCacheKey, loadAddressCache, saveAddressCache } from './address-geocoder.mjs';
import { geocodeAddressKakao } from './kakao-geocoder.mjs';
import { hasAddressCoordinates } from './kakao-enrichment.mjs';
import { formatFeedBaseline } from './format-feed-baseline.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const envText = fs.readFileSync(path.join(root, '.env.local'), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
} catch { /* .env.local is optional */ }
const args = process.argv.slice(2);
const feedPath = path.resolve(args.find((arg) => !arg.startsWith('--') && !/^\d+$/.test(arg)) || path.join(root, 'data/jobs.json'));
const concurrency = Math.max(1, Number(args.find((arg) => /^\d+$/.test(arg)) || 8));
const force = args.includes('--force');
const key = process.env.KAKAO_REST_API_KEY;
if (!key) {
  console.log('KAKAO_REST_API_KEY is not set; skipped Kakao geocoding');
  process.exit(0);
}

const feed = JSON.parse(fs.readFileSync(feedPath, 'utf8'));
const cache = await loadAddressCache(path.join(root, ADDRESS_CACHE_FILE));
const targets = (feed.jobs || []).filter((job) => job.workAddress
  && (job.marketScopes || []).includes('domestic')
  && job.workplaceMode !== 'remote'
  && (force || !(hasAddressCoordinates(job.domesticRegion) && /Kakao/.test(job.domesticRegion?.coordinateSource || ''))));

let cursor = 0;
let matched = 0;
const now = new Date().toISOString();
const workers = Array.from({ length: Math.min(concurrency, targets.length) }, async () => {
  while (true) {
    const index = cursor;
    cursor += 1;
    if (index >= targets.length) return;
    const job = targets[index];
    let result = null;
    try {
      result = await geocodeAddressKakao(job.workAddress, { key, now });
    } catch {
      result = null;
    }
    if (result) {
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
      cache[addressCacheKey(job.workAddress)] = {
        lat: result.lat,
        lon: result.lon,
        precision: 'address',
        displayName: result.matchedAddress,
        addressType: result.addressType,
        source: result.source,
        checkedAt: result.checkedAt
      };
      matched += 1;
    } else if (!hasAddressCoordinates(job.domesticRegion)) {
      delete job.domesticRegion?.lat;
      delete job.domesticRegion?.lon;
      delete job.domesticRegion?.coordinatePrecision;
      delete job.domesticRegion?.coordinateLabel;
      delete job.domesticRegion?.coordinateSource;
      delete job.domesticRegion?.coordinateCheckedAt;
      delete job.domesticRegion?.coordinateAddressType;
    }
  }
});
await Promise.all(workers);
await saveAddressCache(path.join(root, ADDRESS_CACHE_FILE), cache);
const formatted = /docs[\\/]jobs\.json$/.test(feedPath)
  ? formatFeedBaseline(feed)
  : JSON.stringify(feed, null, 2) + '\n';
const temporary = `${feedPath}.${process.pid}.tmp`;
try {
  fs.writeFileSync(temporary, formatted);
  fs.renameSync(temporary, feedPath);
} finally {
  fs.rmSync(temporary, { force: true });
}
console.log(`Kakao geocoding: ${matched}/${targets.length} matched in ${feedPath}`);

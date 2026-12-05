import assert from 'node:assert/strict';
import fs from 'node:fs';
import { recommendationCollapseRisk } from './collect-jobs.mjs';
import { isDefaultRecommendation as recommendationRule } from '../public/munseong/recommendation-rules.js';
import { getProfile } from '../public/munseong/profiles.js';
import { validatePublicFeed } from '../public/munseong/backup-rules.js';

const recommendationProfile = getProfile('munseong');
const target = process.argv[2] || './data/jobs.json';
const feed = JSON.parse(fs.readFileSync(target, 'utf8'));
const baselineTarget = process.argv[3] || '';
let baseline = null;
if (baselineTarget && fs.existsSync(baselineTarget)) {
  try { baseline = JSON.parse(fs.readFileSync(baselineTarget, 'utf8')); } catch { baseline = null; }
}
assert.ok(Array.isArray(feed.jobs) && feed.jobs.length > 0, 'feed must contain jobs');
// Same schema gate as the browser loader; one bad record would blank the site.
validatePublicFeed(feed);
assert.ok(feed.sourceMetrics && typeof feed.sourceMetrics === 'object' && !Array.isArray(feed.sourceMetrics),
  'feed must persist sourceMetrics for long-term source quality tracking');
if (feed.collectionGaps !== undefined) {
  assert.ok(Array.isArray(feed.collectionGaps), 'collectionGaps must be an array when present');
  const gapSources = new Set();
  for (const gap of feed.collectionGaps) {
    assert.ok(gap && typeof gap === 'object', 'collection gap must be an object');
    assert.ok(gap.source, 'collection gap must name its source');
    assert.ok(!gapSources.has(gap.source), `collection gap source must be unique: ${gap.source}`);
    gapSources.add(gap.source);
    assert.ok(['not_configured', 'manual_import', 'manual_only', 'access_restricted'].includes(gap.status),
      `${gap.source} collection gap must use a supported status`);
    assert.ok(gap.label && gap.reason && gap.alternative, `${gap.source} collection gap must explain status and alternative`);
    assert.ok(Array.isArray(gap.markets) && gap.markets.length > 0, `${gap.source} collection gap must identify affected markets`);
    assert.ok(gap.markets.every((market) => ['overseas_remote', 'domestic'].includes(market)),
      `${gap.source} collection gap markets must use known market scopes`);
  }
}
assert.ok(feed.recommendationSummary && typeof feed.recommendationSummary === 'object',
  'feed must persist recommendationSummary');
assert.ok(Number.isInteger(feed.recommendationPolicyVersion) && feed.recommendationPolicyVersion >= 1,
  'feed must persist recommendationPolicyVersion');
const roleFitRecommendationPolicy = feed.recommendationPolicyVersion >= 3;
assert.ok(feed.locationReference && typeof feed.locationReference === 'object', 'feed must persist the domestic distance reference');
assert.equal(feed.locationReference.label, '전북특별자치도 전주시 덕진구 산정동', 'distance reference must remain the user-selected Sanjeong-dong baseline');
assert.ok(Number.isFinite(feed.locationReference.lat) && Number.isFinite(feed.locationReference.lon), 'distance reference must use reproducible coordinates');
assert.equal(feed.locationReference.distanceMethod, 'haversine_straight_line', 'distance contract must explicitly remain straight-line Haversine');
assert.ok(Array.isArray(feed.domesticProvinceOptions) && feed.domesticProvinceOptions.length > 0,
  'feed must persist the current official domestic province options');
assert.ok(feed.domesticProvinceOptions.includes('전남광주통합특별시'),
  'current domestic province options must reflect the 2026-07-01 Jeonnam-Gwangju integration');
assert.ok(!feed.domesticProvinceOptions.includes('광주광역시') && !feed.domesticProvinceOptions.includes('전라남도'),
  'retired province names must not remain as current domestic filter options');

const ids = feed.jobs.map((job) => job.id);
const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
assert.equal(duplicateIds.length, 0, `stable job ids must be unique: ${duplicateIds.map((id) => {
  const rows = feed.jobs.filter((job) => job.id === id);
  return `${id} (${rows.map((job) => `${job.source}/${job.listingStatus}/${job.title}`.slice(0, 120)).join(' | ')})`;
}).join('; ')}`);
const localBoardSources = new Set(['알바몬', '알바천국', '잡코리아', '사람인', '인크루트']);

for (const job of feed.jobs) {
  assert.ok(job.sourceEvidenceRefreshability !== 'public_html_structured_data' || !/API/i.test(job.listingReason || ''),
    `${job.id} HTML listing evidence must not claim API`);
  assert.ok(['remote', 'hybrid', 'onsite', 'unknown'].includes(job.workplaceMode), `${job.id} workplaceMode must use the canonical enum`);
  assert.equal(Boolean(job.remote), job.workplaceMode === 'remote', `${job.id} remote boolean must agree with canonical workplaceMode`);
  assert.ok(Array.isArray(job.marketScopes) && job.marketScopes.length > 0, `${job.id} must declare at least one market scope`);
  assert.ok(job.marketScopes.every((scope) => ['overseas_remote', 'domestic'].includes(scope)), `${job.id} market scopes must use the supported contract`);
  if (job.workplaceMode === 'remote') {
    assert.deepEqual(job.marketScopes, ['overseas_remote'],
      `${job.id} fully remote work must stay in the overseas/remote market even when Korea is an eligibility region`);
    assert.equal(job.domesticRegion, null,
      `${job.id} fully remote work must not expose eligibility geography as a domestic workplace`);
  }
  if (job.marketScopes.includes('domestic')) {
    assert.notEqual(job.workplaceMode, 'remote', `${job.id} domestic discovery must represent an onsite/hybrid workplace`);
    assert.ok(job.domesticRegion && typeof job.domesticRegion === 'object', `${job.id} domestic discovery requires structured region evidence`);
    assert.equal(job.domesticRegion.country, '대한민국', `${job.id} domestic region must resolve to Korea`);
    assert.ok(job.domesticRegion.evidenceLevel, `${job.id} domestic region must explain its evidence level`);
    assert.ok(['source_structured', 'source_text', 'derived_alias', 'country_code'].includes(job.domesticRegion.evidenceLevel),
      `${job.id} domestic region evidence must use the supported precision contract`);
    assert.ok(['country', 'province', 'city', 'district', 'neighborhood', 'address', 'exact'].includes(job.domesticRegion.precision),
      `${job.id} domestic region precision must use the supported hierarchy`);
    if (['onsite', 'hybrid'].includes(job.workplaceMode) && !['archived_missing', 'source_error'].includes(job.listingStatus)) {
      assert.ok(job.domesticRegion.province, `${job.id} commute-relevant domestic workplace must resolve at least to province level`);
    }
    if (job.domesticRegion.province) {
      assert.ok(feed.domesticProvinceOptions.includes(job.domesticRegion.province),
        `${job.id} domestic province must belong to the current official province hierarchy`);
    }
    const hasLat = job.domesticRegion.lat !== undefined && job.domesticRegion.lat !== null;
    const hasLon = job.domesticRegion.lon !== undefined && job.domesticRegion.lon !== null;
    assert.equal(hasLat, hasLon, `${job.id} domestic coordinates must be complete or absent`);
    if (hasLat) {
      assert.ok(Number.isFinite(job.domesticRegion.lat) && Number.isFinite(job.domesticRegion.lon), `${job.id} domestic coordinates must be finite`);
      assert.ok(job.domesticRegion.coordinatePrecision, `${job.id} geocoded domestic region must retain coordinate precision`);
      assert.ok(['address', 'building', 'exact', 'coordinates'].includes(job.domesticRegion.coordinatePrecision),
        `${job.id} domestic coordinates must come from a workplace address, not a region centroid`);
      assert.ok(job.domesticRegion.coordinateSource, `${job.id} geocoded domestic region must retain coordinate source`);
    }
  }
  assert.ok(job.eligibilityCode, `${job.id} must have eligibilityCode`);
  assert.ok(job.eligibilityReason, `${job.id} must explain eligibility classification`);
  assert.ok(job.eligibilityBasis, `${job.id} must identify eligibility evidence basis`);
  assert.ok(job.listingStatus, `${job.id} must have listingStatus`);
  assert.ok(job.listingReason, `${job.id} must explain listing status`);
  assert.ok(job.listingBasis, `${job.id} must identify listing evidence basis`);
  assert.ok(job.listingVerification, `${job.id} must identify the strength of listing verification`);
  assert.ok(job.sourceCoverage, `${job.id} must identify source coverage`);
  assert.ok(job.sourceEvidenceRefreshability, `${job.id} must identify whether source evidence can be refreshed safely`);
  assert.ok(job.sourceQualityTier, `${job.id} must retain source quality tier`);
  assert.ok(job.sourceReliabilityState, `${job.id} must retain source reliability state`);
  assert.ok(job.paymentEvidenceState, `${job.id} must separate payment evidence state from listing/source trust`);
  assert.ok(job.paymentEvidenceLabel, `${job.id} must have a user-readable payment evidence label`);
  assert.ok(job.paymentEvidenceFreshness, `${job.id} must expose payment evidence freshness`);
  if (job.salaryInfo?.confidence === 'regional_only') {
    assert.equal(job.salaryInfo.scope, 'regional_only', `${job.id} regional salary must retain its scope type`);
    assert.ok(job.salaryInfo.scopeLabel, `${job.id} regional salary must retain the source region label`);
  }
  assert.ok(['clear', 'routine_check', 'hard_check'].includes(job.requirementsStatus), `${job.id} must expose requirements review state`);
  assert.ok(job.requirementsLabel, `${job.id} must have a user-readable requirements label`);
  if (roleFitRecommendationPolicy && !['archived_missing', 'source_error'].includes(job.listingStatus)) {
    assert.equal(typeof job.roleFitEvidence, 'boolean', `${job.id} current recommendation policy must persist roleFitEvidence`);
    assert.ok(['title_keyword_match', 'keyword_match', 'target_category', 'public_institution', 'none'].includes(job.roleFitBasis),
      `${job.id} current recommendation policy must identify roleFitBasis`);
  }
  assert.ok(job.contentFingerprint, `${job.id} must have a content fingerprint`);
  if (!['archived_missing', 'source_error'].includes(job.listingStatus)) {
    assert.equal(job.contentFingerprintVersion, 3, `${job.id} current source fingerprint must use contract v3`);
    assert.ok(job.sourceFieldFingerprints && typeof job.sourceFieldFingerprints === 'object',
      `${job.id} current source fingerprint must retain per-field hashes`);
  }
  assert.ok(job.firstSeenAt, `${job.id} must retain firstSeenAt`);
  assert.ok(job.lastVerifiedAt || job.listingStatus === 'archived_missing',
    `${job.id} must retain last successful verification timestamp`);
  if (!['archived_missing', 'source_error'].includes(job.listingStatus) && job.verifiedAt && job.lastVerifiedAt) {
    assert.ok(Date.parse(job.lastVerifiedAt) >= Date.parse(job.verifiedAt),
      `${job.id} lastVerifiedAt must not precede the source verification timestamp`);
  }
  assert.ok(Array.isArray(job.verificationHistory) && job.verificationHistory.length > 0,
    `${job.id} must retain bounded verification history`);
  assert.ok(job.verificationHistory.length <= 24, `${job.id} verification history must remain bounded`);
  if (job.listingStatus === 'archived_missing') {
    assert.ok(job.missingSince, `${job.id} missing listing must retain missingSince`);
    assert.ok(job.missingCheckedAt, `${job.id} missing listing must record the latest missing check`);
    assert.ok(job.verificationHistory.some((item) => item.event === 'disappeared'),
      `${job.id} missing listing must explain when it disappeared`);
  }
  if (job.sourceKind === 'official_ats' && !['talent_pool', 'expired', 'archived_missing', 'source_error'].includes(job.listingStatus)) {
    assert.equal(job.listingStatus, 'verified_open', `${job.id} official ATS current listing must use verified_open`);
  }
  const governmentDeadlineRecheck = job.source === '전북 공공기관'
    && job.sourceListingState === 'deadline_recheck'
    && job.listingStatus === 'stale' && job.stale === true
    && job.listingBasis === 'deadline_unknown' && job.listingVerification === 'recheck';
  if (job.sourceKind === 'official_government' && !governmentDeadlineRecheck
    && !['talent_pool', 'expired', 'archived_missing', 'source_error'].includes(job.listingStatus)) {
    assert.equal(job.listingStatus, 'official_listed', `${job.id} official government current listing must use official_listed`);
  }
  if (job.sourceKind === 'official_platform' && !['talent_pool', 'expired', 'archived_missing', 'source_error'].includes(job.listingStatus)) {
    assert.equal(job.listingStatus, 'official_listed', `${job.id} official platform publication must not be conflated with direct ATS open status`);
  }
  if (['verified_open', 'official_listed'].includes(job.listingStatus)) {
    assert.ok(Array.isArray(job.listingEvidence) && job.listingEvidence.some((item) => item?.url === job.url),
      `${job.id} verified official listing must link directly to the checked posting`);
    assert.ok(job.listingCheckedAt || job.verifiedAt, `${job.id} verified official listing must include a check timestamp`);
  }
  if (job.source === '고용24') {
    assert.equal(job.sourceKind, 'official_government', `${job.id} Work24 must use official government semantics`);
    assert.ok(job.sourcePostingId && job.platform === '고용24', `${job.id} Work24 must retain platform posting identity`);
    assert.ok(job.workAddress && job.domesticRegion?.evidenceLevel === 'source_structured', `${job.id} Work24 must retain structured workplace evidence`);
    assert.match(job.url || '', /^https:\/\/www\.work24\.go\.kr\/wk\/a\/b\/1500\/empDetailAuthView\.do\?wantedAuthNo=/, `${job.id} Work24 must link to the mandated detail page`);
    assert.ok(['fixed', 'rolling', 'unknown', ''].includes(job.deadlineType || ''), `${job.id} Work24 deadline type must be structured`);
  }
  if (localBoardSources.has(job.source)) {
    assert.equal(job.sourceKind, 'job_board', `${job.id} Korean public platform must keep job-board intermediary semantics`);
    assert.ok(job.sourcePostingId && job.platform === job.source, `${job.id} Korean public platform must retain stable platform posting identity`);
    assert.match(String(job.sourcePostingId), /^\d+$/, `${job.id} Korean public platform posting identity must remain a numeric source id`);
    if (['public_rss', 'public_rss_cached_detail'].includes(job.sourceListingState)) {
      assert.equal(job.source, '인크루트', `${job.id} RSS list fallback is Incruit-only`);
      assert.ok(job.domesticRegion?.evidenceLevel !== 'source_structured',
        `${job.id} RSS location must not claim detailed workplace verification`);
      if (job.sourceListingState === 'public_rss') assert.ok(!job.workAddress,
        `${job.id} RSS list-only row must not invent a street address`);
      if (job.sourceListingState === 'public_rss_cached_detail') {
        assert.equal(job.workAddressEvidence, 'historical_detail',
          `${job.id} historical Incruit detail must have explicit old-evidence provenance`);
        assert.ok(job.workAddress && job.lastDetailVerifiedAt,
          `${job.id} cached detail must retain old workplace and last detailed validation time`);
        assert.ok(Number.isFinite(Date.parse(job.lastDetailVerifiedAt))
          && Date.parse(job.lastDetailVerifiedAt) <= Date.parse(job.lastVerifiedAt || job.verifiedAt),
        `${job.id} cached detail cannot claim a later detailed check than the RSS observation`);
      }
    } else {
      assert.ok(job.workAddress && job.domesticRegion?.evidenceLevel === 'source_structured',
        `${job.id} Korean public platform must retain structured workplace evidence from the detail page`);
      assert.ok(['detail_structured', 'detail_html', 'detail_crosschecked', 'embedded_list', 'search_card', 'public_list'].includes(job.workAddressEvidence || ''),
        `${job.id} Korean public platform must identify how workplace evidence was obtained`);
    }
    if (['search_card', 'public_list'].includes(job.workAddressEvidence)) {
      assert.notEqual(job.domesticRegion?.precision, 'address', `${job.id} list-level locality fallback must not claim exact address precision`);
    }
    assert.equal(job.remote, false, `${job.id} commute-local platform row must not be remote`);
    assert.equal(job.domesticRegion?.province, '전북특별자치도', `${job.id} commute-local platform row must be in Jeonbuk`);
    assert.ok(['전주시', '완주군'].includes(job.domesticRegion?.city), `${job.id} commute-local platform row must be in Jeonju or Wanju`);
    assert.doesNotMatch(`${job.title || ''} ${job.description || ''}`, /전국\s*(?:채용|모집|근무|지역|대상)|전국채용/,
      `${job.id} nationwide posting must not be retained as a local commute job`);
    if (job.source === '사람인') {
      assert.ok(job.workAddressEvidence === 'detail_html' ||
        (job.workAddressEvidence === 'search_card'
          && job.sourceListingState === 'public_list'
          && job.domesticRegion?.precision !== 'address'),
      `${job.id} Saramin search-card fallback must not masquerade as verified detail address`);
    }
    if (job.source === '인크루트' && !['public_rss', 'public_rss_cached_detail'].includes(job.sourceListingState)) {
      assert.equal(job.workAddressEvidence, 'detail_crosschecked', `${job.id} Incruit workplace must be cross-checked between search and detail`);
      assert.equal(job.domesticRegion?.precision, 'address', `${job.id} Incruit must retain a posting-specific detail address`);
    }
    const expectedUrl = {
      '알바몬': /^https:\/\/www\.albamon\.com\/jobs\/detail\/\d+/,
      '알바천국': /^https:\/\/www\.alba\.co\.kr\/job\/Detail\?adid=\d+/,
      '잡코리아': /^https:\/\/www\.jobkorea\.co\.kr\/Recruit\/GI_Read\/\d+/,
      '사람인': /^https:\/\/www\.saramin\.co\.kr\/zf_user\/jobs\/view\?rec_idx=\d+/,
      '인크루트': /^https:\/\/job\.incruit\.com\/jobdb_info\/jobpost\.asp\?job=\d+$/
    }[job.source];
    assert.match(job.url || '', expectedUrl, `${job.id} must link to the public source detail page`);
  }
  if (['caution_repeated', 'mixed_caution', 'caution_single', 'policy_only', 'evidence_expired'].includes(job.paymentEvidenceState)) {
    assert.ok(Array.isArray(job.paymentSignals) && job.paymentSignals.length > 0,
      `${job.id} payment evidence state must have structured evidence signals`);
    for (const signal of job.paymentSignals) {
      assert.ok(signal.type, `${job.id} payment signal must have type`);
      assert.ok(signal.url, `${job.id} payment signal must retain source URL`);
      assert.ok(signal.checkedAt, `${job.id} payment signal must retain checkedAt`);
      assert.ok(signal.freshness, `${job.id} payment signal must expose freshness`);
      assert.ok(Number.isFinite(signal.maxAgeDays) && signal.maxAgeDays > 0, `${job.id} payment signal must have expiry policy`);
      if (signal.freshness !== 'unknown') assert.ok(signal.expiresAt, `${job.id} dated payment signal must expose expiresAt`);
      if (signal.type === 'review_aggregate') {
        assert.ok(signal.latestSourceAt, `${job.id} review aggregate must retain latestSourceAt`);
      }
    }
    if (job.paymentEvidenceState === 'evidence_expired') {
      assert.ok(job.paymentSignals.every((signal) => ['expired', 'unknown'].includes(signal.freshness)),
        `${job.id} expired payment evidence must not contain a current signal`);
    }
  }
}

const recommended = feed.jobs.filter((job) => recommendationRule(job, feed.recommendationPolicyVersion,
  { age: recommendationProfile.age }));
assert.ok(recommended.length > 0, 'default recommendation set must not be empty');
assert.equal(recommended.filter((job) => job.fitWarning).length, 0, 'default recommendations must not require unverified specialist credentials');
assert.equal(recommended.filter((job) => job.requirementsStatus === 'hard_check').length, 0, 'default recommendations must not contain unresolved hard requirements');
assert.equal(recommended.filter((job) => job.eligibilityCode === 'restricted').length, 0);
assert.equal(feed.recommendationSummary.count, recommended.length,
  'recommendationSummary must match the actual default recommendation contract');
assert.equal(feed.recommendationSummary.hardRequirementCount, 0,
  'recommendation summary must not include unresolved hard requirements');
assert.equal(recommended.filter((job) => ['degraded', 'unstable'].includes(job.sourceReliabilityState)).length, 0,
  'recommendations must exclude sources with repeated reliability failures');
assert.equal(recommended.filter((job) => job.sourceQualityTier === 'weak').length, 0,
  'recommendations must exclude sources with repeatedly low valid-job yield');

const recommendationRegression = recommendationCollapseRisk(feed, baseline);
if (recommendationRegression.collapse) {
  const jobs = recommendationRegression.unexplainedLosses
    .slice(0, 8)
    .map(({ previous }) => `${previous.id}:${previous.title}`)
    .join(', ');
  assert.fail(`recommendation set collapsed from ${recommendationRegression.baselineCount} to ${recommendationRegression.currentCount} without source/content explanation: ${jobs}`);
}

for (const [source, metric] of Object.entries(feed.sourceMetrics)) {
  assert.equal(metric.source, source, `${source} source metric identity must be stable`);
  assert.ok(metric.kind, `${source} metric must retain source kind`);
  assert.ok(metric.coverage, `${source} metric must retain coverage`);
  assert.ok(metric.evidenceRefreshability, `${source} metric must retain evidence refreshability`);
  assert.ok(metric.qualityTier, `${source} metric must expose quality tier`);
  assert.ok(metric.reliabilityState, `${source} metric must expose reliability state`);
  assert.ok(Array.isArray(metric.history) && metric.history.length > 0, `${source} metric must retain recent history`);
  assert.ok(metric.history.length <= 24, `${source} metric history must remain bounded`);
  if (source === '인크루트' && metric.rssStatus) {
    assert.ok(['ok', 'failed'].includes(metric.rssStatus), 'Incruit RSS status must be explicit');
    assert.ok(Number.isInteger(metric.rssItemCount) && metric.rssItemCount >= 0 && metric.rssItemCount <= 20,
      'Incruit official RSS is bounded to 20 entries');
    assert.ok(Number.isInteger(metric.rssListOnlyCount) && metric.rssListOnlyCount >= 0
      && metric.rssListOnlyCount <= metric.rssItemCount, 'RSS fallback cannot exceed source list');
    if (metric.detailCollapseSuspected) {
      assert.equal(metric.history.at(-1).ok, false,
        'RSS may keep public listings but cannot mark collapsed detail verification successful');
    }
  }
  assert.ok(Number.isFinite(metric.rawCount) && metric.rawCount >= 0, `${source} rawCount must be non-negative`);
  assert.ok(Number.isFinite(metric.matchedCount) && metric.matchedCount >= 0, `${source} matchedCount must be non-negative`);
  assert.ok(Number.isFinite(metric.keptCount) && metric.keptCount >= 0, `${source} keptCount must be non-negative`);
  assert.ok(Number.isFinite(metric.validJobRate) && metric.validJobRate >= 0 && metric.validJobRate <= 1,
    `${source} validJobRate must be a ratio`);
  assert.ok(Number.isFinite(metric.duplicateRate) && metric.duplicateRate >= 0 && metric.duplicateRate <= 1,
    `${source} duplicateRate must be a ratio`);
  assert.ok(Number.isFinite(metric.lowQualityRate) && metric.lowQualityRate >= 0 && metric.lowQualityRate <= 1,
    `${source} lowQualityRate must be a ratio`);
  assert.ok(Number.isFinite(metric.noiseRate) && metric.noiseRate >= 0 && metric.noiseRate <= 1,
    `${source} noiseRate must be a ratio`);
  // Legacy baselines predate preservedCount and can contain distorted counts.
  // New runs must explicitly separate retained history from observed yield.
  if (metric.preservedCount !== undefined) {
    assert.ok(metric.keptCount <= metric.matchedCount,
      `${source} present-run kept count cannot exceed matched count even when collection is partial`);
    assert.ok(Number.isInteger(metric.preservedCount) && metric.preservedCount >= 0,
      `${source} historical preserved count must be a separate non-negative integer`);
  }
  if (['degraded', 'unstable'].includes(metric.reliabilityState) || metric.qualityTier === 'weak') {
    assert.equal(metric.recommendedCount, 0, `${source} unreliable or repeatedly weak source must not contribute default recommendations`);
  }
}

for (const job of feed.jobs.filter((item) => ['public_rss', 'public_rss_cached_detail'].includes(item.sourceListingState))) {
  assert.equal(job.source, '인크루트', 'RSS listing contract currently supports only Incruit');
  assert.equal(job.recommendationEligible, false, 'RSS-only listings are never default recommendations');
  assert.ok(job.domesticRegion?.province === '전북특별자치도'
    && ['전주시', '완주군'].includes(job.domesticRegion?.city), 'RSS-only listings require explicit target city');
  if (job.sourceListingState === 'public_rss') assert.ok(!job.workAddress, 'RSS-only listings must not invent street address');
  // Retained RSS rows can legitimately transition into expired, missing or
  // source-error states without changing their original discovery channel.
  if (['archived_missing', 'expired', 'source_error'].includes(job.listingStatus)) continue;
  assert.equal(job.listingBasis, 'public_rss_list', 'current RSS must not masquerade as verified detail');
  assert.equal(job.listingVerification, 'intermediary', 'RSS does not verify official employer recruitment');
}

const unanchored = feed.jobs.filter((job) => job.score > 5 && job.category === '기타'
  && !(job.matchedKeywords || []).length && job.roleFitBasis !== 'public_institution');
assert.equal(unanchored.length, 0, 'unanchored jobs must not receive meaningful positive relevance');

const fakeWorldwide = feed.jobs.filter((job) => job.eligibilityCode === 'worldwide' && /^remote$/i.test(job.location || ''));
assert.equal(fakeWorldwide.length, 0, 'generic Remote location must not be treated as Worldwide');

const inactiveRetentionStatuses = new Set(['source_error', 'archived_missing', 'expired']);
const zeroScoreNoise = feed.jobs.filter((job) =>
  Number(job.score || 0) <= 0
  && !['official_ats', 'official_government', 'official_platform', 'manual'].includes(job.sourceKind)
  && !inactiveRetentionStatuses.has(job.listingStatus));
assert.equal(zeroScoreNoise.length, 0, 'zero-score collected noise must not remain in the active feed');

const lowScoreIntermediaryNoise = feed.jobs.filter((job) =>
  Number(job.score || 0) < 10
  && !['official_ats', 'official_government', 'official_platform', 'manual'].includes(job.sourceKind)
  && !inactiveRetentionStatuses.has(job.listingStatus));
assert.equal(lowScoreIntermediaryNoise.length, 0, 'very-low-score intermediary noise must not remain in the active feed');

for (const job of feed.jobs.filter((job) => job.salaryInfo?.confidence === 'suspicious')) {
  assert.match(job.salaryInfo.display, /확인 필요/);
}

console.log(JSON.stringify({
  validatedJobs: feed.jobs.length,
  recommended: recommended.length,
  verifiedOpen: feed.jobs.filter((job) => job.listingStatus === 'verified_open').length,
  officialListed: feed.jobs.filter((job) => job.listingStatus === 'official_listed').length,
  sourceWarnings: Object.values(feed.sourceMetrics).filter((metric) =>
    metric.qualityTier === 'weak' || ['degraded', 'unstable'].includes(metric.reliabilityState)).length,
  stale: feed.jobs.filter((job) => job.stale).length,
  mergedDuplicates: feed.jobs.filter((job) => job.duplicateCount > 1).length
}, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isDefaultRecommendation as recommendationRule } from '../public/munseong/recommendation-rules.js';
import { getProfile } from '../public/munseong/profiles.js';

const recommendationProfile = getProfile('munseong');

const root = process.cwd();
const ADDRESS_COORDINATE_PRECISIONS = new Set(['address', 'building', 'exact', 'coordinates']);
// The tracked baseline predates the rule that distance may only use a verified
// workplace address. Strip its region-centroid coordinates so fixtures describe
// the current contract instead of the retired city-centre fallback.
function withoutRegionCentroids(feed) {
  for (const job of feed.jobs) {
    const region = job?.domesticRegion;
    if (!region || region.lat === undefined || region.lat === null) continue;
    if (ADDRESS_COORDINATE_PRECISIONS.has(region.coordinatePrecision)) continue;
    for (const key of ['lat', 'lon', 'coordinatePrecision', 'coordinateLabel', 'coordinateSource', 'coordinateCheckedAt', 'coordinateAddressType']) {
      delete region[key];
    }
  }
  return feed;
}
const baseline = withoutRegionCentroids(JSON.parse(fs.readFileSync(path.join(root, 'docs', 'jobs.json'), 'utf8')));
const localSources = new Set(['알바몬', '알바천국', '잡코리아', '사람인', '인크루트']);
const templateIndex = baseline.jobs.findIndex((job) =>
  localSources.has(job.source)
  && job.marketScopes?.includes('domestic')
  && job.domesticRegion?.province === '전북특별자치도'
  && ['전주시', '완주군'].includes(job.domesticRegion?.city)
);

assert.notEqual(templateIndex, -1, 'tracked feed must contain one Jeonju/Wanju local-board row for validator regression tests');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'job-feed-validator-'));
const validator = path.join(root, 'scripts', 'validate-feed.mjs');

function saraminFeed() {
  const feed = structuredClone(baseline);
  const row = feed.jobs[templateIndex];
  row.source = '사람인';
  delete row.sourceListingState;
  row.platform = '사람인';
  row.sourcePostingId = '99999999';
  row.sourceKind = 'job_board';
  row.listingStatus = 'current_feed';
  row.score = Math.max(20, row.score || 0);
  row.url = 'https://www.saramin.co.kr/zf_user/jobs/view?rec_idx=99999999';
  row.workAddressEvidence = 'detail_html';
  row.workAddress = '전북특별자치도 전주시 완산구 전주객사1길 1';
  row.location = row.workAddress;
  row.remote = false;
  row.workplaceMode = 'onsite';
  row.marketScopes = ['domestic'];
  row.domesticRegion.evidenceLevel = 'source_structured';
  refreshRecommendationSummary(feed);
  return feed;
}

function incruitFeed() {
  const feed = structuredClone(baseline);
  const row = feed.jobs[templateIndex];
  row.source = '인크루트';
  delete row.sourceListingState;
  row.platform = '인크루트';
  row.sourcePostingId = '2609110000252';
  row.sourceKind = 'job_board';
  row.listingStatus = 'current_feed';
  row.score = Math.max(20, row.score || 0);
  row.url = 'https://job.incruit.com/jobdb_info/jobpost.asp?job=2609110000252';
  row.workAddress = '전북특별자치도 전주시 완산구 쑥고개로 398-16';
  row.location = row.workAddress;
  row.workAddressEvidence = 'detail_crosschecked';
  row.remote = false;
  row.workplaceMode = 'onsite';
  row.marketScopes = ['domestic'];
  row.domesticRegion = {
    ...(row.domesticRegion || {}),
    country: '대한민국',
    province: '전북특별자치도',
    city: '전주시',
    district: '완산구',
    neighborhood: '',
    precision: 'address',
    evidenceLevel: 'source_structured',
    sourceAddress: row.workAddress
  };
  refreshRecommendationSummary(feed);
  return feed;
}

function runValidator(feed, name) {
  const file = path.join(tempDir, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(feed));
  return spawnSync(process.execPath, [validator, file], { cwd: root, encoding: 'utf8' });
}

function refreshRecommendationSummary(feed) {
  feed.recommendationSummary.count = feed.jobs.filter((job) => recommendationRule(job, feed.recommendationPolicyVersion,
    { age: recommendationProfile.age })).length;
}

function expectRejected(name, mutate, message, makeFeed = saraminFeed) {
  const feed = makeFeed();
  mutate(feed.jobs[templateIndex]);
  const result = runValidator(feed, name);
  assert.notEqual(result.status, 0, `${name} must be rejected by final feed validation`);
  assert.match(`${result.stdout}\n${result.stderr}`, message, `${name} must fail for the expected contract`);
}

try {
  const htmlFeed = structuredClone(baseline);
  const htmlJob = htmlFeed.jobs.find((job) => job.sourceEvidenceRefreshability === 'public_html_structured_data');
  assert.ok(htmlJob);
  htmlJob.listingReason = '정부 공식 채용정보 API의 현재 목록에서 해당 공고를 확인함';
  const apiMislabel = runValidator(htmlFeed, 'html-api-mislabel');
  assert.notEqual(apiMislabel.status, 0);
  assert.match(apiMislabel.stderr, /HTML listing evidence must not claim API/);
  htmlJob.listingReason = '공식 출처 공개 목록에서 해당 공고의 게시를 확인함';
  assert.equal(runValidator(htmlFeed, 'html-public-list').status, 0);
  const recheckFeed = structuredClone(baseline);
  const recheck = recheckFeed.jobs.find((job) => job.listingStatus === 'stale' && /공공기관/.test(job.source));
  assert.ok(recheck);
  assert.equal(runValidator(recheckFeed, 'government-deadline-recheck').status, 0);
  recheck.listingVerification = 'official_listed';
  const invalidRecheck = runValidator(recheckFeed, 'government-unjustified-stale');
  assert.notEqual(invalidRecheck.status, 0);
  assert.match(invalidRecheck.stderr, /official government current listing must use official_listed/);
  const valid = runValidator(saraminFeed(), 'valid-saramin');
  assert.equal(valid.status, 0, `valid Saramin final-feed row must pass: ${valid.stderr || valid.stdout}`);

  expectRejected('unstable-posting-id', (job) => { job.sourcePostingId = 'saramin-row'; }, /numeric source id/);
  expectRejected('list-only-workplace', (job) => {
    job.workAddressEvidence = 'public_list';
    job.domesticRegion.precision = 'city';
  }, /Saramin search-card fallback must not masquerade as verified detail address/);
  expectRejected('outside-target-workplace', (job) => { job.domesticRegion.city = '군산시'; }, /must be in Jeonju or Wanju/);
  expectRejected('remote-local-row', (job) => { job.remote = true; }, /remote boolean must agree with canonical workplaceMode/);
  expectRejected('nationwide-row', (job) => { job.title = `전국 모집 ${job.title}`; }, /nationwide posting must not be retained/);
  expectRejected('wrong-detail-url', (job) => { job.url = 'https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=99999999'; }, /public source detail page/);

  const validIncruit = runValidator(incruitFeed(), 'valid-incruit');
  assert.equal(validIncruit.status, 0, `valid Incruit final-feed row must pass: ${validIncruit.stderr || validIncruit.stdout}`);
  expectRejected('incruit-uncrosschecked-workplace', (job) => {
    job.workAddressEvidence = 'detail_structured';
  }, /Incruit workplace must be cross-checked/, incruitFeed);
  expectRejected('incruit-non-address-workplace', (job) => {
    job.domesticRegion.precision = 'city';
  }, /Incruit must retain a posting-specific detail address/, incruitFeed);
  expectRejected('incruit-wrong-detail-url', (job) => {
    job.url = 'https://job.incruit.com/jobdb_info/jobpost.asp?job=2609110000252&src=search';
  }, /public source detail page/, incruitFeed);

  const expiredTerminal = saraminFeed();
  expiredTerminal.jobs[templateIndex].score = 0;
  expiredTerminal.jobs[templateIndex].recommendationEligible = false;
  expiredTerminal.jobs[templateIndex].listingStatus = 'expired';
  expiredTerminal.jobs[templateIndex].listingBasis = 'detail_http_terminal';
  expiredTerminal.jobs[templateIndex].listingLabel = '종료 확인';
  expiredTerminal.jobs[templateIndex].listingReason = '공개 상세 페이지가 HTTP 404/410으로 종료 상태를 확인함';
  refreshRecommendationSummary(expiredTerminal);
  const validExpiredTerminal = runValidator(expiredTerminal, 'valid-expired-terminal');
  assert.equal(validExpiredTerminal.status, 0,
    `terminally expired local-board row must be retained without being classified as active noise: ${validExpiredTerminal.stderr || validExpiredTerminal.stdout}`);

  const zeroScoreActive = saraminFeed();
  zeroScoreActive.jobs[templateIndex].score = 0;
  zeroScoreActive.jobs[templateIndex].recommendationEligible = false;
  refreshRecommendationSummary(zeroScoreActive);
  const invalidZeroScoreActive = runValidator(zeroScoreActive, 'invalid-zero-score-active');
  assert.notEqual(invalidZeroScoreActive.status, 0, 'active zero-score intermediary row must still be rejected');
  assert.match(`${invalidZeroScoreActive.stdout}\n${invalidZeroScoreActive.stderr}`, /zero-score collected noise/,
    'active zero-score intermediary row must fail the active-noise contract');

  // The browser rejects the whole feed for one malformed record, so CI must too.
  const relativeEvidence = structuredClone(baseline);
  relativeEvidence.jobs[templateIndex].listingEvidence = [{ type: 'listing', label: 'relative', url: '/jobs/123' }];
  const invalidRelativeEvidence = runValidator(relativeEvidence, 'invalid-relative-evidence');
  assert.notEqual(invalidRelativeEvidence.status, 0, 'feed rejected by the browser loader must also fail CI validation');
  assert.match(`${invalidRelativeEvidence.stdout}\n${invalidRelativeEvidence.stderr}`, /listingEvidence\[0\]\.url/,
    'browser schema failure must name the offending field');

  console.log('feed validator tests passed');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

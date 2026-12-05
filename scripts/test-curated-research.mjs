import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { normalizeCuratedLead, collectCuratedLeads, curatedWorkAddress } from './curated-research.mjs';
import { normalizeJob, addressCoordinateLookup, reconcileVerificationHistory, recommendationCollapseRisk } from './collect-jobs.mjs';
import { addressCacheKey } from './address-geocoder.mjs';

const now = '2026-10-19T12:40:00.000Z';
const sample = {
  originalSource: 'Company Careers',
  title: 'Korean AI Evaluation Coordinator',
  company: 'Example Research',
  url: 'https://jobs.example.org/openings/korean-ai-quality',
  location: 'Remote in South Korea',
  countryCode: 'KR',
  workplaceMode: 'remote',
  reviewedAt: '2026-10-19T08:30:00.000Z',
  postedAt: null,
  deadlineDate: null,
  openingStatus: 'unconfirmed',
  researchSummary: 'Review Korean AI responses and check data quality against project rubrics.',
  requirements: 'Native Korean, quality evaluation interest; English proficiency needs individual confirmation.',
  eligibilityNote: 'South Korea residents accepted subject to contract verification.',
  researchNote: 'Original employer page individually inspected; deadline not shown.'
};
const item = normalizeCuratedLead(sample, { now });
const structured = normalizeCuratedLead({ ...sample, requirementChecks: [
  { kind: 'hard', label: '전문 QA 리드 역량 확인' }, { kind: 'routine', label: '주 20시간·태평양 시간대 중첩 확인' }
] }, { now });
const qualified = normalizeJob(structured);
assert.equal(qualified.requirementsStatus, 'hard_check');
assert.ok(qualified.score < 20);
assert.ok(qualified.fitWarnings.includes('전문 QA 리드 역량 확인'));
assert.equal(qualified.fitWarning, qualified.fitWarnings.join(' · '));
assert.ok(qualified.requirementChecks.some((c) => c.label === '주 20시간·태평양 시간대 중첩 확인'));
assert.equal(normalizeCuratedLead({ ...sample, requirementChecks: [{ kind: 'unknown', label: 'invalid' }] }, { now }), null);
const priorJobs = Array.from({ length: 6 }, (_, i) => ({ ...normalizeJob(item), id: `test:${i}`, url: `https://example.org/${i}` }));
const corrected = priorJobs.map((job) => ({ ...job, requirementsStatus: 'hard_check', score: 19, lastChangeKind: 'curated_record_changed' }));
assert.equal(recommendationCollapseRisk({ recommendationPolicyVersion: 3, jobs: corrected }, { recommendationPolicyVersion: 3, jobs: priorJobs }).collapse, false,
  'documented manual requirement corrections explain losses without disabling the collapse guard');
assert.equal(recommendationCollapseRisk({ recommendationPolicyVersion: 3, jobs: [] }, { recommendationPolicyVersion: 3, jobs: priorJobs }).collapse, true,
  'unexplained disappearance remains blocked');
assert.ok(item);
assert.equal(item.postedAt, null);
assert.equal(item.researchReviewedAt, sample.reviewedAt);
assert.equal(item.source, 'ChatGPT 수동 조사');
assert.equal(normalizeCuratedLead({ ...sample, reviewedAt: '2026-10-20T08:30:00.000Z' }, { now }), null);
assert.equal(normalizeCuratedLead({ ...sample, url: 'http://localhost/admin' }, { now }), null);
assert.equal(normalizeCuratedLead({ ...sample, originalSource: 'Unidentified platform' }, { now }), null);
assert.equal(normalizeCuratedLead({ ...sample, deadlineDate: '2026-10-18' }, { now }), null);
assert.equal(normalizeCuratedLead({ ...sample, postedAt: '2026-13-40' }, { now }), null);
assert.equal(normalizeCuratedLead({ ...sample, reviewedAt: '2026-09-15T08:30:00.000Z' }, { now }), null);

// Curated workplace address: only a labelled excerpt on the same source page is trusted.
const addressSample = {
  ...sample,
  location: '서울 구로구 (마리오타워)',
  workplaceMode: 'onsite',
  workAddress: '서울특별시 구로구 디지털로30길 28',
  workAddressLabel: '근무지',
  workAddressEvidenceUrl: sample.url,
  workAddressExcerpt: '근무지: 서울특별시 구로구 디지털로 30길 28'
};
const monoSample = {
  ...sample,
  url: 'https://jobs.example.org/openings/team-mono',
  workAddressEvidenceUrl: 'https://jobs.example.org/openings/team-mono',
  location: '서울 용산구 (유연한 재택·원격)',
  workplaceMode: 'hybrid',
  workAddress: '서울특별시 용산구 한강대로52길 17-3',
  workAddressLabel: '근무지',
  workAddressExcerpt: '근무지 서울특별시 용산구 한강대로52길 17-3'
};
const addressed = normalizeCuratedLead(addressSample, { now });
const addressedMono = normalizeCuratedLead(monoSample, { now });
const control = normalizeCuratedLead(sample, { now });
for (const [label, lead, expected] of [
  ['weavers', addressed, '서울특별시 구로구 디지털로30길 28'],
  ['team mono', addressedMono, '서울특별시 용산구 한강대로52길 17-3']
]) {
  assert.equal(lead.workAddress, expected, label);
  assert.equal(lead.workAddressEvidence, 'detail_html', label);
  assert.equal(lead.locationEvidenceLevel, 'source_structured', label);
}
assert.equal(control.workAddress, undefined, 'control posting has no address');
for (const [label, patch] of Object.entries({
  'incomplete building number': { workAddressExcerpt: '근무지: 서울특별시 구로구 디지털로30길 280' },
  'non-workplace label': { workAddressLabel: '접수처', workAddressExcerpt: '접수처: 서울특별시 구로구 디지털로 30길 28' },
  'nested label': { workAddressExcerpt: '종전 근무지: 서울특별시 구로구 디지털로 30길 28' },
  'district mismatch': { workAddress: '서울특별시 강남구 논현로 610', workAddressExcerpt: '근무지: 서울특별시 강남구 논현로 610' },
  'district-less address': { workAddress: '서울특별시 논현로 610', workAddressExcerpt: '근무지: 서울특별시 논현로 610' },
  'address absent from excerpt': { workAddressExcerpt: '근무지: 서울 구로구 마리오타워' },
  'evidence on another page': { workAddressEvidenceUrl: 'https://jobs.example.org/other' }
})) {
  const rejected = normalizeCuratedLead({ ...addressSample, ...patch }, { now });
  assert.ok(rejected, `curated item must stay in the feed: ${label}`);
  assert.equal(rejected.workAddress, undefined, label);
}
const addressCache = {
  [addressCacheKey(addressSample.workAddress)]: {
    lat: 37.4821079378772, lon: 126.895281502292, displayName: '서울 구로구 디지털로30길 28',
    precision: 'address', addressType: 'ROAD_ADDR', source: 'Kakao Local API', checkedAt: now
  },
  [addressCacheKey(monoSample.workAddress)]: {
    lat: 37.5321868244311, lon: 126.972072626978, displayName: '서울 용산구 한강대로52길 17-3',
    precision: 'address', addressType: 'ROAD_ADDR', source: 'Kakao Local API', checkedAt: now
  }
};
assert.ok(addressCoordinateLookup(addressCache, addressSample.workAddress), 'weavers gains coordinates');
assert.ok(addressCoordinateLookup(addressCache, monoSample.workAddress), 'team mono gains coordinates');
assert.equal(addressCoordinateLookup(addressCache, control.workAddress), null, 'control has no coordinates');
assert.equal(normalizeCuratedLead({ ...sample, workAddress: '서울특별시 구로구 디지털로30길 28' }, { now }).workAddress, undefined, 'address without labelled evidence is ignored');

const work = await fs.mkdtemp(path.join(os.tmpdir(), 'job-radar-curated-'));
try {
  await fs.mkdir(path.join(work, 'config'), { recursive: true });
  await fs.writeFile(path.join(work, 'config/curated-research-jobs.json'), JSON.stringify({ jobs: [
    sample, { ...sample, url: 'https://jobs.example.org/expired', deadlineDate: '2026-10-18' }
  ] }));
  const found = await collectCuratedLeads({ root: work, now });
  assert.equal(found.rawCount, 2);
  assert.equal(found.jobs.length, 1);
  assert.equal(found.rejected, 1);

  const normalized = normalizeJob(found.jobs[0]);
  assert.equal(normalized.sourceKind, 'manual');
  assert.equal(normalized.listingStatus, 'manual');
  assert.equal(normalized.listingBasis, 'manual_original_review');
  assert.equal(normalized.verifiedAt, sample.reviewedAt);
  const first = reconcileVerificationHistory([normalized], [], Date.parse(now))[0];
  assert.equal(first.firstSeenAt, now);
  assert.equal(first.lastSeenAt, now);
  assert.equal(first.lastVerifiedAt, sample.reviewedAt);
  const nextAt = '2026-10-20T04:00:00.000Z';
  const second = reconcileVerificationHistory([normalizeJob(found.jobs[0])], [first], Date.parse(nextAt))[0];
  assert.equal(second.firstSeenAt, now);
  assert.equal(second.lastSeenAt, nextAt);
  assert.equal(second.lastVerifiedAt, sample.reviewedAt);
  assert.equal(second.verificationHistory.length, 1, 'refresh must not add a fake original-page verification');
  const edited = { ...found.jobs[0], description: found.jobs[0].description + ' Updated curation.' };
  const changed = reconcileVerificationHistory([normalizeJob(edited)], [second], Date.parse(nextAt) + 1000)[0];
  assert.equal(changed.lastChangeKind, 'curated_record_changed');
  assert.equal(changed.lastVerifiedAt, sample.reviewedAt);
} finally {
  await fs.rm(work, { recursive: true, force: true });
}
console.log('curated source review dates, exclusion rules, merge history and re-check semantics passed');

import { test, expect } from '@playwright/test';

const NOW = '2026-10-04T06:00:00.000Z';

function job(overrides = {}) {
  return {
    id: 'job:clean',
    source: 'RWS TrainAI',
    title: 'Korean AI Data Specialist',
    company: 'RWS',
    location: '전북특별자치도 전주시 덕진구',
    remote: false,
    type: 'Freelance',
    salary: '$10/시간',
    url: 'https://example.com/job/clean',
    postedAt: '2026-10-03T00:00:00.000Z',
    description: 'Evaluate Korean AI data and follow project guidelines.',
    tags: ['Korean', 'AI'],
    category: 'AI 평가·어노테이션',
    eligibility: '한국에서 지원 가능',
    eligibilityCode: 'korea',
    eligibilityBasis: 'location',
    eligibilityReason: '공고 위치에 한국이 명시됨',
    salaryInfo: { raw: '$10/hour', display: '$10/시간', currency: 'USD', min: 10, max: 10, period: 'hour', confidence: 'parsed' },
    sourceKind: 'official_ats',
    sourceCoverage: 'current_catalog',
    sourceEvidenceRefreshability: 'direct_api',
    sourceQualityTier: 'strong',
    sourceReliabilityState: 'reliable',
    sourceRecentSuccessRate: 1,
    recommendationEligible: true,
    roleFitEvidence: true,
    roleFitBasis: 'keyword_match',
    sourceTrustLabel: '공식 직접 채용',
    sourceOfficiality: 'official',
    sourceSummary: '공식 ATS의 현재 공개 공고입니다.',
    sourceEvidence: [{ type: 'official_source', label: '공식 채용', url: 'https://example.com/source' }],
    sourceReviewAt: '2026-10-04',
    paymentStatus: 'not_applicable',
    paymentLabel: '지급 주체 아님',
    paymentEvidenceState: 'insufficient',
    paymentEvidenceLabel: '근거 부족',
    paymentConfidence: 'low',
    paymentSummary: '',
    paymentEvidenceFreshness: 'insufficient',
    paymentEvidenceCheckedAt: '',
    paymentSignals: [],
    listingStatus: 'verified_open',
    listingLabel: '모집 확인됨',
    listingBasis: 'official_feed',
    listingVerification: 'direct_open',
    listingReason: '공식 ATS의 현재 공개 목록에서 수집됨',
    listingCheckedAt: NOW,
    listingEvidence: [{ type: 'official_listing', label: '공식 공고 원문', url: 'https://example.com/job/clean', checkedAt: NOW }],
    verifiedAt: NOW,
    contentFingerprint: 'fixture-fingerprint',
    firstSeenAt: '2026-10-01T06:00:00.000Z',
    lastSeenAt: NOW,
    lastVerifiedAt: NOW,
    lastChangeKind: 'verified_unchanged',
    lastChangeAt: NOW,
    lastChangedFields: [],
    verificationHistory: [{ at: NOW, event: 'verified_unchanged', fromStatus: 'verified_open', toStatus: 'verified_open', reason: '변경 없이 재검증됨' }],
    stale: false,
    score: 90,
    marketScopes: ['domestic'],
    marketSegment: 'domestic',
    workplaceMode: 'onsite',
    workAddress: '전북특별자치도 전주시 덕진구 백제대로 567',
    domesticRegion: { province: '전북특별자치도', city: '전주시', district: '덕진구', locality: '전주시 덕진구', precision: 'address', lat: 35.841650259866, lon: 127.132014084245, coordinatePrecision: 'address', coordinateSource: 'Kakao Local API' },
    matchedKeywords: ['korean', 'ai data specialist'],
    fitReasons: ['일치 키워드: korean, ai data specialist'],
    fitWarnings: [],
    fitWarning: '',
    requirementChecks: [],
    requirementsStatus: 'clear',
    requirementsLabel: '추가 하드요건 감지 없음',
    applyValueReasons: ['공식 ATS 모집 확인', '한국 지원 명시', '급여 $10/시간'],
    decisionUnknowns: [],
    legacyIds: ['raw:clean'],
    sources: ['RWS TrainAI'],
    alternateUrls: [],
    duplicateCount: 1,
    ...overrides
  };
}

function feed(jobs) {
  return {
    updatedAt: NOW,
    domesticProvinceOptions: ['전북특별자치도'],
    locationReference: {
      id: 'kr-jeonbuk-jeonju-deokjin-sanjeong',
      label: '전북특별자치도 전주시 덕진구 산정동',
      province: '전북특별자치도', city: '전주시', district: '덕진구', neighborhood: '산정동',
      lat: 35.84434, lon: 127.1736277, precision: 'neighborhood', coordinateSource: 'OpenStreetMap Nominatim', distanceMethod: 'haversine_straight_line'
    },
    recommendationPolicyVersion: 3,
    sourceStatus: [{ source: 'RWS TrainAI', ok: true, count: jobs.length, qualityTier: 'strong', kept: jobs.length, recommended: jobs.length }],
    sourceMetrics: {},
    recommendationSummary: { count: jobs.length, minExpected: 1, hardRequirementCount: 0 },
    jobs
  };
}

const fixtureJobs = [
  job({ id: 'job:missing', title: '주소 없는 공고', url: 'https://example.com/job/missing', workAddress: '', domesticRegion: { province: '전북특별자치도', city: '전주시', precision: 'city' } }),
  job({ id: 'job:unverified', title: '좌표 없는 공고', url: 'https://example.com/job/unverified', workAddress: '전주시 완산구 중앙동4가 1-6', domesticRegion: { province: '전북특별자치도', city: '전주시', district: '완산구', precision: 'address' } }),
  job({ id: 'job:clean', title: '주소 정상 공고', url: 'https://example.com/job/clean' })
];

async function useFeed(page) {
  await page.route('**/jobs.json*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed(fixtureJobs)) }));
  await page.route('**/api/jobs', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed(fixtureJobs)) }));
}

async function openDomestic(page) {
  await page.getByRole('button', { name: '국내', exact: true }).click();
}

test('Munseong flags missing and unverified addresses with colour and badge', async ({ page }) => {
  await useFeed(page);
  await page.goto('/munseong/');
  await openDomestic(page);
  await expect(page.locator('.job-card')).toHaveCount(3);
  const missing = page.locator('.job-card[data-job-id="job:missing"]');
  const unverified = page.locator('.job-card[data-job-id="job:unverified"]');
  const clean = page.locator('.job-card[data-job-id="job:clean"]');
  await expect(missing).toHaveClass(/address-missing/);
  await expect(unverified).toHaveClass(/address-unverified/);
  await expect(clean).not.toHaveClass(/address-missing|address-unverified/);
  await expect(missing.locator('.address-flag')).toHaveText('주소 확인 필요');
  await expect(unverified.locator('.address-flag')).toHaveText('좌표 확인 필요');
  await expect(clean.locator('.address-flag')).toHaveCount(0);
});

test('Nicole profile never shows the address cue', async ({ page }) => {
  await useFeed(page);
  await page.goto('/munseong/');
  await openDomestic(page);
  await expect(page.locator('.job-card')).toHaveCount(3);
  // The renderer decides per render from the profile data attribute, so switching it
  // and forcing a re-render exercises the same Nicole branch without the Nicole feed.
  await page.evaluate(() => { document.documentElement.dataset.profile = 'nicole'; });
  await page.getByRole('button', { name: '해외 / 원격근무', exact: true }).click();
  await openDomestic(page);
  await expect(page.locator('.job-card')).toHaveCount(3);
  await expect(page.locator('.address-flag')).toHaveCount(0);
  await expect(page.locator('.job-card.address-missing, .job-card.address-unverified')).toHaveCount(0);
});

const nicoleFeed = {
  updatedAt: NOW,
  sourceStatus: [{ source: 'Example', status: 'ok', ok: true, count: 1 }],
  jobs: [{
    id: 'nicole:fixture',
    title: 'Fixture Nicole Domestic',
    company: 'Example',
    url: 'https://example.com/nicole/1',
    source: 'Example',
    market: 'offline',
    collectionState: 'seen',
    location: '전주시',
    workplaceMode: 'onsite',
    workAddress: '전주시 완산구 중앙동4가 1-6'
  }]
};

test('Nicole page renders a domestic fixture card without the address cue', async ({ page }) => {
  await page.route('**/feeds/dubu.json*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nicoleFeed) }));
  await page.goto('/nicole/');
  // The Nicole profile relabels the shared market tabs (see profiles.js).
  await page.getByRole('button', { name: 'In-person', exact: true }).click();
  const card = page.locator('.job-card').first();
  await expect(card).toBeVisible();
  await expect(card).toContainText('Fixture Nicole Domestic');
  await expect(page.locator('.address-flag')).toHaveCount(0);
  await expect(page.locator('.job-card.address-missing, .job-card.address-unverified')).toHaveCount(0);
});

test('outline stays visible on hover and at a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await useFeed(page);
  await page.goto('/munseong/');
  await openDomestic(page);
  const missing = page.locator('.job-card[data-job-id="job:missing"]');
  await expect(missing).toBeVisible();
  const style = await missing.evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor, bodyBg: getComputedStyle(document.body).backgroundColor, colorScheme: getComputedStyle(document.documentElement).colorScheme };
  });
  expect(style.style).not.toBe('none');
  expect(Number.parseFloat(style.width)).toBeGreaterThanOrEqual(3);
  expect(style.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(style.colorScheme).toBe('light');
  await missing.hover();
  const hovered = await missing.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(hovered).not.toBe('none');
  const actions = missing.locator('.mini-actions button');
  await expect(actions).toHaveCount(2);
  for (const action of await actions.all()) {
    await expect(action).toBeVisible();
    const box = await action.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 390).toBeTruthy();
  }
});

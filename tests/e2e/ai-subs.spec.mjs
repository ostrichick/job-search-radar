import { test, expect } from '@playwright/test';

const KST = (offsetDays) => {
  const now = new Date();
  const kstMs = now.getTime() + 9 * 3600 * 1000 + offsetDays * 86400 * 1000;
  return new Date(kstMs).toISOString().slice(0, 10);
};

const CARD_ORIGINAL = { currency: 'KRW', amount: 15000, fxRate: 1350, fxAsOf: '2026-11-28', fxSource: 'https://example.com/fx' };

// 라우팅으로 주입하는 혜택 데이터. 마감일은 실행일 기준으로 계산해 시간이 지나도 깨지지 않는다.
const FIXTURE = {
  updatedAt: '2026-11-29T10:00:00+09:00',
  fx: { usdKrw: 1350, penPerUsd: 3.4, asOf: '2026-11-28', source: 'https://example.com/fx' },
  disclaimer: '혜택은 조건과 기간이 정해져 있습니다.',
  researchNotes: [
    { area: 'claude', result: 'none', note: 'Claude 전용 프로모션은 확인하지 못했습니다.' },
    { area: 'peru', result: 'partial', note: '페루 현지 카드 프로모는 확인하지 못했습니다.' }
  ],
  sources: [
    { channel: 'official', name: '서비스 공식 요금', detail: '5개 서비스 확인', lastChecked: '2026-11-29', result: 'done' },
    { channel: 'community', name: '커뮤니티', detail: '레딧 정기 스캔 미구축', lastChecked: '2026-11-29', result: 'gap' }
  ],
  items: [
    {
      id: 'student-plus-12m',
      eventId: 'student-2026',
      exclusiveGroup: 'student-tiers',
      stackable: false,
      services: ['gemini'],
      title: '학생 12개월 무료',
      kind: 'student',
      savingType: 'subscription',
      baselineUsd: 5.56,
      baselineLabel: '학생 혜택 종료 후 갱신가',
      actualPriceUsd: 0,
      savingPeriodMonths: 12,
      savingUsd: 66.72,
      savingPercent: 1,
      faceValueUsd: null,
      savingOriginal: { currency: 'KRW', amount: 7500, fxRate: 1350, fxAsOf: '2026-11-28', fxSource: 'https://example.com/fx' },
      eligibility: { audience: ['student'], regions: ['korea'], cards: [], verification: 'student' },
      applyBy: null,
      endsAt: null,
      deadlineUnknown: true,
      evidenceType: 'promo',
      status: 'official',
      url: 'https://example.com/student',
      verifiedAt: '2026-11-29',
      caveat: '학생 인증이 필요합니다.'
    },
    {
      id: 'cashback-large',
      eventId: 'card-2026-11',
      exclusiveGroup: 'card-2026-11-tiers',
      stackable: false,
      services: ['chatgpt', 'claude', 'cursor'],
      title: '카드 캐시백 15,000원',
      kind: 'cashback',
      savingType: 'cashback',
      baselineUsd: null,
      actualPriceUsd: null,
      savingPeriodMonths: 1,
      savingUsd: 11.11,
      savingPercent: null,
      faceValueUsd: null,
      savingOriginal: CARD_ORIGINAL,
      eligibility: { audience: ['anyone'], regions: ['korea'], cards: ['shinhan'], verification: null },
      applyBy: KST(2),
      endsAt: KST(32),
      deadlineUnknown: false,
      evidenceType: 'promo',
      status: 'official',
      url: 'https://example.com/card',
      verifiedAt: '2026-11-29',
      caveat: '간편결제는 제외입니다.'
    },
    {
      id: 'cashback-small',
      eventId: 'card-2026-11',
      exclusiveGroup: 'card-2026-11-tiers',
      stackable: false,
      services: ['chatgpt', 'claude', 'cursor'],
      title: '카드 캐시백 3,000원',
      kind: 'cashback',
      savingType: 'cashback',
      baselineUsd: null,
      actualPriceUsd: null,
      savingPeriodMonths: 1,
      savingUsd: 2.22,
      savingPercent: null,
      faceValueUsd: null,
      rewardLabel: '네이버페이 포인트',
      savingOriginal: { currency: 'KRW', amount: 3000, fxRate: 1350, fxAsOf: '2026-11-28', fxSource: 'https://example.com/fx' },
      eligibility: { audience: ['anyone'], regions: ['korea'], cards: ['shinhan'], verification: null },
      applyBy: KST(5),
      endsAt: KST(32),
      deadlineUnknown: false,
      evidenceType: 'promo',
      status: 'official',
      url: 'https://example.com/card',
      verifiedAt: '2026-11-29',
      caveat: '간편결제는 제외입니다.'
    },
    {
      id: 'credit-bonus',
      eventId: 'credit-2026-11',
      exclusiveGroup: null,
      stackable: true,
      services: ['chatgpt'],
      title: '특별 지급 크레딧 $25',
      kind: 'credits',
      savingType: 'credit',
      baselineUsd: null,
      actualPriceUsd: null,
      savingPeriodMonths: null,
      savingUsd: null,
      savingPercent: null,
      faceValueUsd: 25,
      savingOriginal: null,
      eligibility: { audience: ['existing'], regions: ['global'], cards: [], verification: null },
      applyBy: KST(9),
      endsAt: null,
      deadlineUnknown: false,
      evidenceType: 'promo',
      status: 'check',
      url: 'https://example.com/credit',
      verifiedAt: '2026-11-29',
      caveat: '구독료 절감이 아닌 사용 크레딧입니다.'
    },
    {
      id: 'monthly-discount',
      eventId: 'kb-2026-11',
      exclusiveGroup: null,
      stackable: true,
      services: ['chatgpt', 'claude'],
      title: 'KB 월 반복 할인',
      kind: 'payment',
      savingType: 'discount',
      baselineUsd: null,
      actualPriceUsd: null,
      savingPeriodMonths: 1,
      savingUsd: 2.25,
      savingPercent: null,
      faceValueUsd: null,
      savingOriginal: { currency: 'KRW', amount: 3000, fxRate: 1350, fxAsOf: '2026-11-28', fxSource: 'https://example.com/fx' },
      eligibility: { audience: ['anyone'], regions: ['korea'], cards: ['kb'], verification: null },
      applyBy: null,
      endsAt: null,
      deadlineUnknown: false,
      ongoing: true,
      evidenceType: 'terms',
      status: 'official',
      url: 'https://example.com/kb',
      verifiedAt: '2026-11-29',
      caveat: '월 최대 3,000원 반복 할인입니다.'
    },
    {
      id: 'usage-bonus',
      eventId: 'usage-2026-11',
      exclusiveGroup: null,
      stackable: true,
      services: ['chatgpt'],
      title: '사용량 2배 프로모션',
      kind: 'promo',
      savingType: 'usage',
      baselineUsd: 25,
      actualPriceUsd: 25,
      savingPeriodMonths: null,
      savingUsd: null,
      savingPercent: null,
      faceValueUsd: null,
      savingOriginal: null,
      eligibility: { audience: ['new'], regions: ['global'], cards: [], verification: null },
      applyBy: KST(1),
      endsAt: KST(31),
      deadlineUnknown: false,
      evidenceType: 'promo',
      status: 'official',
      url: 'https://example.com/usage',
      verifiedAt: '2026-11-29',
      caveat: '금액 절감이 아닙니다.'
    },
    {
      id: 'ends-only-promo',
      eventId: 'ends-2026-11',
      exclusiveGroup: null,
      stackable: true,
      services: ['opencode'],
      title: '종료일만 있는 단가 할인',
      kind: 'promo',
      savingType: 'usage',
      baselineUsd: null,
      actualPriceUsd: null,
      savingPeriodMonths: 1,
      savingUsd: null,
      savingPercent: 0.5,
      faceValueUsd: null,
      savingOriginal: null,
      eligibility: { audience: ['anyone'], regions: ['global'], cards: [], verification: null },
      applyBy: null,
      endsAt: KST(2),
      deadlineUnknown: true,
      evidenceType: 'pricing',
      status: 'official',
      url: 'https://example.com/ends',
      verifiedAt: '2026-11-29',
      caveat: '토큰 단가 50% 할인입니다.'
    },
    {
      id: 'closed-offer',
      eventId: 'closed-2026-10',
      exclusiveGroup: null,
      stackable: true,
      services: ['cursor'],
      title: '종료된 학생 할인',
      kind: 'student',
      savingType: 'subscription',
      baselineUsd: 20,
      actualPriceUsd: 10,
      savingPeriodMonths: 3,
      savingUsd: 30,
      savingPercent: 0.5,
      faceValueUsd: null,
      savingOriginal: null,
      eligibility: { audience: ['student'], regions: ['global'], cards: [], verification: 'student' },
      applyBy: KST(-3),
      endsAt: KST(-1),
      deadlineUnknown: false,
      evidenceType: 'promo',
      status: 'official',
      url: 'https://example.com/closed',
      verifiedAt: '2026-11-20',
      caveat: '종료된 혜택입니다.'
    }
  ]
};

const ERROR_MESSAGE = '혜택 데이터를 불러오지 못했습니다. 새로고침 후 다시 확인하세요.';

async function mockDeals(page, { body = FIXTURE, status = 200 } = {}) {
  await page.route('**/deals.json*', (route) => route.fulfill({
    status,
    contentType: 'application/json',
    body: typeof body === 'string' ? body : JSON.stringify(body)
  }));
}

test('혜택을 유형별 섹션과 지표로 보여준다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await expect(page.locator('.subs-card')).toHaveCount(8);
  await expect(page.locator('#subsResultCount')).toHaveText('8개');
  await expect(page.locator('#availableCount')).toHaveText('5');
  await expect(page.locator('#checkCount')).toHaveText('1');
  await expect(page.locator('#pricedCount')).toHaveText('4');
  await expect(page.locator('#endingCount')).toHaveText('3');
  await expect(page.locator('.subs-section-head h2')).toContainText([
    '기간형 할인', '월 반복 할인', '1회성 혜택', '금액 환산 불가', '마감된 혜택'
  ]);
  const student = page.locator('[data-subs-id="student-plus-12m"]');
  await expect(student).toContainText('학생 혜택 종료 후 갱신가');
  await expect(student).toContainText('7,500원');
  await expect(student).toContainText('90,000원 상당');
  await expect(student).toContainText('(환산)');
  await expect(student).toContainText('12개월 적용');
});

test('1회성 혜택은 캐시백 다음에 크레딧을, 각각 금액순으로 보여준다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const once = page.locator('.subs-section').filter({ hasText: '1회성 혜택' });
  const ids = await once.locator('.subs-card').evaluateAll((cards) => cards.map((card) => card.dataset.subsId));
  expect(ids).toEqual(['cashback-large', 'cashback-small', 'credit-bonus']);
  await expect(once.locator('[data-subs-id="credit-bonus"]')).toContainText('액면가');
  await expect(once.locator('[data-subs-id="credit-bonus"]')).toContainText('$25');
  await expect(once.locator('[data-subs-id="cashback-small"]')).toContainText('네이버페이 포인트');
});

test('마감된 혜택은 이용 가능 집계에서 빠지고 마감 섹션에 남는다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const closed = page.locator('.subs-section').filter({ hasText: '마감된 혜택' });
  await expect(closed.locator('.subs-card')).toHaveCount(1);
  await expect(closed.locator('.subs-card')).toContainText('신청 마감');
  await expect(page.locator('#availableCount')).toHaveText('5');
});

test('신청 마감이 없으면 혜택 종료일로 D-day를 표시한다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const card = page.locator('[data-subs-id="ends-only-promo"]');
  await expect(card.locator('.subs-dday')).toContainText('종료 D-2');
  await expect(card.locator('.subs-dday')).toHaveClass(/soon/);
});

test('상시 반복 할인은 상시 배지를 달고 마감 임박에서 제외된다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const card = page.locator('[data-subs-id="monthly-discount"]');
  await expect(card.locator('.subs-dday')).toHaveText('상시');
  await expect(card).toContainText('월 반복 할인');
  await expect(card).toContainText('최대 3,000원');
  await expect(page.locator('#endingCount')).toHaveText('3');
  const monthly = page.locator('.subs-section').filter({ hasText: '월 반복 할인' });
  await expect(monthly.locator('.subs-card')).toHaveCount(1);
});

test('대상·유형 필터와 초기화가 동작한다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await page.locator('#subsAudience').selectOption('student');
  await expect(page.locator('.subs-card')).toHaveCount(2);
  await page.locator('#subsKind').selectOption('cashback');
  await expect(page.locator('.subs-card')).toHaveCount(0);
  await page.locator('#subsReset').click();
  await expect(page.locator('.subs-card')).toHaveCount(8);
});

test('복수 서비스 혜택이 각 서비스 필터에 나타난다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  for (const service of ['chatgpt', 'claude', 'cursor']) {
    await page.locator('#subsService').selectOption(service);
    await expect(page.locator('[data-subs-id="cashback-large"]')).toHaveCount(1);
  }
});

test('중복 적용 불가 혜택에는 택1 배지가 붙는다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await expect(page.locator('[data-subs-id="cashback-large"] .subs-exclusive')).toHaveText('택1');
  await expect(page.locator('[data-subs-id="cashback-small"] .subs-exclusive')).toHaveText('택1');
  await expect(page.locator('[data-subs-id="usage-bonus"] .subs-exclusive')).toHaveCount(0);
});

test('검색어로 혜택을 좁힌다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await page.locator('#subsQuery').fill('학생');
  await expect(page.locator('.subs-card')).toHaveCount(2);
});

test('정렬을 마감 임박 순으로 바꿀 수 있다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await page.locator('#subsSort').selectOption('deadline');
  const once = page.locator('.subs-section').filter({ hasText: '1회성 혜택' });
  const ids = await once.locator('.subs-card').evaluateAll((cards) => cards.map((card) => card.dataset.subsId));
  expect(ids).toEqual(['cashback-large', 'cashback-small', 'credit-bonus']);
});

test('환율 기준과 원화 캐시백 참고값을 표시한다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await expect(page.locator('#subsFxNote')).toContainText('1,350원');
  await expect(page.locator('#subsFxNote')).toContainText('참고값');
  await expect(page.locator('[data-subs-id="cashback-large"]')).toContainText('≈ $11.11');
});

test('조사하지 못한 영역을 화면에 표시한다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await expect(page.locator('#subsNotes')).toBeVisible();
  await expect(page.locator('#subsNoteList li')).toHaveCount(2);
  await expect(page.locator('#subsNoteList')).toContainText('Claude · 확인 못 함');
  await expect(page.locator('#subsNoteList')).toContainText('페루 · 부분 확인');
});

test('점검 범위와 미확인 경로를 드러낸다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const sources = page.locator('#subsSources');
  await expect(sources).toBeVisible();
  await expect(page.locator('#subsSourceList li')).toHaveCount(2);
  await expect(sources).toContainText('서비스 공식 요금 · 확인 완료');
  await expect(sources).toContainText('커뮤니티 · 미확인');
});

test('혜택이 0건이어도 정상 상태로 표시한다', async ({ page }) => {
  await mockDeals(page, { body: { ...FIXTURE, items: [] } });
  await page.goto('/ai-subs/');
  await expect(page.locator('.subs-card')).toHaveCount(0);
  await expect(page.locator('#subsEmpty')).toBeVisible();
  await expect(page.locator('#subsEmptyMessage')).toHaveText('지금 확인된 혜택이 없습니다.');
  await expect(page.locator('#availableCount')).toHaveText('0');
  await expect(page.locator('#subsResultCount')).toHaveText('0개');
});

test('deals.json이 404면 오류 문구를 표시한다', async ({ page }) => {
  await mockDeals(page, { status: 404, body: '' });
  await page.goto('/ai-subs/');
  await expect(page.locator('#subsEmpty')).toBeVisible();
  await expect(page.locator('#subsEmptyMessage')).toHaveText(ERROR_MESSAGE);
  await expect(page.locator('.subs-card')).toHaveCount(0);
  await expect(page.locator('#availableCount')).toHaveText('-');
  await expect(page.locator('#checkCount')).toHaveText('-');
});

test('잘못된 JSON이면 예외 없이 오류 문구를 표시한다', async ({ page }) => {
  await mockDeals(page, { body: 'not json' });
  await page.goto('/ai-subs/');
  await expect(page.locator('#subsEmptyMessage')).toHaveText(ERROR_MESSAGE);
});

test('숨김 보기에서도 다른 필터가 함께 적용된다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  await page.locator('[data-subs-id="cashback-large"] .card-hide').click();
  await expect(page.locator('[data-subs-id="cashback-large"]')).toHaveCount(0);

  await page.locator('#subsStatus').selectOption('hidden');
  await expect(page.locator('.subs-card')).toHaveCount(1);
  await page.locator('#subsService').selectOption('gemini');
  await expect(page.locator('.subs-card')).toHaveCount(0);
});

test('사이드 기그 확인 기록은 AI 구독 확인 상태에 영향을 주지 않는다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/side-gigs/');
  await page.evaluate(() => {
    localStorage.setItem('sideGigSeenIds', JSON.stringify(['cashback-large', 'student-plus-12m']));
  });
  await page.goto('/ai-subs/');
  const card = page.locator('.subs-card').first();
  const id = await card.getAttribute('data-subs-id');
  await expect(card).toHaveClass(/is-unreviewed/);
  await card.hover();
  await expect(card).not.toHaveClass(/is-unreviewed/);
  const stored = await page.evaluate(() => ({
    ai: JSON.parse(localStorage.getItem('aiSubsSeenIds') || '[]'),
    side: JSON.parse(localStorage.getItem('sideGigSeenIds') || '[]')
  }));
  expect(stored.ai).toContain(id);
  expect(stored.side).toContain('cashback-large');
});

test('390/760/761/1440px에서 가로 스크롤이 없다', async ({ page }) => {
  await mockDeals(page);
  for (const width of [390, 760, 761, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/ai-subs/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${width}px 가로 오버플로`).toBeLessThanOrEqual(0);
    await expect(page.locator('.subs-card').first()).toBeVisible();
  }
});

test('키보드 Tab으로 필터에 도달한다', async ({ page }) => {
  await mockDeals(page);
  await page.goto('/ai-subs/');
  const filterIds = ['subsQuery', 'subsKind', 'subsService', 'subsAudience', 'subsRegion', 'subsStatus', 'subsSort', 'subsReset'];
  let reached = '';
  for (let i = 0; i < 20 && !reached; i += 1) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => document.activeElement?.id || '');
    if (filterIds.includes(id)) reached = id;
  }
  expect(filterIds).toContain(reached);
});

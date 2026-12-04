import { test, expect } from '@playwright/test';

const job = (id, market = 'online', overrides = {}) => ({
  id, market, title: `Nicole test ${id}`, company: 'Example Studio', source: 'Job Platform',
  url: `https://example.org/${id}`, category: 'marketing', description: 'Marketing role',
  location: market === 'online' ? 'Remote' : '전북 전주시 덕진구',
  firstSeenAt: '2026-10-20T00:00:00Z', lastSeenAt: '2026-10-23T00:00:00Z',
  postedAt: '2026-10-19', languageRequirements: 'English', languageFitStatus: 'match',
  eligibilityStatus: 'unknown', collectionState: 'seen', ...overrides
});
const feed = { updatedAt: new Date().toISOString(), sourceStatus: [{ source: 'Job Platform', status: 'ok', count: 2 }], jobs: [
  job('online'), job('local', 'offline'), job('near', 'offline', { location: '전북 익산시', languageFitStatus: 'mismatch' }),
  job('old', 'offline', { collectionState: 'not_seen', location: '서울특별시' }),
  job('interpret', 'online', { category: 'interpreting', title: 'Live video interpreter' })
] };

test.beforeEach(async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: feed }));
});

test('Nicole local refresh requests new collection and replaces the displayed feed', async ({ page }) => {
  let refreshCalls = 0;
  await page.route('**/api/refresh?profile=nicole', (route) => {
    refreshCalls++;
    return route.fulfill({ json: { ...feed, jobs: [job('fresh-online')] } });
  });
  await page.goto('/nicole/');
  await expect(page.locator('#jobs')).toContainText('Nicole test online');
  await page.locator('#refreshBtn').click();
  await expect(page.locator('#jobs')).toContainText('Nicole test fresh-online');
  await expect(page.locator('#jobs')).not.toContainText('Nicole test online');
  expect(refreshCalls).toBe(1);
});

test('Nicole local refresh failure retains the last known feed', async ({ page }) => {
  await page.route('**/api/refresh?profile=nicole', (route) => route.fulfill({ status: 503, body: 'Upstream unavailable' }));
  await page.goto('/nicole/');
  await page.locator('#refreshBtn').click();
  await expect(page.locator('#jobs')).toContainText('Nicole test online');
  await expect(page.locator('#loadErrorBanner')).toBeVisible();
});

test('mandatory German jobs are omitted but optional German/Spanish and Germany-based English jobs remain', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed, jobs: [
      ...feed.jobs,
      job('de-title', 'online', { title: 'German-speaking Marketing Coordinator', languageRequirements: 'German' }),
      job('de-required', 'online', { languageRequirements: '', description: 'Fluent German required for this role.' }),
      job('de-mixed', 'offline', { title: 'Sales & Marketing (German/Spanish)', languageRequirements: 'German/Spanish communication' }),
      job('germany-english', 'online', { title: 'English Marketing in Germany', location: 'Berlin, Germany', languageRequirements: 'English', description: 'Serving German clients; all work in English.' })
    ]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#jobs')).toContainText('English Marketing in Germany');
  await expect(page.locator('#jobs')).not.toContainText('German-speaking Marketing Coordinator');
  await expect(page.locator('#jobs .job-card')).toHaveCount(2);
  await page.locator('#marketDomestic').click();
  await expect(page.locator('#jobs')).toContainText('Sales & Marketing (German/Spanish)');
  await expect(page.locator('#jobs .job-card')).toHaveCount(3);
});

test('former Nicole preview URL redirects to the integrated Nicole screen and keeps deep-link parameters', async ({ page }) => {
  await page.goto('/nicole-next/?origin=old-preview#jobs');
  await expect(page).toHaveURL(/\/nicole\/\?origin=old-preview#jobs$/);
  await expect(page).toHaveTitle("Nicole's Job Radar");
  await expect(page.locator('#marketOverseas')).toHaveText('Online');
});

test('Nicole shared screen renders the shared app with her own feed and branding', async ({ page }) => {
  await page.goto('/nicole/');
  await expect(page).toHaveTitle("Nicole's Job Radar");
  await expect(page.locator('#marketOverseas')).toHaveText('Online');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await expect(page.locator('#jobs')).toContainText('Nicole test online');
  await expect(page.locator('#jobs')).not.toContainText('Live video interpreter');
  await expect(page.locator('#jobs .compensation-value').first()).toHaveText('Pay not listed');
  await expect(page.locator('#jobs .distance-summary').first()).toBeHidden();
  await expect(page.locator('#jobs .eligibility-badge').first()).toHaveText('Work eligibility unverified');
  // Munseong-only card trims must not reach Nicole: she keeps the fit number.
  await expect(page.locator('#jobs .profile-fit').first()).toContainText(/Fit \d+|적합도 \d+/);
  await expect(page.locator('#nicolePlatformLinks')).toContainText('KOWORK');
  await expect(page.locator('#nicoleHiddenManager')).toBeVisible();
  await expect(page.locator('#updatedAt')).toHaveText(/^Last checked \d{4}\.\d{2}\.\d{2} \d{2}:\d{2}/);
});

test('Nicole prioritizes currently collected review candidates without certifying work eligibility', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed,
    jobs: [
      job('fresh-possible', 'online', { title: 'Digital Marketing Assistant', eligibilityStatus: 'possible', collectionState: 'seen' }),
      job('older', 'online', { title: 'Digital Marketing Assistant', collectionState: 'not_seen' }),
      job('restricted', 'online', { title: 'Digital Marketing Assistant', eligibilityStatus: 'restricted', collectionState: 'seen' }),
      job('wrong-language', 'online', { title: 'Digital Marketing Assistant', languageFitStatus: 'mismatch', collectionState: 'seen' })
    ]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#stats')).toContainText('Current listings to review');
  await expect(page.locator('#stats .stat').first()).toContainText('1');
  await expect(page.locator('.job-card').first()).toContainText('Digital Marketing Assistant');
  await expect(page.locator('.job-card').first().locator('.eligibility-badge')).toContainText('possible');
  await expect(page.locator('#jobs')).not.toContainText('wrong-language');
  await page.locator('#nicoleReviewCurrent').click();
  await expect(page.locator('#archiveFilter')).toHaveValue('review');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await expect(page.locator('#jobs')).not.toContainText('older');
  await page.locator('#archiveFilter').selectOption('archived');
  await expect(page.locator('#jobs')).toContainText('Digital Marketing Assistant');
  await expect(page.locator('#stats .stat').first()).toContainText('0');
});

test('Nicole current collection does not resurrect an explicitly unsupported language specialist', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed,
    jobs: [
      job('language-hard', 'online', {
        title: 'Kinyarwanda Language Specialist - AI Trainer', location: 'Worldwide',
        languageFitStatus: 'match', description: 'Native fluency in Kinyarwanda is required.'
      }),
      job('spanish-content', 'online', { title: 'Spanish Social Media Content Specialist' })
    ]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#jobs')).not.toContainText('Kinyarwanda Language Specialist');
  await page.locator('#archiveFilter').selectOption('current');
  await expect(page.locator('#jobs')).toContainText('Spanish Social Media Content Specialist');
  await expect(page.locator('#jobs')).not.toContainText('Kinyarwanda Language Specialist');
  await page.locator('#statusFilter').selectOption('all');
  await expect(page.locator('#jobs')).toContainText('Kinyarwanda Language Specialist');
});

test('Nicole collection health distinguishes failed, partial and optional manual sources', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed,
    sourceStatus: [
      { source: 'Jobicy', status: 'partial', count: 2, failures: ['HTTP 429'], detail: '2/4 requests completed; HTTP 429 rate-limited' },
      { source: 'Xsolla', status: 'error', count: 0, detail: 'The operation was aborted due to timeout' },
      { source: '사용자 저장 공고', status: 'not_configured', count: 0, detail: 'Optional manual file absent' },
      { source: 'ProZ', status: 'manual', count: 0 }
    ]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#sourceHealth')).toContainText('Xsolla');
  await expect(page.locator('#sourceHealth')).toContainText('Jobicy');
  await expect(page.locator('#sourceHealth')).toContainText('2/4');
  await expect(page.locator('#sourceHealth')).not.toContainText('사용자 저장 공고');
  await expect(page.locator('#updatedAt')).toContainText('Source errors: Xsolla');
  await expect(page.locator('#updatedAt')).not.toContainText('사용자 저장 공고');
});

test('Nicole preserves optional hide reasons across reload and restores them without losing saved jobs', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('.job-card .favorite').first().click();
  await page.locator('.job-card .dismiss').first().click();
  await expect(page.locator('#hideReasonChoice')).toBeVisible();
  await page.locator('#hideReasonChoice').selectOption('not_relevant');
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('job-search-radar-nicole');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return new Promise((resolve, reject) => {
      const tx = db.transaction('state', 'readonly');
      const r = tx.objectStore('state').get('current');
      r.onsuccess = () => { const values = r.result?.values || {}; db.close(); resolve(JSON.parse(values.jobHiddenReasons || '{}')); };
      r.onerror = () => reject(r.error);
    });
  })).toEqual({ online: 'not_relevant' });
  await page.reload();
  await page.locator('#statusFilter').selectOption('hidden');
  await expect(page.locator('#jobs')).toContainText('Hidden reason: Not relevant');
  await page.locator('.job-card .dismiss').first().click();
  await page.locator('#statusFilter').selectOption('active');
  await expect(page.locator('#jobs')).toContainText('Nicole test online');
  await expect(page.locator('.job-card .favorite').first()).toHaveClass(/active/);
  await expect(page.locator('.job-card .dismiss').first()).toHaveAttribute('aria-label', /hide/i);
});

test('Nicole hidden manager restore buttons discard stale reason metadata', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('.job-card .dismiss').first().click();
  await page.locator('#hideReasonChoice').selectOption('location');
  await page.locator('#nicoleHiddenList').getByRole('button', { name: /Restore hidden job: Nicole test online/ }).click();
  await expect(page.locator('#nicoleHiddenCount')).toHaveText('0 hidden');
  await page.locator('.job-card .dismiss').first().click();
  await page.locator('#hideReasonChoice').selectOption('pay');
  await page.locator('#nicoleRestoreAll').click();
  await expect(page.locator('#nicoleHiddenCount')).toHaveText('0 hidden');
  await expect.poll(() => page.evaluate(async () => {
    const request = indexedDB.open('job-search-radar-nicole');
    const db = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction('state', 'readonly');
    const row = await new Promise((resolve, reject) => { const r = tx.objectStore('state').get('current'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    db.close();
    return JSON.parse(row?.values?.jobHiddenReasons || '{}');
  })).toEqual({});
});

test('Nicole automatically hides fit failures and language mismatches', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed, jobs: [...feed.jobs, job('korean-required', 'online', {
      title: 'Korean Content Marketer', description: 'TOPIK 4 required for this role.'
    })]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#fitFilter')).toHaveCount(0);
  await expect(page.locator('#languageFitFilter')).toHaveCount(0);
  await expect(page.locator('#jobs')).not.toContainText('Korean Content Marketer');
  await page.locator('#marketDomestic').click();
  await expect(page.locator('#jobs')).not.toContainText('near');
});

async function seedOriginalState(page, original) {
  await page.route('**/munseong/app.js', (route) => route.fulfill({ body: '', contentType: 'text/javascript' }));
  await page.goto('/nicole/');
  await page.evaluate(async (doc) => {
    const request = indexedDB.open('dubu-job-radar', 1);
    await new Promise((resolve, reject) => {
      request.onupgradeneeded = () => request.result.createObjectStore('state');
      request.onsuccess = resolve;
      request.onerror = reject;
    });
    const db = request.result;
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put(doc, 'current');
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = reject; });
    db.close();
  }, original);
  await page.unroute('**/munseong/app.js');
  await page.reload();
}

test('Nicole saved language-mismatch job remains available in saved history', async ({ page }) => {
  await seedOriginalState(page, {
    saved: ['near'], hidden: { jobs: [], companies: [], sources: [] }, manual: []
  });
  await page.locator('#marketDomestic').click();
  await page.locator('#statusFilter').selectOption('saved');
  await expect(page.locator('#jobs')).toContainText('Nicole test near');
});

test('Nicole hidden language-mismatch job remains available in hidden history', async ({ page }) => {
  await seedOriginalState(page, {
    saved: [], hidden: { jobs: ['near'], companies: [], sources: [] }, manual: []
  });
  await page.locator('#marketDomestic').click();
  await page.locator('#statusFilter').selectOption('hidden');
  await expect(page.locator('#jobs')).toContainText('Nicole test near');
});
test('Nicole retains commute, province and archived filters without language controls', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('#marketDomestic').click();
  await expect(page.locator('#jobs .job-card')).toHaveCount(2);
  await expect(page.locator('#jobs')).not.toContainText('near');
  await page.locator('#commuteFilter').selectOption('nearby');
  await expect(page.locator('#jobs')).toContainText('local');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await page.locator('#commuteFilter').selectOption('all');
  await page.locator('#archiveFilter').selectOption('archived');
  await expect(page.locator('#jobs')).toContainText('old');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
});

test('Nicole can save, hide company or source, restore and keep states after reload', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('#jobs .favorite').first().click();
  await page.locator('#statusFilter').selectOption('saved');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await page.locator('#jobs .hide-actions').getByRole('button', { name: 'Hide company' }).click();
  await expect(page.locator('#jobs .job-card')).toHaveCount(0);
  await expect(page.locator('#nicoleHiddenCount')).toHaveText('1 hidden');
  await page.locator('#nicoleHiddenList').getByRole('button', { name: /Restore hidden company/ }).click();
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#jobs .favorite.active')).toHaveCount(1);
});

test('Manual Upwork and KOWORK jobs retain category, person market, source and saved state', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('#addJobBtn').click();
  await page.locator('#addForm [name=title]').fill('Upwork test lead');
  await page.locator('#addForm [name=url]').fill('https://www.upwork.com/jobs/~test-lead');
  await page.locator('#addForm [name=nicoleCategory]').selectOption('content');
  await page.locator('#addForm button[value=default]').click();
  await expect(page.locator('#jobs')).toContainText('Upwork test lead');
  await expect(page.locator('#jobs')).toContainText('Upwork');
  await expect(page.locator('#nicoleManualEntries')).toContainText('Upwork test lead');
  await page.locator('#addJobBtn').click();
  await page.locator('#addForm [name=title]').fill('KOWORK test lead');
  await page.locator('#addForm [name=url]').fill('https://kowork.kr/en/jobs/test');
  await page.locator('#addForm [name=nicoleMarket]').selectOption('offline');
  await page.locator('#addForm [name=nicoleCategory]').selectOption('marketing');
  await page.locator('#addForm button[value=default]').click();
  await expect(page.locator('#marketDomestic')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#jobs')).toContainText('KOWORK test lead');
  await page.reload();
  await expect(page.locator('#jobs')).toContainText('KOWORK test lead');
  await page.locator('#marketOverseas').click();
  await expect(page.locator('#jobs')).toContainText('Upwork test lead');
});

test('Collection source drawer retains manual platform search links and states', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: {
    ...feed, sourceStatus: [{ source: 'Upwork', status: 'manual', count: 0, checkedAt: '2026-10-23T12:00:00Z',
      manualSearches: [{ label: 'Spanish translation', url: 'https://www.upwork.com/nx/search/jobs/?q=spanish%20translation' }] }]
  } }));
  await page.goto('/nicole/');
  await expect(page.locator('#nicoleSourceList')).toContainText('Upwork');
  await expect(page.locator('#nicoleSourceList')).toContainText('Manual search');
  await expect(page.locator('#nicoleSourceList').getByRole('link', { name: /Spanish translation/ })).toHaveAttribute('href', /upwork\.com/);
});

test('Two Nicole shared screen tabs share saved and hidden state without touching Munseong DB', async ({ page, context }) => {
  const other = await context.newPage();
  await other.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: feed }));
  await Promise.all([page.goto('/nicole/'), other.goto('/nicole/')]);
  await page.locator('#jobs .favorite').click();
  await expect(other.locator('#jobs .favorite.active')).toHaveCount(1);
  await other.locator('#jobs .hide-actions').getByRole('button', { name: 'Hide source' }).first().click();
  await expect(page.locator('#nicoleHiddenCount')).toContainText('1 hidden');
  const dbNames = await page.evaluate(async () => (await indexedDB.databases()).map((item) => item.name));
  expect(dbNames).toContain('job-search-radar-nicole');
  expect(dbNames).not.toContain('job-search-radar');
});

test('Nicole shared screen remains read-only if IndexedDB fails', async ({ page }) => {
  await page.addInitScript(() => { indexedDB.open = () => { throw new Error('Storage denied'); }; });
  await page.goto('/nicole/');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  await expect(page.locator('#storageStatus')).toBeVisible();
  await expect(page.locator('#addJobBtn')).toBeDisabled();
});

test('Nicole shared screen has no horizontal overflow at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/nicole/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('Nicole cards are marked reviewed only with the button', async ({ page }) => {
  await page.goto('/nicole/');
  const card = page.locator('#jobs .job-card').first();
  await expect(card.locator('.confirm-seen')).toHaveText('Mark reviewed');
  await card.hover();
  await page.waitForTimeout(900);
  await expect(card).toHaveClass(/is-unreviewed/);
  await expect(card.locator('.seen-status')).toBeHidden();
  await card.locator('.confirm-seen').click();
  await expect(card).not.toHaveClass(/is-unreviewed/);
  await expect(card.locator('.seen-status')).toBeVisible();
  await expect(card.locator('.confirm-seen')).toBeHidden();
});

test('Nicole details keep eligibility and verification labels English', async ({ page }) => {
  await page.goto('/nicole/');
  await page.locator('#jobs .details').first().click();
  await expect(page.locator('#detailsMeta')).toContainText('Work eligibility unverified');
  await expect(page.locator('#detailsMeta')).not.toContainText('한국에서 지원 가능성');
  await expect(page.locator('#detailsTrust')).toContainText('Work eligibility unverified');
  await expect(page.locator('#detailsTrust')).not.toContainText('한국에서 지원 가능성');
  await expect(page.locator('#detailsTags')).toBeHidden();
  await expect(page.locator('#detailsVerifiedAt')).toContainText(/last checked|verification time unknown/i);
  await expect(page.locator('#detailsVerifiedAt')).not.toContainText('모집 출처 마지막 확인');
});

test('Nicole detail fit gaps use English labels', async ({ page }) => {
  await page.route('**/feeds/dubu.json?*', (route) => route.fulfill({ json: { ...feed, jobs: [
    job('mx', 'online', { title: 'Ads Quality Rater - Spanish (Mexico)', location: 'Mexico', remote: true, languageRequirements: 'Spanish' })
  ] } }));
  await page.goto('/nicole/');
  await page.locator('#jobs .details').first().click();
  await expect(page.locator('#detailsFitReasons')).toContainText('Check whether remote work is possible outside that country');
  await expect(page.locator('#detailsFitReasons')).not.toContainText('해당 국가 외 원격 지원 가능 여부 확인');
});

test('English interface has no remaining Korean outside listing data', async ({ page }) => {
  await page.goto('/nicole/');
  await expect(page.locator('#jobs .job-card')).toHaveCount(1);
  const findUiKorean = () => page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const results = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (!element || !/[가-힣]/.test(node.nodeValue || '')) continue;
      if (element.closest('script, style, template, noscript, .title, .company, .description, .meta, .tags, .tag, .source, .trust-badge, .compensation-value, .workplace, #detailsDescription, #detailsWorkplace')) continue;
      if (element.closest('[hidden]')) continue;
      if (element.getClientRects().length === 0) continue;
      results.push({ element: element.outerHTML.slice(0, 140), text: node.nodeValue.trim().slice(0, 220) });
    }
    return results;
  });
  expect(await findUiKorean()).toEqual([]);
  await page.locator('#marketDomestic').click();
  expect(await findUiKorean()).toEqual([]);
  await page.locator('#jobs .details').first().click();
  await expect(page.locator('#detailsTags')).toBeAttached();
  expect(await findUiKorean()).toEqual([]);
});

test('retired classic address opens the shared Nicole screen', async ({ page }) => {
  await page.goto('/nicole-classic/');
  await expect(page).toHaveURL(/\/nicole\/$/);
});

test('first shared screen visit migrates original state once without modifying source document', async ({ page }) => {
  await page.route('**/munseong/app.js', (route) => route.fulfill({ body: '', contentType: 'text/javascript' }));
  await page.goto('/nicole/');
  const original = {
    saved: ['online', 'manual:legacy'], hidden: { jobs: ['local'], companies: ['Example company'], sources: ['A platform'] },
    manual: [{ id: 'manual:legacy', title: 'Upwork research lead', url: 'https://www.upwork.com/jobs/~example', market: 'online', category: 'content', company: 'Test Client' }], revision: 4
  };
  await page.evaluate(async (doc) => {
    const request = indexedDB.open('dubu-job-radar', 1);
    await new Promise((resolve, reject) => { request.onupgradeneeded = () => request.result.createObjectStore('state'); request.onsuccess = resolve; request.onerror = reject; });
    const db = request.result;
    const tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(doc, 'current');
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = reject; }); db.close();
  }, original);
  await page.unroute('**/munseong/app.js');
  await page.reload();
  await expect(page.locator('#nicoleHiddenCount')).toHaveText('3 hidden');
  await expect(page.locator('#nicoleManualEntries')).toContainText('Upwork research lead');
  const persisted = await page.evaluate(async () => {
    const read = (name) => new Promise((resolve, reject) => {
      const req = indexedDB.open(name); req.onsuccess = () => {
        const tx = req.result.transaction('state'); const get = tx.objectStore('state').get('current');
        get.onsuccess = () => { req.result.close(); resolve(get.result); }; get.onerror = reject;
      }; req.onerror = reject;
    });
    return { original: await read('dubu-job-radar'), next: await read('job-search-radar-nicole') };
  });
  expect(persisted.original).toEqual(original);
  expect(JSON.parse(persisted.next.values.jobFavorites)).toContain('online');
  expect(JSON.parse(persisted.next.values.manualJobs)[0].source).toBe('Upwork');
  expect(persisted.next.migrated).toBe(true);
  await page.evaluate(async () => {
    const req = indexedDB.open('dubu-job-radar');
    await new Promise((resolve) => { req.onsuccess = resolve; });
    const db = req.result;
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put({ saved: ['changed-source'], hidden: { jobs: [], companies: [], sources: [] }, manual: [], revision: 5 }, 'current');
    await new Promise((resolve) => { tx.oncomplete = resolve; }); db.close();
  });
  await page.reload();
  expect(await page.evaluate(async () => new Promise((resolve) => {
    const req = indexedDB.open('job-search-radar-nicole'); req.onsuccess = () => {
      const tx = req.result.transaction('state'); const get = tx.objectStore('state').get('current');
      get.onsuccess = () => resolve(JSON.parse(get.result.values.jobFavorites));
    };
  }))).toContain('online');
});

test('Nicole hide undo survives a general success toast and runs from the keyboard', async ({ page }) => {
  await page.goto('/nicole/');
  const card = page.locator('#jobs .job-card').filter({ hasText: 'Nicole test online' });
  await expect(card).toHaveCount(1);

  await card.locator('.dismiss').focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveCount(0);
  await expect(page.locator('#undoToast')).toBeVisible();
  await expect(page.locator('#undoHide')).toBeFocused();

  await page.locator('#importStateFile').setInputFiles({
    name: 'ok.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schema: 'job-search-radar-state', version: 1, favorites: [] }))
  });
  await expect(page.locator('#toast')).toBeVisible();
  await expect(page.locator('#undoToast')).toBeVisible();
  await expect(page.locator('#undoHide')).toBeVisible();
  await expect(page.locator('#undoHide')).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('#jobs .job-card').filter({ hasText: 'Nicole test online' })).toHaveCount(1);
  await expect(page.locator('#undoToast')).toBeHidden();
});

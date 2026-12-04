import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Optional local Chromium-family browser when Playwright's bundled browser is not installed.
if (process.env.HOUSEHOLD_BROWSER_PATH) test.use({ launchOptions: { executablePath: process.env.HOUSEHOLD_BROWSER_PATH } });

test('가구 지원 목록은 공식 링크와 신청기한을 구분한다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Keep the eight-card snapshot valid after the 2026-12-01 TOPIK deadline.
  await page.clock.install({ time: new Date('2026-11-20T12:00:00+09:00') });
  await page.goto('/household/');
  await expect(page.getByRole('heading', { name: /우리 집에 맞는 혜택을/ })).toBeVisible();
  await expect(page.locator('#totalCount')).toHaveText('8');
  await expect(page.locator('.card')).toHaveCount(8);
  await expect(page.getByRole('link', { name: '공식 근거 ↗' })).toHaveCount(8);
  await expect(page.getByRole('link', { name: /신청|조회/ })).toHaveCount(0);
  const housing = page.locator('[data-program-id="housing-benefit-2026"]');
  await expect(housing.getByRole('link', { name: '공식 근거 ↗' })).toHaveAttribute('href', 'https://www.myhome.go.kr/hws/portal/cont/selectHousingBenefitView.do');
  await expect(housing.locator('a[href="https://www.bokjiro.go.kr/"]')).toHaveCount(0);
  const hrefs = await page.locator('#programs a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(hrefs.every((href) => href?.startsWith('https://'))).toBe(true);
  await expect(page.locator('[data-program-id="jeonju-exam-fee-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-marriage-migrant-ged-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-newlywed-wedding-cost-dec-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-wedding-in-jeonju-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="employment-support-i-2026"]')).toHaveCount(1);
  await expect(page.locator('[data-program-id="earned-income-2025-late"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="rent-tax-credit-2025"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-youth-mind-care-2026-nov"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-saeil-women-intern-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonbuk-youth-daldali-savings-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="mental-health-counseling-voucher-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-citizen-safety-insurance-2026"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-multicultural-home-visit-education"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-multicultural-child-language-development"]')).toHaveCount(0);
  await expect(page.locator('[data-program-id="jeonju-bilingual-family-environment"]')).toHaveCount(0);
  await expect(page.locator('#programs')).not.toContainText('스포츠강좌이용권');
  await expect(page.locator('#programs')).not.toContainText('문화누리카드');
  await expect(page.locator('#programs')).not.toContainText('소상공인 카드수수료');
  await expect(page.locator('#programs')).not.toContainText('아이돌봄서비스');
  await expect(page.locator('#programs')).not.toContainText('전세대출 이자');
  await expect(page.locator('#programs')).not.toContainText('난임부부');
  await expect(page.locator('[data-program-id="jeonju-family-center-topik-fall-2026"]').getByRole('link', { name: '프로그램 목록 ↗' })).toHaveCount(1);
  await page.locator('#category').selectOption('tax');
  await expect(page.locator('.card')).toHaveCount(0);
  await expect(page.locator('#empty')).toBeVisible();
  expect(errors).toEqual([]);
});

test('허용 목록·신청 링크·마감 여부를 각각 검증한다', async ({ page }) => {
  const data = JSON.parse(await readFile(new URL('../../public/household/data/programs.json', import.meta.url), 'utf8'));
  const source = new Map(data.programs.map((program) => [program.id, program]));
  const open = structuredClone(source.get('employment-support-i-2026'));
  open.end = '2026-11-21';
  const noLink = structuredClone(source.get('tomorrow-learning-2026'));
  delete noLink.applyUrl;
  const closed = structuredClone(source.get('housing-benefit-2026'));
  closed.end = '2026-11-19';
  const notAllowed = structuredClone(source.get('jeonju-exam-fee-2026'));
  notAllowed.end = '2026-12-31';
  notAllowed.applyUrl = 'https://example.org/apply';

  await page.clock.install({ time: new Date('2026-11-20T12:00:00+09:00') });
  await page.route('**/household/data/programs.json*', (route) => route.fulfill({
    json: { researchedAt: '2026-11-20', programs: [open, noLink, closed, notAllowed] }
  }));
  await page.goto('/household/');
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(page.locator('.card')).toHaveAttribute('data-program-id', 'employment-support-i-2026');
  await page.locator('#query').fill('국민취업지원제도');
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(page.locator('#totalCount')).toHaveText('1');

  await page.clock.fastForward(2 * 24 * 60 * 60 * 1000);
  await page.locator('#query').dispatchEvent('input');
  await expect(page.locator('.card')).toHaveCount(0);
  await expect(page.locator('#totalCount')).toHaveText('0');
  await expect(page.locator('#openCount')).toHaveText('0');
});

test('마감된 추적 프로그램의 상태와 메모를 잃지 않는다', async ({ page }) => {
  const data = JSON.parse(await readFile(new URL('../../public/household/data/programs.json', import.meta.url), 'utf8'));
  const source = new Map(data.programs.map((program) => [program.id, program]));
  const open = structuredClone(source.get('tomorrow-learning-2026'));
  open.end = '2026-12-31';
  const expired = structuredClone(open);
  expired.end = '2026-01-01';
  let showExpired = false;

  await page.route('**/household/data/programs.json*', (route) => route.fulfill({
    json: { researchedAt: '2026-11-20', programs: [showExpired ? expired : open] }
  }));
  await page.goto('/household/');
  const card = page.locator('[data-program-id="tomorrow-learning-2026"]');
  await card.getByRole('combobox', { name: /신청 상태/ }).selectOption('preparing');
  await card.getByRole('textbox', { name: /개인 메모/ }).fill('만료 후에도 보존');
  await card.getByRole('textbox', { name: /개인 메모/ }).blur();
  await expect(page.locator('#savedCount')).toHaveText('1');

  showExpired = true;
  await page.reload();
  await expect(page.locator('.card')).toHaveCount(0);
  await expect(page.locator('#savedCount')).toHaveText('1');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.tracking['tomorrow-learning-2026'].status).toBe('preparing');
  expect(backup.tracking['tomorrow-learning-2026'].note).toBe('만료 후에도 보존');
});

test('별도 IndexedDB로 가구 정보와 신청 메모를 저장하고 새로고침 후 복원한다', async ({ page }) => {
  await page.goto('/household/');
  // The page opens IndexedDB asynchronously; a fast navigation can finish
  // before its first transaction starts, especially under parallel E2E load.
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name)))
    .toContain('jeonju-household-support-v1');
  const before = await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name));
  expect(before).not.toContain('job-search-radar');
  expect(before).not.toContain('dubu-job-radar');
  await page.locator('#profileToggle').click();
  await page.locator('#selfBirthYear').fill('1988');
  await page.locator('#spouseBirthYear').fill('1999');
  await page.locator('[name=housing]').selectOption('monthly');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#profileSummary')).toContainText('1988 / 1999');
  const program = page.locator('[data-program-id="tomorrow-learning-2026"]');
  await program.getByRole('combobox', { name: /신청 상태/ }).selectOption('preparing');
  await program.getByRole('textbox', { name: /개인 메모/ }).fill('훈련과정 상담 문의');
  await program.getByRole('textbox', { name: /개인 메모/ }).blur();
  await expect(page.locator('#savedCount')).toHaveText('1');
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('jeonju-household-support-v1');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return new Promise((resolve) => {
      const tx = db.transaction('household', 'readonly');
      const r = tx.objectStore('household').get('current');
      r.onsuccess = () => { const result = r.result; db.close(); resolve(result?.tracking?.['tomorrow-learning-2026']?.note); };
    });
  })).toBe('훈련과정 상담 문의');
  await page.reload();
  await expect(page.locator('#savedCount')).toHaveText('1');
  await expect(page.locator('#profileSummary')).toContainText('1988 / 1999');
  await expect(page.locator('[data-program-id="tomorrow-learning-2026"] textarea')).toHaveValue('훈련과정 상담 문의');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = await readFile(await download.path());
  const parsed = JSON.parse(backup.toString('utf8'));
  expect(parsed.profile.selfBirthYear).toBe('1988');
  expect(parsed.tracking['tomorrow-learning-2026'].note).toBe('훈련과정 상담 문의');
  await page.locator('[data-program-id="tomorrow-learning-2026"] select').selectOption('none');
  await expect(page.locator('#savedCount')).toHaveText('0');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#importFile').setInputFiles({ name: 'household-backup.json', mimeType: 'application/json', buffer: backup });
  await expect(page.locator('#savedCount')).toHaveText('1');
  await expect(page.locator('[data-program-id="tomorrow-learning-2026"] textarea')).toHaveValue('훈련과정 상담 문의');
  const after = await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name));
  expect(after).toEqual(before);
});

test('두 탭에서 다른 카드와 같은 카드의 상태·메모를 교차 저장해도 잃지 않는다', async ({ context }) => {
  const tabA = await context.newPage();
  const tabB = await context.newPage();
  const readHousehold = (page) => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('jeonju-household-support-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('household', 'readonly');
      const request = tx.objectStore('household').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record || null;
  });
  const readRecord = (page, id) => readHousehold(page).then((record) => record?.tracking?.[id] || null);
  const field = (page, id, role) => page.locator(`[data-program-id="${id}"]`).getByRole(role, { name: /신청 상태|개인 메모/ });

  await tabA.goto('/household/');
  await tabB.goto('/household/');
  await expect(tabA.locator('[data-program-id="tomorrow-learning-2026"]')).toBeVisible();
  await expect(tabB.locator('[data-program-id="employment-support-i-2026"]')).toBeVisible();

  // Tab A saves first. Tab B still holds its pre-save state, so a full-state
  // write would erase this record when the second tab saves another card.
  await field(tabA, 'tomorrow-learning-2026', 'combobox').selectOption('preparing');
  await expect.poll(() => readRecord(tabA, 'tomorrow-learning-2026').then((record) => record?.status)).toBe('preparing');
  await field(tabB, 'employment-support-i-2026', 'combobox').selectOption('applied');
  await expect.poll(() => readRecord(tabB, 'employment-support-i-2026').then((record) => record?.status)).toBe('applied');
  expect((await readRecord(tabA, 'tomorrow-learning-2026'))?.status).toBe('preparing');

  await tabA.reload();
  await expect(tabA.locator('[data-program-id="tomorrow-learning-2026"] select')).toHaveValue('preparing');
  await expect(tabA.locator('[data-program-id="employment-support-i-2026"] select')).toHaveValue('applied');

  // Same card, different fields: A edits only the note, then stale B edits only
  // the status. The stored record must keep both.
  const note = tabA.locator('[data-program-id="tomorrow-learning-2026"] textarea');
  await note.fill('교차 저장 메모');
  await note.blur();
  await expect.poll(() => readRecord(tabA, 'tomorrow-learning-2026').then((record) => record?.note)).toBe('교차 저장 메모');
  await tabB.locator('[data-program-id="tomorrow-learning-2026"] select').selectOption('finished');
  await expect.poll(() => readRecord(tabB, 'tomorrow-learning-2026').then((record) => `${record?.status}|${record?.note}`))
    .toBe('finished|교차 저장 메모');

  await tabB.reload();
  await expect(tabB.locator('[data-program-id="tomorrow-learning-2026"] select')).toHaveValue('finished');
  await expect(tabB.locator('[data-program-id="tomorrow-learning-2026"] textarea')).toHaveValue('교차 저장 메모');

  // Tab A stores a profile value. Tab B's form was drawn before that value
  // existed; after B reconciles A's value into state, submitting B's unchanged
  // form must not send an empty birth year and clear A's value.
  await tabA.locator('#profileToggle').click();
  await tabA.locator('#selfBirthYear').fill('1988');
  await tabA.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect.poll(() => readHousehold(tabA).then((record) => record?.profile?.selfBirthYear)).toBe('1988');
  await tabB.locator('#profileToggle').click();
  await tabB.locator('[data-program-id="housing-benefit-2026"] select').selectOption('interested');
  await expect.poll(() => readHousehold(tabB).then((record) => record?.profile?.selfBirthYear)).toBe('1988');
  await tabB.locator('[name=housing]').selectOption('monthly');
  await tabB.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect.poll(() => readHousehold(tabB).then((record) => `${record?.profile?.selfBirthYear}|${record?.profile?.housing}`))
    .toBe('1988|monthly');
  await tabB.reload();
  await expect(tabB.locator('#selfBirthYear')).toHaveValue('1988');
  await expect(tabB.locator('[name=housing]')).toHaveValue('monthly');
});

test('저장 실패 뒤 같은 카드와 프로필 재제출은 최신 값을 DB와 백업에 반영한다', async ({ page }) => {
  await page.addInitScript(() => {
    const originalPut = IDBObjectStore.prototype.put;
    let failedStatus = false;
    let failedProfile = false;
    IDBObjectStore.prototype.put = function (value, key) {
      if (!failedStatus && value?.tracking?.['tomorrow-learning-2026']?.status === 'preparing') {
        failedStatus = true;
        this.transaction.abort();
        return {};
      }
      if (!failedProfile && value?.profile?.selfBirthYear === '1988') {
        failedProfile = true;
        this.transaction.abort();
        return {};
      }
      return originalPut.call(this, value, key);
    };
  });
  const readStored = () => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('jeonju-household-support-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('household', 'readonly');
      const request = tx.objectStore('household').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record;
  });

  await page.goto('/household/');
  const card = page.locator('[data-program-id="tomorrow-learning-2026"]');
  await card.getByRole('combobox', { name: /신청 상태/ }).selectOption('preparing');
  await expect(page.locator('#notice')).toContainText('저장하지 못했습니다');
  await card.getByRole('combobox', { name: /신청 상태/ }).selectOption('applied');
  await expect.poll(() => readStored().then((record) => record?.tracking?.['tomorrow-learning-2026']?.status)).toBe('applied');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.tracking['tomorrow-learning-2026'].status).toBe('applied');

  await page.locator('#profileToggle').click();
  await page.locator('#selfBirthYear').fill('1988');
  await page.locator('#notice').evaluate((node) => { node.textContent = ''; });
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('저장하지 못했습니다');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('가구 정보가 이 브라우저에 저장되었습니다');
  await expect.poll(() => readStored().then((record) => record?.profile?.selfBirthYear)).toBe('1988');
});

test('프로필 저장 실패 뒤 원래 값으로 되돌려 submit하면 이전 값이 복원된다', async ({ page }) => {
  await page.addInitScript(() => {
    const originalPut = IDBObjectStore.prototype.put;
    let failed = false;
    IDBObjectStore.prototype.put = function (value, key) {
      if (!failed && value?.profile?.selfBirthYear === '1990') {
        failed = true;
        this.transaction.abort();
        return {};
      }
      return originalPut.call(this, value, key);
    };
  });
  const readStored = () => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('jeonju-household-support-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('household', 'readonly');
      const request = tx.objectStore('household').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record;
  });
  await page.goto('/household/');
  await page.locator('#profileToggle').click();
  await page.locator('#selfBirthYear').fill('1988');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('저장되었습니다');
  await page.locator('#selfBirthYear').fill('1990');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('저장하지 못했습니다');
  await page.locator('#selfBirthYear').fill('1988');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('저장되었습니다');
  await expect(page.locator('#profileSummary')).toContainText('1988');
  await expect.poll(() => readStored().then((record) => record?.profile?.selfBirthYear)).toBe('1988');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.profile.selfBirthYear).toBe('1988');
});

test('IndexedDB가 없어도 프로필 되돌림은 메모리와 백업에 최종 폼 값을 반영한다', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
  });
  await page.goto('/household/');
  await page.locator('#profileToggle').click();
  const submit = () => page.getByRole('button', { name: '이 기기에 저장' }).click();
  const setYear = (value) => page.locator('#selfBirthYear').fill(value);
  await setYear('1988');
  await submit();
  await expect(page.locator('#notice')).toContainText('저장소 접근 불가');
  await setYear('1990');
  await submit();
  await expect(page.locator('#notice')).toContainText('저장소 접근 불가');
  await setYear('1988');
  await submit();
  await expect(page.locator('#notice')).toContainText('저장소 접근 불가');
  await expect(page.locator('#notice')).not.toContainText('저장되었습니다');
  await expect(page.locator('#profileSummary')).toContainText('1988');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.profile.selfBirthYear).toBe('1988');
});

test('백업 교체 저장이 실패하면 이전 화면과 실패한 로컬 변경을 보존한다', async ({ page }) => {
  await page.addInitScript(() => {
    const originalPut = IDBObjectStore.prototype.put;
    let failedLocal = false;
    let failedImport = false;
    IDBObjectStore.prototype.put = function (value, key) {
      if (!failedLocal && value?.profile?.selfBirthYear === '1990') {
        failedLocal = true;
        this.transaction.abort();
        return {};
      }
      if (!failedImport && value?.profile?.selfBirthYear === '2000') {
        failedImport = true;
        this.transaction.abort();
        return {};
      }
      return originalPut.call(this, value, key);
    };
  });
  await page.goto('/household/');
  const card = page.locator('[data-program-id="tomorrow-learning-2026"]');
  await card.getByRole('combobox', { name: /신청 상태/ }).selectOption('preparing');
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('jeonju-household-support-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('household', 'readonly');
      const request = tx.objectStore('household').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record?.tracking?.['tomorrow-learning-2026']?.status;
  })).toBe('preparing');

  await page.locator('#profileToggle').click();
  await page.locator('#selfBirthYear').fill('1990');
  await page.getByRole('button', { name: '이 기기에 저장' }).click();
  await expect(page.locator('#notice')).toContainText('저장하지 못했습니다');

  const imported = {
    version: 1,
    profile: { selfBirthYear: '2000' },
    tracking: { 'tomorrow-learning-2026': { status: 'applied', note: '가져온 메모', checked: true, updatedAt: '2026-11-20T00:00:00Z' } },
    hiddenIds: []
  };
  await page.locator('#notice').evaluate((node) => { node.textContent = ''; });
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#importFile').setInputFiles({
    name: 'household-import.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(imported))
  });
  await expect(page.locator('#notice')).toContainText('저장하지 못했습니다');
  await expect(page.locator('#selfBirthYear')).toHaveValue('1990');
  await expect(card.locator('select')).toHaveValue('preparing');

  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.profile.selfBirthYear).toBe('1990');
  expect(backup.tracking['tomorrow-learning-2026'].status).toBe('preparing');
});

test('모바일 390px 화면에서 가로 넘침 없이 목록 및 기존 프로필 이동', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-11-20T12:00:00+09:00') });
  await page.goto('/household/');
  await expect(page.getByRole('link', { name: 'Nicole' })).toHaveAttribute('href', '../nicole/');
  await expect(page.locator('.card')).toHaveCount(8);
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
  await page.goto('/munseong/');
  await expect(page.getByRole('link', { name: '우리 집 복지' })).toHaveAttribute('href', '../household/');
  const munseongWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(munseongWidth).toBeLessThanOrEqual(0);
  await page.goto('/nicole/');
  await expect(page.getByRole('link', { name: 'Benefits' })).toHaveAttribute('href', '../household/');
  const nicoleWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(nicoleWidth).toBeLessThanOrEqual(0);
});

test('복지카드에 머물면 확인 안 함 표시가 사라지고 확인 여부로 필터링한다', async ({ page }) => {
  await page.goto('/household/');
  const card = page.locator('[data-program-id="tomorrow-learning-2026"]');
  await expect(card).toHaveClass(/is-unreviewed/);
  await card.hover();
  await page.waitForTimeout(900);
  await expect(card).not.toHaveClass(/is-unreviewed/);
  await expect(card.locator('.seen-status')).toBeVisible();
  await page.locator('#tracking').selectOption('checked');
  await expect(page.locator('.card')).toHaveCount(0);
  await page.locator('#tracking').selectOption('unchecked');
  await expect(page.locator('#programs')).toContainText('국민내일배움카드');
  await page.reload();
  await page.locator('#tracking').selectOption('checked');
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(page.locator('#programs')).toContainText('국민내일배움카드');
  await page.locator('#tracking').selectOption('unchecked');
  await expect(page.locator('#programs')).not.toContainText('국민내일배움카드');
});

test('복지 카드를 숨기고 숨김 필터에서 복원한다', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-20T12:00:00+09:00') });
  await page.goto('/household/');
  await expect(page.locator('.card')).toHaveCount(8);
  const total = await page.locator('.card').count();
  await expect(page.locator('.card .card-hide')).toHaveCount(total);
  await page.locator('.card .card-hide').first().click();
  await expect(page.locator('.card')).toHaveCount(total - 1);
  await page.reload();
  await expect(page.locator('.card')).toHaveCount(total - 1);
  await page.locator('#tracking').selectOption('hidden');
  await expect(page.locator('.card')).toHaveCount(1);
  await page.locator('.card .card-hide').click();
  await expect(page.locator('.card')).toHaveCount(0);
  await page.locator('#tracking').selectOption('');
  await expect(page.locator('.card')).toHaveCount(total);
});

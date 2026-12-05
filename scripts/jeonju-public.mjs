const ROOT = 'https://www.jeonju.go.kr';
const BOARD_PATH = '/planweb/board/list.9is?boardUid=ff8080818b5bc5cf018ba8a272b9631f&contentUid=ff8080818990c349018b041a87bd395c';
const RESULT_NOTICE = /합격자|서류전형|면접심사|면접시험|시행계획|등록요령|최종합격|결과\s*발표|채용\s*결과/i;
const NON_JOB = /사업자\s*모집|선임직\s*이사|비상임\s*이사|입주\s*기업|수탁\s*기관|위탁\s*모집/i;

function decode(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number.parseInt(decimal, 10)))
    .replace(/\s+/g, ' ').trim();
}

function absoluteUrl(href) {
  try { return new URL(href, ROOT).href; } catch { return ''; }
}

function typeFor(title) {
  if (/기간제|기간제근로자/.test(title)) return '기간제';
  if (/임기제/.test(title)) return '임기제';
  if (/계약직|계약\s*직/.test(title)) return '계약직';
  if (/정규직/.test(title)) return '정규직';
  return '공공기관 채용';
}

export function parseJeonjuPublicList(html, page = 1) {
  const rows = [];
  for (const match of String(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = match[1];
    const titleMatch = row.match(/<td\b[^>]*class="[^"]*\btitle\b[^"]*"[^>]*>[\s\S]*?<a\b[^>]*href="([^"]*view\.9is[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleMatch) continue;
    const title = decode(titleMatch[2]);
    if (!title || RESULT_NOTICE.test(title) || NON_JOB.test(title)) continue;
    const url = absoluteUrl(titleMatch[1]);
    const dataUid = (() => { try { return new URL(url).searchParams.get('dataUid') || ''; } catch { return ''; } })();
    if (!url || !dataUid) continue;
    const afterTitle = row.slice(titleMatch.index + titleMatch[0].length);
    const company = decode(afterTitle.match(/^\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i)?.[1] || '') || '전주시';
    const dates = [...row.matchAll(/<td\b[^>]*class="[^"]*\bdate\b[^"]*"[^>]*>([\s\S]*?)<\/td>/gi)].map((item) => decode(item[1]));
    rows.push({
      id: `jeonju-public:${dataUid}`,
      sourcePostingId: dataUid,
      title,
      company,
      url,
      postedAt: /^\d{4}-\d{2}-\d{2}$/.test(dates[0] || '') ? dates[0] : '',
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(dates[1] || '') ? dates[1] : '',
      page
    });
  }
  return rows;
}

const WORKPLACE_LABEL = /근\s*무\s*장\s*소|근\s*무\s*지|소\s*재\s*지/;
const NON_WORKPLACE_CONTEXT = /접\s*수|제\s*출|문\s*의|방\s*문|우\s*편|이\s*메\s*일/;
const ADDRESS_ADMIN = '(?:전주시|완주군|군산시|익산시|정읍시|남원시|김제시)';
const ADDRESS_SUB = '(?:완산구|덕진구|[가-힣]{2,}(?:읍|면))';
const ADDRESS_PREFIX = `(?:전북특별자치도|전라북도|전북)?\\s*(?:${ADDRESS_ADMIN}\\s*)?(?:${ADDRESS_SUB}\\s*)?`;
const ROAD_ADDRESS = new RegExp(`${ADDRESS_PREFIX}[가-힣0-9]{2,}(?:로|길)\\s*\\d+(?:-\\d+)?`, 'g');
const LOT_ADDRESS = new RegExp(
  `(?:전북특별자치도|전라북도|전북)?\\s*${ADDRESS_ADMIN}\\s*(?:${ADDRESS_SUB}\\s*)?[가-힣0-9]{2,}(?:동|리|가)\\s*\\d+(?:-\\d+)?`
  + `|(?:전북특별자치도|전라북도|전북)?\\s*(?:${ADDRESS_ADMIN}\\s*)?${ADDRESS_SUB}\\s*[가-힣0-9]{2,}(?:동|리|가)\\s*\\d+(?:-\\d+)?`,
  'g'
);
const ADDRESS_START = new RegExp(
  `^(?:(?:전북특별자치도|전라북도|전북)\\s*)?(?:${ADDRESS_ADMIN}\\s*)(?:${ADDRESS_SUB}\\s*)?[가-힣0-9]{2,}(?:로|길|동|리|가)\\s*\\d`
  + `|^(?:(?:전북특별자치도|전라북도|전북)\\s*)?(?:완산구|덕진구)\\s*[가-힣0-9]{2,}(?:로|길|동|리|가)\\s*\\d`
);

function bodyContainer(html) {
  const raw = String(html || '');
  const start = raw.search(/<div[^>]*class="[^"]*\bview-con\b/i);
  if (start < 0) return raw;
  const tail = raw.slice(start);
  const end = tail.search(/<div[^>]*class="[^"]*\bview-list\b/i);
  return end > 0 ? tail.slice(0, end) : tail;
}

const BLOCK_BREAK = '\u0001';
function bodyLines(html) {
  const scoped = bodyContainer(html);
  const withBreaks = scoped.replace(/<\s*(?:br|\/p|\/div|\/li|\/tr|\/td|\/th)\b[^>]*>/gi, BLOCK_BREAK);
  return decode(withBreaks)
    .split(BLOCK_BREAK)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function normalizeWorkAddress(address) {
  const value = String(address || '').replace(/\s+/g, ' ').trim();
  if (!value) return '';
  if (/^(?:전북특별자치도|전라북도|전북)\s/.test(value)) return value;
  if (/^(?:전주시|완주군|군산시|익산시|정읍시|남원시|김제시)\s/.test(value)) return `전북특별자치도 ${value}`;
  if (/^(?:완산구|덕진구)\s/.test(value)) return `전북특별자치도 전주시 ${value}`;
  // Without a city/county/district prefix we cannot tell whether the address
  // belongs to Jeonju or a neighbouring county. Leave it unknown rather than guess.
  return '';
}

export function parseJeonjuPublicWorkAddress(html) {
  const lines = bodyLines(html);
  const addresses = new Set();
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!WORKPLACE_LABEL.test(line)) continue;
    if (NON_WORKPLACE_CONTEXT.test(line)) continue;
    const candidates = [line];
    // In table layouts the value can sit on the next line. Only accept it when
    // the label line itself is short and the next line starts with an address;
    // this prevents an unrelated reception-desk or footer address from leaking.
    const next = lines[index + 1];
    if (line.length <= 40 && next && ADDRESS_START.test(next) && !NON_WORKPLACE_CONTEXT.test(next)) {
      candidates.push(next);
    }
    for (const candidate of candidates) {
      for (const found of candidate.matchAll(ROAD_ADDRESS)) addresses.add(normalizeWorkAddress(found[0]));
      for (const found of candidate.matchAll(LOT_ADDRESS)) addresses.add(normalizeWorkAddress(found[0]));
    }
  }
  // Multiple distinct workplaces cannot be represented by one coordinate.
  const unique = [...addresses].filter(Boolean);
  return unique.length === 1 ? unique[0] : '';
}

async function detailWorkAddress(fetchText, url) {
  try {
    return parseJeonjuPublicWorkAddress(await fetchText(url));
  } catch { return ''; }
}

export async function collectJeonjuPublic({ fetchText, normalizeJob, sourceCollection, pages = [1, 2] } = {}) {
  let rows = [];
  let successes = 0;
  let failures = 0;
  for (const page of pages) {
    try {
      const html = await fetchText(`${ROOT}${BOARD_PATH}&page=${page}`);
      rows.push(...parseJeonjuPublicList(html, page));
      successes++;
    } catch {
      failures++;
    }
  }
  if (!successes) throw new Error('전주시 공공기관 채용 게시판을 확인하지 못했습니다.');
  const seen = new Set();
  const jobs = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const workAddress = await detailWorkAddress(fetchText, row.url);
    jobs.push(normalizeJob({
      ...row,
      ...(workAddress ? { workAddress, workAddressEvidence: 'detail_html' } : {}),
      source: '전주시 공공기관',
      type: typeFor(row.title),
      location: '전북특별자치도 전주시',
      countryCode: 'KR',
      workplaceMode: 'onsite',
      remote: false,
      locationEvidenceLevel: workAddress ? 'source_structured' : 'source_text',
      sourceListingState: 'public_list',
      description: '전주시 공식 시험·채용 게시판의 공개 채용 공고입니다. 근무지, 자격요건, 급여와 모집 상태는 원문에서 확인하세요.',
      tags: ['전주시', '공공기관'],
      deadlineType: row.deadline ? 'fixed' : '',
      deadlineDate: row.deadline || '',
      deadlineLabel: row.deadline || ''
    }));
  }
  return sourceCollection(jobs, rows.length, {
    discoveredCount: rows.length,
    searchAttemptCount: pages.length,
    searchSuccessCount: successes,
    searchFailureCount: failures
  });
}

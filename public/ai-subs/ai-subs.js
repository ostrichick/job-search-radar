import { renderFreshness } from '../shared/freshness.js';
import { formatDate } from '../shared/date-format.js';

const $ = (id) => document.getElementById(id);

const SEEN_KEY = 'aiSubsSeenIds';
const HIDDEN_KEY = 'aiSubsHiddenIds';
const EMPTY_MESSAGE = '지금 확인된 혜택이 없습니다.';
const ERROR_MESSAGE = '혜택 데이터를 불러오지 못했습니다. 새로고침 후 다시 확인하세요.';
const FRESHNESS_NOTE = '항목별 확인일은 카드에서 확인 · 신청 전 원문 재확인';

const SERVICE_LABELS = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', cursor: 'Cursor', opencode: 'OpenCode' };
const KIND_LABELS = {
  free: '무료', trial: '체험', student: '학생', promo: '프로모션',
  cashback: '캐시백', credits: '크레딧', bundle: '번들', annual: '주기 할인', payment: '결제 혜택'
};
const REGION_LABELS = { korea: '한국', peru: '페루', global: '전세계', limited: '일부 지역 한정' };
const AUDIENCE_LABELS = { anyone: '누구나', student: '학생', new: '신규 가입', existing: '기존 가입', startup: '스타트업' };
const CARD_LABELS = { shinhan: '신한카드', kb: 'KB국민카드', hana: '하나카드', okx: 'OKX Card', lotte: '롯데카드', samsung: '삼성카드', woori: '우리카드' };
const STATUS_LABELS = { official: '공식 확인', check: '확인 필요' };

// 섹션을 나눠 서로 다른 기간·성격의 혜택을 한 줄로 비교하지 않는다.
const SECTIONS = [
  { key: 'recurring', label: '기간형 할인', hint: '정해진 기간 동안의 절감액' },
  { key: 'monthly', label: '월 반복 할인', hint: '매월 반복되는 결제 할인 (기간형·1회성과 합산하지 않음)' },
  { key: 'once', label: '1회성 혜택', hint: '캐시백·특별 크레딧 (액면가는 구독료 절감과 별도)' },
  { key: 'usage', label: '금액 환산 불가', hint: '사용량·기능 혜택' },
  { key: 'closed', label: '마감된 혜택', hint: '신청 마감 또는 혜택 종료' }
];

const KST_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
});

const state = {
  items: [],
  updatedAt: '',
  fx: null,
  loadError: false,
  filters: { query: '', kind: '', service: '', audience: '', region: '', status: '', sort: 'saving' }
};

function readSet(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? new Set(stored) : new Set();
  } catch { /* 저장소를 쓸 수 없으면 빈 상태로 시작 */ }
  return new Set();
}
function writeSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* 메모리 상태는 유지 */ }
}
const seenIds = readSet(SEEN_KEY);
const hiddenIds = readSet(HIDDEN_KEY);
const displayedSeenIds = new Set(seenIds);

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
};
const finite = (value) => value != null && value !== '' && Number.isFinite(Number(value));
const usd = (value) => finite(value) ? `$${Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '';

function kstToday() { return KST_DATE.format(new Date()); }
function daysUntil(date) {
  if (!isDateOnly(date)) return null;
  const today = new Date(`${kstToday()}T00:00:00Z`).getTime();
  const target = new Date(`${date}T00:00:00Z`).getTime();
  return Math.round((target - today) / 86400000);
}
function isDateOnly(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value); }

// 신청 마감이 없으면 혜택 종료일을 마감으로 본다.
function deadlineOf(item) {
  if (isDateOnly(item.applyBy)) return { date: item.applyBy, label: '신청' };
  if (isDateOnly(item.endsAt)) return { date: item.endsAt, label: '종료' };
  return null;
}

function isExpired(item) {
  const today = kstToday();
  if (isDateOnly(item.applyBy) && item.applyBy < today) return true;
  if (isDateOnly(item.endsAt) && item.endsAt < today) return true;
  return false;
}

function isEndingSoon(item) {
  if (isExpired(item)) return false;
  const deadline = deadlineOf(item);
  if (!deadline) return false;
  const days = daysUntil(deadline.date);
  return days !== null && days >= 0 && days <= 7;
}

function sectionOf(item) {
  if (isExpired(item)) return 'closed';
  if (item.savingType === 'usage') return 'usage';
  if (item.savingType === 'subscription') return 'recurring';
  if (item.savingType === 'discount') return 'monthly';
  return 'once';
}

function savingValue(item) {
  if (finite(item.savingUsd)) return Number(item.savingUsd);
  if (finite(item.faceValueUsd)) return Number(item.faceValueUsd);
  return null;
}

function sorted(items) {
  return [...items].sort((a, b) => {
    if (state.filters.sort === 'deadline') {
      const da = deadlineOf(a);
      const db = deadlineOf(b);
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return daysUntil(da.date) - daysUntil(db.date);
    }
    // 크레딧 액면가는 실제 절감액과 같은 순위로 섞지 않는다.
    const rank = (item) => (item.savingType === 'credit' ? 1 : 0);
    const rankDiff = rank(a) - rank(b);
    if (rankDiff) return rankDiff;
    const sa = savingValue(a);
    const sb = savingValue(b);
    if (sa === null && sb === null) return 0;
    if (sa === null) return 1;
    if (sb === null) return -1;
    return sb - sa;
  });
}

function matches(item) {
  const f = state.filters;
  if (f.status === 'hidden' ? !hiddenIds.has(item.id) : hiddenIds.has(item.id)) return false;
  if (f.status && f.status !== 'hidden' && item.status !== f.status) return false;
  if (f.service && !item.services.includes(f.service)) return false;
  if (f.kind && item.kind !== f.kind) return false;
  if (f.audience && !item.eligibility.audience.includes(f.audience)) return false;
  if (f.region && !item.eligibility.regions.includes(f.region) && !item.eligibility.regions.includes('global')) return false;
  const query = f.query.trim().toLowerCase();
  if (!query) return true;
  return [
    item.services.map((service) => SERVICE_LABELS[service] || service).join(' '), item.title,
    KIND_LABELS[item.kind] || item.kind, item.caveat
  ].filter(Boolean).join(' ').toLowerCase().includes(query);
}

function ddayBadge(item) {
  if (item.ongoing) return el('span', 'tag subs-dday', '상시');
  const deadline = deadlineOf(item);
  if (deadline) {
    const days = daysUntil(deadline.date);
    if (days === null) return null;
    if (days < 0) return el('span', 'tag subs-dday closed', `${deadline.label} 마감`);
    return el('span', `tag subs-dday${days <= 7 ? ' soon' : ''}`,
      days === 0 ? `${deadline.label} D-day` : `${deadline.label} D-${days}`);
  }
  if (item.deadlineUnknown) return el('span', 'tag subs-dday unknown', '마감 미확인');
  return null;
}

function savingBlock(item) {
  const box = el('div', 'subs-price');
  if (item.savingType === 'usage') {
    const percent = finite(item.savingPercent) ? Math.round(item.savingPercent * 100) : null;
    box.append(el('span', 'subs-price-label', percent ? '단가 할인' : '금액 환산 불가'));
    box.append(el('strong', '', percent ? `${percent}% 할인` : '사용량·기능 혜택'));
    box.append(el('small', '', percent
      ? '토큰 단가 할인이라 실제 절감액은 사용량에 따라 달라집니다.'
      : '정가 대비 금액 절감이 아니라 사용량이 늘어나는 혜택입니다.'));
    return box;
  }
  if (item.savingType === 'discount') {
    const original = item.savingOriginal;
    box.append(el('span', 'subs-price-label', '월 반복 할인'));
    const amount = el('div', 'subs-amount');
    amount.append(el('strong', '', original && finite(original.amount)
      ? `최대 ${Number(original.amount).toLocaleString('ko-KR')}${item.rewardLabel ? ` ${item.rewardLabel}` : '원'}`
      : `최대 ${usd(item.savingUsd)}`));
    if (original && finite(original.amount)) amount.append(el('span', 'chip subs-estimate', `≈ ${usd(item.savingUsd)}`));
    box.append(amount);
    box.append(el('small', '', '매월 반복되는 할인입니다. 1회성 캐시백과 합산하지 않습니다.'));
    return box;
  }
  if (item.savingType === 'cashback') {
    const original = item.savingOriginal;
    box.append(el('span', 'subs-price-label', item.rewardLabel ? '1회 지급' : '1회 캐시백'));
    const amount = el('div', 'subs-amount');
    if (original && finite(original.amount)) {
      amount.append(el('strong', '', `${item.maxReward ? '최대 ' : ''}${Number(original.amount).toLocaleString('ko-KR')}${item.rewardLabel ? ` ${item.rewardLabel}` : '원'}`));
      amount.append(el('span', 'chip subs-estimate', `≈ ${usd(item.savingUsd)}`));
    } else {
      amount.append(el('strong', '', usd(item.savingUsd)));
    }
    box.append(amount);
    if (original) box.append(el('small', '', `환율 ${original.fxRate}원/USD · ${formatDate(original.fxAsOf)} 기준 참고값`));
    return box;
  }
  if (item.savingType === 'credit') {
    box.append(el('span', 'subs-price-label', '액면가'), el('strong', '', usd(item.faceValueUsd) || '확인 필요'));
    box.append(el('small', '', '구독료 절감액과 별도로 계산하지 않습니다.'));
    return box;
  }
  box.append(el('span', 'subs-price-label', item.baselineLabel ? `월 비용 · ${item.baselineLabel}` : '월 비용'));
  const amount = el('div', 'subs-amount');
  amount.append(el('strong', '', finite(item.actualPriceUsd) ? usd(item.actualPriceUsd) : '확인 필요'));
  if (finite(item.baselineUsd)) {
    const original = item.savingOriginal && finite(item.savingOriginal.amount)
      ? `정가 ${Number(item.savingOriginal.amount).toLocaleString('ko-KR')}원`
      : `정가 ${usd(item.baselineUsd)}`;
    amount.append(el('span', 'subs-baseline', original));
  } else {
    amount.append(el('span', 'subs-baseline', '정가 미확인'));
  }
  box.append(amount);
  const facts = [];
  if (finite(item.savingUsd)) {
    const percent = finite(item.savingPercent) ? `${Math.round(item.savingPercent * 100)}% · ` : '';
    const converted = item.savingOriginal && finite(item.savingOriginal.amount);
    facts.push(`${percent}${converted ? '≈ ' : ''}-${usd(item.savingUsd)}${converted ? ' (환산)' : ''}`);
    if (converted) {
      const months = finite(item.savingPeriodMonths) ? item.savingPeriodMonths : 1;
      facts.push(`${(Number(item.savingOriginal.amount) * months).toLocaleString('ko-KR')}원 상당`);
    }
  }
  if (finite(item.savingPeriodMonths)) facts.push(`${item.savingPeriodMonths}개월 적용`);
  if (facts.length) box.append(el('small', '', facts.join(' · ')));
  return box;
}

function factsBlock(item) {
  const facts = el('dl', 'subs-facts');
  const fact = (term, value) => {
    if (!value) return;
    const row = el('div');
    row.append(el('dt', '', term), el('dd', '', value));
    facts.append(row);
  };
  fact('대상', item.eligibility.audience.map((a) => AUDIENCE_LABELS[a] || a).join(' · '));
  fact('지역', item.eligibility.regions.map((r) => REGION_LABELS[r] || r).join(' · '));
  fact('카드', item.eligibility.cards.map((c) => CARD_LABELS[c] || c).join(' · '));
  if (item.eligibility.verification) fact('인증', '학생 인증 필요');
  if (!item.stackable) fact('중복', '같은 이벤트의 다른 구간과 택1');
  if (isDateOnly(item.endsAt)) fact('혜택 종료', formatDate(item.endsAt));
  return facts;
}

function renderCard(item) {
  const card = el('article', 'card subs-card');
  card.dataset.subsId = item.id;
  const seen = seenIds.has(item.id);
  card.classList.toggle('is-unreviewed', !seen);
  card.classList.toggle('is-seen', seen);

  const badges = el('div', 'card-top subs-badges');
  const seenStatus = el('span', 'seen-status', '확인됨');
  seenStatus.hidden = !seen;
  badges.append(
    seenStatus,
    el('span', `tag subs-status ${item.status}`, STATUS_LABELS[item.status] || item.status),
    el('span', 'tag subs-kind', KIND_LABELS[item.kind] || item.kind)
  );
  const dday = ddayBadge(item);
  if (dday) badges.append(dday);
  if (!item.stackable) badges.append(el('span', 'tag subs-exclusive', '택1'));

  const hide = el('button', 'card-hide', hiddenIds.has(item.id) ? '↶' : '×');
  hide.type = 'button';
  hide.title = hiddenIds.has(item.id) ? '숨김 해제' : '숨기기';
  hide.setAttribute('aria-label', `${item.title || '혜택'} ${hiddenIds.has(item.id) ? '숨김 해제' : '숨기기'}`);
  hide.addEventListener('click', () => toggleHidden(item));
  card.append(badges, hide);
  attachSeenTracking(card, item, seenStatus);

  const title = el('h3');
  const link = safeUrl(item.url);
  if (link) {
    const anchor = el('a', '', item.title);
    anchor.href = link;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    title.append(anchor);
  } else {
    title.textContent = item.title;
  }
  card.append(title);
  card.append(el('p', 'subs-service', item.services.map((service) => SERVICE_LABELS[service] || service).join(' · ')));
  card.append(savingBlock(item));
  card.append(factsBlock(item));
  if (item.caveat) card.append(el('p', 'subs-caveat', item.caveat));

  const actions = el('div', 'subs-actions');
  if (link) {
    const official = el('a', 'button secondary compact', '공식 페이지 ↗');
    official.href = link;
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    actions.append(official);
  }
  actions.append(el('span', 'subs-checked', `확인 ${formatDate(item.verifiedAt) || '-'}`));
  card.append(actions);
  return card;
}

function render() {
  if (state.loadError) return;
  const filtered = sorted(state.items.filter(matches));
  const grid = $('subsCards');
  grid.replaceChildren();

  let total = 0;
  for (const section of SECTIONS) {
    const items = filtered.filter((item) => sectionOf(item) === section.key);
    if (!items.length) continue;
    const block = el('section', 'subs-section');
    const head = el('div', 'subs-section-head');
    head.append(el('h2', '', section.label), el('span', '', section.hint));
    block.append(head);
    const list = el('div', 'cards subs-grid');
    for (const item of items) list.append(renderCard(item));
    block.append(list);
    grid.append(block);
    total += items.length;
  }

  $('subsResultCount').textContent = `${total}개`;
  $('subsEmpty').hidden = total > 0;
  if (!total) $('subsEmptyMessage').textContent = EMPTY_MESSAGE;
}

function renderMetrics() {
  // 같은 이벤트(구간·택1 포함)는 1건으로 세고, 공식 확인과 확인 필요를 분리한다.
  const active = state.items.filter((item) => !isExpired(item));
  const events = (items) => new Set(items.map((item) => item.eventId)).size;
  $('availableCount').textContent = String(events(active.filter((item) => item.status === 'official')));
  $('checkCount').textContent = String(events(active.filter((item) => item.status === 'check')));
  $('pricedCount').textContent = String(events(active.filter((item) => item.savingType !== 'usage' && savingValue(item) !== null)));
  $('endingCount').textContent = String(events(active.filter(isEndingSoon)));
}

function paintFreshness(value, unchecked) {
  const root = $('aiSubsUpdatedAt').closest('.hero-aside');
  renderFreshness(root, { value, source: 'manual', unchecked });
  const note = root.querySelector('small');
  if (note) note.textContent = FRESHNESS_NOTE;
}

function paintFx(fx) {
  const node = $('subsFxNote');
  if (!node) return;
  node.replaceChildren();
  if (!fx || !finite(fx.usdKrw)) { node.hidden = true; return; }
  node.hidden = false;
  node.append(document.createTextNode(
    `환율 기준 ${formatDate(fx.asOf) || '-'} · 1 USD = ${Number(fx.usdKrw).toLocaleString('ko-KR')}원 · `
  ));
  const url = safeUrl(fx.source);
  if (url) {
    const anchor = el('a', '', '출처');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    node.append(anchor);
  } else {
    node.append(document.createTextNode('출처 미확인'));
  }
  node.append(document.createTextNode(' · 모든 현지 통화 환산 금액의 달러 표시는 참고값입니다.'));
}

const NOTE_AREAS = { claude: 'Claude', cursor: 'Cursor', peru: '페루', payment: '결제·수수료' };
const NOTE_RESULTS = { partial: '부분 확인', none: '확인 못 함', full: '확인' };

// 조사하지 못한 영역을 화면에 남겨 빈 칸을 추정으로 메우지 않게 한다.
function paintNotes(notes) {
  const section = $('subsNotes');
  const list = $('subsNoteList');
  if (!section || !list) return;
  list.replaceChildren();
  if (Array.isArray(notes)) {
    for (const note of notes) {
      if (!note || typeof note !== 'object' || !note.note) continue;
      const area = NOTE_AREAS[note.area] || note.area || '기타';
      const result = NOTE_RESULTS[note.result] || '';
      const item = el('li');
      item.append(el('strong', '', result ? `${area} · ${result}` : area), document.createTextNode(` ${note.note}`));
      list.append(item);
    }
  }
  section.hidden = list.childElementCount === 0;
}

const SOURCE_RESULTS = { done: '확인 완료', partial: '부분 확인', gap: '미확인' };

// 어떤 경로를 실제로 훑었고 무엇이 비어 있는지 화면에 남긴다.
function paintSources(sources) {
  const section = $('subsSources');
  const list = $('subsSourceList');
  if (!section || !list) return;
  list.replaceChildren();
  if (Array.isArray(sources)) {
    for (const source of sources) {
      if (!source || typeof source !== 'object' || !source.name) continue;
      const item = el('li');
      item.append(el('strong', '', source.name), document.createTextNode(` · ${SOURCE_RESULTS[source.result] || source.result || '미확인'}`));
      if (source.detail) item.append(document.createTextNode(` — ${source.detail}`));
      if (source.lastChecked) item.append(document.createTextNode(` (${formatDate(source.lastChecked)})`));
      list.append(item);
    }
  }
  section.hidden = list.childElementCount === 0;
}

function toggleHidden(item) {
  hiddenIds.has(item.id) ? hiddenIds.delete(item.id) : hiddenIds.add(item.id);
  writeSet(HIDDEN_KEY, hiddenIds);
  render();
  $('subsStatus').focus({ preventScroll: true });
}

function markSeen(item, card, badge) {
  if (seenIds.has(item.id)) return;
  seenIds.add(item.id);
  card.classList.remove('is-unreviewed');
  card.classList.add('is-seen');
  if (badge) badge.hidden = false;
  writeSet(SEEN_KEY, seenIds);
}

function attachSeenTracking(card, item, badge) {
  let timer = null;
  const arm = () => {
    if (seenIds.has(item.id)) return;
    clearTimeout(timer);
    timer = setTimeout(() => markSeen(item, card, badge), 450);
  };
  const disarm = () => { clearTimeout(timer); timer = null; };
  card.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') arm(); });
  card.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch' && !timer) arm(); }, { passive: true });
  card.addEventListener('pointerleave', disarm);
  card.addEventListener('focusin', arm);
  card.addEventListener('focusout', disarm);
}

async function load() {
  try {
    const response = await fetch('./deals.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || !Array.isArray(data.items)) throw new Error('혜택 데이터 형식이 올바르지 않습니다.');
    state.items = data.items.filter((item) => item && typeof item === 'object');
    state.updatedAt = data.updatedAt || '';
    state.fx = data.fx && typeof data.fx === 'object' ? data.fx : null;
    state.loadError = false;
    paintFreshness(state.updatedAt, state.items.filter((item) => item.status === 'check').length);
    paintFx(state.fx);
    paintNotes(data.researchNotes);
    paintSources(data.sources);
    if (data.disclaimer) $('subsDisclaimer').textContent = data.disclaimer;
    renderMetrics();
    render();
  } catch {
    state.items = [];
    state.loadError = true;
    paintFreshness(null, null);
    $('subsResultCount').textContent = '0개';
    $('subsCards').replaceChildren();
    $('subsEmptyMessage').textContent = ERROR_MESSAGE;
    $('subsEmpty').hidden = false;
    for (const id of ['availableCount', 'checkCount', 'pricedCount', 'endingCount']) $(id).textContent = '-';
  }
}

function safeUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

const bind = (id, key) => $(id).addEventListener('change', () => {
  state.filters[key] = $(id).value;
  render();
});
bind('subsKind', 'kind');
bind('subsService', 'service');
bind('subsAudience', 'audience');
bind('subsRegion', 'region');
bind('subsStatus', 'status');
bind('subsSort', 'sort');

let queryTimer = null;
$('subsQuery').addEventListener('input', () => {
  clearTimeout(queryTimer);
  queryTimer = setTimeout(() => { state.filters.query = $('subsQuery').value; render(); }, 150);
});

$('subsReset').addEventListener('click', () => {
  Object.assign(state.filters, { query: '', kind: '', service: '', audience: '', region: '', status: '', sort: 'saving' });
  for (const id of ['subsQuery', 'subsKind', 'subsService', 'subsAudience', 'subsRegion', 'subsStatus', 'subsSort']) $(id).value = '';
  $('subsSort').value = 'saving';
  render();
});

load();

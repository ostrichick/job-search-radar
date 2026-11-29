import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = path.join(root, 'public/ai-subs/deals.json');

const SERVICES = ['chatgpt', 'claude', 'gemini', 'cursor', 'opencode'];
const KINDS = ['trial', 'student', 'promo', 'cashback', 'credits', 'bundle', 'payment'];
const SAVING_TYPES = ['subscription', 'cashback', 'credit', 'usage', 'discount'];
const AUDIENCES = ['anyone', 'student', 'new', 'existing', 'startup'];
const REGIONS = ['korea', 'peru', 'global', 'limited'];
const CARDS = ['shinhan', 'kb', 'hana', 'okx', 'lotte', 'samsung', 'woori'];
const EVIDENCE = ['pricing', 'promo', 'terms', 'community'];
const STATUSES = ['official', 'check'];
const CURRENCIES = ['KRW', 'PEN'];

const KST_TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());
const TOLERANCE = 0.03;

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}
function isTimestampOrDate(value) {
  if (typeof value !== 'string' || !value) return false;
  if (isDateOnly(value)) return true;
  return Number.isFinite(Date.parse(value));
}
function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}
const isNumber = (value) => Number.isFinite(value);
const close = (a, b) => Math.abs(a - b) <= TOLERANCE;

const raw = await fs.readFile(dataFile, 'utf8');
let data;
try { data = JSON.parse(raw); } catch (error) { assert.fail(`public/ai-subs/deals.json is not valid JSON: ${error.message}`); }

assert.ok(isTimestampOrDate(data.updatedAt), 'updatedAt must be a date or ISO timestamp');
assert.ok(typeof data.disclaimer === 'string' && data.disclaimer.trim(), 'disclaimer must be a non-empty string');
assert.ok(data.fx && typeof data.fx === 'object', 'fx is required');
assert.ok(isNumber(data.fx.usdKrw) && data.fx.usdKrw > 0, 'fx.usdKrw must be a positive number');
assert.ok(isNumber(data.fx.penPerUsd) && data.fx.penPerUsd > 0, 'fx.penPerUsd must be a positive number');
assert.ok(isDateOnly(data.fx.asOf), 'fx.asOf must be a real YYYY-MM-DD date');
assert.ok(isHttpsUrl(data.fx.source), 'fx.source must be an https URL');
assert.ok(Array.isArray(data.items), 'items must be an array (0 items is a valid state)');
assert.ok(Array.isArray(data.researchNotes), 'researchNotes must be an array (may be empty)');
for (const [index, note] of data.researchNotes.entries()) {
  assert.ok(note && typeof note === 'object', `researchNotes[${index}] must be an object`);
  assert.ok(typeof note.area === 'string' && note.area.trim(), `researchNotes[${index}] area is required`);
  assert.ok(['partial', 'none', 'full'].includes(note.result), `researchNotes[${index}] result is invalid`);
  assert.ok(typeof note.note === 'string' && note.note.trim(), `researchNotes[${index}] note is required`);
}
assert.ok(Array.isArray(data.sources) && data.sources.length > 0, 'sources must be a non-empty array so coverage gaps stay visible');
const REQUIRED_CHANNELS = ['official', 'card_kr', 'card_global', 'telecom', 'bank_fintech', 'platform', 'community', 'regional'];
const seenSources = new Set();
for (const [index, source] of data.sources.entries()) {
  assert.ok(source && typeof source === 'object', `sources[${index}] must be an object`);
  assert.ok(REQUIRED_CHANNELS.includes(source.channel), `sources[${index}] channel must be one of ${REQUIRED_CHANNELS.join('|')}`);
  assert.ok(typeof source.name === 'string' && source.name.trim(), `sources[${index}] name is required`);
  assert.ok(['done', 'partial', 'gap'].includes(source.result), `sources[${index}] result must be done|partial|gap`);
  assert.ok(isDateOnly(source.lastChecked), `sources[${index}] lastChecked must be a real date`);
  assert.ok(source.lastChecked <= KST_TODAY, `sources[${index}] lastChecked must not be in the future`);
  const key = `${source.channel}:${source.name}`;
  assert.ok(!seenSources.has(key), `sources[${index}] duplicates ${key}`);
  seenSources.add(key);
}
for (const channel of REQUIRED_CHANNELS) {
  assert.ok(data.sources.some((source) => source.channel === channel), `sources must cover the ${channel} channel`);
}

const seenIds = new Set();
for (const [index, item] of data.items.entries()) {
  const where = `items[${index}]${item && item.id ? ` (${item.id})` : ''}`;
  assert.ok(item && typeof item === 'object', `${where} must be an object`);

  assert.ok(typeof item.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(item.id), `${where} id must be kebab-case`);
  assert.ok(!seenIds.has(item.id), `${where} duplicate id: ${item.id}`);
  seenIds.add(item.id);

  assert.ok(typeof item.eventId === 'string' && item.eventId.trim(), `${where} eventId is required to dedupe the same promotion`);
  assert.ok(item.exclusiveGroup === null || (typeof item.exclusiveGroup === 'string' && item.exclusiveGroup.trim()), `${where} exclusiveGroup must be a string or null`);
  assert.equal(typeof item.stackable, 'boolean', `${where} stackable must be a boolean`);
  if (item.stackable) {
    assert.equal(item.exclusiveGroup, null, `${where} stackable benefit must not belong to an exclusive group`);
  } else {
    assert.ok(item.exclusiveGroup, `${where} non-stackable benefit needs an exclusiveGroup`);
  }

  assert.ok(Array.isArray(item.services) && item.services.length > 0
    && item.services.every((value) => SERVICES.includes(value)), `${where} services must be a non-empty array of ${SERVICES.join('|')}`);
  assert.ok(typeof item.title === 'string' && item.title.trim(), `${where} title is required`);
  assert.ok(KINDS.includes(item.kind), `${where} kind must be one of ${KINDS.join('|')} (standard pricing and always-on discounts are excluded)`);
  assert.ok(SAVING_TYPES.includes(item.savingType), `${where} savingType must be one of ${SAVING_TYPES.join('|')}`);
  assert.ok(item.baselineLabel === null || item.baselineLabel === undefined || (typeof item.baselineLabel === 'string' && item.baselineLabel.trim()), `${where} baselineLabel must be a string or null`);

  assert.ok(item.baselineUsd === null || (isNumber(item.baselineUsd) && item.baselineUsd > 0), `${where} baselineUsd must be a positive number or null`);
  assert.ok(item.actualPriceUsd === null || (isNumber(item.actualPriceUsd) && item.actualPriceUsd >= 0), `${where} actualPriceUsd must be a number or null`);
  assert.ok(item.savingPeriodMonths === null || (Number.isInteger(item.savingPeriodMonths) && item.savingPeriodMonths >= 1 && item.savingPeriodMonths <= 12), `${where} savingPeriodMonths must be an integer 1..12 or null`);
  assert.ok(item.savingUsd === null || (isNumber(item.savingUsd) && item.savingUsd >= 0), `${where} savingUsd must be a number or null`);
  assert.ok(item.savingPercent === null || (isNumber(item.savingPercent) && item.savingPercent >= 0 && item.savingPercent <= 1), `${where} savingPercent must be a 0..1 ratio or null`);
  assert.ok(item.faceValueUsd === null || (isNumber(item.faceValueUsd) && item.faceValueUsd > 0), `${where} faceValueUsd must be a positive number or null`);

  if (item.savingOriginal !== null) {
    const original = item.savingOriginal;
    assert.ok(original && typeof original === 'object', `${where} savingOriginal must be an object or null`);
    assert.ok(CURRENCIES.includes(original.currency), `${where} savingOriginal.currency must be one of ${CURRENCIES.join('|')}`);
    assert.ok(isNumber(original.amount) && original.amount > 0, `${where} savingOriginal.amount must be a positive number`);
    assert.ok(isNumber(original.fxRate) && original.fxRate > 0, `${where} savingOriginal.fxRate must be a positive number`);
    assert.ok(isDateOnly(original.fxAsOf), `${where} savingOriginal.fxAsOf must be a real date`);
    assert.ok(isHttpsUrl(original.fxSource), `${where} savingOriginal.fxSource must be an https URL`);
  }

  const eligibility = item.eligibility;
  assert.ok(eligibility && typeof eligibility === 'object', `${where} eligibility is required`);
  assert.ok(Array.isArray(eligibility.audience) && eligibility.audience.length > 0
    && eligibility.audience.every((value) => AUDIENCES.includes(value)), `${where} eligibility.audience is invalid`);
  assert.ok(Array.isArray(eligibility.regions) && eligibility.regions.length > 0
    && eligibility.regions.every((value) => REGIONS.includes(value)), `${where} eligibility.regions is invalid`);
  assert.ok(Array.isArray(eligibility.cards)
    && eligibility.cards.every((value) => CARDS.includes(value)), `${where} eligibility.cards is invalid`);
  assert.ok(eligibility.verification === null || typeof eligibility.verification === 'string', `${where} eligibility.verification must be a string or null`);

  assert.ok(item.applyBy === null || isDateOnly(item.applyBy), `${where} applyBy must be a real date or null`);
  assert.ok(item.endsAt === null || isDateOnly(item.endsAt), `${where} endsAt must be a real date or null`);
  assert.equal(typeof item.deadlineUnknown, 'boolean', `${where} deadlineUnknown must be a boolean`);
  assert.ok(item.ongoing === undefined || typeof item.ongoing === 'boolean', `${where} ongoing must be a boolean`);
  if (item.ongoing) {
    assert.equal(item.applyBy, null, `${where} ongoing benefit must not have applyBy`);
    assert.equal(item.endsAt, null, `${where} ongoing benefit must not have endsAt`);
    assert.equal(item.deadlineUnknown, false, `${where} ongoing benefit must not be marked deadlineUnknown`);
  }
  if (item.applyBy === null && !item.ongoing) {
    assert.equal(item.deadlineUnknown, true, `${where} missing applyBy must be marked deadlineUnknown`);
  }
  if (isDateOnly(item.applyBy) && isDateOnly(item.endsAt)) {
    assert.ok(item.endsAt >= item.applyBy, `${where} endsAt must not be earlier than applyBy`);
  }

  assert.ok(EVIDENCE.includes(item.evidenceType), `${where} evidenceType must be one of ${EVIDENCE.join('|')}`);
  assert.ok(STATUSES.includes(item.status), `${where} status must be one of ${STATUSES.join('|')}`);
  assert.ok(!(item.status === 'official' && item.evidenceType === 'community'), `${where} official status cannot be based on community evidence`);
  assert.ok(isHttpsUrl(item.url), `${where} url must be an https URL`);
  assert.ok(isDateOnly(item.verifiedAt), `${where} verifiedAt must be a real date`);
  assert.ok(item.verifiedAt <= KST_TODAY, `${where} verifiedAt must not be in the future`);
  assert.ok(typeof item.caveat === 'string' && item.caveat.trim(), `${where} caveat is required`);

  // 절감액 계산이 성격별로 일관되는지 확인한다.
  if (item.savingType === 'subscription') {
    assert.ok(isNumber(item.baselineUsd), `${where} subscription needs baselineUsd`);
    assert.ok(isNumber(item.actualPriceUsd), `${where} subscription needs actualPriceUsd`);
    assert.ok(item.actualPriceUsd < item.baselineUsd, `${where} subscription discount must be cheaper than baseline`);
    assert.ok(Number.isInteger(item.savingPeriodMonths), `${where} subscription needs savingPeriodMonths`);
    assert.ok(isNumber(item.savingUsd), `${where} subscription needs savingUsd`);
    assert.ok(close(item.savingUsd, (item.baselineUsd - item.actualPriceUsd) * item.savingPeriodMonths), `${where} savingUsd must equal (baseline - actual) x months`);
    assert.ok(isNumber(item.savingPercent), `${where} subscription needs savingPercent`);
    assert.ok(close(item.savingPercent, (item.baselineUsd - item.actualPriceUsd) / item.baselineUsd), `${where} savingPercent must equal the discount ratio`);
    assert.equal(item.faceValueUsd, null, `${where} subscription must not carry faceValueUsd`);
  }
  if (item.savingType === 'cashback') {
    assert.ok(isNumber(item.savingUsd) && item.savingUsd > 0, `${where} cashback needs savingUsd`);
    assert.equal(item.savingPercent, null, `${where} cashback must not fake a discount ratio`);
    assert.equal(item.baselineUsd, null, `${where} cashback must not carry baselineUsd`);
    assert.equal(item.actualPriceUsd, null, `${where} cashback must not carry actualPriceUsd`);
    assert.equal(item.savingPeriodMonths, 1, `${where} cashback is a one-time benefit`);
    assert.equal(item.faceValueUsd, null, `${where} cashback must not carry faceValueUsd`);
    if (item.savingOriginal) {
      const original = item.savingOriginal;
      assert.ok(close(item.savingUsd, original.amount / original.fxRate), `${where} savingUsd must match the original amount at the stored FX rate`);
    }
  }
  if (item.savingType === 'discount') {
    assert.ok(isNumber(item.savingUsd) && item.savingUsd > 0, `${where} recurring discount needs savingUsd`);
    assert.equal(item.savingPercent, null, `${where} recurring discount must not fake a one-off ratio`);
    assert.equal(item.baselineUsd, null, `${where} recurring discount must not carry baselineUsd`);
    assert.equal(item.actualPriceUsd, null, `${where} recurring discount must not carry actualPriceUsd`);
    assert.equal(item.faceValueUsd, null, `${where} recurring discount must not carry faceValueUsd`);
    assert.ok(Number.isInteger(item.savingPeriodMonths) && item.savingPeriodMonths >= 1 && item.savingPeriodMonths <= 12, `${where} recurring discount needs a 1..12 month window`);
  }
  if (item.savingType === 'credit') {
    assert.ok(isNumber(item.faceValueUsd), `${where} credit needs faceValueUsd`);
    assert.equal(item.savingUsd, null, `${where} credit face value must not be treated as subscription savings`);
    assert.equal(item.savingPercent, null, `${where} credit must not fake a discount ratio`);
    assert.equal(item.baselineUsd, null, `${where} credit must not carry baselineUsd`);
    assert.equal(item.actualPriceUsd, null, `${where} credit must not carry actualPriceUsd`);
  }
  if (item.savingType === 'usage') {
    assert.equal(item.savingUsd, null, `${where} usage benefit must not claim a money saving`);
    assert.equal(item.faceValueUsd, null, `${where} usage benefit must not claim a face value`);
  }
}

console.log(`ai-subs deal checks passed (${data.items.length} items, ${KST_TODAY} KST)`);

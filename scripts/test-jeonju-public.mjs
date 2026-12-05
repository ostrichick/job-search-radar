import assert from 'node:assert/strict';
import { parseJeonjuPublicList, parseJeonjuPublicWorkAddress } from './jeonju-public.mjs';

const row = (num, uid, title, author, posted, deadline) => `<tr>
<td data-cell-header="번호" class="num">${num}</td>
<td class="title"><a href="/planweb/board/view.9is?dataUid=${uid}&&contentUid=x&boardUid=y&page=1">${title}</a></td>
<td>${author}</td><td class="file"><span class="icon_file"></span></td>
<td data-cell-header="작성일" class="date">${posted}</td>
<td data-cell-header="마감일" class="date">${deadline}</td>
<td data-cell-header="조회수" class="views">10</td></tr>`;

const html = `<html><body><table><tbody>
${row('1', 'abc123', '2027년 덕진보건소 청소 기간제근로자 채용 공고', '보건정책', '2026-11-04', '2026-11-11')}
${row('2', 'def456', '최종합격자 발표 공고', '총무과', '2026-11-03', '')}
${row('3', 'ghi789', '전주시설공단 2027년 교통약자 임차택시 사업자 모집 공고', '시설관리공단', '2026-11-02', '2026-11-17')}
${row('4', 'jkl012', '아이월드어린이집 보육교직원 공개채용', '여성아동과', '2026-11-01', '')}
</tbody></table></body></html>`;

const rows = parseJeonjuPublicList(html);
assert.equal(rows.length, 2);
assert.equal(rows[0].title, '2027년 덕진보건소 청소 기간제근로자 채용 공고');
assert.equal(rows[0].company, '보건정책');
assert.equal(rows[0].deadline, '2026-11-11');
assert.match(rows[0].url, /^https:\/\/www\.jeonju\.go\.kr\/planweb\/board\/view\.9is\?dataUid=abc123/);
assert.equal(rows[1].title, '아이월드어린이집 보육교직원 공개채용');

const withBody = (body, footer = '') => `<html><body><nav>도로명주소 전주시 도로명 유래 지구단위계획</nav>
<div class="view-con">${body}</div><div class="view-list"></div>${footer}</body></html>`;

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>주 소 : 전주시 도로명 유래 지구단위계획 전주시 개발행위허가 운영지침</p>'
)), '', 'navigation text must not become a workplace address');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>5. 접 수 처 : 국가유산관리과 ( 완산구 현무1길 20, 한국전통문화전당 4층 )</p>'
)), '', 'a reception desk address must not become a workplace address');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근 무 장 소 : 전주시 완산구 전라감영로 55</p>'
)), '전북특별자치도 전주시 완산구 전라감영로 55');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무지: 전주시 덕진구 금암동 123-4</p>'
)), '전북특별자치도 전주시 덕진구 금암동 123-4');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무지: 접수처와 동일 ( 완산구 현무1길 20 )</p>'
)), '', 'a workplace line that points at the reception desk must be rejected');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무장소 : 전주시 완산구청 2층 민원실에서 순회 근무하며 창구 안내와 서류 접수를 보조합니다</p>'
  + '<p>5. 제출처: 완산구 현무1길 20</p>'
)), '', 'a reception/submission address on the next line must not become the workplace');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무장소: 전주시청 본관 3층에서 민원 안내와 전화 응대를 담당하며 현장 순회도 병행합니다</p>'
  + '<p>6. 기타: 완산구 노송광장로 10</p>'
)), '', 'an unrelated next-line address must not become the workplace');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무지: 덕진구 일대 공원 시설관리 2명</p>'
)), '', 'a non-address phrase such as "공원 시설관리 2명" must be rejected');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무지: 전주시 덕진구 견훤로 390 시설관리 1명</p>'
)), '전북특별자치도 전주시 덕진구 견훤로 390', 'a real address must survive trailing staffing text');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무장소: 완주군 삼례읍 삼례로 81</p>'
)), '전북특별자치도 완주군 삼례읍 삼례로 81', 'a Wanju address must keep its county, not gain Jeonju');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무장소</p><p>전주시 완산구 전라감영로 55</p>'
)), '전북특별자치도 전주시 완산구 전라감영로 55', 'a short label may take the address from the next table cell');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>근무지: 완산구 서원로 232</p><p>근무지: 덕진구 벚꽃로 55</p>'
)), '', 'multiple workplaces must not be collapsed into one coordinate');

assert.equal(parseJeonjuPublicWorkAddress(withBody(
  '<p>공고문을 확인하세요.</p>',
  '<footer>주소: 전북특별자치도 전주시 완산구 노송광장로 10</footer>'
)), '', 'footer addresses outside the posting body must be ignored');

console.log('Jeonju public institution parser tests passed');

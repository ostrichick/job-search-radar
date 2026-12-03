# 등재 기준 (탭별 수동 큐레이션)

공식 안내 페이지가 "존재한다"는 이유만으로 등재하지 않는다. **실제로 신청·수강·지원할 수 있었던 근거**가 있을 때만 등록한다.

## 공통 원칙

- 모든 수동 큐레이션 항목은 공식 원문 또는 실제 신청·지원 경로를 확인하고, 최종 확인일과 유효기간을 기존 데이터 구조가 지원하는 방식(`verifiedAt`, `checkedAt`, `reviewedAt`, `sourceNote`, `researchNote`)으로 기록한다.
- `verifiedAt`·`checkedAt`·`reviewedAt`은 원문 페이지의 존재·게시 상태·기간을 확인한 날짜다. 자격·금액·계약 조건까지 확인하지 않았다면 같은 항목의 `sourceNote`·`researchNote`에 확인 범위를 적어 날짜가 뜻하는 범위를 넘겨 해석하지 않게 한다.
- 접근 실패, 모집 종료, 자격 미충족, 정보 부족은 서로 구분한다. 일시적인 접근 실패(403·429·로그인 요구·응답 없음)만을 근거로 기존 항목을 삭제하거나 모집 종료로 판정하지 않는다.
- 모집 기간이 있는 항목은 실제 신청 마감일을 기준으로 판단한다. 상시 모집·반복 운영·기간 미정 항목은 공식 운영 상태와 신청 가능 여부를 확인한다.
- 수익, 할인, 지원 금액, 자격 충족 여부는 공식 근거가 확인된 범위에서만 기록하고, 확인되지 않은 값은 `확인 필요`로 남긴다.
- 신규 탐색 경로는 기존 수집 경로와 중복되는지 확인하고, 접근 방식과 활용 가능한 정보의 범위를 `config/domestic-source-access.json`·`SOURCE_GAPS.md`에 기록한다.
- 6개월 만료 규칙은 강의·복지·투어에만 적용한다. 구인·실행·사이드기그·AI구독에는 일괄 적용하지 않는다.

## 탭별 판단 기준

| 탭 | 데이터 파일 | 유지·제거 기준 |
| --- | --- | --- |
| 문성 구인 | `config/curated-research-jobs.json` | 지원 마감일·채용 상태·자격 요건. 공식 마감일이 확인되어 지난 공고는 `openingStatus: closed`로 내린다. 원문이 사라졌지만(404·410·본문 미표시) 종료 문구가 없으면 `openingStatus: unconfirmed`로 두고 `withdrawnFromRadar`로 레이더에서만 제외한다. 접근 실패는 상태를 바꾸지 않고 사유만 기록한다. |
| 니콜 구인 | `profiles/dubu/config/research-jobs.json` | 지원 마감일·언어·거주·계약 조건. 철회(tombstone)는 사유와 함께 유지하고, 살아 있는 공고는 30일 안에 재확인한다. |
| 복지·지원사업 | `public/household/data/programs.json` | `dated`는 종료 후 6개월까지만 유지, `ongoing`은 신청 창구와 금액이 확인될 때만 유지한다. |
| 언어 강의 | `public/classes/data/*.json` | 접수 중·예정이거나 최근 6개월 안에 모집이 있었던 과정만 유지한다. |
| 투어·체험 | `config/curated-tours.json` | 운영 여부·예약 가능 여부·가이드 모집 여부. 행사 기간이 끝난 항목은 종료 사실을 적고, 최근 6개월 안의 종료 행사는 참고용으로 유지한다. 재개 일정이 없고 6개월이 지나면 제거한다. |
| 실행 | `public/action/actions.json` | 연결된 기회의 유효성·선행 조건. 다른 탭 항목이 바뀌면 링크와 전제 조건을 함께 갱신한다. |
| 사이드기그 | `public/side-gigs/data.json` | 실제 참여 가능 여부·수익 근거·정산 조건. 플랫폼이 다른 서비스로 통합·리다이렉트되면 명칭과 링크를 갱신한다. |
| AI 구독 혜택 | `public/ai-subs/deals.json` | 프로모션 기간·대상 지역·대상 계정·실제 가격과 한도. 종료된 프로모션은 종료로 표시하고, 같은 혜택이 다시 열리면 새 기간으로 갱신한다. 종료 후 오래되어 현재 판단에 도움이 되지 않는 항목은 조사 시 정리할 수 있다(6개월 자동 규칙은 두지 않는다). |

## 검증 루틴

1. `officialUrl`/`applyUrl`을 열어 접수 기간·모집 상태를 확인한다.
2. `verifiedAt`(또는 `checkedAt`·`reviewedAt`)을 확인 날짜로 갱신하고 `sourceNote`·`researchNote`에 근거(공고명·기간·확인 범위)를 적는다.
3. 확인되지 않은 항목은 추정으로 남기지 말고 제거한다. 단, 접근 실패는 제거 사유가 아니므로 마지막 확인일과 실패 사유를 남긴다.
4. `npx playwright test tests/e2e/classes.spec.mjs tests/e2e/household.spec.mjs`로 건수·필터 동작을 확인한다.
5. 수동 큐레이션 JSON을 바꾼 뒤에는 `npm run check`와 `npm run test:static`을 실행한다. 구인 파일은 `node scripts/test-curated-research.mjs`도 함께 실행한다.

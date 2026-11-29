# 「AI 구독」 혜택 데이터 출처 기록

조사일: 2026-11-29 (KST). `public/ai-subs/deals.json`은 **정가 목록이 아니라, 지금 행동하면 정가보다 덜 내는 혜택**만 담는다.

## 포함·제외 기준

| 구분 | 내용 |
|---|---|
| 포함 | 한시 프로모션, 카드사 캐시백, 학생 전용 혜택, 1년 무료·체험, 특별 지급 크레딧(스타트업·이벤트), 한시 번들, 확인된 결제·환율 절감, **공식 약관으로 확인된 카드사 정기결제 할인·적립(종료일 없는 상시 상품 포함)** |
| 제외 | 상시 무료 플랜·무료 모델, 일반 정가 요금표, 상시 연 결제 할인, 요금제에 기본 포함된 API 크레딧, 만료된 프로모션 |
| 표시 원칙 | 정가는 카드의 비교 기준(`baselineUsd`)으로만 쓰고, 절감액은 실제 적용 기간만큼만 계산한다 |

## 환율

| 항목 | 값 | 기준일 | 출처 |
| --- | --- | --- | --- |
| 1 USD → KRW | 1,335.523444 | 2026-11-29 | https://open.er-api.com/v6/latest/USD |
| 1 USD → PEN | 3.464525 | 2026-11-29 | https://open.er-api.com/v6/latest/USD |

원화 캐시백은 원통화·금액·환율·기준일·출처를 항목에 함께 저장하고, 달러 표시는 참고값으로만 쓴다.

2026-11-29 회차에서 기존 KRW `savingOriginal` 9건과 신규 KB Visa·KB Mastercard·우리카드 3건, 총 12건을 같은 환율로 재계산했고, Google AI Plus 학생 혜택의 월 7,500원 환산값과 12개월 절감액(67.39 USD)도 함께 갱신했다.

## 항목별 확인 결과

| # | id | 혜택 | 금액 근거 | 신청 마감 | 혜택 종료 | 상태 | 근거 유형 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | shinhan-ai-subs-cashback-15000 | 신한카드 AI 구독 캐시백 15,000원 | 합산 60 USD 이상 결제 | 2026-11-30 | 2026-12-31 | official | promo |
| 2 | shinhan-ai-subs-cashback-6000 | 신한카드 AI 구독 캐시백 6,000원 | 합산 40 USD 이상 결제 | 2026-11-30 | 2026-12-31 | official | promo |
| 3 | shinhan-ai-subs-cashback-3000 | 신한카드 AI 구독 캐시백 3,000원 | 합산 20 USD 이상 결제 | 2026-11-30 | 2026-12-31 | official | promo |
| 4 | google-ai-plus-student-12m | Google AI Plus 학생 12개월 무료 | 12개월 후 월 7,500원 환산 × 12개월(67.39 USD) | 2026-12-31 | 12개월 | official | promo |
| 5 | chatgpt-business-2x-usage | ChatGPT Business 2배 사용량 + fast mode | 금액 환산 불가(사용량 혜택) | 2026-11-30 | 2026-12-31 | official | promo |
| 6 | opencode-gemini4-50 | OpenCode Gemini 4 Carbon·Argon 50% 단가 할인 | 입력 $4→$2, 출력 $20→$10 | 없음(종료일만) | 2026-11-30 | official | pricing |
| 7 | opencode-flash-50 | OpenCode Gemini 3.6~3.8 Flash 50% 단가 할인 | 입력 $1.50→$0.75, 출력 $7.50→$3.75 | 없음(종료일만) | 2026-12-31 | official | pricing |
| 8 | opencode-deepseek-60 | OpenCode DeepSeek V4.1 Flash 60% 단가 할인 | 입력 $0.30→$0.12, 출력 $1.20→$0.48 | 없음 | 종료일 미표기 | official | pricing |
| 9 | opencode-free-models | OpenCode 한시 무료 모델 | 토큰 무료(기간 한정) | 없음 | 종료일 미표기 | official | pricing |
| 10 | kb-needpay-ai-10 | KB NEED Pay AI 구독 10% 할인(월 반복) | 월 최대 3,000원(2만 원 이상 결제) | 상시(카드 보유) | 상시 | official | terms |
| 11 | hana-travlgo-5 | 하나 트래블GO 해외 온라인 $5 캐시백 | USD 5 이상 결제 시 최대 $5 | 2026-11-30 | 2026-11-30 | official | promo |
| 12 | okx-card-subscription-50 | OKX Card 구독 캐시백 50% | 월 최대 $10(서비스 합산) | 마감 미확인 | 마감 미확인 | check | terms |
| 13 | lotte-mastercard-claude-points | 롯데카드 마스터카드 Claude 결제 포인트 | 누적 2만/4만 원 → 1만/2만 포인트 | 2026-12-31 | 2026-12-31 | official | promo |
| 14 | samsung-biz-id-select-ai | 삼성 BIZ iD SELECT AI 워크툴 20% 할인 | 통합 월 최대 6만 원 | 상시(카드 보유) | 상시 | check | terms |
| 15 | skt-chatgpt-plus-2months | SKT ChatGPT Plus 2개월 무료(종료) | 정상가 $22 × 2개월 | 2026-02-28 | 2026-03-31 | official | promo |
| 16 | lguplus-ai-45 | LG유플러스 AI 구독 45% 청구할인 | 월 최대 5,000원 | 2026-07-07 | 2026-07-07 | check | community |
| 17 | hana-moving-online-ai-50 | 하나 MOVING AI 구독 50% 적립 | 월 최대 1만 하나머니 | 상시(카드 보유) | 상시 | official | terms |
| 18 | kb-visa-ai-subs-cashback | KB국민 Visa AI 구독 캐시백 최대 30만원 | 누적 1,000 USD → 쿠팡캐시 30만 원(구간 1개만) | 2026-12-31 | 2026-12-31 | official | promo |
| 19 | kt-google-ai-pro-discount | KT구독 Google AI Pro 5TB 월 2,000원 할인 | 정상가 29,000·KT 일반 28,000 → 프로모션 27,000원(1개월) | 마감 미확인 | 2026-12-31 | official | promo |
| 20 | woori-opus-blue-ai-10 | 우리카드 the OPUS blue AI 구독 10% 할인 | 구독·생활·커피·교통·외식 통합 월 최대 1만 원 | 상시(카드 보유) | 상시 | official | terms |
| 21 | kb-mastercard-ai-subs-cashback | KB국민 Mastercard AI 구독 신세계 상품권 최대 30만원 | 누적 1,000 USD → 신세계 상품권 30만 원(구간 1개만) | 2026-12-31 | 2026-12-31 | official | promo |

### 근거 URL

- 신한카드: https://www.shinhancard.com/pconts/html/benefit/event/2014681_2239.html — 2026-11-01~11-30 응모, 결제는 응모일~12-31, 20/40/60 USD 합산 구간 중 **가장 큰 1개만 1인 1회**, 간편결제·인앱결제·결합상품 제외, 2026-11-01~응모 전 결제 이력자는 제외.
- Google AI 학생 혜택: https://gemini.google/kr/students/?hl=ko — "1년간 학생 요금제 무료", 약관상 12개월 후 **월 7,500원** 자동 청구, 2026-12-31까지 신청, SheerID 인증. AI Pro 학생 할인은 한국 대상 국가 목록에서 제외되어 데이터에 넣지 않았다(공식 지원국 목록 기준).
- ChatGPT Business: https://openai.com/chatgpt/pricing/ — "Sign up by Nov 30 … 2x included usage and fast mode … through Dec 31".

## 같은 이벤트·중복 적용 처리

- `eventId`: 같은 프로모션을 묶는 식별자(예: `shinhan-ai-subs-2026-11`).
- `exclusiveGroup`: 동시 적용할 수 없는 묶음(예: `shinhan-ai-subs-2026-11-tiers`). 카드에 `택1` 배지를 붙이고, 어떤 합계에도 중복 반영하지 않는다.
- `stackable: false`는 반드시 `exclusiveGroup`을 가진다.

## 절감액 계산 규칙

- 기간형(`subscription`): `savingUsd = (baselineUsd - actualPriceUsd) × savingPeriodMonths`. 12개월 환산은 하지 않는다(3개월 할인은 3개월만 계산).
- 1회성 캐시백(`cashback`): 지급액 1회. `savingPercent`는 `null`.
- 특별 크레딧(`credit`): `faceValueUsd`(액면가)로만 표시하고 구독료 절감액과 비교·합산하지 않는다.
- 금액 환산 불가(`usage`): `savingUsd: null`. 카드에 "금액 환산 불가"로 표시.
- 상단에는 총 절감액을 표시하지 않고 `이용 가능 / 금액 확인 / 마감 임박(D-7)` 건수만 보여준다.

## 카드 혜택 근거

- 신한카드: https://www.shinhancard.com/pconts/html/benefit/event/2014681_2239.html
- KB국민카드 상품 페이지: https://m.kbcard.com/CRD/DVIEW/MCAMCXHIACRC0002?allianceCode=09800&mainCC=b
- KB국민카드 상품설명서(2026-11-05 개정): https://img2.kbcard.com/obj/card/download/09800__prdctOpmn_20261105.pdf — "AI구독 Chat GPT, Claude", "AI구독/인앱결제/해외 10% 할인", "AI구독/인앱결제/해외 - 3천원" 확인
- 하나카드 트래블GO 이벤트: https://m.hanacard.co.kr/MKEVT1010M.web?EVN_SEQ=60608 — 2026-10-12~11-30, 해외 온라인 USD 5 이상 100% 캐시백(1인 1회, 최대 USD 5), 대상 AI/구독 OPEN AI·Claude
- OKX Card 구독 캐시백: https://okx.com/en-us/help/whats-the-okx-card-subscription-cashback — 50% back, 월 최대 $10, 첫 거래 전 사용자·선택 지역, 앱스토어 결제 제외. 한국 발급 가능 여부는 공개 자료로 미확인
- 롯데카드: https://www.lottecard.co.kr/app/LPBNFDA_V300.lc?evnBultSeq=11391 — 2026-11-06~12-31, 마스터 개인 신용카드 Claude 외화결제 누적 2만/4만 원 → 1만/2만 네이버페이 포인트
- 삼성카드 BIZ iD SELECT: https://www.samsungcard.com/home/card/cardinfo/PGHPPCCCardCardinfoDetails001?code=AAP1919 — 비즈팩 4 선택 시 AI 워크툴·인앱 20% 할인, 통합 월 6만 원
- 하나 MOVING ONLINE모드: https://www.hanacard.co.kr/OPI41000000D.web?CD_PD_SEQ=19150 — AI 구독 50% 하나머니 적립, 전월 50만 원 이상, 월 1만
- SKT 공식: https://news.sktelecom.com/215371 — 2025-09-19~2026-02-28 행사, 2개월 무료 쿠폰 2026-03-31까지, 정상가 $22/월, 신규·3개월 이상 미사용 고객. 종료됨
- SKT T우주 약관: https://m.sktuniverse.co.kr/etc/event/detail?evtId=51 — 행사 조건 원문
- LG유플러스: https://m.lguplus.com/benefit-event/past/82322 — 2026-06~07 AI 4종 45%·월 5,000원 (재진행 미확인)
- KT 콘텐츠페이: 2차 블로그에서 50%+5,000원 사례만 확인, 공식 근거 없음 → **데이터에서 제외**(2026-11-29)
- KB국민 Visa AI 구독 이벤트: https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a&eventNum=1002105 — 2026.9.18~12.31, Visa 개인 신용·체크, 40/100/400/1,000 USD 누적 → 쿠팡캐시 1/3/12/30만 원 중 1구간, 첫 결제 20 USD+ 시 신세계 1만 원 추가, 2027.1.29까지 지급
- KB국민 Mastercard AI 구독 이벤트: https://mapps.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?eventNum=1002104&mainCC=a — 2026.9.18~12.31, Mastercard 개인 신용·체크(기업·비씨·마에스트로 제외), ChatGPT·Claude·Perplexity·Grok·Midjourney·Cursor·GitHub·Kling AI·Suno 해외 결제 누적 50/100/300/500/1,000 USD → 신세계 상품권 1/3/7/15/30만 원 중 1구간, 첫 결제 20 USD+ 시 1만 원 추가, 2027.1.29까지 지급
- KT Google AI 구독 상품: https://corp.kt.com/html/promote/news/report_detail.html?datNo=19362 — 2026-10-13 출시, Google AI Pro 5TB 정상가 29,000원·KT 일반 구독가 28,000원 → 프로모션 27,000원(2026-12-31까지), 11-30까지 신규 가입 시 네이버페이 2,000~10,000원
- 우리카드 the OPUS blue: https://m.wooricard.com/ai-data/cardDetail_theOpusBlue.html — ChatGPT·Claude·Grok 10% 청구할인, 전월 50만 원 이상, 건당 1만 원 이상, 5개 영역 통합 월 1만 원, 연회비 30만 원

## 2026-11-29 탐색 실행 기록

| 검색어 | 검색처 | 발견 후보 | 판정 |
| --- | --- | --- | --- |
| 삼성카드 ChatGPT AI 구독 할인 | 구글 | BIZ iD SELECT 20% | 공식 확인 → check(세부 조건 미확인) |
| 현대카드 AI 구독 캐시백 | 구글 | 10월 캐시백(종료) | 제외 |
| 롯데카드 ChatGPT Claude 캐시백 | 구글 | Claude 1만/2만 포인트 | 공식 확인 → 게시 |
| SKT KT LGU+ ChatGPT 무료 할인 | 구글 | SKT 2개월 무료, LGU+ 45%, KT 50% | SKT·LGU+ check, KT 제외 |
| ChatGPT 제휴 프로모션 무료 통신사 | 구글 | 카카오뱅크 착붙 신한 10% | 확인 필요(다음 턴) |
| OKX cashback ChatGPT reddit | 구글/Reddit | OKX 50%, Bybit 후기, Revolut 무료 | OKX check, Bybit 제외, Revolut 한국 미지원 |
| 하나카드 MOVING ONLINE모드 AI | 구글 | AI 구독 50% 하나머니 | 공식 확인 → 게시 |

## 2026-11-29 주간 키워드 레이더 1회차 (09:00 KST 정기 실행)

기준 SHA: `a4f4e59b68f431ead16b5ff435acbc6a6f602002` (origin/main fast-forward 후, 편집 전 clean)

### 실행 쿼리

| # | 검색어 | 검색처 | 결과 |
| --- | --- | --- | --- |
| 1 | "ChatGPT" 할인 | Google 뉴스·블로그 | 공식 할인 없음, 카드 캐시백 중심 |
| 2 | AI 구독 캐시백 | Google | KB Visa·우리·현대 카드 후보 |
| 3 | AI 구독 통신사 | Google | KT Google AI 구독 상품 확인 |
| 4 | AI 구독 학생 | Google | Google AI Plus 한국 학생 12개월 무료(기존) |
| 5 | 블랙프라이데이 AI | Google | Google AI 최대 50% 회원 한정, 공개 종료 |
| 6 | ChatGPT discount | Google | ChatGPT·Claude 공식 블프 할인 없음 |
| 7 | AI subscription cashback | Google | 해외 카드·PayPal 후보 |
| 8 | ChatGPT descuento | Google | 스페인어권 신규 한국 대상 없음 |
| 9 | OpenCode Go discount | Google/OpenCode | 기존 4건 공식 문서 재확인 |
| 10 | Claude·Gemini·Cursor 프로모션 | Google | Cursor 학생 할인 종료, Claude 학생 할인 없음 |
| 11 | KT 구독 구글 AI (후속) | Google/KT | KT 공식 보도자료 확인 |
| 12 | Google AI Black Friday offer terms (후속) | Google | 계정 게이트·공개 가격 없음 |
| 13 | 우리카드 the OPUS blue (후속) | Google | 공식 상품 페이지 확인 |
| 14 | 현대카드 the Orange (후속) | Google | 공식 상품 페이지 확인, M포인트 환산 근거 부족 |
| 15 | site:ppomppu.co.kr ChatGPT 구독 할인 | 뽐뿌 | 공유·단독계정 판매만, 공식 혜택 없음 |
| 16 | site:clien.net AI 구독 할인 카드 | 클리앙 | LGU+ 1회 할인 종료, 신규 없음 |
| 17 | reddit ChatGPT subscription deal | Reddit | PayPal 50% 캐시백(US/UK/DE), 공유계정 |

### 채널 접근 결과

| 채널 | 이번 회차 | 결과 |
| --- | --- | --- |
| 구글 뉴스·블로그 | 실행 | 후보 다수, 공식 페이지 교차 확인 |
| Reddit | 실행 | PayPal 지역 한정·공유계정 판매 확인, 게시 대상 없음 |
| X | 검색 결과 경유 | Google BF 회원 조기접근 게시물 확인 |
| 뽐뿌 | 실행 | 공유·단독계정 판매만, 약관 위반으로 제외 |
| 클리앙 | 실행 | LGU+ 1회 할인 종료, 공식 신규 없음 |
| 카드고릴라 | 검색 결과 경유 | AI 구독 카드 5종 비교 기사 확인 |
| 꿀꺽 | 미접근 | 이번 회차 직접 확인하지 않음(gap) |
| 카드티라노 | 미접근 | 이번 회차 직접 확인하지 않음(gap) |

### 후보 표

| 검색어 | 검색처 | 후보 | 공식 URL/원문 URL | 자격/기간/금액 | 판정 | 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| ChatGPT 할인 | Google | 피클플러스 공동구독 | https://pickle.plus/blog/chatgpt-discount-shared-subscription | 6인 1계정, 월 5,325원~ | exclude | 계정 공유·약관 위반 소지 |
| 블랙프라이데이 AI | Google | Google AI Plus/Pro 최대 50% | https://one.google.com/ai | 11/20~26 회원 조기접근, 11/27 공개 배너 사라짐, 가격 비공개 | exclude | 공개 가격·종료일 없음 |
| ChatGPT discount | Google/Reddit | PayPal ChatGPT Plus 50% 캐시백 6개월 | Reddit r/ChatGPT | US/UK/DE 거주 한정, ~12/31 | exclude | 한국 대상 아님 |
| AI 구독 학생 | Google/OpenAI | ChatGPT Plus 학생 4개월 무료 | https://help.openai.com | 2026-10-31 종료 | exclude | 만료 |
| AI 구독 학생 | Google | Google AI Plus 학생 12개월 무료(한국) | https://gemini.google/kr/students/?hl=ko | 12/31까지, 이후 월 7,500원 | 기존 유지 | 공식 재확인 |
| ChatGPT 제휴 | Google/KB | KB국민 Visa AI 구독 캐시백 | https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a&eventNum=1002105 | 9/18~12/31, 40/100/400/1,000 USD → 1/3/12/30만 원 | publish | 공식 원문 확인 |
| ChatGPT 제휴 | Google/KB | KB국민 Mastercard AI 구독 신세계 상품권 | https://mapps.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?eventNum=1002104&mainCC=a | 9/18~12/31, 50/100/300/500/1,000 USD → 1/3/7/15/30만 원, 9개 AI 서비스 | publish | 공식 원문 확인, Visa와 별도 행사 |
| AI 구독 통신사 | Google/KT | KT구독 Google AI Pro 5TB | https://corp.kt.com/html/promote/news/report_detail.html?datNo=19362 | 정상가 29,000·KT 일반 28,000→프로모션 27,000원(12/31까지) | publish | KT 공식 보도자료 |
| AI 구독 캐시백 | Google/우리카드 | the OPUS blue AI 10% 할인 | https://m.wooricard.com/ai-data/cardDetail_theOpusBlue.html | 전월 50만 원, 건당 1만 원+, 통합 월 1만 원 | publish | 공식 상품 페이지 |
| AI 구독 캐시백 | Google/현대카드 | the Orange 테크 10% M포인트 | https://www.hyundaicard.com/docfiles/resources/pc/html/carDtl/TO_PC.html | 전월 100만 원, 테크 통합 월 1만 M포인트 | hold | 1 M포인트=1원은 긴급적립 청구 환산 기준일 뿐 일반 사용 가치 근거 부족 |
| AI 구독 캐시백 | Google | 카카오뱅크 착붙 신한카드 10% | 2차 보도 | 전월 50만~, 온라인 월 1만/2.5만 | check | 신한 공식 상품 페이지 미확인 |
| ChatGPT 제휴 | Google | 현대카드 11월 별도 AI 캐시백 | 없음 | 확인 불가 | gap | 공식 페이지 미확인 |
| OpenCode Go discount | Google/OpenCode | Gemini 4 Argon 50%, Flash 50%, DeepSeek 60%, 무료 모델 | https://opencode.ai/docs/console/models/ | 각 종료일 문서 표기 | 기존 유지 | 공식 문서 재확인 |
| AI 구독 통신사 | Google | SKT T우주 Google AI 상시 할인·LGU+ 유독 번들 | 각 사 | 상시 또는 24개월 번들 | exclude | 상시 연결제·번들 제외 |
| AI subscription cashback | Google/OKX | OKX Card 50% (월 $10) | https://okx.com/en-us/help/whats-the-okx-card-subscription-cashback | 선택 지역·첫 거래·옵트인 | 기존 check 유지 | 한국 발급 미확인 |
| AI subscription cashback | Google | Bybit 카드 AI 캐시백 | 공식 약관 미확인 | - | gap | 공식 약관 미확인 |
| 뽐뿌 | 뽐뿌 | ChatGPT PRO 공유·단독계정 판매 | https://www.ppomppu.co.kr | 계정 공유 | exclude | 약관 위반 |
| 클리앙 | 클리앙 | LGU+ 5,000원 1회 할인 | https://www.clien.net | 10월 말 종료 | exclude | 만료 |
| 페루·기타 | - | 신규 확인 없음 | - | - | gap | 이번 회차 미확인 |

### 접근 실패·미확인

- 삼성카드 상품 페이지는 카드 요약만 정적 HTML로 확인되고 SELECT 비즈팩 4 세부 조건은 동적 렌더링이라 이번 회차 금액·한도를 재확인하지 못함(기존 `check` 유지).
- Google 블랙프라이데이 할인은 로그인 계정에만 가격이 노출되고 2026-11-26 회원 조기 접근 종료 후 공개 페이지에서 배너가 사라져 공개 근거로 게시 불가.
- 카카오뱅크 착붙 신한카드, 현대카드 11월 별도 이벤트, Bybit 공식 약관, OKX 한국 발급 가능 여부, 플랫폼·유통 번들, 페루 현지 혜택은 공식 근거를 확인하지 못함.

## 커뮤니티 스캔 기록 (2026-11-29)

| 채널 | 확인 내용 | 검증 |
| --- | --- | --- |
| Reddit | r/ChatGPT의 Bybit 카드 구독 50% 캐시백 후기(https://www.reddit.com/r/ChatGPT/comments/1oqzjnf/found_a_legit_way_to_make_my_chatgpt_subscription/) | 공식 약관 미확인 → 데이터 미게시 |
| X | OKX Card 50% 캐시백 게시물(https://x.com/okx/status/2089979325948785024, https://x.com/rapperr111/status/2119377548497088594) | OKX 공식 도움말로 확인 → `check`로 게시(한국 발급 미확인) |
| 국내 커뮤니티 | svrforum 카드사별 AI 구독 혜택 정리(https://svrforum.com/ai/3115810), 카드티라노 이벤트 정리(https://cardtyranno.com/tip-42) | 카드사 공식 페이지로 재확인 후 게시 |
| Revolut | 공식 약관에서 ChatGPT Go 3~12개월 무료(등급별) 확인 | Revolut 미지원 국가(한국) → 데이터 미게시 |
| 현대카드 | 10월 캐시백 이벤트는 종료, 11월 이벤트는 공식 페이지에서 확인 못함 | 미게시 |

## 확인하지 못한 영역

| 영역 | 결과 | 내용 |
| --- | --- | --- |
| 학생 혜택 상세 | partial | Google AI Plus 학생 12개월 무료(한국) 확인. AI Pro 학생 할인은 한국 대상에서 제외. ChatGPT·Claude·Cursor·OpenCode는 상시 학생 할인이 확인되지 않음(Cursor는 캠퍼스 이벤트성, Claude Startups는 모집 중단) |
| 국내 다른 카드사 | partial | KB NEED Pay(10%, 월 3,000원)·KB Visa AI 구독 캐시백(최대 30만 원)·KB Mastercard AI 구독 신세계 상품권(최대 30만 원)·하나 트래블GO($5)·롯데(Claude 1만/2만 포인트)·삼성 BIZ iD SELECT(20%, 월 6만 원)·우리 the OPUS blue(10%, 월 1만 원) 확인. 현대 the Orange는 상품 조건은 확인했으나 M포인트 일반 사용 가치 근거 부족으로 보류, 11월 별도 캐시백 이벤트는 미확인. 카카오뱅크 착붙 신한은 2차 자료만 확인했고 공식 약관은 미확인. KB Visa·Mastercard 행사 간 중복 수혜 가능성은 미확인 |
| 연말 프로모션 | partial | ChatGPT·Claude·Cursor는 이번 회차 공식 블랙프라이데이 할인을 확인하지 못함. Google AI Plus/Pro 최대 50%는 회원 계정 한정·공개 가격 없음으로 보류. PayPal ChatGPT Plus 50% 캐시백은 US/UK/DE 한정 |
| 페루 결제 혜택 | unknown | PEN 청구 가능 여부와 현지 카드·은행 프로모는 확인하지 못함 |
| 스타트업 크레딧 | unknown | OpenAI·Anthropic·Google for Startups 크레딧 금액·자격은 확인하지 못함 |

## 제외 목록 (의도적으로 넣지 않은 것)

- 상시 무료 플랜·무료 모델: 요금표 성격이라 제외
- Claude Pro 연 결제($200)·Cursor 연 결제(16.7%): 상시 할인이라 제외
- ChatGPT Pro·Claude Max/Ultra의 기본 포함 API 크레딧: 요금제 기본 제공이라 제외
- ChatGPT Business winback·플러그인 크레딧: 초대·Business 워크스페이스 전제라 개인 사용자에게 해당하지 않아 제외
- ChatGPT Academic Researchers 무료 3석: 연구자 승인 전제라 제외
- GitHub Copilot Student·Kiro Students: 다른 제품이라 Cursor 대체로 보기 어려워 제외
- Claude Startups 크레딧(최대 $45,000): 현재 코호트 모집 중단으로 신청 불가
- VPN·국가 변경으로 가격을 낮추는 방법: 약관 위반 소지가 있어 조사·기재하지 않음
- 허위 학생·스타트업 자격을 전제로 한 혜택: 제외
- 공동구독·계정 공유(피클플러스 등)와 공유·단독계정 판매: 약관 위반 소지로 제외
- PayPal ChatGPT Plus 6개월 50% 캐시백: 미국·영국·독일 거주자 한정으로 한국 대상 아님
- Google AI 블랙프라이데이 최대 50%: 계정 게이트·공개 가격·종료일 없음으로 게시 보류
- 현대카드 the Orange: 1 M포인트=1원은 미상환 긴급적립 청구 시 환산 기준일 뿐 일반 사용 가치 근거로 부족해 이번 게시 보류

## 갱신 주기

마감이 있는 혜택이 대부분이므로 **주 1회** `verifiedAt`과 마감일을 확인한다. `npm run check`는 스키마·절감액 공식·중복 규칙만 검사하고, 금액의 최신성은 검사하지 않는다.

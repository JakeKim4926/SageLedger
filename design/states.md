# 서비스 상태 — 4단계(`web/`) 구현용

4단계 구현 중 요청받은 상태예요 (1~12 처음 요청, 13~ 추가 요청). 시안 주소로 바로 볼 수 있고, 문구는 `design/mockup/src/copy.ts` 에 있어요 (확정안은 A 문구).
시안은 `npm run dev` → 프리뷰 페이지의 "상태 · …" 항목에도 있어요.

## 그룹 화면 공통 (S2~S6)

| # | 언제 (서버 응답) | 모양 | 문구 (`copy.ts`) | 시안 주소 |
|---|---|---|---|---|
| 1 | 처음 불러오는 중 | 상단 영역·탭은 그대로, 모임 이름·반영일 자리와 본문은 화면별 **연한 골격**(내용이 들어올 때 덜컹거리지 않게) + 화면 가운데 **로고 로더 카드**(잎 로고의 골드 체크가 그려졌다 지워짐). 시간에 따라: 0.3초 안에 끝나면 아무것도 안 보임(깜빡임 없음) → 로더 + 문구 → 3초 넘으면 문구 바뀜 → 10초면 2번 실패 화면. 엑셀 버튼은 비활성. 다시 받아올 때는 이 화면 없이 이전 화면 유지 | `states.loading` "장부를 불러오고 있어요" / 3초 뒤 `states.slowTitle` "조금 더 걸리고 있어요" + `slowBody` "인터넷이 느리면 시간이 더 걸려요." | `?screen=home\|deposits\|ledger\|stats\|rules&state=loading&hold=1` (hold 없이 열면 10초 뒤 실패로) |
| 2 | `fetch` 자체 실패 + `navigator.onLine === false` | 상단·탭 그대로(이름 자리는 SageLedger), 본문 가운데 안내 + [다시 시도] | `states.offlineTitle` "인터넷에 연결되어 있지 않아요" / `offlineBody` "연결되면 다시 시도해 주세요." | `?screen=ledger&state=offline` |
| 2 | 5xx·기타 오류 | 위와 같음 | `states.errorTitle` "장부를 불러오지 못했어요" / `errorBody` "잠시 뒤 다시 시도해 주세요." / `retry` "다시 시도" | `?screen=home&state=error` |
| 16 | 2번 화면에서 [다시 시도]를 누른 뒤 | 실패 화면은 그대로, 버튼만 누를 수 없음(비활성 모양, `aria-disabled` 라 포커스 유지) + CheckSpinner + 문구 (폭 그대로, `BusyLabel`). 성공하면 바로 화면. 또 실패하면 버튼이 돌아오고 오류 토스트. 인터넷이 끊겨 있으면 요청 없이 바로 토스트. 기다림은 처음 불러올 때처럼 10초까지 | `states.retrying` "다시 불러오고 있어요" / `retryFailed` "아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요." | `?screen=home&state=error` (1.5초 뒤 성공), `&retry=fail` (또 실패) |
| 3 | 401 (쿠키 만료·비밀번호 변경) | S1 로 보내고 비밀번호 칸 위에 안내 상자(경고색 아님). 만료인지 변경인지 구분 못 해서 문구 하나 | `login.expiredTitle` "다시 로그인해 주세요" / `expiredBody` "로그인 시간이 지났거나 비밀번호가 바뀌었어요." | `?screen=login&state=expired` |
| 4 | 403 (다른 그룹 주소) | 메뉴 없는 틀(로고 + 로그아웃), 가운데 안내 + [다른 비밀번호로 들어가기] → 로그아웃 후 S1 | `states.forbiddenTitle` "이 모임 장부는 볼 수 없어요" / `forbiddenBody` "지금 로그인한 비밀번호로는 다른 모임만 볼 수 있어요." / `otherPassword` | `?screen=home&state=forbidden` |
| 5 | 없는 화면 주소 (라우터) | 메뉴 없는 틀(로고만, 로그아웃 없음), 안내 + [처음으로] | `states.notFoundTitle` "없는 화면이에요" / `notFoundBody` "주소를 다시 확인해 주세요." / `toStart` "처음으로" | `?screen=nope` |
| 6 | `GET /api/groups/:id` 404 `"no data yet"` | 모임 이름도 묶음에 있어서 몰라요. 메뉴 없는 틀(로고 + 로그아웃), 탭 없이 안내만 | `states.noDataTitle` "아직 올라온 장부가 없어요" / `noDataBody` "총무가 PC에서 장부를 처음 올리면 여기서 볼 수 있어요." | `?screen=home&state=nodata` |

## S2 홈 — 데이터가 빈 카드

"이번 달" 은 브라우저 시각이 아니라 **묶음의 `generated_at` 이 속한 달**이에요 (spec 4.2). PC 가 `stats.monthly` 를 늘 그 달까지 만들어서, 12월 1일에 열어도 마지막 반영이 11/30 이면 11월 숫자가 나와요. 그래서 회비 카드 제목도 "이번 달 회비" 가 아니라 그 달 이름이에요.

| # | 언제 | 모양 | 문구 (`copy.ts`) | 시안 주소 |
|---|---|---|---|---|
| 13 | `rules` 가 빈 문자열 | 회칙 카드 제목은 그대로, 본문 자리에 회색 한 줄. "회칙 보기" 링크 숨김 | `rules.empty` "아직 회칙이 없어요" (S6 빈 상태와 같은 문구) | `?screen=home&fixture=fresh` |
| 14 | `cashbook` 0건 | 최근 입출금 카드 안에 작은 아이콘 + 회색 한 줄. "전체 보기" 링크 숨김. S4 전체 기간도 같은 문구 | `recentEmpty` "아직 입출금 내역이 없어요" | `?screen=home&fixture=fresh`, `?screen=ledger&fixture=fresh` |
| 15 | 회비 카드 제목 | 그 달 이름 (반영한 달과 오늘이 다른 달일 수 있어서) | `progressTitle("11월")` "11월 회비" | `?screen=home` |
| 15 | 그달 `members_due` 가 0 | 막대 없이 회색 한 줄 | `progressNoDue` "이번 달은 회비를 낼 회원이 없어요" | `?screen=home&fixture=nodue` |
| 15 | `stats.monthly` 가 빈 배열 (막 시작한 모임) | 막대 없이 회색 한 줄 | `progressEmpty` "아직 회비 기록이 없어요" | `?screen=home&fixture=fresh` |

## S1 로그인

| # | 언제 | 모양 | 문구 | 시안 주소 |
|---|---|---|---|---|
| 7 | `POST /api/login` 이 네트워크 오류·5xx (401 틀림·429 차단이 아닌 경우) | 버튼 위 경고 안내 상자. 비밀번호 칸은 빨갛게 하지 않고 입력값도 그대로 | `login.netTitle` "지금은 확인할 수 없어요" / `netBody` "연결 상태를 확인하고 다시 눌러 주세요." | `?screen=login&state=neterror` |

## S7·S8 관리자 공유

| # | 언제 | 모양 | 문구 | 시안 주소 |
|---|---|---|---|---|
| 8 | `share.state === 'done'` 이고 `next_opens_at` 이 있음 | 완료 버튼 아래 자물쇠 + 남은 시간 한 줄, 1초마다 (브라우저 안에서만). 시각이 되면 상태를 한 번 다시 받아오기 | `share.lockedUntil("12월")` + "D-30 04:12:55" | `?screen=admin` (두 번째 카드) |
| 9 | 전송 가능인데 `GET …/share/capture` 가 404 | 미리보기 자리에 점선 상자 + 안내. [이미지 저장]·[문구 복사]·[문구 복사하고 이미지 공유하기]·[보냈어요] 모두 비활성 (정상 운영에서는 캡처가 묶음보다 먼저 올라와서 생기지 않아요) | `shareFlow.noCaptureTitle` "아직 캡처 이미지가 없어요" / `noCaptureBody` "PC에서 반영하면 함께 만들어져요." | `?screen=share&group=fit&capture=none` |
| 10 | 폰인데 `navigator.canShare({ files })` 가 false | PC 와 같은 [이미지 저장] + [문구 복사], 안내 문구만 폰용 | `shareFlow.phoneNoFilesGuide` "이미지를 저장한 다음, 카톡 단톡방에서 사진으로 보내고 문구를 붙여넣어 주세요." | `?screen=share&group=fit&device=phone&files=no` |
| 11 | `navigator.clipboard.writeText` 실패 | 문구 상자를 전체 선택해 두고 오류 토스트. 실패한 복사는 [보냈어요]를 켜는 행동으로 치지 않아요. 폰의 [문구 복사하고 이미지 공유하기]는 이미지 공유는 했으니 행동으로 치고, 문구만 직접 복사하라고 안내 | `shareFlow.copyFailed` "복사하지 못했어요. 문구를 길게 눌러 직접 복사해 주세요." | `?screen=share&group=fit&clipboard=fail` → [문구 복사] |

## W8 엑셀 내려받기

| # | 언제 | 모양 | 문구 | 시안 주소 |
|---|---|---|---|---|
| 12 | 누른 뒤 ExcelJS 를 불러와 만드는 동안 | 버튼 누를 수 없음(비활성 모양, `aria-disabled` 라 포커스 유지) + 아이콘 자리에 골드 체크가 그려지는 작은 표시 + 글자 바뀜 (폭은 그대로: 두 문구 중 긴 쪽 자리를 겹쳐 둠). PC 상단 버튼, 폰 더보기 시트 둘 다 | `excelState.making` "엑셀 만드는 중…" | `?screen=home` → 엑셀 |
| 12 | 다 만듦 | 성공 토스트 | `excelState.done` "엑셀 파일을 받았어요" | 위와 같음 |
| 12 | 실패 | 오류 토스트, 버튼은 다시 누를 수 있게 | `excelState.failed` "엑셀을 만들지 못했어요. 다시 눌러 주세요." | `?screen=home&excel=fail` → 엑셀 |

## 구현 리뷰로 고친 시안 코드

| 무엇 | 고친 내용 | 검수 |
|---|---|---|
| 말풍선 (`components/Tooltip.tsx`) | 폰에서 누르면 mouseenter·focus·click 이 연달아 와서 열렸다 바로 닫히던 것 → 입력 방식으로 나눠요: 마우스는 올림, 키보드는 `:focus-visible` 포커스, 터치·펜·Enter 는 누를 때마다 열고 닫기 | 터치 첫 탭 열림·두 번째 탭 닫힘, 마우스 올림 열림·클릭해도 유지 |
| 입금 칸 읽기 문구 (`cellLabel`) | 입금일이 없으면 날짜 자리를 빼요: "회원1 2월 입금", 다른 금액이면 "회원1 2월 25,000원 입금" | 검수용 데이터(stress) 회원6 2025년 3월 = 입금일 없음 |
| 회원별 보기 "미납 N개월" | 전체 기간 값 → **보고 있는 해의 값** (`unpaid[].months` 중 그해 달만). 같은 줄의 "낸 금액"(그해 합계), 표 보기의 빨간 칸 수와 기준이 같아요. 전체 기간 미납은 홈 미납 안내·통계 T6 에 있어요. **2026-11-30 회원별 보기를 새로 만들며 이 글자는 없앴어요** (아래 "S3 수정") | 2025년 0명, 2026년 2명 |
| S9 캡처 미납 칸 (`lib/ledger.ts` 의 `cellOf`) | 정산 달까지 빈 칸을 웹이 미납으로 판정하던 것 → **묶음 규격 2의 `summary.unpaid[].months` 목록에 있는 달만** 미납 칸. "회원12 4개월" 글자도 목록 길이. 시안 가짜 데이터 7종 모두 규격 2 (개발 seed·qa 의 규격 1→2 변환은 이제 필요 없어요) | S9 미납 칸 수 = 목록 개수 합 (캡처·stress·example) |

## S4 입출금 내역 — 한 해 보기·빈 칸이 있는 줄

| # | 언제 | 모양 | 문구 (`copy.ts`) | 시안 주소 |
|---|---|---|---|---|
| 17 | 기간 고르기 | 제목 오른쪽 [한 달 · 한 해 · 전체] 세그먼트 (`stats.monthly` 가 비면 숨김). 한 달은 ‹ 2026년 11월 › 고르개, 한 해는 S3 처럼 연도 버튼 (`stats.monthly` 에 있는 해). 한 해로 바꾸면 보던 달의 해가 골라져요 | `ledger.period` "기간", `periods` "한 달·한 해·전체" | `?screen=ledger&year=2025` (기존 `month=2026-11`·`month=all` 그대로) |
| 17 | 한 해 요약 | 들어온 돈·나간 돈 = 그해 `stats.monthly` 의 `income`·`expense` 합, 잔액 = 그해 마지막 달 `balance_end` | `ledger.yearEnd("12월")` "12월 말 잔액" | 위와 같음 |
| 17 | 한 해 목록 | 전체 기간처럼 달 제목으로 나눠요. 최신 달이 위, 한 달 안은 장부 순서. 분류 칩은 그해에 있는 분류만 | — | 위와 같음 |
| 17 | 그해 `cashbook` 줄이 0건 | 빈 상태 (아이콘 + 한 줄) | `ledger.emptyYear("2025")` "2025년에는 입출금이 없어요" | 지금 예시 데이터로는 안 생겨요 (`stats.monthly` 에 있는 해는 줄도 있어서) |
| 17 | S5 지출 분류(T4) 누르기 | 기간이 올해·작년이면 **그해 보기**로, 그 밖(최근 12개월·전체·직접 지정)은 전체 보기로. 분류는 `cat=` 으로 같이 | — | `?screen=stats` → 지출 분류 줄 |
| 18 | `cashbook[].date` 가 null | 날짜 자리 "–". 전체 기간: 맨 아래 따로 "날짜 없음 · n건" 묶음. 한 달·한 해: 어느 달인지 몰라서 목록에 넣지 않고 아래에 안내 한 줄 (분류를 골랐으면 그 분류 건수) | `ledger.undated` "날짜 없음" / `undatedNote(1)` "날짜가 없는 거래 1건은 전체 기간에서 볼 수 있어요" | `?screen=ledger&month=all&fixture=stress` (맨 아래), `?screen=ledger&month=2025-10&fixture=stress` |
| 19 | `cashbook[].kind` 가 null | PC 처럼 **지출로 쳐요** (PC 는 "수입"이 아닌 줄을 모두 빼요: 엑셀 `=IF(구분="수입", +, −)`, 잔액도 그만큼 줄어 있어요). 금액 **− 차콜**, 구분 칸 "–" (장부에 없는 "지출"을 지어 쓰지 않게). 분류 합계·S5 큰 지출 TOP 5 에도 넣어요. 분류가 빈 줄은 칸은 "–", 칩·합계는 "기타"로 묶어요 (PC `expense_by_category` 와 같게). S2 최근 입출금도 같은 규칙 (`lib/ledger.ts` 의 `amountKind`·`categoryOf`) | — | `?screen=ledger&month=2025-10&fixture=stress` ("가을 운동회 대관" −300,000), `&cat=기타` 합계 −300,000원 |
| 20 | 통계 화면 코드(나눠 받는 JS)를 못 받음 | 2번 실패 화면과 같은 안내 + [다시 시도] = 페이지 새로 불러오기. 인터넷이 끊겨 있으면 새로 불러오지 않고 16번 토스트 (구현 결정, 시안 화면은 따로 없음) | 2번·16번 문구 그대로 | `?screen=home&state=error` 와 같은 모양 |

## S7·S8 관리자 화면 — 화면 전체 상태·캡처·[보냈어요]·공유창

그룹 화면과 같은 부품(골격 + 로고 로더, 실패 안내 + [다시 시도], 403 틀)을 쓰고 틀(관리자 배지)과 문구만 관리자용이에요. 코드: `screens/States.tsx` 의 `AdminStateScreen`.

| # | 언제 (서버 응답) | 모양 | 문구 (`copy.ts`) | 시안 주소 |
|---|---|---|---|---|
| 21 | S7 처음 불러오는 중 (`GET /api/admin/dashboard`) | 관리자 상단 + 모임 카드 모양 연한 골격 3장 + 가운데 로고 로더. 0.3초·3초·10초 단계는 1번과 같음 | `dash.loading` "대시보드를 불러오고 있어요" / 3초 뒤 `states.slowTitle` | `?screen=admin&state=loading&hold=1` |
| 22 | S7 끊김·5xx | 2번·16번과 같음 (관리자 틀) | `dash.errorTitle` "대시보드를 불러오지 못했어요" / 끊김은 `states.offlineTitle` 그대로 | `?screen=admin&state=error`, `&state=offline`, `&retry=fail` |
| 23 | S7 `groups` 가 빈 배열 (처음 설치 직후) | 모임 수 숨김, 카드 자리에 빈 상태 (모임은 PC 에서 추가해요, spec 그룹 추가) | `dash.emptyTitle` "아직 등록된 모임이 없어요" / `emptyBody` "PC 프로그램에서 모임을 추가하면 여기에 보여요." | `?screen=admin&state=empty` |
| 24 | `/admin`·`/admin/share/:id` 와 그 API 가 403 (그룹 비밀번호로 로그인) | 4번 틀 (로고 + 로그아웃, 관리자 배지 없음) + [다른 비밀번호로 들어가기] → 로그아웃 후 S1. 401 은 그룹 화면처럼 S1 "다시 로그인해 주세요"(3번) | `dash.forbiddenTitle` "관리자 화면은 볼 수 없어요" / `forbiddenBody` "지금 로그인한 비밀번호로는 모임 장부만 볼 수 있어요." | `?screen=admin&state=forbidden`, `?screen=share&group=fit&state=forbidden` |
| 25 | S8 공유 상태 받는 중 (`GET …/share`) | 돌아가기·모임 이름·제목·이미지 카드·문구 카드·순서 카드 골격 + 가운데 로고 로더 | `shareFlow.loading` "공유 화면을 불러오고 있어요" | `?screen=share&group=fit&state=loading&hold=1` |
| 25 | S8 상태를 받은 뒤 캡처 받는 중 (`GET …/share/capture`) | 화면은 바로 보이고 이미지 자리만 작은 체크 표시 + 문구. [문구 복사]는 바로 가능, 이미지가 필요한 [이미지 저장]·폰 [문구 복사하고 이미지 공유하기]는 비활성 | `shareFlow.captureLoading` "이미지를 불러오고 있어요" | `?screen=share&group=fit&device=phone&capture=slow` (2초 뒤 도착) |
| 25 | 캡처 받기 실패 (끊김·5xx — 404 는 9번) | 이미지 자리에 안내 + [다시 불러오기] (이미지 자리만 다시 기다림) | `shareFlow.captureFailed` "이미지를 불러오지 못했어요" / `captureRetry` "다시 불러오기" | `?screen=share&group=fit&device=pc&capture=fail` |
| 26 | S8 공유 상태 끊김·5xx | 22번과 같음. 제목만 다름 | `shareFlow.errorTitle` "공유 화면을 불러오지 못했어요" | `?screen=share&group=fit&state=error` |
| 27 | [보냈어요] 누른 뒤 (`POST …/share/done`) | 버튼만 기다림 (`Button busy`: 비활성 모양, 포커스 유지, CheckSpinner, 폭 그대로) | `shareFlow.marking` "완료로 표시하고 있어요" | `?screen=share&group=fit&device=pc` → [이미지 저장] → [보냈어요] |
| 27 | 인터넷이 끊겨 있음 | 요청 없이 오류 토스트 | `shareFlow.markOffline` "인터넷에 연결되어 있지 않아요. 연결되면 다시 눌러 주세요." | 위에서 기기 오프라인 |
| 27 | 끊김·5xx | 오류 토스트, 버튼 돌아옴. 이미 한 저장·복사 표시는 그대로 (바로 다시 누를 수 있게) | `shareFlow.markFailed` "완료로 표시하지 못했어요. 다시 눌러 주세요." | `&done=fail` |
| 27 | 409 (그새 잠김·반영 필요로 바뀜. 완료 상태에서는 서버가 다시 받아 완료 시각을 새로 써서 409 가 아님) | 공유 상태를 한 번 다시 받아 그 화면으로 + 오류 토스트 | `shareFlow.markChanged` "공유 상태가 바뀌었어요. 화면을 새로 불러왔어요." | `&done=conflict` (반영 필요로) |
| 27 | 401 / 403 | 401 → S1 "다시 로그인해 주세요"(3번), 403 → 24번 화면 | — | `&done=expired`, `&done=forbidden` |
| 28 | 폰 공유창을 닫음 (`navigator.share` 가 `AbortError`) | 행동으로 치지 않아요: 1단계 체크 없음, [보냈어요] 그대로 꺼짐. 문구가 복사됐더라도 이미지는 안 보냈을 수 있어서. 본인이 닫은 거라 토스트 없음 | — | `?screen=share&group=fit&device=phone&share=cancel` |
| 28 | 그 밖의 공유 실패 | 오류 토스트, 행동으로 치지 않음 | `shareFlow.shareFailed` "공유창을 열지 못했어요. 다시 눌러 주세요." | `&share=fail` |

## 접근성 리뷰로 정한 것 (S5 차트·달 고르기·기다림 버튼·말풍선)

| 무엇 | 정한 내용 | 시안 코드 | 검수 |
|---|---|---|---|
| S5 차트 그림 | Recharts `accessibilityLayer={false}` (차트마다 생기던 이름 없는 Tab 정지점 없앰) + 그림 감싸개 `aria-hidden="true"`. 키보드·화면 읽기는 카드 아래 링크와 "표로 보기"로. 마우스 클릭·터치 고르기는 그대로 | `screens/S5Stats.tsx` | Tab 정지점 0, 드러난 차트 0 |
| "표로 보기" 펼친 표 | 넘치면 스크롤되는 영역이라 `tabIndex={0}` + `role="region"` + 이름 "{차트 제목} 표". 포커스일 때 공통 포커스 테두리 | `components/ChartCard.tsx`, `stats.tableRegion` | 모두 펼친 상태로 axe 전체 규칙 0 |
| 달 고르기 (S4 ‹ 2026년 11월 ›, S5 직접 지정) | 투명한 기본 선택창이 포커스를 받으면 **보이는 겉 영역**에 공통 포커스 테두리 (골드 2px, 2px 띄움): `has-[select:focus-visible]:outline-…`. Chrome 은 선택창을 마우스로 눌러도 `:focus-visible` 로 쳐서 그때도 테두리가 보여요 (보이는 기본 선택창과 같은 동작이라 그대로 둠) | `S4Ledger.tsx` MonthStepper, `S5Stats.tsx` MonthSelect | 키보드 검사가 투명한 요소면 겉 영역 테두리를 봐요 |
| 기다리는 동안 버튼 (S1 [확인], 실패 화면 [다시 시도], 엑셀) | `disabled` 대신 `aria-disabled="true"` + `aria-busy`: 모양은 비활성과 같고 누름은 무시, **포커스는 그대로**(테두리도 보임). 버튼 이름이 "다시 불러오고 있어요" 등으로 바뀐 걸 화면 읽기가 읽어요 | `components/Button.tsx` 의 `busy`, 폰 더보기 시트 엑셀 줄 | Enter 로 누른 뒤 aria-disabled·포커스 유지 |
| 말풍선 | 한 번에 하나만 열려요 (다른 머리를 누르면 앞의 것이 닫힘). 바깥을 누르면·스크롤하면·Esc 면 닫혀요 (iOS 는 탭해도 포커스가 안 옮겨져서 blur 로는 안 닫혀서). 키보드 포커스로 연 것만 스크롤하면 따라가요 (Tab 이 화면을 스크롤해서). 마우스 올림은 그대로 | `components/Tooltip.tsx` | 터치: 두 개 누름 → 1개, 바깥 탭·스크롤 → 0 / 마우스: Esc → 0 |

## S3 수정 — 누르면 내 이름 · 말풍선은 미납만 · 회원별 보기 새로 (캔버스 '4단계 상태' 32~35, 2026-11-30)

Claude Design 캔버스 32~35번이 기준이고(35번 맨 아래 "구현 중 질문 (11/30)" 표 포함), 시안 코드는 `screens/S3Deposits/*`, `components/DuesMark.tsx`·`Legend.tsx`·`Tooltip.tsx`(`onSelect`·`label`)·`Feedback.tsx`(`Toast` 의 `action`·`onHold`, 한 번에 하나), 규칙은 `lib/ledger.ts` 의 `unpaidSummary`·`feeTiers`·`feeShape`.

| 무엇 | 정한 내용 | 시안 주소 | 검수 (`npm run qa`) |
|---|---|---|---|
| 누르면 내 이름 | 표 보기의 회원 머리·그 사람 칸, 회원별 보기의 줄 전체를 누르면 그 회원이 내 이름 (이 기기에 기억). 강조 모양은 지금 '내 이름' 그대로 (표 = 금색 열, 회원별 = 금색 위아래 선). 이미 내 이름이면 아무 일 없음 — 지우기는 선택기의 "선택 안 함"만. 칸 버튼은 Tab 이 멈추지 않아요 (키보드는 머리 버튼, 칸 140여 개가 Tab 에 들어가면 너무 멀어서) | `?screen=deposits&me=m03` 에서 머리·칸 누르기 | 터치 머리 → 내 이름·토스트, 칸 누름 → 그 회원 |
| 읽기 이름 (35번 ③④) | 켜고 끄는 버튼(`aria-pressed`)이 아니에요. 머리·회원별 줄 버튼: 내 이름이면 "회원3, 월 2만원, 내 이름", 다른 사람은 "회원5, 월 2만원, 내 이름으로 정하기". 표 칸: 칸 읽기 끝에 ", 누르면 내 이름으로" (내 이름인 사람 칸은 안 붙여요) | 위와 같음 | 머리·칸 읽기 이름 |
| [되돌리기] 토스트 | "내 이름을 회원3으로 바꿨어요 [되돌리기]" 4초 (조사 으로/로는 이름 끝 글자로). 선택기로 바꾸면 닫혀요. **토스트는 한 번에 하나**: 엑셀 토스트와 겹치면 새 것이 앞의 것을 대신해요 (대신된 [되돌리기]는 선택기로 언제든 되돌릴 수 있어서). **시간 멈춤**: 마우스가 토스트 위에 있거나 포커스가 토스트 안에 있으면 멈추고, 벗어나면 4초를 처음부터. 키보드(Enter·Space, 클릭 `detail === 0`)로 바꿨으면 포커스가 머리 줄(회원별 보기는 줄 목록)과 토스트를 떠날 때부터 4초. 토스트는 DOM 에서 표 바로 뒤(화면에서는 아래 고정) | 위와 같음 + 엑셀 | 되돌리기 → 선택 전으로, 엑셀 ↔ 되돌리기 하나만, 표 바로 뒤, 키보드·마우스 멈춤 → 벗어나고 4초 뒤 닫힘 |
| 말풍선 | 회비 이력 대신 지금 미납 여부: "회원3 · 미납 2개월" + 둘째 줄 "9월, 10월" / "회원5 · 미납 없음". 기준은 지금까지 전체(`unpaid[].months`). 3개월 이하는 다 쓰고, 넘으면 이어진 3개월 이상은 "7월~10월", 흩어져 많으면 앞의 2개 + "외 N개월", 보는 해가 아닌 달이 있으면 연도를 붙여요. 마우스 올림·키보드 포커스로만 열리고 터치는 고르기만 | `?screen=deposits` 에서 머리에 마우스 | 올림·클릭 뒤 유지·Esc |
| 폰 미납 한 줄 | 마우스가 없으면 내 이름 선택기 밑 한 줄: "⚠ 회원3 · **미납 2개월** · 9월, 10월" / "✓ 회원1 · 미납 없음" | 390 폭에서 `?screen=deposits&me=m03` | 문구 = 묶음 unpaid |
| 회원별 보기 기호 | 이름 밑은 "월 2만원"만 (지난 해는 12월 기준). 원의 채움 = 회비 (꽉 찬 원 큰 금액, 아래 반 원 작은 금액, 회비 3가지 이상이면 원 안 만원 단위 숫자), 꼬리 = 납부 시점 (없음 정상, 왼쪽 선납, 오른쪽 지연, 묶음 `timing`). 시점 모름(입금일 없는 예전 기록, 규격 2 묶음)은 회색 원. 회비와 다른 금액은 금색 "6만", 미납 "미" 빨간 바탕, 가입 전·탈퇴 후 "–", 이번 달 대기 점선 원, 아직 안 온 달 빈칸 | `?screen=deposits&view=members` (`&fixture=stress` 에 지연) | 빨간 칸 = 그해 unpaid, 기호 시점 수 = 묶음 timing |
| 범례 | 회원별 보기는 "회비 / 납부 시점 / 그 밖" 세 줄. 표 보기의 "나"는 "내 이름 · 머리나 칸을 누르면 바뀌어요" | 위와 같음 | — |
| 44px 예외 | S3 표 칸 버튼(폰 59×40)은 머리 버튼과 같은 동작의 보조 영역이라 크기 검사에서 빼요 (사용자 승인) | — | `scripts/qa.mjs` 머리말 2) |

캔버스와 다른 곳:
- [되돌리기] 버튼 높이 36px → 44px (폰 누르는 크기 규칙).
- 표 머리 버튼은 글자 없는 버튼을 머리 위에 겹치고, 보이는 아바타·이름·회비는 `aria-hidden` 이에요 (회원별 줄과 같은 방식). 캔버스처럼 보이는 글자를 버튼 안에 두면 읽기 이름이 그 글자("나", "2만원")를 그대로 담아야 해서(WCAG 2.5.3, axe `label-content-name-mismatch`) 35번 ③ 문구를 쓸 수 없어요.
- 회원별 줄 버튼도 글자 없이 줄 위에 겹친 버튼이라 `aria-label` 을 달아도 12개월 기호 읽기를 가리지 않아요 (기호는 옆 목록에 따로). 그래서 35번의 "화면에 안 보이는 끝말" 대신 `aria-label` 로 같은 문구를 읽혀요.

## 기다림 표시 (공통)

- 화면: `components/Loader.tsx` 의 `LoadingCard` + `useLoadStage` (0.3초·3초·10초).
- 버튼: 같은 파일의 `CheckSpinner` — S1 "확인하고 있어요", 엑셀 "엑셀 만드는 중…", 실패 화면 "다시 불러오고 있어요". 글자가 바뀌어도 폭이 그대로이게 `BusyLabel` 로 감싸요. 기다리는 동안은 `Button` 의 `busy` (aria-disabled, 포커스 유지).
- 움직임은 `tokens.css` 의 `--animate-draw` 하나. 움직임 줄이기 설정이면 체크가 다 그려진 채로 멈춰요.

## 구현 메모

- 메뉴 없는 틀은 `components/AppShell.tsx` 의 `BareShell` (관리자 화면 `AdminShell` 도 이걸 써요).
- 그룹 화면 상태는 `screens/States.tsx` 한 곳: `GroupStateScreen`(1·2·4·6), `NotFound`(5). 관리자 화면은 같은 파일의 `AdminStateScreen`(21·22·24·25·26).
- 엑셀 상태는 `AppShell` 의 `useExcel` 과 `ExcelLabel`.
- 상태 화면도 검수 대상이에요 (`npm run qa`): 넘침·44px·대비·접근성 규칙·키보드, 그리고 엑셀·복사 실패·캡처 없음·카운트다운 흐름.

# GAME_SPEC v1 — 마피아

## 0. 범위

**만드는 것.** 게임 사이트 하나. 출입증 확인, 프로필, 게임 목록, 룰북, 그리고 실시간으로 진행하는 마피아 게임 한 종류. 각자 폰으로 참가하고, 노트북 한 대를 공용 상황판으로 띄운다.

**만들지 않는 것.** 낮 채팅(게임은 대면 진행이 원칙이다), 마피아 외 다른 게임, 관리자 화면, 로그인과 회원 관리(장부 사이트가 한다. 게임은 출입증만 확인한다, E-1).

**화면.** 이 명세는 화면마다 무엇이 보여야 하고 무엇이 보이면 안 되는지만 정한다. 배치, 모양, 문구는 정하지 않는다. 자동 검사는 10.6절의 `data-testid`로 화면 요소를 찾는다.

규칙에는 ID를 붙였다(E-1, N-3 등). 구현과 테스트는 이 ID로 규칙을 가리킨다.

## 1. 기술 조건

| 항목 | 내용 |
|---|---|
| 언어 | TypeScript |
| 화면 | React, Vite |
| 서버 | Cloudflare Worker(Hono), `@cloudflare/vite-plugin` |
| 실시간 | 게임 방 하나당 Durable Object 하나, WebSocket |
| 저장 | 프로필과 누적 점수는 Worker 저장소(KV 또는 Durable Object SQLite) 중 하나 |
| 폴더 | `src/shared`(엔진과 공용 타입, 화면·서버가 같이 씀), `src/server`, `src/durable-objects`, `src/client` |

## 2. 출입증과 프로필

| ID | 규칙 |
|---|---|
| E-1 | 로그인은 장부 사이트가 한다. 회원은 관리자에게 받은 개인 비밀번호로 장부 사이트에 로그인하고, 장부 사이트는 출입증을 남긴다. 게임은 비밀번호를 받지 않고 회원 목록도 갖지 않는다. 출입증만 확인해 누구인지 정한다. |
| E-2 | 출입증은 쿠키 `sage_pass`에 든 JWT다. 아래를 모두 만족해야 맞는 출입증이다. ① 헤더의 `alg`가 `ES256`이다. ② 서명이 환경 변수 `AUTH_PUBLIC_KEY`의 공개키로 확인된다. `AUTH_PUBLIC_KEY`는 P-256 공개키의 JWK(JSON 문자열)다. ③ `sub`가 1~64자 문자열이다. ④ `exp`(초 단위 시각)가 실제 지금 시각보다 뒤다. 테스트 시계(10.5)와는 상관없다. 다른 클레임은 보지 않는다. 출입증의 `sub`가 회원 ID이고, 곧 사용자이자 플레이어 ID(10.1 `PlayerId`)다. 같은 회원이 여러 기기로 들어와도 한 사람이다. |
| E-3 | 처음 들어온 회원은 닉네임과 캐릭터를 고른 뒤에 게임 목록으로 간다. 닉네임은 2~10자이고, 다른 회원과 같을 수 없다. 캐릭터는 아래 캐릭터 목록에서 하나를 고른다. 다른 회원과 같은 캐릭터를 골라도 된다. |
| E-4 | 설정에서는 닉네임과 캐릭터만 바꿀 수 있다. 다른 설정은 없다. |
| E-5 | 맞는 출입증이 없는 요청은 게임 API와 WebSocket에 접근할 수 없다(401). 이때 화면은 로그인 안내를 보여 주고, 환경 변수 `LOGIN_URL`로 가는 링크를 둔다. |

**캐릭터 목록.** 21개다. 화면에서 캐릭터를 보일 때는 그 캐릭터의 그림을 쓴다. 그림은 배경 없는 SVG로 `public/characters/<ID>.svg`에 준비되어 있다.

| ID | 이름 | ID | 이름 | ID | 이름 |
|---|---|---|---|---|---|
| `azure-dragon` | 청룡 | `white-tiger` | 백호 | `vermilion-bird` | 주작 |
| `black-tortoise` | 현무 | `yellow-dragon` | 황룡 | `qilin` | 기린 |
| `fenghuang` | 봉황 | `baize` | 백택 | `haechi` | 해치 |
| `pixiu` | 비휴 | `yinglong` | 응룡 | `three-legged-crow` | 삼족오 |
| `jade-rabbit` | 옥토 | `biyiniao` | 비익조 | `phoenix` | 피닉스 |
| `griffin` | 그리핀 | `unicorn` | 유니콘 | `pegasus` | 페가수스 |
| `ziz` | 지즈 | `dog` | 개 | `cat` | 고양이 |

## 3. 게임 목록과 룰북

| ID | 규칙 |
|---|---|
| L-1 | 게임마다 카드 한 장. 카드에는 제목, 그림, 랭킹 1~3위(닉네임, 캐릭터, 누적 승점), 내 누적 승점, 룰북 버튼이 있다. v1의 카드는 마피아 하나다. |
| L-2 | 랭킹에는 누적 승점이 1점 이상인 사람만, 높은 순으로 넣는다. 동점이면 그 점수에 먼저 도달한 사람이 위다. 같은 라운드에 함께 도달했으면 순서는 자유다. |
| L-3 | 게임이 진행 중이면 카드에 진행 중이라고 표시한다. 그 게임의 참가자가 아니면 참가할 수 없고, 상황판으로만 볼 수 있다. |
| L-4 | 룰북은 이 명세 5~8장의 규칙을 사람이 읽을 수 있는 글로 보여 준다. 직업은 5장 표의 이름(마피아, 경찰 등)으로 부른다. |

## 4. 대기실

| ID | 규칙 |
|---|---|
| W-1 | 게임 종류마다 방은 하나다. 방이 대기 중이면 누구나 들어올 수 있고, 최대 13명이다. 진행 중에는 참가자만 다시 접속할 수 있다. |
| W-2 | 대기실에 처음 들어온 사람이 방장이다. 방장이 대기실을 나가면 남은 사람 중 가장 먼저 들어온 사람이 방장이 된다. |
| W-3 | 방장은 회의 시간(1분, 3분, 5분, 제한 없음)과 추가 직업(5.2절)을 정한다. |
| W-4 | 6~13명일 때만 시작할 수 있다. 추가 직업은 직업마다 최대 1명이다. 경찰, 의사, 추가 직업 수의 합은 (인원 − 마피아 수 − 1)을 넘을 수 없다. 즉 시민이 1명 이상 남는다. |
| W-5 | 노트북도 로그인한 뒤 '상황판으로 보기'를 고른다. 상황판은 자리를 차지하지 않고, 행동하지 않으며, 공개 정보만 본다. |
| W-6 | 시작 전, 즉 대기 중인 대기실의 모든 화면(참가하기 전, 참가자, 상황판)에 "원활한 게임을 위해 죽은 사람은 말하지 않기"를 띄운다. |
| W-7 | 라운드는 밤·낮 한 바퀴가 아니라, 승패가 날 때까지의 게임 한 판이다. 라운드가 끝나면 방은 대기 상태로 돌아가고, 같은 사람들로 다음 라운드를 시작할 수 있다. 다음 라운드가 시작될 때까지 그 라운드의 결과(S-8)를 그 라운드의 참가자와 상황판에 보여 준다. |

## 5. 직업

### 5.1 기본 직업

| ID | 이름 | 편 | 밤 행동 |
|---|---|---|---|
| `mafia` | 마피아 | 마피아 | 죽일 사람을 고른다. 마피아끼리는 서로 누구인지 안다. |
| `police` | 경찰 | 시민 | 한 명을 골라 마피아인지 아닌지 알아낸다. |
| `doctor` | 의사 | 시민 | 마피아가 죽일 것 같은 사람 한 명을 골라 보호한다. |
| `citizen` | 시민 | 시민 | 마피아로 의심되는 사람을 고른다(의심). |

### 5.2 추가 직업 (방장이 고름)

| ID | 이름 | 편 | 능력 |
|---|---|---|---|
| `traitor` | 배신자 | 시민 → 마피아 | 게임이 시작될 때 무작위로 정한 '전향 대상'이 죽으면 마피아가 된다. 전향 대상은 직업과 상관없이 배신자를 뺀 모두 중에서 고르며, 마피아일 수도 있다. |
| `detective` | 탐정 | 시민 | 밤에 한 명을 골라 그 사람이 그 밤에 누구를 골랐는지 본다. 그 사람의 능력은 모른다. |
| `reporter` | 기자 | 시민 | 게임 중 한 번, 밤에 한 명의 직업을 모두에게 공개한다. 첫 밤에는 쓸 수 없다. |
| `blocker` | 봉술사 | 시민 | 밤마다 한 명을 골라 그 사람의 밤 행동을 막는다. 50% 확률로 성공한다. 성공 여부는 밤 결과에서 알린다. |
| `undertaker` | 장의사 | 시민 | 살아 있는 동안, 투표로 처형된 사람의 직업을 알게 된다. |
| `politician` | 정치인 | 시민 | 투표할 때 2표를 행사한다. |
| `mimic` | 메타몽 | 시민 | 게임 중 한 번, 밤에 고른 사람의 직업을 가져온다. 그 사람은 시민이 된다. |

### 5.3 배정

| ID | 규칙 |
|---|---|
| R-1 | 마피아 수: 6~7명이면 1명, 8~10명이면 2명, 11~13명이면 3명. |
| R-2 | 경찰 1명, 의사 1명, 방장이 고른 추가 직업 각 1명을 두고, 나머지는 시민이다. 배정은 무작위다(10.2절 `roles`). |
| R-3 | 게임 중 모든 화면에 이번 게임에 있는 직업과 직업별 인원을 보여 준다. 시작할 때 배정한 그대로 보여 주고, 메타몽이나 전향으로 직업이 바뀌어도 고치지 않는다. 인원이 0인 직업은 넣지 않는다. |
| R-4 | 의심: 그 밤에 쓸 밤 능력이 없는 사람은 의심을 한다. 시민, 장의사, 정치인, 전향 전 배신자, 1회 능력을 쓰지 않은 밤의 기자와 메타몽이 여기에 해당한다. |
| R-5 | 기자와 메타몽의 1회 능력이 봉술(N-1)이나 죽음(N-4)으로 무효가 되면 쓰지 않은 것으로 본다. |

## 6. 진행

| ID | 규칙 |
|---|---|
| P-1 | 순서: 낮 1(회의 → 투표 → 투표 결과) → 밤 1 → 낮 2(밤 결과 공개 → 회의 → 투표 → 투표 결과) → 밤 2 → … 게임은 낮 1의 회의로 시작한다. 시작하는 순간 각자 자기 직업을 알고, 마피아 편끼리는 서로 안다. 직업을 확인하는 단계는 따로 없다. 밤 N은 낮 N의 투표 다음이고, 낮 N+1은 밤 N 다음이다. |
| P-2 | 밤은 30초다. 살아 있는 사람은 모두 밤 선택을 한 번 한다. 선택의 뜻은 직업에 따라 다르다(5장). 시간 안에는 몇 번이든 바꿀 수 있고, 마지막 선택만 남는다. 고르지 않으면 그 밤 행동은 없다. 모두 골라도 밤은 일찍 끝나지 않는다. |
| P-3 | 고를 수 있는 대상은 살아 있는 다른 사람이다. 예외: 의사는 자기 자신도 고를 수 있다. 마피아는 마피아 편을 고를 수 없다. |
| P-4 | 회의 시간은 방장이 정한 대로다. 제한 없음이면 방장이 회의를 끝낸다. 시간이 정해진 경우에도 방장은 회의를 일찍 끝낼 수 있다. 방장이 죽었어도 회의를 끝낼 수 있다. |
| P-5 | 투표는 30초다. 살아 있는 사람은 살아 있는 다른 한 명에게 투표하거나 기권한다. 시간 안에는 바꿀 수 있다. 정치인의 표는 2표로 센다. |
| P-6 | 표를 가장 많이 받은 한 명을 처형한다. 최다 득표가 동표이거나 아무도 표를 받지 않으면 처형하지 않는다. |
| P-7 | 투표하는 동안에는 누가 누구에게 투표했는지, 몇 표인지 아무도 모른다. 끝나면 처형된 사람(또는 처형 없음)만 공개한다. |
| P-8 | 사람이 죽으면(밤이든 투표든) 그 사람이 마피아 편일 때만 '마피아'라고 공개한다. 마피아 편이 아니면 직업을 공개하지 않는다. |
| P-9 | 죽은 사람은 밤 선택도 투표도 하지 않는다. 직업 효과도 멈춘다: 죽은 배신자는 전향하지 않고(N-9), 죽은 장의사는 결과를 받지 않는다. 죽은 사람의 화면에는 살아 있을 때와 같은 범위의 정보만 보인다. |
| P-10 | 시간이 다 되면 다음 단계로 넘어가고, 새 단계의 시간은 넘어간 시각부터 잰다. |

## 7. 밤 처리

밤이 끝나면 아래 순서로 처리한다. '무효'가 된 행동은 그 밤에 없었던 것으로 본다. N-1~N-8은 이 처리를 시작할 때의 편과 직업으로 본다. N-9와 N-10은 앞 단계의 결과(죽음, 메타몽)를 반영한 뒤 본다.

| ID | 단계 | 규칙 |
|---|---|---|
| N-1 | 봉술 | 봉술사가 고른 사람이 있으면 50% 판정을 한다(10.2절 `blocker`). 성공하면 그 사람의 그 밤 행동은 무효다. 봉술은 봉술사가 그 밤에 죽어도 유지된다. 이번 게임에 봉술사가 있으면 밤 결과에 매 밤 성공 또는 실패를 알린다. 봉술사가 고르지 않았거나 이미 죽었으면 실패다. |
| N-2 | 살해 대상 | 무효가 아닌 마피아 선택을 모은다. 대상이 한 명이면 그 사람이다. 여러 명이면 그중 무작위로 한 명이다(`mafia_target`). 선택이 없으면 살해는 없다. |
| N-3 | 보호 | 의사가 살해 대상을 골랐으면 살해는 실패한다. |
| N-4 | 죽음 | 살해가 실패하지 않았으면 대상이 죽는다. 죽은 사람의 N-5~N-8 행동은 무효다. |
| N-5 | 정보 | 경찰은 고른 사람이 마피아 편인지 받는다. 탐정은 고른 사람의 그 밤 선택을 받는다. 고른 사람이 마피아나 봉술사여도 받는다. 선택이 없거나 무효가 됐으면 '없음'이다. 결과는 밤 결과와 함께 본인에게만 보인다. |
| N-6 | 메타몽 | 메타몽이 능력을 썼으면 고른 사람의 직업과 편을 가져오고, 그 사람은 시민이 된다. 바뀐 직업과 편은 밤 결과와 함께 적용한다(그 낮의 투표, 장의사 결과, 승패 판정 포함). 새 직업의 밤 행동은 다음 밤부터 한다. 직업을 뺏긴 사람에게는 시민이 됐다고 알린다. 마피아를 고르면 메타몽이 마피아 편이 되고, 원래 마피아는 시민 편이 된다. 기자를 고르면 1회 능력을 썼는지도 함께 넘어온다. 이미 쓴 기자(같은 밤에 쓴 경우 포함)를 가져오면 메타몽도 쓸 수 없다. 전향 전 배신자를 고르면 같은 전향 대상을 이어받는다. 메타몽도 전향 대상은 모른다. |
| N-7 | 기자 | 기자가 능력을 썼으면 고른 사람의 직업(이 처리를 시작할 때의 직업)을 모두에게 공개한다. 공개한 직업은 나중에 그 사람의 직업이 바뀌어도(메타몽, 전향) 고치지 않는다. 그 사람이 마피아 편으로 죽으면 P-8에 따라 '마피아'로 바뀐다. |
| N-8 | 의심 | 무효가 아닌 의심을 센다. 가장 많이 받은 사람(동표면 모두, 의심이 없으면 없음)을 공개한다. 의심한 대상이 마피아 편이면 의심한 사람의 추리 점수를 1점 올린다. 의심은 살해에 영향을 주지 않는다. 정치인의 의심도 1표로 센다. |
| N-9 | 전향 | 배신자의 전향 대상이 죽었고 배신자가 살아 있으면 배신자는 마피아가 된다. 직업도 마피아로 바뀐다. 배신자와 마피아 편은 서로를 알게 되고, 배신자는 다음 밤부터 살해 선택에 참여한다. 투표 처형 뒤에도 똑같이 확인한다. |
| N-10 | 승패 | 8.1절로 승패를 확인한다. 투표 처형 뒤에도 확인한다. |

**밤 결과(공개).** 죽은 사람(또는 아무도 죽지 않음), 봉술 성공·실패(이번 게임에 봉술사가 있을 때), 기자 공개, 의심 최다 득표자.

## 8. 승패와 점수

### 8.1 승패

| ID | 규칙 |
|---|---|
| S-1 | 살아 있는 마피아 편이 없으면 시민 편이 이긴다. |
| S-2 | 살아 있는 마피아 편 수가 살아 있는 시민 편 수 이상이면 마피아 편이 이긴다. |
| S-3 | 전향 전 배신자는 시민 편으로 센다. |

### 8.2 점수

| ID | 점수 | 규칙 |
|---|---|---|
| S-4 | 승점 | 라운드가 끝나면 이긴 편 전원(죽은 사람 포함)이 받는다. 마피아 편은 2점, 시민 편은 1점이다. 편은 라운드가 끝난 시점 기준이다. |
| S-5 | 추리 점수 | N-8에서 올라간 점수. 라운드별로 세고 누적한다. |
| S-6 | 직업 점수 | v1은 마피아 점수 하나다. 자기 선택이 살해 대상으로 정해지고 살해가 성공하면 그 마피아가 1점을 받는다. 다른 직업의 점수는 v1에 두지 않는다. |
| S-7 | 추리왕 | 그 라운드 추리 점수가 가장 높은 사람. 동점이면 모두이고, 최고점이 0이면 없다. |
| S-8 | 라운드 종료 공개 | 이긴 편, 전원의 직업, 추리왕, 이번 라운드의 승점·추리 점수·마피아 점수. |
| S-9 | 누적 | 사용자별 누적 승점, 추리 점수, 마피아 점수를 저장한다. 랭킹(L-2)은 누적 승점으로 매긴다. |

## 9. 누가 무엇을 아는가

자동 검사가 가장 엄격하게 보는 부분이다. 아래에 없는 정보는 어떤 화면에도, 어떤 서버 메시지에도 담지 않는다.

| 정보 | 아는 사람 | 라운드가 끝난 뒤 |
|---|---|---|
| 각자의 직업과 편 | 본인. 단 P-8과 기자로 공개된 것은 모두 | 전원 공개 |
| 마피아 편이 누구인가 | 마피아 편끼리 | 전원 공개 |
| 마피아의 그 밤 선택 | 마피아 편끼리. 탐정은 자기가 고른 마피아의 선택만(N-5) | 공개하지 않음 |
| 그 밖의 밤 선택 | 고른 본인. 탐정은 자기가 고른 사람의 선택만 | 공개하지 않음 |
| 누가 누구에게 투표했나, 득표수 | 각자 자기 표만 | 공개하지 않음 |
| 경찰·탐정·장의사·메타몽 결과 | 결과를 받은 본인 | 공개하지 않음 |
| 배신자의 전향 대상 | 아무도 모름 | 공개하지 않음 |
| 배신자가 전향했다는 사실 | 배신자 본인과 마피아 편 | 직업으로 공개 |
| 봉술 대상 | 봉술사. 봉술사를 고른 탐정(N-5). 다른 사람은 성공·실패만 안다 | 공개하지 않음 |

무작위 판정(배정, 살해 대상, 봉술, 전향 대상)의 결과는 위 표로 드러나는 것 말고는 누구에게도 보내지 않는다. 상황판은 모두에게 공개된 정보만 본다.

## 10. 검증 인터페이스

자동 검사는 이 장의 이름, 경로, 형식을 그대로 쓴다. 바꾸면 검사가 실패한다.

### 10.1 규칙 엔진

`src/shared/mafia/engine.ts`가 아래를 내보낸다. 엔진은 순수 함수다. 시계와 무작위는 인자로만 받고, 입출력을 하지 않는다. 서버와 화면은 게임 규칙을 이 엔진으로만 처리한다.

```ts
export type PlayerId = string;
export type RoleId =
  | 'mafia' | 'police' | 'doctor' | 'citizen'
  | 'traitor' | 'detective' | 'reporter' | 'blocker' | 'undertaker' | 'politician' | 'mimic';
export type Team = 'mafia' | 'citizen';

export interface GameSetup {
  players: { id: PlayerId; nickname: string; character: string }[]; // 입장 순서, 6~13명
  hostId: PlayerId;
  optionalRoles: RoleId[];                 // 5.2절의 ID, 중복 없음
  meetingSeconds: 60 | 180 | 300 | null;   // null = 제한 없음
}

export type Action =
  | { type: 'night_select'; by: PlayerId; target: PlayerId | null; useAbility?: boolean }
  | { type: 'vote'; by: PlayerId; target: PlayerId | null } // null = 기권
  | { type: 'end_meeting'; by: PlayerId }
  | { type: 'tick' };

export type RejectReason =
  | 'wrong_phase' | 'not_player' | 'not_alive' | 'invalid_target' | 'not_host' | 'ability_unavailable';

export interface ReduceResult { state: GameState; rejected?: RejectReason }

export function createGame(setup: GameSetup, now: number, dice: Dice): GameState; // 잘못된 setup이면 throw
export function reduce(state: GameState, action: Action, now: number, dice: Dice): ReduceResult;
export function viewFor(state: GameState, viewer: Viewer): View;
export function createDice(seed: string): Dice; // 실제 운영용
```

- `GameState`는 JSON으로 직렬화할 수 있어야 하고, 그 밖의 형태는 자유다.
- `now`는 밀리초 단위 시각이다.
- 거부된 행동은 상태를 바꾸지 않는다. 돌려준 `state`는 입력과 내용이 같고, `rejected`에 이유를 담는다.
- `useAbility`는 기자와 메타몽에게만 의미가 있다. `true`면 1회 능력, 아니면 의심이다. 다른 직업에서는 무시한다.
- `tick`은 `now`가 현재 단계의 종료 시각 이상일 때 한 단계만 넘긴다. 그 전이면 아무것도 바꾸지 않는다(거부도 아니다).
- `end_meeting`은 방장만, 회의 단계에서만 할 수 있다.
- 단계의 종료 시각이 지난 뒤(`now >= endsAt`)에 온 `night_select`와 `vote`는 `tick` 전이라도 `wrong_phase`로 거부한다.
- 거부 이유가 여럿이면 `wrong_phase`, `not_player`, `not_alive`, `not_host`, `ability_unavailable`, `invalid_target` 순서로 앞의 것 하나를 돌려준다.

### 10.2 무작위

엔진은 무작위가 필요할 때 아래 `Dice`만 쓰고, 정해진 `kind`로만 부른다. 검사는 가짜 `Dice`를 넣어 결과를 정한다.

```ts
export interface Dice {
  shuffle<T>(kind: 'roles', items: readonly T[]): T[];
  pick<T>(kind: 'mafia_target' | 'traitor_trigger', items: readonly T[]): T;
  chance(kind: 'blocker', p: number): boolean;
}
```

| kind | 언제 부르나 | 결과의 뜻 |
|---|---|---|
| `roles` | `createGame`에서 한 번. `items`는 배정할 직업 전체(R-1, R-2) | 돌려준 배열의 i번째 직업이 `setup.players[i]`의 직업이다 |
| `traitor_trigger` | 배신자가 있을 때 `createGame`에서 한 번. `items`는 배신자를 뺀 플레이어 ID | 전향 대상 |
| `mafia_target` | N-2에서 서로 다른 대상이 둘 이상일 때만 | 살해 대상 |
| `blocker` | N-1에서 봉술사가 무효가 아닌 선택을 했을 때만, `p = 0.5` | `true`면 성공 |

### 10.3 시청자별 투영

서버가 화면으로 보내는 게임 정보는 `viewFor`의 결과뿐이다. `View`에는 아래에 정의한 필드만 넣는다.

```ts
export type Viewer = { kind: 'player'; id: PlayerId } | { kind: 'board' };

export type Phase =
  | { kind: 'night'; night: number; endsAt: number }
  | { kind: 'meeting'; day: number; endsAt: number | null }
  | { kind: 'vote'; day: number; endsAt: number }
  | { kind: 'ended' };

export interface View {
  phase: Phase;
  hostId: PlayerId;
  meetingSeconds: 60 | 180 | 300 | null;
  rolesInGame: { role: RoleId; count: number }[];
  players: {
    id: PlayerId; nickname: string; character: string; alive: boolean;
    revealed: RoleId | null; // P-8로 공개되면 'mafia', 기자가 공개하면 그 직업(N-7), 아니면 null. 둘 다면 나중 것
  }[]; // 입장 순서
  lastNight: {
    night: number; killed: PlayerId | null; blocker: 'success' | 'fail' | null;
    reporter: { target: PlayerId; role: RoleId } | null; mostSuspected: PlayerId[];
  } | null; // 아직 지난 밤이 없으면(낮 1) null. blocker는 봉술사가 없는 게임에서만 null
  lastVote: { day: number; executed: PlayerId | null } | null;
  me: {
    id: PlayerId; role: RoleId; team: Team; alive: boolean;
    nightSelection: PlayerId | null; voteSelection: PlayerId | null; // 각각 밤, 투표 단계에서만. 그 밖에는 null
    abilityAvailable: boolean; // 기자·메타몽이 이번 밤에 1회 능력을 쓸 수 있나. 밤이 아니거나 죽었으면 false
    mafia: { members: PlayerId[]; selections: Record<PlayerId, PlayerId | null> } | null;
    // 마피아 편일 때만. members는 본인과 죽은 사람을 포함한 마피아 편 전원, selections의 키는 members와 같다
    notes: PrivateNote[]; // 나에게만 온 결과, 오래된 것부터
  } | null; // 상황판은 null
  end: {
    winner: Team; roles: Record<PlayerId, RoleId>;
    deduction: Record<PlayerId, number>; mafiaKills: Record<PlayerId, number>;
    points: Record<PlayerId, number>; deductionKing: PlayerId[];
  } | null; // phase.kind === 'ended'일 때만. Record는 모든 플레이어를 키로 갖는다(0 포함). roles는 라운드가 끝난 시점의 직업
}

export type PrivateNote =
  | { kind: 'police'; night: number; target: PlayerId; isMafia: boolean }
  | { kind: 'detective'; night: number; target: PlayerId; selected: PlayerId | null }
  | { kind: 'undertaker'; day: number; target: PlayerId; role: RoleId }
  | { kind: 'mimic'; night: number; target: PlayerId; role: RoleId }
  | { kind: 'mimicked'; night: number } // 내 직업이 시민으로 바뀜
  | { kind: 'traitor_turned' };
```

### 10.4 메시지

| 방향 | 형식 |
|---|---|
| 접속 | `GET /api/rooms/mafia/ws` WebSocket. 출입증(E-2)으로 누구인지 정한다. 상황판은 `?as=board`. |
| 화면 → 서버 | `{"type":"join"}`, `{"type":"leave"}`, `{"type":"configure","optionalRoles":[…],"meetingSeconds":…}`(방장), `{"type":"start"}`(방장), `{"type":"action","action":{…}}` |
| 서버 → 화면 | `{"type":"lobby","lobby":LobbyView}`, `{"type":"view","view":View}`, `{"type":"rejected","reason":"…"}` |

- `action`의 `by`는 화면이 보내지 않는다. 서버가 접속한 회원으로 채운다. 화면이 보낸 `by`는 무시한다.
- 접속하면 바로 현재 `lobby`를 보낸다. 게임이 진행 중이거나 지난 라운드의 결과가 남아 있으면(W-7) 그 게임의 참가자와 상황판에는 현재 `view`도 보낸다. 다시 접속할 때도 같다.
- 대기실이 바뀔 때마다(참가, 나가기, 설정, 시작, 라운드 끝) 접속한 모두에게 `lobby`를 보낸다. 게임 상태가 바뀌면 접속한 참가자와 상황판 중 `viewFor` 결과가 바뀐 연결에만 새 결과를 보낸다. 남의 밤 선택이나 투표처럼 내 화면이 그대로인 변화는 보내지 않는다(행동한 시점이 드러난다).
- `LobbyView`는 `{ status: 'waiting' | 'playing'; hostId; players: {id, nickname, character}[]; optionalRoles; meetingSeconds }`다.
- 참가는 회원당 한 자리다. 같은 회원이 여러 기기로 접속해도 한 사람이다. 이미 참가한 회원이 다시 `join`해도 자리는 늘지 않고, 어느 기기에서 `leave`해도 자리가 빠진다. 그 회원의 연결은 모두 같은 `view`를 받는다(상황판 연결은 빼고).
- `configure`와 `start`는 대기 중에만 받는다. `configure`의 추가 직업은 5.2절의 ID에서 중복 없이 고른다. 추가 직업 수 제한(W-4)은 `start`에서 확인한다.
- 라운드가 끝나면 그 라운드의 참가자가 그대로 대기실에 남는다(W-7).
- 상황판 연결이 보낸 요청은 모두 거부한다.
- 거부는 보낸 연결에만 `rejected`로 알리고, 아무것도 바꾸지 않는다. 엔진이 거부한 `action`은 엔진의 `RejectReason`을 `reason`에 그대로 담는다. 그 밖의 거부(대기실 요청, 게임이 없을 때의 `action`, 상황판의 요청)는 `reason`이 자유다.
- 같은 방의 행동은 한 번에 하나씩 처리한다. 동시에 온 투표나 선택이 사라지지 않는다.

### 10.5 테스트 모드

환경 변수 `TEST_MODE=1`일 때만 아래 API가 있다. 그 밖에는 404다. `/api/test/profile`만 맞는 출입증이 있어야 하고, 나머지는 출입증 없이 부를 수 있다. 출입증은 테스트가 시험용 키로 직접 만든다.

| API | 내용 |
|---|---|
| `POST /api/test/reset` | 방, 프로필, 점수, 지정해 둔 무작위 결과를 모두 지운다. |
| `POST /api/test/profile` `{"nickname": string}` | 출입증의 회원이 프로필(E-3)을 마친 상태로 만든다. 닉네임은 받은 값, 캐릭터는 목록에서 아무것이나 정한다. 응답은 `{"id": PlayerId}`다. |
| `POST /api/test/clock` `{"advanceMs": n}` | 서버 시계를 n밀리초 앞당기고, 그 시각으로 `tick`을 처리한다. |
| `POST /api/test/dice` `{"roles"?: RoleId[], "traitor_trigger"?: PlayerId, "mafia_target"?: PlayerId[], "blocker"?: boolean[]}` | 다음 무작위 결과를 정한다. 준 kind만 새 값으로 바꾸고, 값은 앞에서부터 하나씩 쓴다. `roles`의 i번째는 입장 순서 i번째 사람의 직업이다. |

테스트 모드에서 서버는 테스트 시계와 지정한 무작위 결과로 엔진을 부른다. 테스트 시계는 `/api/test/clock`으로만 간다. 정하지 않았거나 다 쓴 무작위는 보통 때처럼 정한다.

### 10.6 data-testid

모양과 문구는 자유지만, 아래 요소에는 이 `data-testid`를 붙인다. 플레이어를 나타내는 요소에는 `data-player-id`를 같이 붙인다.

| 화면 | data-testid |
|---|---|
| 로그인 안내 | `entry-login`(`LOGIN_URL`로 가는 링크) |
| 프로필 | `profile-nickname`, `profile-character`(선택지마다, `data-character` 포함), `profile-save`, `profile-error`, `settings-open` |
| 게임 목록 | `game-card-mafia`, `game-card-rank`(순위마다, `data-rank`, `data-points`), `game-card-my-points`(`data-points`), `game-card-rulebook`, `game-card-enter`, `game-card-in-progress`, `rulebook` |
| 대기실 | `lobby-join`, `lobby-board`, `lobby-player`, `host-meeting`(선택지마다, `data-seconds`, 제한 없음은 `none`), `host-role`(직업마다, `data-role`), `host-start`, `notice-dead-silent` |
| 진행 | `phase`(`data-phase`), `timer`(`data-ends-at`), `my-role`(`data-role`), `roles-in-game`, `player`(`data-alive`), `night-target`, `use-ability`, `vote-target`, `vote-abstain`, `end-meeting` |
| 결과 | `night-report`(`data-killed`), `most-suspected`(사람마다), `vote-report`(`data-executed`), `private-note`(결과마다, `data-kind`), `end-report`(`data-winner`), `deduction-king`(사람마다) |

- **속성 값.** `data-phase`는 `Phase.kind`, `data-ends-at`은 `Phase.endsAt`(밀리초)이다. 회의 시간이 제한 없음이면 `timer`가 없다. `data-alive`는 `true` 또는 `false`, `data-points`는 누적 승점이다. `data-killed`와 `data-executed`는 플레이어 ID이고, 없으면 `none`이다. `data-kind`는 `PrivateNote.kind`, `data-winner`는 `Team`이다. `data-character`는 2장 캐릭터 목록의 ID다.
- **화면 이동.** 앱은 `/`에서 시작한다. `/`를 열면 맞는 출입증이 없을 때 로그인 안내, 프로필을 정하지 않은 회원은 프로필 화면, 그 밖에는 게임 목록을 본다. `entry-login`의 `href`는 `LOGIN_URL`로 시작한다. 새로 고침해도 같다. `settings-open`은 게임 목록에 있다. 프로필을 저장하면 게임 목록으로 가고, 저장이 거부되면(E-3) 그 화면에 남아 `profile-error`를 띄운다. `game-card-rulebook`은 룰북(`rulebook`)을 연다. 대기실과 진행 화면은 `game-card-enter`로 들어간다.
- **할 수 없는 행동.** 방장이 아닌 사람에게는 `host-meeting`, `host-role`, `host-start`, `end-meeting`을 두지 않거나 비활성으로 둔다. 죽은 사람과 상황판도 `night-target`, `use-ability`, `vote-target`, `vote-abstain`을 그렇게 둔다. 진행 중에 참가자가 아닌 사람에게는 `lobby-join`을 그렇게 둔다. `night-target`과 `vote-target`은 지금 고를 수 있는 대상(P-3, P-5)마다 하나씩 둔다.
- **보이는 때.** `night-report`와 `most-suspected`는 그 밤 다음 낮(회의, 투표) 동안, `vote-report`는 그 투표 다음 밤 동안 보인다. `end-report`와 `deduction-king`은 라운드가 끝난 뒤 다음 라운드가 시작될 때까지 보인다(W-7). `private-note`는 받은 본인에게만, 게임이 끝날 때까지 보인다. 상황판에는 `my-role`과 `private-note`가 없다.

### 10.7 명령

| 명령 | 내용 |
|---|---|
| `npm ci` | 의존성 설치. `package-lock.json`을 커밋한다. |
| `npm run check` | 타입 검사, 린트, 단위 테스트 |
| `npm run test:serve` | `TEST_MODE=1`로 `http://localhost:${PORT:-8787}`에 앱을 띄운다. 환경 변수로 `TEST_MODE=0`을 주면 테스트 모드 없이 띄운다. `AUTH_PUBLIC_KEY`와 `LOGIN_URL`은 환경 변수로 받는다. |

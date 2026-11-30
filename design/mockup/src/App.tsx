import { useEffect } from 'react'
import { fixtures, type FixtureId } from './fixtures'
import { DirectionContext, type Direction } from './lib/direction'
import { useParam } from './lib/url'
import { Components } from './catalog/Components'
import { Foundations } from './catalog/Foundations'
import { PreviewPage } from './preview/PreviewPage'
import { S1Login } from './screens/S1Login'
import { S2Home } from './screens/S2Home'
import { S3Deposits } from './screens/S3Deposits/S3Deposits'
import { S4Ledger } from './screens/S4Ledger'
import { S5Stats } from './screens/S5Stats'
import { S6Rules } from './screens/S6Rules'
import { S7Admin } from './screens/S7Admin'
import { S8Share } from './screens/S8Share'
import { S9Capture } from './screens/S9Capture'
import { ADMIN_STATES, AdminStateScreen, GROUP_STATES, GroupStateScreen, NotFound, type AdminState, type GroupState } from './screens/States'
import type { Tab } from './components/AppShell'

/**
 * 주소 예: ?dir=a&screen=deposits&view=members&me=m01
 * - dir: c(확정안, 기본) | a(친근) | b(전문가) — a·b 는 비교용
 * - screen: preview(기본) | foundations(기초) | components(컴포넌트) | login | home | deposits | ledger | stats | rules | admin | share | capture
 * - 그룹 화면(home·deposits·ledger·stats·rules): state=loading|error|offline|forbidden|nodata. 없는 screen 이름은 404 화면
 * - 엑셀: excel=fail 이면 만들기 실패
 * - login: state=wrong|blocked|checking|expired|neterror / ledger: month=YYYY-MM|all, cat=분류, seq=순번 / stats: period=this|last|all|custom, from·to / rules: state=empty
 * - admin(관리자 대시보드) / share: group=<id>, device=phone|pc (공유 미리보기). 관리자가 모임 장부로 들어가면 admin=1
 * - share: month=<직전 달> 이면 직전 달 보내기 (예: month=2026-10, 시안 30번)
 * - admin·share: state=loading|error|offline|forbidden, admin 은 state=empty (모임 0곳). share 는 capture=none|slow|fail, done=fail|conflict|expired|forbidden, share=cancel|fail
 * - deposits: member=<id> (통계 T6 → 회원별 보기에서 그 회원 표시), month=YYYY-MM (통계 T5 → 표에서 그 달 행에 골드 선)
 * - fixture: base(기본) | stress(긴 이름·큰 금액) | example(규격 예시 그대로). 캡처 화면의 기본은 11/30 정산 데이터
 */
export function App() {
  const [dirParam] = useParam('dir', 'c')
  const [screen] = useParam('screen', 'preview')
  const [fixtureParam] = useParam('fixture', 'base')
  const [stateParam] = useParam('state', '')
  const chosen: FixtureId = fixtureParam in fixtures ? (fixtureParam as FixtureId) : 'base'
  const fx = fixtures[chosen]
  const dir: Direction = dirParam === 'a' || dirParam === 'b' ? dirParam : 'c'

  useEffect(() => {
    document.documentElement.dataset.direction = dir
  }, [dir])

  // 그룹 화면의 화면 전체 상태 (불러오는 중·실패·권한 없음·장부 없음)
  const groupTabs: Tab[] = ['home', 'deposits', 'ledger', 'stats', 'rules']
  const groupState = GROUP_STATES.find((st) => st === stateParam) as GroupState | undefined

  const adminState = ADMIN_STATES.find((st) => st === stateParam) as AdminState | undefined

  let page
  if (groupState && groupTabs.includes(screen as Tab)) page = <GroupStateScreen tab={screen as Tab} state={groupState} />
  else if (adminState && (screen === 'admin' || screen === 'share')) page = <AdminStateScreen screen={screen} state={adminState} />
  else switch (screen) {
    case 'home':
      page = <S2Home data={fx} />
      break
    case 'deposits':
      page = <S3Deposits data={fx} />
      break
    case 'login':
      page = <S1Login />
      break
    case 'ledger':
      page = <S4Ledger data={fx} />
      break
    case 'rules':
      page = <S6Rules data={fx} />
      break
    case 'admin':
      page = <S7Admin />
      break
    case 'share':
      page = <S8Share />
      break
    case 'stats':
      page = <S5Stats data={fx} />
      break
    case 'foundations':
      page = <Foundations />
      break
    case 'components':
      page = <Components />
      break
    case 'capture':
      page = <S9Capture data={chosen === 'base' ? fixtures.capture : fx} />
      break
    case 'preview':
      page = <PreviewPage />
      break
    default:
      page = <NotFound />
  }
  return <DirectionContext.Provider value={dir}>{page}</DirectionContext.Provider>
}

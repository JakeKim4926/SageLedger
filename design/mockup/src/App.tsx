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
import { S9Capture } from './screens/S9Capture'

/**
 * 주소 예: ?dir=a&screen=deposits&view=members&me=m01
 * - dir: c(확정안, 기본) | a(친근) | b(전문가) — a·b 는 비교용
 * - screen: preview(기본) | foundations(기초) | components(컴포넌트) | login | home | deposits | ledger | stats | rules | capture
 * - login: state=wrong|blocked|checking / ledger: month=YYYY-MM|all, cat=분류, seq=순번 / stats: period=this|last|all|custom, from·to / rules: state=empty
 * - deposits: member=<id> (통계 T6 에서 온 회원을 회원별 보기에서 표시)
 * - fixture: base(기본) | stress(긴 이름·큰 금액) | example(규격 예시 그대로). 캡처 화면의 기본은 11/30 정산 데이터
 */
export function App() {
  const [dirParam] = useParam('dir', 'c')
  const [screen] = useParam('screen', 'preview')
  const [fixtureParam] = useParam('fixture', 'base')
  const chosen: FixtureId = fixtureParam in fixtures ? (fixtureParam as FixtureId) : 'base'
  const fx = fixtures[chosen]
  const dir: Direction = dirParam === 'a' || dirParam === 'b' ? dirParam : 'c'

  useEffect(() => {
    document.documentElement.dataset.direction = dir
  }, [dir])

  let page
  switch (screen) {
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
    default:
      page = <PreviewPage />
  }
  return <DirectionContext.Provider value={dir}>{page}</DirectionContext.Provider>
}

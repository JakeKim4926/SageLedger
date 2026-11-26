import { useEffect } from 'react'
import { base } from './fixtures/base'
import { capture1130 } from './fixtures/capture-1130'
import { stress, stressCapture } from './fixtures/stress'
import { DirectionContext, type Direction } from './lib/direction'
import { useParam } from './lib/url'
import { PreviewPage } from './preview/PreviewPage'
import { Later } from './screens/Later'
import { S2Home } from './screens/S2Home'
import { S3Deposits } from './screens/S3Deposits/S3Deposits'
import { S9Capture } from './screens/S9Capture'

/**
 * 주소 예: ?dir=a&screen=deposits&view=members&me=m01
 * - dir: c(확정안, 기본) | a(친근) | b(전문가) — a·b 는 비교용
 * - screen: preview(기본) | home | deposits | ledger | stats | rules | capture
 * - fixture: stress 이면 긴 모임 이름·큰 금액 검수용 데이터
 */
export function App() {
  const [dirParam] = useParam('dir', 'c')
  const [screen] = useParam('screen', 'preview')
  const [fixtureParam] = useParam('fixture', 'base')
  const isStress = fixtureParam === 'stress'
  const fx = isStress ? stress : base
  const dir: Direction = dirParam === 'a' || dirParam === 'b' ? dirParam : 'c'

  useEffect(() => {
    document.documentElement.dataset.direction = dir
  }, [dir])

  let page
  switch (screen) {
    case 'home':
      page = <S2Home fixture={fx} />
      break
    case 'deposits':
      page = <S3Deposits fixture={fx} />
      break
    case 'ledger':
    case 'stats':
    case 'rules':
      page = <Later fixture={fx} tab={screen} />
      break
    case 'capture':
      page = <S9Capture fixture={isStress ? stressCapture : capture1130} />
      break
    default:
      page = <PreviewPage />
  }
  return <DirectionContext.Provider value={dir}>{page}</DirectionContext.Provider>
}

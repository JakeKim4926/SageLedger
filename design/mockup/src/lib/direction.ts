import { createContext, useContext, useEffect, useState } from 'react'
import { copy, type Copy } from '../copy'

/** a: 친근, b: 전문가, c: 확정안(B의 표 밀도 + A의 둥근 모서리·문장형 문구, Pretendard) */
export type Direction = 'a' | 'b' | 'c'

export const DirectionContext = createContext<Direction>('c')

export function useDirection(): Direction {
  return useContext(DirectionContext)
}

/** 토큰으로 표현할 수 없는 구조 차이. 컴포넌트는 방향 이름 대신 이 값을 봐요. */
export interface Traits {
  /** 영역을 둥근 테두리 카드로 묶음 (false면 위 구분선 + 작은 라벨) */
  cards: boolean
  /** 선택 표시: 차콜 알약 (false면 차콜 밑줄) */
  pill: boolean
  /** 입금 표의 열 사이 가는 선 */
  colLines: boolean
  /** 총계 행 위 이중선 */
  doubleTotal: boolean
  logo: 'leaf' | 'ledger'
  /** S9 요약 숫자 굵기 */
  numWeight: string
}

const TRAITS: Record<Direction, Traits> = {
  a: { cards: true, pill: true, colLines: false, doubleTotal: false, logo: 'leaf', numWeight: 'font-extrabold' },
  b: { cards: false, pill: false, colLines: true, doubleTotal: true, logo: 'ledger', numWeight: 'font-semibold' },
  c: { cards: true, pill: true, colLines: true, doubleTotal: true, logo: 'leaf', numWeight: 'font-bold' },
}

export function useTraits(): Traits {
  return TRAITS[useDirection()]
}

export function useCopy(): Copy {
  return copy[useDirection()]
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** 하단 탭 ↔ 상단 메뉴, 바텀 시트 ↔ 드롭다운 전환 기준 (04-tokens.md) */
export function useIsDesktop(): boolean {
  return useMediaQuery('(min-width: 64rem)')
}

export function useCanHover(): boolean {
  return useMediaQuery('(hover: hover) and (pointer: fine)')
}

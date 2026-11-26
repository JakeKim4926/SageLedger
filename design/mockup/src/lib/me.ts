import { useCallback, useState } from 'react'

/** "내 이름" 선택은 이 기기에만 기억 (W4). URL 의 me=none|<id> 가 있으면 그 값이 우선 (프리뷰 재현용) */
export function useMe(groupId: string): [string | null, (id: string | null) => void] {
  const key = `sageledger.me.${groupId}`
  const [me, setMeState] = useState<string | null>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('me')
    if (fromUrl !== null) return fromUrl === 'none' ? null : fromUrl
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  })
  const setMe = useCallback(
    (id: string | null) => {
      setMeState(id)
      try {
        if (id === null) window.localStorage.removeItem(key)
        else window.localStorage.setItem(key, id)
      } catch {
        /* 저장소를 못 쓰는 환경이면 이번 방문 동안만 기억 */
      }
    },
    [key],
  )
  return [me, setMe]
}

/**
 * 바텀 시트·대화 상자가 열렸을 때 뒤 화면 스크롤 막기.
 * iOS Safari 는 body { overflow: hidden } 만으로는 뒤가 같이 스크롤돼서,
 * body 를 현재 위치에 고정(position: fixed)했다가 닫을 때 원래 위치로 되돌려요.
 * 여러 개가 겹쳐 열려도 마지막 것이 닫힐 때만 풀려요.
 */
let locks = 0
let savedY = 0

export function lockScroll(): () => void {
  const body = document.body
  if (locks === 0) {
    savedY = window.scrollY
    body.style.position = 'fixed'
    body.style.top = `-${savedY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.overflow = 'hidden'
  }
  locks++
  return () => {
    locks = Math.max(0, locks - 1)
    if (locks > 0) return
    body.style.position = ''
    body.style.top = ''
    body.style.left = ''
    body.style.right = ''
    body.style.overflow = ''
    window.scrollTo(0, savedY)
  }
}

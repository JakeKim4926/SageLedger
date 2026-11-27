// 바텀 시트·대화 상자가 열렸을 때 뒤 화면 스크롤 막기 (design/mockup/src/lib/scrollLock.ts).
// iOS Safari 는 body overflow: hidden 만으로는 뒤가 같이 스크롤돼서 body 를 그 자리에 고정했다가 되돌린다.
// 여러 개가 겹쳐 열려도 마지막 것이 닫힐 때만 풀린다.

let locks = 0;
let savedY = 0;

export function lockScroll(): () => void {
  const body = document.body;
  if (locks === 0) {
    savedY = window.scrollY;
    Object.assign(body.style, { position: "fixed", top: `-${savedY}px`, left: "0", right: "0", overflow: "hidden" });
  }
  locks++;
  return () => {
    locks = Math.max(0, locks - 1);
    if (locks > 0) return;
    Object.assign(body.style, { position: "", top: "", left: "", right: "", overflow: "" });
    window.scrollTo(0, savedY);
  };
}

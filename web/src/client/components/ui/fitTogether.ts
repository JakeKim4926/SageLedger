/**
 * 묶음 안의 요소가 칸을 넘으면 step px 씩 줄이고, 묶음 전체를 가장 작은 크기로 맞춘다 (S9 캡처: 잘린 숫자 없이 찍히도록).
 * design/mockup/src/screens/S9Capture.tsx 그대로. 글꼴을 다 불러온 뒤에 불러야 폭이 맞다.
 */
export function fitTogether(els: HTMLElement[], minPx: number, step: number): void {
  if (!els.length) return;
  let min = Infinity;
  for (const el of els) {
    el.style.fontSize = "";
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && size > minPx) {
      size -= step;
      el.style.fontSize = `${size}px`;
    }
    min = Math.min(min, size);
  }
  for (const el of els) el.style.fontSize = `${min}px`;
}

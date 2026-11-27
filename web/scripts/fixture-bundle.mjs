// 개발용 가짜 묶음 읽기 (dev-seed.mjs, qa.mjs). 디자인 시안 fixture 는 아직 규격 1이라 2로 올려 읽는다.
// 규격 2: summary.unpaid[].months 가 개수 → 미납 달 목록 (contracts/bundle.schema.json).
// 시안 fixture 가 규격 2로 바뀌면 이 변환은 지운다. 실제 데이터에는 쓰지 않는다 (PC 가 규격 2로 만든다).

import { readFileSync } from "node:fs";

const isMember = (m, ym) => (!m.joined || ym >= m.joined) && (!m.left || ym < m.left);

/** 규격 1 묶음 → 2. 개수를 그 회원의 정산 달까지 빈 달로 바꾸고, 개수가 맞는지 확인한다 */
export function upgradeBundle(b) {
  if (b.schema_version !== 1) return b;
  const summary = b.summary && {
    ...b.summary,
    unpaid: b.summary.unpaid.map((u) => {
      const m = b.members.find((x) => x.id === u.member_id);
      const months = [];
      for (let [y, mo] = b.dues.months.first.split("-").map(Number); ; mo === 12 ? (y++, (mo = 1)) : mo++) {
        const ym = `${y}-${String(mo).padStart(2, "0")}`;
        if (ym > b.summary.month) break;
        if (isMember(m, ym) && !b.dues.deposits[m.id]?.[ym]) months.push(ym);
      }
      if (months.length !== u.months) throw new Error(`${u.member_id}: 미납 ${u.months}개월인데 빈 달 ${months.length}개`);
      return { ...u, months };
    }),
  };
  return { ...b, schema_version: 2, summary };
}

export const readBundle = (path) => upgradeBundle(JSON.parse(readFileSync(path, "utf8")));

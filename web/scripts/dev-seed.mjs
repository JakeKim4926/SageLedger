// 로컬 개발 서버에 가짜 그룹을 올린다: 그룹 비밀번호 등록 + 묶음 업로드 (PC 업로드 API 그대로).
// 아바타(has_avatar 회원)와 공유 캡처는 자리용 그림(앱 아이콘)을 올린다.
//   npm run dev            (다른 창에서 띄워 둔 상태)
//   npm run dev:seed [주소]  기본 http://localhost:5173

import { readFileSync } from "node:fs";
import { DEV } from "./dev-constants.mjs";
import { readBundle } from "./fixture-bundle.mjs";

const base = process.argv[2] ?? DEV.baseUrl;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error("로컬 주소(localhost)에만 올려요.");
  process.exit(1);
}
const auth = { Authorization: `Bearer ${DEV.uploadToken}` };
const json = { ...auth, "Content-Type": "application/json" };
const png = { ...auth, "Content-Type": "image/png" };
const avatarImg = readFileSync("public/icon-192.png");
const captureImg = readFileSync("public/icon-512.png");

for (const [id, { password, bundle }] of Object.entries(DEV.groups)) {
  const text = JSON.stringify(readBundle(bundle));
  const results = [
    await fetch(`${base}/api/pc/groups/${id}/password`, { method: "PUT", headers: json, body: JSON.stringify({ password }) }),
    await fetch(`${base}/api/pc/groups/${id}/capture`, { method: "PUT", headers: png, body: captureImg }), // 묶음보다 먼저 (spec 2.3)
    await fetch(`${base}/api/pc/groups/${id}`, { method: "PUT", headers: json, body: text }),
  ];
  for (const m of JSON.parse(text).members.filter((m) => m.has_avatar)) {
    results.push(await fetch(`${base}/api/pc/groups/${id}/avatars/${m.id}`, { method: "PUT", headers: png, body: avatarImg }));
  }
  const bad = results.filter((r) => !r.ok);
  console.log(`${id}: 요청 ${results.length}개, 실패 ${bad.length}개${bad.length ? ` (${bad.map((r) => r.status).join(", ")})` : ""}`);
  if (bad.length) process.exitCode = 1;
}

// KV 접근 (docs/spec.md 2.4). 키 이름은 여기에만 둔다.

import type { Bundle, YearMonth } from "../../shared/contract";

/** KV group:<id>:share 에 남기는 공유 완료 표시. */
export interface ShareRecord {
  month: YearMonth;
  exported_at: string | null; // 완료 당시 묶음의 내보내기 시각. 다시 반영하면 달라져서 "전송 가능"으로 돌아간다.
  done_at: string; // ISO (UTC)
}

/** KV group:<id>:prev — 묶음의 요약 달이 바뀔 때 옮겨 둔 옛 요약 (직전 달 다시 보내기, docs/spec.md 4.4). */
export interface PrevRecord {
  month: YearMonth;
  text: string;
  exported_at: string | null;
  trusted: boolean; // 반영 기록 없이 PC 가 달을 지정해 만든 요약 (엑셀 이전 장부)
  done_at: string | null;
}

const bundleKey = (g: string) => `group:${g}`;
const captureKey = (g: string) => `group:${g}:capture`;
const stagedCaptureKey = (g: string) => `group:${g}:capture:replaced`; // 캡처 업로드가 덮어쓴 옛 캡처 (묶음 업로드 때 정리)
const avatarKey = (g: string, m: string) => `group:${g}:avatar:${m}`;
const shareKey = (g: string) => `group:${g}:share`;
const prevKey = (g: string) => `group:${g}:prev`;
const prevCaptureKey = (g: string) => `group:${g}:prev:capture`;
const AUTH_KEY = "auth:groups";
// 게임 회원은 해시로 바로 찾는다 (로그인마다 전원을 읽지 않고, 여러 명을 잇달아 등록해도 같은 키를 다시 쓰지 않는다).
const playerByHashKey = (hashHex: string) => `auth:game:hash:${hashHex}`;
const playerHashKey = (id: string) => `auth:game:player:${id}`;

export interface Blob {
  body: ArrayBuffer;
  contentType: string;
}

export const ledgerStore = {
  async bundleText(kv: KVNamespace, g: string): Promise<string | null> {
    return kv.get(bundleKey(g));
  },
  async bundle(kv: KVNamespace, g: string): Promise<Bundle | null> {
    return kv.get<Bundle>(bundleKey(g), "json");
  },
  async putBundle(kv: KVNamespace, g: string, text: string): Promise<void> {
    await kv.put(bundleKey(g), text);
  },

  async capture(kv: KVNamespace, g: string): Promise<Blob | null> {
    return getBlob(kv, captureKey(g));
  },
  async putCapture(kv: KVNamespace, g: string, blob: Blob): Promise<void> {
    await putBlob(kv, captureKey(g), blob);
  },

  /** 덮어쓴 옛 캡처와 그 캡처가 속한 요약 달. */
  async stagedCapture(kv: KVNamespace, g: string): Promise<(Blob & { month: YearMonth }) | null> {
    const { value, metadata } = await kv.getWithMetadata<{ contentType: string; month: YearMonth }>(
      stagedCaptureKey(g), "arrayBuffer");
    return value && metadata ? { body: value, contentType: metadata.contentType, month: metadata.month } : null;
  },
  async putStagedCapture(kv: KVNamespace, g: string, blob: Blob, month: YearMonth): Promise<void> {
    await kv.put(stagedCaptureKey(g), blob.body, { metadata: { contentType: blob.contentType, month } });
  },
  async deleteStagedCapture(kv: KVNamespace, g: string): Promise<void> {
    await kv.delete(stagedCaptureKey(g));
  },

  async prev(kv: KVNamespace, g: string): Promise<PrevRecord | null> {
    return kv.get<PrevRecord>(prevKey(g), "json");
  },
  async putPrev(kv: KVNamespace, g: string, record: PrevRecord): Promise<void> {
    await kv.put(prevKey(g), JSON.stringify(record));
  },
  async prevCapture(kv: KVNamespace, g: string): Promise<Blob | null> {
    return getBlob(kv, prevCaptureKey(g));
  },
  async putPrevCapture(kv: KVNamespace, g: string, blob: Blob | null): Promise<void> {
    if (blob) await putBlob(kv, prevCaptureKey(g), blob);
    else await kv.delete(prevCaptureKey(g));
  },

  async avatar(kv: KVNamespace, g: string, m: string): Promise<Blob | null> {
    return getBlob(kv, avatarKey(g, m));
  },
  async putAvatar(kv: KVNamespace, g: string, m: string, blob: Blob): Promise<void> {
    await putBlob(kv, avatarKey(g, m), blob);
  },

  async share(kv: KVNamespace, g: string): Promise<ShareRecord | null> {
    return kv.get<ShareRecord>(shareKey(g), "json");
  },
  async putShare(kv: KVNamespace, g: string, record: ShareRecord): Promise<void> {
    await kv.put(shareKey(g), JSON.stringify(record));
  },

  /** 그룹 ID -> 보기용 비밀번호 해시(hex). */
  async groupHashes(kv: KVNamespace): Promise<Record<string, string>> {
    return (await kv.get<Record<string, string>>(AUTH_KEY, "json")) ?? {};
  },
  async putGroupHash(kv: KVNamespace, g: string, hashHex: string): Promise<void> {
    const all = await ledgerStore.groupHashes(kv);
    all[g] = hashHex;
    await kv.put(AUTH_KEY, JSON.stringify(all));
  },

  /** 개인 비밀번호 해시(hex)의 주인인 게임 회원 ID. 그 회원의 지금 해시와 같을 때만 (저장이 중간에 끊겨 남은 옛 해시는 무효). */
  async playerByHash(kv: KVNamespace, hashHex: string): Promise<string | null> {
    const id = await kv.get(playerByHashKey(hashHex));
    return id && (await kv.get(playerHashKey(id))) === hashHex ? id : null;
  },
  async putPlayer(kv: KVNamespace, id: string, hashHex: string): Promise<void> {
    const old = await kv.get(playerHashKey(id));
    await kv.put(playerByHashKey(hashHex), id);
    await kv.put(playerHashKey(id), hashHex);
    if (old && old !== hashHex) await kv.delete(playerByHashKey(old));
  },
  async deletePlayer(kv: KVNamespace, id: string): Promise<void> {
    const old = await kv.get(playerHashKey(id));
    if (old) await kv.delete(playerByHashKey(old));
    await kv.delete(playerHashKey(id));
  },
};

async function getBlob(kv: KVNamespace, key: string): Promise<Blob | null> {
  const { value, metadata } = await kv.getWithMetadata<{ contentType: string }>(key, "arrayBuffer");
  return value ? { body: value, contentType: metadata?.contentType ?? "application/octet-stream" } : null;
}

async function putBlob(kv: KVNamespace, key: string, blob: Blob): Promise<void> {
  await kv.put(key, blob.body, { metadata: { contentType: blob.contentType } });
}

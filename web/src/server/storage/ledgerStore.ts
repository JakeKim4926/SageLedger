// KV 접근 (docs/spec.md 2.4). 키 이름은 여기에만 둔다.

import type { Bundle, YearMonth } from "../../shared/contract";

/** KV group:<id>:share 에 남기는 공유 완료 표시. */
export interface ShareRecord {
  month: YearMonth;
  exported_at: string | null; // 완료 당시 묶음의 내보내기 시각. 다시 반영하면 달라져서 "전송 가능"으로 돌아간다.
  done_at: string; // ISO (UTC)
}

const bundleKey = (g: string) => `group:${g}`;
const captureKey = (g: string) => `group:${g}:capture`;
const avatarKey = (g: string, m: string) => `group:${g}:avatar:${m}`;
const shareKey = (g: string) => `group:${g}:share`;
const AUTH_KEY = "auth:groups";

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
};

async function getBlob(kv: KVNamespace, key: string): Promise<Blob | null> {
  const { value, metadata } = await kv.getWithMetadata<{ contentType: string }>(key, "arrayBuffer");
  return value ? { body: value, contentType: metadata?.contentType ?? "application/octet-stream" } : null;
}

async function putBlob(kv: KVNamespace, key: string, blob: Blob): Promise<void> {
  await kv.put(key, blob.body, { metadata: { contentType: blob.contentType } });
}

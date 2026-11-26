// PC 업로드 검증 (docs/spec.md 2.3). 규격 전체 검증은 PC 가 올리기 전에 한다. 여기서는 버전·크기·그룹만.

import { SCHEMA_VERSION } from "../../shared/contract";
import type { Blob } from "../storage/ledgerStore";

export const MAX_BUNDLE_BYTES = 5 * 1024 * 1024;
export const MAX_CAPTURE_BYTES = 5 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function checkBundle(text: string, groupId: string): { ok: true; text: string } | { ok: false; error: string } {
  if (new TextEncoder().encode(text).byteLength > MAX_BUNDLE_BYTES) return { ok: false, error: "bundle too large" };
  let b: unknown;
  try {
    b = JSON.parse(text);
  } catch {
    return { ok: false, error: "not json" };
  }
  if (typeof b !== "object" || b === null || Array.isArray(b)) return { ok: false, error: "not an object" };
  const bundle = b as { schema_version?: unknown; group?: { id?: unknown } };
  if (bundle.schema_version !== SCHEMA_VERSION) return { ok: false, error: "unsupported schema_version" };
  if (bundle.group?.id !== groupId) return { ok: false, error: "group id mismatch" };
  return { ok: true, text };
}

export async function readImage(req: Request, maxBytes: number): Promise<Blob | { error: string }> {
  const contentType = (req.headers.get("Content-Type") ?? "").split(";")[0]!.trim();
  if (!IMAGE_TYPES.has(contentType)) return { error: "unsupported image type" };
  if (Number(req.headers.get("Content-Length") ?? 0) > maxBytes) return { error: "image too large" };
  const body = await req.arrayBuffer();
  if (body.byteLength === 0) return { error: "empty" };
  if (body.byteLength > maxBytes) return { error: "image too large" };
  return { body, contentType };
}

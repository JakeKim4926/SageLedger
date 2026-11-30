// 관리자 대시보드 (docs/spec.md 4.3 A1). 그룹 수가 적어 그룹별 묶음을 그대로 읽어 만든다.

import type { Env } from "../env";
import { ledgerStore } from "../storage/ledgerStore";
import type { DashboardRow } from "../../shared/api";
import { share } from "./ledger";

export async function dashboard(env: Env, now: Date): Promise<DashboardRow[]> {
  const ids = Object.keys(await ledgerStore.groupHashes(env.LEDGER)).sort();
  return Promise.all(
    ids.map(async (id) => {
      const { bundle, share: s, prev } = await share.row(env, id, now);
      const last = bundle?.cashbook.at(-1);
      return {
        id,
        name: bundle?.group.name ?? null,
        last_import: bundle?.last_import
          ? { exported_at: bundle.last_import.exported_at, last_tx: bundle.last_import.last_tx }
          : null,
        balance: last ? last.balance : null,
        unpaid_members: bundle?.unpaid.length ?? 0,
        review_count: bundle?.review_count ?? 0,
        share: s,
        prev,
      };
    }),
  );
}

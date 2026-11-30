// 웹 업로드 묶음 타입. 기준: contracts/bundle.schema.json (바꿀 때는 contract-change 스킬).
// test/contract.test.ts 가 contracts/examples/bundle.example.json 을 이 타입에 대입해 tsc 로 대조한다.

export const SCHEMA_VERSION = 3;

export type YearMonth = string; // "YYYY-MM"

export interface Bundle {
  schema_version: number;
  generated_at: string;
  group: { id: string; name: string };
  members: BundleMember[];
  dues: {
    months: { first: YearMonth; last: YearMonth };
    /** timing: 납부 시점 (PC 판정) "on_time"(정상)·"early"(선납)·"late"(지연), 입금일이 없으면 null */
    deposits: Record<string, Record<YearMonth, { date: string | null; amount: number | null; timing: string | null }>>;
  };
  cashbook: CashbookRow[];
  unpaid: { member_id: string; name: string; months: YearMonth[] }[];
  summary: MonthSummary | null;
  stats: {
    monthly: MonthlyStat[];
    members: { member_id: string; paid_months: number; total_paid: number; unpaid_months: number }[];
  };
  rules: string;
  review_count: number;
  last_import: { exported_at: string | null; last_tx: string; bank_balance: number | null } | null;
}

export interface BundleMember {
  id: string;
  name: string;
  joined: YearMonth | null;
  left: YearMonth | null;
  dues: { from: YearMonth; amount: number }[];
  has_avatar: boolean;
}

export interface CashbookRow {
  seq: number | string | null;
  date: string | null;
  kind: string | null;
  category: string | null;
  detail: string | null;
  amount: number | null;
  balance: number;
}

export interface MonthSummary {
  month: YearMonth;
  income: number;
  expense: number;
  balance: number;
  unpaid: { member_id: string; name: string; months: YearMonth[] }[]; // 대상 월까지 포함한 미납 달 (4.4)
  exported_at: string | null;
  text: string;
}

export interface MonthlyStat {
  month: YearMonth;
  income: number;
  expense: number;
  dues_income: number;
  interest: number;
  expense_by_category: Partial<Record<string, number>>; // 그 달에 쓴 분류만 있다
  balance_end: number;
  members_due: number;
  members_paid: number;
}

// 그룹·회원 ID 형식 (contracts/bundle.schema.json $defs/id 와 같다). KV 키에 들어간다.
export const GROUP_ID = /^[a-z0-9][a-z0-9_-]{0,31}$/;
export const MEMBER_ID = GROUP_ID;

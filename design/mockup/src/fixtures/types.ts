/**
 * 웹 업로드 묶음 (contracts/bundle.schema.json, schema_version 3) 의 TypeScript 모양.
 * PC가 계산해서 올리고, 웹은 그리기만 해요 (spec 2.3).
 * 규격이 바뀌면 이 파일과 fixtures/bundles/*.json 을 같이 고쳐요.
 */
export type YM = string // 'YYYY-MM'

export interface DuesPoint {
  /** 이 달부터 */
  from: YM
  amount: number
}

export interface Member {
  id: string
  name: string
  joined: YM | null
  /** 탈퇴월 (이 달부터 회원 아님) */
  left: YM | null
  /** 월회비가 바뀌는 지점. 그 달 회비 = from 이 그 달 이하인 마지막 항목 */
  dues: DuesPoint[]
  /** 사진은 /api/groups/:id/avatars/:memberId 로 따로 받음 */
  has_avatar: boolean
}

export interface Deposit {
  /** 입금일 YYYY-MM-DD */
  date: string | null
  amount: number | null
  /** 납부 시점 (PC 판정): 입금일의 달 = 칸의 달이면 on_time(정상), 앞이면 early(선납), 뒤면 late(지연). 입금일이 없으면 null */
  timing: 'on_time' | 'early' | 'late' | null
}

export interface CashRow {
  seq: number | string | null
  date: string | null
  /** 수입 / 지출 */
  kind: string | null
  category: string | null
  detail: string | null
  amount: number | null
  /** 그 행 직후 잔액 (PC 계산) */
  balance: number
}

export interface UnpaidMember {
  member_id: string
  name: string
  /** 기준일이 속한 달 전까지의 미납 달 (이번 달은 '대기') */
  months: YM[]
}

export interface Summary {
  month: YM
  income: number
  expense: number
  balance: number
  /** 대상 월까지 포함한 미납 달 목록 (규격 2. S9 캡처 표가 이 달들을 미납 칸으로 그려요) */
  unpaid: { member_id: string; name: string; months: YM[] }[]
  exported_at: string | null
  text: string
}

export interface MonthlyStat {
  month: YM
  income: number
  expense: number
  dues_income: number
  interest: number
  expense_by_category: Record<string, number>
  balance_end: number
  members_due: number
  members_paid: number
}

export interface Bundle {
  schema_version: 3
  generated_at: string
  group: { id: string; name: string }
  members: Member[]
  dues: {
    months: { first: YM; last: YM }
    /** 회원ID -> { 'YYYY-MM'(회비가 충당하는 달): 입금 } */
    deposits: Record<string, Record<YM, Deposit>>
  }
  cashbook: CashRow[]
  unpaid: UnpaidMember[]
  summary: Summary | null
  stats: {
    monthly: MonthlyStat[]
    members: { member_id: string; paid_months: number; total_paid: number; unpaid_months: number }[]
  }
  /** 회칙·공지 마크다운 */
  rules: string
  /** 마지막 반영에서 사람이 봐야 하는 항목 수 (관리자 대시보드) */
  review_count: number
  last_import: { exported_at: string | null; last_tx: string; bank_balance: number | null } | null
}

/** 시안 전용: 묶음 + 보는 날짜 + 사진 자리 (기준일 = generated_at, 사진은 실제로는 API) */
export interface MockData {
  id: string
  bundle: Bundle
  /** 기준일 YYYY-MM-DD = generated_at 의 날짜 (spec 4.2: "이번 달"은 브라우저 시각이 아니라 묶음 기준) */
  today: string
  avatars: Record<string, string>
}

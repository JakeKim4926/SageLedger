/** spec.md 2.2 ledger.json 에서 화면에 필요한 부분만 (시안용) */
export interface Member {
  id: string
  name: string
  /** 가입월 YYYY-MM. 이전 달은 "–" */
  joined: string
  /** 탈퇴월. 이 달부터 "–" */
  left: string | null
  /** 월회비 (시안에서는 상태 이력 대신 고정값) */
  fee: number
  /** 사진 주소. 없으면 이름 첫 글자 */
  avatar: string | null
}

/** 키 = 회비가 충당하는 달. amount 0 은 몰아서 낸 입금이 채운 달 */
export interface Deposit {
  date: string
  amount: number
}

export interface CashEntry {
  seq: number
  date: string
  kind: '수입' | '지출'
  category: string
  detail: string
  amount: number
}

export interface LedgerFixture {
  group: { id: string; name: string }
  /** 기준일 */
  today: string
  /** 마지막 반영일 */
  reflectedAt: string
  /** 미납 판정에 기준일이 속한 달을 포함할지 (월말 정산 캡처는 포함) */
  currentMonthIsDue: boolean
  members: Member[]
  deposits: Record<string, Record<string, Deposit>>
  cashbook: { opening: number; entries: CashEntry[] }
  rules: { preview: string; updatedAt: string }
}

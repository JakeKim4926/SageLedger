/**
 * 문구 — A(문장형)와 B(라벨형)의 차이를 여기서 관리해요.
 * 두 방향 모두 "~해요" 말투.
 */
export interface Copy {
  nav: { home: string; deposits: string; ledger: string; stats: string; rules: string }
  reflected: (md: string) => string
  excel: string
  logout: string
  menu: string
  balance: string
  income: string
  expense: string
  thisMonth: (month: string) => string
  unpaidTitle: (n: number) => string
  unpaidNoneTitle: string
  unpaidNoneBody: string
  unpaidMore: string
  progressTitle: string
  progressText: (paid: number, total: number) => string
  recentTitle: string
  seeAll: string
  rulesTitle: string
  rulesMore: string
  depositsTitle: string
  year: string
  view: string
  tableView: string
  memberView: string
  pickMe: string
  mePrefix: string
  meBadge: string
  sheetTitle: string
  sheetHint: string
  clearMe: string
  close: string
  total: string
  grandTotal: string
  month: string
  paidSum: (won: string) => string
  unpaidMonths: (n: number) => string
  legend: { unpaid: string; na: string; diff: string; waiting: string; me: string; paid: string; paidMark: string }
  cell: { unpaid: string; waiting: string }
  memberViewHint: string
  currentBadge: string
  laterTitle: string
  laterBody: string
  field: { show: string; hide: string }
  share: { lockedUntil: (m: string) => string; needsImport: (m: string) => string; ready: (m: string) => string; done: (at: string) => string; resend: string }
  admin: string
  login: {
    lead: string
    label: string
    submit: string
    checking: string
    wrong: string
    blockedTitle: string
    blockedBody: (left: string) => string
    help: string
    keep: string
  }
  ledger: {
    title: string
    month: string
    prev: string
    next: string
    all: string
    allCategories: string
    category: string
    cols: { seq: string; date: string; kind: string; category: string; detail: string; amount: string; balance: string }
    monthEnd: string
    count: (n: number) => string
    catTotal: (cat: string, n: number) => string
    empty: string
    emptyCat: (cat: string) => string
  }
  rules: { title: string; empty: string; emptyBody: string }
  capture: { settle: (ym: string) => string; unpaidTitle: (n: number) => string; none: string; footer: (date: string) => string; table: (year: string) => string; targetMark: (month: string) => string }
}

const a: Copy = {
  nav: { home: '홈', deposits: '입금', ledger: '입출금', stats: '통계', rules: '회칙' },
  reflected: (d) => `${d} 반영`,
  excel: '엑셀 내려받기',
  logout: '로그아웃',
  menu: '메뉴',
  balance: '지금 모임 잔액',
  income: '들어온 돈',
  expense: '나간 돈',
  thisMonth: (m) => `${m} 한 달`,
  unpaidTitle: (n) => `미납 ${n}명이 있어요`,
  unpaidNoneTitle: '미납 없음',
  unpaidNoneBody: '지난달까지 모두 냈어요',
  unpaidMore: '입금 표에서 보기',
  progressTitle: '이번 달 회비',
  progressText: (p, t) => `${t}명 중 ${p}명이 냈어요`,
  recentTitle: '최근 입출금',
  seeAll: '전체 보기',
  rulesTitle: '회칙·공지',
  rulesMore: '회칙 보기',
  depositsTitle: '개인 입금 내역',
  year: '연도',
  view: '보기 방식',
  tableView: '표 보기',
  memberView: '회원별 보기',
  pickMe: '내 이름 선택',
  mePrefix: '내 이름',
  meBadge: '나',
  sheetTitle: '내 이름을 골라 주세요',
  sheetHint: '고른 이름은 이 기기에만 기억해요',
  clearMe: '선택 안 함',
  close: '닫기',
  total: '합계',
  grandTotal: '총계',
  month: '월',
  paidSum: (w) => `낸 금액 ${w}`,
  unpaidMonths: (n) => `미납 ${n}개월`,
  legend: { unpaid: '안 낸 달', na: '가입 전·탈퇴 후', diff: '회비와 다른 금액', waiting: '이번 달, 아직 미납 아님', me: '내 이름', paid: '낸 날짜', paidMark: '냈어요' },
  cell: { unpaid: '미납', waiting: '대기' },
  memberViewHint: '한 줄에 한 사람씩, 1월부터 12월까지',
  currentBadge: '이번 달',
  laterTitle: '이 화면은 다음 단계에서 만들어요',
  laterBody: '통계 화면은 다음 묶음에서 만들어요.',
  field: { show: '비밀번호 보기', hide: '비밀번호 숨기기' },
  share: {
    lockedUntil: (m) => `${m} 정산까지`,
    needsImport: (m) => `PC에서 ${m} 거래내역 반영 필요`,
    ready: (m) => `${m} 정산 공유하기`,
    done: (at) => `${at} 전송 완료`,
    resend: '다시 보내기',
  },
  admin: '관리자',
  login: {
    lead: '모임에서 받은 비밀번호를 넣어 주세요',
    label: '비밀번호',
    submit: '들어가기',
    checking: '확인하고 있어요',
    wrong: '비밀번호가 맞지 않아요. 다시 확인해 주세요.',
    blockedTitle: '잠시 입력을 막았어요',
    blockedBody: (t) => `여러 번 틀려서 ${t} 뒤에 다시 넣을 수 있어요.`,
    help: '비밀번호를 모르면 모임 총무에게 물어봐 주세요.',
    keep: '이 기기에서는 7일 동안 다시 묻지 않아요.',
  },
  ledger: {
    title: '입출금 내역',
    month: '달 고르기',
    prev: '이전 달',
    next: '다음 달',
    all: '전체 기간',
    allCategories: '전체',
    category: '분류',
    cols: { seq: '순번', date: '날짜', kind: '구분', category: '분류', detail: '세부 내역', amount: '금액', balance: '잔액' },
    monthEnd: '달 끝 잔액',
    count: (n) => `${n}건`,
    catTotal: (cat, n) => `${cat} ${n}건 합계`,
    empty: '이 달에는 입출금이 없어요',
    emptyCat: (cat) => `이 기간에는 ${cat} 내역이 없어요`,
  },
  rules: { title: '회칙·공지', empty: '아직 회칙이 없어요', emptyBody: '총무가 PC에서 회칙을 올리면 여기에 보여요.' },
  capture: {
    settle: (ym) => `${ym} 정산`,
    unpaidTitle: (n) => `미납 ${n}명`,
    none: '미납 없음 — 모두 냈어요',
    footer: (d) => `${d} 기준`,
    targetMark: (m) => `${m} = 정산한 달`,
    table: (y) => `${y}년 개인 입금 내역`,
  },
}

const b: Copy = {
  ...a,
  balance: '잔액',
  income: '수입',
  expense: '지출',
  thisMonth: (m) => m,
  unpaidTitle: (n) => `미납 ${n}명`,
  unpaidNoneTitle: '미납 없음',
  unpaidNoneBody: '지난달 기준',
  unpaidMore: '입금 표',
  progressTitle: '이번 달 납부',
  progressText: (p, t) => `${p} / ${t}명`,
  recentTitle: '최근 입출금',
  rulesTitle: '회칙·공지',
  sheetTitle: '내 이름',
  sheetHint: '이 기기에만 저장돼요',
  paidSum: (w) => `누적 ${w}`,
  legend: { unpaid: '미납', na: '가입 전·탈퇴 후', diff: '회비와 다른 금액', waiting: '이번 달 (미납 아님)', me: '내 이름', paid: '입금일', paidMark: '입금' },
  memberViewHint: '회원별 12개월',
  laterTitle: '다음 단계에서 만들어요',
  laterBody: '통계는 다음 묶음에서 제공해요.',
  login: { ...a.login, lead: '그룹 비밀번호', wrong: '비밀번호가 틀려요.', blockedTitle: '입력 제한 중', blockedBody: (t) => `${t} 후 다시 시도할 수 있어요.` },
  ledger: { ...a.ledger, monthEnd: '월말 잔액', empty: '해당 월 내역 없음', emptyCat: (cat) => `${cat} 내역 없음` },
  rules: { ...a.rules, emptyBody: 'PC에서 회칙을 올리면 표시돼요.' },
  capture: { ...a.capture, none: '미납 없음', targetMark: (m) => `${m} 정산 월` },
}

/** 확정안은 A의 문장형 문구를 써요 */
export const copy: Record<'a' | 'b' | 'c', Copy> = { a, b, c: a }

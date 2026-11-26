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
  field: { show: string; hide: string }
  share: { lockedUntil: (m: string) => string; needsImport: (m: string) => string; ready: (m: string) => string; done: (at: string) => string; resend: string }
  admin: string
  dash: {
    title: string
    count: (n: number) => string
    reflected: (d: string) => string
    lastTx: (d: string) => string
    balance: string
    unpaid: string
    people: (n: number) => string
    review: string
    reviewCount: (n: number) => string
    noBundle: string
    noBundleBody: string
    openLedger: string
    toDashboard: string
  }
  shareFlow: {
    title: (month: string) => string
    image: string
    text: string
    zoom: string
    phoneCta: string
    phoneGuide: string
    pcSave: string
    pcCopy: string
    pcGuide: string
    confirmQ: string
    confirm: string
    confirmHint: string
    copied: string
    saved: string
    shared: string
    marked: string
    resendNote: string
    lockedTitle: string
    lockedBody: (m: string, at: string) => string
    importTitle: string
    importBody: (m: string) => string
    steps: string
  }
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
  stats: {
    title: string
    period: string
    periods: { this: string; last: string; all: string; custom: string }
    from: string
    to: string
    tiles: { income: string; expense: string; net: string; netDown: string; avgExpense: string; payRate: string }
    monthsCount: (n: number) => string
    payRateNote: string
    t2: [string, string]
    t3: [string, string]
    t4: [string, string]
    t5: [string, string]
    t6: [string, string]
    t7: [string, string]
    t8: [string, string]
    t9: [string, string]
    net: string
    balance: string
    thisYear: string
    lastYear: string
    members: string
    paidMonths: string
    totalPaid: string
    unpaidMonths: string
    share: string
    folded: (n: number) => string
    inProgress: string
    joined: string
    left: string
    seeMonth: (m: string) => string
    seeCategory: (c: string) => string
    seeAllLedger: string
    seeDeposits: (m: string) => string
    seeMember: (name: string) => string
    tapHint: string
    table: string
    empty: string
    emptyExpense: string
  }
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
  field: { show: '비밀번호 보기', hide: '비밀번호 숨기기' },
  share: {
    lockedUntil: (m) => `${m} 정산까지`,
    needsImport: (m) => `PC에서 ${m} 거래내역 반영 필요`,
    ready: (m) => `${m} 정산 공유하기`,
    done: (at) => `${at} 전송 완료`,
    resend: '다시 보내기',
  },
  admin: '관리자',
  dash: {
    title: '관리자 대시보드',
    count: (n) => `모임 ${n}곳`,
    reflected: (d) => `${d} 반영`,
    lastTx: (d) => `마지막 거래 ${d}`,
    balance: '잔액',
    unpaid: '미납',
    people: (n) => `${n}명`,
    review: '검토 대기',
    reviewCount: (n) => `${n}건`,
    noBundle: '아직 올린 장부가 없어요',
    noBundleBody: 'PC에서 이 모임 장부를 처음 올리면 여기에 보여요.',
    openLedger: '장부 보기',
    toDashboard: '관리자 대시보드',
  },
  shareFlow: {
    title: (m) => `${m} 정산 공유`,
    image: '보낼 이미지',
    text: '보낼 문구',
    zoom: '크게 보기',
    phoneCta: '문구 복사하고 이미지 공유하기',
    phoneGuide: '카톡에서 단톡방을 골라 이미지를 보낸 다음, 입력창을 길게 눌러 문구를 붙여넣어 주세요.',
    pcSave: '이미지 저장',
    pcCopy: '문구 복사',
    pcGuide: 'PC 카톡에서 단톡방을 열고 저장한 이미지를 끌어다 놓은 다음, 입력창에 문구를 붙여넣어 주세요.',
    confirmQ: '단톡방에 보냈나요?',
    confirm: '보냈어요',
    confirmHint: '공유창을 열거나 문구를 복사한 것만으로는 완료되지 않아요.',
    copied: '문구를 복사했어요',
    saved: '이미지를 저장했어요',
    shared: '공유창을 열었어요',
    marked: '전송 완료로 표시했어요',
    resendNote: '이미 보낸 정산이에요. 다시 보내면 완료 시각이 새로 바뀌어요.',
    lockedTitle: '아직 공유할 수 없어요',
    lockedBody: (m, at) => `${m} 정산은 ${at}에 열려요. 말일 전에 실수로 보내지 않게 막아 뒀어요.`,
    importTitle: 'PC에서 반영이 필요해요',
    importBody: (m) => `${m} 말일 이후에 내보낸 거래내역으로 PC에서 반영하면 공유할 수 있어요.`,
    steps: '보내는 순서',
  },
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
  stats: {
    title: '통계',
    period: '기간',
    periods: { this: '올해', last: '작년', all: '전체', custom: '직접 지정' },
    from: '시작 달',
    to: '끝 달',
    tiles: { income: '들어온 돈', expense: '나간 돈', net: '늘어난 돈', netDown: '줄어든 돈', avgExpense: '한 달 평균 지출', payRate: '평균 납부율' },
    monthsCount: (n) => `${n}개월`,
    payRateNote: '지난달까지',
    t2: ['잔액 추이', '달 끝 잔액'],
    t3: ['월별 수입·지출', '막대는 들어온 돈·나간 돈, 선은 그 차이'],
    t4: ['지출 분류', '분류별 합계와 비중'],
    t5: ['납부율 추이', '낸 회원 ÷ 내야 할 회원'],
    t6: ['회원별 납부', '처음부터 지금까지 · 낸 달 수'],
    t7: ['연도 비교', '올해와 작년의 월별 지출 · 기간 선택과 상관없어요'],
    t8: ['큰 지출 TOP 5', '기간 안에서 금액이 큰 지출'],
    t9: ['회원 수 추이', '달마다 회비를 내야 하는 회원'],
    net: '차이',
    balance: '잔액',
    thisYear: '올해',
    lastYear: '작년',
    members: '회원',
    paidMonths: '낸 달',
    totalPaid: '낸 금액',
    unpaidMonths: '미납',
    share: '비중',
    folded: (n) => `그 밖 ${n}개`,
    inProgress: '이번 달, 아직 내는 중',
    joined: '가입',
    left: '탈퇴',
    seeMonth: (m) => `${m} 입출금 보기`,
    seeCategory: (cat) => `${cat} 입출금 보기`,
    seeAllLedger: '입출금 전체 보기',
    seeDeposits: (m) => `${m} 입금 표 보기`,
    seeMember: (n) => `${n} 입금 보기`,
    tapHint: '차트를 누르면 아래 링크가 그 달로 바뀌어요',
    table: '표로 보기',
    empty: '이 기간에는 기록이 없어요',
    emptyExpense: '이 기간에는 지출이 없어요',
  },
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
  login: { ...a.login, lead: '그룹 비밀번호', wrong: '비밀번호가 틀려요.', blockedTitle: '입력 제한 중', blockedBody: (t) => `${t} 후 다시 시도할 수 있어요.` },
  ledger: { ...a.ledger, monthEnd: '월말 잔액', empty: '해당 월 내역 없음', emptyCat: (cat) => `${cat} 내역 없음` },
  rules: { ...a.rules, emptyBody: 'PC에서 회칙을 올리면 표시돼요.' },
  stats: {
    ...a.stats,
    tiles: { income: '수입', expense: '지출', net: '순증감', netDown: '순증감', avgExpense: '월평균 지출', payRate: '평균 납부율' },
    t3: ['월별 수입·지출', '막대 = 수입·지출, 선 = 순증감'],
    t6: ['회원별 납부', '누적 · 납부 개월'],
    net: '순증감',
    tapHint: '차트를 누르면 아래 링크가 바뀌어요',
    empty: '기간 내 기록 없음',
    emptyExpense: '기간 내 지출 없음',
  },
  capture: { ...a.capture, none: '미납 없음', targetMark: (m) => `${m} 정산 월` },
}

/** 확정안은 A의 문장형 문구를 써요 */
export const copy: Record<'a' | 'b' | 'c', Copy> = { a, b, c: a }

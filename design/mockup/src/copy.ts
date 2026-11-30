import { ro } from './lib/format'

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
  progressTitle: (month: string) => string
  progressNoDue: string
  progressEmpty: string
  recentEmpty: string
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
  unpaidMonths: (n: number) => string
  legend: { unpaid: string; na: string; diff: string; waiting: string; me: string; paid: string }
  cell: { unpaid: string; waiting: string }
  memberViewHint: string
  currentBadge: string
  /** S3 누르면 내 이름 · 말풍선은 미납만 · 회원별 보기 기호 (캔버스 32~35번) */
  s3: {
    timing: { on_time: string; early: string; late: string; unknown: string }
    legend: { fee: string; timing: string; other: string; unknown: string; unpaid: string; waiting: string; future: string; meTap: string }
    pickAsMe: string
    /** 머리·줄 버튼 읽기: 내 이름인 사람 끝말 */
    isMe: string
    /** 표 칸 버튼 읽기 끝말 (내 이름이 아닌 사람 칸) */
    cellPick: string
    meChanged: (name: string) => string
    undo: string
    unpaidNone: string
  }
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
    toDashboard: string
    /** 화면 전체 상태 (S7) */
    loading: string
    errorTitle: string
    emptyTitle: string
    emptyBody: string
    forbiddenTitle: string
    forbiddenBody: string
    /** 직전 달 줄 (시안 29·31번) */
    prev: {
      label: (m: string) => string
      notSent: string
      sent: (at: string) => string
      send: string
      resend: string
      ariaFirst: (m: string) => string
      ariaResend: (m: string, spokenAt: string) => string
    }
  }
  shareFlow: {
    title: (month: string) => string
    /** 직전 달을 보낼 때 (시안 30·31번) */
    prevBadge: string
    prevNote: (m: string, lastDay: string) => string
    prevDone: (at: string, m: string) => string
    prevResendNote: (m: string) => string
    prevConfirmQ: (m: string) => string
    prevConfirm: (m: string) => string
    prevMarked: (m: string) => string
    /** 직전 달 [보냈어요] 409 (시안 36번) */
    prevMarkFailed: (m: string) => string
    /** 열어 둔 사이 달이 바뀌어 그 달을 보낼 수 없을 때 (시안 36번) */
    expiredTitle: (m: string) => string
    expiredBody: (nowPrev: string) => string
    /** 지금 보낼 수 있는 지난달이 없을 때는 첫 줄을 뺀다 */
    expiredBodyNoPrev: string
    expiredToDashboard: string
    expiredOpenPrev: (m: string) => string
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
    noCaptureTitle: string
    noCaptureBody: string
    phoneNoFilesGuide: string
    copyFailed: string
    /** 화면 전체 상태·캡처 받기·[보냈어요] 저장·공유창 (S8) */
    loading: string
    errorTitle: string
    captureLoading: string
    captureFailed: string
    captureRetry: string
    marking: string
    markOffline: string
    markFailed: string
    markChanged: string
    shareFailed: string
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
    expiredTitle: string
    expiredBody: string
    netTitle: string
    netBody: string
  }
  /** 화면 전체 상태 (4단계 요청): 불러오는 중·실패·권한 없음·없는 주소·장부 없음 */
  states: {
    loading: string
    slowTitle: string
    slowBody: string
    offlineTitle: string
    offlineBody: string
    errorTitle: string
    errorBody: string
    retry: string
    retrying: string
    retryFailed: string
    forbiddenTitle: string
    forbiddenBody: string
    otherPassword: string
    notFoundTitle: string
    notFoundBody: string
    toStart: string
    noDataTitle: string
    noDataBody: string
  }
  excelState: { making: string; done: string; failed: string }
  ledger: {
    title: string
    month: string
    prev: string
    next: string
    period: string
    periods: { month: string; year: string; all: string }
    yearLabel: string
    yearEnd: (month: string) => string
    emptyYear: (year: string) => string
    undated: string
    undatedNote: (n: number) => string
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
    seeDeposits: (m: string) => string
    table: string
    /** 펼친 표 스크롤 영역 이름 (화면 읽기) */
    tableRegion: (title: string) => string
    empty: string
    emptyExpense: string
    cols: { month: string; monthNum: string; category: string; paid: string; due: string; rate: string; count: string }
    monthExpense: (m: number) => string
  }
  capture: { settle: (ym: string) => string; footer: (date: string) => string; table: (year: string) => string; targetMark: (month: string) => string }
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
  progressTitle: (m) => `${m} 회비`,
  progressNoDue: '이번 달은 회비를 낼 회원이 없어요',
  progressEmpty: '아직 회비 기록이 없어요',
  recentEmpty: '아직 입출금 내역이 없어요',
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
  unpaidMonths: (n) => `미납 ${n}개월`,
  legend: { unpaid: '안 낸 달', na: '가입 전·탈퇴 후', diff: '회비와 다른 금액', waiting: '이번 달, 아직 미납 아님', me: '내 이름', paid: '낸 날짜' },
  cell: { unpaid: '미납', waiting: '대기' },
  memberViewHint: '한 줄에 한 사람씩, 1월부터 12월까지',
  currentBadge: '이번 달',
  s3: {
    timing: { on_time: '정상', early: '선납', late: '지연', unknown: '납부 시점 모름' },
    legend: {
      fee: '회비',
      timing: '납부 시점',
      other: '그 밖',
      unknown: '모름 (예전 기록)',
      unpaid: '미납',
      waiting: '이번 달 대기',
      future: '아직 안 온 달',
      meTap: '내 이름 · 머리나 칸을 누르면 바뀌어요',
    },
    pickAsMe: '내 이름으로 정하기',
    isMe: '내 이름',
    cellPick: '누르면 내 이름으로',
    meChanged: (name) => `내 이름을 ${name}${ro(name)} 바꿨어요`,
    undo: '되돌리기',
    unpaidNone: '미납 없음',
  },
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
    toDashboard: '관리자 대시보드',
    loading: '대시보드를 불러오고 있어요',
    errorTitle: '대시보드를 불러오지 못했어요',
    emptyTitle: '아직 등록된 모임이 없어요',
    emptyBody: 'PC 프로그램에서 모임을 추가하면 여기에 보여요.',
    forbiddenTitle: '관리자 화면은 볼 수 없어요',
    forbiddenBody: '지금 로그인한 비밀번호로는 모임 장부만 볼 수 있어요.',
    prev: {
      label: (m) => `${m} 정산`,
      notSent: '아직 안 보냈어요',
      sent: (at) => `${at} 보냄`,
      send: '보내기',
      resend: '다시 보내기',
      ariaFirst: (m) => `${m} 정산 보내기. 아직 안 보냈어요`,
      ariaResend: (m, at) => `${m} 정산 다시 보내기. ${at} 보냄`,
    },
  },
  shareFlow: {
    title: (m) => `${m} 정산 공유`,
    prevBadge: '지난달',
    prevNote: (m, d) => `지난달 정산이에요. 이미지와 문구 모두 ${m} 기준(${d})이에요.`,
    prevDone: (at, m) => `${at} ${m} 전송 완료`,
    prevResendNote: (m) => `이미 보낸 ${m} 정산이에요. 다시 보내면 완료 시각이 새로 바뀌어요.`,
    prevConfirmQ: (m) => `${m} 정산을 단톡방에 보냈나요?`,
    prevConfirm: (m) => `${m} 정산 보냈어요`,
    prevMarked: (m) => `${m} 정산을 보냈다고 표시했어요`,
    prevMarkFailed: (m) => `${m} 정산은 보냈다고 표시하지 못했어요`,
    expiredTitle: (m) => `${m} 정산은 이제 보낼 수 없어요`,
    expiredBody: (m) => `달이 바뀌어서 다시 보낼 수 있는 지난달이 ${m}이 됐어요.
이미 단톡방에 보냈다면 그대로 두셔도 돼요.`,
    expiredBodyNoPrev: '이미 단톡방에 보냈다면 그대로 두셔도 돼요.',
    expiredToDashboard: '대시보드로',
    expiredOpenPrev: (m) => `${m} 정산 보기`,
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
    noCaptureTitle: '아직 캡처 이미지가 없어요',
    noCaptureBody: 'PC에서 반영하면 함께 만들어져요.',
    phoneNoFilesGuide: '이미지를 저장한 다음, 카톡 단톡방에서 사진으로 보내고 문구를 붙여넣어 주세요.',
    copyFailed: '복사하지 못했어요. 문구를 길게 눌러 직접 복사해 주세요.',
    loading: '공유 화면을 불러오고 있어요',
    errorTitle: '공유 화면을 불러오지 못했어요',
    captureLoading: '이미지를 불러오고 있어요',
    captureFailed: '이미지를 불러오지 못했어요',
    captureRetry: '다시 불러오기',
    marking: '완료로 표시하고 있어요',
    markOffline: '인터넷에 연결되어 있지 않아요. 연결되면 다시 눌러 주세요.',
    markFailed: '완료로 표시하지 못했어요. 다시 눌러 주세요.',
    markChanged: '공유 상태가 바뀌었어요. 화면을 새로 불러왔어요.',
    shareFailed: '공유창을 열지 못했어요. 다시 눌러 주세요.',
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
    expiredTitle: '다시 로그인해 주세요',
    expiredBody: '로그인 시간이 지났거나 비밀번호가 바뀌었어요.',
    netTitle: '지금은 확인할 수 없어요',
    netBody: '연결 상태를 확인하고 다시 눌러 주세요.',
  },
  states: {
    loading: '장부를 불러오고 있어요',
    slowTitle: '조금 더 걸리고 있어요',
    slowBody: '인터넷이 느리면 시간이 더 걸려요.',
    offlineTitle: '인터넷에 연결되어 있지 않아요',
    offlineBody: '연결되면 다시 시도해 주세요.',
    errorTitle: '장부를 불러오지 못했어요',
    errorBody: '잠시 뒤 다시 시도해 주세요.',
    retry: '다시 시도',
    retrying: '다시 불러오고 있어요',
    retryFailed: '아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.',
    forbiddenTitle: '이 모임 장부는 볼 수 없어요',
    forbiddenBody: '지금 로그인한 비밀번호로는 다른 모임만 볼 수 있어요.',
    otherPassword: '다른 비밀번호로 들어가기',
    notFoundTitle: '없는 화면이에요',
    notFoundBody: '주소를 다시 확인해 주세요.',
    toStart: '처음으로',
    noDataTitle: '아직 올라온 장부가 없어요',
    noDataBody: '총무가 PC에서 장부를 처음 올리면 여기서 볼 수 있어요.',
  },
  excelState: { making: '엑셀 만드는 중…', done: '엑셀 파일을 받았어요', failed: '엑셀을 만들지 못했어요. 다시 눌러 주세요.' },
  ledger: {
    title: '입출금 내역',
    month: '달 고르기',
    prev: '이전 달',
    next: '다음 달',
    period: '보기 범위',
    periods: { month: '한 달', year: '한 해', all: '전체' },
    yearLabel: '연도',
    yearEnd: (m) => `${m} 말 잔액`,
    emptyYear: (y) => `${y}년에는 입출금이 없어요`,
    undated: '날짜 없음',
    undatedNote: (n) => `날짜가 없는 거래 ${n}건은 전체 기간에서 볼 수 있어요`,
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
    seeDeposits: (m) => `${m} 입금 표 보기`,
    table: '표로 보기',
    tableRegion: (t) => `${t} 표`,
    empty: '이 기간에는 기록이 없어요',
    emptyExpense: '이 기간에는 지출이 없어요',
    cols: { month: '달', monthNum: '월', category: '분류', paid: '낸 회원', due: '내야 할 회원', rate: '납부율', count: '회원 수' },
    monthExpense: (m) => `${m}월 지출`,
  },
  capture: {
    settle: (ym) => `${ym} 정산`,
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
  progressTitle: (m) => `${m} 납부`,
  progressText: (p, t) => `${p} / ${t}명`,
  recentTitle: '최근 입출금',
  rulesTitle: '회칙·공지',
  sheetTitle: '내 이름',
  sheetHint: '이 기기에만 저장돼요',
  legend: { unpaid: '미납', na: '가입 전·탈퇴 후', diff: '회비와 다른 금액', waiting: '이번 달 (미납 아님)', me: '내 이름', paid: '입금일' },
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
    empty: '기간 내 기록 없음',
    emptyExpense: '기간 내 지출 없음',
  },
  capture: { ...a.capture, targetMark: (m) => `${m} 정산 월` },
}

/** 확정안은 A의 문장형 문구를 써요 */
export const copy: Record<'a' | 'b' | 'c', Copy> = { a, b, c: a }

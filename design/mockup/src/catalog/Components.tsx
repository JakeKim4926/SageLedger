import { useState, type ReactNode } from 'react'
import { Amount, BigAmount } from '../components/Amount'
import { BottomTabs, TopBar, TopNavLink } from '../components/AppShell'
import { Avatar } from '../components/Avatar'
import { BottomSheet } from '../components/BottomSheet'
import { Button } from '../components/Button'
import { ChartCard } from '../components/ChartCard'
import { Dialog } from '../components/Dialog'
import { Badge, EmptyState, Notice, Skeleton, Toast } from '../components/Feedback'
import { CheckSpinner, LoadingCard } from '../components/Loader'
import { FilterChip } from '../components/FilterChip'
import { Legend } from '../components/Legend'
import { MemberPicker } from '../components/MemberPicker'
import { Section } from '../components/Section'
import { Segmented } from '../components/Segmented'
import { ShareButton } from '../components/ShareButton'
import { TextField } from '../components/TextField'
import { TooltipBubble } from '../components/Tooltip'
import { fixtures } from '../fixtures'
import { useIsDesktop } from '../lib/direction'
import { feeTiers } from '../lib/ledger'
import { DepositTable } from '../screens/S3Deposits/DepositTable'
import { CatalogLayout, Group, Specimen } from './CatalogLayout'

/** 컴포넌트 목록: 8장의 공통 컴포넌트 × 정의된 상태. 마우스·키보드 상태는 data-force 로 재현해요. */

const data = fixtures.base
const members = data.bundle.members
const noop = () => {}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-6 gap-y-5">{children}</div>
}

/** 폰 폭(390) 상자 */
function Phone({ children, label }: { children: ReactNode; label: string }) {
  return (
    <Specimen label={label} note="390px">
      <div className="w-[390px] max-w-full overflow-hidden rounded-lg border border-line-strong">{children}</div>
    </Specimen>
  )
}

function inThreeDays() {
  return new Date(Date.now() + ((3 * 24 + 4) * 3600 + 12 * 60 + 55) * 1000).toISOString()
}

function MiniLine() {
  // 차트 카드 견본용 작은 선 (실제 차트는 S5 통계 화면)
  const pts = [2.1, 2.3, 2.2, 2.4, 2.6, 2.45, 2.47]
  const w = 280
  const h = 96
  const x = (i: number) => (i / (pts.length - 1)) * (w - 16) + 8
  const y = (v: number) => h - 12 - ((v - 2) / 0.7) * (h - 28)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full" role="img" aria-label="잔액 추이 예시: 210만 원에서 247만 원으로">
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1="0" x2={w} y1={h * g} y2={h * g} style={{ stroke: 'var(--color-chart-grid)' }} />
      ))}
      <polyline fill="none" strokeWidth="2" style={{ stroke: 'var(--color-chart-1)' }} points={pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="3.5" style={{ fill: 'var(--color-chart-1)' }} />
      <text x={x(pts.length - 1) - 4} y={y(pts[pts.length - 1]) - 8} textAnchor="end" className="text-caption" style={{ fill: 'var(--color-chart-label)' }}>
        247만
      </text>
    </svg>
  )
}

export function Components() {
  const desktop = useIsDesktop()
  const [seg, setSeg] = useState('table')
  const [chips, setChips] = useState<string[]>(['식비'])
  const toggleChip = (c: string) => setChips((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]))

  return (
    <CatalogLayout
      page="components"
      title="컴포넌트 — 모든 상태"
      intro="의뢰서 8장의 공통 컴포넌트를 정의된 상태별로 늘어놓았어요. 실제 화면과 같은 컴포넌트라 눌러 볼 수 있고, 마우스 올림·누름·키보드 포커스는 강제로 재현한 모습이에요."
      toc={[
        { id: 'buttons', label: '버튼' },
        { id: 'inputs', label: '입력칸' },
        { id: 'nav', label: '상단 영역·메뉴·탭' },
        { id: 'select', label: '세그먼트·필터 칩·드롭다운' },
        { id: 'overlay', label: '바텀 시트·대화 상자·툴팁' },
        { id: 'feedback', label: '토스트·스켈레톤·빈 상태' },
        { id: 'status', label: '안내 상자·배지' },
        { id: 'share', label: '공유 버튼 4상태' },
        { id: 'data', label: '금액·아바타·카드' },
        { id: 'table', label: '고정 머리 표·범례' },
        { id: 'chart', label: '차트 카드' },
      ]}
    >
      <Group id="buttons" title="버튼" note="주 = 차콜, 보조 = 실버 테두리, 텍스트 = 골드 글자. 비활성은 흐리게 하지 않고 글자색으로(대비 유지).">
        {(['primary', 'secondary', 'text', 'quiet'] as const).map((v) => (
          <Specimen key={v} label={{ primary: '주 버튼', secondary: '보조 버튼', text: '텍스트 버튼·링크', quiet: '조용한 버튼 (로그아웃 등)' }[v]}>
            <Row>
              <Button variant={v}>기본</Button>
              <Button variant={v} data-force="hover">
                마우스 올림
              </Button>
              <Button variant={v} data-force="active">
                누름
              </Button>
              <Button variant={v} data-force="focus">
                키보드 포커스
              </Button>
              <Button variant={v} disabled>
                비활성
              </Button>
            </Row>
          </Specimen>
        ))}
        <Specimen label="아이콘 + 글자">
          <Row>
            <Button variant="secondary" icon="download">
              엑셀 내려받기
            </Button>
            <Button variant="primary" icon="copy">
              문구 복사
            </Button>
          </Row>
        </Specimen>
      </Group>

      <Group id="inputs" title="입력칸" note="테두리 control(3:1), 포커스 = 차콜, 오류 = 경고색 + 아이콘 + 문구.">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <TextField label="기본" password placeholder="모임 비밀번호" />
          <TextField label="입력 중 (포커스)" password defaultValue="sage-ledger" force="focus" />
          <TextField label="오류" password defaultValue="wrong" error="비밀번호가 맞지 않아요" />
          <TextField label="비활성 (확인 중)" password defaultValue="sage-ledger" disabled hint="확인하고 있어요" />
        </div>
      </Group>

      <Group id="nav" title="상단 영역 · PC 상단 메뉴 · 모바일 하단 탭" note="선택 = 차콜 알약. 관리자로 볼 때는 모임 이름 옆에 '관리자' 배지.">
        <Specimen label="PC 상단 메뉴 상태">
          <Row>
            <TopNavLink tab="deposits" selected />
            <TopNavLink tab="home" selected={false} />
            <TopNavLink tab="ledger" selected={false} forceHover />
          </Row>
          <p className="text-caption text-fg-muted">선택 · 비선택 · 마우스 올림</p>
        </Specimen>
        <Specimen label="상단 영역 (현재 폭)">
          <div className="overflow-hidden rounded-lg border border-line-strong">
            <TopBar data={data} active="deposits" sticky={false} />
          </div>
        </Specimen>
        <Specimen label="상단 영역 · 관리자 모드">
          <div className="overflow-hidden rounded-lg border border-line-strong">
            <TopBar data={data} active="home" admin sticky={false} />
          </div>
        </Specimen>
        <Phone label="모바일 하단 탭 (선택 = 입금)">
          <BottomTabs active="deposits" fixed={false} />
        </Phone>
      </Group>

      <Group id="select" title="세그먼트 · 필터 칩 · 드롭다운">
        <Row>
          <Specimen label="세그먼트 (선택 / 비선택)">
            <Segmented label="보기" value={seg} onChange={setSeg} options={[{ value: 'table', label: '표 보기' }, { value: 'members', label: '회원별 보기' }]} />
          </Specimen>
          <Specimen label="필터 칩 (선택 / 비선택 / 마우스 올림 / 비활성)">
            <Row>
              {['식비', '여행비'].map((c) => (
                <FilterChip key={c} selected={chips.includes(c)} onClick={() => toggleChip(c)}>
                  {c}
                </FilterChip>
              ))}
              <FilterChip selected={false} data-force="hover">
                물품
              </FilterChip>
              <FilterChip selected={false} disabled>
                경조사
              </FilterChip>
            </Row>
          </Specimen>
        </Row>
        <Specimen label="드롭다운 — 내 이름 선택 (PC, 열린 상태)" note="모바일에서는 같은 목록이 바텀 시트로">
          {desktop ? (
            <div className="h-[600px]">
              <MemberPicker members={members} avatars={data.avatars} value="m01" onChange={noop} defaultOpen />
            </div>
          ) : (
            <p className="text-caption text-fg-muted">PC 폭(1024px 이상)에서 보여요. 폰에서는 아래 바텀 시트 모양이에요.</p>
          )}
        </Specimen>
      </Group>

      <Group id="overlay" title="바텀 시트 · 대화 상자 · 툴팁" note="떠 있는 요소만 그림자. 실제로는 화면 위에 뜨고 뒤가 어두워져요(scrim).">
        <Row>
          <Phone label="바텀 시트 (모바일)">
            <div className="bg-scrim pt-16">
              <BottomSheet open inline onClose={noop} title="내 이름을 골라 주세요" description="고른 이름은 이 기기에만 기억해요">
                <ul className="px-(--sl-pad-page)">
                  {members.slice(0, 4).map((m) => (
                    <li key={m.id} className="flex min-h-12 items-center gap-3 text-body">
                      <Avatar member={m} src={data.avatars[m.id]} />
                      {m.name}
                    </li>
                  ))}
                </ul>
              </BottomSheet>
            </div>
          </Phone>
          <Specimen label="대화 상자 (PC)">
            <div className="flex w-[520px] max-w-full items-center justify-center rounded-lg bg-scrim p-8">
              <Dialog
                open
                inline
                onClose={noop}
                title="단톡방에 보냈나요?"
                actions={
                  <>
                    <Button variant="secondary">아직이요</Button>
                    <Button variant="primary">보냈어요</Button>
                  </>
                }
              >
                보냈다고 확인해야 관리자 화면에 "전송 완료"로 표시돼요.
              </Dialog>
            </div>
          </Specimen>
        </Row>
        <Specimen label="툴팁" note="PC는 마우스 올림·포커스. S3 회원 머리는 누르면 내 이름이라 폰에서는 말풍선 없이 고르기만. 긴 이름 전체와 지금 미납 여부">
          <TooltipBubble text="회원일곱번째긴이름 · 미납 2개월" detail="9월, 10월" className="w-fit" />
        </Specimen>
      </Group>

      <Group id="feedback" title="토스트 · 스켈레톤 · 빈 상태">
        <Row>
          <Specimen label="토스트 (성공 / 실패)">
            <div className="flex flex-col gap-2">
              <Toast inline message="문구를 복사했어요" />
              <Toast inline tone="error" message="복사하지 못했어요. 다시 눌러 주세요" />
            </div>
          </Specimen>
          <Specimen label="화면 불러오는 중 — 로고 로더" note="0.3초 뒤 나타나요 · 3초 넘으면 문구가 바뀌어요 · 10초면 실패 화면. 연한 골격 위에 떠 있어요">
            <div className="flex flex-wrap gap-4">
              <LoadingCard stage="wait" inline />
              <LoadingCard stage="slow" inline />
            </div>
          </Specimen>
          <Specimen label="버튼 안 기다림" note="골드 체크가 그려지기를 반복 (움직임 줄이기면 멈춤). 비활성 모양이지만 포커스는 남아요 (aria-disabled)">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" busy>
                <CheckSpinner />
                확인하고 있어요
              </Button>
              <Button busy>
                <CheckSpinner size={18} />
                엑셀 만드는 중…
              </Button>
            </div>
          </Specimen>
          <Specimen label="스켈레톤 (홈 불러오는 중)" className="w-80">
            <div className="flex flex-col gap-3 rounded-lg border border-line p-(--sl-pad-card)" role="status" aria-busy="true" aria-label="불러오는 중">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-40" />
            </div>
          </Specimen>
          <Specimen label="빈 상태" className="w-80">
            <div className="rounded-lg border border-line">
              <EmptyState title="이 달에는 입출금이 없어요" body="다른 달을 골라 보세요" action={<Button variant="secondary">전체 기간 보기</Button>} />
            </div>
          </Specimen>
        </Row>
      </Group>

      <Group id="status" title="안내 상자 · 상태 배지" note="색 + 아이콘 + 글자로 상태를 말해요.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Notice tone="warn" title="미납 2명이 있어요" href="#status" onClick={(e) => e.preventDefault()}>
            회원3 2개월, 회원12 4개월
          </Notice>
          <Notice tone="ok" title="미납 없음">
            지난달까지 모두 냈어요
          </Notice>
          <Notice tone="warn" icon="lock" title="잠시 후 다시 시도해 주세요">
            비밀번호를 5번 틀려서 <span className="font-semibold">14:52</span> 뒤에 다시 입력할 수 있어요
          </Notice>
        </div>
        <Row>
          <Badge tone="warn">미납</Badge>
          <Badge tone="neutral">대기</Badge>
          <Badge tone="gold">이번 달</Badge>
          <Badge tone="ink">관리자</Badge>
        </Row>
      </Group>

      <Group id="share" title="공유 버튼 4상태 (S7)" note="잠김(테두리) · 반영 필요(점선) · 전송 가능(차콜 채움) · 완료(선 + 다시 보내기). 카운트다운은 1초마다 바뀌어도 숫자 폭이 고정돼요.">
        <div className="grid max-w-xl grid-cols-1 gap-4">
          <Specimen label="잠김 · 11/27">
            <ShareButton state="locked" month="11월" unlockAt={inThreeDays()} />
          </Specimen>
          <Specimen label="반영 필요 · 11/30">
            <ShareButton state="needs-import" month="11월" />
          </Specimen>
          <Specimen label="전송 가능 · 11/30">
            <ShareButton state="ready" month="11월" onShare={noop} />
          </Specimen>
          <Specimen label="완료">
            <ShareButton state="done" month="11월" sentAt="11/30 21:04" onResend={noop} />
          </Specimen>
        </div>
      </Group>

      <Group id="data" title="금액 텍스트 · 아바타 · 카드">
        <Row>
          <Specimen label="잔액 큰 숫자">
            <BigAmount value={2469500} className="text-display" />
          </Specimen>
          <Specimen label="수입 / 지출 / 0원">
            <span className="flex gap-4 text-amount">
              <Amount value={310000} kind="income" />
              <Amount value={120000} kind="expense" />
              <Amount value={0} kind="income" />
            </span>
          </Specimen>
          <Specimen label="큰 금액">
            <Amount value={12345678} className="text-amount" />
          </Specimen>
        </Row>
        <Specimen label="아바타 (사진 / 이름 첫 글자) · 24 · 32 · 40">
          <Row>
            {['24px', '32px', '40px'].map((s) => (
              <span key={s} className="flex items-center gap-2">
                <Avatar member={members[1]} src={data.avatars[members[1].id]} size={s} />
                <Avatar member={members[0]} size={s} />
              </span>
            ))}
          </Row>
        </Specimen>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Section title="카드 제목">
            <p className="text-body">카드 본문. 바탕은 흰색, 얇은 테두리와 둥근 모서리로만 묶어요.</p>
          </Section>
          <Section title="행동이 있는 카드" action={<Button variant="text">전체 보기</Button>}>
            <p className="text-body">오른쪽 위에 작은 텍스트 버튼.</p>
          </Section>
        </div>
      </Group>

      <Group id="table" title="고정 머리 표 · 범례" note="모바일은 월 열·회원 머리 고정, 표 영역 안에서만 스크롤. 머리나 칸을 누르면 내 이름, 머리에 마우스를 올리면 전체 이름·지금 미납 여부.">
        <DepositTable data={data} year={2026} meId="m01" onPick={() => {}} />
        <Legend view="table" />
        <Legend view="members" tiers={feeTiers(data.bundle)} />
      </Group>

      <Group id="chart" title="차트 카드 (S5)" note="제목 + 한 줄 설명 + 차트 + (이동 링크 · 표로 보기). 직접 라벨 우선. Recharts 로 그린 실제 차트 9개는 통계 화면(?screen=stats)에 있어요.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="잔액 추이" description="월말 잔액 · 누르면 그 달 입출금으로" footer={<Button variant="text">11월 입출금 보기</Button>}>
            <MiniLine />
          </ChartCard>
          <ChartCard title="빈 차트" description="기간에 데이터가 없을 때">
            <EmptyState icon="chart" title="이 기간에는 기록이 없어요" />
          </ChartCard>
        </div>
      </Group>
    </CatalogLayout>
  )
}

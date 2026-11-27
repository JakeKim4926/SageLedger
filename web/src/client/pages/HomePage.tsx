import { Link } from "react-router";
import { Icon } from "../components/ui/Icon";
import { Section } from "../components/ui/Section";
import { CashRowItem } from "../features/cashbook/components/CashRowItem";
import { BalanceSummary } from "../features/home/components/BalanceSummary";
import { DuesProgress } from "../features/home/components/DuesProgress";
import { HomeSkeleton } from "../features/home/components/HomeSkeleton";
import { UnpaidNotice } from "../features/home/components/UnpaidNotice";
import { recentRows } from "../features/home/home";
import { rulesPreview } from "../features/rules/rules";
import { useGroupBundle } from "../lib/groupContext";

const linkCls =
  "inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-gold underline-offset-4 hover:underline lg:min-h-8";

/** S2 그룹 홈: 핵심 숫자 → 상태 → 상세 → 보조 설명 순서 (design/mockup/src/screens/S2Home.tsx) */
export function HomePage() {
  const { groupId, bundle } = useGroupBundle();
  const base = `/g/${encodeURIComponent(groupId)}`;
  const recent = bundle ? recentRows(bundle, 3) : [];
  const hasRules = Boolean(bundle?.rules.trim());
  return (
    <>
      <h1 className="sr-only">홈</h1>
      {!bundle ? (
        <HomeSkeleton />
      ) : (
        <div className="mx-auto grid max-w-(--sl-content-max) grid-cols-1 gap-(--sl-gap-section) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:grid-cols-12 lg:pt-(--sl-gap-section)">
          <BalanceSummary bundle={bundle} className="lg:col-span-7" />

          <div className="flex flex-col gap-(--sl-gap-block) lg:col-span-5">
            <UnpaidNotice unpaid={bundle.unpaid} to={`${base}/deposits`} />
            <DuesProgress bundle={bundle} />
          </div>

          <Section
            title="최근 입출금"
            className="lg:col-span-7"
            action={
              recent.length > 0 && (
                <Link to={`${base}/ledger`} className={linkCls}>
                  전체 보기
                  <Icon name="chevron-right" size={16} />
                </Link>
              )
            }
          >
            {recent.length === 0 ? (
              <p className="flex items-center gap-2 text-body text-fg-muted">
                <Icon name="inbox" size={20} className="shrink-0 text-fg-subtle" />
                아직 입출금 내역이 없어요
              </p>
            ) : (
              <ul className="flex flex-col">
                {recent.map((r, i) => (
                  <CashRowItem key={`${r.seq}-${i}`} row={r} />
                ))}
              </ul>
            )}
          </Section>

          <Section
            title="회칙·공지"
            className="lg:col-span-5"
            action={
              hasRules && (
                <Link to={`${base}/rules`} className={linkCls}>
                  회칙 보기
                  <Icon name="chevron-right" size={16} />
                </Link>
              )
            }
          >
            {hasRules ? (
              <p className="line-clamp-2 text-body">{rulesPreview(bundle.rules)}</p>
            ) : (
              <p className="text-body text-fg-muted">아직 회칙이 없어요</p>
            )}
          </Section>
        </div>
      )}
    </>
  );
}

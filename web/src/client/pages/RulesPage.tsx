import { useMemo } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import { RulesSkeleton } from "../features/rules/components/RulesSkeleton";
import { renderRules } from "../features/rules/renderRules";
import { hasTitle } from "../features/rules/rules";
import { useGroupBundle } from "../lib/groupContext";

/**
 * S6 회칙·공지 (W7, design/mockup/src/screens/S6Rules.tsx). 회칙 마크다운을 허용 요소만 남긴 HTML 로 보여 준다.
 * 회칙에 큰 제목(# …)이 없으면 화면 읽기용 숨은 제목을 둔다.
 */
export function RulesPage() {
  const { bundle } = useGroupBundle();
  const source = bundle?.rules ?? "";
  const html = useMemo(() => renderRules(source), [source]);
  if (!bundle)
    return (
      <>
        <h1 className="sr-only">회칙·공지</h1>
        <RulesSkeleton />
      </>
    );
  return (
    <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
      {source.trim() ? (
        <>
          {!hasTitle(html) && <h1 className="sr-only">회칙·공지</h1>}
          {/* renderRules 가 DOMPurify 로 허용 요소만 남긴 HTML (docs/spec.md W7) */}
          <article className="sl-prose mx-auto" dangerouslySetInnerHTML={{ __html: html }} />
        </>
      ) : (
        <>
          <h1 className="sr-only">회칙·공지</h1>
          <EmptyState icon="book" title="아직 회칙이 없어요" body="총무가 PC에서 회칙을 올리면 여기에 보여요." />
        </>
      )}
    </div>
  );
}

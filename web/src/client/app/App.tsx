import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { RulesSkeleton } from "../features/rules/components/RulesSkeleton";
import { StatsSkeleton } from "../features/stats/components/StatsSkeleton";
import { AdminPage } from "../pages/AdminPage";
import { CapturePage } from "../pages/CapturePage";
import { DepositsPage } from "../pages/DepositsPage";
import { LedgerPage } from "../pages/LedgerPage";
import { HomePage } from "../pages/HomePage";
import { LoginPage } from "../pages/LoginPage";
import { SharePage } from "../pages/SharePage";
import { GroupLayout } from "./GroupLayout";
import { NotFound } from "./NotFound";
import { ScreenLoadFailed } from "./ScreenLoadFailed";

// 통계는 차트 라이브러리(Recharts)가 커서 그 화면을 처음 열 때만 받는다. 못 받으면 실패 안내
const StatsPage = lazy(() =>
  import("../pages/StatsPage").then(
    (m) => ({ default: m.StatsPage }),
    () => ({ default: ScreenLoadFailed }),
  ),
);

// 회칙은 마크다운 변환·정리 라이브러리(marked·DOMPurify)를 쓰는 화면이라 같은 방식으로 따로 받는다
const RulesPage = lazy(() =>
  import("../pages/RulesPage").then(
    (m) => ({ default: m.RulesPage }),
    () => ({ default: ScreenLoadFailed }),
  ),
);

/** 화면 주소 (docs/spec.md 6장). 나머지 탭·관리자·캡처는 4단계 조각마다 여기에 추가한다. */
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/g/:id" element={<GroupLayout />}>
        <Route index element={<HomePage />} />
        <Route path="deposits" element={<DepositsPage />} />
        <Route path="ledger" element={<LedgerPage />} />
        <Route
          path="stats"
          element={
            <Suspense
              fallback={
                <>
                  <h1 className="sr-only">통계</h1>
                  <StatsSkeleton />
                </>
              }
            >
              <StatsPage />
            </Suspense>
          }
        />
        <Route
          path="rules"
          element={
            <Suspense
              fallback={
                <>
                  <h1 className="sr-only">회칙·공지</h1>
                  <RulesSkeleton />
                </>
              }
            >
              <RulesPage />
            </Suspense>
          }
        />
      </Route>
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/admin/share/:id" element={<SharePage />} />
      <Route path="/capture" element={<CapturePage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

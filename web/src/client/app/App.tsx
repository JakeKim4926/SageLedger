import { Route, Routes } from "react-router";
import { DepositsPage } from "../pages/DepositsPage";
import { LedgerPage } from "../pages/LedgerPage";
import { HomePage } from "../pages/HomePage";
import { LoginPage } from "../pages/LoginPage";
import { GroupLayout } from "./GroupLayout";
import { NotFound } from "./NotFound";

/** 화면 주소 (docs/spec.md 6장). 나머지 탭·관리자·캡처는 4단계 조각마다 여기에 추가한다. */
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/g/:id" element={<GroupLayout />}>
        <Route index element={<HomePage />} />
        <Route path="deposits" element={<DepositsPage />} />
        <Route path="ledger" element={<LedgerPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

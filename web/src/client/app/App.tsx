import { Route, Routes } from "react-router";
import { LoginPage } from "../pages/LoginPage";

/** 화면 주소 (docs/spec.md 6장). S2~S9 는 4단계 조각마다 여기에 추가한다. */
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route
        path="*"
        element={
          <main className="mx-auto max-w-(--sl-content-max) p-(--sl-pad-page)">
            <h1 className="text-title">SageLedger</h1>
            <p className="text-fg-muted">화면 준비 중이에요.</p>
          </main>
        }
      />
    </Routes>
  );
}

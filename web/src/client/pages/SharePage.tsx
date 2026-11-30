import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { AdminForbidden } from "../app/AdminForbidden";
import { BareShell } from "../app/BareShell";
import { RetryState } from "../app/RetryState";
import { Badge } from "../components/ui/Badge";
import { BusyLabel } from "../components/ui/BusyLabel";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { LoadingCard } from "../components/ui/LoadingCard";
import { Notice } from "../components/ui/Notice";
import { Section } from "../components/ui/Section";
import { Toast } from "../components/ui/Toast";
import { useLoadStage } from "../components/ui/useLoadStage";
import { CapturePending } from "../features/share/components/CapturePending";
import { NoCapture } from "../features/share/components/NoCapture";
import { PrevExpired } from "../features/share/components/PrevExpired";
import { ShareButton } from "../features/share/components/ShareButton";
import { ShareSkeleton } from "../features/share/components/ShareSkeleton";
import { Step } from "../features/share/components/Step";
import { useCapture } from "../features/share/hooks/useCapture";
import { useShareRefetch } from "../features/share/hooks/useShareRefetch";
import { captureFileName, expiredMonth, prevTarget, prevView } from "../features/share/share";
import { captureUrl, getShare, markShareDone, type AdminReply } from "../lib/api";
import { useCanHover } from "../lib/media";
import { EXPIRED_STATE } from "../lib/session";
import type { ShareReply, ShareState } from "../../shared/api";
import { kstMdHm, lastDayLabel, monthName } from "../../shared/time";

const TOAST_MS = 2_400;
const LOAD_TIMEOUT_MS = 10_000;
type Act = "share" | "save" | "copy";

/**
 * S8 공유 미리보기 (A2·A3, design/mockup/src/screens/S8Share.tsx). 서버가 '전송 가능'·'완료'일 때만 요약 문구와 캡처를 내준다 (spec 4.4).
 * - 폰: [문구 복사하고 이미지 공유하기] 한 번 → 카톡에서 붙여넣기 안내. 공유창을 닫으면 행동으로 치지 않는다 (28번)
 * - PC(또는 이미지 파일 공유가 안 되는 폰): [이미지 저장] + [문구 복사]
 * - [보냈어요] 를 눌러야 완료 (27번: 기다림·연결 없음·실패·409 다시 받기). 불러오기는 25·26번, 403 은 24번
 * - ?month=<직전 달>: 서버가 보낼 수 있다고 준 직전 달(prev)과 같으면 그 달을 보낸다 (30·31번: [지난달] 배지, 안내 한 줄,
 *   질문·버튼·토스트에 달 이름). 보는 달도 직전 달도 아니면(열어 둔 사이 달이 바뀜) 36번 안내 카드만 보여주고 주소는 그대로 둔다.
 *   판정: 열 때, 다시 받기 타이머(직전 달이 바뀌는 시각), 직전 달 [보냈어요] 409
 */
export function SharePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const monthParam = search.get("month");
  const canHover = useCanHover();
  const [reply, setReply] = useState<AdminReply<ShareReply> | null>(null);
  const [body, setBody] = useState<ShareReply | null>(null); // 마지막으로 받은 공유 화면 (다시 받기가 실패해도 둔다)
  const [view, setView] = useState<ShareState | null>(null); // 화면의 공유 상태 (완료 표시·다시 보내기로 바뀐다)
  const [forbidden, setForbidden] = useState(false);
  const [acted, setActed] = useState<{ month: string; keys: Act[] } | null>(null); // 이 달에 한 저장·복사·공유 (다른 달로 바뀌면 버린다)
  const [marking, setMarking] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error"; at: number } | null>(null);
  const textBox = useRef<HTMLParagraphElement>(null);
  const loading = useRef<AbortController | null>(null);

  /** 공유 상태 받기 (10초 넘으면 끊는다). 성공하면 true */
  const load = useCallback(async () => {
    loading.current?.abort();
    const ctrl = new AbortController();
    loading.current = ctrl;
    const timer = window.setTimeout(() => ctrl.abort(), LOAD_TIMEOUT_MS);
    const r = await getShare(id, ctrl.signal);
    window.clearTimeout(timer);
    if (loading.current !== ctrl) return false;
    setReply(r);
    if (r.status === 200) {
      setBody(r.body);
      const target = prevTarget(r.body, monthParam);
      setView(target ? prevView(target) : r.body.share);
    }
    return r.status === 200;
  }, [id, monthParam]);
  useEffect(() => {
    void load();
    return () => loading.current?.abort();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toast]);

  const open = view?.state === "ready" || view?.state === "done";
  const target = body ? prevTarget(body, monthParam) : null;
  const isPrev = !!target && view?.month === target.month;
  const expired = body ? expiredMonth(body, monthParam) : null;
  const captureMonth = isPrev ? target.month : undefined;
  const fileName = body?.name && view ? (isPrev ? captureFileName(body.name, id, view.month) : `${id}-${view.month}.png`) : "";
  const capture = useCapture(id, fileName, open && body?.name != null && !expired, captureMonth);
  // 잠김이 열리는 시각·이번 달이 열리는 시각이 되면 한 번 다시 받는다 (S7 과 같은 규칙). 직전 달을 보는 동안에도 보는 달 기준
  const watched = isPrev || expired ? (body?.share ?? null) : view;
  const shares = useMemo(() => (watched ? [watched] : null), [watched]);
  useShareRefetch(shares, () => void load());
  const stage = useLoadStage(reply === null && !body, () => loading.current?.abort());

  if (reply?.status === 401) return <Navigate to="/" replace state={EXPIRED_STATE} />;
  if (reply?.status === 403 || forbidden) return <AdminForbidden />;
  const shell = (children: ReactNode) => (
    <BareShell badge="관리자" home="/admin">
      {children}
    </BareShell>
  );
  if (reply === null)
    return shell(
      <>
        <h1 className="sr-only">공유 화면을 불러오고 있어요</h1>
        <ShareSkeleton />
        <LoadingCard stage={stage} title="공유 화면을 불러오고 있어요" slowTitle="조금 더 걸리고 있어요" slowBody="인터넷이 느리면 시간이 더 걸려요." />
      </>,
    );
  if (!body || !view) return shell(<RetryState title="공유 화면을 불러오지 못했어요" onRetry={load} />);
  if (body.name === null)
    return shell(
      <>
        <h1 className="sr-only">공유 미리보기</h1>
        <EmptyState icon="inbox" title="아직 올린 장부가 없어요" action={<Button onClick={() => void navigate("/admin")}>관리자 대시보드</Button>} />
      </>,
    );

  const month = monthName(expired ?? view.month);
  const didAct = acted?.month === view.month ? acted.keys : [];
  const text = (isPrev ? target.summary : body.summary) ?? "";
  const file = capture.file;
  const noCapture = file === null;
  const hasFile = file instanceof File;
  const phone = !canHover;
  // 폰이라도 이미지 파일 공유가 안 되면 PC 와 같은 [이미지 저장] + [문구 복사] (states.md 10번)
  const canShareFiles = phone && (!hasFile || (navigator.canShare?.({ files: [file] }) ?? false));
  const say = (message: string, tone: "success" | "error" = "success") => setToast({ message, tone, at: Date.now() });
  const act = (key: Act) => {
    const m = view.month;
    setActed((a) => {
      const keys = a?.month === m ? a.keys : [];
      return { month: m, keys: keys.includes(key) ? keys : [...keys, key] };
    });
  };

  /** 복사 실패: 문구 상자를 전체 선택해 두고 직접 복사하라고 안내 (states.md 11번) */
  const copyFailed = () => {
    const el = textBox.current;
    if (el) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    say("복사하지 못했어요. 문구를 길게 눌러 직접 복사해 주세요.", "error");
  };
  const copyText = async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };
  const saveImage = () => {
    if (!hasFile || !capture.url) return;
    const a = document.createElement("a");
    a.href = capture.url;
    a.download = file.name;
    a.click();
    act("save");
    say("이미지를 저장했어요");
  };
  const shareOnPhone = async () => {
    if (!hasFile) return;
    // 복사와 공유창을 누름 안에서 바로 시작한다 (await 뒤에 부르면 iOS Safari 에서 사용자 활성화가 끝나 공유창이 막힐 수 있다)
    const copying = copyText();
    const sharing = navigator.share({ files: [file] }).then(
      () => "ok" as const,
      (e: unknown) => (e instanceof DOMException && e.name === "AbortError" ? ("cancel" as const) : ("fail" as const)),
    );
    const [copied, shared] = await Promise.all([copying, sharing]);
    // 공유창을 닫았으면 이미지를 안 보냈을 수 있어서 행동으로 치지 않는다. 본인이 닫은 거라 토스트도 없다 (28번)
    if (shared === "cancel") return;
    if (shared === "fail") return say("공유창을 열지 못했어요. 다시 눌러 주세요.", "error");
    act("share");
    if (copied) say("문구를 복사했어요 · 공유창을 열었어요");
    else copyFailed();
  };
  /** [보냈어요] → 완료 표시 (27번). 실패해도 이미 한 저장·복사 표시는 그대로 둬서 바로 다시 누를 수 있다 */
  const confirm = async () => {
    if (marking) return;
    if (!navigator.onLine) return say("인터넷에 연결되어 있지 않아요. 연결되면 다시 눌러 주세요.", "error");
    setMarking(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), LOAD_TIMEOUT_MS); // 응답 없이 걸려 있으면 10초에 끊고 실패로
    const r = await markShareDone(id, ctrl.signal, captureMonth);
    window.clearTimeout(timer);
    if (r.status !== 409) setMarking(false);
    if (r.status === 401) return void navigate("/", { replace: true, state: EXPIRED_STATE });
    if (r.status === 403) return setForbidden(true);
    if (r.status === 409) {
      // 그새 잠김·반영 필요로 바뀜: 상태를 한 번 다시 받아 그 화면으로. 받는 동안 버튼은 계속 기다림
      const ok = await load();
      setMarking(false);
      if (!ok) return say("완료로 표시하지 못했어요. 다시 눌러 주세요.", "error");
      setActed(null);
      // 직전 달: 그 달을 더 이상 보낼 수 없게 됨 → 안내 카드가 이유를 말한다 (36번)
      if (isPrev) return say(`${month} 정산은 보냈다고 표시하지 못했어요`, "error");
      return say("공유 상태가 바뀌었어요. 화면을 새로 불러왔어요.", "error");
    }
    if (r.status !== 200) return say("완료로 표시하지 못했어요. 다시 눌러 주세요.", "error");
    setActed(null);
    if (isPrev && r.body.prev) {
      setBody({ ...body, share: r.body.share, prev: { ...r.body.prev, summary: text } });
      setView(prevView(r.body.prev));
      return say(`${month} 정산을 보냈다고 표시했어요`);
    }
    setView(r.body.share);
    say("전송 완료로 표시했어요");
  };

  return shell(
    <>
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-2 pb-(--sl-gap-section) lg:pt-(--sl-gap-block)">
        <Link
          to="/admin"
          className="-ml-1 inline-flex min-h-(--sl-touch) w-fit items-center gap-1 text-body font-semibold text-gold underline-offset-4 hover:underline"
        >
          <Icon name="chevron-left" size={18} />
          관리자 대시보드
        </Link>
        <div className="flex flex-col gap-0.5">
          <p className="truncate text-body text-fg-muted">{body.name}</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title">{month} 정산 공유</h1>
            {isPrev && <Badge tone="gold">지난달</Badge>}
          </div>
          {isPrev && (
            <p className="mt-1 flex items-start gap-1.5 text-body text-fg-muted">
              <Icon name="info" size={18} className="mt-0.5 shrink-0" />
              지난달 정산이에요. 이미지와 문구 모두 {month} 기준({lastDayLabel(view.month)})이에요.
            </p>
          )}
        </div>

        {expired ? (
          <PrevExpired
            month={expired}
            nowPrev={body.prev?.month ?? null}
            onDashboard={() => void navigate("/admin")}
            onOpenPrev={() => {
              if (!body.prev) return;
              // 같은 화면에서 주소만 바뀌므로, 다시 받는 동안 이번 달 화면이 끼지 않게 바로 직전 달로
              setView(prevView(body.prev));
              void navigate(`/admin/share/${encodeURIComponent(id)}?month=${body.prev.month}`);
            }}
          />
        ) : !open ? (
          <div className="flex max-w-xl flex-col gap-(--sl-gap-block)">
            <Notice tone="ok" icon={view.state === "locked" ? "lock" : "monitor"} title={view.state === "locked" ? "아직 공유할 수 없어요" : "PC에서 반영이 필요해요"}>
              {view.state === "locked"
                ? `${month} 정산은 ${kstMdHm(view.opens_at).split(" ")[0]} 0시에 열려요. 말일 전에 실수로 보내지 않게 막아 뒀어요.`
                : `${month} 말일 이후에 내보낸 거래내역으로 PC에서 반영하면 공유할 수 있어요.`}
            </Notice>
            {view.state === "locked" && <ShareButton state="locked" month={month} unlockAt={view.opens_at} />}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-(--sl-gap-block) lg:grid-cols-[minmax(0,1fr)_26rem]">
            <Section title="보낼 이미지">
              {noCapture ? (
                <NoCapture />
              ) : file === undefined ? (
                <CapturePending />
              ) : file === "failed" ? (
                <CapturePending onReload={capture.reload} />
              ) : (
                <>
                  <img src={capture.url ?? undefined} alt="보낼 이미지" className="w-full rounded-md border border-line" />
                  <a
                    href={captureUrl(id, captureMonth)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 w-fit items-center gap-1 text-caption font-semibold text-gold underline-offset-4 hover:underline lg:min-h-8"
                  >
                    크게 보기
                    <Icon name="chevron-right" size={16} />
                  </a>
                </>
              )}
            </Section>

            <div className="flex flex-col gap-(--sl-gap-block)">
              {view.state === "done" && view.done_at && (
                <div className="flex flex-col gap-2">
                  <ShareButton
                    state="done"
                    month={month}
                    sentAt={kstMdHm(view.done_at)}
                    doneLabel={isPrev ? `${kstMdHm(view.done_at)} ${month} 전송 완료` : undefined}
                    onResend={() => setView({ ...view, state: "ready" })}
                  />
                  <p className="text-caption text-fg-muted">
                    {isPrev ? `이미 보낸 ${month} 정산이에요.` : "이미 보낸 정산이에요."} 다시 보내면 완료 시각이 새로 바뀌어요.
                  </p>
                </div>
              )}

              <Section title="보낼 문구">
                <p ref={textBox} className="rounded-md border border-line px-4 py-3 text-body whitespace-pre-wrap select-text">
                  {text}
                </p>
              </Section>

              {view.state === "ready" && (
                <Section title="보내는 순서">
                  <ol className="flex flex-col gap-3">
                    {canShareFiles ? (
                      <>
                        <Step n={1} done={didAct.includes("share")}>
                          <Button variant="primary" icon="share" className="w-full" disabled={!hasFile} onClick={() => void shareOnPhone()}>
                            문구 복사하고 이미지 공유하기
                          </Button>
                        </Step>
                        <Step n={2}>
                          <p className="text-body">카톡에서 단톡방을 골라 이미지를 보낸 다음, 입력창을 길게 눌러 문구를 붙여넣어 주세요.</p>
                        </Step>
                      </>
                    ) : (
                      <>
                        <Step n={1} done={didAct.includes("save")}>
                          <Button icon="download" className="w-full" disabled={!hasFile} onClick={saveImage}>
                            이미지 저장
                          </Button>
                          {isPrev && <p className="mt-1 pl-1 text-caption text-fg-muted">{fileName}</p>}
                        </Step>
                        <Step n={2} done={didAct.includes("copy")}>
                          <Button
                            icon="copy"
                            className="w-full"
                            disabled={noCapture}
                            onClick={async () => {
                              if (await copyText()) {
                                act("copy");
                                say("문구를 복사했어요");
                              } else copyFailed();
                            }}
                          >
                            문구 복사
                          </Button>
                        </Step>
                        <Step n={3}>
                          <p className="text-body">
                            {phone
                              ? "이미지를 저장한 다음, 카톡 단톡방에서 사진으로 보내고 문구를 붙여넣어 주세요."
                              : "PC 카톡에서 단톡방을 열고 저장한 이미지를 끌어다 놓은 다음, 입력창에 문구를 붙여넣어 주세요."}
                          </p>
                        </Step>
                      </>
                    )}
                  </ol>
                  <div className="flex flex-col gap-2 border-t border-line pt-(--sl-gap-block)">
                    <p className="text-card">{isPrev ? `${month} 정산을 단톡방에 보냈나요?` : "단톡방에 보냈나요?"}</p>
                    <Button variant="primary" disabled={didAct.length === 0 || noCapture} busy={marking} onClick={() => void confirm()}>
                      <BusyLabel
                        idle={
                          <>
                            <Icon name="check" size={18} />
                            {isPrev ? `${month} 정산 보냈어요` : "보냈어요"}
                          </>
                        }
                        busy="완료로 표시하고 있어요"
                        isBusy={marking}
                      />
                    </Button>
                    <p className="text-caption text-fg-muted">공유창을 열거나 문구를 복사한 것만으로는 완료되지 않아요.</p>
                  </div>
                </Section>
              )}
            </div>
          </div>
        )}
      </div>
      <Toast tone={toast?.tone} stamp={toast?.at} message={toast?.message ?? null} />
    </>,
  );
}

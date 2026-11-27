import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { BareShell } from "../app/BareShell";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Notice } from "../components/ui/Notice";
import { Section } from "../components/ui/Section";
import { Toast } from "../components/ui/Toast";
import { NoCapture } from "../features/share/components/NoCapture";
import { ShareButton } from "../features/share/components/ShareButton";
import { Step } from "../features/share/components/Step";
import { useCapture } from "../features/share/hooks/useCapture";
import { captureUrl, getShare, markShareDone, type AdminReply } from "../lib/api";
import { useCanHover } from "../lib/media";
import { EXPIRED_STATE } from "../lib/session";
import type { ShareReply, ShareState } from "../../shared/api";
import { kstMdHm, monthName } from "../../shared/time";

const TOAST_MS = 2_400;
type Act = "share" | "save" | "copy";

/**
 * S8 공유 미리보기 (A2·A3, design/mockup/src/screens/S8Share.tsx). 서버가 '전송 가능'·'완료'일 때만 요약 문구와 캡처를 내준다 (spec 4.4).
 * - 폰: [문구 복사하고 이미지 공유하기] 한 번 → 카톡에서 붙여넣기 안내
 * - PC(또는 이미지 파일 공유가 안 되는 폰): [이미지 저장] + [문구 복사]
 * - 어느 쪽이든 [보냈어요] 를 눌러야 완료 (공유창을 열거나 복사만 해서는 완료가 아님)
 */
export function SharePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canHover = useCanHover();
  const [reply, setReply] = useState<AdminReply<ShareReply> | null>(null);
  const [view, setView] = useState<ShareState | null>(null); // 화면의 공유 상태 (완료 표시·다시 보내기로 바뀐다)
  const [didAct, setDidAct] = useState<Act[]>([]);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error"; at: number } | null>(null);
  const textBox = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    void getShare(id, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      setReply(r);
      if (r.status === 200) setView(r.body.share);
    });
    return () => ctrl.abort();
  }, [id]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toast]);

  const body = reply?.status === 200 ? reply.body : null;
  const open = view?.state === "ready" || view?.state === "done";
  const capture = useCapture(id, `${id}-${view?.month ?? ""}.png`, open && body?.name != null);

  if (reply?.status === 401) return <Navigate to="/" replace state={EXPIRED_STATE} />;
  const shell = (children: ReactNode) => (
    <BareShell badge="관리자" home="/admin">
      {children}
    </BareShell>
  );
  // TODO(시안 대기, 디자이너 승인 완료): 불러오는 중·불러오기 실패·403 은 디자이너 커밋(states.md 21~28)이 오면 넣는다
  if (!body || !view) return shell(<h1 className="sr-only">공유 미리보기</h1>);
  if (body.name === null)
    return shell(
      <>
        <h1 className="sr-only">공유 미리보기</h1>
        <EmptyState icon="inbox" title="아직 올린 장부가 없어요" action={<Button onClick={() => void navigate("/admin")}>관리자 대시보드</Button>} />
      </>,
    );

  const month = monthName(view.month);
  const text = body.summary ?? "";
  const file = capture.file;
  const noCapture = file === null;
  const hasFile = file instanceof File;
  const phone = !canHover;
  // 폰이라도 이미지 파일 공유가 안 되면 PC 와 같은 [이미지 저장] + [문구 복사] (states.md 10번)
  const canShareFiles = phone && (!hasFile || (navigator.canShare?.({ files: [file] }) ?? false));
  const say = (message: string, tone: "success" | "error" = "success") => setToast({ message, tone, at: Date.now() });
  const act = (key: Act) => setDidAct((d) => (d.includes(key) ? d : [...d, key]));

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
    const sharing = navigator.share({ files: [file] }).catch(() => undefined);
    const [copied] = await Promise.all([copying, sharing]);
    // TODO(시안 대기): 공유창 취소는 행동으로 치지 않기·공유 실패 토스트 (디자이너 승인, states.md 28번 예정)
    act("share");
    if (copied) say("문구를 복사했어요 · 공유창을 열었어요");
    else copyFailed();
  };
  const confirm = async () => {
    // TODO(시안 대기): 저장 중 기다림·연결 없음·실패·거절 처리 (디자이너 승인, states.md 27번 예정)
    const r = await markShareDone(id);
    if (r.status === 401) return void navigate("/", { replace: true, state: EXPIRED_STATE });
    if (r.status !== 200) return;
    setView(r.body.share);
    setDidAct([]);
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
          <h1 className="text-title">{month} 정산 공유</h1>
        </div>

        {!open ? (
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
              ) : capture.url ? (
                <>
                  <img src={capture.url} alt="보낼 이미지" className="w-full rounded-md border border-line" />
                  <a
                    href={captureUrl(id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 w-fit items-center gap-1 text-caption font-semibold text-gold underline-offset-4 hover:underline lg:min-h-8"
                  >
                    크게 보기
                    <Icon name="chevron-right" size={16} />
                  </a>
                </>
              ) : (
                // TODO(시안 대기): 이미지 받는 중·받다가 실패 (디자이너 승인, states.md 25번 예정)
                <span className="sr-only">보낼 이미지</span>
              )}
            </Section>

            <div className="flex flex-col gap-(--sl-gap-block)">
              {view.state === "done" && view.done_at && (
                <div className="flex flex-col gap-2">
                  <ShareButton state="done" month={month} sentAt={kstMdHm(view.done_at)} onResend={() => setView({ ...view, state: "ready" })} />
                  <p className="text-caption text-fg-muted">이미 보낸 정산이에요. 다시 보내면 완료 시각이 새로 바뀌어요.</p>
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
                    <p className="text-card">단톡방에 보냈나요?</p>
                    <Button variant="primary" icon="check" disabled={didAct.length === 0 || !hasFile} onClick={() => void confirm()}>
                      보냈어요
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

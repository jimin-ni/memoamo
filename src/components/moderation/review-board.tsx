// AI 스크리닝 검토 화면 본문 (문서 11장). 관리자(/admin/moderation)와 방 주인(/creator/moderation)이 같이 쓴다.
// 보이는 범위는 listForReview가 쿼리에서 정한다.
import { listForReview, type ReviewEvent } from "@/lib/moderation/repo";
import type { Viewer } from "@/lib/session";
import { EventDecision, SanctionDecision, UnblockButton } from "./review-controls";
import { T } from "@/components/t";
import type { Bi } from "@/lib/i18n";

const KIND_LABEL: Record<ReviewEvent["kind"], Bi> = {
  abuse: { ko: "규칙 위반", en: "Rule violation" },
  contact: { ko: "연락처 공유", en: "Contact sharing" },
  self_harm: { ko: "확인 필요 (자해)", en: "Needs check (self-harm)" },
};

// 글이 쓰인 곳 (쪽지·방명록은 힙 방, 0013)
const SURFACE_LABEL: Record<string, Bi> = {
  chat: { ko: "채팅", en: "Chat" },
  note: { ko: "쪽지", en: "Letter" },
  guestbook: { ko: "방명록", en: "Guestbook" },
};

const STATUS_LABEL: Record<string, Bi> = {
  published: { ko: "공개", en: "Public" },
  blocked: { ko: "숨김", en: "Hidden" },
  held: { ko: "숨김 (검토 대기)", en: "Hidden (awaiting review)" },
  removed: { ko: "내림", en: "Taken down" },
};

const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

function eventLabel(e: ReviewEvent): Bi {
  if (e.ownerPost) return { ko: "방 주인 글 사후 확인", en: "Owner post, checked afterwards" };
  if (e.source === "report") return { ko: "신고", en: "Report" };
  if (e.kind === "abuse" && !e.countsAsStrike) return { ko: "오탐 위험 숨김 (경고 없음)", en: "Hidden, possible false positive (no warning)" };
  const k = KIND_LABEL[e.kind];
  return e.countsAsStrike ? { ko: `${k.ko} · 경고 1회`, en: `${k.en} · 1 warning` } : { ko: `${k.ko} · 경고 없음`, en: `${k.en} · no warning` };
}
const B = ({ t }: { t: Bi | undefined }) => (t ? <T ko={t.ko} en={t.en} /> : null);

export async function ReviewBoard({ viewer }: { viewer: Viewer }) {
  const data = await listForReview(viewer);
  const isAdmin = viewer.role === "admin";
  const pending = data.events.filter((e) => e.reviewStatus === "pending");
  const history = data.events.filter((e) => e.reviewStatus !== "pending");

  return (
    <div className="flex flex-col gap-6">
      <p className="text-xs text-ash">
        <T ko="이 화면에서 본 원문은 열람 기록으로 남아요. 사전 단어는 보이지 않고 근거 종류만 보여요." en="Viewing originals here is logged. Dictionary words aren’t shown, only the type of reason." />
      </p>

      {data.selfHarmPendingCount > 0 && (
        <section className="rounded-sm border border-ink bg-white p-4 text-sm">
          <T ko={`확인 필요(자해 관련) 글 ${data.selfHarmPendingCount}건이 검토를 기다려요.`} en={`${data.selfHarmPendingCount} posts needing a check (self-harm) are awaiting review.`} />{" "}
          {isAdmin ? <T ko="3~7일 안에 숨김 해제 또는 유지를 정해 주세요." en="Please decide to unhide or keep within 3–7 days." /> : <T ko="원문은 관리자만 봐요." en="Only admins see the original." />}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-ink">
          <T ko={`검토 대기 ${pending.length}건`} en={`Awaiting review: ${pending.length}`} />
        </h2>
        <EventList events={pending} decide />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-ink">
          <T ko={`차단 ${data.sanctions.length}건`} en={`Blocks: ${data.sanctions.length}`} />
        </h2>
        {data.sanctions.length === 0 && <p className="text-sm text-ash">
            <T ko="활성 차단이 없어요." en="No active blocks." />
          </p>}
        <ul className="flex flex-col gap-2">
          {data.sanctions.map((s) => (
            <li key={s.id} className="flex flex-col gap-1 rounded-sm bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-ink">{s.userName}</span>
                <span className="text-xs text-ash">
                  <B t={s.scope === "auto" ? { ko: "자동 차단", en: "Auto block" } : s.scope === "owner" ? { ko: "방 주인 차단", en: "Room owner block" } : { ko: "전체 차단", en: "Site-wide block" }} /> ·{" "}
                  <T ko={`경고 ${s.strikes}회`} en={`${s.strikes} warnings`} /> · {timeFormat.format(new Date(s.createdAt))}
                </span>
                {s.appealed && <span className="text-xs font-bold text-red-700">
                    <T ko="재검토 요청" en="Appeal requested" />
                  </span>}
                {s.scope === "auto" && (
                  <span className="text-xs text-ash">
                    {s.reviewStatus === "pending" ? <T ko="검토 대기" en="Awaiting review" /> : <T ko="유지" en="Kept" />}
                  </span>
                )}
              </div>
              {s.scope === "auto" ? (
                <SanctionDecision sanctionId={s.id} canUphold={s.reviewStatus === "pending"} />
              ) : (
                <UnblockButton sanctionId={s.id} />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium text-ink">
          <T ko={`기록 ${history.length}건`} en={`History: ${history.length}`} />
        </h2>
        <EventList events={history} decide={false} />
      </section>
    </div>
  );
}

function EventList({ events, decide }: { events: ReviewEvent[]; decide: boolean }) {
  if (events.length === 0)
    return (
      <p className="text-sm text-ash">
        <T ko="없어요." en="None." />
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {events.map((e) => (
        <li key={e.id} className="flex flex-col gap-1 rounded-sm bg-white p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ash">
            <span className="font-medium text-ink">{e.userName}</span>
            <span>{SURFACE_LABEL[e.surface] ? <B t={SURFACE_LABEL[e.surface]} /> : e.surface}</span>
            <span>
              <B t={eventLabel(e)} />
            </span>
            <span>{e.messageStatus ? <B t={STATUS_LABEL[e.messageStatus]} /> : ""}</span>
            <span>{timeFormat.format(new Date(e.createdAt))}</span>
          </div>
          <p className="whitespace-pre-wrap break-words text-ink">{e.body ?? <T ko="(원문 없음)" en="(no original)" />}</p>
          {e.reasons.length > 0 && <p className="text-[11px] text-ash">
              <T ko="근거" en="Reasons" />: {e.reasons.join(", ")}
            </p>}
          {decide && <EventDecision eventId={e.id} ownerPost={e.ownerPost} />}
        </li>
      ))}
    </ul>
  );
}

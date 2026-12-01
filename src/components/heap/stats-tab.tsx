"use client";

import { useEffect, useState } from "react";
import { useTx } from "@/lib/i18n/use-localize";

// 꾸미기 CREATOR TOOLS 의 통계 섹션 (DECISIONS M). 7일과 30일을 따로 펼쳐, 그 기간에 방문자가 연 링크와 카드를 많은 순서로 보여 준다.
// 숫자는 근사값이다. 주인 본인의 열람은 세지 않는다. 읽기는 주인 전용 GET 라우트(api/heap/rooms/[roomId]/opens)가 한다.

type LinkRow = { target: string; opens: number };
type ReelRow = { target: string; opens: number; title?: string };
type Stats = { links: LinkRow[]; reels: ReelRow[] };

const DAYS = [7, 30] as const;

// 앞의 https://, www., mailto: 를 떼고 길면 줄인다. 전체 주소는 title 로 둔다.
function shortLink(u: string): string {
  const t = u.replace(/^(https?:\/\/(www\.)?|mailto:)/i, "").replace(/\/$/, "");
  return t.length > 48 ? `${t.slice(0, 47)}…` : t;
}

function RankList({ heading, rows }: { heading: string; rows: { key: string; label: string; full: string; opens: number }[] }) {
  const tx = useTx();
  return (
    <section className="ed-rank">
      <h5 className="ed-h5">{heading}</h5>
      {rows.length === 0 ? (
        <p className="note">{tx("아직 열어 본 사람이 없어요", "No one has opened these yet")}</p>
      ) : (
        <ol>
          {rows.map((r, i) => (
            <li key={r.key}>
              <span className="ed-rank-n">{i + 1}</span>
              <span className="ed-rank-t" title={r.full}>
                {r.label}
              </span>
              <b>{tx(`${r.opens}회`, `${r.opens}×`)}</b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// 기간 하나: 접힌 줄(LINKS & CARDS)을 누르면 펼치고, 처음 펼칠 때 읽는다.
function Period({ roomUuid, days }: { roomUuid: string; days: (typeof DAYS)[number] }) {
  const tx = useTx();
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<{ stats?: Stats; error?: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    fetch(`/api/heap/rooms/${encodeURIComponent(roomUuid)}/opens?days=${days}`, { cache: "no-store", signal: ac.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as Partial<Stats>;
        setRes({ stats: { links: Array.isArray(d.links) ? d.links : [], reels: Array.isArray(d.reels) ? d.reels : [] } });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        console.warn("[heap-room] 통계를 읽지 못했어요", e);
        setRes({ error: "load-failed" });
      });
    return () => ac.abort();
  }, [roomUuid, days, open]);

  const stats = res?.stats ?? null;
  return (
    <div className="ed-period">
      <h4 className="ed-h4">{tx(`${days}일`, `${days} days`)}</h4>
      <div className="ed-acc">
        <button type="button" className="ed-acc-h" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{tx("링크와 카드", "Links & cards")}</span>
          <i aria-hidden="true" />
        </button>
        {open && (
          <div className="ed-acc-b">
            {res?.error ? (
              <p className="note ed-bad" role="status">
                {tx("통계를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.", "Couldn’t load stats. Please try again in a moment.")}
              </p>
            ) : !stats ? (
              <p className="note" role="status">
                {tx("불러오는 중…", "Loading…")}
              </p>
            ) : (
              <>
                <RankList heading={tx("링크", "Links")} rows={stats.links.map((r) => ({ key: r.target, label: shortLink(r.target), full: r.target, opens: r.opens }))} />
                <RankList heading={tx("카드", "Cards")} rows={stats.reels.map((r) => ({ key: r.target, label: r.title || r.target, full: r.target, opens: r.opens }))} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function StatsTab({ roomUuid }: { roomUuid: string }) {
  const tx = useTx();
  return (
    <div className="ed-stats">
      <p className="note ed-secnote">{tx("방문자가 연 횟수 · 내가 연 것은 빼요", "Times visitors opened · your own opens aren’t counted")}</p>
      {DAYS.map((d) => (
        <Period key={d} roomUuid={roomUuid} days={d} />
      ))}
    </div>
  );
}

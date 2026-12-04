import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { heapReels, heapRoomFeaturedShort } from "@/lib/schema";
import { excludedReelKeys, type HeapLayout } from "@/lib/heap/repo";
import { getYoutubeClient } from "@/lib/heap/import";

// 방 이동 창의 폴라로이드(heap-room.tsx)에 보이는 쇼츠 한 편: 지금 방의 가장 최근 유튜브 쇼츠(세로 영상)의 썸네일, 제목, 올린 날짜, 조회수.
// 한 달에 한 번만 다시 고른다. 이번 달(한국 시간)에 고른 것이 있으면 그대로 쓰고, 없으면 heap_reels 에서 새로 고르고
// 조회수를 YouTube 에서 다시 읽어(키가 있으면, 1유닛) heap_room_featured_short(0018)에 남긴다.
// 표가 없는 DB(마이그레이션 전)에서는 매번 heap_reels 에서 고르고 DB 의 조회수를 쓴다 (YouTube 는 부르지 않는다).
// 무엇이 실패해도 방 화면은 떠야 하므로 던지지 않는다.

export type FeaturedShort = {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  publishedAt: string | null;
  viewCount: number | null;
};

const monthFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit" });
const seoulMonth = (d: Date) => monthFmt.format(d).slice(0, 7);

async function pickLatestShort(roomId: string, layout: HeapLayout) {
  const excluded = excludedReelKeys(layout);
  const rows = await db
    .select({
      externalId: heapReels.externalId,
      title: heapReels.title,
      thumbnailUrl: heapReels.thumbnailUrl,
      publishedAt: heapReels.publishedAt,
      viewCount: heapReels.viewCount,
    })
    .from(heapReels)
    .where(
      and(
        eq(heapReels.roomId, roomId),
        eq(heapReels.platform, "youtube"),
        eq(heapReels.wide, false),
        excluded.length > 0 ? notInArray(sql`${heapReels.platform} || ':' || ${heapReels.externalId}`, excluded) : undefined,
      ),
    )
    .orderBy(sql`${heapReels.publishedAt} desc nulls last`, desc(heapReels.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

// YouTube 의 지금 조회수. 키가 없거나 실패하면 null
async function freshViewCount(videoId: string): Promise<number | null> {
  const client = getYoutubeClient();
  if (!client) return null;
  try {
    const res = await client.get("videos", { part: "statistics", id: videoId, maxResults: "1" });
    const n = Number(res?.items?.[0]?.statistics?.viewCount);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

const toDto = (r: { externalId: string; title: string; thumbnailUrl: string | null; publishedAt: Date | null; viewCount: number | null }): FeaturedShort => ({
  id: r.externalId,
  title: r.title,
  thumbnailUrl: r.thumbnailUrl,
  publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
  viewCount: r.viewCount,
});

export async function getFeaturedShort(roomId: string, layout: HeapLayout, now: Date = new Date()): Promise<FeaturedShort | null> {
  const month = seoulMonth(now);
  let saved: typeof heapRoomFeaturedShort.$inferSelect | null | undefined;
  try {
    saved = (await db.select().from(heapRoomFeaturedShort).where(eq(heapRoomFeaturedShort.roomId, roomId)).limit(1))[0] ?? null;
  } catch {
    saved = undefined; // 표가 없다 (0018 전)
  }
  if (saved && saved.month === month) return toDto(saved);

  let latest: Awaited<ReturnType<typeof pickLatestShort>>;
  try {
    latest = await pickLatestShort(roomId, layout);
  } catch {
    return saved ? toDto(saved) : null;
  }
  if (!latest) return null;
  if (saved === undefined) return toDto(latest);

  const viewCount = (await freshViewCount(latest.externalId)) ?? latest.viewCount;
  const row = { ...latest, viewCount, month };
  try {
    await db
      .insert(heapRoomFeaturedShort)
      .values({ roomId, ...row })
      .onConflictDoUpdate({ target: heapRoomFeaturedShort.roomId, set: { ...row, updatedAt: sql`now()` } });
  } catch {
    // 남기지 못해도 이번에는 보여 준다. 다음에 열 때 다시 고른다
  }
  return toDto(row);
}

import Link from "next/link";
import { Suspense } from "react";
import { getViewer } from "@/lib/session";
import {
  listChangedRoomSlugs,
  listFeaturedRooms,
  listFollowedRooms,
  searchRooms,
  type HeapRoomCard,
} from "@/lib/heap/repo";
import { HEAP_FUNNEL_POLICY } from "@/lib/heap/policy";
import { normalizeSearchQuery } from "@/lib/heap/search";
import { RoomCard } from "@/components/heap-funnel/room-card";
import { FollowedRooms } from "@/components/heap-funnel/followed-rooms";
import { RoomsSearch } from "@/components/heap-funnel/rooms-search";
import { T } from "@/components/t";

// 미니홈 목록. 시참 플랫폼 화면의 틀(제목 아래 가로 줄, 그 아래 카드 격자)을 따른다.
// 위: 따라가는 방(로그인한 사람만). 아래: 추천 방. 맨 위: 검색 상자.
// 검색은 주소의 ?q= 로 한다. 로그인 전에도 추천 방과 검색을 쓸 수 있다.
// searchParams와 세션은 요청 시점 값이라 Suspense 안에서 읽는다 (cacheComponents).
type RoomsPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};


function RoomGrid({ rooms }: { rooms: HeapRoomCard[] }) {
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rooms.map((room) => (
        <RoomCard key={room.slug} room={room} />
      ))}
    </div>
  );
}

async function RoomsContent({ searchParams }: RoomsPageProps) {
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = normalizeSearchQuery(rawQuery);

  const viewer = await getViewer();
  const [followed, changed, featured, results] = await Promise.all([
    viewer ? listFollowedRooms(viewer.id) : null,
    viewer ? listChangedRoomSlugs(viewer.id) : [],
    listFeaturedRooms(HEAP_FUNNEL_POLICY.featuredSlugs),
    query ? searchRooms(query) : null,
  ]);
  const changedSlugs = new Set(changed);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-[1.2] font-medium text-ink">
            <T ko="미니홈 · 크리에이터의 방" en="Rooms · creators’ spaces" />
          </h1>
          <p className="mt-1 text-ash">
            <T ko="크리에이터가 지난 영상을 쌓아 둔 방입니다. 방에 들어가 둘러보고 방명록을 남겨 보세요." en="Rooms where creators pile up their past videos. Step inside, look around and sign the guestbook." />
          </p>
        </div>
        {viewer?.role === "creator" && (
          <Link href="/room/me" className="inline-flex h-[35px] items-center justify-center rounded-sm border border-black bg-ink px-3 text-sm font-bold uppercase text-white hover:bg-ink-soft">
            <T ko="내 미니홈" en="My room" />
          </Link>
        )}
      </div>

      <RoomsSearch query={query ?? ""} maxLength={HEAP_FUNNEL_POLICY.roomsSearchQueryMaxChars} />

      {results && (
        <section className="mt-8">
          <h2 className="text-lg font-medium text-ink">
            <T ko="검색 결과" en="Search results" />
          </h2>
          {results.length > 0 ? (
            <RoomGrid rooms={results} />
          ) : (
            <p className="mt-3 text-sm text-ash">
              <T ko="찾는 방이 없어요. 다른 이름으로 검색해 보세요." en="No rooms found. Try another name." />
            </p>
          )}
        </section>
      )}

      {followed && (
        <div className="mt-10">
          <FollowedRooms
            title={followed.source === "joined" ? <T ko="따라가는 방" en="Rooms you follow" /> : <T ko="다녀간 방" en="Rooms you visited" />}
            hasDots={followed.rooms.some((room) => changedSlugs.has(room.slug))}
          >
            {followed.rooms.length > 0 ? (
              <div className="mt-3 flex gap-4 overflow-x-auto pb-2">
                {followed.rooms.map((room) => (
                  <RoomCard key={room.slug} room={room} changed={changedSlugs.has(room.slug)} compact />
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ash">
                <T ko="아직 따라가는 방이 없어요. 크리에이터의 버블에 참여하거나 방을 한 번 방문하면 여기에 모여요." en="No rooms yet. Join a creator’s Bubble or visit a room and it will show up here." />
              </p>
            )}
          </FollowedRooms>
        </div>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-medium text-ink">
          <T ko="추천 방" en="Featured rooms" />
        </h2>
        {featured.length > 0 ? (
          <RoomGrid rooms={featured} />
        ) : (
          <p className="mt-3 text-sm text-ash">
            <T ko="추천 방이 아직 없어요." en="No featured rooms yet." />
          </p>
        )}
      </section>
    </>
  );
}

export default function RoomsPage({ searchParams }: RoomsPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <Suspense fallback={<div className="h-64" />}>
        <RoomsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

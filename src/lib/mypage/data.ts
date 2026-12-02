// 마이페이지에 보일 값 전부 (계정, 크리에이터 값, 차단 목록). /mypage 화면과 방 위에 띄우는 마이페이지가 함께 쓴다.
// 화면으로 보내는 값이라 날짜는 ISO 글로 바꾼다 (서버 액션 응답도 그대로 쓸 수 있다).
import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getOpenBubbleRoomId, getRoomByCreator, getVisitCounts, listCreatorChannels } from "@/lib/heap/repo";
import { getNoteCounts } from "@/lib/heap/notes-repo";
import { listMyBlocks } from "@/lib/heap/blocks-repo";
import { getRoom } from "@/lib/bubble/repo";
import type { MyPageData, MyCreatorData } from "@/components/mypage/my-book";

// 로그인하지 않았으면 null
export async function loadMyPageData(): Promise<MyPageData | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { user } = session;
  const role = (user as { role?: string | null }).role ?? null;

  // 방은 역할과 상관없이 만들 수 있으므로 누구나 방을 찾아 본다. 대화방(chat)은 크리에이터·관리자만 연다.
  const canChat = role === "creator" || role === "admin";
  const [blocks, room] = await Promise.all([listMyBlocks(user.id), getRoomByCreator(user.id)]);
  let creator: MyCreatorData | null = null;
  if (canChat || room) {
    const [openRoomId, channels] = await Promise.all([
      canChat ? getOpenBubbleRoomId(user.id) : null,
      listCreatorChannels(user.id),
    ]);
    const [visits, notes, chatRoom] = await Promise.all([
      room ? getVisitCounts(room.id) : { today: 0, total: 0 },
      room ? getNoteCounts(room.id, user.id) : { received: 0, unread: 0, replied: 0 },
      openRoomId ? getRoom(openRoomId, user.id) : null,
    ]);
    creator = {
      room: room && { slug: room.slug, name: room.name },
      visits,
      notes,
      chat: canChat ? { openRoomId, members: chatRoom?.member_count ?? 0 } : null,
      channels: channels.map((c) => ({ platform: c.platform, title: c.title, url: c.channelUrl })),
    };
  }

  return {
    account: {
      name: user.name,
      email: user.email,
      role,
      isAdmin: role === "admin",
    },
    creator,
    blocks: blocks.map((b) => ({ ...b, createdAt: b.createdAt.toISOString() })),
  };
}

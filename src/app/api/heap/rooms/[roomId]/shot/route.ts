import { getRoomShot } from "@/lib/heap/repo";

// 방 사진 한 장 (방 이동 창의 방 카드 그림). roomId 는 방의 slug.
// 방 주인이 꾸미기를 저장하면 다시 찍는다. 주소의 ?v=<찍은 시각> 이 바뀌므로 길게 캐시해도 된다.
// 사진이 없으면 처음 일괄 촬영본(public/heap/shots/<slug>.webp)으로 보낸다.
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export async function GET(_request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  if (!SLUG_PATTERN.test(roomId)) return new Response(null, { status: 404 });
  const shot = await getRoomShot(roomId);
  if (!shot) return new Response(null, { status: 307, headers: { Location: `/heap/shots/${roomId}.webp`, "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(shot.image), {
    headers: {
      "Content-Type": shot.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

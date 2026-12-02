import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getRoomBySlug, getRoomShot } from "@/lib/heap/repo";

// 방 링크를 메신저나 SNS에 붙였을 때 뜨는 미리보기 사진 (#173).
// 방 사진 위에 반투명 덮개를 깔고 방 이름을 얹는다. 유튜브 썸네일은 받지 않는다:
// 미리보기 안의 로고는 누를 수 없어 출처 표시를 지킬 수 없고, 메신저가 이 그림을 저장해 둔다.
// 방 사진은 저장해 둔 것(heap_room_shots)을 먼저 쓰고, 없으면 public/heap/shots/<slug>.webp, 그것도 없으면 종이 바탕만 깐다.
// 글꼴은 ImageResponse 기본 글꼴(라틴 글자)뿐이다. 방 이름에 다른 글자가 있으면 방 주소(slug)를 쓴다.

export const alt = "크리에이터의 미니홈";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#efe6d6";
const OLIVE_SHADE = "rgba(86, 83, 68, 0.55)";
// 기본 글꼴로 그릴 수 있는 글자 (인쇄 가능한 ASCII)
const LATIN = /^[\x20-\x7E]+$/;

// 방 사진은 webp 로 저장돼 있는데 ImageResponse 는 webp 를 그리지 못하고 말없이 빼 버린다 (2026-12-02 확인).
// 그래서 sharp 로 미리보기 크기의 jpeg 로 바꾼다. sharp 는 Next 가 함께 설치하는 선택 의존성이라, 없으면 사진 없이 그린다.
async function roomShot(slug: string): Promise<string | null> {
  let source: Buffer | null = (await getRoomShot(slug))?.image ?? null;
  if (!source) {
    try {
      source = await readFile(join(process.cwd(), "public/heap/shots", `${slug}.webp`));
    } catch {
      return null;
    }
  }
  try {
    const { default: sharp } = await import("sharp");
    const jpeg = await sharp(source).resize(size.width, size.height, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const room = await getRoomBySlug(roomId);
  const shot = room ? await roomShot(room.slug) : null;
  const name = room ? (LATIN.test(room.name.trim()) ? room.name.trim() : room.slug) : "memoamo";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: PAPER }}>
        {shot && (
          // eslint-disable-next-line @next/next/no-img-element -- ImageResponse(Satori)는 img 만 그린다
          <img src={shot} width={size.width} height={size.height} style={{ position: "absolute", top: 0, left: 0 }} alt="" />
        )}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: size.width,
            height: size.height,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: OLIVE_SHADE,
            color: PAPER,
            fontSize: 88,
            padding: "0 80px",
            textAlign: "center",
          }}
        >
          {name}
        </div>
      </div>
    ),
    size,
  );
}

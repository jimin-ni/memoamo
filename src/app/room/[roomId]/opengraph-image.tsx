import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getRoomBySlug, getRoomShot } from "@/lib/heap/repo";
import { LOGO_PATHS } from "@/components/brand/logo";
import coverage from "./og-fonts/coverage.json";

// 방 링크를 메신저나 SNS에 붙였을 때 뜨는 미리보기 카드 (#173).
// 방 사진을 카드 가득 깔고 갈색 막을 덮은 뒤, 왼쪽 위에 흰 memoamo 로고, 가운데에 방 이름을 크게 쓴다 (디자인 시안: lovesoo, 2026-12-03).
// 방 사진은 방을 카드 가득 차게 키워 자른다 (ZOOM, FOCUS_Y). 방 사진이 방 이동 창의 방 카드와 같은 사진이라,
// 방 주인이 꾸미기를 저장하고 방으로 돌아올 때 새로 찍히면(heap-room.tsx 의 heap:shot) 이 카드도 따라 바뀐다.
// 유튜브 썸네일은 따로 받지 않는다: 미리보기 안의 로고는 누를 수 없어 출처 표시를 지킬 수 없고, 메신저가 이 그림을 저장해 둔다.
// 방 사진은 저장해 둔 것(heap_room_shots)을 먼저 쓰고, 없으면 public/heap/shots/<slug>.webp, 그것도 없으면 갈색 바탕만 둔다.
// 방 이름의 영문·숫자는 시안의 굵고 좁은 글꼴(Oswald SemiBold), 한글 등 나머지는 사이트 제목 글꼴(카페24 PRO Slim Max)로 쓴다.
// 영문은 시안처럼 대문자로 바꾼다. 카페24 글꼴은 WOFF 로 바꾼 것이다 (ImageResponse 는 woff2 를 읽지 못한다).
// 카페24 글꼴에 없는 글자가 이름에 있으면 방 주소(slug)를 쓴다.

export const alt = "크리에이터의 미니홈";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const VEIL = "rgba(69, 20, 0, 0.5)"; // #451400, 50%
const BLANK = "#3a2418"; // 방 사진이 없을 때의 바탕
// 방 사진을 키우는 배율과, 잘라 낼 칸의 세로 가운데(사진 높이에 대한 비율). 방 화면 구도에서 방이 카드 가로를 꽉 채우게 맞춘 값이다.
const ZOOM = 1.24;
const FOCUS_Y = 0.46;

const fontDir = join(process.cwd(), "src/app/room/[roomId]/og-fonts");
const fonts = Promise.all([readFile(join(fontDir, "Oswald-SemiBold.woff")), readFile(join(fontDir, "Cafe24PROSlimMax.woff"))]);

// 카페24 PRO Slim Max(와 Fit) 에 있는 글자의 [시작, 끝] 목록 (og-fonts/coverage.json, 글꼴 파일에서 뽑았다)
const RANGES = coverage as [number, number][];
function covered(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    let lo = 0;
    let hi = RANGES.length - 1;
    let hit = false;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cp < RANGES[mid][0]) hi = mid - 1;
      else if (cp > RANGES[mid][1]) lo = mid + 1;
      else {
        hit = true;
        break;
      }
    }
    if (!hit) return false;
  }
  return true;
}

// 방 이름의 글자 크기. 가로 1000px 안에 두 줄까지 들어가게 길이로 고른다.
function nameSize(name: string): number {
  const n = [...name].length;
  if (n <= 8) return 128;
  if (n <= 12) return 108;
  if (n <= 18) return 84;
  return 64;
}

// 방 사진은 webp 로 저장돼 있는데 ImageResponse 는 webp 를 그리지 못하고 말없이 빼 버린다 (2026-12-02 확인).
// 그래서 sharp 로 방 쪽을 잘라 카드 크기의 jpeg 로 바꾼다. sharp 는 Next 가 함께 설치하는 선택 의존성이라, 없으면 사진 없이 그린다.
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
    const { width: w, height: h } = await sharp(source).metadata();
    if (!w || !h) return null;
    // 카드 비율(1200:630)의 칸을 사진 너비의 1/ZOOM 로 잡는다. 사진이 그보다 납작하면 높이에 맞춘다.
    let cw = Math.round(w / ZOOM);
    let ch = Math.round((cw * size.height) / size.width);
    if (ch > h) {
      ch = h;
      cw = Math.round((ch * size.width) / size.height);
    }
    const left = Math.round((w - cw) / 2);
    const top = Math.min(h - ch, Math.max(0, Math.round(h * FOCUS_Y - ch / 2)));
    const jpeg = await sharp(source)
      .extract({ left, top, width: cw, height: ch })
      .resize(size.width, size.height)
      .jpeg({ quality: 86 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const room = await getRoomBySlug(roomId);
  const [oswald, maxFont] = await fonts;
  const shot = room ? await roomShot(room.slug) : null;

  const rawName = room?.name.replace(/\s+/g, " ").trim() ?? "";
  const name = (room ? (rawName && covered(rawName) ? rawName : room.slug) : "memoamo").toUpperCase();

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: BLANK }}>
        {shot && (
          // eslint-disable-next-line @next/next/no-img-element -- ImageResponse(Satori)는 img 만 그린다
          <img src={shot} width={size.width} height={size.height} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        )}
        <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", background: VEIL, display: "flex" }} />
        <svg
          width={120}
          height={57}
          viewBox="0 0 84 40"
          fill="#ffffff"
          style={{ position: "absolute", left: 73, top: 61 }}
        >
          {LOGO_PATHS.map((d) => (
            <path key={d.slice(0, 24)} d={d} />
          ))}
        </svg>
        <div
          style={{
            position: "absolute",
            left: 100,
            top: 0,
            width: 1000,
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontFamily: "Oswald, Cafe24 Max",
            fontSize: nameSize(name),
            lineHeight: 1.15,
            color: "#ffffff",
          }}
        >
          {name}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Oswald", data: oswald, style: "normal", weight: 600 },
        { name: "Cafe24 Max", data: maxFont, style: "normal", weight: 600 },
      ],
    },
  );
}

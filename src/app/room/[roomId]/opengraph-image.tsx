import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getRoomBySlug, getRoomShot } from "@/lib/heap/repo";
import { LOGO_PATHS } from "@/components/brand/logo";
import coverage from "./og-fonts/coverage.json";

// 방 링크를 메신저나 SNS에 붙였을 때 뜨는 미리보기 카드 (#173).
// 명함처럼 나눈다: 왼쪽 종이 칸에 memoamo 로고, 방 이름, 방 소개 한 줄, 방 주소. 오른쪽은 방 사진을 그대로 보인다.
// 유튜브 썸네일은 따로 받지 않는다: 미리보기 안의 로고는 누를 수 없어 출처 표시를 지킬 수 없고, 메신저가 이 그림을 저장해 둔다.
// 방 사진 속에 작게 찍힌 액자·TV 는 썸네일로 읽히지도 쓰이지도 않는다 (Yoon 판정 2026-12-02).
// 방 사진은 저장해 둔 것(heap_room_shots)을 먼저 쓰고, 없으면 public/heap/shots/<slug>.webp, 그것도 없으면 올리브 칸만 둔다.
// 글꼴은 사이트 제목 글꼴(카페24 PRO Slim)을 WOFF 로 바꾼 것이다 (ImageResponse 는 woff2 를 읽지 못한다).
// 이 글꼴에 없는 글자가 이름에 있으면 방 주소(slug)를 쓰고, 소개에 있으면 소개를 뺀다.

export const alt = "크리에이터의 미니홈";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#efe6d6";
const INK = "#2f2c24";
const OLIVE = "#565344";
const CLAY = "#A6613C";
const PANEL_W = 440;
const PHOTO_W = size.width - PANEL_W;

const fontDir = join(process.cwd(), "src/app/room/[roomId]/og-fonts");
const fonts = Promise.all([readFile(join(fontDir, "Cafe24PROSlimMax.woff")), readFile(join(fontDir, "Cafe24PROSlimFit.woff"))]);

// 두 글꼴 모두에 있는 글자의 [시작, 끝] 목록 (og-fonts/coverage.json, 글꼴 파일에서 뽑았다)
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

// 글자 수(코드포인트)로 자르고 말줄임표를 붙인다
function clip(text: string, max: number): string {
  const chars = [...text];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : text;
}

// 방 이름의 글자 크기. 왼쪽 칸(가로 312px)에 두 줄 안으로 들어가게 길이로 고른다.
function nameSize(name: string): number {
  const n = [...name].length;
  if (n <= 6) return 76;
  if (n <= 10) return 60;
  if (n <= 16) return 48;
  return 40;
}

// 방 사진은 webp 로 저장돼 있는데 ImageResponse 는 webp 를 그리지 못하고 말없이 빼 버린다 (2026-12-02 확인).
// 그래서 sharp 로 사진 칸 크기의 jpeg 로 바꾼다. sharp 는 Next 가 함께 설치하는 선택 의존성이라, 없으면 사진 없이 그린다.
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
    const jpeg = await sharp(source).resize(PHOTO_W, size.height, { fit: "cover" }).jpeg({ quality: 84 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

// 카드에 적는 주소: 사이트 주소(BETTER_AUTH_URL)의 호스트 + /room/<slug>
function roomAddress(slug: string | null): string {
  let host = "memoamo.xyz";
  try {
    if (process.env.BETTER_AUTH_URL) host = new URL(process.env.BETTER_AUTH_URL).host;
  } catch {}
  return slug ? `${host}/room/${slug}` : host;
}

export default async function Image({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const room = await getRoomBySlug(roomId);
  const [maxFont, fitFont] = await fonts;
  const shot = room ? await roomShot(room.slug) : null;

  const rawName = room?.name.trim() ?? "";
  const name = room ? (rawName && covered(rawName) ? rawName : room.slug) : "memoamo";
  const rawBlurb = (room?.blurb ?? "").replace(/\s+/g, " ").trim();
  const blurb = rawBlurb && covered(rawBlurb) ? clip(rawBlurb, 44) : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER }}>
        <div
          style={{
            width: PANEL_W,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px 52px",
          }}
        >
          <svg width={126} height={60} viewBox="0 0 84 40" fill={OLIVE}>
            {LOGO_PATHS.map((d) => (
              <path key={d.slice(0, 24)} d={d} />
            ))}
          </svg>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontFamily: "Cafe24 Max",
                fontSize: nameSize(name),
                lineHeight: 1.12,
                letterSpacing: "-0.01em",
                color: INK,
                display: "flex",
              }}
            >
              {name}
            </div>
            {blurb && (
              <div
                style={{
                  fontFamily: "Cafe24 Fit",
                  fontSize: 26,
                  lineHeight: 1.35,
                  color: OLIVE,
                  marginTop: 18,
                  display: "flex",
                }}
              >
                {blurb}
              </div>
            )}
          </div>
          <div style={{ fontFamily: "Cafe24 Fit", fontSize: 22, color: CLAY, display: "flex" }}>{roomAddress(room?.slug ?? null)}</div>
        </div>
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- ImageResponse(Satori)는 img 만 그린다
          <img src={shot} width={PHOTO_W} height={size.height} alt="" />
        ) : (
          <div style={{ width: PHOTO_W, height: "100%", background: OLIVE, display: "flex" }} />
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cafe24 Max", data: maxFont, style: "normal", weight: 700 },
        { name: "Cafe24 Fit", data: fitFont, style: "normal", weight: 400 },
      ],
    },
  );
}

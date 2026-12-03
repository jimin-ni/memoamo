// 버블 대화 규칙. 숫자를 바꿀 때는 이 파일만 고치면 된다.
import { extendedMax } from "@/lib/payment/policy";

export const BUBBLE_POLICY = {
  // 글자 수는 한글 기준으로 센다(코드포인트 단위).
  subscriberMaxChars: 200,
  creatorMaxChars: 500,

  // 본인이 보낸 메시지를 지울 수 있는 시간
  deleteWindowMs: 10 * 60 * 1000,

  // 도배 방지: 연속 전송 간격과 시간창당 최대 개수
  minIntervalMs: 10 * 1000,
  windowMs: 10 * 60 * 1000,
  maxPerWindow: 15,

  // AI 미리보기에 넣는 최근 대화 개수와 메시지당 자르는 길이
  previewContextMessages: 10,
  previewContextCharsPerMessage: 200,

  // 구독자가 입력을 멈추고 이만큼 지나면 크리에이터 예상 반응을 요청한다.
  previewDebounceMs: 3000,

  // 크리에이터 톡: 대화 하나에 들어갈 수 있는 최대 인원(본인 포함)과 크리에이터 목록에 보일 최대 수.
  // 글자 수, 삭제 시간, 전송 제한은 위 크리에이터 값과 같은 규칙을 쓴다.
  talkMaxMembers: 20,
  talkDirectoryLimit: 50,
} as const;

// 글자 수 한도는 역할이 아니라 자기 방인지로 나눈다. 방 주인은 creatorMaxChars,
// 그 밖(다른 크리에이터의 방에 간 크리에이터 포함)은 subscriberMaxChars.
export function maxCharsFor(isRoomOwner: boolean): number {
  return isRoomOwner ? BUBBLE_POLICY.creatorMaxChars : BUBBLE_POLICY.subscriberMaxChars;
}

// EXTEND LIMIT 를 반영한 보낼 수 있는 길이. 남은 횟수(credits)가 있으면 기본 한도의 두 배, DB 가 받는 500자까지.
// extendFrom: 이 길이를 넘으면 EXTEND 를 하나 쓴다 (늘릴 수 없으면 null). 방 주인은 이미 500자라 늘지 않는다
export function bubbleLimits(isRoomOwner: boolean, credits: number): { maxChars: number; extendFrom: number | null; extendLeft: number } {
  const base = maxCharsFor(isRoomOwner);
  const ext = extendedMax(base, BUBBLE_POLICY.creatorMaxChars);
  if (credits <= 0 || ext <= base) return { maxChars: base, extendFrom: null, extendLeft: credits };
  return { maxChars: ext, extendFrom: base, extendLeft: credits };
}

export function validateBody(
  raw: string,
  maxChars: number,
): { ok: true; body: string } | { ok: false; error: string } {
  const body = raw.trim();
  if (body.length === 0) {
    return { ok: false, error: "메시지를 입력해 주세요." };
  }
  const length = Array.from(body).length;
  if (length > maxChars) {
    return { ok: false, error: `메시지는 ${maxChars}자까지 보낼 수 있어요. (현재 ${length}자)` };
  }
  return { ok: true, body };
}

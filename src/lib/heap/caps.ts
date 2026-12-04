import type { HeapChannelPlatform } from "@/lib/heap/platform";

// 영상 갈래(쇼츠, 롱폼). 세고 보여 주는 데만 쓴다. 순수 함수만 둔다 (DB·네트워크 접근 없음).
// 상한은 갈래 없이 합계 하나다 (HEAP_FUNNEL_POLICY.importTotalMax, 2026-12-03 윤 결정: 한 풀).

export const REEL_CLASSES = ["shorts", "long"] as const;
export type ReelClass = (typeof REEL_CLASSES)[number];
export type ReelCounts = Record<ReelClass, number>;

// 영상이 어느 갈래에 세어지는지. 세로 유튜브 영상은 쇼츠, 나머지는 롱폼이다.
// 가로 여부를 모르는 유튜브 영상(wide = null)은 롱폼으로 센다.
export function classifyReel(reel: { platform: HeapChannelPlatform; wide: boolean | null }): ReelClass {
  if (reel.platform === "youtube" && reel.wide === false) return "shorts";
  return "long";
}

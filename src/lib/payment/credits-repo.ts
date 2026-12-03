// EXTEND LIMIT 의 남은 횟수 (payment_credits, 0027). 긴 글은 방명록 이름, 트리 쪽지, 버블 메시지 세 곳에서 쓴다.
// 기본 한도보다 긴 글을 하나 남길 때마다 한 번 쓴다. 기본 한도 안의 글은 횟수를 쓰지 않는다.
// 쓰기는 글을 저장하기 바로 전에 한 번 줄이고(spend), 저장이 실패하면 되돌린다(withExtendCredit).
// [임시] 0027 을 적용하기 전에는 표가 없다: 읽으면 0, 쓰면 "횟수 없음"이다. 표가 없다는 오류(42P01)만 이렇게 넘기고 나머지는 그대로 던진다.
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { paymentCredits } from "@/lib/schema";

const EXTEND = "extend_limit";

function isMissingTable(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "42P01" || err?.cause?.code === "42P01";
}

// 남은 횟수. 로그인하지 않았으면 0
export async function getExtendCredits(userId: string | null): Promise<number> {
  if (!userId) return 0;
  try {
    const rows = await db
      .select({ remaining: paymentCredits.remaining })
      .from(paymentCredits)
      .where(and(eq(paymentCredits.userId, userId), eq(paymentCredits.product, EXTEND)));
    return rows[0]?.remaining ?? 0;
  } catch (e) {
    if (isMissingTable(e)) return 0;
    throw e;
  }
}

async function spend(userId: string): Promise<boolean> {
  try {
    const rows = await db
      .update(paymentCredits)
      .set({ remaining: sql`${paymentCredits.remaining} - 1`, updatedAt: sql`now()` })
      .where(and(eq(paymentCredits.userId, userId), eq(paymentCredits.product, EXTEND), gt(paymentCredits.remaining, 0)))
      .returning({ remaining: paymentCredits.remaining });
    return rows.length > 0;
  } catch (e) {
    if (isMissingTable(e)) return false;
    throw e;
  }
}

async function refund(userId: string): Promise<void> {
  await db
    .update(paymentCredits)
    .set({ remaining: sql`${paymentCredits.remaining} + 1`, updatedAt: sql`now()` })
    .where(and(eq(paymentCredits.userId, userId), eq(paymentCredits.product, EXTEND)));
}

// 긴 글이면(long) 횟수 하나를 쓰고 run 을 부른다. 횟수가 없으면 run 을 부르지 않고 "no-credit".
// run 이 { ok: false } 를 돌려주거나 던지면 쓴 횟수를 되돌린다. 짧은 글은 그냥 run.
export async function withExtendCredit<T extends { ok: boolean }>(
  userId: string,
  long: boolean,
  run: () => Promise<T>,
): Promise<T | "no-credit"> {
  if (!long) return run();
  if (!(await spend(userId))) return "no-credit";
  let result: T;
  try {
    result = await run();
  } catch (e) {
    await refund(userId);
    throw e;
  }
  if (!result.ok) await refund(userId);
  return result;
}

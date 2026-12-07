// 탈퇴와 계정 삭제의 DB 처리. 계정을 지우면 외래키(on delete cascade)로 글, 방, 차단 목록, 세션이 함께 지워진다.
// 경고·제재 기록도 함께 지워지므로, 보관할 정보는 계정을 지우기 전에 같은 트랜잭션에서 남긴다 (docs/planning/12-ai-screening.md 16장).
import "server-only";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getRoomByCreator } from "@/lib/heap/repo";
import { countStrikes, lockUser } from "@/lib/moderation/persist";
import { sanctions, user, withdrawnAccounts } from "@/lib/schema";
import type { Role } from "@/lib/session";
import { emailCheckValue } from "./email";
import { WITHDRAWAL_POLICY } from "./policy";

type Actor = { id: string; role: Role };

export type WithdrawalPreview = {
  // 경고가 한 번이라도 있었거나 제재(차단) 기록이 있으면 true. 탈퇴 뒤에도 일부 정보를 보관한다.
  hasHistory: boolean;
  // 방이 있으면 방과 방에 남은 쪽지·방명록도 함께 지워진다.
  hasRoom: boolean;
};

export type DeleteAccountError = "admin" | "not-found" | "retention-ack";
export type DeleteAccountResult = { ok: true; retained: boolean } | { ok: false; error: DeleteAccountError };

type Executor = Parameters<typeof countStrikes>[1];

async function loadHistory(userId: string, exec: Executor) {
  const strikes = await countStrikes(userId, exec);
  const [row] = await exec
    .select({ n: sql<number>`count(*)::int` })
    .from(sanctions)
    .where(eq(sanctions.userId, userId));
  const sanctioned = Number(row?.n ?? 0) > 0;
  return { strikes, sanctioned, hasHistory: strikes > 0 || sanctioned };
}

export async function previewWithdrawal(userId: string): Promise<WithdrawalPreview> {
  const [history, room] = await Promise.all([loadHistory(userId, db), getRoomByCreator(userId)]);
  return { hasHistory: history.hasHistory, hasRoom: room !== null };
}

// 계정을 지운다. 이력이 있으면 안내를 확인했다는 표시(acknowledgedRetention)가 있어야 한다.
// 확인용 키(MODERATION_EMAIL_HMAC_KEY)가 없으면 보관 정보를 남기지 않고 지운다: 삭제 요청을 막지 않는다.
export async function deleteAccount(actor: Actor, acknowledgedRetention: boolean): Promise<DeleteAccountResult> {
  if (actor.role === "admin") return { ok: false, error: "admin" };
  const key = process.env.MODERATION_EMAIL_HMAC_KEY;

  return db.transaction(async (tx) => {
    // 같은 사람의 경고가 동시에 쌓여도 기록한 값과 지우는 시점이 어긋나지 않게 한다.
    await lockUser(tx, actor.id);
    const [account] = await tx.select({ email: user.email }).from(user).where(eq(user.id, actor.id));
    if (!account) return { ok: false, error: "not-found" } as const;

    const history = await loadHistory(actor.id, tx);
    if (history.hasHistory && !acknowledgedRetention) return { ok: false, error: "retention-ack" } as const;

    let retained = false;
    if (history.hasHistory) {
      if (key) {
        await tx.insert(withdrawnAccounts).values({
          emailHmac: emailCheckValue(account.email, key),
          strikeCount: history.strikes,
          hadSanction: history.sanctioned,
          expiresAt: sql`now() + make_interval(days => ${WITHDRAWAL_POLICY.retentionDays})`,
        });
        retained = true;
      } else {
        console.warn("[withdrawal] MODERATION_EMAIL_HMAC_KEY 가 없어 보관 정보를 남기지 않았습니다.");
      }
    }

    // 기한이 지난 보관 정보는 탈퇴가 있을 때도 함께 지운다. 정기 정리는 scripts/withdrawn-purge.mjs.
    await tx.delete(withdrawnAccounts).where(lt(withdrawnAccounts.expiresAt, sql`now()`));
    await tx.delete(user).where(eq(user.id, actor.id));
    return { ok: true, retained } as const;
  });
}

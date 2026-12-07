"use server";

// 마이페이지의 탈퇴 및 계정 삭제. 화면 없이도 직접 부를 수 있으므로 로그인, 비밀번호, 안내 확인을 여기서 다시 본다.
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { getViewer } from "@/lib/session";
import { clearPasswordFailures, isPasswordLocked, recordPasswordFailure } from "./password";
import { deleteAccount, previewWithdrawal, type WithdrawalPreview } from "./repo";

export type PreviewResult = ({ ok: true } & WithdrawalPreview) | { ok: false; error: "not-signed-in" | "admin" };

export type DeleteResult =
  | { ok: true; retained: boolean }
  | {
      ok: false;
      error: "not-signed-in" | "admin" | "not-found" | "retention-ack" | "wrong-password" | "too-many-attempts" | "failed";
    };

const MAX_PASSWORD_LENGTH = 256;

// 지금 로그인한 계정의 비밀번호가 맞는지 Better Auth 에 묻는다. 세션이 없으면 null.
async function passwordMatches(password: string): Promise<boolean | null> {
  try {
    await auth.api.verifyPassword({ body: { password }, headers: await headers() });
    return true;
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    return error.status === "UNAUTHORIZED" ? null : false;
  }
}

// 삭제 전에 안내창에 무엇을 보일지 정한다 (경고·제재 이력이 있는지, 방이 있는지).
export async function previewAccountDeletionAction(): Promise<PreviewResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "not-signed-in" };
  if (viewer.role === "admin") return { ok: false, error: "admin" };
  return { ok: true, ...(await previewWithdrawal(viewer.id)) };
}

// password: 지금 비밀번호. acknowledgedRetention: 이력이 있는 계정이 보관 안내창에서 "그래도 삭제"를 눌렀는지
export async function deleteAccountAction(password: string, acknowledgedRetention: boolean): Promise<DeleteResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "not-signed-in" };
  if (viewer.role === "admin") return { ok: false, error: "admin" };
  if (isPasswordLocked(viewer.id)) return { ok: false, error: "too-many-attempts" };
  try {
    const matched =
      typeof password === "string" && password.length > 0 && password.length <= MAX_PASSWORD_LENGTH
        ? await passwordMatches(password)
        : false;
    if (matched === null) return { ok: false, error: "not-signed-in" };
    if (!matched) {
      recordPasswordFailure(viewer.id);
      return { ok: false, error: isPasswordLocked(viewer.id) ? "too-many-attempts" : "wrong-password" };
    }
    clearPasswordFailures(viewer.id);
    return await deleteAccount(viewer, acknowledgedRetention === true);
  } catch (error) {
    console.error("[withdrawal]", error instanceof Error ? error.message : "알 수 없는 오류");
    return { ok: false, error: "failed" };
  }
}

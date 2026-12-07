"use server";

// 마이페이지의 탈퇴 및 계정 삭제. 화면 없이도 직접 부를 수 있으므로 로그인과 안내 확인을 여기서 다시 본다.
import { getViewer } from "@/lib/session";
import { deleteAccount, previewWithdrawal, type WithdrawalPreview } from "./repo";

export type PreviewResult = ({ ok: true } & WithdrawalPreview) | { ok: false; error: "not-signed-in" | "admin" };

export type DeleteResult =
  | { ok: true; retained: boolean }
  | { ok: false; error: "not-signed-in" | "admin" | "not-found" | "retention-ack" | "failed" };

// 삭제 전에 안내창에 무엇을 보일지 정한다 (경고·제재 이력이 있는지, 방이 있는지).
export async function previewAccountDeletionAction(): Promise<PreviewResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "not-signed-in" };
  if (viewer.role === "admin") return { ok: false, error: "admin" };
  return { ok: true, ...(await previewWithdrawal(viewer.id)) };
}

// acknowledgedRetention: 이력이 있는 계정이 보관 안내창에서 "그래도 삭제"를 눌렀는지
export async function deleteAccountAction(acknowledgedRetention: boolean): Promise<DeleteResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "not-signed-in" };
  try {
    return await deleteAccount(viewer, acknowledgedRetention === true);
  } catch (error) {
    console.error("[withdrawal]", error instanceof Error ? error.message : "알 수 없는 오류");
    return { ok: false, error: "failed" };
  }
}

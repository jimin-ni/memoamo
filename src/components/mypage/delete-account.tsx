"use client";

// 마이페이지 ACCOUNT 의 "탈퇴 및 계정 삭제" 단추와 안내창.
// 순서: 단추 → 삭제 확인(되돌릴 수 없음) → 경고·제재 이력이 있으면 보관 안내 → 비밀번호 다시 입력 → 삭제 → 로그아웃 상태로 첫 화면.
// 비밀번호 칸은 마지막 안내창에 있다. 서버(src/lib/withdrawal)가 로그인, 관리자 제외, 비밀번호, 안내 확인을 다시 본다.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/settings/prefs";
import { deleteAccountAction, previewAccountDeletionAction } from "@/lib/withdrawal/actions";
import { WITHDRAWAL_POLICY, retentionWeeks } from "@/lib/withdrawal/policy";

type Step = "closed" | "confirm" | "retention" | "error";
type Preview = { hasHistory: boolean; hasRoom: boolean };

const TEXT = {
  ko: {
    button: "탈퇴 및 계정 삭제",
    confirmTitle: "정말로 계정을 삭제할까요?",
    confirmLead: "계정과 함께 내가 쓴 채팅, 쪽지, 방명록, 차단 목록이 모두 삭제돼요.",
    confirmRoom: "내 방과 방에 남겨진 다른 사람의 쪽지, 방명록도 함께 삭제돼요.",
    irreversible: "삭제한 계정과 글은 되돌릴 수 없어요.",
    cancel: "취소",
    delete: "삭제",
    retentionTitle: "삭제 전에 꼭 확인해 주세요",
    retentionLead: (weeks: number, days: number) =>
      `신고(경고)나 차단 기록이 있는 계정이라, 탈퇴한 뒤 ${weeks}주(${days}일) 동안 아래 정보가 보관돼요.`,
    retained: [
      "이메일의 확인용 값 (원래 이메일을 알아낼 수 없게 바꾼 값)",
      "탈퇴할 때의 경고 횟수",
      "차단 기록이 있었는지 여부",
    ],
    retentionRest: "닉네임, 작성한 글을 포함한 나머지 정보는 지금 모두 삭제돼요. 보관 기간이 지나면 보관 정보도 삭제돼요.",
    deleteAnyway: "그래도 삭제하겠습니다",
    deleting: "삭제하는 중…",
    passwordLabel: "본인 확인을 위해 비밀번호를 다시 입력해 주세요",
    errorTitle: "삭제하지 못했어요",
    errors: {
      "not-signed-in": "로그인이 풀렸어요. 다시 로그인한 뒤 눌러 주세요.",
      admin: "관리자 계정은 여기서 삭제할 수 없어요.",
      "not-found": "이미 삭제된 계정이에요.",
      "retention-ack": "보관 안내를 확인한 뒤 다시 눌러 주세요.",
      failed: "잠시 뒤 다시 눌러 주세요. 계속되면 관리자에게 문의해 주세요.",
    } as Record<string, string>,
    passwordErrors: {
      "wrong-password": "비밀번호가 맞지 않아요.",
      "too-many-attempts": "비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.",
    } as Record<string, string>,
    close: "닫기",
  },
  en: {
    button: "Delete account",
    confirmTitle: "Delete your account?",
    confirmLead: "Your account and everything you wrote (chats, notes, guestbook entries, block list) will be deleted.",
    confirmRoom: "Your room, and the notes and guestbook entries other people left in it, will be deleted too.",
    irreversible: "A deleted account and its posts can’t be restored.",
    cancel: "Cancel",
    delete: "Delete",
    retentionTitle: "Please read before deleting",
    retentionLead: (weeks: number, days: number) =>
      `This account has reports (warnings) or blocks, so the information below is kept for ${weeks} weeks (${days} days) after you leave.`,
    retained: [
      "A verification value made from your email (it can’t be turned back into the email)",
      "Your warning count when you left",
      "Whether the account had ever been blocked",
    ],
    retentionRest: "Everything else, including your nickname and posts, is deleted now. The kept information is deleted when the period ends.",
    deleteAnyway: "Delete anyway",
    deleting: "Deleting…",
    passwordLabel: "Enter your password again to confirm it’s you",
    errorTitle: "Couldn’t delete the account",
    errors: {
      "not-signed-in": "You’re signed out. Please sign in again and retry.",
      admin: "Admin accounts can’t be deleted here.",
      "not-found": "This account is already deleted.",
      "retention-ack": "Please read the notice about kept information and try again.",
      failed: "Please try again in a moment. If it keeps failing, contact the admin.",
    } as Record<string, string>,
    passwordErrors: {
      "wrong-password": "That password is incorrect.",
      "too-many-attempts": "Too many wrong passwords. Please try again in 10 minutes.",
    } as Record<string, string>,
    close: "Close",
  },
};

export function DeleteAccountButton() {
  const t = TEXT[useLanguage()];
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>("closed");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [errorKey, setErrorKey] = useState("failed");
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (step !== "closed" && !el.open) el.showModal();
    if (step === "closed" && el.open) el.close();
  }, [step]);

  function fail(key: string) {
    setErrorKey(key);
    setStep("error");
  }

  async function open() {
    if (pending) return;
    setPassword("");
    setPasswordError(null);
    setPending(true);
    try {
      const res = await previewAccountDeletionAction();
      if (res.ok) {
        setPreview({ hasHistory: res.hasHistory, hasRoom: res.hasRoom });
        setStep("confirm");
      } else fail(res.error);
    } catch {
      fail("failed");
    } finally {
      setPending(false);
    }
  }

  async function remove(acknowledgedRetention: boolean) {
    if (pending || password.length === 0) return;
    setPasswordError(null);
    setPending(true);
    try {
      const res = await deleteAccountAction(password, acknowledgedRetention);
      if (!res.ok) {
        if (res.error === "wrong-password" || res.error === "too-many-attempts") {
          setPassword("");
          setPasswordError(res.error);
        } else fail(res.error);
        return;
      }
      // 세션은 계정과 함께 지워졌다. 남은 쿠키를 정리하고 첫 화면으로 간다.
      await authClient.signOut().catch(() => undefined);
      router.push("/");
      router.refresh();
    } catch {
      fail("failed");
    } finally {
      setPending(false);
    }
  }

  const passwordField = (
    <label className="cb-dialog-field">
      <span className="cb-dialog-text">{t.passwordLabel}</span>
      <input
        type="password"
        className="cb-dialog-input"
        autoComplete="current-password"
        maxLength={256}
        value={password}
        disabled={pending}
        onChange={(e) => {
          setPassword(e.target.value);
          setPasswordError(null);
        }}
      />
      {passwordError && (
        <span className="cb-dialog-text cb-dialog-strong" role="alert">
          {t.passwordErrors[passwordError]}
        </span>
      )}
    </label>
  );

  const days = WITHDRAWAL_POLICY.retentionDays;
  const dismiss = () => {
    if (pending) return;
    setPassword("");
    setStep("closed");
  };

  return (
    <>
      <button type="button" className="cb-btn" onClick={open} disabled={pending}>
        {t.button}
      </button>
      <dialog
        ref={dialog}
        className="cb-dialog"
        role="alertdialog"
        aria-labelledby="cb-del-title"
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClose={() => setStep("closed")}
        onClick={(e) => {
          if (e.target === e.currentTarget) dismiss();
        }}
        // 마이페이지 틀(Clipboard)과 방 엔진은 window 에서 키를 받는다. 창 안의 키는 거기까지 보내지 않는다.
        onKeyDown={(e) => e.stopPropagation()}
      >
        {step === "confirm" && preview && (
          <div className="cb-dialog-card">
            <h2 id="cb-del-title" className="cb-dialog-title">
              {t.confirmTitle}
            </h2>
            <p className="cb-dialog-text">{t.confirmLead}</p>
            {preview.hasRoom && <p className="cb-dialog-text">{t.confirmRoom}</p>}
            <p className="cb-dialog-text cb-dialog-strong">{t.irreversible}</p>
            {!preview.hasHistory && passwordField}
            <div className="cb-dialog-actions">
              <button type="button" className="cb-btn" onClick={dismiss} disabled={pending} autoFocus>
                {t.cancel}
              </button>
              <button
                type="button"
                className="cb-btn danger"
                disabled={pending || (!preview.hasHistory && password.length === 0)}
                onClick={() => (preview.hasHistory ? setStep("retention") : remove(false))}
              >
                {pending ? t.deleting : t.delete}
              </button>
            </div>
          </div>
        )}
        {step === "retention" && (
          <div className="cb-dialog-card">
            <h2 id="cb-del-title" className="cb-dialog-title">
              {t.retentionTitle}
            </h2>
            <p className="cb-dialog-text">{t.retentionLead(retentionWeeks(days), days)}</p>
            <ul className="cb-dialog-list">
              {t.retained.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="cb-dialog-text">{t.retentionRest}</p>
            <p className="cb-dialog-text cb-dialog-strong">{t.irreversible}</p>
            {passwordField}
            <div className="cb-dialog-actions">
              <button type="button" className="cb-btn" onClick={dismiss} disabled={pending} autoFocus>
                {t.cancel}
              </button>
              <button
                type="button"
                className="cb-btn danger"
                disabled={pending || password.length === 0}
                onClick={() => remove(true)}
              >
                {pending ? t.deleting : t.deleteAnyway}
              </button>
            </div>
          </div>
        )}
        {step === "error" && (
          <div className="cb-dialog-card">
            <h2 id="cb-del-title" className="cb-dialog-title">
              {t.errorTitle}
            </h2>
            <p className="cb-dialog-text" role="status">
              {t.errors[errorKey] ?? t.errors.failed}
            </p>
            <div className="cb-dialog-actions">
              <button type="button" className="cb-btn" onClick={dismiss} autoFocus>
                {t.close}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

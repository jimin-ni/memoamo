// 탈퇴 후 보관하는 이메일 확인용 값. 원래 이메일을 알아낼 수 없게 서버 비밀 키로 HMAC-SHA256 한다.
import { createHmac } from "node:crypto";

// 같은 사람이 쓰는 같은 주소로 보이게 맞춘다. Gmail 은 점과 `+` 뒤를 지운다 (docs/planning/12-ai-screening.md 16장).
export function normalizeEmailForCheck(email: string): string {
  const lower = email.normalize("NFKC").trim().toLowerCase();
  const at = lower.lastIndexOf("@");
  if (at < 1) return lower;
  const domain = lower.slice(at + 1);
  let local = lower.slice(0, at);
  if (domain === "gmail.com" || domain === "googlemail.com") {
    const plus = local.indexOf("+");
    if (plus >= 0) local = local.slice(0, plus);
    return `${local.replaceAll(".", "")}@gmail.com`;
  }
  return `${local}@${domain}`;
}

export function emailCheckValue(email: string, key: string): string {
  return createHmac("sha256", key).update(normalizeEmailForCheck(email)).digest("hex");
}

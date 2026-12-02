// 관리자 알림 메일 보내기. 받는 쪽은 Google Apps Script 웹 앱이다 (scripts/apps-script/admin-mail.gs).
// 본문에는 건수와 종류만 넣는다. 사용자 글 원문, 이름, 이메일 주소는 넣지 않는다.
// 직접 실행하면 시험 메일 한 통을 보낸다: node --env-file=.env.local scripts/admin-mail.mjs
import { pathToFileURL } from "node:url";

/**
 * @param {string} subject
 * @param {string[]} lines
 * @returns {Promise<{ ok: true; remaining?: number }>}
 */
export async function sendAdminMail(subject, lines) {
  const url = process.env.ADMIN_MAIL_URL;
  const secret = process.env.ADMIN_MAIL_SECRET;
  if (!url || !secret) throw new Error("ADMIN_MAIL_URL 또는 ADMIN_MAIL_SECRET이 없습니다.");
  let res;
  try {
    // Apps Script 는 POST 를 처리한 뒤 결과 주소로 넘긴다(302). fetch 가 따라가서 결과를 읽는다.
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ secret, subject, lines }),
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error("알림 메일 주소에 연결하지 못했습니다.");
  }
  let out;
  try {
    out = JSON.parse(await res.text());
  } catch {
    throw new Error(`알림 메일 응답을 읽지 못했습니다: HTTP ${res.status}`);
  }
  if (!out?.ok) throw new Error(`알림 메일 실패: ${out?.error ?? "알 수 없음"}`);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = await sendAdminMail("시험 메일", ["관리자 알림 메일이 연결되었습니다.", `보낸 시각: ${new Date().toISOString()}`]);
  console.log(`보냄. 오늘 남은 발송 수: ${out.remaining ?? "?"}`);
}

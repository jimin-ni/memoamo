import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/legal-document";
import doc from "@/lib/legal/privacy.json";

export const metadata: Metadata = { title: "개인정보 처리방침" };

// 회원가입 화면과 로그인 팝업의 가입 쪽, 동의 문장에서 여는 안내 화면 (새 탭). 본문은 src/lib/legal/privacy.json 이다.
export default function PrivacyPage() {
  return <LegalDocument doc={doc} />;
}

import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/legal-document";
import doc from "@/lib/legal/terms.json";

export const metadata: Metadata = { title: "서비스 이용약관" };

// 본문 src/lib/legal/terms.json 
export default function TermsPage() {
  return <LegalDocument doc={doc} />;
}

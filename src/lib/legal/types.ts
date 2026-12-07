// 약관과 개인정보 처리방침 본문의 모양. 본문은 privacy.json, terms.json 에 있고 화면과 docs 가 같은 파일을 쓴다.
export type Bilingual = { ko: string; en: string };

export type LegalBlock =
  | { p: Bilingual }
  | { ul: Bilingual[] }
  | { table: { head: Bilingual[]; rows: Bilingual[][] } };

export type LegalSection = { title: Bilingual; blocks: LegalBlock[] };

export type LegalDoc = {
  title: Bilingual;
  intro: Bilingual[];
  sections: LegalSection[];
};

// 두 문서의 맨 밑에 그대로 보이는 문장
export const LEGAL_FOOTER: Bilingual = {
  ko: "상기 내용은 향후 수정될 수 있습니다.",
  en: "The above may be revised in the future.",
};

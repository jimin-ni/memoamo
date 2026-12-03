// 스노우 글로브를 누르면 보이는 출처 표기 목록 (heap-room.tsx 의 글로브 모드 패널).
// [임시] 2026-11-25 초안. 라이선스를 아직 확인하지 못한 항목은 license 를 "확인 중"으로 둔다.
// 글은 [한국어, 영어] 짝이거나 (고유 이름처럼) 한 가지다
export type Text = string | [string, string];
export type Credit = { name: Text; by?: string; license: Text; url?: string; note?: Text };
export type CreditGroup = { title: Text; items: Credit[] };

export const CREDITS: CreditGroup[] = [
  {
    title: ["3D 에셋", "3D assets"],
    items: [
      { name: "Furniture Kit 2.0", by: "Kenney", license: "CC0 1.0", url: "https://kenney.nl/assets/furniture-kit" },
      { name: "Holiday Kit 2.0", by: "Kenney", license: "CC0 1.0", url: "https://kenney.nl/assets/holiday-kit" },
    ],
  },
  {
    title: ["효과", "Effects"],
    items: [
      { name: "Particle Pack", by: "Kenney", license: "CC0 1.0", url: "https://kenney.nl/assets/particle-pack" },
      { name: "Interface Sounds", by: "Kenney", license: "CC0 1.0", url: "https://kenney.nl/assets/interface-sounds" },
    ],
  },
  {
    title: ["데이터셋", "Datasets"],
    items: [
      {
        name: "ProfanityBench",
        by: "BibbyResearch (Hugging Face)",
        license: "MIT",
        url: "https://huggingface.co/datasets/BibbyResearch/ProfanityBench",
        note: ["채팅 판정 사전의 후보 단어", "Candidate words for the chat screening dictionary"],
      },
    ],
  },
  {
    title: ["글꼴", "Fonts"],
    items: [
      { name: "Oswald", license: "SIL OFL 1.1", url: "https://fonts.google.com/specimen/Oswald" },
      { name: "Nunito", license: "SIL OFL 1.1", url: "https://fonts.google.com/specimen/Nunito" },
      { name: "Pretendard", by: "orioncactus", license: "SIL OFL 1.1", url: "https://github.com/orioncactus/pretendard" },
      {
        name: ["카페24 PRO Slim", "Cafe24 PRO Slim"],
        by: "Cafe24",
        license: ["무료, 상업적 사용 가능 (수정본은 SIL OFL)", "Free, commercial use allowed (modified versions under SIL OFL)"],
        url: "https://fonts.cafe24.com/",
      },
    ],
  },
];

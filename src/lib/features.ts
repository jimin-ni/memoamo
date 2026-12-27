// 보류한 기능. false면 화면에서 숨기고 서버도 막는다. 다시 켤 때는 true로 바꾼다. (2026-11-18 보류)
export const FEATURE_ON = {
  // 크리에이터끼리 대화하는 크리에이터 톡
  creatorTalk: false,
  // 구독자 초안에 대한 AI 반응 미리보기와 크리에이터 성격 설정
  aiPreview: false,
} as const;

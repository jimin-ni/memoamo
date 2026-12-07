// 탈퇴 후 보관 규칙 값. 화면 문구와 서버가 같은 값을 쓴다 (docs/planning/12-ai-screening.md 16장).
export const WITHDRAWAL_POLICY = {
  // 경고나 제재 이력이 있는 계정의 확인용 정보를 탈퇴 뒤에 보관하는 일수
  retentionDays: 90,
} as const;

// 보관 일수를 주 단위로 올림한 값 (안내창에 "N주(M일)"로 보인다)
export function retentionWeeks(days: number = WITHDRAWAL_POLICY.retentionDays): number {
  return Math.ceil(days / 7);
}

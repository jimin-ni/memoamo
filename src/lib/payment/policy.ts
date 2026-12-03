// 결제 상품의 규칙 값. 숫자를 바꿀 때는 이 파일만 고친다.
export const PAYMENT_POLICY = {
  // EXTEND LIMIT: 한 번 사면 긴 글을 몇 번 쓸 수 있나. 긴 글을 하나 남길 때마다 하나씩 줄어든다. [임시] 값
  extendUsesPerPurchase: 5,
  // 긴 글의 길이: 기본 한도의 몇 배 (두 배로 시작하고, 짧으면 세 배로 올린다)
  extendFactor: 2,
} as const;

// 기본 한도 base 를 EXTEND LIMIT 로 늘린 한도. cap 은 DB 가 받는 최대다 (버블 메시지 500자)
export function extendedMax(base: number, cap: number = Number.POSITIVE_INFINITY): number {
  return Math.min(base * PAYMENT_POLICY.extendFactor, cap);
}

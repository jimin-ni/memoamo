// 산 것(주문)에 따라 풀리는 한도. 서버에서만 부른다.
// [임시] 주문 테이블이 아직 없어 늘 기본값이다. 주문이 생기면 EXTEND LIMIT 를 산 사람은 guestbookNameMaxCharsExtended 를 받는다.
import { HEAP_POLICY } from "@/lib/heap/policy";

export async function guestbookNameLimit(userId: string): Promise<number> {
  void userId;
  return HEAP_POLICY.guestbookNameMaxChars;
}

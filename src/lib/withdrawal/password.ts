// 탈퇴할 때 비밀번호를 다시 묻는 횟수 제한. 서버 프로세스 메모리에 두므로 서버가 다시 뜨면 비워진다.
// 로그인한 채 자리를 비운 사이 남이 눌러도 지우지 못하게 하는 장치이고, 비밀번호를 대입해 보는 것을 늦추는 것도 겸한다.
export const PASSWORD_LIMIT = { maxFailures: 5, windowMs: 10 * 60 * 1000 } as const;

type Entry = { count: number; since: number };
const failures = new Map<string, Entry>();

function current(userId: string, now: number): Entry | undefined {
  const entry = failures.get(userId);
  if (entry && now - entry.since >= PASSWORD_LIMIT.windowMs) {
    failures.delete(userId);
    return undefined;
  }
  return entry;
}

export function isPasswordLocked(userId: string, now: number = Date.now()): boolean {
  return (current(userId, now)?.count ?? 0) >= PASSWORD_LIMIT.maxFailures;
}

export function recordPasswordFailure(userId: string, now: number = Date.now()): void {
  const entry = current(userId, now);
  if (entry) entry.count += 1;
  else failures.set(userId, { count: 1, since: now });
}

export function clearPasswordFailures(userId: string): void {
  failures.delete(userId);
}

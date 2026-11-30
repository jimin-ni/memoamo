import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ClientBoom } from "./client-boom";

// 개발 전용: 오류 에이전트 시험. 일부러 오류를 내서 오류 화면과 app_errors 기록을 확인한다. 배포에서는 404.
//   /dev/boom?kind=server   서버 컴포넌트가 던진다 (instrumentation 기록 + 오류 경계 기록, digest 로 이어짐)
//   /dev/boom?kind=client   브라우저 컴포넌트가 그리다 던진다 (오류 경계 기록만)
//   &n=3                    메시지 안의 숫자. 숫자만 다른 오류가 한 묶음이 되는지 본다
type Props = { searchParams: Promise<{ kind?: string; n?: string }> };

async function Boom({ searchParams }: Props) {
  const { kind = "server", n = "1" } = await searchParams;
  await connection();
  if (kind === "client") return <ClientBoom n={n} />;
  throw new Error(`relation "boom_${n}" does not exist`);
}

export default function BoomPage(props: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <Boom {...props} />
    </Suspense>
  );
}

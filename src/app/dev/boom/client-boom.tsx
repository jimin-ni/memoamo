"use client";

// /dev/boom?kind=client: 그리는 중에 던진다 (빈 값의 속성을 읽는 흔한 실수 모양)
export function ClientBoom({ n }: { n: string }) {
  const data = (n === "never" ? { room: { name: "x" } } : {}) as { room?: { name: string } };
  return <p>{data.room!.name}</p>;
}

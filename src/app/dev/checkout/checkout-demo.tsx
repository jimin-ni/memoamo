"use client";

// 결제 팝업 예시: 기본 영수증과, 직접 만든 영수증을 끼운 경우.
// 가죽 홀더 틀(LeatherHolderFrame) 예시: 스튜디오 바닥 위에 SVG 템플릿 파일(/payment/template.svg)과 더미 템플릿.
import { useState } from "react";
import { CheckoutLeatherModal, useCheckout, type CheckoutOrder } from "@/components/payment/checkout-leather-modal";
import { LeatherHolderFrame } from "@/components/payment/leather-holder-frame";

const ORDER: CheckoutOrder = { item: "3D Asset", quantity: 1, price: "$3.99" };

// 실제 결제 대신 1.2초 기다린다. fail 이면 실패로 끝난다
const fakePay = (fail: boolean) => () =>
  new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("fake")) : resolve()), 1200));

export function CheckoutDemo() {
  const [open, setOpen] = useState<"default" | "custom" | null>(null);
  const [fail, setFail] = useState(false);
  const close = () => setOpen(null);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-12">
      <h1 className="text-[32px] leading-none">Checkout demo</h1>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} />
        결제 실패로 끝내기
      </label>
      <button type="button" onClick={() => setOpen("default")} className="h-10 rounded-[4px] bg-ink font-bold text-white">
        기본 영수증
      </button>
      <button type="button" onClick={() => setOpen("custom")} className="h-10 rounded-[4px] border border-ink font-bold text-ink">
        직접 만든 영수증
      </button>

      <CheckoutLeatherModal open={open === "default"} onClose={close} onPay={fakePay(fail)} order={ORDER} />

      <CheckoutLeatherModal open={open === "custom"} onClose={close} onPay={fakePay(fail)}>
        <MyReceipt />
      </CheckoutLeatherModal>

      <h2 className="mt-8 text-[24px]">Frame + SVG template</h2>
      {/* SVG 파일은 너비에 맞추면 viewBox 비율(380 x 714) 그대로 들어간다 */}
      <LeatherHolderFrame studio className="rounded-[6px] px-8 py-12">
        {/* eslint-disable-next-line @next/next/no-img-element -- 손으로 만든 SVG 템플릿을 그대로 보인다 */}
        <img src="/payment/template.svg" alt="Payment template" className="block h-auto w-full" />
      </LeatherHolderFrame>
      <h2 className="mt-8 text-[24px]">Frame + dummy</h2>
      <LeatherHolderFrame studio className="rounded-[6px] px-8 py-12" />
    </main>
  );
}

// 직접 만든 영수증의 예: 결제 상태와 pay(), close() 는 useCheckout() 으로 받는다.
// 길이가 영수증 칸보다 길면 칸 안에서 스크롤된다.
function MyReceipt() {
  const { status, pay, close } = useCheckout();
  const lines = Array.from({ length: 14 }, (_, i) => ({ name: `Sticker #${i + 1}`, price: "$0.50" }));

  if (status === "done") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <h2 className="text-[28px]">Thank you!</h2>
        <button type="button" onClick={close} className="h-10 w-full rounded-[4px] bg-ink font-bold text-white">
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-6 font-mono text-[14px]">
      <h2 className="font-[family-name:var(--font-display)] text-[28px]">Receipt</h2>
      <ul className="border-y border-dashed border-ink py-2">
        {lines.map((l) => (
          <li key={l.name} className="flex justify-between py-1">
            <span>{l.name}</span>
            <span>{l.price}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between font-bold">
        <span>TOTAL</span>
        <span>$7.00</span>
      </p>
      {status === "error" && <p role="alert" className="text-rewards-red">Payment failed.</p>}
      <button
        type="button"
        onClick={() => void pay()}
        disabled={status === "paying"}
        className="h-12 rounded-[4px] bg-rewards-red font-bold text-white disabled:opacity-60"
      >
        {status === "paying" ? "Paying..." : "Pay $7.00"}
      </button>
    </div>
  );
}

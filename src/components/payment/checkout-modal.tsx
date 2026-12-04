"use client";

// 결제 팝업: 회원가입 팝업(onboarding-c/login-popup.tsx)과 같은 종이 쪽지에 테이프 두 장, 비스듬히 붙은 메모 스티커 모양.
// 종이 질감과 테이프는 onboarding-c 의 Paper 와 onboarding-c.css 를 그대로 쓴다. 안의 영수증 디자인은 MEMOAMO payment.svg (380 x 714).
//
// 영수증 칸은 갈아 끼울 수 있다.
//   <CheckoutModal open onClose onPay order={...} />            기본 영수증 (CheckoutReceipt)
//   <CheckoutModal open onClose onPay><MyReceipt /></CheckoutModal>   직접 만든 영수증
// 직접 만든 영수증은 useCheckout() 으로 결제 상태(status)와 pay(), close() 를 받는다.
//
// 결제 흐름: idle -> paying -> done | error (error 에서 다시 pay() 하면 paying).
//   onPay 가 실제 결제를 맡는다 (끝나면 resolve, 실패하면 throw). 결제 중에는 닫히지 않는다.
//   onPay 가 없으면 보여 주기만 한다: 결제하기를 눌러도 아무 일이 없다 (아직 결제를 붙이지 않은 곳: 방의 쪽지 한도, 꾸미기의 유료 가구).
// 닫기: 바깥(백드롭) 누르기, Esc, 닫기 단추. 네이티브 <dialog> 의 showModal 이라 포커스가 팝업 안에 갇힌다.
// 방 위에 띄우므로 body 에 그린다 (방의 CSS 를 피한다). 열려 있는 동안의 키는 방 엔진(window keydown)에 넘기지 않는다.
import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/lib/settings/prefs";
import "../onboarding-c/onboarding-c.css";
import { Paper, PaperFilters } from "../onboarding-c/paper";
import { PixelIcon } from "../onboarding-c/icons";

export type CheckoutStatus = "idle" | "paying" | "done" | "error";
export type CheckoutOrder = { item: string; quantity: number; price: string };

type CheckoutApi = {
  status: CheckoutStatus;
  pay: () => Promise<void>;
  close: () => void;
};

const CheckoutContext = createContext<CheckoutApi | null>(null);

export function useCheckout(): CheckoutApi {
  const api = useContext(CheckoutContext);
  if (!api) throw new Error("useCheckout 은 CheckoutModal 안에서만 쓸 수 있습니다.");
  return api;
}

const TEXT = {
  ko: {
    title: "결제",
    close: "닫기",
    orderDetail: "주문 내역",
    item: "구매 항목",
    quantity: "수량",
    price: "금액",
    agree: "주문 약관에 동의합니다",
    paypal: "PayPal",
    submit: "결제하기",
    paying: "결제 중...",
    failed: "결제하지 못했어요. 다시 시도해 주세요.",
    doneTitle: "결제 완료",
    doneBody: "주문이 완료되었어요.",
  },
  en: {
    title: "Payment",
    close: "Close",
    orderDetail: "Order detail",
    item: "Item",
    quantity: "Quantity",
    price: "Price",
    agree: "I Agree To The Terms",
    paypal: "PayPal",
    submit: "Submit order",
    paying: "Processing...",
    failed: "Payment failed. Please try again.",
    doneTitle: "Payment complete",
    doneBody: "Your order is complete.",
  },
};

export function CheckoutModal(props: {
  open: boolean;
  onClose: () => void;
  onPay?: () => Promise<void>;
  // 기본 영수증에 쓰는 주문 (children 을 넘기면 쓰지 않는다)
  order?: CheckoutOrder;
  // 직접 만든 영수증. 없으면 기본 영수증
  children?: ReactNode;
}) {
  // 닫혀 있으면 그리지 않는다. 열 때마다 새로 그려 결제 상태가 idle 에서 시작한다
  if (!props.open) return null;
  return createPortal(<OpenModal {...props} />, document.body);
}

function OpenModal({
  onClose,
  onPay,
  order,
  children,
}: {
  onClose: () => void;
  onPay?: () => Promise<void>;
  order?: CheckoutOrder;
  children?: ReactNode;
}) {
  const t = TEXT[useLanguage()];
  const ref = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<CheckoutStatus>("idle");
  // 열린 뒤에만 그리므로(브라우저) 바로 문서를 본다
  const [needFilters] = useState(() => !document.getElementById("oc-paper"));

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => {
    if (status !== "paying") onClose();
  };

  const pay = async () => {
    if (!onPay || status === "paying" || status === "done") return;
    setStatus("paying");
    try {
      await onPay();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <CheckoutContext.Provider value={{ status, pay, close }}>
      <dialog
        ref={ref}
        aria-label={t.title}
        // Esc: 기본 동작(바로 닫기)을 막고 close() 규칙을 따른다
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        // 브라우저가 강제로 닫은 경우에도 부모 상태를 맞춘다
        onClose={onClose}
        // 홀더 바깥(dialog 자신)을 누르면 닫는다
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        // 방 엔진은 window 에서 키를 받는다 (이동, Esc). 팝업 안의 키는 거기까지 가지 않게 한다 (Esc 로 닫기는 dialog 의 기본 동작이라 그대로다)
        onKeyDown={(e) => e.stopPropagation()}
        // 종이와 테이프 색(onboarding-c.css 의 --oc-paper, --oc-tape)은 원래 .oc-root 안에서만 정해진다. body 에 띄우므로 여기서 같은 값을 준다
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-transparent p-3 text-ink [--oc-paper:#f3eadb] [--oc-tape:rgba(226,205,160,0.82)] backdrop:bg-black/55 open:flex sm:p-6"
      >
        {/* 종이 필터(#oc-paper, #oc-tape)는 방 화면이 한 번 둔다. 없는 화면(예시 페이지 등)에서만 여기서 둔다 */}
        {needFilters && <PaperFilters />}
        {/* 가입 팝업과 같은 카드: 너비 380 (영수증 디자인과 같다), 아래에서 올라와 살짝 기울어 붙는다 */}
        <div className="oc-modal-card relative m-auto shrink-0">
          <Paper tape={["tl", "tr"]}>
            <button type="button" className="oc-close" onClick={close} disabled={status === "paying"} aria-label={t.close}>
              <PixelIcon name="close" size={20} />
            </button>
            {/* 영수증: 디자인 높이 714. 화면이 낮으면 팝업 바깥(dialog)이 스크롤한다 (가입 팝업과 같다) */}
            <div className="flex min-h-[min(714px,calc(100dvh-48px))] flex-col">{children ?? (order ? <CheckoutReceipt order={order} /> : null)}</div>
          </Paper>
        </div>
      </dialog>
    </CheckoutContext.Provider>
  );
}

// 기본 영수증 (payment.svg): PAYMENT / ORDER DETAIL (ITEM, QUANTITY) / PRICE / 약관 동의, PayPal, SUBMIT ORDER
export function CheckoutReceipt({ order }: { order: CheckoutOrder }) {
  const t = TEXT[useLanguage()];
  const { status, pay, close } = useCheckout();
  const [agreed, setAgreed] = useState(false);
  const [paypal, setPaypal] = useState(false);
  const paying = status === "paying";
  const ready = agreed && paypal;

  if (status === "done") {
    return (
      <div role="status" className="flex flex-1 flex-col px-6 pb-[30px] pt-[30px]">
        <h2 className="text-[32px] leading-none">{t.doneTitle}</h2>
        <p className="mt-6 text-[17px]">{t.doneBody}</p>
        <p className="mt-2 text-[17px]">
          {order.item} × {order.quantity} · {order.price}
        </p>
        <button
          type="button"
          onClick={close}
          autoFocus
          className="mt-auto h-[54px] w-full rounded-[5px] bg-ink font-[family-name:var(--font-display)] text-[20px] font-medium uppercase text-white hover:bg-ink-soft"
        >
          {t.close}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-6 pb-[30px] pt-[30px]">
      <h2 className="text-[32px] leading-none">{t.title}</h2>

      <section className="mt-[80px]">
        <h3 className="border-b-[1.5px] border-ink pb-2 text-[28px] leading-[1.1]">{t.orderDetail}</h3>
        <dl className="mt-5 grid grid-cols-[54%_1fr] gap-x-3">
          <div className="min-w-0">
            <dt className="font-[family-name:var(--font-display)] text-[18px] font-medium uppercase leading-tight">{t.item}</dt>
            <dd className="mt-1 break-words text-[20px]">{order.item}</dd>
          </div>
          <div className="min-w-0">
            <dt className="font-[family-name:var(--font-display)] text-[18px] font-medium uppercase leading-tight">{t.quantity}</dt>
            <dd className="mt-1 text-[20px]">{order.quantity}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-[64px]">
        <h3 className="border-b-[1.5px] border-ink pb-2 text-[28px] leading-[1.1]">{t.price}</h3>
        <p className="mt-3 text-[20px]">{order.price}</p>
      </section>

      <div className="mt-auto flex flex-col gap-3 pt-10">
        {status === "error" && (
          <p role="alert" className="text-[13px] text-rewards-red">
            {t.failed}
          </p>
        )}
        <button
          type="button"
          aria-pressed={agreed}
          onClick={() => setAgreed((v) => !v)}
          disabled={paying}
          className="flex h-[41px] w-full items-center justify-center gap-2 rounded-[5px] border border-ink bg-white text-[16px] font-semibold text-ink hover:bg-[#f7efe9] aria-pressed:bg-ink aria-pressed:text-white disabled:opacity-60"
        >
          {agreed && <span aria-hidden="true">✓</span>}
          {t.agree}
        </button>
        <button
          type="button"
          aria-pressed={paypal}
          onClick={() => setPaypal((v) => !v)}
          disabled={paying}
          className="flex h-[41px] w-full items-center justify-center gap-[11px] rounded-[5px] bg-black text-[16px] font-semibold text-white outline-offset-2 hover:bg-[#222] aria-pressed:outline-[3px] aria-pressed:outline-[#ffc439] disabled:opacity-60"
        >
          <Image src="/payment/paypal-mark.png" alt="" width={19} height={19} />
          {t.paypal}
          {paypal && <span aria-hidden="true">✓</span>}
        </button>
        <button
          type="button"
          onClick={() => void pay()}
          disabled={!ready || paying}
          className="h-[54px] w-full rounded-[5px] bg-rewards-red font-[family-name:var(--font-display)] text-[20px] font-medium uppercase text-white hover:bg-rewards-red-deep disabled:cursor-not-allowed disabled:opacity-50"
        >
          {paying ? t.paying : t.submit}
        </button>
      </div>
    </div>
  );
}

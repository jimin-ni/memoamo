import { notFound } from "next/navigation";
import { CheckoutDemo } from "./checkout-demo";

// 개발 전용: 결제 팝업(CheckoutLeatherModal) 예시. 실제 결제는 하지 않는다. 배포에서는 404.
export default function CheckoutDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CheckoutDemo />;
}

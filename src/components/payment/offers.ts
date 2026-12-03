// 결제 팝업을 띄우는 상품 (아직 결제는 붙이지 않아 팝업만 뜬다). 이름과 단추 글은 정한 영문 그대로 두고, 설명만 언어를 따른다.
//   extraNotes  쪽지 트리: 방 주인이 아닌 사람이 오늘 쪽지 5개(notesPerDay)를 다 쓰고 또 쓰려 할 때 (engine/tree-write.js). 쪽지 1개당
//   hypeNote    쪽지 트리: 쪽지 쓰기 판의 HYPE 단추. 쪽지 1개당
//   hypeEntry   방명록: 이름 남기기 아래의 HYPE 단추
//   extendLimit 방명록: 이름 남기기 아래의 UNLOCK 단추. 긴 글(기본 한도의 두 배) 횟수를 산다: 방명록 이름, 트리 쪽지, 버블 메시지 (payment/credits-repo.ts)
//   asset       꾸미기: 유료 3D 가구 (room-editor.tsx 의 paidIds)
import type { CheckoutOrder } from "./checkout-modal";

export type OfferKey = "extraNotes" | "hypeNote" | "hypeEntry" | "extendLimit";

type Offer = { name: string; desc: { ko: string; en: string }; cta: string; price: string };

export const OFFERS: Record<OfferKey, Offer> = {
  extraNotes: { name: "EXTRA NOTES", desc: { ko: "오늘 쪽지를 더 남겨요", en: "Leave more notes today" }, cta: "UNLOCK", price: "$1.99" },
  hypeNote: { name: "HYPE NOTE", desc: { ko: "쪽지를 반짝이게, 눈에 띄게", en: "Make your note sparkle & stand out" }, cta: "HYPE", price: "$0.99" },
  hypeEntry: { name: "HYPE ENTRY", desc: { ko: "방명록 글을 돋보이게", en: "Highlight your guestbook post" }, cta: "HYPE", price: "$0.99" },
  extendLimit: { name: "EXTEND LIMIT", desc: { ko: "방명록, 쪽지, 채팅에 더 길게 써요 (5회)", en: "Longer posts in guestbook, notes & chat (5 uses)" }, cta: "UNLOCK", price: "$1.99" },
};

export const ASSET_PRICE = "$3.99";

export const offerOrder = (key: OfferKey): CheckoutOrder => ({ item: OFFERS[key].name, quantity: 1, price: OFFERS[key].price });
// 단추 글: "HYPE · $0.99"
export const offerCta = (key: OfferKey) => `${OFFERS[key].cta} · ${OFFERS[key].price}`;

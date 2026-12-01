// [시안 전용] 개발 서버에서만 읽는 주소 값. 저장하지 않고, 주소에서 빼면 원래 모습이다.
//   ?mock=<이름>  public/heap/mock-layouts/<이름>.json 으로 방 레이아웃을 바꿔 보인다 (DB 에는 쓰지 않는다)
//   ?look=<단계>  새 모습 시안을 단계까지 켠다. 2 빛, 3 더미의 먼 얼굴, 4 뭉툭한 자체 소품, 5 줄인 크기
const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search) : null;
const mock = q?.get('mock');
export const MOCK = mock && /^[\w-]+$/.test(mock) ? mock : null;
const LOOK = Number(q?.get('look')) || 0;
/** @param {number} step */
export const look = step => LOOK >= step;

// [시안 look 5] 동물의 숲처럼 줄인 크기: 0.6 m 아래는 그대로(더미 탁자 0.56 과 그 위 소품), 그 위로는 남는 높이의 60 % 만 둔다
// (조리대 0.9 → 0.78, 냉장고 1.84 → 1.34, 미니미 0.98 그대로).
// 높이 h 를 줄인 높이로, 벽에 건 물건의 높이 y 도 같은 곡선으로 옮긴다
const SQUASH_FROM = 0.6, SQUASH_K = 0.6;
export const squash = v => (!look(5) || v <= SQUASH_FROM ? v : SQUASH_FROM + (v - SQUASH_FROM) * SQUASH_K);

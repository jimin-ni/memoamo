// 물줄기 로고를 워커에서 OffscreenCanvas 로 그린다 (logo-stream-live.tsx 가 띄운다).
// CSS 의 stroke-dashoffset 애니메이션은 메인 스레드에서 돈다. 방 엔진이 뜨는 동안 메인 스레드가 바쁘면
// 물줄기가 멈칫한다. 워커는 메인 스레드와 따로 돌아 그동안에도 끊기지 않는다.
// 그림은 logo-stream.tsx 의 SVG 와 같다: 흐린 로고를 칠하고, 로고 모양 안에서 마디마다 자기 칸만큼 대시로 칠한다.
// 마디 값과 시각은 메인에서 받는다. 이 파일이 React 나 CSS 를 끌어오지 않게 하려고서다.

type Piece = { d: string; L: number; width?: number; x0: number; x1: number; y0: number; y1: number };
type Init = {
  type: "init";
  canvas: OffscreenCanvas;
  icon: string;
  pieces: Piece[];
  timing: { at: number; dur: number }[];
  fill: number;
  hold: number;
  cycle: number;
  // 한 바퀴가 시작된 시각 (timeOrigin 기준 절대 ms). CSS 애니메이션과 같은 자리에서 이어 그린다.
  epoch: number;
};
type Msg = Init | { type: "size"; width: number; height: number } | { type: "stop" };

const VIEW_W = 84;
const VIEW_H = 28;
const DIM = "rgba(243, 234, 219, 0.14)";
const INK = "#f3eadb";

let init: Init | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let icon: Path2D | null = null;
let paths: Path2D[] = [];
let running = false;
let posted = false;

const scope = self as unknown as {
  requestAnimationFrame?: (cb: () => void) => number;
  postMessage: (msg: unknown) => void;
  onmessage: ((e: MessageEvent<Msg>) => void) | null;
};
const nextFrame = (cb: () => void) =>
  scope.requestAnimationFrame ? scope.requestAnimationFrame(cb) : setTimeout(cb, 16);

// 마디 i 의 대시 위치. null 이면 그리지 않는다 (차오르기 전, 다 빠진 뒤). CSS @keyframes 와 같은 선형 보간.
function offsetOf(i: number, t: number): number | null {
  if (!init) return null;
  const { at, dur } = init.timing[i];
  const L = init.pieces[i].L;
  const drain = at + init.fill + init.hold;
  if (t <= at || t >= drain + dur) return null;
  if (t < at + dur) return L * (1 - (t - at) / dur);
  if (t <= drain) return 0;
  return -L * ((t - drain) / dur);
}

function draw() {
  if (!running || !init || !ctx || !icon) return;
  const { canvas } = ctx;
  const now = performance.timeOrigin + performance.now();
  const t = (((now - init.epoch) % init.cycle) + init.cycle) % init.cycle;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  ctx.fillStyle = DIM;
  ctx.fill(icon);
  ctx.save();
  ctx.clip(icon);
  ctx.strokeStyle = INK;
  init.pieces.forEach((p, i) => {
    const off = offsetOf(i, t);
    if (off === null || !ctx) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
    ctx.clip();
    ctx.lineWidth = p.width ?? 9.5;
    ctx.setLineDash([p.L, p.L]);
    ctx.lineDashOffset = off;
    ctx.stroke(paths[i]);
    ctx.restore();
  });
  ctx.restore();
  if (!posted) {
    posted = true;
    scope.postMessage({ type: "drawn" });
  }
  nextFrame(draw);
}

scope.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === "init") {
    init = msg;
    ctx = msg.canvas.getContext("2d");
    icon = new Path2D(msg.icon);
    paths = msg.pieces.map((p) => new Path2D(p.d));
    running = true;
    nextFrame(draw);
  } else if (msg.type === "size" && ctx) {
    ctx.canvas.width = Math.max(1, Math.round(msg.width));
    ctx.canvas.height = Math.max(1, Math.round(msg.height));
  } else if (msg.type === "stop") {
    running = false;
  }
};

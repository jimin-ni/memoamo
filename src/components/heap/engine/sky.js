// 창밖 풍경: 창 상자의 안쪽 뒷면에 그리는 그림 (삼각형 0, 텍스처 하나). 하늘 그라데이션 위에 먼 언덕, 먼 지붕들, 가까운 지붕들을 평평한 색 판으로 겹친다.
// 색은 그 시각의 하늘(time.js 의 sky 세 색)에서 섞어 만든다: 먼 것일수록 하늘 아래 색에 가깝고, 가까울수록 짙다 (공기 원근).
// 밤(lit 1)에는 가까운 집 창 몇 개에 따뜻한 불이 켜진다. 모양은 늘 같은 씨앗으로 뽑아 시간이 바뀌어도 풍경은 그대로다.
import { mulberry32 } from './util.js';

const W = 512, H = 384;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c.map(Math.round).join(',')})`;
const OLIVE = [86, 83, 68], INK = [46, 38, 30], WARM = [255, 206, 132];

// 풍경의 모양: 한 번 뽑아 둔다. x, w 는 0..1 (가로), 높이는 0..1 (아래에서)
const SHAPES = (() => {
  const r = mulberry32(5150), far = [], near = [], hills = [];
  for (let x = -0.05; x < 1.05; x += 0.07 + r() * 0.08) far.push({ x, w: 0.05 + r() * 0.07, h: 0.2 + r() * 0.16, roof: r() < 0.45 });
  for (let x = -0.08; x < 1.05; x += 0.14 + r() * 0.1) {
    const w = 0.1 + r() * 0.08, h = 0.1 + r() * 0.12, wins = [];
    for (let k = 0; k < 3; k++) if (r() < 0.55) wins.push({ u: 0.18 + k * 0.26, v: 0.35 + r() * 0.25, on: r() });
    near.push({ x, w, h, roof: 0.05 + r() * 0.05, chimney: r() < 0.4 ? 0.2 + r() * 0.5 : -1, wins });
  }
  for (let k = 0; k <= 8; k++) hills.push([k / 8, 0.28 + Math.sin(k * 1.7 + 0.4) * 0.05 + r() * 0.04]);
  return { far, near, hills };
})();

/**
 * @param {HTMLCanvasElement} c W x H 캔버스
 * @param {number[][]} sky 하늘 세 색 (위, 가운데, 아래) [r, g, b] 0..255
 * @param {number} lit 0..1 가까운 집 창의 불
 */
export function paintView(c, sky, lit) {
  const g = c.getContext('2d'), Y = v => H * (1 - v);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, css(sky[0])); gr.addColorStop(0.6, css(sky[1])); gr.addColorStop(1, css(sky[1]));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // 먼 언덕: 각진 능선 (점 아홉)
  g.fillStyle = css(mix(sky[1], OLIVE, 0.35));
  g.beginPath(); g.moveTo(0, H); for (const [x, v] of SHAPES.hills) g.lineTo(x * W, Y(v)); g.lineTo(W, H); g.closePath(); g.fill();
  // 먼 지붕들
  g.fillStyle = css(mix(sky[2], OLIVE, 0.45));
  for (const b of SHAPES.far) {
    const x0 = b.x * W, x1 = (b.x + b.w) * W, top = Y(b.h);
    g.fillRect(x0, top, x1 - x0, H - top);
    if (b.roof) { g.beginPath(); g.moveTo(x0, top); g.lineTo((x0 + x1) / 2, top - (x1 - x0) * 0.35); g.lineTo(x1, top); g.closePath(); g.fill(); }
  }
  // 가까운 지붕들: 박공 지붕, 굴뚝, 밤에는 창 불
  const wall = mix(sky[2], INK, 0.55), roof = mix(sky[2], INK, 0.72);
  for (const b of SHAPES.near) {
    const x0 = b.x * W, x1 = (b.x + b.w) * W, top = Y(b.h), peak = top - b.roof * H, cx = (x0 + x1) / 2;
    g.fillStyle = css(wall); g.fillRect(x0, top, x1 - x0, H - top);
    g.fillStyle = css(roof);
    g.beginPath(); g.moveTo(x0 - 6, top + 2); g.lineTo(cx, peak); g.lineTo(x1 + 6, top + 2); g.closePath(); g.fill();
    if (b.chimney > 0) { const chx = x0 + (x1 - x0) * b.chimney; g.fillRect(chx, peak + (top - peak) * 0.35 - 18, 9, 22); }
    for (const w of b.wins) {
      const on = lit > 0 && w.on < 0.35 + lit * 0.5;
      g.fillStyle = css(on ? mix(wall, WARM, Math.min(1, lit * 1.2)) : mix(wall, INK, 0.25));
      g.fillRect(x0 + (x1 - x0) * w.u, top + (H - top) * (1 - w.v) * 0.45, Math.max(6, (x1 - x0) * 0.13), 10);
    }
  }
}
export const VIEW_SIZE = { w: W, h: H };

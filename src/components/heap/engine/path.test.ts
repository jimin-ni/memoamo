import { describe, expect, it } from "vitest";
import { setupPath } from "./path.js";

type Point = { x: number; z: number };
type Ctx = {
  OBST: never[]; RX: number; RZ: number; build: { obst: object[] };
  planPath: (from: Point, to: Point, opts?: { snap?: boolean; near?: boolean }) => Point[] | null;
  walkFree: (x: number, z: number, margin?: number) => boolean;
};

// 폭 6 방을 상자 둘로 막고 가운데에 gap 만큼 틈을 둔다
function room(gap: number) {
  const obst = [1, -1].map((s) => ({ x: 0, z: (s * (3 + gap / 2)) / 2, hw: 0.3, hd: (3 - gap / 2) / 2 }));
  const ctx = { OBST: [], RX: 3, RZ: 3, build: { obst } } as unknown as Ctx;
  setupPath(ctx);
  return ctx;
}
const from = { x: -2, z: 0 };
const to = { x: 2, z: 0 };

describe("planPath 좁은 틈", () => {
  it.each([0.4, 0.5, 0.6])("틈 %s: 장애물에 걸리지 않고 도착하는 길을 준다", (gap) => {
    const ctx = room(gap);
    const path = ctx.planPath(from, to, { snap: true });
    expect(path).not.toBeNull();
    let prev = from;
    for (const p of path!) {
      for (let t = 0; t <= 100; t++) {
        const x = prev.x + ((p.x - prev.x) * t) / 100;
        const z = prev.z + ((p.z - prev.z) * t) / 100;
        expect(ctx.walkFree(x, z, 0)).toBe(true);
      }
      prev = p;
    }
    expect(prev.x).toBeCloseTo(to.x);
    expect(prev.z).toBeCloseTo(to.z);
  });

  it("닿을 수 없는 곳: near 면 가장 가까운 닿는 곳까지 간다", () => {
    const path = room(0.2).planPath(from, to, { snap: true, near: true });
    expect(path).not.toBeNull();
    expect(path!.at(-1)!.x).toBeLessThan(0);
  });

  it("틈 0.2: 길이 없으면 null", () => {
    expect(room(0.2).planPath(from, to, { snap: true })).toBeNull();
  });
});

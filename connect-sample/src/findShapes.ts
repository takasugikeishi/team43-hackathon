// 画面(index.html)と検出処理(detect-sample/src/detect)のつなぎ役。
// 画面が受け取りたい形 { name, x, y, w, angle } に、検出結果を直して返す。
//
// 本物: 富士山の位置・幅・傾き、無地(近すぎました)の判定
// 仮  : 鷹と茄子。検出処理にまだ無いので、画面で選ばれたものを空いている場所に置くだけ

import { DEFAULTS, err, ok } from "../../detect-sample/src/detect";
import type {
  DetectResult,
  Point,
  Result,
} from "../../detect-sample/src/detect";
import { detectShape } from "../../detect-sample/src/detect/shape-detect";
import { fuji } from "../../detect-sample/src/detect/shapes";
import { shrink } from "../../detect-sample/src/detect/utils";

export type BonusName = "鷹" | "茄子";

/** 画面側が受け取る星座1つ分。x・y・w は写真の左上を 0、右下を 1 とした割合 */
export interface FoundShape {
  name: "富士" | BonusName;
  /** 下絵の枠の中心 */
  x: number;
  y: number;
  /** 下絵の枠の幅 */
  w: number;
  /** 傾き(度)。時計回りが正 */
  angle: number;
}

export interface FindResult {
  /** 見つけた星座。無地なら空 */
  shapes: FoundShape[];
  type: DetectResult["type"];
  score: number;
  /** 縮小から検出までの時間(ミリ秒) */
  elapsed: number;
}

/**
 * 写真から星座を探す。
 *
 * @param canvas 占う写真。画面側で正方形に切り取ってあること
 * @param bonuses 仮で出す鷹・茄子
 */
export function findShapes(
  canvas: HTMLCanvasElement,
  bonuses: BonusName[],
): Result<FindResult, string> {
  const start = performance.now();
  const detected = detectFuji(canvas);
  if (!detected.ok) return err(detected.error);
  const { type, line, score } = detected.value;
  const elapsed = performance.now() - start;
  const shapes =
    type === "found" ? [fitFuji(line), ...mockBonuses(line, bonuses)] : [];
  return ok({ shapes, type, score, elapsed });
}

/**
 * 富士山を探す。
 *
 * detect/index.ts の detect() は探す形が星に固定されているので、
 * 中で行っている「縮小 → 検出」を、形だけ富士山に変えて呼ぶ。
 * detect() が富士山を探すようになったら、detect(canvas) に置き換えられる。
 */
function detectFuji(canvas: HTMLCanvasElement): Result<DetectResult, string> {
  const image = shrink(canvas);
  if (!image.ok) return err(image.error);
  return ok(detectShape(image.value, fuji, DEFAULTS));
}

/** index.html の KATACHI["富士"] の、枠の大きさと稜線の星(左の裾から右の裾へ)。変えるときは両方そろえる */
const FUJI_BOX = { width: 100, height: 60 };
const FUJI_RIDGE = [
  [0, 52],
  [15, 46],
  [27, 35],
  [41, 14],
  [50, 17],
  [59, 14],
  [73, 35],
  [85, 46],
  [100, 52],
] as const;

/**
 * 検出した稜線に、画面の富士山の下絵が最もよく重なる位置・幅・傾きを求める(最小二乗法)。
 *
 * 画面の下絵は縦横比が決まっているので、検出した山の高さと幅の比はそのままは再現されない。
 *
 * @param line 左の裾から右の裾までの線。点は横方向にほぼ等間隔に並んでいる
 */
function fitFuji(line: Point[]): FoundShape {
  const pairs = FUJI_RIDGE.map(([x, y]) => ({
    // 枠の中心を原点にした、下絵の星の位置
    from: { x: x - FUJI_BOX.width / 2, y: y - FUJI_BOX.height / 2 },
    // その星に対応する、検出した線の上の点
    to: line[Math.round((x / FUJI_BOX.width) * (line.length - 1))],
  }));
  const from = center(pairs.map((pair) => pair.from));
  const to = center(pairs.map((pair) => pair.to));
  let dot = 0;
  let cross = 0;
  let size = 0;
  for (const pair of pairs) {
    const fx = pair.from.x - from.x;
    const fy = pair.from.y - from.y;
    const tx = pair.to.x - to.x;
    const ty = pair.to.y - to.y;
    dot += fx * tx + fy * ty;
    cross += fx * ty - fy * tx;
    size += fx * fx + fy * fy;
  }
  // 下絵の点 p は「to + 回転と拡大(p - from)」に移る。枠の中心は p = 0
  const cosine = dot / size;
  const sine = cross / size;
  return {
    name: "富士",
    x: to.x - (from.x * cosine - from.y * sine),
    y: to.y - (from.x * sine + from.y * cosine),
    w: Math.hypot(cosine, sine) * FUJI_BOX.width,
    angle: (Math.atan2(sine, cosine) * 180) / Math.PI,
  };
}

/** 点の集まりの重心 */
function center(points: Point[]): Point {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

// ---- ここから仮の実装。鷹と茄子を検出できるようになったら消す ----

/** 大きさと傾きは、試作(docs/ui-prototype)の仮の値と同じ */
const MOCK_BONUSES: Record<BonusName, Omit<FoundShape, "name">> = {
  鷹: { x: 0.78, y: 0.16, w: 0.3, angle: 12 },
  茄子: { x: 0.72, y: 0.74, w: 0.24, angle: -18 },
};
const MOCK_SPOTS: Point[] = [0.18, 0.5, 0.82].flatMap((y) =>
  [0.2, 0.5, 0.8].map((x) => ({ x, y })),
);

/**
 * 鷹・茄子を、写真の中身とは関係なく置く。
 *
 * まず試作と同じ場所に置き、富士山や先に置いたものと重なるなら、一番離れた場所へ移す。
 */
function mockBonuses(line: Point[], names: BonusName[]): FoundShape[] {
  const occupied = [...line];
  return names.map((name) => {
    const mock = MOCK_BONUSES[name];
    const clearance = (spot: Point) =>
      Math.min(
        ...occupied.map((point) =>
          Math.hypot(point.x - spot.x, point.y - spot.y),
        ),
      );
    let spot: Point = mock;
    if (clearance(mock) < mock.w / 2 + 0.05)
      for (const other of MOCK_SPOTS)
        if (clearance(other) > clearance(spot)) spot = other;
    occupied.push(spot);
    return { ...mock, name, x: spot.x, y: spot.y };
  });
}

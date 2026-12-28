import type { Preprocessed, Shape, TemplatePoint } from "./type";

/**
 * 型を (centerX, baseY) に置いたとき、どれだけ輪郭に沿うかを採点する。
 *
 * 各点の位置と向きで nearness を引き、形の部分ごとに平均する。画像の外に出た点は 0 点。
 * 部分ごとの平均を1つの点数にまとめる方法は、shape.combineParts() が決める。
 *
 * 最後に大きさの補正を掛ける。半幅が画像の幅の 34% 以上なら 1 倍で、小さいほど下がる。
 *
 * @param shape 探す形
 * @param preprocessed 前処理の結果
 * @param points template() で作った型
 * @param centerX 底辺の中央の x(px)
 * @param baseY 底辺の中央の y(px)
 * @param halfWidth 型の半幅(px)。大きさの補正に使う
 * @returns 一致度 0〜1
 */
export function scoreAt(
  shape: Shape,
  preprocessed: Preprocessed,
  points: TemplatePoint[],
  centerX: number,
  baseY: number,
  halfWidth: number,
): number {
  const { width, height, pixelCount, nearness } = preprocessed;
  const totals = new Array<number>(shape.partCount).fill(0);
  const counts = new Array<number>(shape.partCount).fill(0);
  for (const point of points) {
    const x = Math.round(centerX + point.x);
    const y = Math.round(baseY + point.y);
    const isOutside = x < 0 || y < 0 || x >= width || y >= height;
    const value = isOutside
      ? 0
      : nearness[point.direction * pixelCount + y * width + x];
    totals[point.part] += value;
    counts[point.part]++;
  }
  // 点が1つもない部分は 0 点にする
  const averages = totals.map((total, part) => total / (counts[part] || 1));
  // 大きい形を少し優遇
  return (
    shape.combineParts(averages) *
    (0.7 + 0.3 * Math.min(1, halfWidth / (0.34 * width)))
  );
}

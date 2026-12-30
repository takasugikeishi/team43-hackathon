import { LINE_POINT_COUNT } from "./config";
import { template } from "./template";
import type { Candidate, OutlinePoint, Preprocessed, Shape } from "./type";

/**
 * 見つけた形の線を、実際の輪郭へ滑らかに吸い寄せる。
 *
 * 線を 90 点に分け、各点を線と直角の方向に -maxOffset〜maxOffset px の範囲で動かす。
 * 次の3つの合計が最小になる動かし方を、動的計画法で求める。
 * - 輪郭から離れているほど増える (1 - 輪郭への近さ²)
 * - 隣の点と動かす量が違うほど増える (0.12 × 差²)。差は 2px まで
 * - 元の位置から離れるほど増える (最大 0.15)
 *
 * 左端から順に最小の合計を求め、右端から逆にたどって各点の動かす量を決める。
 * 最後に前後の点と平均し、がたつきを抑える。
 *
 * @param shape 探す形
 * @param preprocessed 前処理の結果
 * @param candidate 探索で選んだ候補
 * @param maxOffset 動かせる最大距離(px)。0 なら動かさない
 * @returns 補正した線の [x, y](px)。始点から終点の順
 */
export function snapLine(
  shape: Shape,
  preprocessed: Preprocessed,
  candidate: Candidate,
  maxOffset: number,
): [number, number][] {
  const { width, height, pixelCount, nearness } = preprocessed;
  const { centerX, baseY, halfWidth, shapeHeight, tilt } = candidate;
  const pointCount = LINE_POINT_COUNT;
  // 動かす量は -maxOffset〜maxOffset の整数。配列では 0 から始まる番号(choice)で扱う
  const choiceCount = 2 * maxOffset + 1;
  const points = template(shape, halfWidth, shapeHeight, tilt, pointCount);
  /** 点を、線と直角の方向に offset px 動かした位置を返す */
  const movePoint = (point: OutlinePoint, offset: number): [number, number] => [
    centerX + point.x - Math.sin(point.angle) * offset,
    baseY + point.y + Math.cos(point.angle) * offset,
  ];

  // 左端から順に、「この点でこの動かし方を選ぶときの、ここまでの最小の合計」を求める
  const previousChoices: Uint8Array[] = [];
  let costs = new Float32Array(choiceCount);
  points.forEach((point, index) => {
    const nextCosts = new Float32Array(choiceCount);
    const cameFrom = new Uint8Array(choiceCount);
    for (let choice = 0; choice < choiceCount; choice++) {
      const offset = choice - maxOffset;
      const [x, y] = movePoint(point, offset).map(Math.round);
      const isOutside = x < 0 || y < 0 || x >= width || y >= height;
      const value = isOutside
        ? 0
        : nearness[point.direction * pixelCount + y * width + x];
      let minimumCost = index ? Infinity : 0;
      if (index)
        for (
          let previous = Math.max(0, choice - 2);
          previous <= Math.min(choiceCount - 1, choice + 2);
          previous++
        ) {
          const cost =
            costs[previous] + 0.12 * (choice - previous) * (choice - previous);
          if (cost < minimumCost) {
            minimumCost = cost;
            cameFrom[choice] = previous;
          }
        }
      nextCosts[choice] =
        minimumCost +
        (1 - value * value) +
        0.15 * (offset / (maxOffset || 1)) ** 2;
    }
    previousChoices.push(cameFrom);
    costs = nextCosts;
  });

  // 合計が最小の右端から逆にたどり、各点の動かす量を決める
  let choice = costs.indexOf(Math.min(...costs));
  const offsets: number[] = [];
  for (let index = pointCount - 1; index >= 0; index--) {
    offsets[index] = choice - maxOffset;
    choice = previousChoices[index][choice];
  }
  const smoothedOffsets = offsets.map(
    (offset, index) =>
      (offsets[Math.max(0, index - 1)] +
        2 * offset +
        offsets[Math.min(pointCount - 1, index + 1)]) /
      4,
  );
  return points.map((point, index) => movePoint(point, smoothedOffsets[index]));
}

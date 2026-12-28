/**
 * 各画素から、値が 0 の一番近い画素までの距離を求める(距離変換)。
 *
 * 左上から右下へ、次に右下から左上へと2回なぞり、「隣の画素の距離 + 1歩分」の
 * 最小値を伝えていく。1歩は縦横 0.955、斜め 1.3693 とし、直線距離に近づける。
 * 誤差が積もらないよう、65536 倍した整数で計算し、最後に px へ戻す。
 *
 * @param layer 距離の起点にしたい画素だけを 0 にした画像
 * @returns 距離(px)。0 の画素が1つもなければ、すべて非常に大きな値になる
 */
export function distanceTransform(
  layer: Uint8Array,
  width: number,
  height: number,
): Float32Array {
  const scale = 65536;
  const straightStep = Math.round(0.955 * scale);
  const diagonalStep = Math.round(1.3693 * scale);
  // 端の処理を省くため、周りに1画素の余白(非常に大きな値)を付ける
  const stride = width + 2;
  const distances = new Int32Array(stride * (height + 2)).fill(1 << 29);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const position = (y + 1) * stride + x + 1;
      distances[position] =
        layer[y * width + x] === 0
          ? 0
          : Math.min(
              distances[position - stride - 1] + diagonalStep,
              distances[position - stride] + straightStep,
              distances[position - stride + 1] + diagonalStep,
              distances[position - 1] + straightStep,
            );
    }
  const result = new Float32Array(width * height);
  for (let y = height - 1; y >= 0; y--)
    for (let x = width - 1; x >= 0; x--) {
      const position = (y + 1) * stride + x + 1;
      distances[position] = Math.min(
        distances[position],
        distances[position + stride + 1] + diagonalStep,
        distances[position + stride] + straightStep,
        distances[position + stride - 1] + diagonalStep,
        distances[position + 1] + straightStep,
      );
      result[y * width + x] = distances[position] / scale;
    }
  return result;
}

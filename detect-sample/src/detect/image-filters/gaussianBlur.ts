import { reflect } from "./helper";

/**
 * ガウスぼかしを掛ける。
 *
 * 近い画素ほど大きな重みで平均する。横方向と縦方向に分けて行うので、
 * 計算量は「範囲の広さの2乗」ではなく「広さの2倍」で済む。
 *
 * @param gray グレースケール画像
 * @param width 画像の幅(px)
 * @param height 画像の高さ(px)
 * @param sigma ぼかしの強さ。0 以下ならぼかさない
 */
export function gaussianBlur(
  gray: Uint8Array,
  width: number,
  height: number,
  sigma: number,
): Uint8Array {
  if (sigma <= 0) return gray.slice(); // ぼかさない場合はコピーして返す

  const weights = gaussianWeights(sigma, blurRadius(sigma));
  const horizontal = blurHorizontally(gray, width, height, weights);
  return blurVertically(horizontal, width, height, weights);
}

/**
 * ぼかすときに片側で何画素先まで見るかを求める。
 *
 * ±3σ の範囲で重みの約99.7%を拾えるので、全体の幅は 6σ + 中心の1画素。
 * それを半分にして半径にする。+1 には、半径が半端なときに切り上げて
 * 範囲が足りなくなるのを防ぐ効果もある。
 */
function blurRadius(sigma: number): number {
  return Math.round(sigma * 6 + 1) >> 1;
}

/** 整数にした重みの合計。256 = 2^8 なので、後でビットシフトで割れる。 */
const WEIGHT_SUM = 256;

/**
 * ガウスぼかしの重みを、合計がちょうど 256 になる整数で求める。
 *
 * 中央の画素ほど重く、離れるほど軽くなる。重みは左右対称。
 * 例: sigma = 1, radius = 3 → [1, 14, 62, 102, 62, 14, 1]
 *
 * 四捨五入で出た誤差を隣の重みに繰り越し、最後に中央の重みで合計を合わせる。
 * OpenCV と同じ求め方で、結果を画素単位で一致させるために必要。
 *
 * ガウス関数(d は中央からの距離):
 * $$g(d) = \exp\left( -\frac{d^2}{2\sigma^2} \right)$$
 *
 * [ガウスぼかしのイメージ参考動画](https://www.youtube.com/shorts/IvSUOiozUl8)
 *
 * @param sigma ぼかしの強さ。0 より大きい値
 * @param radius 中央から端までの画素数
 */
function gaussianWeights(sigma: number, radius: number): number[] {
  const length = 2 * radius + 1; // 左側 + 中央 + 右側

  // 1. ガウス関数の値を小数で求める(合計はまだ揃っていない)
  const gaussianValues = Array.from({ length }, (_, index) => {
    const distance = index - radius;
    return Math.exp(-(distance ** 2) / (2 * sigma ** 2));
  });
  const gaussianSum = gaussianValues.reduce((sum, value) => sum + value, 0);

  // 2. 左端から中央の手前まで整数に直し、右側にも同じ値を入れる
  const weights = new Array<number>(length).fill(0);
  let roundingError = 0; // 四捨五入で失われた分。次の重みに足す
  let leftSum = 0;
  for (let left = 0; left < radius; left++) {
    const right = length - 1 - left; // 1は中央のインデックス
    const idealWeight = (gaussianValues[left] / gaussianSum) * WEIGHT_SUM;
    const adjustedWeight = idealWeight + roundingError;
    const weight = Math.round(adjustedWeight);
    roundingError = adjustedWeight - weight;

    weights[left] = weight;
    weights[right] = weight;
    leftSum += weight;
  }

  // 3. 残りを中央の重みにして、合計をちょうど 256 にする
  weights[radius] = WEIGHT_SUM - 2 * leftSum;
  return weights;
}

/**
 * 横方向にぼかす。
 *
 * @returns 256 倍した値。丸め誤差を出さないよう、割らずに返す。2^8倍してるので、要は下位8ビットが小数部ってこと～
 */
function blurHorizontally(
  gray: Uint8Array,
  width: number,
  height: number,
  weights: ArrayLike<number>,
): Uint16Array {
  const radius = weights.length >> 1;
  const blurred = new Uint16Array(gray.length);

  // 左右に radius 画素ずつ折り返した行を作り、端の判定を省く
  const paddedRow = new Uint8Array(width + 2 * radius);
  // paddedRow の各位置に、元の行の何列目を入れるか
  const paddedColumns = Int32Array.from(paddedRow, (_, index) =>
    reflect(index - radius, width),
  );

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let index = 0; index < paddedRow.length; index++)
      paddedRow[index] = gray[row + paddedColumns[index]];
    for (let x = 0; x < width; x++)
      blurred[row + x] = weightedSum(paddedRow, x, weights);
  }
  return blurred;
}

/** values の start 番目から順に重みを掛けて合計する。 */
function weightedSum(
  values: Uint8Array,
  start: number,
  weights: ArrayLike<number>,
): number {
  let sum = 0;
  for (let index = 0; index < weights.length; index++)
    sum += weights[index] * values[start + index];
  return sum;
}

/**
 * 縦方向にぼかし、値を 0〜255 に戻す。
 *
 * メモリを連続した順に読めるよう、1画素ずつではなく1行ずつ足し込む。
 *
 * @param horizontal 横方向にぼかした画像（256 倍した値）
 */
function blurVertically(
  horizontal: Uint16Array,
  width: number,
  height: number,
  weights: ArrayLike<number>,
): Uint8Array {
  const radius = weights.length >> 1;
  const blurred = new Uint8Array(horizontal.length);
  const sums = new Int32Array(width); // 256×256 倍した値

  for (let y = 0; y < height; y++) {
    sums.fill(0);
    for (let index = 0; index < weights.length; index++) {
      const sourceRow = reflect(y + index - radius, height) * width;
      addWeightedRow(sums, horizontal, sourceRow, weights[index]);
    }
    // 65536 (= 256×256) で割って元の範囲に戻す。1 << 15 は四捨五入のため
    for (let x = 0; x < width; x++)
      blurred[y * width + x] = (sums[x] + (1 << 15)) >> 16;
  }
  return blurred;
}

/** source の1行に重みを掛けて sums に足し込む。 */
function addWeightedRow(
  sums: Int32Array,
  source: Uint16Array,
  sourceRow: number,
  weight: number,
): void {
  for (let x = 0; x < sums.length; x++)
    sums[x] += weight * source[sourceRow + x];
}

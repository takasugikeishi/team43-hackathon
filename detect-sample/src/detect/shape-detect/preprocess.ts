import {
  canny,
  clampToEdge,
  distanceTransform,
  gaussianBlur,
  reflect,
  sobel,
  toGrayscale,
} from "../image-filters";
import { DIRECTION_COUNT } from "./config";
import { directionOf } from "./direction";
import type { DetectOptions, Preprocessed } from "./type";

/**
 * 勾配の強さの分布から、Canny のしきい値と、はっきりした画素の割合を求める。
 *
 * しきい値は、強い方から数えて全体の edgeRatio に届くところに置く。
 * 写真ごとに決めるので、薄いしわしかない写真でも輪郭を拾える。
 *
 * @param edgeRatio 輪郭として残す画素の割合の目安
 */
function measureGradient(
  gradientX: Int16Array,
  gradientY: Int16Array,
  edgeRatio: number,
): { highThreshold: number; clearRatio: number } {
  const pixelCount = gradientX.length;
  const histogram = new Uint32Array(2100);
  let clearCount = 0;
  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const strength = Math.abs(gradientX[pixel]) + Math.abs(gradientY[pixel]);
    histogram[Math.min(2099, strength)]++;
    if (strength > 40) clearCount++;
  }
  let highThreshold = 2099;
  for (
    let accumulated = 0;
    highThreshold > 12 && accumulated < pixelCount * edgeRatio;
    highThreshold--
  )
    accumulated += histogram[highThreshold];
  return { highThreshold, clearRatio: clearCount / pixelCount };
}

/**
 * 輪郭の画素を、線の向きごとの画像に分ける。
 *
 * 向きの境目で漏れないよう、隣の方向の画像にも入れる。
 *
 * @returns 向きごとの画像。距離変換に使えるよう、輪郭を 0、それ以外を 255 にする
 */
function splitByDirection(
  edges: Uint8Array,
  gradientX: Int16Array,
  gradientY: Int16Array,
): Uint8Array[] {
  const layers = Array.from({ length: DIRECTION_COUNT }, () =>
    new Uint8Array(edges.length).fill(255),
  );
  for (let pixel = 0; pixel < edges.length; pixel++) {
    if (!edges[pixel]) continue;
    // 勾配は輪郭と直角なので、90度回して輪郭の向きにする
    const direction = directionOf(
      Math.atan2(gradientY[pixel], gradientX[pixel]) + Math.PI / 2,
    );
    const next = (direction + 1) % DIRECTION_COUNT;
    const previous = (direction + DIRECTION_COUNT - 1) % DIRECTION_COUNT;
    layers[direction][pixel] = 0;
    layers[next][pixel] = 0;
    layers[previous][pixel] = 0;
  }
  return layers;
}

/**
 * 向きごとの画像を距離変換し、「輪郭への近さ」の地図にまとめる。
 *
 * 近さは輪郭の上で 1、離れるほど 0 に近づく(3px で約 0.61、6px で約 0.14)。
 *
 * @param layers splitByDirection() の結果
 * @param measureDistance 1枚の画像を距離変換する関数
 */
function buildNearness(
  layers: Uint8Array[],
  measureDistance: (layer: Uint8Array) => Float32Array,
): Float32Array {
  const pixelCount = layers[0].length;
  const nearness = new Float32Array(layers.length * pixelCount);
  layers.forEach((layer, direction) => {
    const distances = measureDistance(layer);
    for (let pixel = 0; pixel < pixelCount; pixel++)
      nearness[direction * pixelCount + pixel] = Math.exp(
        (-distances[pixel] * distances[pixel]) / 18,
      );
  });
  return nearness;
}

/**
 * 前処理。画像から、向きごとの「輪郭への近さ」の地図(nearness)を作る。
 *
 * 1. グレースケールにして、ぼかす
 * 2. Sobel で横(gradientX)と縦(gradientY)の明るさの変化を求める
 * 3. 変化の大きさの分布から、Canny のしきい値を写真ごとに決める
 * 4. Canny で輪郭の画素を取り出す
 * 5. 輪郭を向きで 8 方向に分ける。境目で漏れないよう、隣の方向にも入れる
 * 6. 方向ごとに距離変換し、輪郭の上で 1、離れるほど 0 に近づく値にする
 *
 * 探索のたびに輪郭までの距離を計算せず、この地図を引くだけで採点できる。
 *
 * @param image 縮小済みの画像
 * @param options 設定。ここでは blur と edge を使う
 */
export function preprocess(
  image: ImageData,
  options: DetectOptions,
): Preprocessed {
  const { width, height } = image;
  const gray = gaussianBlur(toGrayscale(image), width, height, options.blur);
  const { gradientX, gradientY } = sobel(gray, width, height, reflect);
  const { highThreshold, clearRatio } = measureGradient(
    gradientX,
    gradientY,
    options.edge,
  );
  // 輪郭の抽出には、画像の外を端の画素で埋めた勾配を使う(移植元と結果をそろえるため)
  const edgeGradient = sobel(gray, width, height, clampToEdge);
  const edges = canny(
    edgeGradient.gradientX,
    edgeGradient.gradientY,
    width,
    height,
    highThreshold * 0.4,
    highThreshold,
  );
  const layers = splitByDirection(edges, gradientX, gradientY);
  const nearness = buildNearness(layers, (layer) =>
    distanceTransform(layer, width, height),
  );
  return {
    width,
    height,
    pixelCount: width * height,
    nearness,
    edges,
    gray,
    clearRatio,
  };
}

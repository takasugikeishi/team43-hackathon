import type { Shape } from "../shape-detect";

/** 山頂の平らな部分の半幅。山の半幅を 1 としたときの割合 */
const SUMMIT_HALF_WIDTH = 0.13;

/**
 * 富士山の稜線の形を表す関数。富士山らしさはここで決まる。
 *
 * position の絶対値が SUMMIT_HALF_WIDTH 以下なら山頂として高さ 1 を返す。その外側は 1.45 乗の曲線で下げ、
 * 山頂の近くは急で、裾ほどゆるやかな斜面にする。
 *
 * @param position 横位置。-1 が左の裾、0 が山の中央、1 が右の裾
 * @returns 高さ。0 が裾、1 が山頂
 */
const ridgeHeight = (position: number): number => {
  const distance = Math.abs(position);
  return distance <= SUMMIT_HALF_WIDTH
    ? 1
    : Math.pow((1 - distance) / (1 - SUMMIT_HALF_WIDTH), 1.45);
};

/** 富士山。左の裾から山頂を通って右の裾までの線 */
export const fuji: Shape = {
  pointAt: (position) => ({ x: position, height: ridgeHeight(position) }),

  // 0: 左の斜面、1: 山頂、2: 右の斜面
  partCount: 3,
  partOf: (position) => {
    if (position < -SUMMIT_HALF_WIDTH) return 0;
    return position > SUMMIT_HALF_WIDTH ? 2 : 1;
  },
  // 片側だけ合う場所を避けるため、左右のうち弱い方の斜面を重視する
  combineParts: ([left, summit, right]) =>
    (0.45 * (left + right)) / 2 + 0.38 * Math.min(left, right) + 0.17 * summit,

  search: {
    widthRatios: [0.15, 0.2, 0.26, 0.32, 0.38, 0.45],
    aspectRatios: [0.5, 0.68, 0.88],
    tilts: [-0.14, 0, 0.14],
    fallbackAspectRatio: 0.6,
    limits: {
      widthRatio: { min: 0.13, max: 0.5 },
      aspectRatio: { min: 0.4, max: 1 },
      tilt: 0.25,
    },
  },
};

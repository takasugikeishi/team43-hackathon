import type { DetectOptions } from "./type";

export const DEFAULTS: DetectOptions = {
  blur: 1.4, // ぼかしの強さ(sigma)。大きいほど細かい模様を無視する
  edge: 0.1, // 輪郭として残す画素の割合の目安
  wall: 0.012, // はっきりした画素の割合がこれ未満なら「近すぎました」
  snap: 7, // 線を実際の輪郭へ吸い寄せる最大距離(px)
};

/**
 *  輪郭の向きを何方向に分けるか
 */
export const DIRECTION_COUNT = 8;

/** 検出結果の線を何点で表すか */
export const LINE_POINT_COUNT = 90;

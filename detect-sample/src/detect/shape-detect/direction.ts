import { DIRECTION_COUNT } from "./config";

/**
 * 線の向きを DIRECTION_COUNT 個(8方向)のどれかに分類する。
 *
 * 線には表裏がないので、180度違う向きは同じ番号になる。1つの幅は 22.5 度。
 *
 * @param angle 線の向き(ラジアン)
 * @returns 0〜DIRECTION_COUNT-1 の番号
 */
export const directionOf = (angle: number): number =>
  ((Math.round((angle / Math.PI) * DIRECTION_COUNT) % DIRECTION_COUNT) +
    DIRECTION_COUNT) %
  DIRECTION_COUNT;

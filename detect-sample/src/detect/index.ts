// 検出処理の入口。画面側はこのファイルだけを使う。
import { DEFAULTS, detectShape } from "./shape-detect";
import type { DetectOptions, DetectResult, Shape } from "./shape-detect";
import { fuji, star } from "./shapes";
import { err, ok, shrink, type Result } from "./utils";

export { DEFAULTS };
export type { DetectOptions, DetectResult };
export type { Point } from "./shape-detect";
export type { Result } from "./utils";
export { err, ok } from "./utils";

/** 探す形。別の形に差し替えるときは、shapes/ に定義を追加してここを変える */
const SHAPE: Shape = star;

/**
 * 写真から SHAPE の形を探す。本番アプリから呼び出す関数。
 *
 * 写真を長辺 320px に縮小してから、形を探す。
 * 検出そのものは同期処理なので、その間は画面の更新が止まる。
 * あとで Web Worker に移しても呼び出し側が変わらないよう、Promise を返す。
 *
 * @param source 元の写真
 * @param options 変えたい設定。省略した項目と undefined の項目は DEFAULTS を使う
 * @returns 検出結果。type が tooClose のときは線を描かないこと
 */
export function detect(
  source: ImageBitmap | HTMLCanvasElement,
  options: Partial<DetectOptions> = {},
): Result<DetectResult, string> {
  const img = shrink(source);
  if (!img.ok) return err(img.error);
  return ok(
    detectShape(img.value, SHAPE, {
      blur: options.blur ?? DEFAULTS.blur,
      edge: options.edge ?? DEFAULTS.edge,
      wall: options.wall ?? DEFAULTS.wall,
      snap: options.snap ?? DEFAULTS.snap,
    }),
  );
}

// 形を探す共通の処理。何の形を探すかは、引数の shape(shapes/ で定義)で決まる。
// 使い方: const result = detectShape(imageData, fuji)   imageData は縮小済み(長辺320px程度)のもの
// 座標はすべて 0〜1 (画像の幅・高さに対する割合) で返す。

import { DEFAULTS, LINE_POINT_COUNT } from "./config";
import { preprocess } from "./preprocess";
import { search } from "./search";
import { snapLine } from "./snapLine";
import { template } from "./template";
import type { DetectOptions, DetectResult, Point, Shape } from "./type";

export { DEFAULTS };
export type { DetectOptions, DetectResult, Point, Shape };

/**
 * 縮小済みの画像から指定した形を1つ見つける。検出処理の本体。
 *
 * 前処理(preprocess)、探索(search)、吸い寄せ(snapLine)を順に行い、それぞれの
 * 時間も測る。はっきりした画素の割合が wall 未満なら tooClose とするが、
 * その場合も探索は行い、line と score に値を入れる。
 *
 * score は吸い寄せる前の型で計算した値なので、snap を変えても変わらない。
 *
 * @param image shrink() で縮小した画像
 * @param shape 探す形
 * @param options 変えたい設定。省略した項目は DEFAULTS を使う
 * @returns 判定、線の座標、一致度、途中経過
 */
export function detectShape(
  image: ImageData,
  shape: Shape,
  options: Partial<DetectOptions> = {},
): DetectResult {
  const settings = { ...DEFAULTS, ...options };

  const startTime = performance.now();
  const preprocessed = preprocess(image, settings);
  const preprocessedTime = performance.now();
  const { candidates, triedCount } = search(shape, preprocessed);
  const best = candidates[0];
  const searchedTime = performance.now();
  const line = snapLine(
    shape,
    preprocessed,
    best,
    Math.round(settings.snap),
  );
  const snappedTime = performance.now();

  const { width, height, gray, edges, clearRatio } = preprocessed;
  /** px の座標を、画像の幅・高さに対する 0〜1 の割合に直す。はみ出した分は端に寄せる */
  const toRatio = ([x, y]: [number, number]): Point => ({
    x: Math.min(1, Math.max(0, x / width)),
    y: Math.min(1, Math.max(0, y / height)),
  });
  const unsnappedLine = template(
    shape,
    best.halfWidth,
    best.shapeHeight,
    best.tilt,
    LINE_POINT_COUNT,
  ).map((point) => toRatio([best.centerX + point.x, best.baseY + point.y]));

  return {
    type: clearRatio < settings.wall ? "tooClose" : "found",
    line: line.map(toRatio),
    score: best.score,
    debug: {
      template: unsnappedLine,
      width,
      height,
      gray,
      edges,
      clear: clearRatio,
      tried: triedCount,
      ms: {
        pre: preprocessedTime - startTime,
        search: searchedTime - preprocessedTime,
        snap: snappedTime - searchedTime,
        total: snappedTime - startTime,
      },
    },
  };
}

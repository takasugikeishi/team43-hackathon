import type { Shape } from "../shape-detect";
import { err, ok, type Result } from "../utils";

/** パスを何等分して点を取るか。大きいほど元の線に忠実になる */
const SAMPLE_COUNT = 400;

/**
 * SVG の線から、探す形の定義を作る。
 *
 * SVG の中の最初の path を、一筆書きの線として使う。線は1本にまとめ、transform は使わないこと。
 * path の長さを測るのにブラウザの機能を使うので、Node.js や Web Worker では動かない。
 *
 * 採点では、線を同じ長さの partCount 個に分ける。一部だけ合う場所を避けるため、
 * 全体の平均に加えて、一番合っていない部分も重視する。
 *
 * @param svg SVG ファイルの中身
 * @param partCount 採点のとき、線をいくつの部分に分けるか
 *
 */
export function shapeFromSvg(
  svg: string,
  partCount: number,
): Result<Shape, string> {
  const path = samplePath(svg);
  if (!path.ok) return err(path.error);
  const { points, aspectRatio } = path.value;
  return ok({
    pointAt: (position) => {
      // 取っておいた点のうち、前後の2点の間を直線で補う
      const index = ((position + 1) / 2) * SAMPLE_COUNT;
      const before = Math.min(SAMPLE_COUNT - 1, Math.floor(index));
      const ratio = index - before;
      const from = points[before];
      const to = points[before + 1];
      return {
        x: from.x + (to.x - from.x) * ratio,
        height: from.height + (to.height - from.height) * ratio,
      };
    },

    partCount,
    partOf: (position) =>
      Math.min(partCount - 1, Math.floor(((position + 1) / 2) * partCount)),
    combineParts: (averages) => {
      const total = averages.reduce((sum, average) => sum + average, 0);
      return 0.6 * (total / partCount) + 0.4 * Math.min(...averages);
    },

    search: {
      widthRatios: [0.15, 0.2, 0.26, 0.32, 0.38, 0.45],
      // SVG の縦横比を中心に、少しつぶれた形と縦長の形も試す
      aspectRatios: [aspectRatio * 0.85, aspectRatio, aspectRatio * 1.15],
      tilts: [-0.14, 0, 0.14],
      fallbackAspectRatio: aspectRatio,
      limits: {
        widthRatio: { min: 0.13, max: 0.5 },
        aspectRatio: { min: aspectRatio * 0.75, max: aspectRatio * 1.25 },
        tilt: 0.25,
      },
    },
  });
}

/**
 * path に沿って等間隔に点を取り、横を -1〜1、高さを 0〜1 に直す。
 *
 * 探索のたびに path を測ると遅いので、最初に1回だけ行う。
 *
 * @returns points は始点から終点までの点、aspectRatio は縦横比(高さ÷半幅)
 */
function samplePath(svg: string): Result<
  {
    points: { x: number; height: number }[];
    aspectRatio: number;
  },
  string
> {
  const data = new DOMParser()
    .parseFromString(svg, "image/svg+xml")
    .querySelector("path")
    ?.getAttribute("d");
  if (!data) return err("SVG に path が見つかりません");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", data);

  const length = path.getTotalLength();
  const samples = Array.from({ length: SAMPLE_COUNT + 1 }, (_, index) =>
    path.getPointAtLength((length * index) / SAMPLE_COUNT),
  );
  const xs = samples.map((point) => point.x);
  const ys = samples.map((point) => point.y);
  const left = Math.min(...xs);
  const bottom = Math.max(...ys); // SVG の y は下向きが正
  const halfWidth = (Math.max(...xs) - left) / 2;
  const height = bottom - Math.min(...ys);
  return ok({
    points: samples.map(({ x, y }) => ({
      x: (x - left) / halfWidth - 1,
      height: (bottom - y) / height,
    })),
    aspectRatio: height / halfWidth,
  });
}

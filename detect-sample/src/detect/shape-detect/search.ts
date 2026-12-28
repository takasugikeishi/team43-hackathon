import { scoreAt } from "./score";
import { template } from "./template";
import type { Candidate, Preprocessed, Shape } from "./type";

/**
 * 形全体が画像の中に収まっているかを、おおまかに調べる。
 *
 * 左右は半幅、上は高さで判定する。下は、傾きで端が下がる分も見込む。
 *
 * @param preprocessed 前処理の結果。画像の大きさだけを使う
 * @param candidate 調べる候補
 * @param margin 上下に空ける余白(px)
 */
function isInside(
  preprocessed: Preprocessed,
  candidate: Candidate,
  margin = 4,
): boolean {
  const { centerX, baseY, halfWidth, shapeHeight, tilt } = candidate;
  const tiltDrop = Math.abs(Math.sin(tilt)) * halfWidth;
  return (
    centerX - halfWidth >= 0 &&
    centerX + halfWidth <= preprocessed.width &&
    baseY - shapeHeight >= margin &&
    baseY + tiltDrop <= preprocessed.height - margin
  );
}

/**
 * 画像の中から、型が最もよく合う場所を探す。
 *
 * 1. 粗い探索: shape.search の幅×縦横比×傾きの組み合わせの型を、6px 間隔で全体に当てはめる。
 *    型ごとに、一番良かった場所を1つだけ残す
 * 2. 細かい調整: 上位 10 候補の位置、幅、高さ、傾きを1項目ずつ増減し、一致度が
 *    上がれば採用する。上がらなくなったら、動かす幅を半分にして繰り返す
 *    (幅は4段階、各段階で最大 12 周)
 * 3. 一致度の高い順に並べ直す
 *
 * 合格ラインを設けていないので、どんな写真でも必ず1つは候補が返る。
 * 極端に横長で型を置けない画像では、中央の下寄りに置いた候補を使う。
 *
 * @param shape 探す形
 * @param preprocessed 前処理の結果
 * @returns candidates は一致度の高い順の候補、triedCount は採点した回数
 */
export function search(
  shape: Shape,
  preprocessed: Preprocessed,
): {
  candidates: Candidate[];
  triedCount: number;
} {
  const { width, height } = preprocessed;
  const { widthRatios, aspectRatios, tilts, fallbackAspectRatio, limits } =
    shape.search;
  const step = 6;
  const found: Candidate[] = [];
  let triedCount = 0;

  // 粗い探索
  for (const widthRatio of widthRatios)
    for (const aspectRatio of aspectRatios)
      for (const tilt of tilts) {
        const halfWidth = widthRatio * width;
        const shapeHeight = halfWidth * aspectRatio;
        if (shapeHeight > height * 0.9) continue;
        const points = template(shape, halfWidth, shapeHeight, tilt, 40);
        const maxBaseY = height - 4 - halfWidth * Math.abs(Math.sin(tilt));
        let best: Candidate | null = null;
        for (let baseY = shapeHeight + 4; baseY <= maxBaseY; baseY += step)
          for (
            let centerX = halfWidth + 1;
            centerX < width - halfWidth;
            centerX += step
          ) {
            const score = scoreAt(
              shape,
              preprocessed,
              points,
              centerX,
              baseY,
              halfWidth,
            );
            triedCount++;
            if (!best || score > best.score)
              best = { score, centerX, baseY, halfWidth, shapeHeight, tilt };
          }
        if (best) found.push(best);
      }
  if (!found.length) {
    // 極端に横長の画像など
    const halfWidth = width * 0.4;
    found.push({
      score: 0,
      centerX: width / 2,
      baseY: height * 0.9,
      halfWidth,
      shapeHeight: Math.min(halfWidth * fallbackAspectRatio, height * 0.8),
      tilt: 0,
    });
  }
  found.sort((first, second) => second.score - first.score);

  /** 候補を 64 点の型で採点する */
  const scoreCandidate = (candidate: Candidate): number => {
    const { centerX, baseY, halfWidth, shapeHeight, tilt } = candidate;
    const points = template(shape, halfWidth, shapeHeight, tilt, 64);
    return scoreAt(shape, preprocessed, points, centerX, baseY, halfWidth);
  };
  /** 調整してよい大きさ、縦横比、傾き、位置の範囲に収まっているか */
  const isAllowed = (candidate: Candidate): boolean => {
    const { halfWidth, shapeHeight, tilt } = candidate;
    const aspectRatio = shapeHeight / halfWidth;
    return !(
      halfWidth < width * limits.widthRatio.min ||
      halfWidth > width * limits.widthRatio.max ||
      aspectRatio < limits.aspectRatio.min ||
      aspectRatio > limits.aspectRatio.max ||
      Math.abs(tilt) > limits.tilt ||
      !isInside(preprocessed, candidate)
    );
  };

  // 細かい調整
  const candidates = found
    .slice(0, 10)
    .map((initial) => {
      let best = { ...initial };
      for (let scale = 1; scale > 0.1; scale /= 2) {
        let improved = true;
        for (let round = 0; improved && round < 12; round++) {
          improved = false;
          for (const [key, delta] of [
            ["centerX", 5 * scale],
            ["baseY", 5 * scale],
            ["halfWidth", 8 * scale],
            ["shapeHeight", 8 * scale],
            ["tilt", 0.07 * scale],
          ] as const)
            for (const change of [-delta, delta]) {
              const adjusted = { ...best, [key]: best[key] + change };
              if (!isAllowed(adjusted)) continue;
              adjusted.score = scoreCandidate(adjusted);
              triedCount++;
              if (adjusted.score > best.score + 1e-4) {
                best = adjusted;
                improved = true;
              }
            }
        }
      }
      best.score = scoreCandidate(best);
      return best;
    })
    .sort((first, second) => second.score - first.score);
  return { candidates, triedCount };
}

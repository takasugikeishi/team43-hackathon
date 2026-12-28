import { directionOf } from "./direction";
import type { OutlinePoint, Point, Shape, TemplatePoint } from "./type";

/**
 * 指定した大きさと傾きの形を、pointCount 点の折れ線にする。
 *
 * 1. 始点から終点まで position を等間隔に取り、shape.pointAt() で位置を決める
 * 2. 底辺の中央を原点として、全体を tilt だけ回転する
 * 3. 各点の前後の点を結び、その場所での線の向き(angle)を求める
 *
 * 画像の座標は下向きが正なので、高さにはマイナスを付けている。
 *
 * @param shape 探す形
 * @param halfWidth 形の半幅(px)
 * @param shapeHeight 形の高さ(px)
 * @param tilt 傾き(ラジアン)
 * @param pointCount 点の数
 * @returns 底辺の中央を原点とした点の列
 */
function outline(
  shape: Shape,
  halfWidth: number,
  shapeHeight: number,
  tilt: number,
  pointCount: number,
): OutlinePoint[] {
  const cosine = Math.cos(tilt);
  const sine = Math.sin(tilt);
  const points: (Point & { position: number })[] = [];
  for (let index = 0; index < pointCount; index++) {
    const position = -1 + (2 * index) / (pointCount - 1);
    const point = shape.pointAt(position);
    const x = point.x * halfWidth;
    const y = -point.height * shapeHeight;
    points.push({
      position,
      x: x * cosine - y * sine,
      y: x * sine + y * cosine,
    });
  }
  return points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(pointCount - 1, index + 1)];
    return {
      ...point,
      angle: Math.atan2(next.y - previous.y, next.x - previous.x),
    };
  });
}

/**
 * outline() の折れ線に、各点の向きの番号(direction)と部分の番号(part)を付けて、採点に使える型にする。
 *
 * @param shape 探す形
 * @param halfWidth 形の半幅(px)
 * @param shapeHeight 形の高さ(px)
 * @param tilt 傾き(ラジアン)
 * @param pointCount 点の数
 */
export const template = (
  shape: Shape,
  halfWidth: number,
  shapeHeight: number,
  tilt: number,
  pointCount: number,
): TemplatePoint[] =>
  outline(shape, halfWidth, shapeHeight, tilt, pointCount).map((point) => ({
    ...point,
    direction: directionOf(point.angle),
    part: shape.partOf(point.position),
  }));

/**
 * 勾配から、太さ1画素の輪郭を取り出す(Canny 法)。
 *
 * 1. 細線化: 勾配の方向に並ぶ両隣と比べ、一番強い画素だけを残す
 * 2. 選別: 強さが highThreshold を超える画素を、確かな輪郭とする
 * 3. 連結: 確かな輪郭につながる画素は、lowThreshold を超えていれば輪郭に加える
 *
 * しきい値を2つ使うので、薄い部分があっても輪郭が途切れにくく、
 * 孤立した弱いノイズは拾いにくい。
 *
 * @returns 輪郭の画素が 255、それ以外が 0 の画像
 */
export function canny(
  gradientX: Int16Array,
  gradientY: Int16Array,
  width: number,
  height: number,
  lowThreshold: number,
  highThreshold: number,
): Uint8Array {
  // 端の処理を省くため、周りに1画素の余白(強さ 0)を付ける
  const stride = width + 2;
  const strengths = new Int32Array(stride * (height + 2));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      strengths[(y + 1) * stride + x + 1] =
        Math.abs(gradientX[pixel]) + Math.abs(gradientY[pixel]);
    }

  const isCandidate = new Uint8Array(strengths.length);
  const isEdge = new Uint8Array(strengths.length);
  /** 輪郭と決まったが、周りをまだ調べていない画素 */
  const pending: number[] = [];
  const tangent22 = Math.tan(Math.PI / 8);
  const tangent67 = tangent22 + 2;
  const low = Math.floor(lowThreshold);
  const high = Math.floor(highThreshold);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const position = (y + 1) * stride + x + 1;
      const strength = strengths[position];
      if (strength <= low) continue;
      const horizontal = gradientX[y * width + x];
      const vertical = gradientY[y * width + x];
      const horizontalSize = Math.abs(horizontal);
      const verticalSize = Math.abs(vertical);
      let isStrongest: boolean;
      if (verticalSize < horizontalSize * tangent22) {
        isStrongest =
          strength > strengths[position - 1] &&
          strength >= strengths[position + 1];
      } else if (verticalSize > horizontalSize * tangent67) {
        isStrongest =
          strength > strengths[position - stride] &&
          strength >= strengths[position + stride];
      } else {
        // 勾配の横と縦の符号が同じなら右下がり、違うなら右上がりの斜め
        const diagonal = (horizontal ^ vertical) < 0 ? stride - 1 : stride + 1;
        isStrongest =
          strength > strengths[position - diagonal] &&
          strength > strengths[position + diagonal];
      }
      if (!isStrongest) continue;
      isCandidate[position] = 1;
      if (strength > high) {
        isEdge[position] = 1;
        pending.push(position);
      }
    }

  const neighbors = [
    -stride - 1,
    -stride,
    -stride + 1,
    -1,
    1,
    stride - 1,
    stride,
    stride + 1,
  ];
  for (
    let position = pending.pop();
    position !== undefined;
    position = pending.pop()
  )
    for (const neighbor of neighbors) {
      const next = position + neighbor;
      if (isCandidate[next] && !isEdge[next]) {
        isEdge[next] = 1;
        pending.push(next);
      }
    }

  const edges = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (isEdge[(y + 1) * stride + x + 1]) edges[y * width + x] = 255;
  return edges;
}

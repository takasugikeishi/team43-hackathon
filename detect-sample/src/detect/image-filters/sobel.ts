/**
 * 明るさの変化(勾配)を、横方向と縦方向に分けて求める(Sobel フィルター)。
 *
 * 周囲 3×3 画素のうち、右と左、下と上の差を取る。中央の行と列は2倍にする。
 *
 * @param toInside 画像の外を指す位置を、中の位置に直す関数
 * @returns gradientX は右ほど明るいと正、gradientY は下ほど明るいと正
 */
export function sobel(
  gray: Uint8Array,
  width: number,
  height: number,
  toInside: (position: number, size: number) => number,
): { gradientX: Int16Array; gradientY: Int16Array } {
  const gradientX = new Int16Array(gray.length);
  const gradientY = new Int16Array(gray.length);
  for (let y = 0; y < height; y++) {
    const above = toInside(y - 1, height) * width;
    const current = y * width;
    const below = toInside(y + 1, height) * width;
    for (let x = 0; x < width; x++) {
      const left = toInside(x - 1, width);
      const right = toInside(x + 1, width);
      const topLeft = gray[above + left];
      const topRight = gray[above + right];
      const bottomLeft = gray[below + left];
      const bottomRight = gray[below + right];
      gradientX[current + x] =
        topRight +
        2 * gray[current + right] +
        bottomRight -
        (topLeft + 2 * gray[current + left] + bottomLeft);
      gradientY[current + x] =
        bottomLeft +
        2 * gray[below + x] +
        bottomRight -
        (topLeft + 2 * gray[above + x] + topRight);
    }
  }
  return { gradientX, gradientY };
}

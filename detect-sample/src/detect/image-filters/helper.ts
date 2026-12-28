/**
 * 画像の外を指す位置を、端で折り返して画像の中の位置に直す。
 *
 * 端の画素自身は繰り返さない(例: -1 は 1、-2 は 2 になる)。
 *
 * ぼかしや輪郭検出では、ある画素を計算するときに周りの画素も参照します。画像の端では「左隣」などが存在しないため、代わりにどの画素を使うかを決める必要があります。この関数は、その代わりの位置を返します。
 *
 * @param position 位置。負の値や size 以上でもよい
 * @param size 画像の幅または高さ
 */
export function reflect(position: number, size: number): number {
  if (size === 1) return 0;
  let reflected = position;
  while (reflected < 0 || reflected >= size)
    reflected = reflected < 0 ? -reflected : 2 * size - 2 - reflected;
  return reflected;
}

/**
 * 画像の外を指す位置を、一番近い端の位置に直す。
 *
 * @param position 位置。負の値や size 以上でもよい
 * @param size 画像の幅または高さ
 */
export function clampToEdge(position: number, size: number): number {
  return Math.min(size - 1, Math.max(0, position));
}

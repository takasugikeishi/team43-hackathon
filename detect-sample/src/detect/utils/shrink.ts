import { err, ok, type Result } from "./result";

/**
 * 写真を縮小し、画素データ(ImageData)として取り出す。
 *
 * 縦横比を保ったまま長辺を maxSize px に合わせる。元が maxSize 以下なら拡大はしない。
 * 小さくすることで、探索の計算量を減らし、細かい模様の影響も抑える。
 *
 * @param source 元の写真
 * @param maxSize 縮小後の長辺(px)
 * @returns 縮小した画像の RGBA データ
 */
export function shrink(
  source: ImageBitmap | HTMLCanvasElement,
  maxSize = 320,
): Result<ImageData, string> {
  // createElementしてるけど、DOMには追加してない！canvasAPIをメモリ上だけで使用するのだ。
  const scale = Math.min(1, maxSize / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return err("Canvas 2D を利用できません");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return ok(context.getImageData(0, 0, canvas.width, canvas.height));
}

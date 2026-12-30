/**
 * 人の目の感度に合わせた、赤・緑・青の重み
 * ITU-R BT.601が由来
 */
const LUMA = {
  R: 0.299,
  G: 0.587,
  B: 0.114,
};

/**
 * RGBA の画像を、1画素1バイトのグレースケールに圧縮する。
 *
 * 人の目は緑に敏感なので、赤 0.299・緑 0.587・青 0.114 の重みで足す。
 * 現状透明な部分は黒として扱っている。白背景にしたいなら、コメントアウトを解除すること。
 *
 */
export function toGrayscale(image: ImageData): Uint8Array {
  const { data } = image;
  const gray = new Uint8Array(image.width * image.height);

  for (let pixel = 0; pixel < gray.length; pixel++) {
    const offset = pixel * 4;
    const alpha = data[offset + 3] / 255;

    // グレースケールにする
    const luma =
      data[offset] * LUMA.R +
      data[offset + 1] * LUMA.G +
      data[offset + 2] * LUMA.B;

    // 現状透明な部分は黒として扱っている。白背景にしたいなら、コメントアウトを解除すること。
    gray[pixel] = Math.round(luma * alpha /* + 255 * (1 - alpha)*/);
  }

  return gray;
}

import "./style.css";
import { DEFAULTS, detect } from "./detect/index.ts";
import type { DetectOptions, DetectResult } from "./detect/index.ts";
import { err, ok, type Result } from "./detect/utils";
// このファイルは仮なので、throwも許容でいいかな。実際に使うファイルはResultを返してエラーを追いかけやすくする
/**
 * セレクターに合う要素を1つ取得する。
 *
 * @throws 要素が見つからないとき。HTML との食い違いにすぐ気づけるようにする
 */
function findElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`${selector} が見つかりません`);
  return element;
}

const fileInput = findElement<HTMLInputElement>("#file");
const message = findElement<HTMLElement>("#message");
const photo = findElement<HTMLElement>("#photo");
const photoCanvas = findElement<HTMLCanvasElement>("#photo-canvas");
const lines = document.querySelectorAll<SVGPolylineElement>("#photo polyline");
const typeText = findElement<HTMLElement>("#type");
const scoreText = findElement<HTMLElement>("#score");
const timeText = findElement<HTMLElement>("#time");
const detailText = findElement<HTMLElement>("#detail");

const options: DetectOptions = { ...DEFAULTS };
let hasPhoto = false;
/** 写真を選ぶたびに増やし、古い読み込みの結果を捨てるために使う */
let photoId = 0;

/**
 * 写真の上に出すメッセージを切り替える。
 *
 * @param text 表示する文
 * @param isError true ならエラーの色で表示する
 */
function setMessage(text: string, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

/** catch した値から、画面に出す文を取り出す */
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

// ---- 写真の読み込み ----

const MAX_PHOTO = 1600;

/**
 * 選ばれた写真を表示用の canvas に描き、検出を依頼する。
 *
 * 撮影時の向き(EXIF)を反映し、長辺を最大 1600px に縮小する。
 * 検出にも同じ canvas を使うので、線と写真がずれない。
 * 読み込み中に別の写真が選ばれたら、古い方の結果は捨てる。
 *
 * @param file 選ばれた画像ファイル
 */
async function openPhoto(file: File) {
  const currentPhotoId = ++photoId;
  hasPhoto = false;
  photo.hidden = true;
  clearResult();
  setMessage("写真を読み込み中…");
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    if (currentPhotoId !== photoId) {
      bitmap.close();
      return;
    }
    const scale = Math.min(
      1,
      MAX_PHOTO / Math.max(bitmap.width, bitmap.height),
    );
    photoCanvas.width = Math.max(1, Math.round(bitmap.width * scale));
    photoCanvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = photoCanvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D を利用できません");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, photoCanvas.width, photoCanvas.height);
    bitmap.close();
    hasPhoto = true;
    photo.hidden = false;
    setMessage("検出中…");
    requestDetect();
  } catch (error) {
    if (currentPhotoId !== photoId) return;
    console.error(error);
    setMessage(`写真を開けませんでした: ${errorText(error)}`, true);
  }
}

// ---- 検出 ----

let scheduled = false;

/**
 * 次の描画のタイミングで1回だけ検出するよう予約する。
 *
 * 写真の準備ができていないときと、すでに予約があるときは何もしない。
 * スライダーを速く動かしても、検出が溜まらない。
 */
function requestDetect() {
  if (!hasPhoto || scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const result = runDetect();
    if (!result.ok) setMessage(result.error, true);
  });
}

let runId = 0;

/**
 * 今の写真と設定で検出し、結果を画面に出す。
 *
 * 処理時間には、縮小から検出が終わるまでの全体を含める。
 * 待っている間に新しい検出が始まるか、写真が変わったら、結果を捨てる。
 */
function runDetect(): Result<void, string> {
  if (!hasPhoto) return err("写真がありません");
  const currentRunId = ++runId;
  const currentPhotoId = photoId;
  /** この検出の結果が、もう古くなっているか */
  const isStale = () => currentRunId !== runId || currentPhotoId !== photoId;
  try {
    const start = performance.now();
    const result = detect(photoCanvas, options);
    if (!result.ok) return err(result.error);
    if (!isStale()) showResult(result.value, performance.now() - start);
  } catch (error) {
    if (isStale()) return err("検出が古くなりました");
    console.error(error);
    clearResult();
    setMessage(`検出に失敗しました: ${errorText(error)}`, true);
  }
  return ok();
}

/** 前の写真の線、数値、途中経過を消す */
function clearResult() {
  lines.forEach((line) => line.setAttribute("points", ""));
  for (const element of [typeText, scoreText, timeText]) {
    element.textContent = "-";
  }
  detailText.textContent = "";
  for (const selector of ["#gray", "#edges"]) {
    const canvas = findElement<HTMLCanvasElement>(selector);
    canvas.width = canvas.width; // 代入すると中身が消える
  }
}

/**
 * 検出結果を画面に出す。
 *
 * SVG の座標系を 0〜1 にしてあるので、line の座標をそのまま線に使える。
 * tooClose のときは線を消し、「近すぎました」と表示する。
 *
 * @param result detect() の戻り値
 * @param elapsed 全体の処理時間(ミリ秒)
 */
function showResult(result: DetectResult, elapsed: number) {
  const { type, line, score, debug } = result;
  const found = type === "found";
  const points = found
    ? line.map((point) => `${point.x},${point.y}`).join(" ")
    : "";
  lines.forEach((polyline) => polyline.setAttribute("points", points));

  setMessage(found ? "大吉！" : "近すぎました");
  typeText.textContent = type;
  scoreText.textContent = score.toFixed(3);
  timeText.textContent = `${elapsed.toFixed(0)} ms`;
  const { pre: preprocess, search, snap } = debug.ms;
  detailText.textContent =
    `前処理 ${preprocess.toFixed(0)} / 探索 ${search.toFixed(0)} / 吸い寄せ ${snap.toFixed(0)} ms・` +
    `はっきりした画素 ${(debug.clear * 100).toFixed(1)}%・` +
    `${debug.width}×${debug.height}px`;

  drawPlane(findElement("#gray"), debug.gray, debug.width, debug.height);
  drawPlane(findElement("#edges"), debug.edges, debug.width, debug.height);
}

/**
 * 1画素1バイトの画像(グレースケールやエッジ)を canvas に描く。
 *
 * 同じ値を R・G・B に入れて RGBA に直し、白黒の画像として表示する。
 *
 * @param canvas 描く先
 * @param plane 画素の値。左上から右下の順
 * @param width 画像の幅(px)
 * @param height 画像の高さ(px)
 */
function drawPlane(
  canvas: HTMLCanvasElement,
  plane: Uint8Array,
  width: number,
  height: number,
) {
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height);
  plane.forEach((value, pixel) => {
    const offset = pixel * 4; // RGBA で1画素4バイト
    image.data.fill(value, offset, offset + 3);
    image.data[offset + 3] = 255;
  });
  canvas.getContext("2d")?.putImageData(image, 0, 0);
}

// ---- スライダー ----

const SLIDERS: {
  key: keyof DetectOptions;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "blur", label: "blur（ぼかし）", min: 0.4, max: 5, step: 0.1 },
  { key: "edge", label: "edge（輪郭の量）", min: 0.01, max: 0.4, step: 0.01 },
  { key: "wall", label: "wall（近すぎ判定）", min: 0, max: 0.2, step: 0.001 },
  { key: "snap", label: "snap（吸い寄せ px）", min: 0, max: 30, step: 1 },
];

/**
 * SLIDERS からスライダーを作って画面に並べる。動かすと options を更新し、再検出する。
 * 戻り値は、options の値を各スライダーの表示に反映する関数の配列。
 */
const syncSliders = SLIDERS.map(({ key, label, min, max, step }) => {
  const wrapper = document.createElement("label");
  wrapper.className = "slider";
  const heading = document.createElement("span");
  const output = document.createElement("output");
  heading.append(label, output);
  const input = document.createElement("input");
  input.type = "range";
  input.name = key;
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.addEventListener("input", () => {
    options[key] = input.valueAsNumber;
    output.textContent = input.value;
    requestDetect();
  });
  wrapper.append(heading, input);
  findElement("#sliders").append(wrapper);
  return () => {
    input.value = String(options[key]);
    output.textContent = input.value;
  };
});
syncSliders.forEach((sync) => sync());

findElement("#reset").addEventListener("click", () => {
  Object.assign(options, DEFAULTS);
  syncSliders.forEach((sync) => sync());
  requestDetect();
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  fileInput.value = ""; // 同じ写真をもう一度選べるようにする
  if (file) void openPhoto(file);
});

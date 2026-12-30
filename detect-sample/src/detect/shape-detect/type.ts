export interface DetectOptions {
  blur: number;
  edge: number;
  wall: number;
  snap: number;
}

/** 画像の幅・高さに対する 0〜1 の割合 */
export interface Point {
  x: number;
  y: number;
}

export interface DetectResult {
  /** tooClose のときも line には値が入るが、線は描かないこと */
  type: "found" | "tooClose";
  /** 見つけた形の線(始点から終点へ。富士山なら左の裾から右の裾へ) */
  line: Point[];
  /** 一致度 0〜1 */
  score: number;
  debug: {
    /** 輪郭へ吸い寄せる前の線 */
    template: Point[];
    /** gray / edges の幅と高さ(px) */
    width: number;
    height: number;
    gray: Uint8Array;
    edges: Uint8Array;
    /** はっきりした画素の割合。wall 未満なら tooClose */
    clear: number;
    /** 採点した候補の数 */
    tried: number;
    /** 処理時間(ミリ秒) */
    ms: { pre: number; search: number; snap: number; total: number };
  };
}

export interface OutlinePoint extends Point {
  /** 線の上の位置。-1 が始点、1 が終点 */
  position: number;
  /** この点での線の向き(ラジアン) */
  angle: number;
}
export interface TemplatePoint extends OutlinePoint {
  /** 線の向きを 8 方向に分類した番号 */
  direction: number;
  /** 形のどの部分か。Shape の partOf() が返す番号 */
  part: number;
}
/** 前処理の結果 */
export interface Preprocessed {
  width: number;
  height: number;
  /** 画素数 */
  pixelCount: number;
  /** 向きごとの「輪郭への近さ」。「向き×pixelCount + y×width + x」の順に並ぶ */
  nearness: Float32Array;
  edges: Uint8Array;
  gray: Uint8Array;
  /** 明るさの変化がはっきりした画素の割合 */
  clearRatio: number;
}
/** 型の置き方。長さの単位は px */
export interface Candidate {
  /** 一致度 */
  score: number;
  /** 底辺の中央の x */
  centerX: number;
  /** 底辺の中央の y */
  baseY: number;
  /** 形の半幅 */
  halfWidth: number;
  /** 形の高さ */
  shapeHeight: number;
  /** 傾き(ラジアン) */
  tilt: number;
}

/**
 * 探す形の定義。形ごとに違うものは、すべてここに入れる。
 *
 * 形は、始点から終点まで一筆で描ける1本の線で表す。
 */
export interface Shape {
  /**
   * 線の上の位置から、点の座標を求める。
   *
   * @param position -1 が始点、1 が終点
   * @returns x は横位置(-1 が左端、1 が右端)、height は高さ(0 が底、1 が一番上)
   */
  pointAt(position: number): { x: number; height: number };
  /** 採点のとき、形をいくつの部分に分けるか */
  partCount: number;
  /** 線の上の位置が、どの部分に入るか。0〜partCount-1 の番号を返す */
  partOf(position: number): number;
  /** 部分ごとの一致度(0〜1、番号順)を、全体の一致度(0〜1)にまとめる */
  combineParts(averages: number[]): number;
  /** 探す範囲。幅は画像の幅に対する半幅の割合、縦横比は「高さ÷半幅」、傾きはラジアン */
  search: {
    /** 粗い探索で試す値。3つの組み合わせをすべて試すので、増やすほど遅くなる */
    widthRatios: number[];
    aspectRatios: number[];
    tilts: number[];
    /** 型を置けない画像(極端に横長など)で使う縦横比 */
    fallbackAspectRatio: number;
    /** 細かい調整で動かしてよい範囲 */
    limits: {
      widthRatio: { min: number; max: number };
      aspectRatio: { min: number; max: number };
      /** 左右それぞれの傾きの上限 */
      tilt: number;
    };
  };
}

import { isErr } from "../utils";
import { shapeFromSvg } from "./shapeFromSvg";
import starSvg from "./star.svg?raw";

/** 星。5つのとがった部分ごとに採点する */

const result = shapeFromSvg(starSvg, 5);

// 静的アセット（star.svg）の不正によるエラーのため、発生するとすればアプリ起動時（モジュール評価時）のみ。
// ユーザーの操作中に実行時エラーになることはないため、ここでは throw で即座に落として問題ない。
if (isErr(result)) throw new Error(`星の形を作れませんでした: ${result.error}`);

export const star = result.value;

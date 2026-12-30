export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };

export type Result<T, E> = Ok<T> | Err<E>;

// 成功時に返す値がない場合のためのオーバーロード。呼び出し側で void 型を扱う必要がなくなる。
export function ok(): Ok<void>;
export function ok<T>(value: T): Ok<T>;
export function ok<T>(value?: T): Ok<T | void> {
  return { ok: true, value };
}

export function err<const E>(error: E): Err<E> {
  return { ok: false, error };
}

export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok;
}

export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok;
}

/**
 * 同期処理の例外をキャッチして Result に変換する
 * @argument fn 例外を投げる可能性のある同期処理
 * @argument mapErr 例外の値を Result の Err に変換する関数。**この関数内では絶対に throw しないこと**。
 * @returns 例外をキャッチして Result に変換した値
 */
export function fromThrowable<T, E>(
  fn: () => T extends PromiseLike<unknown> ? never : T,
  mapErr: (error: unknown) => E,
): Result<T, E> {
  try {
    return ok(fn());
  } catch (error: unknown) {
    return err(mapErr(error));
  }
}

/**
 * - 決して reject せず、必ず Result<T, E> で解決される非同期処理を表す型
 * - ⚠️ **reject しないという規約を表す型。実装側が守ること** ⚠️
 * - もう一度言います。 **実装側が守ること！！**
 * -  reject しない のでcatch で捕まえる必要がなく、呼び出し側は await するだけでよい。rejectはResult<T, E>のErrに変換されるのでそちらを検査すること。
 */
export type AsyncResult<T, E> = Promise<Result<T, E>>;
/**
 * 非同期処理（Promise）の reject や例外をキャッチして Result に変換する
 * @argument promiseOrFn Promise または Promise を返す関数
 * @argument mapErr reject や例外の値を Result の Err に変換する関数。**この関数内では絶対に reject しないこと**。
 * @returns reject しない Promise。必ず Result<T, E> で解決される
 */
export async function fromPromise<T, E>(
  promiseOrFn: Promise<T> | (() => Promise<T>),
  mapErr: (error: unknown) => E,
): AsyncResult<T, E> {
  try {
    const value =
      typeof promiseOrFn === "function"
        ? await promiseOrFn()
        : await promiseOrFn;
    return ok(value);
  } catch (error: unknown) {
    return err(mapErr(error));
  }
}

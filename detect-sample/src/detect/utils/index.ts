import { shrink } from "./shrink";
import {
  ok,
  err,
  type Result,
  isErr,
  isOk,
  type Ok,
  type Err,
  fromPromise,
  fromThrowable,
  type AsyncResult,
} from "./result";
export { shrink, ok, err, isErr, isOk, fromPromise, fromThrowable };
export type { Result, Ok, Err, AsyncResult };

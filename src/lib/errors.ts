import { BaseError, UserRejectedRequestError } from "viem";
import { ApiError } from "./api";

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;

  if (error instanceof BaseError) {
    const rejected = error.walk((e) => e instanceof UserRejectedRequestError);
    if (rejected) return "You rejected the request in your wallet.";
    return error.shortMessage;
  }

  if (error instanceof Error) {
    if (/user rejected|user denied|rejected the request/i.test(error.message)) {
      return "You rejected the request in your wallet.";
    }
    return error.message.split("\n")[0];
  }

  return String(error);
}

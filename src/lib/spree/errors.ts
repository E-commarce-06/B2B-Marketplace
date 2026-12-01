import { SpreeError } from "@spree/sdk";

export interface SerializedFetchError {
  isSpreeError: boolean;
  status?: number;
  code?: string;
  message: string;
}

export type CachedFetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: SerializedFetchError };

/**
 * Extracts a plain JSON-serializable representation of an error inside a
 * `"use cache: remote"` boundary. Next.js production builds strip custom
 * fields (`status`, `code`) when an Error is thrown across `"use cache"`;
 * returning a serialized error object lets outer functions rehydrate the
 * original `SpreeError` intact.
 */
export function serializeFetchError(error: unknown): SerializedFetchError {
  if (error instanceof SpreeError) {
    return {
      isSpreeError: true,
      status: error.status,
      code: error.code,
      message: error.message,
    };
  }
  return {
    isSpreeError: false,
    message: error instanceof Error ? error.message : String(error),
  };
}

export function rehydrateFetchError(err: SerializedFetchError): Error {
  if (err.isSpreeError && err.status !== undefined) {
    return new SpreeError(
      {
        error: {
          code: err.code ?? "store_api_error",
          message: err.message,
        },
      },
      err.status,
    );
  }
  return new Error(err.message);
}

/**
 * True only when the Store API rejected the viewer because the storefront
 * channel requires buyer authentication (`login_required` -> 401
 * `authentication_required` or 403 `access_denied`).
 *
 * Configuration and credential failures — such as `401 invalid_token` (wrong
 * or missing publishable key), `404`, `500`, or network errors — return `false`
 * so they are surfaced as connection/availability issues instead of being
 * disguised as a buyer login wall.
 */
export function isStorefrontAuthGateError(error: unknown): boolean {
  if (!(error instanceof SpreeError)) return false;
  if (error.status === 403) return true;
  if (error.status === 401) {
    return error.code !== "invalid_token";
  }
  return false;
}

/**
 * Error thrown when the Crypto Pay API returns `ok: false` or an HTTP error.
 */
export class CryptoPayError extends Error {
  /** Crypto Pay error code (e.g. `400`, `401`, `404`). */
  public readonly code?: number;
  /** Machine-readable error name (e.g. `UNAUTHORIZED`, `AMOUNT_TOO_SMALL`). */
  public readonly errorName?: string;
  /** HTTP status code returned by the server. */
  public readonly statusCode?: number;
  /** Full response body from the server. */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      code?: number;
      errorName?: string;
      statusCode?: number;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "CryptoPayError";
    this.code = options?.code;
    this.errorName = options?.errorName;
    this.statusCode = options?.statusCode;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Creates a {@link CryptoPayError} from an HTTP status and response payload.
 */
export function createCryptoPayError(
  status?: number,
  data?: unknown,
  fallbackMessage = "Crypto Pay API error"
): CryptoPayError {
  let code = status;
  let errorName: string | undefined;
  let message = fallbackMessage;

  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const err = obj.error;
    if (err && typeof err === "object") {
      const errObj = err as Record<string, unknown>;
      if (typeof errObj.code === "number") {
        code = errObj.code;
      }
      if (typeof errObj.name === "string" && errObj.name.trim()) {
        errorName = errObj.name.trim();
        message = errorName;
      }
    }
  } else if (typeof data === "string" && data.trim()) {
    message = data.trim();
  }

  return new CryptoPayError(message, {
    code,
    errorName,
    statusCode: status,
    responseBody: data,
  });
}

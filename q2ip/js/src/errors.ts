/**
 * Base error class for all errors originating from the q2ip API.
 */
export class Q2IPError extends Error {
  /** HTTP status code returned by the server */
  public readonly statusCode?: number;
  /** Machine-readable error code returned by the API (e.g. `unauthorized`, `not_enough`, `too_many`) */
  public readonly apiCode?: string;
  /** Retry-After delay in seconds when HTTP 429 is returned */
  public readonly retryAfter?: number;
  /** Full response body from the server */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      apiCode?: string;
      retryAfter?: number;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "Q2IPError";
    this.statusCode = options?.statusCode;
    this.apiCode = options?.apiCode;
    this.retryAfter = options?.retryAfter;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * 401 Unauthorized: missing or invalid Bearer token.
 */
export class Q2IPUnauthorizedError extends Q2IPError {
  constructor(
    message = "Please sign in",
    options?: { statusCode?: number; apiCode?: string; responseBody?: unknown }
  ) {
    super(message, { statusCode: 401, apiCode: "unauthorized", ...options });
    this.name = "Q2IPUnauthorizedError";
  }
}

/**
 * 429 Too Many Requests: rate limit exceeded.
 */
export class Q2IPRateLimitError extends Q2IPError {
  constructor(
    message = "Rate limit exceeded",
    options?: {
      statusCode?: number;
      apiCode?: string;
      retryAfter?: number;
      responseBody?: unknown;
    }
  ) {
    super(message, { statusCode: 429, ...options });
    this.name = "Q2IPRateLimitError";
  }
}

/**
 * Creates the appropriate Q2IPError instance from an HTTP status, headers, and payload.
 */
export function createQ2IPError(
  status?: number,
  data?: unknown,
  fallbackMessage = "q2ip API error",
  retryAfterHeader?: string | number
): Q2IPError {
  let message = fallbackMessage;
  let apiCode: string | undefined;

  if (typeof data === "string" && data.trim()) {
    message = data.trim();
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.error === "string" && obj.error.trim()) {
      message = obj.error.trim();
    } else if (typeof obj.message === "string" && obj.message.trim()) {
      message = obj.message.trim();
    }
    if (typeof obj.code === "string" && obj.code.trim()) {
      apiCode = obj.code.trim();
    }
  }

  let retryAfter: number | undefined;
  if (retryAfterHeader !== undefined) {
    const parsed = Number(retryAfterHeader);
    if (Number.isFinite(parsed)) {
      retryAfter = parsed;
    }
  }

  const options = { statusCode: status, apiCode, retryAfter, responseBody: data };

  if (status === 401 || apiCode === "unauthorized") {
    return new Q2IPUnauthorizedError(message, options);
  }
  if (status === 429) {
    return new Q2IPRateLimitError(message, options);
  }
  return new Q2IPError(message, options);
}

/**
 * Base error class for all errors returned by the xRocket Pay API v1.
 */
export class XRocketPayError extends Error {
  /** HTTP status code returned by the server. */
  public readonly statusCode?: number;
  /** Machine-readable error code returned by the API, if present. */
  public readonly code?: string;
  /** Full response body from the server. */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      code?: string;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "XRocketPayError";
    this.statusCode = options?.statusCode;
    this.code = options?.code;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * 401 Unauthorized: missing or invalid Bearer token.
 */
export class XRocketUnauthorizedError extends XRocketPayError {
  constructor(message = "Unauthorized", options?: { code?: string; responseBody?: unknown }) {
    super(message, { statusCode: 401, ...options });
    this.name = "XRocketUnauthorizedError";
  }
}

/**
 * 403 Forbidden: action not permitted for this app/token.
 */
export class XRocketForbiddenError extends XRocketPayError {
  constructor(message = "Forbidden", options?: { code?: string; responseBody?: unknown }) {
    super(message, { statusCode: 403, ...options });
    this.name = "XRocketForbiddenError";
  }
}

/**
 * 404 Not Found: requested resource was not found.
 */
export class XRocketNotFoundError extends XRocketPayError {
  constructor(message = "Not found", options?: { code?: string; responseBody?: unknown }) {
    super(message, { statusCode: 404, ...options });
    this.name = "XRocketNotFoundError";
  }
}

/**
 * 429 Too Many Requests: rate limit exceeded.
 */
export class XRocketRateLimitError extends XRocketPayError {
  constructor(message = "Too many requests", options?: { code?: string; responseBody?: unknown }) {
    super(message, { statusCode: 429, ...options });
    this.name = "XRocketRateLimitError";
  }
}

/**
 * Creates the appropriate {@link XRocketPayError} subclass from an HTTP status and payload.
 */
export function createXRocketPayError(
  status?: number,
  data?: unknown,
  fallbackMessage = "xRocket Pay API error"
): XRocketPayError {
  let message = fallbackMessage;
  let code: string | undefined;

  if (typeof data === "string" && data.trim()) {
    message = data.trim();
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) {
      message = obj.message.trim();
    } else if (Array.isArray(obj.message) && obj.message.length > 0) {
      message = obj.message.map(String).join("; ");
    } else if (typeof obj.error === "string" && obj.error.trim()) {
      message = obj.error.trim();
    }
    if (typeof obj.code === "string" && obj.code.trim()) {
      code = obj.code.trim();
    }
  }

  const opts = { statusCode: status, code, responseBody: data };
  if (status === 401) {
    return new XRocketUnauthorizedError(message, opts);
  }
  if (status === 403) {
    return new XRocketForbiddenError(message, opts);
  }
  if (status === 404) {
    return new XRocketNotFoundError(message, opts);
  }
  if (status === 429) {
    return new XRocketRateLimitError(message, opts);
  }
  return new XRocketPayError(message, opts);
}

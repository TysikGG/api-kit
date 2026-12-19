/**
 * Base error class for all errors originating from the Lolzteam Market API.
 */
export class LztMarketError extends Error {
  /** HTTP status code returned by the server. */
  public readonly statusCode?: number;
  /** List of error messages returned by the API (`errors` array). */
  public readonly errors: string[];
  /** Unix timestamp when the rate limit resets, if provided via headers. */
  public readonly rateLimitReset?: number;
  /** Full response body from the server. */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      errors?: string[];
      rateLimitReset?: number;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "LztMarketError";
    this.statusCode = options?.statusCode;
    this.errors = options?.errors ?? [];
    this.rateLimitReset = options?.rateLimitReset;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * 401 Unauthorized: invalid or expired access token.
 */
export class LztMarketUnauthorizedError extends LztMarketError {
  constructor(
    message = "Invalid or expired access token.",
    options?: { statusCode?: number; errors?: string[]; responseBody?: unknown }
  ) {
    super(message, { statusCode: 401, ...options });
    this.name = "LztMarketUnauthorizedError";
  }
}

/**
 * 403 Forbidden: insufficient permissions or scope.
 */
export class LztMarketForbiddenError extends LztMarketError {
  constructor(
    message = "Forbidden",
    options?: { statusCode?: number; errors?: string[]; responseBody?: unknown }
  ) {
    super(message, { statusCode: 403, ...options });
    this.name = "LztMarketForbiddenError";
  }
}

/**
 * 404 Not Found: requested resource (e.g. invoice) was not found.
 */
export class LztMarketNotFoundError extends LztMarketError {
  constructor(
    message = "Not found",
    options?: { statusCode?: number; errors?: string[]; responseBody?: unknown }
  ) {
    super(message, { statusCode: 404, ...options });
    this.name = "LztMarketNotFoundError";
  }
}

/**
 * 429 Too Many Requests: API rate limit exceeded.
 */
export class LztMarketRateLimitError extends LztMarketError {
  constructor(
    message = "Too Many Requests",
    options?: {
      statusCode?: number;
      errors?: string[];
      rateLimitReset?: number;
      responseBody?: unknown;
    }
  ) {
    super(message, { statusCode: 429, ...options });
    this.name = "LztMarketRateLimitError";
  }
}

/**
 * Creates the appropriate {@link LztMarketError} subclass from an HTTP status, payload, and headers.
 */
export function createLztMarketError(
  status?: number,
  data?: unknown,
  fallbackMessage = "Lolzteam Market API error",
  rateLimitResetHeader?: string | number
): LztMarketError {
  let errors: string[] = [];
  let message = fallbackMessage;

  if (typeof data === "string" && data.trim()) {
    message = data.trim();
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.errors)) {
      errors = obj.errors.filter((e): e is string => typeof e === "string" && e.trim().length > 0);
      if (errors.length > 0) {
        message = errors.join("; ");
      }
    } else if (typeof obj.error === "string" && obj.error.trim()) {
      message = obj.error.trim();
      errors = [message];
    }
  }

  let rateLimitReset: number | undefined;
  if (rateLimitResetHeader !== undefined) {
    const parsed = Number(rateLimitResetHeader);
    if (Number.isFinite(parsed)) {
      rateLimitReset = parsed;
    }
  }

  const options = { statusCode: status, errors, rateLimitReset, responseBody: data };

  if (status === 401) {
    return new LztMarketUnauthorizedError(message, options);
  }
  if (status === 403) {
    return new LztMarketForbiddenError(message, options);
  }
  if (status === 404) {
    return new LztMarketNotFoundError(message, options);
  }
  if (status === 429) {
    return new LztMarketRateLimitError(message, options);
  }

  return new LztMarketError(message, options);
}

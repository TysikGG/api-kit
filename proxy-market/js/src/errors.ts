/**
 * Base error class for all errors originating from the Proxy Market API.
 */
export class ProxyMarketError extends Error {
  /** HTTP status code returned by the server */
  public readonly statusCode?: number;
  /** API error code (number on HTTP errors or string like "LOW_BALANCE") */
  public readonly apiCode?: number | string;
  /** HTTP status field inside the JSON error payload, if present */
  public readonly apiStatus?: number;
  /** Full response body from the server */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      apiCode?: number | string;
      apiStatus?: number;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "ProxyMarketError";
    this.statusCode = options?.statusCode;
    this.apiCode = options?.apiCode;
    this.apiStatus = options?.apiStatus;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * 400 Bad Request: invalid parameters or unsupported operation.
 */
export class ProxyMarketBadRequestError extends ProxyMarketError {
  constructor(
    message = "Bad request",
    options?: { statusCode?: number; apiCode?: number | string; responseBody?: unknown }
  ) {
    super(message, { statusCode: 400, apiStatus: 400, ...options });
    this.name = "ProxyMarketBadRequestError";
  }
}

/**
 * 403 Forbidden: invalid API key or access denied.
 */
export class ProxyMarketForbiddenError extends ProxyMarketError {
  constructor(
    message = "Invalid api_key",
    options?: { statusCode?: number; apiCode?: number | string; responseBody?: unknown }
  ) {
    super(message, { statusCode: 403, apiStatus: 403, ...options });
    this.name = "ProxyMarketForbiddenError";
  }
}

/**
 * Raised when an order or prolongation fails due to insufficient balance (`LOW_BALANCE`).
 */
export class ProxyMarketLowBalanceError extends ProxyMarketError {
  /** Current account balance returned by the API */
  public readonly balance?: number;

  constructor(
    message = "Insufficient balance (LOW_BALANCE)",
    options?: {
      balance?: number;
      statusCode?: number;
      responseBody?: unknown;
    }
  ) {
    super(message, {
      statusCode: options?.statusCode ?? 200,
      apiCode: "LOW_BALANCE",
      responseBody: options?.responseBody,
    });
    this.name = "ProxyMarketLowBalanceError";
    this.balance = options?.balance;
  }
}

/**
 * Creates the appropriate ProxyMarketError instance from an HTTP status and payload.
 */
export function createProxyMarketError(
  status?: number,
  data?: unknown,
  fallbackMessage = "Proxy Market API error"
): ProxyMarketError {
  let message = fallbackMessage;
  let apiStatus: number | undefined;
  let apiCode: number | string | undefined;

  if (typeof data === "string" && data.trim()) {
    message = data.trim();
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) {
      message = obj.message.trim();
    } else if (typeof obj.name === "string" && obj.name.trim()) {
      message = obj.name.trim();
    }
    if (typeof obj.status === "number") {
      apiStatus = obj.status;
    }
    if (typeof obj.code === "number" || typeof obj.code === "string") {
      apiCode = obj.code;
    }
  }

  const effectiveStatus = status || apiStatus;
  const options = { statusCode: status, apiCode, apiStatus, responseBody: data };

  if (apiCode === "LOW_BALANCE") {
    const balance =
      data && typeof data === "object" && typeof (data as Record<string, unknown>).balance === "number"
        ? ((data as Record<string, unknown>).balance as number)
        : undefined;
    return new ProxyMarketLowBalanceError(message, {
      balance,
      statusCode: status,
      responseBody: data,
    });
  }

  switch (effectiveStatus) {
    case 400:
      return new ProxyMarketBadRequestError(message, options);
    case 403:
      return new ProxyMarketForbiddenError(message, options);
    default:
      return new ProxyMarketError(message, options);
  }
}

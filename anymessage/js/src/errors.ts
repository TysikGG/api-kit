/**
 * Base error class for all errors originating from the AnyMessage API or client validation.
 */
export class AnyMessageError extends Error {
  /** Error value/code returned by AnyMessage (e.g. `"token"`, `"no balance"`, `"wait message"`) */
  public readonly value?: string;
  /** HTTP status code when available */
  public readonly statusCode?: number;
  /** Full response body from AnyMessage */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: {
      value?: string;
      statusCode?: number;
      responseBody?: unknown;
    }
  ) {
    super(message);
    this.name = "AnyMessageError";
    this.value = options?.value;
    this.statusCode = options?.statusCode;
    this.responseBody = options?.responseBody;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Error thrown when the API token is missing or invalid (`value === "token"`).
 */
export class AnyMessageAuthError extends AnyMessageError {
  constructor(message = "Invalid or missing API token", options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, { value: "token", ...options });
    this.name = "AnyMessageAuthError";
  }
}

/**
 * Error thrown when account balance is insufficient (`value === "no balance"`).
 */
export class AnyMessageBalanceError extends AnyMessageError {
  constructor(message = "Insufficient account balance", options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, { value: "no balance", ...options });
    this.name = "AnyMessageBalanceError";
  }
}

/**
 * Error thrown when no emails are available for the requested site/domain (`value === "no emails"`).
 */
export class AnyMessageNoEmailsError extends AnyMessageError {
  constructor(message = "No emails available", options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, { value: "no emails", ...options });
    this.name = "AnyMessageNoEmailsError";
  }
}

/**
 * Error thrown when the email message has not arrived yet (`value === "wait message"`).
 */
export class AnyMessageWaitMessageError extends AnyMessageError {
  constructor(message = "Waiting for message", options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, { value: "wait message", ...options });
    this.name = "AnyMessageWaitMessageError";
  }
}

/**
 * Error thrown for activation state errors (`"no activation"`, `"activation canceled"`, `"activation already canceled"`, `"email banned"`).
 */
export class AnyMessageActivationError extends AnyMessageError {
  constructor(message: string, options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, options);
    this.name = "AnyMessageActivationError";
  }
}

/**
 * Error thrown when activation rate blocking is triggered (`value === "ratio block"`).
 */
export class AnyMessageRatioBlockError extends AnyMessageError {
  constructor(message = "Blocked by activation rate threshold", options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, { value: "ratio block", ...options });
    this.name = "AnyMessageRatioBlockError";
  }
}

/**
 * Error thrown when a request parameter is invalid (`"site"`, `"domain"`, or client-side validation).
 */
export class AnyMessageValidationError extends AnyMessageError {
  constructor(message: string, options?: { value?: string; statusCode?: number; responseBody?: unknown }) {
    super(message, options);
    this.name = "AnyMessageValidationError";
  }
}

/**
 * Creates the appropriate {@link AnyMessageError} subclass from an API response payload and optional HTTP status.
 */
export function createAnyMessageError(
  data?: unknown,
  statusCode?: number,
  fallbackMessage = "AnyMessage API error"
): AnyMessageError {
  let value: string | undefined;
  let message = fallbackMessage;

  if (typeof data === "string" && data.trim()) {
    message = data.trim();
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.value === "string" && obj.value.trim()) {
      value = obj.value.trim();
      message = value;
    } else if (typeof obj.message === "string" && obj.message.trim()) {
      message = obj.message.trim();
    } else if (typeof obj.error === "string" && obj.error.trim()) {
      value = obj.error.trim();
      message = value;
    }
  }

  const options = { value, statusCode, responseBody: data };

  switch (value) {
    case "token":
      return new AnyMessageAuthError(`AnyMessage error: ${value}`, options);
    case "no balance":
      return new AnyMessageBalanceError(`AnyMessage error: ${value}`, options);
    case "no emails":
      return new AnyMessageNoEmailsError(`AnyMessage error: ${value}`, options);
    case "wait message":
      return new AnyMessageWaitMessageError(`AnyMessage error: ${value}`, options);
    case "ratio block":
      return new AnyMessageRatioBlockError(`AnyMessage error: ${value}`, options);
    case "no activation":
    case "activation canceled":
    case "activation already canceled":
    case "email banned":
      return new AnyMessageActivationError(`AnyMessage error: ${value}`, options);
    case "site":
    case "domain":
      return new AnyMessageValidationError(`AnyMessage error: ${value}`, options);
    default:
      return new AnyMessageError(message, options);
  }
}

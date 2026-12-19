/**
 * Currency codes accepted by Lolzteam Market invoice endpoints (`CurrencyModel`).
 */
export type LztCurrency =
  | "rub"
  | "uah"
  | "kzt"
  | "byn"
  | "usd"
  | "eur"
  | "gbp"
  | "cny"
  | "try"
  | "jpy"
  | "brl";

/**
 * Invoice payment status values documented in the API.
 */
export type LztInvoiceStatus = "paid" | "not_paid";

/**
 * Rate-limit metadata returned inside `system_info`.
 */
export interface LztRateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
  bucket?: string;
}

/**
 * System metadata included in Lolzteam Market API responses (`Resp_SystemInfo`).
 */
export interface LztSystemInfo {
  rate_limit?: LztRateLimitInfo;
  visitor_id: number;
  time: number;
  log_id?: number;
}

/**
 * Invoice object returned by invoice endpoints and webhook callbacks (`InvoiceModel`).
 */
export interface LztInvoice {
  additional_data: string;
  amount: number;
  comment: string;
  expires_at: number;
  invoice_date: number;
  invoice_id: number;
  is_test: boolean;
  merchant_id: number;
  paid_date: number;
  payer_user_id: number;
  payment_id: string;
  resend_attempts: number;
  status: string;
  url: string;
  url_callback: string;
  url_success: string;
  user_id: number;
}

/**
 * Request body parameters for `POST /invoice` (`Payments.Invoice.Create`).
 */
export interface CreateInvoiceParams {
  /** Currency that will be used to create the invoice. */
  currency: LztCurrency;
  /** Invoice amount (minimum 0). */
  amount: number;
  /** Unique payment ID in your system (unique within the merchant / invoices). */
  payment_id: string;
  /** Comment to the invoice (publicly visible). */
  comment: string;
  /** URL to redirect to after successful payment. */
  url_success: string;
  /** Merchant ID. */
  merchant_id: number;
  /** Optional webhook callback URL for payment notifications. */
  url_callback?: string;
  /** Optional Telegram User ID for which the invoice was created. */
  required_telegram_id?: number;
  /** Optional Telegram Username (including `@`) for which the invoice was created. */
  required_telegram_username?: string;
  /** Invoice lifetime in seconds (300 to 43200, default 3600). */
  lifetime?: number;
  /** Optional custom string data for your reference. */
  additional_data?: string;
  /** Create a test invoice. */
  is_test?: boolean;
}

/**
 * Response from `POST /invoice`, `GET /invoice`, and `POST /invoice/refund`.
 */
export interface InvoiceResponse {
  invoice: LztInvoice;
  system_info: LztSystemInfo;
}

/**
 * Query parameters for `GET /invoice` (`Payments.Invoice.Get`).
 */
export interface GetInvoiceParams {
  /** Invoice ID. */
  invoice_id?: number;
  /** Payment ID in your system. */
  payment_id?: string;
}

/**
 * Query parameters for `GET /invoice/list` (`Payments.Invoice.List`).
 */
export interface ListInvoicesParams {
  /** Page number to display results from (minimum 1). */
  page?: number;
  /** Filter by currency of the created invoice. */
  currency?: LztCurrency;
  /** Filter by invoice status (`paid` or `not_paid`). */
  status?: LztInvoiceStatus;
  /** Filter by invoice amount. */
  amount?: number;
  /** Filter by merchant ID. */
  merchant_id?: number;
}

/**
 * Response from `GET /invoice/list`.
 */
export interface ListInvoicesResponse {
  invoices: LztInvoice[];
  count: number;
  page: number;
  perPage: number;
  system_info: LztSystemInfo;
}

/**
 * Balance entry returned by `GET /balance/exchange`.
 */
export interface LztBalanceEntry {
  balance: string;
  convertedBalance: number;
  fullTitle: string;
  title: string;
  type: string;
  [key: string]: unknown;
}

/**
 * Response from `GET /balance/exchange` (`Payments.Balance.List`).
 */
export interface BalancesResponse {
  from: {
    balance: LztBalanceEntry;
    [key: string]: unknown;
  };
  to: {
    balance: Record<string, unknown>;
    [key: string]: unknown;
  };
  system_info: LztSystemInfo;
}

/**
 * Exchange rate entry returned by `GET /currency`.
 */
export interface LztCurrencyRate {
  title: string;
  rate: number;
  formattedRate: string;
  symbol: string;
}

/**
 * Response from `GET /currency` (`Payments.Currency`).
 */
export interface CurrenciesResponse {
  currencies: Record<string, LztCurrencyRate>;
  lastUpdate: number;
  visitorCurrency: string;
  system_info: LztSystemInfo;
}

/**
 * Configuration options for {@link LztMarket}.
 */
export interface LztMarketOptions {
  /** Lolzteam Market Bearer access token. */
  token: string;
  /** Base API URL. Defaults to `https://api.lzt.market`. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Defaults to `30000`. */
  timeout?: number;
  /** Optional locale query parameter (ISO 639-1, e.g. `en`, `ru`). */
  locale?: string;
}

/**
 * Supported blockchain network codes in xRocket Pay API v1.
 */
export type XRocketNetwork = "TON" | "BSC" | "ETH" | "BTC" | "TRX" | "SOL" | "LTC";

/**
 * Currency kind filter for `GET /api/v1/currencies`.
 */
export type XRocketCurrencyKind = "crypto" | "fiat";

/**
 * Generic API record returned by xRocket Pay API v1 endpoints.
 */
export type XRocketPayload = Record<string, unknown>;

/**
 * Configuration options for {@link XRocketPay}.
 */
export interface XRocketPayOptions {
  /** Bearer API token from `@xRocket` (Settings -> API Version -> Current). Optional for public endpoints. */
  token?: string;
  /** Use testnet (`https://pay.api.testnet.xrocket.exchange`). Defaults to `false`. */
  testnet?: boolean;
  /** Custom base URL override. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Defaults to `30000`. */
  timeout?: number;
}

/**
 * Parameters for `GET /api/v1/currencies`.
 */
export interface GetCurrenciesParams {
  kind?: XRocketCurrencyKind;
}

/**
 * Parameters for `GET /api/v1/rates`.
 */
export interface GetRatesParams {
  base?: string;
  assets?: string;
}

/**
 * Identifier query parameters for single-invoice endpoints.
 */
export interface InvoiceIdentifier {
  invoiceId?: string | number;
  clientInvoiceId?: string;
}

/**
 * Request body for `POST /api/v1/invoices`.
 */
export interface CreateInvoiceParams {
  priceAmount?: string;
  minPayment?: string;
  numPayments?: number;
  priceCurrency?: string;
  payoutCurrency?: string;
  payCurrencies?: string[];
  clientInvoiceId?: string;
  description?: string;
  hiddenMessage?: string;
  commentsEnabled?: boolean;
  callbackUrl?: string;
  payload?: string;
  expiredIn?: number;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/invoices/payments/address`.
 */
export interface CreateInvoicePaymentAddressParams {
  payNetwork: XRocketNetwork;
}

/**
 * Request body for `POST /api/v1/personal-cheques`.
 */
export interface CreatePersonalChequeParams {
  asset: string;
  amount: string;
  clientChequeId?: string;
  description?: string;
  callback?: XRocketPayload;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/multi-cheques`.
 */
export interface CreateMultiChequeParams {
  asset: string;
  amountPerUser: string;
  users: number;
  clientChequeId?: string;
  password?: string;
  description?: string;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/payouts`.
 */
export interface CreatePayoutParams {
  target: string;
  targetType: "telegram_user_id";
  asset: string;
  amount: string;
  clientPayoutId?: string;
  description?: string;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/mass-payouts`.
 */
export interface CreateMassPayoutsParams {
  asset: string;
  payouts: Array<{
    target: string;
    targetType?: "telegram_user_id";
    amount: string;
    clientPayoutId?: string;
    description?: string;
    [key: string]: unknown;
  }>;
}

/**
 * Request body for `POST /api/v1/withdrawals`.
 */
export interface CreateWithdrawalParams {
  network: XRocketNetwork;
  address: string;
  asset: string;
  amount: string;
  clientWithdrawalId?: string;
  comment?: string;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/withdrawal-link`.
 */
export interface CreateWithdrawalLinkParams {
  network: XRocketNetwork;
  address: string;
  asset: string;
  amount: string;
  comment?: string;
  [key: string]: unknown;
}

/**
 * Request body for `POST /api/v1/swap` and `POST /api/v1/swap/estimate`.
 * Pass exactly one of `amount` (exact-in) or `receiveAmount` (exact-out).
 */
export interface SwapRequestParams {
  fromAsset: string;
  toAsset: string;
  amount?: string;
  receiveAmount?: string;
  clientOrderId?: string;
  [key: string]: unknown;
}

/**
 * Options for {@link verifyWebhookSignature}.
 */
export interface VerifyWebhookOptions {
  /** Maximum allowed clock skew / age in milliseconds. Defaults to `300_000` (5 minutes). */
  toleranceMs?: number;
  /** Override current timestamp in milliseconds (useful for tests). */
  nowMs?: number;
}

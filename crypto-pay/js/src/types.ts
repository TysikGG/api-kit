/**
 * Currency type for invoices.
 */
export type CurrencyType = "crypto" | "fiat";

/**
 * Status of an invoice.
 */
export type InvoiceStatus = "active" | "paid" | "expired";

/**
 * Status of a check.
 */
export type CheckStatus = "active" | "activated";

/**
 * Button name displayed on a paid invoice.
 */
export type PaidBtnName = "viewItem" | "openChannel" | "openBot" | "callback";

/**
 * Basic information about a Crypto Pay app (`getMe`).
 */
export interface AppInfo {
  app_id: number;
  name: string;
  payment_processing_bot_username: string;
}

/**
 * Invoice object returned by Crypto Pay API.
 */
export interface Invoice {
  invoice_id: number;
  hash: string;
  currency_type: CurrencyType;
  asset?: string;
  fiat?: string;
  amount: string;
  paid_asset?: string;
  paid_amount?: string;
  paid_fiat_rate?: string;
  accepted_assets?: string[];
  fee_asset?: string;
  fee_amount?: number;
  fee?: string;
  pay_url?: string;
  bot_invoice_url: string;
  mini_app_invoice_url: string;
  web_app_invoice_url: string;
  description?: string;
  status: InvoiceStatus;
  swap_to?: string;
  swap_excluded_assets?: string[];
  is_swapped?: boolean;
  swapped_uid?: string;
  swapped_to?: string;
  swapped_rate?: string;
  swapped_output?: string;
  swapped_usd_amount?: string;
  swapped_usd_rate?: string;
  created_at: string;
  paid_usd_rate?: string;
  usd_rate?: string;
  allow_comments: boolean;
  allow_anonymous: boolean;
  expiration_date?: string;
  paid_at?: string;
  paid_anonymously: boolean;
  comment?: string;
  hidden_message?: string;
  payload?: string;
  paid_btn_name?: PaidBtnName;
  paid_btn_url?: string;
}

/**
 * Parameters for `createInvoice`.
 */
export interface CreateInvoiceParams {
  /** Type of the price: `crypto` or `fiat`. Defaults to `crypto`. */
  currency_type?: CurrencyType;
  /** Required if `currency_type` is `crypto` (e.g. `USDT`, `TON`, `BTC`). */
  asset?: string;
  /** Required if `currency_type` is `fiat` (e.g. `USD`, `EUR`, `RUB`). */
  fiat?: string;
  /** Comma-separated list of accepted crypto assets when `currency_type` is `fiat`. */
  accepted_assets?: string;
  /** Amount of the invoice in float format as string (e.g. `"125.50"`). */
  amount: string;
  /** Asset into which the paid amount will be automatically swapped. */
  swap_to?: string;
  /** Comma-separated list of assets excluded from auto-swap. */
  swap_excluded_assets?: string;
  /** Description for the invoice (up to 1024 characters). */
  description?: string;
  /** Text of the message shown after payment (up to 2048 characters). */
  hidden_message?: string;
  /** Label of the button shown after payment. */
  paid_btn_name?: PaidBtnName;
  /** URL opened when clicking the paid button (`http://` or `https://`). */
  paid_btn_url?: string;
  /** Custom data attached to the invoice (up to 4kb). */
  payload?: string;
  /** Allow users to add a comment to the payment. Defaults to `true`. */
  allow_comments?: boolean;
  /** Allow anonymous payments. Defaults to `true`. */
  allow_anonymous?: boolean;
  /** Payment time limit in seconds (1 to 2678400). */
  expires_in?: number;
}

/**
 * Parameters for `getInvoices`.
 */
export interface GetInvoicesParams {
  asset?: string;
  fiat?: string;
  /** Comma-separated list of invoice IDs. */
  invoice_ids?: string;
  status?: InvoiceStatus;
  offset?: number;
  count?: number;
}

/**
 * Check object returned by Crypto Pay API.
 */
export interface Check {
  check_id: number;
  hash: string;
  asset: string;
  amount: string;
  bot_check_url: string;
  status: CheckStatus;
  created_at: string;
  activated_at?: string;
}

/**
 * Parameters for `createCheck`.
 */
export interface CreateCheckParams {
  /** Cryptocurrency alphabetic code (e.g. `USDT`, `TON`, `BTC`). */
  asset: string;
  /** Amount of the check as string (e.g. `"125.50"`). */
  amount: string;
  /** Telegram user ID allowed to activate the check. */
  pin_to_user_id?: number;
  /** Telegram username allowed to activate the check. */
  pin_to_username?: string;
}

/**
 * Parameters for `getChecks`.
 */
export interface GetChecksParams {
  asset?: string;
  /** Comma-separated list of check IDs. */
  check_ids?: string;
  status?: CheckStatus;
  offset?: number;
  count?: number;
}

/**
 * Transfer object returned by Crypto Pay API.
 */
export interface Transfer {
  transfer_id: number;
  spend_id: string;
  user_id: number;
  asset: string;
  amount: string;
  status: string;
  completed_at: string;
  comment?: string;
}

/**
 * Parameters for `transfer`.
 */
export interface TransferParams {
  /** Telegram user ID. */
  user_id: number;
  /** Cryptocurrency alphabetic code. */
  asset: string;
  /** Amount of the transfer as string (e.g. `"125.50"`). */
  amount: string;
  /** Unique UTF-8 string for idempotency (up to 64 symbols). */
  spend_id: string;
  /** Optional comment for the transfer (up to 1024 characters). */
  comment?: string;
  /** Send silently without notifying the user. */
  disable_send_notification?: boolean;
}

/**
 * Parameters for `getTransfers`.
 */
export interface GetTransfersParams {
  asset?: string;
  /** Comma-separated list of transfer IDs. */
  transfer_ids?: string;
  spend_id?: string;
  offset?: number;
  count?: number;
}

/**
 * Swap object returned by Crypto Pay API (`swap`).
 */
export interface Swap {
  swap_id: string;
  spend_id: string;
  source_asset: string;
  source_amount: string;
  target_asset: string;
  target_amount: string;
  rate: string;
  [key: string]: unknown;
}

/**
 * Parameters for `swap` (mainnet only).
 */
export interface SwapParams {
  /** Cryptocurrency code to give (e.g. `USDT`, `TON`, `BTC`, `ETH`, `LTC`, `BNB`, `TRX`, `SOL`, `DOGE`, `XAUT`). */
  source_asset: string;
  /** Cryptocurrency code to receive. */
  target_asset: string;
  /** Amount of `source_asset` to swap as string (e.g. `"10"`). */
  amount: string;
  /** Unique UTF-8 string per swap for idempotency (up to 64 symbols). */
  spend_id: string;
}

/**
 * App balance entry returned by `getBalance`.
 */
export interface Balance {
  currency_code: string;
  available: string;
  onhold: string;
}

/**
 * Exchange rate entry returned by `getExchangeRates`.
 */
export interface ExchangeRate {
  is_valid: boolean;
  is_crypto: boolean;
  is_fiat: boolean;
  source: string;
  target: string;
  rate: string;
}

/**
 * Currency entry returned by `getCurrencies`.
 */
export interface Currency {
  is_blockchain: boolean;
  is_stablecoin: boolean;
  is_fiat: boolean;
  name: string;
  code: string;
  url?: string;
  decimals: number;
}

/**
 * Application statistics returned by `getStats`.
 */
export interface AppStats {
  volume: number;
  conversion: number;
  unique_users_count: number;
  created_invoice_count: number;
  paid_invoice_count: number;
  start_at: string;
  end_at: string;
}

/**
 * Parameters for `getStats`.
 */
export interface GetStatsParams {
  /** Start date in ISO 8601 format. */
  start_at?: string;
  /** End date in ISO 8601 format. */
  end_at?: string;
}

/**
 * Paginated list wrapper returned by `getInvoices`, `getChecks`, and `getTransfers`.
 */
export interface ItemsResponse<T> {
  items: T[];
}

/**
 * Webhook update envelope delivered by Crypto Pay API.
 */
export interface WebhookUpdate {
  update_id: number;
  update_type: "invoice_paid";
  request_date: string;
  payload: Invoice;
}

/**
 * Configuration options for {@link CryptoPay}.
 */
export interface CryptoPayOptions {
  /** Crypto Pay API token from `@CryptoBot` or `@CryptoTestnetBot`. */
  token: string;
  /** Use testnet (`https://testnet-pay.crypt.bot/api`). Defaults to `false`. */
  testnet?: boolean;
  /** Custom API base URL override. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Defaults to `30000`. */
  timeout?: number;
}

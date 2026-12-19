import crypto from "crypto";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { createCryptoPayError, CryptoPayError } from "./errors.js";
import type {
  AppInfo,
  AppStats,
  Balance,
  Check,
  CreateCheckParams,
  CreateInvoiceParams,
  CryptoPayOptions,
  Currency,
  ExchangeRate,
  GetChecksParams,
  GetInvoicesParams,
  GetStatsParams,
  GetTransfersParams,
  Invoice,
  ItemsResponse,
  Swap,
  SwapParams,
  Transfer,
  TransferParams,
} from "./types.js";

const MAINNET_BASE_URL = "https://pay.crypt.bot/api";
const TESTNET_BASE_URL = "https://testnet-pay.crypt.bot/api";
const DEFAULT_TIMEOUT = 30_000;

interface ApiEnvelope<T> {
  ok: boolean;
  result?: T;
  error?: { code?: number; name?: string };
}

/**
 * Verifies the `crypto-pay-api-signature` HMAC-SHA-256 header of an incoming webhook update.
 *
 * The secret key is `SHA256(token)` (raw digest), and the signed payload is the raw JSON body.
 *
 * @example
 * ```ts
 * import { verifyWebhookSignature } from "crypto-pay";
 *
 * const isValid = verifyWebhookSignature(
 *   process.env.CRYPTO_PAY_TOKEN!,
 *   req.body,
 *   req.headers["crypto-pay-api-signature"]
 * );
 * ```
 */
export function verifyWebhookSignature(
  token: string,
  body: string | Record<string, unknown>,
  signature: string | string[] | undefined
): boolean {
  if (!token || typeof signature !== "string" || !signature) {
    return false;
  }
  const secret = crypto.createHash("sha256").update(token).digest();
  const checkString = typeof body === "string" ? body : JSON.stringify(body);
  const expected = crypto.createHmac("sha256", secret).update(checkString).digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Client for the Crypto Bot Crypto Pay API (`https://cr.bot/api/en/crypto-pay`).
 *
 * @example
 * ```ts
 * import { CryptoPay } from "crypto-pay";
 *
 * const client = new CryptoPay({ token: process.env.CRYPTO_PAY_TOKEN! });
 * const app = await client.getMe();
 * console.log(app.name);
 * ```
 */
export class CryptoPay {
  private readonly http: AxiosInstance;

  constructor(options: CryptoPayOptions) {
    if (!options.token || !options.token.trim()) {
      throw new Error("token is required");
    }

    const defaultBase = options.testnet ? TESTNET_BASE_URL : MAINNET_BASE_URL;
    this.http = axios.create({
      baseURL: (options.baseUrl ?? defaultBase).replace(/\/+$/, ""),
      timeout: options.timeout ?? DEFAULT_TIMEOUT,
      headers: {
        "Crypto-Pay-API-Token": options.token.trim(),
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
  }

  private async request<T>(config: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.http.request<ApiEnvelope<T>>(config);
      const body = response.data;
      if (!body || body.ok !== true) {
        throw createCryptoPayError(response.status, body, "Crypto Pay API error");
      }
      return body.result as T;
    } catch (err) {
      if (err instanceof CryptoPayError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError;
        throw createCryptoPayError(
          axiosErr.response?.status,
          axiosErr.response?.data,
          axiosErr.message || "Crypto Pay API request failed"
        );
      }
      throw err;
    }
  }

  /**
   * Tests the authentication token and returns basic information about the app (`GET /getMe`).
   *
   * @example
   * ```ts
   * const me = await client.getMe();
   * console.log(me.app_id, me.name);
   * ```
   */
  public async getMe(): Promise<AppInfo> {
    return this.request<AppInfo>({ method: "GET", url: "/getMe" });
  }

  /**
   * Creates a new invoice (`POST /createInvoice`).
   *
   * @example
   * ```ts
   * const invoice = await client.createInvoice({
   *   asset: "USDT",
   *   amount: "12.50",
   *   description: "Order #42",
   * });
   * console.log(invoice.bot_invoice_url);
   * ```
   */
  public async createInvoice(params: CreateInvoiceParams): Promise<Invoice> {
    return this.request<Invoice>({ method: "POST", url: "/createInvoice", data: params });
  }

  /**
   * Deletes an invoice created by your app (`POST /deleteInvoice`).
   *
   * @example
   * ```ts
   * const deleted = await client.deleteInvoice(12345);
   * console.log(deleted);
   * ```
   */
  public async deleteInvoice(invoiceId: number): Promise<boolean> {
    return this.request<boolean>({
      method: "POST",
      url: "/deleteInvoice",
      data: { invoice_id: invoiceId },
    });
  }

  /**
   * Creates a new check (`POST /createCheck`).
   *
   * @example
   * ```ts
   * const check = await client.createCheck({ asset: "USDT", amount: "5.00" });
   * console.log(check.bot_check_url);
   * ```
   */
  public async createCheck(params: CreateCheckParams): Promise<Check> {
    return this.request<Check>({ method: "POST", url: "/createCheck", data: params });
  }

  /**
   * Deletes a check created by your app (`POST /deleteCheck`).
   *
   * @example
   * ```ts
   * const deleted = await client.deleteCheck(987);
   * console.log(deleted);
   * ```
   */
  public async deleteCheck(checkId: number): Promise<boolean> {
    return this.request<boolean>({
      method: "POST",
      url: "/deleteCheck",
      data: { check_id: checkId },
    });
  }

  /**
   * Sends coins from the app balance to a Telegram user (`POST /transfer`).
   *
   * @example
   * ```ts
   * const transfer = await client.transfer({
   *   user_id: 123456789,
   *   asset: "USDT",
   *   amount: "10.00",
   *   spend_id: "payout-001",
   * });
   * console.log(transfer.transfer_id);
   * ```
   */
  public async transfer(params: TransferParams): Promise<Transfer> {
    return this.request<Transfer>({ method: "POST", url: "/transfer", data: params });
  }

  /**
   * Swaps one cryptocurrency asset for another on the app balance (`POST /swap`).
   * Not available on testnet.
   *
   * @example
   * ```ts
   * const swap = await client.swap({
   *   source_asset: "TON",
   *   target_asset: "USDT",
   *   amount: "10",
   *   spend_id: "swap-001",
   * });
   * console.log(swap.swap_id, swap.target_amount);
   * ```
   */
  public async swap(params: SwapParams): Promise<Swap> {
    return this.request<Swap>({ method: "POST", url: "/swap", data: params });
  }

  /**
   * Returns a list of invoices created by your app (`POST /getInvoices`).
   *
   * @example
   * ```ts
   * const { items } = await client.getInvoices({ status: "paid", count: 10 });
   * console.log(items.length);
   * ```
   */
  public async getInvoices(params?: GetInvoicesParams): Promise<ItemsResponse<Invoice>> {
    return this.request<ItemsResponse<Invoice>>({
      method: "POST",
      url: "/getInvoices",
      data: params ?? {},
    });
  }

  /**
   * Returns a list of checks created by your app (`POST /getChecks`).
   *
   * @example
   * ```ts
   * const { items } = await client.getChecks({ status: "active" });
   * console.log(items.length);
   * ```
   */
  public async getChecks(params?: GetChecksParams): Promise<ItemsResponse<Check>> {
    return this.request<ItemsResponse<Check>>({
      method: "POST",
      url: "/getChecks",
      data: params ?? {},
    });
  }

  /**
   * Returns a list of transfers created by your app (`POST /getTransfers`).
   *
   * @example
   * ```ts
   * const { items } = await client.getTransfers({ asset: "USDT" });
   * console.log(items.length);
   * ```
   */
  public async getTransfers(params?: GetTransfersParams): Promise<ItemsResponse<Transfer>> {
    return this.request<ItemsResponse<Transfer>>({
      method: "POST",
      url: "/getTransfers",
      data: params ?? {},
    });
  }

  /**
   * Returns the balances of your app (`GET /getBalance`).
   *
   * @example
   * ```ts
   * const balances = await client.getBalance();
   * console.log(balances);
   * ```
   */
  public async getBalance(): Promise<Balance[]> {
    return this.request<Balance[]>({ method: "GET", url: "/getBalance" });
  }

  /**
   * Returns exchange rates of supported currencies (`GET /getExchangeRates`).
   *
   * @example
   * ```ts
   * const rates = await client.getExchangeRates();
   * console.log(rates[0]);
   * ```
   */
  public async getExchangeRates(): Promise<ExchangeRate[]> {
    return this.request<ExchangeRate[]>({ method: "GET", url: "/getExchangeRates" });
  }

  /**
   * Returns a list of supported fiat and crypto currencies (`GET /getCurrencies`).
   *
   * @example
   * ```ts
   * const currencies = await client.getCurrencies();
   * console.log(currencies.map((c) => c.code));
   * ```
   */
  public async getCurrencies(): Promise<Currency[]> {
    return this.request<Currency[]>({ method: "GET", url: "/getCurrencies" });
  }

  /**
   * Returns application statistics (`POST /getStats`).
   *
   * @example
   * ```ts
   * const stats = await client.getStats();
   * console.log(stats.volume, stats.paid_invoice_count);
   * ```
   */
  public async getStats(params?: GetStatsParams): Promise<AppStats> {
    return this.request<AppStats>({
      method: "POST",
      url: "/getStats",
      data: params ?? {},
    });
  }
}

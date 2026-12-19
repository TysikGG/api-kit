import crypto from "crypto";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { createXRocketPayError, XRocketPayError } from "./errors.js";
import type {
  CreateInvoiceParams,
  CreateInvoicePaymentAddressParams,
  CreateMassPayoutsParams,
  CreateMultiChequeParams,
  CreatePayoutParams,
  CreatePersonalChequeParams,
  CreateWithdrawalLinkParams,
  CreateWithdrawalParams,
  GetCurrenciesParams,
  GetRatesParams,
  InvoiceIdentifier,
  SwapRequestParams,
  VerifyWebhookOptions,
  XRocketPayOptions,
  XRocketPayload,
} from "./types.js";

const MAINNET_BASE_URL = "https://pay.api.xrocket.exchange";
const TESTNET_BASE_URL = "https://pay.api.testnet.xrocket.exchange";
const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_TOLERANCE_MS = 5 * 60 * 1000;

/**
 * Verifies an incoming xRocket Pay v1 webhook signature.
 *
 * Computes `HMAC_SHA256(webhookSecret, "${timestamp}.${rawBody}")` in hex and validates
 * `Signature-Version === "v1"` plus replay window tolerance.
 *
 * @example
 * ```ts
 * import { verifyWebhookSignature } from "xrocket-pay";
 *
 * const ok = verifyWebhookSignature(
 *   process.env.XROCKET_WEBHOOK_SECRET!,
 *   rawBody,
 *   req.headers
 * );
 * ```
 */
export function verifyWebhookSignature(
  webhookSecret: string,
  rawBody: string | Buffer,
  headers: Record<string, string | string[] | undefined>,
  options?: VerifyWebhookOptions
): boolean {
  if (!webhookSecret) {
    return false;
  }

  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(headers)) {
    normalized[k.toLowerCase()] = typeof v === "string" ? v : undefined;
  }

  const signature = normalized["signature"];
  const version = normalized["signature-version"];
  const timestamp = normalized["signature-timestamp"];

  if (!signature || version !== "v1" || !timestamp) {
    return false;
  }

  const tsMs = Number(timestamp);
  if (!Number.isFinite(tsMs)) {
    return false;
  }

  const tolerance = options?.toleranceMs ?? DEFAULT_TOLERANCE_MS;
  const now = options?.nowMs ?? Date.now();
  if (Math.abs(now - tsMs) > tolerance) {
    return false;
  }

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : rawBody;
  const signedString = `${timestamp}.${bodyStr}`;
  const expected = crypto.createHmac("sha256", webhookSecret).update(signedString).digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Client for the xRocket Pay API v1 (`https://docs.xrocket.exchange/api/pay/pay-api-overview`).
 *
 * @example
 * ```ts
 * import { XRocketPay } from "xrocket-pay";
 *
 * const client = new XRocketPay({ token: process.env.XROCKET_PAY_TOKEN });
 * const currencies = await client.getCurrencies();
 * console.log(currencies);
 * ```
 */
export class XRocketPay {
  private readonly http: AxiosInstance;

  constructor(options: XRocketPayOptions = {}) {
    const defaultBase = options.testnet ? TESTNET_BASE_URL : MAINNET_BASE_URL;
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    if (options.token && options.token.trim()) {
      headers.Authorization = `Bearer ${options.token.trim()}`;
    }

    this.http = axios.create({
      baseURL: (options.baseUrl ?? defaultBase).replace(/\/+$/, ""),
      timeout: options.timeout ?? DEFAULT_TIMEOUT,
      headers,
    });
  }

  private async request<T = XRocketPayload>(config: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.http.request<T>(config);
      return response.data;
    } catch (err) {
      if (err instanceof XRocketPayError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError;
        throw createXRocketPayError(
          axiosErr.response?.status,
          axiosErr.response?.data,
          axiosErr.message || "xRocket Pay API request failed"
        );
      }
      throw err;
    }
  }

  /**
   * Health check (`GET /health`). Public endpoint.
   *
   * @example
   * ```ts
   * const status = await client.health();
   * console.log(status);
   * ```
   */
  public async health(): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/health" });
  }

  /**
   * Get information about your application (`GET /api/v1/app-info`).
   *
   * @example
   * ```ts
   * const info = await client.getAppInfo();
   * console.log(info);
   * ```
   */
  public async getAppInfo(): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/app-info" });
  }

  /**
   * Get balances of your application (`GET /api/v1/balances`).
   *
   * @example
   * ```ts
   * const balances = await client.getBalances();
   * console.log(balances);
   * ```
   */
  public async getBalances(): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/balances" });
  }

  /**
   * Get available currencies (`GET /api/v1/currencies`). Public endpoint.
   *
   * @example
   * ```ts
   * const currencies = await client.getCurrencies({ kind: "crypto" });
   * console.log(currencies);
   * ```
   */
  public async getCurrencies(params?: GetCurrenciesParams): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/currencies", params });
  }

  /**
   * Get currency exchange rates (`GET /api/v1/rates`). Public endpoint (optional auth).
   *
   * @example
   * ```ts
   * const rates = await client.getRates({ base: "USD", assets: "TON,USDT" });
   * console.log(rates);
   * ```
   */
  public async getRates(params?: GetRatesParams): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/rates", params });
  }

  // ---- Invoices ----

  /**
   * Create an invoice (`POST /api/v1/invoices`).
   *
   * @example
   * ```ts
   * const invoice = await client.createInvoice({
   *   priceAmount: "10.00",
   *   priceCurrency: "USDT",
   *   payoutCurrency: "USDT",
   *   description: "Order #42",
   * });
   * ```
   */
  public async createInvoice(body: CreateInvoiceParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/invoices", data: body });
  }

  /**
   * Get list of invoices (`GET /api/v1/invoices`).
   *
   * @example
   * ```ts
   * const invoices = await client.getInvoices({ limit: 20 });
   * ```
   */
  public async getInvoices(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/invoices", params });
  }

  /**
   * Get invoice info (`GET /api/v1/invoice`).
   *
   * @example
   * ```ts
   * const invoice = await client.getInvoice({ invoiceId: "inv_123" });
   * ```
   */
  public async getInvoice(params: InvoiceIdentifier): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/invoice", params });
  }

  /**
   * Delete an invoice (`DELETE /api/v1/invoice`).
   *
   * @example
   * ```ts
   * await client.deleteInvoice({ invoiceId: "inv_123" });
   * ```
   */
  public async deleteInvoice(params: InvoiceIdentifier): Promise<XRocketPayload> {
    return this.request({ method: "DELETE", url: "/api/v1/invoice", params });
  }

  /**
   * Get invoice payments (`GET /api/v1/invoice/payments`).
   *
   * @example
   * ```ts
   * const payments = await client.getInvoicePayments({ invoiceId: "inv_123" });
   * ```
   */
  public async getInvoicePayments(params: InvoiceIdentifier): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/invoice/payments", params });
  }

  /**
   * Create a payment address for an invoice (`POST /api/v1/invoices/payments/address`).
   *
   * @example
   * ```ts
   * const addr = await client.createInvoicePaymentAddress(
   *   { invoiceId: "inv_123" },
   *   { payNetwork: "TON" }
   * );
   * ```
   */
  public async createInvoicePaymentAddress(
    params: InvoiceIdentifier,
    body: CreateInvoicePaymentAddressParams
  ): Promise<XRocketPayload> {
    return this.request({
      method: "POST",
      url: "/api/v1/invoices/payments/address",
      params,
      data: body,
    });
  }

  // ---- Personal Cheques ----

  /**
   * Create a personal cheque (`POST /api/v1/personal-cheques`).
   *
   * @example
   * ```ts
   * const cheque = await client.createPersonalCheque({ asset: "USDT", amount: "5.00" });
   * ```
   */
  public async createPersonalCheque(body: CreatePersonalChequeParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/personal-cheques", data: body });
  }

  /**
   * Get list of personal cheques (`GET /api/v1/personal-cheques`).
   *
   * @example
   * ```ts
   * const cheques = await client.getPersonalCheques();
   * ```
   */
  public async getPersonalCheques(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/personal-cheques", params });
  }

  /**
   * Get personal cheque info (`GET /api/v1/personal-cheque`).
   *
   * @example
   * ```ts
   * const cheque = await client.getPersonalCheque({ id: "chq_123" });
   * ```
   */
  public async getPersonalCheque(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/personal-cheque", params });
  }

  /**
   * Update a personal cheque (`PUT /api/v1/personal-cheques`).
   *
   * @example
   * ```ts
   * await client.updatePersonalCheque({ id: "chq_123", description: "Updated" });
   * ```
   */
  public async updatePersonalCheque(body: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "PUT", url: "/api/v1/personal-cheques", data: body });
  }

  /**
   * Delete/cancel a personal cheque (`DELETE /api/v1/personal-cheques`).
   *
   * @example
   * ```ts
   * await client.deletePersonalCheque({ id: "chq_123" });
   * ```
   */
  public async deletePersonalCheque(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "DELETE", url: "/api/v1/personal-cheques", params });
  }

  // ---- Multi-Cheques ----

  /**
   * Create a multi-cheque (`POST /api/v1/multi-cheques`).
   *
   * @example
   * ```ts
   * const cheque = await client.createMultiCheque({
   *   asset: "USDT",
   *   amountPerUser: "1.00",
   *   users: 10,
   * });
   * ```
   */
  public async createMultiCheque(body: CreateMultiChequeParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/multi-cheques", data: body });
  }

  /**
   * Get list of multi-cheques (`GET /api/v1/multi-cheques`).
   *
   * @example
   * ```ts
   * const cheques = await client.getMultiCheques();
   * ```
   */
  public async getMultiCheques(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/multi-cheques", params });
  }

  /**
   * Get multi-cheque info (`GET /api/v1/multi-cheque`).
   *
   * @example
   * ```ts
   * const cheque = await client.getMultiCheque({ id: "mchq_123" });
   * ```
   */
  public async getMultiCheque(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/multi-cheque", params });
  }

  /**
   * Update a multi-cheque (`PUT /api/v1/multi-cheques`).
   *
   * @example
   * ```ts
   * await client.updateMultiCheque({ id: "mchq_123", description: "Updated" });
   * ```
   */
  public async updateMultiCheque(body: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "PUT", url: "/api/v1/multi-cheques", data: body });
  }

  /**
   * Delete/cancel a multi-cheque (`DELETE /api/v1/multi-cheques`).
   *
   * @example
   * ```ts
   * await client.deleteMultiCheque({ id: "mchq_123" });
   * ```
   */
  public async deleteMultiCheque(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "DELETE", url: "/api/v1/multi-cheques", params });
  }

  // ---- Payouts ----

  /**
   * Create a payout to a user (`POST /api/v1/payouts`).
   *
   * @example
   * ```ts
   * const payout = await client.createPayout({
   *   target: "87209764",
   *   targetType: "telegram_user_id",
   *   asset: "USDT",
   *   amount: "1.23",
   *   clientPayoutId: "payout-001",
   * });
   * ```
   */
  public async createPayout(body: CreatePayoutParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/payouts", data: body });
  }

  /**
   * Get payouts list (`GET /api/v1/payouts`).
   *
   * @example
   * ```ts
   * const payouts = await client.getPayouts();
   * ```
   */
  public async getPayouts(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/payouts", params });
  }

  /**
   * Get payout info (`GET /api/v1/payout`).
   *
   * @example
   * ```ts
   * const payout = await client.getPayout({ clientPayoutId: "payout-001" });
   * ```
   */
  public async getPayout(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/payout", params });
  }

  /**
   * Create mass payouts (`POST /api/v1/mass-payouts`).
   *
   * @example
   * ```ts
   * const res = await client.createMassPayouts({
   *   asset: "USDT",
   *   payouts: [{ target: "87209764", amount: "1.00" }],
   * });
   * ```
   */
  public async createMassPayouts(body: CreateMassPayoutsParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/mass-payouts", data: body });
  }

  // ---- Withdrawals ----

  /**
   * Withdraw funds to an external wallet (`POST /api/v1/withdrawals`).
   *
   * @example
   * ```ts
   * const wd = await client.createWithdrawal({
   *   network: "TON",
   *   address: "EQB1cmpxb3R-YLA3HLDV01Rx6OHpMQA_7MOglhqL2CwJx_dz",
   *   asset: "USDT",
   *   amount: "5.00",
   * });
   * ```
   */
  public async createWithdrawal(body: CreateWithdrawalParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/withdrawals", data: body });
  }

  /**
   * Get application withdrawals (`GET /api/v1/withdrawals`).
   *
   * @example
   * ```ts
   * const list = await client.getWithdrawals();
   * ```
   */
  public async getWithdrawals(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/withdrawals", params });
  }

  /**
   * Get withdrawal info (`GET /api/v1/withdrawal`).
   *
   * @example
   * ```ts
   * const wd = await client.getWithdrawal({ id: "wd_123" });
   * ```
   */
  public async getWithdrawal(params: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/withdrawal", params });
  }

  /**
   * Get withdrawal quotas (`GET /api/v1/withdrawal-quotas`).
   *
   * @example
   * ```ts
   * const quotas = await client.getWithdrawalQuotas();
   * ```
   */
  public async getWithdrawalQuotas(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/withdrawal-quotas", params });
  }

  /**
   * Create a withdrawal link (`POST /api/v1/withdrawal-link`).
   *
   * @example
   * ```ts
   * const link = await client.createWithdrawalLink({
   *   network: "TON",
   *   address: "EQB1cmpxb3R-YLA3HLDV01Rx6OHpMQA_7MOglhqL2CwJx_dz",
   *   asset: "USDT",
   *   amount: "5.00",
   * });
   * ```
   */
  public async createWithdrawalLink(body: CreateWithdrawalLinkParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/withdrawal-link", data: body });
  }

  // ---- Swaps ----

  /**
   * Create a swap (`POST /api/v1/swap`).
   *
   * @example
   * ```ts
   * const swap = await client.createSwap({
   *   fromAsset: "USDT",
   *   toAsset: "TON",
   *   amount: "10.00",
   * });
   * ```
   */
  public async createSwap(body: SwapRequestParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/swap", data: body });
  }

  /**
   * Estimate a swap without executing it (`POST /api/v1/swap/estimate`).
   *
   * @example
   * ```ts
   * const est = await client.estimateSwap({
   *   fromAsset: "USDT",
   *   toAsset: "TON",
   *   amount: "10.00",
   * });
   * ```
   */
  public async estimateSwap(body: SwapRequestParams): Promise<XRocketPayload> {
    return this.request({ method: "POST", url: "/api/v1/swap/estimate", data: body });
  }

  /**
   * Get list of swaps (`GET /api/v1/swaps`).
   *
   * @example
   * ```ts
   * const swaps = await client.getSwaps();
   * ```
   */
  public async getSwaps(params?: XRocketPayload): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/swaps", params });
  }

  /**
   * Get swap info by ID (`GET /api/v1/swap/{id}`).
   *
   * @example
   * ```ts
   * const swap = await client.getSwap("swap_123");
   * ```
   */
  public async getSwap(id: string): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: `/api/v1/swap/${encodeURIComponent(id)}` });
  }

  /**
   * Get available input assets for swaps (`GET /api/v1/swap/assets-in`).
   *
   * @example
   * ```ts
   * const assets = await client.getSwapAssetsIn({ assetOut: "TON" });
   * ```
   */
  public async getSwapAssetsIn(params?: { assetOut?: string }): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/swap/assets-in", params });
  }

  /**
   * Get available output assets for swaps (`GET /api/v1/swap/assets-out`).
   *
   * @example
   * ```ts
   * const assets = await client.getSwapAssetsOut({ assetIn: "USDT" });
   * ```
   */
  public async getSwapAssetsOut(params?: { assetIn?: string }): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/swap/assets-out", params });
  }

  /**
   * Get swap route params and min/max limits (`GET /api/v1/swap/params`).
   *
   * @example
   * ```ts
   * const params = await client.getSwapParams({ assetIn: "USDT", assetOut: "TON" });
   * ```
   */
  public async getSwapParams(params: {
    assetIn: string;
    assetOut: string;
  }): Promise<XRocketPayload> {
    return this.request({ method: "GET", url: "/api/v1/swap/params", params });
  }
}

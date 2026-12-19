import crypto from "crypto";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { createLztMarketError, LztMarketError } from "./errors.js";
import type {
  BalancesResponse,
  CreateInvoiceParams,
  CurrenciesResponse,
  GetInvoiceParams,
  InvoiceResponse,
  ListInvoicesParams,
  ListInvoicesResponse,
  LztMarketOptions,
} from "./types.js";

const DEFAULT_BASE_URL = "https://api.lzt.market";
const DEFAULT_TIMEOUT = 30_000;

/**
 * Verifies the `x-secret-key` header of an incoming Lolzteam Market invoice webhook
 * against your merchant token using a constant-time comparison.
 *
 * @example
 * ```ts
 * import { verifyWebhookSecret } from "lzt-market";
 *
 * const isValid = verifyWebhookSecret(req.headers["x-secret-key"], process.env.MERCHANT_TOKEN!);
 * if (!isValid) {
 *   return res.status(401).send("Invalid secret");
 * }
 * ```
 */
export function verifyWebhookSecret(
  headerValue: string | string[] | undefined,
  merchantToken: string
): boolean {
  if (typeof headerValue !== "string" || !headerValue || !merchantToken) {
    return false;
  }
  const a = Buffer.from(headerValue, "utf8");
  const b = Buffer.from(merchantToken, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Client for the Lolzteam Market Invoice API (`https://api.lzt.market`).
 *
 * @example
 * ```ts
 * import { LztMarket } from "lzt-market";
 *
 * const client = new LztMarket({ token: process.env.LZT_MARKET_TOKEN! });
 * const currencies = await client.getCurrencies();
 * console.log(currencies.visitorCurrency);
 * ```
 */
export class LztMarket {
  private readonly http: AxiosInstance;
  private readonly locale?: string;

  constructor(options: LztMarketOptions) {
    if (!options.token || !options.token.trim()) {
      throw new Error("token is required");
    }

    this.locale = options.locale;
    this.http = axios.create({
      baseURL: (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, ""),
      timeout: options.timeout ?? DEFAULT_TIMEOUT,
      headers: {
        Authorization: `Bearer ${options.token.trim()}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
  }

  private async request<T>(config: AxiosRequestConfig): Promise<T> {
    try {
      const params: Record<string, unknown> = { ...(config.params ?? {}) };
      if (this.locale && params.locale === undefined) {
        params.locale = this.locale;
      }

      const response = await this.http.request<T>({
        ...config,
        params: Object.keys(params).length > 0 ? params : undefined,
      });

      const data = response.data;
      if (
        data &&
        typeof data === "object" &&
        "errors" in (data as Record<string, unknown>) &&
        Array.isArray((data as Record<string, unknown>).errors) &&
        ((data as Record<string, unknown>).errors as unknown[]).length > 0
      ) {
        const resetHeader = response.headers?.["x-ratelimit-reset"] as
          | string
          | number
          | undefined;
        throw createLztMarketError(response.status, data, "Lolzteam Market API error", resetHeader);
      }

      return data;
    } catch (err) {
      if (err instanceof LztMarketError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError;
        const status = axiosErr.response?.status;
        const data = axiosErr.response?.data;
        const resetHeader = axiosErr.response?.headers?.["x-ratelimit-reset"] as
          | string
          | number
          | undefined;
        throw createLztMarketError(
          status,
          data,
          axiosErr.message || "Lolzteam Market API request failed",
          resetHeader
        );
      }
      throw err;
    }
  }

  /**
   * Creates a new merchant invoice (`POST /invoice`).
   * Requires the `invoice` scope.
   *
   * @example
   * ```ts
   * const { invoice } = await client.createInvoice({
   *   currency: "rub",
   *   amount: 500,
   *   payment_id: "order-12345",
   *   comment: "Order #12345",
   *   url_success: "https://example.com/success",
   *   url_callback: "https://example.com/webhook",
   *   merchant_id: 123,
   * });
   * console.log(invoice.url);
   * ```
   */
  public async createInvoice(params: CreateInvoiceParams): Promise<InvoiceResponse> {
    return this.request<InvoiceResponse>({
      method: "POST",
      url: "/invoice",
      data: params,
    });
  }

  /**
   * Retrieves a single invoice by `invoice_id` or `payment_id` (`GET /invoice`).
   * Requires the `invoice` scope.
   *
   * @example
   * ```ts
   * const { invoice } = await client.getInvoice({ invoice_id: 12345 });
   * console.log(invoice.status);
   * ```
   */
  public async getInvoice(params: GetInvoiceParams): Promise<InvoiceResponse> {
    if (params.invoice_id === undefined && params.payment_id === undefined) {
      throw new Error("Either invoice_id or payment_id must be provided");
    }
    return this.request<InvoiceResponse>({
      method: "GET",
      url: "/invoice",
      params,
    });
  }

  /**
   * Lists invoices with optional filters (`GET /invoice/list`).
   * Requires the `invoice` scope.
   *
   * @example
   * ```ts
   * const result = await client.listInvoices({ status: "paid", page: 1 });
   * console.log(result.count, result.invoices);
   * ```
   */
  public async listInvoices(params?: ListInvoicesParams): Promise<ListInvoicesResponse> {
    return this.request<ListInvoicesResponse>({
      method: "GET",
      url: "/invoice/list",
      params,
    });
  }

  /**
   * Refunds a paid invoice (`POST /invoice/refund`).
   * Requires the `invoice` scope.
   *
   * @example
   * ```ts
   * const { invoice } = await client.refundInvoice(12345);
   * console.log(invoice.status);
   * ```
   */
  public async refundInvoice(invoiceId: number): Promise<InvoiceResponse> {
    return this.request<InvoiceResponse>({
      method: "POST",
      url: "/invoice/refund",
      data: { invoice_id: invoiceId },
    });
  }

  /**
   * Returns the list of balances available for exchange (`GET /balance/exchange`).
   *
   * @example
   * ```ts
   * const balances = await client.getBalances();
   * console.log(balances.from.balance);
   * ```
   */
  public async getBalances(): Promise<BalancesResponse> {
    return this.request<BalancesResponse>({
      method: "GET",
      url: "/balance/exchange",
    });
  }

  /**
   * Returns the currency list and exchange rates (`GET /currency`).
   *
   * @example
   * ```ts
   * const currencies = await client.getCurrencies();
   * console.log(currencies.currencies.USD);
   * ```
   */
  public async getCurrencies(): Promise<CurrenciesResponse> {
    return this.request<CurrenciesResponse>({
      method: "GET",
      url: "/currency",
    });
  }
}

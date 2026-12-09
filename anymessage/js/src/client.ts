import axios, { type AxiosError, type AxiosInstance } from "axios";
import {
  AnyMessageAuthError,
  AnyMessageError,
  AnyMessageValidationError,
  createAnyMessageError,
} from "./errors.js";
import type {
  AnyMessageClientOptions,
  EmailMessage,
  EmailOrder,
  GetLongliveLastMessagesParams,
  GetLongliveMessagesParams,
  GetMessageParams,
  LongliveDomainQuantity,
  LongliveHistoryItem,
  LongliveHistoryParams,
  LongliveLastMessage,
  LongliveMessageItem,
  LongliveOrderResponse,
  OrderEmailParams,
  OrderLongliveEmailParams,
  RatioItem,
  ReorderEmailParams,
  StatusResponse,
} from "./types.js";

/** Default base URL for the AnyMessage API. */
export const DEFAULT_BASE_URL = "https://api.anymessage.shop";

/**
 * TypeScript client for the AnyMessage email activation API.
 *
 * Supports both short-term email activations and long-term IMAP mailboxes.
 *
 * @example
 * ```typescript
 * import { AnyMessage } from "anymessage";
 *
 * const client = new AnyMessage({ token: "your-api-token" });
 * const balance = await client.getBalance();
 * console.log(`Balance: ${balance}`);
 * ```
 */
export class AnyMessage {
  private readonly token: string;
  private readonly http: AxiosInstance;

  /**
   * Creates a new AnyMessage API client.
   *
   * @param options - API token string or configuration object.
   *
   * @example
   * ```typescript
   * const client = new AnyMessage("your-api-token");
   * // or
   * const client = new AnyMessage({ token: "your-api-token", timeoutMs: 15000 });
   * ```
   */
  constructor(options?: string | AnyMessageClientOptions) {
    const config = typeof options === "string" ? { token: options } : options || {};
    const token = (
      config.token ||
      process.env.ANYMESSAGE_TOKEN ||
      process.env.ANYMESSAGE_API_TOKEN ||
      ""
    ).trim();

    if (!token) {
      throw new AnyMessageAuthError("API token is required");
    }

    this.token = token;
    const baseURL = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");

    this.http =
      config.axios ??
      axios.create({
        baseURL,
        timeout: config.timeoutMs ?? 30000,
        headers: {
          "User-Agent": config.userAgent || "anymessage/0.1.0",
          Accept: "application/json, text/html",
        },
      });
  }

  /**
   * Internal GET request dispatcher with AnyMessage status/error handling.
   */
  private async get<T>(
    path: string,
    params: Record<string, string | number | undefined> = {},
    options?: { allowRawString?: boolean }
  ): Promise<T> {
    const query: Record<string, string | number> = { token: this.token };
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined) {
        query[key] = val;
      }
    }

    try {
      const response = await this.http.get<unknown>(path, { params: query });
      const data = response.data;

      if (typeof data === "string") {
        const trimmed = data.trim();
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
          try {
            const parsed = JSON.parse(trimmed) as unknown;
            return this.unwrapResponse<T>(parsed, response.status);
          } catch {
            // Fall through if not valid JSON
          }
        }
        if (options?.allowRawString) {
          return data as T;
        }
        throw new AnyMessageError("Unexpected string response from AnyMessage API", {
          statusCode: response.status,
          responseBody: data,
        });
      }

      return this.unwrapResponse<T>(data, response.status);
    } catch (err: unknown) {
      if (err instanceof AnyMessageError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError<unknown>;
        if (axiosErr.response) {
          throw createAnyMessageError(
            axiosErr.response.data,
            axiosErr.response.status,
            axiosErr.message
          );
        }
        throw new AnyMessageError(axiosErr.message);
      }
      throw new AnyMessageError(err instanceof Error ? err.message : String(err));
    }
  }

  private unwrapResponse<T>(data: unknown, statusCode?: number): T {
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const obj = data as Record<string, unknown>;
      if (obj.status === "error") {
        throw createAnyMessageError(data, statusCode);
      }
    }
    return data as T;
  }

  // ==========================================================================
  // Short-term emails & account
  // ==========================================================================

  /**
   * Retrieves the current account balance.
   *
   * @returns Account balance as a number.
   *
   * @example
   * ```typescript
   * const balance = await client.getBalance();
   * console.log(`Balance: ${balance}`);
   * ```
   */
  async getBalance(): Promise<number> {
    const res = await this.get<{ status: "success"; balance: string | number }>("/user/balance");
    const balance = Number(res.balance);
    if (Number.isNaN(balance)) {
      throw new AnyMessageError("Invalid balance value in response", { responseBody: res });
    }
    return balance;
  }

  /**
   * Retrieves available short-term email domains and quantities for a target site.
   *
   * @param site - Target site domain (e.g. `"instagram.com"`).
   * @returns Mapping of email domains to availability/pricing details.
   *
   * @example
   * ```typescript
   * const quantities = await client.getEmailQuantity("instagram.com");
   * console.log(quantities);
   * ```
   */
  async getEmailQuantity(site: string): Promise<Record<string, unknown>> {
    const res = await this.get<{ status: "success"; data: Record<string, unknown> }>(
      "/email/quantity",
      { site }
    );
    return res.data;
  }

  /**
   * Orders a short-term email address for a target site.
   *
   * @param params - Site, domain(s), and optional message filters.
   * @returns Ordered activation ID and email address.
   *
   * @example
   * ```typescript
   * const order = await client.orderEmail({
   *   site: "instagram.com",
   *   domain: ["mailcom", "gmx", "hotmail"],
   * });
   * console.log(order.id, order.email);
   * ```
   */
  async orderEmail(params: OrderEmailParams): Promise<EmailOrder> {
    const domain = Array.isArray(params.domain) ? params.domain.join(",") : params.domain;
    return this.get<EmailOrder>("/email/order", {
      site: params.site,
      domain,
      regex: params.regex,
      subject: params.subject,
    });
  }

  /**
   * Retrieves an incoming message for a short-term email activation.
   *
   * Throws {@link AnyMessageWaitMessageError} if the email has not arrived yet.
   *
   * @param params - Activation ID and optional `preview` flag.
   * @returns JSON {@link EmailMessage} by default, or raw HTML string when `preview` is `true` / `1`.
   *
   * @example
   * ```typescript
   * const msg = await client.getMessage({ id: "1001" });
   * console.log(msg);
   * ```
   */
  async getMessage(params: GetMessageParams & { preview: true | 1 }): Promise<string>;
  async getMessage(params: GetMessageParams & { preview?: false }): Promise<EmailMessage>;
  async getMessage(params: GetMessageParams): Promise<EmailMessage | string>;
  async getMessage(params: GetMessageParams): Promise<EmailMessage | string> {
    const preview = params.preview ? 1 : undefined;
    return this.get<EmailMessage | string>(
      "/email/getmessage",
      {
        id: params.id,
        preview,
      },
      { allowRawString: Boolean(preview) }
    );
  }

  /**
   * Reorders a previously used short-term email address by activation ID or by email + site.
   *
   * @param params - Activation `id`, or `email` and `site`.
   * @returns New activation ID and email address.
   *
   * @example
   * ```typescript
   * const order = await client.reorderEmail({ id: "1001" });
   * console.log(order.id, order.email);
   * ```
   */
  async reorderEmail(params: ReorderEmailParams): Promise<EmailOrder> {
    if ("id" in params && params.id !== undefined) {
      return this.get<EmailOrder>("/email/reorder", { id: params.id });
    }
    if ("email" in params && params.email && "site" in params && params.site) {
      return this.get<EmailOrder>("/email/reorder", {
        email: params.email,
        site: params.site,
      });
    }
    throw new AnyMessageValidationError("Either id or both email and site must be provided");
  }

  /**
   * Cancels an active short-term email activation.
   *
   * @param id - Activation ID to cancel.
   * @returns Cancellation status response.
   *
   * @example
   * ```typescript
   * const res = await client.cancelEmail("1001");
   * console.log(res.value); // "activation canceled"
   * ```
   */
  async cancelEmail(id: string | number): Promise<StatusResponse> {
    return this.get<StatusResponse>("/email/cancel", { id });
  }

  /**
   * Retrieves activation rate statistics per `(site, domain)` pair.
   *
   * @param full - When `true`, includes all entries instead of only values `>= 0.5`.
   * @returns List of activation rate statistics.
   *
   * @example
   * ```typescript
   * const ratios = await client.getRatio(true);
   * console.log(ratios);
   * ```
   */
  async getRatio(full = false): Promise<RatioItem[]> {
    const res = await this.get<{ status: "success"; data: RatioItem[] }>(
      "/user/getratio",
      full ? { full: "" } : {}
    );
    return res.data;
  }

  /**
   * Enables automatic blocking of `(site, domain)` pairs when the cancel ratio reaches 0.6 or higher.
   *
   * @returns Status response.
   *
   * @example
   * ```typescript
   * await client.enableBlockRatio();
   * ```
   */
  async enableBlockRatio(): Promise<StatusResponse> {
    return this.get<StatusResponse>("/user/enableBlockRatio");
  }

  /**
   * Disables automatic blocking by activation rate.
   *
   * @returns Status response.
   *
   * @example
   * ```typescript
   * await client.disableBlockRatio();
   * ```
   */
  async disableBlockRatio(): Promise<StatusResponse> {
    return this.get<StatusResponse>("/user/disableBlockRatio");
  }

  // ==========================================================================
  // Long-term emails (longlive-email)
  // ==========================================================================

  /**
   * Retrieves available domains, stock counts, and prices for long-term emails.
   *
   * @param site - Target site domain (e.g. `"instagram.com"`).
   * @returns Map of mail domain to `{ count, price }`.
   *
   * @example
   * ```typescript
   * const stock = await client.getLongliveQuantity("instagram.com");
   * console.log(stock["hotmail.com"]);
   * ```
   */
  async getLongliveQuantity(site: string): Promise<Record<string, LongliveDomainQuantity>> {
    const res = await this.get<{
      status: "success";
      data: Record<string, LongliveDomainQuantity>;
    }>("/longlive-email/quantity", { site });
    return res.data;
  }

  /**
   * Purchases one or more long-term emails (up to 1000 per request).
   *
   * @param params - Target site, mailbox domain, and optional `count`.
   * @returns Purchased mailboxes with IMAP credentials and total price.
   *
   * @example
   * ```typescript
   * const order = await client.orderLongliveEmail({
   *   site: "instagram.com",
   *   domain: "hotmail.com",
   *   count: 5,
   * });
   * console.log(order.emails);
   * ```
   */
  async orderLongliveEmail(params: OrderLongliveEmailParams): Promise<LongliveOrderResponse> {
    return this.get<LongliveOrderResponse>("/longlive-email/order", {
      site: params.site,
      domain: params.domain,
      count: params.count,
    });
  }

  /**
   * Retrieves order history for long-term email activations.
   *
   * @param params - Optional pagination parameters (`offset` and `limit`).
   * @returns Map of activation ID to history item list.
   *
   * @example
   * ```typescript
   * const history = await client.getLongliveHistory({ offset: 0, limit: 10 });
   * console.log(history);
   * ```
   */
  async getLongliveHistory(
    params: LongliveHistoryParams = {}
  ): Promise<Record<string, LongliveHistoryItem[]>> {
    const res = await this.get<{
      status: "success";
      data: Record<string, LongliveHistoryItem[]>;
    }>("/longlive-email/history", {
      offset: params.offset,
      limit: params.limit,
    });
    return res.data;
  }

  /**
   * Retrieves messages received in the last 40 minutes for a long-term email activation.
   *
   * @param params - Activation ID and optional subject filter.
   * @returns List of recent messages.
   *
   * @example
   * ```typescript
   * const messages = await client.getLongliveLastMessages({ id: 124 });
   * console.log(messages);
   * ```
   */
  async getLongliveLastMessages(
    params: GetLongliveLastMessagesParams
  ): Promise<LongliveLastMessage[]> {
    const res = await this.get<{ status: "success"; data: LongliveLastMessage[] }>(
      "/longlive-email/getlastmessages",
      {
        id: params.id,
        subject: params.subject,
      }
    );
    return res.data;
  }

  /**
   * Retrieves all messages for a long-term email activation, optionally filtered by start time or subject.
   *
   * @param params - Activation ID and optional `createdAt` / `subject` filters.
   * @returns List of message/activation entries.
   *
   * @example
   * ```typescript
   * const messages = await client.getLongliveMessages({ id: 124 });
   * console.log(messages);
   * ```
   */
  async getLongliveMessages(params: GetLongliveMessagesParams): Promise<LongliveMessageItem[]> {
    const res = await this.get<{ status: "success"; data: LongliveMessageItem[] }>(
      "/longlive-email/getmessages",
      {
        id: params.id,
        created_at: params.createdAt,
        subject: params.subject,
      }
    );
    return res.data;
  }

  /**
   * Searches for a previously purchased long-term email by address.
   *
   * @param email - Email address to look up (e.g. `"example@outlook.com"`).
   * @returns Matching long-term email entries, or an empty array if not found.
   *
   * @example
   * ```typescript
   * const found = await client.findLongliveEmail("example@outlook.com");
   * console.log(found);
   * ```
   */
  async findLongliveEmail(email: string): Promise<LongliveMessageItem[]> {
    const res = await this.get<
      LongliveMessageItem[] | { status: "success"; data: LongliveMessageItem[] }
    >("/longlive-email/findemail", { email });
    if (Array.isArray(res)) {
      return res;
    }
    return res.data ?? [];
  }
}

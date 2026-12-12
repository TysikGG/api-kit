import axios, { AxiosError, AxiosInstance } from "axios";
import { createQ2IPError, Q2IPError } from "./errors.js";
import {
  CatalogIpsParams,
  CatalogOptionsParams,
  CatalogSearchParams,
  CheckProxiesParams,
  CreatePortsParams,
  ExportPortsParams,
  ExportProxiesParams,
  GatesStatusResponse,
  GetProxiesParams,
  ListPortsParams,
  ManagePortGroupsParams,
  OptimalGenerateParams,
  OptimalPlacesParams,
  PortsIdsParams,
  PublicCountriesResponse,
  Q2IPClientOptions,
  Q2IPResponse,
  RegularBuyParams,
  RegularGenerateParams,
  RegularLocationsParams,
  ShopBuyParams,
  ShopBuyResponse,
  ShopQuoteParams,
  SubCreateParams,
  SubDeleteParams,
  SubExportParams,
  SubGenerateParams,
  SubListParams,
  SubPasswordParams,
  SubPurgeParams,
  SubStatsParams,
  SubTopupParams,
  SubUpdateParams,
  SubUsageParams,
  TopupParams,
  TrafficGenerateParams,
  TrafficPasswordParams,
  TrafficUsageParams,
  UpdatePortsParams,
} from "./types.js";

const DEFAULT_BASE_URL = "https://q2ip.com";

/**
 * Client for the q2ip.com Proxy & Reseller API (`https://q2ip.com/api-docs/all`).
 */
export class Q2IP {
  private readonly apiKey?: string;
  private readonly http: AxiosInstance;

  /**
   * Creates an instance of the Q2IP client.
   *
   * @param options - Configuration options for the client.
   *
   * @example
   * ```typescript
   * import { Q2IP } from "q2ip";
   *
   * const client = new Q2IP({ apiKey: "Q2-..." });
   * const countries = await client.getPublicCountries();
   * console.log(countries.total);
   * ```
   */
  constructor(options: Q2IPClientOptions = {}) {
    this.apiKey = options.apiKey || process.env.Q2IP_API_KEY;
    const baseURL = (options.baseURL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const timeout = options.timeoutMs ?? 120000;
    const userAgent = options.userAgent || "q2ip/0.1.0";

    const headers: Record<string, string> = {
      "User-Agent": userAgent,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    if (options.acceptLanguage) {
      headers["Accept-Language"] = options.acceptLanguage;
    }

    this.http = axios.create({
      baseURL,
      timeout,
      headers,
    });
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    options?: {
      params?: Record<string, unknown>;
      data?: unknown;
      auth?: boolean;
      responseType?: "json" | "text";
    }
  ): Promise<T> {
    const auth = options?.auth ?? true;
    const headers: Record<string, string> = {};
    if (auth) {
      if (!this.apiKey) {
        throw new Q2IPError(
          "API key is required. Pass apiKey in options or set Q2IP_API_KEY."
        );
      }
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    try {
      const response = await this.http.request<T>({
        method,
        url: path,
        params: options?.params,
        data: options?.data,
        headers,
        responseType: options?.responseType,
      });

      const body = response.data;
      if (body && typeof body === "object" && "ok" in body) {
        const record = body as Record<string, unknown>;
        if (record.ok === false) {
          throw createQ2IPError(
            response.status,
            body,
            "q2ip API returned ok=false",
            response.headers?.["retry-after"]
          );
        }
      }

      return body;
    } catch (err: unknown) {
      if (err instanceof Q2IPError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError<unknown>;
        const status = axiosErr.response?.status;
        const resData = axiosErr.response?.data;
        const retryAfter = axiosErr.response?.headers?.["retry-after"];
        throw createQ2IPError(status, resData, axiosErr.message, retryAfter);
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new Q2IPError(message);
    }
  }

  // ---------------------------------------------------------------------------
  // Public & Catalog (Per IP)
  // ---------------------------------------------------------------------------

  /**
   * Lists countries with live proxy counts and prices (no API key required).
   *
   * @example
   * ```typescript
   * const { rows } = await client.getPublicCountries();
   * console.log(rows[0]);
   * ```
   */
  async getPublicCountries(): Promise<PublicCountriesResponse> {
    return this.request<PublicCountriesResponse>("GET", "/api/public/countries", {
      auth: false,
    });
  }

  /**
   * Searches countries, cities, and networks in the catalog.
   *
   * @example
   * ```typescript
   * const res = await client.searchCatalog({ q: "berlin" });
   * ```
   */
  async searchCatalog(params: CatalogSearchParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/catalog/search", { params });
  }

  /**
   * Lists available filter values for one catalog level (e.g. `city`, `zip`, `asn`).
   *
   * @example
   * ```typescript
   * const res = await client.getCatalogOptions({ level: "city", country: "DE" });
   * ```
   */
  async getCatalogOptions(params: CatalogOptionsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/catalog/options", { params });
  }

  /**
   * Lists live IP addresses matching the given filter.
   *
   * @example
   * ```typescript
   * const res = await client.getCatalogIps({ country: "DE", city: "Berlin" });
   * ```
   */
  async getCatalogIps(params: CatalogIpsParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/catalog/ips", { params });
  }

  /**
   * Prices a basket of proxies before charging.
   *
   * @example
   * ```typescript
   * const quote = await client.quoteShop({ country: "US", count: 10 });
   * ```
   */
  async quoteShop(params: ShopQuoteParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/shop/quote", { data: params });
  }

  /**
   * Buys N addresses under a filter or by `refs`.
   *
   * @example
   * ```typescript
   * const order = await client.buyProxies({ country: "DE", city: "Berlin", count: 1 });
   * console.log(order.rows);
   * ```
   */
  async buyProxies(params: ShopBuyParams): Promise<ShopBuyResponse> {
    return this.request<ShopBuyResponse>("POST", "/api/shop/buy", { data: params });
  }

  /**
   * Lists your purchased proxies with remaining TTL.
   *
   * @example
   * ```typescript
   * const res = await client.getProxies({ status: "active" });
   * ```
   */
  async getProxies(params: GetProxiesParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/shop/proxies", { params });
  }

  /**
   * Exports your proxies as text, CSV, or JSON.
   *
   * @example
   * ```typescript
   * const csv = await client.exportProxies({ format: "csv" });
   * ```
   */
  async exportProxies(params: ExportProxiesParams = {}): Promise<string | Q2IPResponse> {
    const isJson = params.format === "json";
    return this.request<string | Q2IPResponse>("GET", "/api/shop/proxies/export", {
      params,
      responseType: isJson ? "json" : "text",
    });
  }

  /**
   * Checks purchased proxies against the internet.
   *
   * @example
   * ```typescript
   * const res = await client.checkProxies({ ids: [1, 2] });
   * ```
   */
  async checkProxies(params: CheckProxiesParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/shop/proxies/check", { data: params });
  }

  // ---------------------------------------------------------------------------
  // Eco per GB (/api/traffic/*)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves the Eco per-GB plan configuration, price, countries, and limits.
   *
   * @example
   * ```typescript
   * const cfg = await client.getTrafficConfig();
   * ```
   */
  async getTrafficConfig(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/traffic/config");
  }

  /**
   * Builds Eco per-GB proxy lines under a filter.
   *
   * @example
   * ```typescript
   * const res = await client.generateTrafficProxies({
   *   kind: "sticky",
   *   country: "DE",
   *   sessionMin: 45,
   *   count: 10,
   *   format: "host_port_user_pass",
   * });
   * ```
   */
  async generateTrafficProxies(params: TrafficGenerateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/traffic/generate", { data: params });
  }

  /**
   * Changes the Eco per-GB access password.
   *
   * @example
   * ```typescript
   * const res = await client.changeTrafficPassword();
   * ```
   */
  async changeTrafficPassword(params: TrafficPasswordParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/traffic/password", { data: params });
  }

  /**
   * Retrieves Eco per-GB traffic usage by day.
   *
   * @example
   * ```typescript
   * const usage = await client.getTrafficUsage({ days: 30 });
   * ```
   */
  async getTrafficUsage(params: TrafficUsageParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/traffic/usage", { params });
  }

  /**
   * Retrieves Eco locations (countries, regions, cities) as JSON.
   *
   * @example
   * ```typescript
   * const geo = await client.getEcoLocations();
   * ```
   */
  async getEcoLocations(): Promise<unknown> {
    return this.request<unknown>("GET", "/api/docs/eco-locations.json");
  }

  // ---------------------------------------------------------------------------
  // Ports (/api/ports/* & /api/changeIP)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves Ports configuration: endpoint, price, countries, limits, and groups.
   *
   * @example
   * ```typescript
   * const cfg = await client.getPortsConfig();
   * ```
   */
  async getPortsConfig(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/ports/config");
  }

  /**
   * Lists your ports with per-port usage.
   *
   * @example
   * ```typescript
   * const ports = await client.listPorts();
   * ```
   */
  async listPorts(params: ListPortsParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/ports/list", { params });
  }

  /**
   * Creates ports in bulk.
   *
   * @example
   * ```typescript
   * const res = await client.createPorts({ count: 5, name: "farm", country: "DE", rotate: "link" });
   * ```
   */
  async createPorts(params: CreatePortsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/ports/create", { data: params });
  }

  /**
   * Edits one port or a batch of ports.
   *
   * @example
   * ```typescript
   * const res = await client.updatePorts({ id: 1, name: "updated" });
   * ```
   */
  async updatePorts(params: UpdatePortsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/ports/update", { data: params });
  }

  /**
   * Rotates the external IP of one or more ports.
   *
   * @example
   * ```typescript
   * const res = await client.rotatePorts({ ids: [1, 2] });
   * ```
   */
  async rotatePorts(params: PortsIdsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/ports/rotate", { data: params });
  }

  /**
   * Deletes one or more ports.
   *
   * @example
   * ```typescript
   * const res = await client.deletePorts({ ids: [1, 2] });
   * ```
   */
  async deletePorts(params: PortsIdsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/ports/delete", { data: params });
  }

  /**
   * Exports ports in any supported format (e.g. `antidetect`, `host_port_user_pass`).
   *
   * @example
   * ```typescript
   * const res = await client.exportPorts({ format: "antidetect", addr: "ip" });
   * ```
   */
  async exportPorts(params: ExportPortsParams = {}): Promise<Q2IPResponse | string> {
    return this.request<Q2IPResponse | string>("POST", "/api/ports/export", { data: params });
  }

  /**
   * Adds, renames, or deletes port groups.
   *
   * @example
   * ```typescript
   * const res = await client.managePortGroups({ action: "add", name: "team-a" });
   * ```
   */
  async managePortGroups(params: ManagePortGroupsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/ports/groups", { data: params });
  }

  /**
   * Changes the external IP of a port by its `LOGIN:PASSWORD` link (no API key required).
   *
   * @param credentials - Port credentials in `LOGIN:PASSWORD` format.
   *
   * @example
   * ```typescript
   * const result = await client.changePortIp("LOGIN:PASSWORD");
   * ```
   */
  async changePortIp(credentials: string): Promise<string> {
    return this.request<string>("GET", `/api/changeIP?${credentials}`, {
      auth: false,
      responseType: "text",
    });
  }

  // ---------------------------------------------------------------------------
  // Servers / Gates
  // ---------------------------------------------------------------------------

  /**
   * Lists connection servers, their status, and auto choice metadata.
   *
   * @example
   * ```typescript
   * const gates = await client.getGates();
   * ```
   */
  async getGates(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/gates");
  }

  /**
   * Lists server domains, IPs, and online status for scripts.
   *
   * @example
   * ```typescript
   * const { gates } = await client.getGatesStatus();
   * ```
   */
  async getGatesStatus(): Promise<GatesStatusResponse> {
    return this.request<GatesStatusResponse>("GET", "/api/gates/status");
  }

  // ---------------------------------------------------------------------------
  // Account (/api/me/* & /api/docs/agent.md)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves your account profile, balance, and statistics.
   *
   * @example
   * ```typescript
   * const me = await client.getMe();
   * ```
   */
  async getMe(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/me");
  }

  /**
   * Retrieves the balance transaction ledger.
   *
   * @example
   * ```typescript
   * const tx = await client.getTransactions();
   * ```
   */
  async getTransactions(params: Record<string, unknown> = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/me/transactions", { params });
  }

  /**
   * Creates a balance top-up invoice.
   *
   * @example
   * ```typescript
   * const inv = await client.topup({ amount: 10, method: "crypto" });
   * ```
   */
  async topup(params: TopupParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/me/topup", { data: params });
  }

  /**
   * Lists top-up invoices and their state.
   *
   * @example
   * ```typescript
   * const invoices = await client.getInvoices();
   * ```
   */
  async getInvoices(params: Record<string, unknown> = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/me/invoices", { params });
  }

  /**
   * Lists active sessions of the account.
   *
   * @example
   * ```typescript
   * const sessions = await client.getSessions();
   * ```
   */
  async getSessions(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/me/sessions");
  }

  /**
   * Reveals your own access token.
   *
   * @example
   * ```typescript
   * const res = await client.revealToken();
   * ```
   */
  async revealToken(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/me/token/reveal", { data: {} });
  }

  /**
   * Downloads the AI agent API guide in Markdown format.
   *
   * @example
   * ```typescript
   * const markdown = await client.getAgentDocs();
   * ```
   */
  async getAgentDocs(): Promise<string> {
    return this.request<string>("GET", "/api/docs/agent.md", { responseType: "text" });
  }

  // ---------------------------------------------------------------------------
  // Sub-accounts (/api/sub/*)
  // ---------------------------------------------------------------------------

  /**
   * Checks sub-account reseller access status.
   *
   * @example
   * ```typescript
   * const status = await client.getSubStatus();
   * ```
   */
  async getSubStatus(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/sub/status");
  }

  /**
   * Opens sub-account reseller access when eligible.
   *
   * @example
   * ```typescript
   * const res = await client.openSubAccess();
   * ```
   */
  async openSubAccess(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/open", { data: {} });
  }

  /**
   * Creates one or more Eco sub-accounts with an initial GB balance.
   *
   * @example
   * ```typescript
   * const res = await client.createSubAccounts({ count: 1, gb: 5, name: "customer-42" });
   * ```
   */
  async createSubAccounts(params: SubCreateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/create", { data: params });
  }

  /**
   * Tops up an existing sub-account in whole GB.
   *
   * @example
   * ```typescript
   * const res = await client.topupSubAccount({ id: "rs_123", gb: 10 });
   * ```
   */
  async topupSubAccount(params: SubTopupParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/topup", { data: params });
  }

  /**
   * Generates proxy lines for a sub-account.
   *
   * @example
   * ```typescript
   * const res = await client.generateSubProxies({ id: "rs_123", country: "US", count: 10 });
   * ```
   */
  async generateSubProxies(params: SubGenerateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/generate", { data: params });
  }

  /**
   * Updates a sub-account's name or ban status.
   *
   * @example
   * ```typescript
   * const res = await client.updateSubAccount({ id: "rs_123", banned: true });
   * ```
   */
  async updateSubAccount(params: SubUpdateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/update", { data: params });
  }

  /**
   * Rotates the password of a sub-account.
   *
   * @example
   * ```typescript
   * const res = await client.resetSubPassword({ id: "rs_123" });
   * ```
   */
  async resetSubPassword(params: SubPasswordParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/password", { data: params });
  }

  /**
   * Deletes a sub-account.
   *
   * @example
   * ```typescript
   * const res = await client.deleteSubAccount({ id: "rs_123", burn: true });
   * ```
   */
  async deleteSubAccount(params: SubDeleteParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/delete", { data: params });
  }

  /**
   * Purges sub-accounts matching a scope.
   *
   * @example
   * ```typescript
   * const res = await client.purgeSubAccounts({ scope: "empty" });
   * ```
   */
  async purgeSubAccounts(params: SubPurgeParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/sub/purge", { data: params });
  }

  /**
   * Lists sub-accounts with optional status, page, and sort filters.
   *
   * @example
   * ```typescript
   * const res = await client.listSubAccounts({ status: "active", page: 1 });
   * ```
   */
  async listSubAccounts(params: SubListParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/sub/list", { params });
  }

  /**
   * Retrieves a single sub-account by ID.
   *
   * @example
   * ```typescript
   * const res = await client.getSubAccount("rs_123");
   * ```
   */
  async getSubAccount(id: string): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/sub/get", { params: { id } });
  }

  /**
   * Retrieves traffic usage for a specific sub-account.
   *
   * @example
   * ```typescript
   * const res = await client.getSubUsage({ id: "rs_123", days: 30 });
   * ```
   */
  async getSubUsage(params: SubUsageParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/sub/usage", { params });
  }

  /**
   * Retrieves aggregated sub-account statistics.
   *
   * @example
   * ```typescript
   * const res = await client.getSubStats({ days: 30 });
   * ```
   */
  async getSubStats(params: SubStatsParams = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/sub/stats", { params });
  }

  /**
   * Exports sub-accounts in CSV or another supported format.
   *
   * @example
   * ```typescript
   * const csv = await client.exportSubAccounts({ format: "csv" });
   * ```
   */
  async exportSubAccounts(params: SubExportParams = {}): Promise<string | Q2IPResponse> {
    const isJson = params.format === "json";
    return this.request<string | Q2IPResponse>("GET", "/api/sub/export", {
      params,
      responseType: isJson ? "json" : "text",
    });
  }

  // ---------------------------------------------------------------------------
  // Optimal Pool (/api/optimal/*)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves Optimal pool configuration: login, password, server, price, countries, limits.
   *
   * @example
   * ```typescript
   * const cfg = await client.getOptimalConfig();
   * ```
   */
  async getOptimalConfig(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/optimal/config");
  }

  /**
   * Retrieves regions, cities, and ASNs for a country in the Optimal pool.
   *
   * @example
   * ```typescript
   * const geo = await client.getOptimalGeo("bg");
   * ```
   */
  async getOptimalGeo(country: string): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>(
      "GET",
      `/api/optimal/geo/${encodeURIComponent(country)}`
    );
  }

  /**
   * Searches cities or regions in the Optimal pool.
   *
   * @example
   * ```typescript
   * const places = await client.searchOptimalPlaces({ q: "burgas" });
   * ```
   */
  async searchOptimalPlaces(params: OptimalPlacesParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/optimal/places", { params });
  }

  /**
   * Builds proxy lines for the Optimal pool.
   *
   * @example
   * ```typescript
   * const res = await client.generateOptimalProxies({ country: "bg", count: 5 });
   * ```
   */
  async generateOptimalProxies(params: OptimalGenerateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/optimal/generate", { data: params });
  }

  // ---------------------------------------------------------------------------
  // Regular Pool (/api/regular/*)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves Regular pool configuration: proxy types, GB left, login, and password.
   *
   * @example
   * ```typescript
   * const cfg = await client.getRegularConfig();
   * ```
   */
  async getRegularConfig(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/regular/config");
  }

  /**
   * Lists countries, regions, cities, ZIPs, and ASNs with IP counts in the Regular pool.
   *
   * @example
   * ```typescript
   * const locs = await client.getRegularLocations({
   *   pool: "residential",
   *   level: "cities",
   *   country: "us",
   * });
   * ```
   */
  async getRegularLocations(params: RegularLocationsParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/regular/locations", { params });
  }

  /**
   * Buys GB of a Regular pool proxy type from your balance.
   *
   * @example
   * ```typescript
   * const res = await client.buyRegularTraffic({ pool: "residential", gb: 5 });
   * ```
   */
  async buyRegularTraffic(params: RegularBuyParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/regular/buy", { data: params });
  }

  /**
   * Builds proxy lines for the Regular pool.
   *
   * @example
   * ```typescript
   * const res = await client.generateRegularProxies({ pool: "residential", country: "us", count: 5 });
   * ```
   */
  async generateRegularProxies(params: RegularGenerateParams): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("POST", "/api/regular/generate", { data: params });
  }

  /**
   * Retrieves GB remaining by type in the Regular pool.
   *
   * @example
   * ```typescript
   * const balances = await client.getRegularBalances();
   * ```
   */
  async getRegularBalances(): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/regular/balances");
  }

  /**
   * Lists your Regular pool GB purchase orders.
   *
   * @example
   * ```typescript
   * const orders = await client.getRegularOrders();
   * ```
   */
  async getRegularOrders(params: Record<string, unknown> = {}): Promise<Q2IPResponse> {
    return this.request<Q2IPResponse>("GET", "/api/regular/orders", { params });
  }
}

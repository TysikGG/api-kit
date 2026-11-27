import axios, { AxiosError, AxiosInstance } from "axios";
import {
  createProxyMarketError,
  ProxyMarketError,
  ProxyMarketLowBalanceError,
} from "./errors.js";
import {
  BalanceResponse,
  BuyProxiesParams,
  BuyProxiesResponse,
  BuyProxiesV2Params,
  BuyTrafficParams,
  BuyTrafficResponse,
  ChangeRotationParams,
  ChangeRotationResponse,
  CreatePackageProxyParams,
  GetPackagesParams,
  GetProxiesParams,
  PackageCountriesResponse,
  PackageRegionsAndCitiesParams,
  PackageRegionsAndCitiesResponse,
  PackagesResponse,
  ProlongProxiesParams,
  ProlongProxiesResponse,
  ProxiesListResponse,
  ProxyMarketClientOptions,
  PurposesResponse,
  SearchProductsParams,
  SearchProductsResponse,
  TrafficPricesResponse,
  TrafficStatisticsParams,
  TrafficStatisticsResponse,
} from "./types.js";

const DEFAULT_BASE_URL = "https://api.dashboard.proxy.market";

/**
 * Client for the Proxy Market API (`https://api.dashboard.proxy.market`).
 */
export class ProxyMarket {
  private readonly apiKey?: string;
  private readonly http: AxiosInstance;

  /**
   * Creates an instance of the ProxyMarket client.
   *
   * @param options - Configuration options for the client.
   *
   * @example
   * ```typescript
   * import { ProxyMarket } from "proxy-market";
   *
   * const client = new ProxyMarket({ apiKey: "your_api_key" });
   * const { balance } = await client.getBalance();
   * console.log(balance);
   * ```
   */
  constructor(options: ProxyMarketClientOptions = {}) {
    this.apiKey = options.apiKey || process.env.PROXY_MARKET_API_KEY;
    const baseURL = (options.baseURL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const timeout = options.timeoutMs ?? 30000;
    const userAgent = options.userAgent || "proxy-market/0.1.0";

    this.http = axios.create({
      baseURL,
      timeout,
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
  }

  private requireApiKey(): string {
    if (!this.apiKey) {
      throw new ProxyMarketError(
        "API key is required. Pass apiKey in options or set PROXY_MARKET_API_KEY."
      );
    }
    return encodeURIComponent(this.apiKey);
  }

  private async request<T>(
    method: "GET" | "POST",
    pathTemplate: string,
    options?: {
      params?: Record<string, unknown>;
      data?: unknown;
    }
  ): Promise<T> {
    const encodedKey = this.requireApiKey();
    const url = pathTemplate.replace("{api_key}", encodedKey);

    try {
      const response = await this.http.request<T>({
        method,
        url,
        params: options?.params,
        data: options?.data,
      });

      const body = response.data;
      if (body && typeof body === "object") {
        const record = body as Record<string, unknown>;
        if (record.success === false) {
          if (record.code === "LOW_BALANCE") {
            throw new ProxyMarketLowBalanceError("Insufficient balance (LOW_BALANCE)", {
              balance: typeof record.balance === "number" ? record.balance : undefined,
              statusCode: response.status,
              responseBody: body,
            });
          }
          throw createProxyMarketError(
            response.status,
            body,
            "Proxy Market API returned success=false"
          );
        }
      }

      return body;
    } catch (err: unknown) {
      if (err instanceof ProxyMarketError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        const axiosErr = err as AxiosError<unknown>;
        const status = axiosErr.response?.status;
        const resData = axiosErr.response?.data;
        throw createProxyMarketError(status, resData, axiosErr.message);
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new ProxyMarketError(message);
    }
  }

  /**
   * Retrieves the current account balance.
   *
   * @returns Object containing the current balance.
   *
   * @example
   * ```typescript
   * const { balance } = await client.getBalance();
   * console.log("Balance:", balance);
   * ```
   */
  async getBalance(): Promise<BalanceResponse> {
    return this.request<BalanceResponse>("GET", "/dev-api/balance/{api_key}");
  }

  /**
   * Retrieves the list of purchased proxies with optional filtering and pagination.
   *
   * @param params - Filter, pagination, and sorting options.
   * @returns Proxy list response with pagination totals and balance.
   *
   * @example
   * ```typescript
   * const res = await client.getProxies({ type: "ipv4", proxy_type: "server", page: 1, page_size: 10 });
   * console.log(res.list.data);
   * ```
   */
  async getProxies(params: GetProxiesParams = {}): Promise<ProxiesListResponse> {
    return this.request<ProxiesListResponse>("POST", "/dev-api/list/{api_key}", {
      data: params,
    });
  }

  /**
   * Purchases proxies using the v1 billing endpoint.
   *
   * @param params - Purchase parameters (`count`, `duration`, `type`, `country`, `promocode`, `speed`).
   * @returns Purchase result with `order_id` and remaining `balance`.
   *
   * @example
   * ```typescript
   * const order = await client.buyProxies({ count: 1, duration: 30, type: 100, country: "ru" });
   * console.log("Order ID:", order.order_id);
   * ```
   */
  async buyProxies(params: BuyProxiesParams): Promise<BuyProxiesResponse> {
    return this.request<BuyProxiesResponse>("POST", "/dev-api/buy-proxy/{api_key}", {
      data: { PurchaseBilling: params },
    });
  }

  /**
   * Prolongs (extends) one or more existing proxies.
   *
   * @param params - Prolongation parameters (`proxies`, `duration`, `promocode`).
   * @returns Prolongation result and remaining `balance`.
   *
   * @example
   * ```typescript
   * const res = await client.prolongProxies({ proxies: [1, 2, 3], duration: 30 });
   * console.log("New balance:", res.balance);
   * ```
   */
  async prolongProxies(params: ProlongProxiesParams): Promise<ProlongProxiesResponse> {
    const proxies = Array.isArray(params.proxies)
      ? params.proxies.join(",")
      : params.proxies;

    return this.request<ProlongProxiesResponse>("POST", "/dev-api/prolong/{api_key}", {
      data: {
        ProlongationForm: {
          ...params,
          proxies,
        },
      },
    });
  }

  /**
   * Changes the automatic IP rotation period of a proxy.
   *
   * @param params - Proxy ID and new rotation interval in minutes.
   * @returns Updated rotation settings.
   *
   * @example
   * ```typescript
   * const res = await client.changeRotation({ id: 1, rotate: 15 });
   * console.log(res.rotation_settings);
   * ```
   */
  async changeRotation(params: ChangeRotationParams): Promise<ChangeRotationResponse> {
    return this.request<ChangeRotationResponse>("POST", "/dev-api/change-rotation/{api_key}", {
      data: params,
    });
  }

  /**
   * Searches available proxy products and their pricing tiers (v2).
   *
   * @param params - Optional search filters and pagination.
   * @returns Paginated list of products and pricing tiers.
   *
   * @example
   * ```typescript
   * const products = await client.searchProducts({ country: "ru", proxyType: "ipv4", page: 1, perPage: 10 });
   * console.log(products.data);
   * ```
   */
  async searchProducts(params: SearchProductsParams = {}): Promise<SearchProductsResponse> {
    return this.request<SearchProductsResponse>("GET", "/dev-api/v2/products/{api_key}", {
      params: params as Record<string, unknown>,
    });
  }

  /**
   * Retrieves the list of available proxy purposes (v2).
   *
   * @returns List of purposes.
   *
   * @example
   * ```typescript
   * const { data } = await client.getPurposes();
   * console.log(data);
   * ```
   */
  async getPurposes(): Promise<PurposesResponse> {
    return this.request<PurposesResponse>("GET", "/dev-api/v2/purposes/{api_key}");
  }

  /**
   * Purchases proxies by product ID using the v2 endpoint.
   *
   * @param params - Product ID, duration, count, and optional promo code.
   * @returns Purchase result with `order_id` and remaining `balance`.
   *
   * @example
   * ```typescript
   * const order = await client.buyProxiesV2({ productId: 123, duration: 30, count: 1 });
   * console.log("Order ID:", order.order_id);
   * ```
   */
  async buyProxiesV2(params: BuyProxiesV2Params): Promise<BuyProxiesResponse> {
    return this.request<BuyProxiesResponse>("POST", "/dev-api/v2/buy-proxies/{api_key}", {
      data: params,
    });
  }

  /**
   * Retrieves the residential/mobile traffic price list (v2).
   *
   * @returns List of traffic tiers in GB and their prices.
   *
   * @example
   * ```typescript
   * const { data } = await client.getTrafficPrices();
   * console.log(data);
   * ```
   */
  async getTrafficPrices(): Promise<TrafficPricesResponse> {
    return this.request<TrafficPricesResponse>("GET", "/dev-api/v2/traffic-prices/{api_key}");
  }

  /**
   * Purchases traffic in gigabytes (v2).
   *
   * @param params - Amount of GB to buy and optional promo code.
   * @returns Purchase result and remaining `balance`.
   *
   * @example
   * ```typescript
   * const res = await client.buyTraffic({ traffic: 1 });
   * console.log("Remaining balance:", res.balance);
   * ```
   */
  async buyTraffic(params: BuyTrafficParams): Promise<BuyTrafficResponse> {
    return this.request<BuyTrafficResponse>("POST", "/dev-api/v2/buy-traffic/{api_key}", {
      data: params,
    });
  }

  /**
   * Retrieves the list of traffic packages (v2).
   *
   * @param params - Pagination options (`page`, `perPage`).
   * @returns Paginated list of traffic packages.
   *
   * @example
   * ```typescript
   * const packages = await client.getPackages({ page: 1, perPage: 10 });
   * console.log(packages.data);
   * ```
   */
  async getPackages(params: GetPackagesParams = {}): Promise<PackagesResponse> {
    return this.request<PackagesResponse>("GET", "/dev-api/v2/packages/{api_key}", {
      params: params as Record<string, unknown>,
    });
  }

  /**
   * Retrieves traffic usage statistics for a date range (v2).
   *
   * @param params - Proxy type, date range (`from`, `to`), and optional `package_id`.
   * @returns Time-series traffic usage buckets and total bytes.
   *
   * @example
   * ```typescript
   * const stats = await client.getTrafficStatistics({
   *   proxy_type: "resident",
   *   from: "2024-01-01",
   *   to: "2024-01-31",
   * });
   * console.log("Total bytes:", stats.total);
   * ```
   */
  async getTrafficStatistics(
    params: TrafficStatisticsParams
  ): Promise<TrafficStatisticsResponse> {
    return this.request<TrafficStatisticsResponse>(
      "GET",
      "/dev-api/v2/traffic-statistics/{api_key}",
      {
        params: params as unknown as Record<string, unknown>,
      }
    );
  }

  /**
   * Retrieves available countries for creating a proxy in a traffic package (v2).
   *
   * @returns List of country codes.
   *
   * @example
   * ```typescript
   * const { data } = await client.getPackageCountries();
   * console.log(data);
   * ```
   */
  async getPackageCountries(): Promise<PackageCountriesResponse> {
    return this.request<PackageCountriesResponse>(
      "GET",
      "/dev-api/v2/package/countries/{api_key}"
    );
  }

  /**
   * Retrieves available regions and cities for creating a proxy in a traffic package (v2).
   *
   * @param params - Optional country code filter.
   * @returns List of regions with nested cities.
   *
   * @example
   * ```typescript
   * const { data } = await client.getPackageRegionsAndCities({ country: "ru" });
   * console.log(data);
   * ```
   */
  async getPackageRegionsAndCities(
    params: PackageRegionsAndCitiesParams = {}
  ): Promise<PackageRegionsAndCitiesResponse> {
    return this.request<PackageRegionsAndCitiesResponse>(
      "GET",
      "/dev-api/v2/package/regions-and-cities/{api_key}",
      {
        params: params as Record<string, unknown>,
      }
    );
  }

  /**
   * Creates a new proxy inside a traffic package (v2).
   *
   * @param params - Package ID, country, rotation mode, and optional region/city/IP auth.
   * @returns Raw API response (empty on 200 OK).
   *
   * @example
   * ```typescript
   * await client.createPackageProxy({
   *   packageId: 1,
   *   country: "af",
   *   rotation: 0,
   * });
   * ```
   */
  async createPackageProxy(params: CreatePackageProxyParams): Promise<unknown> {
    return this.request<unknown>("POST", "/dev-api/v2/package/create-proxy/{api_key}", {
      data: params,
    });
  }
}

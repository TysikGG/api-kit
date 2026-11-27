/**
 * Configuration options for the ProxyMarket client.
 */
export interface ProxyMarketClientOptions {
  /** Proxy Market API key. Falls back to `PROXY_MARKET_API_KEY` env variable. */
  apiKey?: string;
  /** Base URL for the API. Defaults to `https://api.dashboard.proxy.market`. */
  baseURL?: string;
  /** Request timeout in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
  /** Custom User-Agent header string. */
  userAgent?: string;
}

/** Tariff filter for `getProxies`. */
export type ProxyTariffType = "ipv4" | "ipv4-shared" | "ipv6" | "all";

/** Proxy category filter for `getProxies` and `getTrafficStatistics`. */
export type ProxyCategory = "mobile" | "server" | "resident";

/** Sort order for `getProxies`: 0 = newest first, 1 = oldest first. */
export type ProxySortOrder = 0 | 1;

/** Duration in days for v1 `buyProxies` and `prolongProxies`. */
export type ProxyDurationV1 = 30 | 60 | 90 | 180 | 360;

/** Duration in days for v2 `buyProxiesV2`. */
export type ProxyDurationV2 = 1 | 3 | 5 | 7 | 10 | 14 | 20 | 30 | 60 | 90 | 180 | 360;

/** Proxy IP version type for v1 `buyProxies`: 100 = IPv4, 101 = IPv6. */
export type ProxyBuyTypeV1 = 100 | 101;

/** Speed tier for v1 IPv6 `buyProxies`: 1 = 0.75 MB, 2 = 5 MB, 3 = 15 MB. */
export type ProxySpeedV1 = 1 | 2 | 3;

/** Response from `GET /dev-api/balance/{api_key}`. */
export interface BalanceResponse {
  balance: number;
}

/** Rotation settings for a proxy item. */
export interface RotationSettings {
  /** Current rotation interval in minutes. -1 = sticky session, 0 = disabled / once a day, >0 = every N minutes. */
  rotate: number;
  /** Minimum custom rotation interval in minutes. */
  rotate_min: number;
  /** Maximum custom rotation interval in minutes. */
  rotate_max: number;
  /** Whether the rotation interval can be changed. */
  rotate_can_change: boolean;
  /** Link for manual IP change, if available. */
  change_ip_link?: string | null;
  /** Whether automatic rotation can be disabled with `rotate = 0`. */
  can_disable: boolean;
}

/** Single proxy item returned by `POST /dev-api/list/{api_key}`. */
export interface ProxyItem {
  id: number;
  ip: string;
  ip_out: string;
  http_port: number;
  socks_port: number;
  login: string;
  password: string;
  comment: string;
  country: string;
  expires_at: string;
  is_hidden: number;
  attached_ip: string;
  bought_at: string;
  type: string;
  proxy_type: string;
  rotation_settings: RotationSettings | null;
}

/** Request body for `POST /dev-api/list/{api_key}`. */
export interface GetProxiesParams {
  type?: ProxyTariffType;
  proxy_type?: ProxyCategory;
  page?: number;
  page_size?: number;
  sort?: ProxySortOrder;
  package_id?: number;
  order_id?: number;
}

/** Response from `POST /dev-api/list/{api_key}`. */
export interface ProxiesListResponse {
  success: boolean;
  balance: number;
  list: {
    error: boolean;
    total: number;
    page_size: number;
    data: ProxyItem[];
  };
}

/** Parameters for `POST /dev-api/buy-proxy/{api_key}` (PurchaseBilling). */
export interface BuyProxiesParams {
  count?: number;
  duration?: ProxyDurationV1;
  /** 100 = IPv4, 101 = IPv6 */
  type?: ProxyBuyTypeV1;
  country?: string;
  promocode?: string;
  /** Speed (1 = 0.75 MB, 2 = 5 MB, 3 = 15 MB), IPv6 only. */
  speed?: ProxySpeedV1;
}

/** Response from `buyProxies` and `buyProxiesV2`. */
export interface BuyProxiesResponse {
  success: boolean;
  balance: number;
  code?: string;
  order_id?: number;
}

/** Parameters for `POST /dev-api/prolong/{api_key}` (ProlongationForm). */
export interface ProlongProxiesParams {
  duration?: ProxyDurationV1;
  promocode?: string;
  /** Proxy IDs as a comma-separated string or an array of IDs. */
  proxies: string | number[];
}

/** Response from `POST /dev-api/prolong/{api_key}`. */
export interface ProlongProxiesResponse {
  success: boolean;
  balance: number;
  code?: string;
}

/** Request body for `POST /dev-api/change-rotation/{api_key}`. */
export interface ChangeRotationParams {
  /** Proxy ID */
  id: number;
  /** New rotation interval in minutes (0 = once a day, 2..60 = every N minutes). */
  rotate: number;
}

/** Response from `POST /dev-api/change-rotation/{api_key}`. */
export interface ChangeRotationResponse {
  success: boolean;
  rotation_settings: Omit<RotationSettings, "change_ip_link">;
}

/** Pagination metadata for v2 endpoints. */
export interface PaginationMetadata {
  page: number;
  perPage: number;
  lastPage: number;
  total: number;
}

/** Query parameters for `GET /dev-api/v2/products/{api_key}`. */
export interface SearchProductsParams {
  country?: string;
  productType?: string;
  proxyType?: string;
  duration?: number;
  page?: number;
  perPage?: number;
}

/** Price tier inside a product item. */
export interface ProductPrice {
  productId: number;
  count: number;
  price: number;
  duration: number;
}

/** Product item returned by `GET /dev-api/v2/products/{api_key}`. */
export interface ProductItem {
  id: number;
  country: string;
  hasRotation: boolean;
  rotationPeriod: string;
  speed: string;
  totalOver: string;
  proxyType: string;
  productType: string;
  prices: ProductPrice[];
}

/** Response from `GET /dev-api/v2/products/{api_key}`. */
export interface SearchProductsResponse {
  data: ProductItem[];
  metadata: PaginationMetadata;
}

/** Purpose item returned by `GET /dev-api/v2/purposes/{api_key}`. */
export interface PurposeItem {
  id: number;
  name: string;
  name_en: string;
}

/** Response from `GET /dev-api/v2/purposes/{api_key}`. */
export interface PurposesResponse {
  data: PurposeItem[];
}

/** Request body for `POST /dev-api/v2/buy-proxies/{api_key}`. */
export interface BuyProxiesV2Params {
  productId: number;
  duration: ProxyDurationV2;
  count: number;
  promoCode?: string;
}

/** Traffic price item returned by `GET /dev-api/v2/traffic-prices/{api_key}`. */
export interface TrafficPriceItem {
  traffic: number;
  price: number;
}

/** Response from `GET /dev-api/v2/traffic-prices/{api_key}`. */
export interface TrafficPricesResponse {
  data: TrafficPriceItem[];
}

/** Request body for `POST /dev-api/v2/buy-traffic/{api_key}`. */
export interface BuyTrafficParams {
  traffic: number;
  promoCode?: string;
}

/** Response from `POST /dev-api/v2/buy-traffic/{api_key}`. */
export interface BuyTrafficResponse {
  success: boolean;
  balance: number;
  code?: string;
}

/** Query parameters for `GET /dev-api/v2/packages/{api_key}`. */
export interface GetPackagesParams {
  page?: number;
  perPage?: number;
}

/** Traffic package item returned by `GET /dev-api/v2/packages/{api_key}`. */
export interface TrafficPackage {
  id: number;
  expires_at: number;
  total?: number;
  used: number;
  name: string;
  proxies_count: number;
  is_active: boolean;
  prepaid: boolean;
}

/** Response from `GET /dev-api/v2/packages/{api_key}`. */
export interface PackagesResponse {
  data: TrafficPackage[];
  metadata: PaginationMetadata;
}

/** Query parameters for `GET /dev-api/v2/traffic-statistics/{api_key}`. */
export interface TrafficStatisticsParams {
  proxy_type: ProxyCategory;
  package_id?: number;
  from: string;
  to: string;
}

/** Single time-bucket in traffic statistics. */
export interface TrafficStatisticBucket {
  t: number;
  traffic: number;
}

/** Response from `GET /dev-api/v2/traffic-statistics/{api_key}`. */
export interface TrafficStatisticsResponse {
  data: TrafficStatisticBucket[];
  total: number;
}

/** Response from `GET /dev-api/v2/package/countries/{api_key}`. */
export interface PackageCountriesResponse {
  data: string[];
}

/** Query parameters for `GET /dev-api/v2/package/regions-and-cities/{api_key}`. */
export interface PackageRegionsAndCitiesParams {
  country?: string;
}

/** City item inside a region. */
export interface CityItem {
  id: number;
  name: string;
}

/** Region item with nested cities. */
export interface RegionItem {
  id: number;
  name: string;
  country: string;
  cities: CityItem[];
}

/** Response from `GET /dev-api/v2/package/regions-and-cities/{api_key}`. */
export interface PackageRegionsAndCitiesResponse {
  data: RegionItem[];
}

/** Request body for `POST /dev-api/v2/package/create-proxy/{api_key}`. */
export interface CreatePackageProxyParams {
  packageId: number;
  country: string;
  /** -1 = sticky session, 0 = every request, 1-60 = every N minutes */
  rotation: number;
  regionId?: number;
  cityId?: number;
  ipAuth?: string;
}

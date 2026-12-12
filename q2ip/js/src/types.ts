/**
 * Configuration options for the Q2IP client.
 */
export interface Q2IPClientOptions {
  /** API Bearer token (`Q2-…`). Falls back to `Q2IP_API_KEY` env variable. */
  apiKey?: string;
  /** Base URL for the API. Defaults to `https://q2ip.com`. */
  baseURL?: string;
  /** Request timeout in milliseconds. Defaults to 120000 (120 s, recommended for batch buys). */
  timeoutMs?: number;
  /** Custom User-Agent header string. */
  userAgent?: string;
  /** Optional `Accept-Language` header (error messages follow this header). */
  acceptLanguage?: string;
}

/** Pool selector for per-IP catalog and shop endpoints. */
export type Q2IPPool = 1 | 2 | 3 | "optimal" | "regular";

/** Standard response envelope from q2ip JSON endpoints. */
export interface Q2IPResponse {
  ok: boolean;
  [key: string]: unknown;
}

/** Country row returned by `GET /api/public/countries`. */
export interface PublicCountry {
  cc: string;
  name: string;
  nameRu?: string;
  flag?: string;
  count: number;
  priceCents: number;
  price: number;
}

/** Response from `GET /api/public/countries`. */
export interface PublicCountriesResponse extends Q2IPResponse {
  total: number;
  rows: PublicCountry[];
}

/** Query parameters for `GET /api/catalog/search`. */
export interface CatalogSearchParams {
  q: string;
  pool?: Q2IPPool;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/catalog/options`. */
export interface CatalogOptionsParams {
  level: string;
  country?: string;
  state?: string;
  city?: string;
  pool?: Q2IPPool;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/catalog/ips`. */
export interface CatalogIpsParams {
  country?: string;
  state?: string;
  city?: string;
  asn?: string;
  zip?: string;
  isp?: string;
  pool?: Q2IPPool;
  page?: number;
  limit?: number;
  [key: string]: unknown;
}

/** Request body for `POST /api/shop/quote`. */
export interface ShopQuoteParams {
  country?: string;
  state?: string;
  city?: string;
  count?: number;
  refs?: string[];
  filters?: Record<string, unknown>;
  pool?: Q2IPPool;
  [key: string]: unknown;
}

/** Request body for `POST /api/shop/buy`. */
export interface ShopBuyParams {
  country?: string;
  state?: string;
  city?: string;
  count?: number;
  refs?: string[];
  filters?: Record<string, unknown>;
  pool?: Q2IPPool;
  [key: string]: unknown;
}

/** Purchased proxy row returned by `/api/shop/buy` and `/api/shop/proxies`. */
export interface ProxyRow {
  ref?: string;
  id?: string | number;
  host: string;
  port: number;
  username: string;
  password: string;
  country?: string;
  state?: string;
  city?: string;
  poolNo?: number;
  [key: string]: unknown;
}

/** Response from `POST /api/shop/buy`. */
export interface ShopBuyResponse extends Q2IPResponse {
  got: number;
  want: number;
  chargedCents: number;
  rows: ProxyRow[];
  notTried?: unknown[];
}

/** Query parameters for `GET /api/shop/proxies`. */
export interface GetProxiesParams {
  status?: string;
  page?: number;
  limit?: number;
  pool?: Q2IPPool;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/shop/proxies/export`. */
export interface ExportProxiesParams {
  format?: string;
  status?: string;
  addr?: string;
  gate?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/shop/proxies/check`. */
export interface CheckProxiesParams {
  ids?: Array<string | number>;
  refs?: string[];
  [key: string]: unknown;
}

/** Request body for `POST /api/traffic/generate`. */
export interface TrafficGenerateParams {
  kind?: "sticky" | "rotating" | string;
  country?: string;
  state?: string;
  city?: string;
  sessionMin?: number;
  count?: number;
  format?: string;
  addr?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/traffic/password`. */
export interface TrafficPasswordParams {
  password?: string;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/traffic/usage`. */
export interface TrafficUsageParams {
  days?: number;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/ports/list`. */
export interface ListPortsParams {
  group?: string | number;
  page?: number;
  [key: string]: unknown;
}

/** Request body for `POST /api/ports/create`. */
export interface CreatePortsParams {
  count: number;
  name?: string;
  country?: string;
  rotate?: "link" | "time" | "rotate" | string;
  [key: string]: unknown;
}

/** Request body for `POST /api/ports/update`. */
export interface UpdatePortsParams {
  id?: string | number;
  ids?: Array<string | number>;
  [key: string]: unknown;
}

/** Request body for `POST /api/ports/rotate` and `POST /api/ports/delete`. */
export interface PortsIdsParams {
  ids: Array<string | number>;
  [key: string]: unknown;
}

/** Request body for `POST /api/ports/export`. */
export interface ExportPortsParams {
  format?: string;
  addr?: string;
  ids?: Array<string | number>;
  [key: string]: unknown;
}

/** Request body for `POST /api/ports/groups`. */
export interface ManagePortGroupsParams {
  action: "add" | "rename" | "delete" | string;
  name?: string;
  id?: string | number;
  [key: string]: unknown;
}

/** Gate server status entry from `GET /api/gates/status`. */
export interface GateStatusItem {
  name: string;
  host: string;
  ip: string;
  port: number;
  country: string;
  online: boolean;
  [key: string]: unknown;
}

/** Response from `GET /api/gates/status`. */
export interface GatesStatusResponse extends Q2IPResponse {
  gates: GateStatusItem[];
}

/** Request body for `POST /api/me/topup`. */
export interface TopupParams {
  amount: number;
  method: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/sub/create`. */
export interface SubCreateParams {
  count: number;
  gb: number;
  name?: string;
  idem?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/sub/topup`. */
export interface SubTopupParams {
  id: string;
  gb: number;
  idem?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/sub/generate`. */
export interface SubGenerateParams {
  id: string;
  country?: string;
  kind?: "sticky" | "rotating" | string;
  sessionMin?: number;
  count?: number;
  addr?: string;
  format?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/sub/update`. */
export interface SubUpdateParams {
  id: string;
  name?: string;
  banned?: boolean;
  [key: string]: unknown;
}

/** Request body for `POST /api/sub/password`. */
export interface SubPasswordParams {
  id: string;
}

/** Request body for `POST /api/sub/delete`. */
export interface SubDeleteParams {
  id: string;
  burn?: boolean;
}

/** Request body for `POST /api/sub/purge`. */
export interface SubPurgeParams {
  scope: string;
}

/** Query parameters for `GET /api/sub/list`. */
export interface SubListParams {
  status?: string;
  page?: number;
  sort?: string;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/sub/usage`. */
export interface SubUsageParams {
  id: string;
  days?: number;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/sub/stats`. */
export interface SubStatsParams {
  days?: number;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/sub/export`. */
export interface SubExportParams {
  format?: string;
  [key: string]: unknown;
}

/** Query parameters for `GET /api/optimal/places`. */
export interface OptimalPlacesParams {
  q: string;
  limit?: number;
  [key: string]: unknown;
}

/** Request body for `POST /api/optimal/generate`. */
export interface OptimalGenerateParams {
  [key: string]: unknown;
}

/** Query parameters for `GET /api/regular/locations`. */
export interface RegularLocationsParams {
  pool: string;
  level: string;
  country?: string;
  state?: string;
  city?: string;
  [key: string]: unknown;
}

/** Request body for `POST /api/regular/buy`. */
export interface RegularBuyParams {
  pool: string;
  gb: number;
  idem?: string;
  price?: number;
  [key: string]: unknown;
}

/** Request body for `POST /api/regular/generate`. */
export interface RegularGenerateParams {
  [key: string]: unknown;
}

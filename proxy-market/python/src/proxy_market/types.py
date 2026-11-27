from typing import Literal, TypedDict

ProxyTariffType = Literal["ipv4", "ipv4-shared", "ipv6", "all"]
ProxyCategory = Literal["mobile", "server", "resident"]
ProxySortOrder = Literal[0, 1]
ProxyDurationV1 = Literal[30, 60, 90, 180, 360]
ProxyDurationV2 = Literal[1, 3, 5, 7, 10, 14, 20, 30, 60, 90, 180, 360]
ProxyBuyTypeV1 = Literal[100, 101]
ProxySpeedV1 = Literal[1, 2, 3]


class BalanceResponse(TypedDict):
    """Response from ``GET /dev-api/balance/{api_key}``."""

    balance: float


class RotationSettings(TypedDict, total=False):
    """Rotation settings for a proxy item."""

    rotate: int
    rotate_min: int
    rotate_max: int
    rotate_can_change: bool
    change_ip_link: str | None
    can_disable: bool


class ProxyItem(TypedDict):
    """Single proxy item returned by ``POST /dev-api/list/{api_key}``."""

    id: int
    ip: str
    ip_out: str
    http_port: int
    socks_port: int
    login: str
    password: str
    comment: str
    country: str
    expires_at: str
    is_hidden: int
    attached_ip: str
    bought_at: str
    type: str
    proxy_type: str
    rotation_settings: RotationSettings | None


class ProxiesListInner(TypedDict):
    """Inner ``list`` object in ``ProxiesListResponse``."""

    error: bool
    total: int
    page_size: int
    data: list[ProxyItem]


class ProxiesListResponse(TypedDict):
    """Response from ``POST /dev-api/list/{api_key}``."""

    success: bool
    balance: float
    list: ProxiesListInner


class BuyProxiesResponse(TypedDict, total=False):
    """Response from ``buy_proxies`` and ``buy_proxies_v2``."""

    success: bool
    balance: float
    code: str
    order_id: int


class ProlongProxiesResponse(TypedDict, total=False):
    """Response from ``POST /dev-api/prolong/{api_key}``."""

    success: bool
    balance: float
    code: str


class ChangeRotationResponse(TypedDict):
    """Response from ``POST /dev-api/change-rotation/{api_key}``."""

    success: bool
    rotation_settings: RotationSettings


class PaginationMetadata(TypedDict):
    """Pagination metadata for v2 endpoints."""

    page: int
    perPage: int
    lastPage: int
    total: int


class ProductPrice(TypedDict):
    """Price tier inside a product item."""

    productId: int
    count: int
    price: float
    duration: int


class ProductItem(TypedDict):
    """Product item returned by ``GET /dev-api/v2/products/{api_key}``."""

    id: int
    country: str
    hasRotation: bool
    rotationPeriod: str
    speed: str
    totalOver: str
    proxyType: str
    productType: str
    prices: list[ProductPrice]


class SearchProductsResponse(TypedDict):
    """Response from ``GET /dev-api/v2/products/{api_key}``."""

    data: list[ProductItem]
    metadata: PaginationMetadata


class PurposeItem(TypedDict):
    """Purpose item returned by ``GET /dev-api/v2/purposes/{api_key}``."""

    id: int
    name: str
    name_en: str


class PurposesResponse(TypedDict):
    """Response from ``GET /dev-api/v2/purposes/{api_key}``."""

    data: list[PurposeItem]


class TrafficPriceItem(TypedDict):
    """Traffic price item returned by ``GET /dev-api/v2/traffic-prices/{api_key}``."""

    traffic: int
    price: float


class TrafficPricesResponse(TypedDict):
    """Response from ``GET /dev-api/v2/traffic-prices/{api_key}``."""

    data: list[TrafficPriceItem]


class BuyTrafficResponse(TypedDict, total=False):
    """Response from ``POST /dev-api/v2/buy-traffic/{api_key}``."""

    success: bool
    balance: float
    code: str


class TrafficPackage(TypedDict, total=False):
    """Traffic package item returned by ``GET /dev-api/v2/packages/{api_key}``."""

    id: int
    expires_at: int
    total: int
    used: int
    name: str
    proxies_count: int
    is_active: bool
    prepaid: bool


class PackagesResponse(TypedDict):
    """Response from ``GET /dev-api/v2/packages/{api_key}``."""

    data: list[TrafficPackage]
    metadata: PaginationMetadata


class TrafficStatisticBucket(TypedDict):
    """Single time-bucket in traffic statistics."""

    t: int
    traffic: int


class TrafficStatisticsResponse(TypedDict):
    """Response from ``GET /dev-api/v2/traffic-statistics/{api_key}``."""

    data: list[TrafficStatisticBucket]
    total: int


class PackageCountriesResponse(TypedDict):
    """Response from ``GET /dev-api/v2/package/countries/{api_key}``."""

    data: list[str]


class CityItem(TypedDict):
    """City item inside a region."""

    id: int
    name: str


class RegionItem(TypedDict):
    """Region item with nested cities."""

    id: int
    name: str
    country: str
    cities: list[CityItem]


class PackageRegionsAndCitiesResponse(TypedDict):
    """Response from ``GET /dev-api/v2/package/regions-and-cities/{api_key}``."""

    data: list[RegionItem]

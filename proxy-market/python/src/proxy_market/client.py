import os
from collections.abc import Sequence
from typing import Any
from urllib.parse import quote

import httpx

from .errors import (
    ProxyMarketError,
    ProxyMarketLowBalanceError,
    create_proxy_market_error,
)
from .types import (
    BalanceResponse,
    BuyProxiesResponse,
    BuyTrafficResponse,
    ChangeRotationResponse,
    PackageCountriesResponse,
    PackageRegionsAndCitiesResponse,
    PackagesResponse,
    ProlongProxiesResponse,
    ProxiesListResponse,
    ProxyBuyTypeV1,
    ProxyCategory,
    ProxyDurationV1,
    ProxyDurationV2,
    ProxySortOrder,
    ProxySpeedV1,
    ProxyTariffType,
    PurposesResponse,
    SearchProductsResponse,
    TrafficPricesResponse,
    TrafficStatisticsResponse,
)

DEFAULT_BASE_URL = "https://api.dashboard.proxy.market"


class ProxyMarket:
    """Synchronous client for the Proxy Market API.

    Attributes:
        api_key: Proxy Market API key.
        base_url: Base URL of the API.
    """

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        timeout: float = 30.0,
        user_agent: str | None = None,
    ) -> None:
        """Initializes the ProxyMarket client.

        Args:
            api_key: Proxy Market API key. Defaults to ``PROXY_MARKET_API_KEY``
                environment variable.
            base_url: Base URL for the API.
                Defaults to ``https://api.dashboard.proxy.market``.
            timeout: Timeout in seconds for HTTP requests. Defaults to ``30.0``.
            user_agent: Custom ``User-Agent`` header string.

        Examples:
            >>> from proxy_market import ProxyMarket
            >>> client = ProxyMarket(api_key="your_api_key")
            >>> balance = client.get_balance()
            >>> print(balance["balance"])
        """
        self.api_key = api_key or os.environ.get("PROXY_MARKET_API_KEY")
        self.base_url = (base_url or DEFAULT_BASE_URL).rstrip("/")
        ua = user_agent or "proxy-market/0.1.0"

        self._client = httpx.Client(
            base_url=self.base_url,
            timeout=timeout,
            headers={
                "User-Agent": ua,
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        )

    def close(self) -> None:
        """Closes the underlying HTTP client session."""
        self._client.close()

    def __enter__(self) -> "ProxyMarket":
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def _require_api_key(self) -> str:
        if not self.api_key:
            raise ProxyMarketError(
                "API key is required. Pass api_key or set PROXY_MARKET_API_KEY."
            )
        return quote(self.api_key, safe="")

    def _request(
        self,
        method: str,
        path_template: str,
        params: dict[str, Any] | None = None,
        json_data: dict[str, Any] | None = None,
    ) -> Any:
        encoded_key = self._require_api_key()
        path = path_template.replace("{api_key}", encoded_key)
        clean_params = (
            {k: v for k, v in params.items() if v is not None} if params else None
        )

        try:
            response = self._client.request(
                method,
                path,
                params=clean_params,
                json=json_data,
            )

            if not response.content:
                data: Any = {}
            else:
                try:
                    data = response.json()
                except Exception:
                    data = response.text

            if response.status_code >= 400:
                raise create_proxy_market_error(
                    status_code=response.status_code,
                    data=data,
                    fallback_message=f"HTTP {response.status_code} error",
                )

            if isinstance(data, dict) and data.get("success") is False:
                if data.get("code") == "LOW_BALANCE":
                    raw_balance = data.get("balance")
                    balance = (
                        float(raw_balance)
                        if isinstance(raw_balance, (int, float))
                        else None
                    )
                    raise ProxyMarketLowBalanceError(
                        message="Insufficient balance (LOW_BALANCE)",
                        balance=balance,
                        status_code=response.status_code,
                        response_body=data,
                    )
                raise create_proxy_market_error(
                    status_code=response.status_code,
                    data=data,
                    fallback_message="Proxy Market API returned success=false",
                )

            return data
        except ProxyMarketError:
            raise
        except httpx.HTTPError as exc:
            raise ProxyMarketError(str(exc)) from exc

    def get_balance(self) -> BalanceResponse:
        """Retrieves the current account balance.

        Returns:
            Dictionary containing the current ``balance``.

        Examples:
            >>> res = client.get_balance()
            >>> print(res["balance"])
        """
        return self._request("GET", "/dev-api/balance/{api_key}")

    def get_proxies(
        self,
        *,
        type: ProxyTariffType | None = None,
        proxy_type: ProxyCategory | None = None,
        page: int | None = None,
        page_size: int | None = None,
        sort: ProxySortOrder | None = None,
        package_id: int | None = None,
        order_id: int | None = None,
    ) -> ProxiesListResponse:
        """Retrieves the list of purchased proxies with optional filtering.

        Args:
            type: Tariff filter (``ipv4``, ``ipv4-shared``, ``ipv6``, ``all``).
            proxy_type: Proxy category (``mobile``, ``server``, ``resident``).
                Not required when ``package_id`` is provided.
            page: Page number.
            page_size: Number of proxies per page.
            sort: Sort order (``0`` = newest first, ``1`` = oldest first).
            package_id: Traffic package ID.
            order_id: Order ID.

        Returns:
            Proxy list response with pagination totals and balance.

        Examples:
            >>> res = client.get_proxies(type="ipv4", proxy_type="server", page=1, page_size=10)
            >>> print(len(res["list"]["data"]))
        """
        payload: dict[str, Any] = {}
        if type is not None:
            payload["type"] = type
        if proxy_type is not None:
            payload["proxy_type"] = proxy_type
        if page is not None:
            payload["page"] = page
        if page_size is not None:
            payload["page_size"] = page_size
        if sort is not None:
            payload["sort"] = sort
        if package_id is not None:
            payload["package_id"] = package_id
        if order_id is not None:
            payload["order_id"] = order_id

        return self._request("POST", "/dev-api/list/{api_key}", json_data=payload)

    def buy_proxies(
        self,
        *,
        count: int | None = None,
        duration: ProxyDurationV1 | None = None,
        type: ProxyBuyTypeV1 | None = None,
        country: str | None = None,
        promocode: str | None = None,
        speed: ProxySpeedV1 | None = None,
    ) -> BuyProxiesResponse:
        """Purchases proxies using the v1 billing endpoint.

        Args:
            count: Number of proxies to buy.
            duration: Rental duration in days (30, 60, 90, 180, or 360).
            type: Proxy IP version (``100`` = IPv4, ``101`` = IPv6).
            country: Country code (e.g. ``"ru"``).
            promocode: Optional promo code.
            speed: Speed tier for IPv6 proxies (1 = 0.75 MB, 2 = 5 MB, 3 = 15 MB).

        Returns:
            Purchase result with ``order_id`` and remaining ``balance``.

        Examples:
            >>> order = client.buy_proxies(count=1, duration=30, type=100, country="ru")
            >>> print(order["order_id"])
        """
        billing: dict[str, Any] = {}
        if count is not None:
            billing["count"] = count
        if duration is not None:
            billing["duration"] = duration
        if type is not None:
            billing["type"] = type
        if country is not None:
            billing["country"] = country
        if promocode is not None:
            billing["promocode"] = promocode
        if speed is not None:
            billing["speed"] = speed

        return self._request(
            "POST",
            "/dev-api/buy-proxy/{api_key}",
            json_data={"PurchaseBilling": billing},
        )

    def prolong_proxies(
        self,
        *,
        proxies: str | Sequence[int],
        duration: ProxyDurationV1 | None = None,
        promocode: str | None = None,
    ) -> ProlongProxiesResponse:
        """Prolongs (extends) one or more existing proxies.

        Args:
            proxies: Comma-separated proxy IDs or a sequence of proxy IDs.
            duration: Extension duration in days (30, 60, 90, 180, or 360).
            promocode: Optional promo code.

        Returns:
            Prolongation result and remaining ``balance``.

        Examples:
            >>> res = client.prolong_proxies(proxies=[1, 2, 3], duration=30)
            >>> print(res["balance"])
        """
        proxies_str = (
            proxies if isinstance(proxies, str) else ",".join(str(p) for p in proxies)
        )
        form: dict[str, Any] = {"proxies": proxies_str}
        if duration is not None:
            form["duration"] = duration
        if promocode is not None:
            form["promocode"] = promocode

        return self._request(
            "POST",
            "/dev-api/prolong/{api_key}",
            json_data={"ProlongationForm": form},
        )

    def change_rotation(self, *, id: int, rotate: int) -> ChangeRotationResponse:
        """Changes the automatic IP rotation period of a proxy.

        Args:
            id: Proxy ID.
            rotate: New rotation interval in minutes (``0`` = once a day,
                ``2..60`` = every N minutes).

        Returns:
            Updated rotation settings.

        Examples:
            >>> res = client.change_rotation(id=1, rotate=15)
            >>> print(res["rotation_settings"]["rotate"])
        """
        return self._request(
            "POST",
            "/dev-api/change-rotation/{api_key}",
            json_data={"id": id, "rotate": rotate},
        )

    def search_products(
        self,
        *,
        country: str | None = None,
        product_type: str | None = None,
        proxy_type: str | None = None,
        duration: int | None = None,
        page: int | None = None,
        per_page: int | None = None,
    ) -> SearchProductsResponse:
        """Searches available proxy products and their pricing tiers (v2).

        Args:
            country: Country code filter.
            product_type: Product type filter (e.g. ``"server"``).
            proxy_type: Proxy type filter (e.g. ``"ipv4"``).
            duration: Duration filter in days.
            page: Page number.
            per_page: Number of products per page.

        Returns:
            Paginated list of products and pricing tiers.

        Examples:
            >>> products = client.search_products(
            ...     country="ru", proxy_type="ipv4", page=1, per_page=10
            ... )
            >>> print(products["data"])
        """
        return self._request(
            "GET",
            "/dev-api/v2/products/{api_key}",
            params={
                "country": country,
                "productType": product_type,
                "proxyType": proxy_type,
                "duration": duration,
                "page": page,
                "perPage": per_page,
            },
        )

    def get_purposes(self) -> PurposesResponse:
        """Retrieves the list of available proxy purposes (v2).

        Returns:
            Dictionary containing ``data`` list of purposes.

        Examples:
            >>> purposes = client.get_purposes()
            >>> print(purposes["data"])
        """
        return self._request("GET", "/dev-api/v2/purposes/{api_key}")

    def buy_proxies_v2(
        self,
        *,
        product_id: int,
        duration: ProxyDurationV2,
        count: int,
        promo_code: str | None = None,
    ) -> BuyProxiesResponse:
        """Purchases proxies by product ID using the v2 endpoint.

        Args:
            product_id: Tariff / product ID.
            duration: Rental duration in days.
            count: Number of proxies to purchase.
            promo_code: Optional promo code.

        Returns:
            Purchase result with ``order_id`` and remaining ``balance``.

        Examples:
            >>> order = client.buy_proxies_v2(product_id=123, duration=30, count=1)
            >>> print(order["order_id"])
        """
        payload: dict[str, Any] = {
            "productId": product_id,
            "duration": duration,
            "count": count,
        }
        if promo_code is not None:
            payload["promoCode"] = promo_code

        return self._request("POST", "/dev-api/v2/buy-proxies/{api_key}", json_data=payload)

    def get_traffic_prices(self) -> TrafficPricesResponse:
        """Retrieves the traffic price list (v2).

        Returns:
            Dictionary containing ``data`` list of traffic price tiers.

        Examples:
            >>> prices = client.get_traffic_prices()
            >>> print(prices["data"])
        """
        return self._request("GET", "/dev-api/v2/traffic-prices/{api_key}")

    def buy_traffic(
        self,
        *,
        traffic: int,
        promo_code: str | None = None,
    ) -> BuyTrafficResponse:
        """Purchases traffic in gigabytes (v2).

        Args:
            traffic: Amount of traffic in GB.
            promo_code: Optional promo code.

        Returns:
            Purchase result and remaining ``balance``.

        Examples:
            >>> res = client.buy_traffic(traffic=5)
            >>> print(res["balance"])
        """
        payload: dict[str, Any] = {"traffic": traffic}
        if promo_code is not None:
            payload["promoCode"] = promo_code

        return self._request("POST", "/dev-api/v2/buy-traffic/{api_key}", json_data=payload)

    def get_packages(
        self,
        *,
        page: int | None = None,
        per_page: int | None = None,
    ) -> PackagesResponse:
        """Retrieves the list of traffic packages (v2).

        Args:
            page: Page number.
            per_page: Number of packages per page.

        Returns:
            Paginated list of traffic packages.

        Examples:
            >>> packages = client.get_packages(page=1, per_page=10)
            >>> print(packages["data"])
        """
        return self._request(
            "GET",
            "/dev-api/v2/packages/{api_key}",
            params={"page": page, "perPage": per_page},
        )

    def get_traffic_statistics(
        self,
        *,
        proxy_type: ProxyCategory,
        from_date: str,
        to_date: str,
        package_id: int | None = None,
    ) -> TrafficStatisticsResponse:
        """Retrieves traffic usage statistics for a date range (v2).

        Args:
            proxy_type: Proxy category (``resident``, ``mobile``, ``server``).
            from_date: Start date of the statistics period (e.g. ``"2024-01-01"``).
            to_date: End date of the statistics period (e.g. ``"2024-01-31"``).
            package_id: Optional traffic package ID filter.

        Returns:
            Time-series traffic usage buckets and total bytes.

        Examples:
            >>> stats = client.get_traffic_statistics(
            ...     proxy_type="resident",
            ...     from_date="2024-01-01",
            ...     to_date="2024-01-31",
            ... )
            >>> print(stats["total"])
        """
        return self._request(
            "GET",
            "/dev-api/v2/traffic-statistics/{api_key}",
            params={
                "proxy_type": proxy_type,
                "package_id": package_id,
                "from": from_date,
                "to": to_date,
            },
        )

    def get_package_countries(self) -> PackageCountriesResponse:
        """Retrieves available countries for creating a proxy in a package (v2).

        Returns:
            Dictionary containing ``data`` list of country codes.

        Examples:
            >>> countries = client.get_package_countries()
            >>> print(countries["data"])
        """
        return self._request("GET", "/dev-api/v2/package/countries/{api_key}")

    def get_package_regions_and_cities(
        self,
        *,
        country: str | None = None,
    ) -> PackageRegionsAndCitiesResponse:
        """Retrieves available regions and cities for creating a proxy in a package (v2).

        Args:
            country: Optional country code filter.

        Returns:
            Dictionary containing ``data`` list of regions and nested cities.

        Examples:
            >>> regions = client.get_package_regions_and_cities(country="ru")
            >>> print(regions["data"])
        """
        return self._request(
            "GET",
            "/dev-api/v2/package/regions-and-cities/{api_key}",
            params={"country": country},
        )

    def create_package_proxy(
        self,
        *,
        package_id: int,
        country: str,
        rotation: int,
        region_id: int | None = None,
        city_id: int | None = None,
        ip_auth: str | None = None,
    ) -> Any:
        """Creates a new proxy inside a traffic package (v2).

        Args:
            package_id: Traffic package ID.
            country: Country code.
            rotation: Rotation mode (``-1`` = sticky session, ``0`` = every request,
                ``1..60`` = every N minutes).
            region_id: Optional region ID.
            city_id: Optional city ID.
            ip_auth: Optional IP/subnet authentication (comma-separated).

        Returns:
            Raw API response (empty dict on 200 OK).

        Examples:
            >>> client.create_package_proxy(package_id=1, country="af", rotation=0)
        """
        payload: dict[str, Any] = {
            "packageId": package_id,
            "country": country,
            "rotation": rotation,
        }
        if region_id is not None:
            payload["regionId"] = region_id
        if city_id is not None:
            payload["cityId"] = city_id
        if ip_auth is not None:
            payload["ipAuth"] = ip_auth

        return self._request(
            "POST",
            "/dev-api/v2/package/create-proxy/{api_key}",
            json_data=payload,
        )

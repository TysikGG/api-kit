import os
from typing import Any
from urllib.parse import quote

import httpx

from .errors import Q2IPError, create_q2ip_error
from .types import (
    GatesStatusResponse,
    PublicCountriesResponse,
    Q2IPPool,
    ShopBuyResponse,
)

DEFAULT_BASE_URL = "https://q2ip.com"


class Q2IP:
    """Synchronous client for the q2ip.com Proxy & Reseller API.

    Attributes:
        api_key: q2ip.com Bearer token.
        base_url: Base URL of the API.
    """

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        timeout: float = 120.0,
        user_agent: str | None = None,
        accept_language: str | None = None,
    ) -> None:
        """Initializes the Q2IP client.

        Args:
            api_key: q2ip.com Bearer token. Defaults to ``Q2IP_API_KEY`` env var.
            base_url: Base URL for the API. Defaults to ``https://q2ip.com``.
            timeout: Request timeout in seconds. Defaults to ``120.0``.
            user_agent: Custom ``User-Agent`` header string.
            accept_language: Optional ``Accept-Language`` header for error localization.

        Examples:
            >>> from q2ip import Q2IP
            >>> client = Q2IP(api_key="Q2-...")
            >>> countries = client.get_public_countries()
            >>> print(countries["total"])
        """
        self.api_key = api_key or os.environ.get("Q2IP_API_KEY")
        self.base_url = (base_url or DEFAULT_BASE_URL).rstrip("/")
        ua = user_agent or "q2ip/0.1.0"

        headers: dict[str, str] = {
            "User-Agent": ua,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        if accept_language:
            headers["Accept-Language"] = accept_language

        self._client = httpx.Client(
            base_url=self.base_url,
            timeout=timeout,
            headers=headers,
        )

    def close(self) -> None:
        """Closes the underlying HTTP client session."""
        self._client.close()

    def __enter__(self) -> "Q2IP":
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_data: dict[str, Any] | None = None,
        auth: bool = True,
        expect_text: bool = False,
    ) -> Any:
        headers: dict[str, str] = {}
        if auth:
            if not self.api_key:
                raise Q2IPError(
                    "API key is required. Pass api_key or set Q2IP_API_KEY."
                )
            headers["Authorization"] = f"Bearer {self.api_key}"

        clean_params = (
            {k: v for k, v in params.items() if v is not None} if params else None
        )

        try:
            response = self._client.request(
                method,
                path,
                params=clean_params,
                json=json_data,
                headers=headers,
            )

            retry_after = response.headers.get("retry-after")

            if expect_text and response.status_code < 400:
                return response.text

            if not response.content:
                data: Any = {}
            else:
                try:
                    data = response.json()
                except Exception:
                    data = response.text

            if response.status_code >= 400:
                raise create_q2ip_error(
                    status_code=response.status_code,
                    data=data,
                    fallback_message=f"HTTP {response.status_code} error",
                    retry_after_header=retry_after,
                )

            if isinstance(data, dict) and data.get("ok") is False:
                raise create_q2ip_error(
                    status_code=response.status_code,
                    data=data,
                    fallback_message="q2ip API returned ok=false",
                    retry_after_header=retry_after,
                )

            return data
        except Q2IPError:
            raise
        except httpx.HTTPError as exc:
            raise Q2IPError(str(exc)) from exc

    # ------------------------------------------------------------------
    # Public & Catalog (Per IP)
    # ------------------------------------------------------------------

    def get_public_countries(self) -> PublicCountriesResponse:
        """Lists countries with live proxy counts and prices (no API key required).

        Examples:
            >>> res = client.get_public_countries()
            >>> print(res["total"])
        """
        return self._request("GET", "/api/public/countries", auth=False)

    def search_catalog(
        self, *, q: str, pool: Q2IPPool | None = None, **extra: Any
    ) -> dict[str, Any]:
        """Searches countries, cities, and networks in the catalog.

        Examples:
            >>> res = client.search_catalog(q="berlin")
        """
        return self._request(
            "GET",
            "/api/catalog/search",
            params={"q": q, "pool": pool, **extra},
        )

    def get_catalog_options(
        self,
        *,
        level: str,
        country: str | None = None,
        state: str | None = None,
        city: str | None = None,
        pool: Q2IPPool | None = None,
        **extra: Any,
    ) -> dict[str, Any]:
        """Lists available filter values for one catalog level.

        Examples:
            >>> res = client.get_catalog_options(level="city", country="DE")
        """
        return self._request(
            "GET",
            "/api/catalog/options",
            params={
                "level": level,
                "country": country,
                "state": state,
                "city": city,
                "pool": pool,
                **extra,
            },
        )

    def get_catalog_ips(self, **params: Any) -> dict[str, Any]:
        """Lists live IP addresses matching the given filter.

        Examples:
            >>> res = client.get_catalog_ips(country="DE", city="Berlin")
        """
        return self._request("GET", "/api/catalog/ips", params=params)

    def quote_shop(self, **body: Any) -> dict[str, Any]:
        """Prices a basket of proxies before charging.

        Examples:
            >>> quote = client.quote_shop(country="US", count=10)
        """
        return self._request("POST", "/api/shop/quote", json_data=body)

    def buy_proxies(self, **body: Any) -> ShopBuyResponse:
        """Buys N addresses under a filter or by ``refs``.

        Examples:
            >>> order = client.buy_proxies(country="DE", city="Berlin", count=1)
        """
        return self._request("POST", "/api/shop/buy", json_data=body)

    def get_proxies(self, **params: Any) -> dict[str, Any]:
        """Lists your purchased proxies with remaining TTL.

        Examples:
            >>> res = client.get_proxies(status="active")
        """
        return self._request("GET", "/api/shop/proxies", params=params)

    def export_proxies(self, **params: Any) -> str | dict[str, Any]:
        """Exports your proxies as text, CSV, or JSON.

        Examples:
            >>> csv_text = client.export_proxies(format="csv")
        """
        is_json = params.get("format") == "json"
        return self._request(
            "GET",
            "/api/shop/proxies/export",
            params=params,
            expect_text=not is_json,
        )

    def check_proxies(self, **body: Any) -> dict[str, Any]:
        """Checks purchased proxies against the internet.

        Examples:
            >>> res = client.check_proxies(ids=[1, 2])
        """
        return self._request("POST", "/api/shop/proxies/check", json_data=body)

    # ------------------------------------------------------------------
    # Eco per GB (/api/traffic/*)
    # ------------------------------------------------------------------

    def get_traffic_config(self) -> dict[str, Any]:
        """Retrieves Eco per-GB plan config, price, countries, and limits.

        Examples:
            >>> cfg = client.get_traffic_config()
        """
        return self._request("GET", "/api/traffic/config")

    def generate_traffic_proxies(self, **body: Any) -> dict[str, Any]:
        """Builds Eco per-GB proxy lines under a filter.

        Examples:
            >>> res = client.generate_traffic_proxies(
            ...     kind="sticky", country="DE", sessionMin=45, count=10
            ... )
        """
        return self._request("POST", "/api/traffic/generate", json_data=body)

    def change_traffic_password(self, **body: Any) -> dict[str, Any]:
        """Changes the Eco per-GB access password.

        Examples:
            >>> res = client.change_traffic_password()
        """
        return self._request("POST", "/api/traffic/password", json_data=body)

    def get_traffic_usage(self, **params: Any) -> dict[str, Any]:
        """Retrieves Eco per-GB traffic usage by day.

        Examples:
            >>> usage = client.get_traffic_usage(days=30)
        """
        return self._request("GET", "/api/traffic/usage", params=params)

    def get_eco_locations(self) -> Any:
        """Retrieves Eco locations (countries, regions, cities) as JSON.

        Examples:
            >>> geo = client.get_eco_locations()
        """
        return self._request("GET", "/api/docs/eco-locations.json")

    # ------------------------------------------------------------------
    # Ports (/api/ports/* & /api/changeIP)
    # ------------------------------------------------------------------

    def get_ports_config(self) -> dict[str, Any]:
        """Retrieves Ports configuration: endpoint, price, countries, limits, groups.

        Examples:
            >>> cfg = client.get_ports_config()
        """
        return self._request("GET", "/api/ports/config")

    def list_ports(self, **params: Any) -> dict[str, Any]:
        """Lists your ports with per-port usage.

        Examples:
            >>> ports = client.list_ports()
        """
        return self._request("GET", "/api/ports/list", params=params)

    def create_ports(self, **body: Any) -> dict[str, Any]:
        """Creates ports in bulk.

        Examples:
            >>> res = client.create_ports(count=5, name="farm", country="DE", rotate="link")
        """
        return self._request("POST", "/api/ports/create", json_data=body)

    def update_ports(self, **body: Any) -> dict[str, Any]:
        """Edits one port or a batch of ports.

        Examples:
            >>> res = client.update_ports(id=1, name="updated")
        """
        return self._request("POST", "/api/ports/update", json_data=body)

    def rotate_ports(self, *, ids: list[str | int], **extra: Any) -> dict[str, Any]:
        """Rotates the external IP of one or more ports.

        Examples:
            >>> res = client.rotate_ports(ids=[1, 2])
        """
        return self._request(
            "POST", "/api/ports/rotate", json_data={"ids": ids, **extra}
        )

    def delete_ports(self, *, ids: list[str | int], **extra: Any) -> dict[str, Any]:
        """Deletes one or more ports.

        Examples:
            >>> res = client.delete_ports(ids=[1, 2])
        """
        return self._request(
            "POST", "/api/ports/delete", json_data={"ids": ids, **extra}
        )

    def export_ports(self, **body: Any) -> Any:
        """Exports ports in any supported format.

        Examples:
            >>> res = client.export_ports(format="antidetect", addr="ip")
        """
        return self._request("POST", "/api/ports/export", json_data=body)

    def manage_port_groups(self, **body: Any) -> dict[str, Any]:
        """Adds, renames, or deletes port groups.

        Examples:
            >>> res = client.manage_port_groups(action="add", name="team-a")
        """
        return self._request("POST", "/api/ports/groups", json_data=body)

    def change_port_ip(self, credentials: str) -> str:
        """Changes a port's external IP by ``LOGIN:PASSWORD`` link (no key required).

        Examples:
            >>> result = client.change_port_ip("LOGIN:PASSWORD")
        """
        return self._request(
            "GET",
            f"/api/changeIP?{credentials}",
            auth=False,
            expect_text=True,
        )

    # ------------------------------------------------------------------
    # Servers / Gates
    # ------------------------------------------------------------------

    def get_gates(self) -> dict[str, Any]:
        """Lists connection servers, status, and auto-choice metadata.

        Examples:
            >>> gates = client.get_gates()
        """
        return self._request("GET", "/api/gates")

    def get_gates_status(self) -> GatesStatusResponse:
        """Lists server domains, IPs, and online status for scripts.

        Examples:
            >>> status = client.get_gates_status()
        """
        return self._request("GET", "/api/gates/status")

    # ------------------------------------------------------------------
    # Account (/api/me/* & /api/docs/agent.md)
    # ------------------------------------------------------------------

    def get_me(self) -> dict[str, Any]:
        """Retrieves your account profile, balance, and statistics.

        Examples:
            >>> me = client.get_me()
        """
        return self._request("GET", "/api/me")

    def get_transactions(self, **params: Any) -> dict[str, Any]:
        """Retrieves the balance transaction ledger.

        Examples:
            >>> tx = client.get_transactions()
        """
        return self._request("GET", "/api/me/transactions", params=params)

    def topup(self, *, amount: float, method: str, **extra: Any) -> dict[str, Any]:
        """Creates a balance top-up invoice.

        Examples:
            >>> inv = client.topup(amount=10, method="crypto")
        """
        return self._request(
            "POST",
            "/api/me/topup",
            json_data={"amount": amount, "method": method, **extra},
        )

    def get_invoices(self, **params: Any) -> dict[str, Any]:
        """Lists top-up invoices and their state.

        Examples:
            >>> invoices = client.get_invoices()
        """
        return self._request("GET", "/api/me/invoices", params=params)

    def get_sessions(self) -> dict[str, Any]:
        """Lists active sessions of the account.

        Examples:
            >>> sessions = client.get_sessions()
        """
        return self._request("GET", "/api/me/sessions")

    def reveal_token(self) -> dict[str, Any]:
        """Reveals your own access token.

        Examples:
            >>> res = client.reveal_token()
        """
        return self._request("POST", "/api/me/token/reveal", json_data={})

    def get_agent_docs(self) -> str:
        """Downloads the AI agent API guide in Markdown format.

        Examples:
            >>> md = client.get_agent_docs()
        """
        return self._request("GET", "/api/docs/agent.md", expect_text=True)

    # ------------------------------------------------------------------
    # Sub-accounts (/api/sub/*)
    # ------------------------------------------------------------------

    def get_sub_status(self) -> dict[str, Any]:
        """Checks sub-account reseller access status.

        Examples:
            >>> status = client.get_sub_status()
        """
        return self._request("GET", "/api/sub/status")

    def open_sub_access(self) -> dict[str, Any]:
        """Opens sub-account reseller access when eligible.

        Examples:
            >>> res = client.open_sub_access()
        """
        return self._request("POST", "/api/sub/open", json_data={})

    def create_sub_accounts(self, **body: Any) -> dict[str, Any]:
        """Creates one or more Eco sub-accounts with an initial GB balance.

        Examples:
            >>> res = client.create_sub_accounts(count=1, gb=5, name="customer-42")
        """
        return self._request("POST", "/api/sub/create", json_data=body)

    def topup_sub_account(self, **body: Any) -> dict[str, Any]:
        """Tops up an existing sub-account in whole GB.

        Examples:
            >>> res = client.topup_sub_account(id="rs_123", gb=10)
        """
        return self._request("POST", "/api/sub/topup", json_data=body)

    def generate_sub_proxies(self, **body: Any) -> dict[str, Any]:
        """Generates proxy lines for a sub-account.

        Examples:
            >>> res = client.generate_sub_proxies(id="rs_123", country="US", count=10)
        """
        return self._request("POST", "/api/sub/generate", json_data=body)

    def update_sub_account(self, **body: Any) -> dict[str, Any]:
        """Updates a sub-account's name or ban status.

        Examples:
            >>> res = client.update_sub_account(id="rs_123", banned=True)
        """
        return self._request("POST", "/api/sub/update", json_data=body)

    def reset_sub_password(self, *, id: str) -> dict[str, Any]:
        """Rotates the password of a sub-account.

        Examples:
            >>> res = client.reset_sub_password(id="rs_123")
        """
        return self._request("POST", "/api/sub/password", json_data={"id": id})

    def delete_sub_account(self, *, id: str, burn: bool | None = None) -> dict[str, Any]:
        """Deletes a sub-account.

        Examples:
            >>> res = client.delete_sub_account(id="rs_123", burn=True)
        """
        payload: dict[str, Any] = {"id": id}
        if burn is not None:
            payload["burn"] = burn
        return self._request("POST", "/api/sub/delete", json_data=payload)

    def purge_sub_accounts(self, *, scope: str) -> dict[str, Any]:
        """Purges sub-accounts matching a scope.

        Examples:
            >>> res = client.purge_sub_accounts(scope="empty")
        """
        return self._request("POST", "/api/sub/purge", json_data={"scope": scope})

    def list_sub_accounts(self, **params: Any) -> dict[str, Any]:
        """Lists sub-accounts with optional status, page, and sort filters.

        Examples:
            >>> res = client.list_sub_accounts(status="active", page=1)
        """
        return self._request("GET", "/api/sub/list", params=params)

    def get_sub_account(self, id: str) -> dict[str, Any]:
        """Retrieves a single sub-account by ID.

        Examples:
            >>> res = client.get_sub_account("rs_123")
        """
        return self._request("GET", "/api/sub/get", params={"id": id})

    def get_sub_usage(self, *, id: str, days: int | None = None) -> dict[str, Any]:
        """Retrieves traffic usage for a specific sub-account.

        Examples:
            >>> res = client.get_sub_usage(id="rs_123", days=30)
        """
        return self._request("GET", "/api/sub/usage", params={"id": id, "days": days})

    def get_sub_stats(self, *, days: int | None = None) -> dict[str, Any]:
        """Retrieves aggregated sub-account statistics.

        Examples:
            >>> res = client.get_sub_stats(days=30)
        """
        return self._request("GET", "/api/sub/stats", params={"days": days})

    def export_sub_accounts(self, **params: Any) -> str | dict[str, Any]:
        """Exports sub-accounts in CSV or another supported format.

        Examples:
            >>> csv_text = client.export_sub_accounts(format="csv")
        """
        is_json = params.get("format") == "json"
        return self._request(
            "GET",
            "/api/sub/export",
            params=params,
            expect_text=not is_json,
        )

    # ------------------------------------------------------------------
    # Optimal Pool (/api/optimal/*)
    # ------------------------------------------------------------------

    def get_optimal_config(self) -> dict[str, Any]:
        """Retrieves Optimal pool configuration.

        Examples:
            >>> cfg = client.get_optimal_config()
        """
        return self._request("GET", "/api/optimal/config")

    def get_optimal_geo(self, country: str) -> dict[str, Any]:
        """Retrieves regions, cities, and ASNs for a country in the Optimal pool.

        Examples:
            >>> geo = client.get_optimal_geo("bg")
        """
        return self._request("GET", f"/api/optimal/geo/{quote(country, safe='')}")

    def search_optimal_places(
        self, *, q: str, limit: int | None = None
    ) -> dict[str, Any]:
        """Searches cities or regions in the Optimal pool.

        Examples:
            >>> places = client.search_optimal_places(q="burgas")
        """
        return self._request(
            "GET",
            "/api/optimal/places",
            params={"q": q, "limit": limit},
        )

    def generate_optimal_proxies(self, **body: Any) -> dict[str, Any]:
        """Builds proxy lines for the Optimal pool.

        Examples:
            >>> res = client.generate_optimal_proxies(country="bg", count=5)
        """
        return self._request("POST", "/api/optimal/generate", json_data=body)

    # ------------------------------------------------------------------
    # Regular Pool (/api/regular/*)
    # ------------------------------------------------------------------

    def get_regular_config(self) -> dict[str, Any]:
        """Retrieves Regular pool configuration.

        Examples:
            >>> cfg = client.get_regular_config()
        """
        return self._request("GET", "/api/regular/config")

    def get_regular_locations(self, **params: Any) -> dict[str, Any]:
        """Lists countries, regions, cities, ZIPs, and ASNs in the Regular pool.

        Examples:
            >>> locs = client.get_regular_locations(
            ...     pool="residential", level="cities", country="us"
            ... )
        """
        return self._request("GET", "/api/regular/locations", params=params)

    def buy_regular_traffic(self, **body: Any) -> dict[str, Any]:
        """Buys GB of a Regular pool proxy type from your balance.

        Examples:
            >>> res = client.buy_regular_traffic(pool="residential", gb=5)
        """
        return self._request("POST", "/api/regular/buy", json_data=body)

    def generate_regular_proxies(self, **body: Any) -> dict[str, Any]:
        """Builds proxy lines for the Regular pool.

        Examples:
            >>> res = client.generate_regular_proxies(
            ...     pool="residential", country="us", count=5
            ... )
        """
        return self._request("POST", "/api/regular/generate", json_data=body)

    def get_regular_balances(self) -> dict[str, Any]:
        """Retrieves GB remaining by type in the Regular pool.

        Examples:
            >>> balances = client.get_regular_balances()
        """
        return self._request("GET", "/api/regular/balances")

    def get_regular_orders(self, **params: Any) -> dict[str, Any]:
        """Lists your Regular pool GB purchase orders.

        Examples:
            >>> orders = client.get_regular_orders()
        """
        return self._request("GET", "/api/regular/orders", params=params)

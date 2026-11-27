import os

import pytest
from pytest_httpx import HTTPXMock

from proxy_market import (
    ProxyMarket,
    ProxyMarketBadRequestError,
    ProxyMarketError,
    ProxyMarketForbiddenError,
    ProxyMarketLowBalanceError,
)

API_KEY = "test_api_key"
BASE_URL = "https://api.dashboard.proxy.market"


@pytest.fixture
def client() -> ProxyMarket:
    with ProxyMarket(api_key=API_KEY) as c:
        yield c


def test_missing_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PROXY_MARKET_API_KEY", raising=False)
    with ProxyMarket() as no_key_client:
        with pytest.raises(ProxyMarketError, match="API key is required"):
            no_key_client.get_balance()


def test_get_balance_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/balance/{API_KEY}",
        json={"balance": 42.5},
    )
    res = client.get_balance()
    assert res["balance"] == 42.5


def test_get_balance_forbidden(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/balance/{API_KEY}",
        status_code=403,
        json={"name": "Forbidden", "message": "Invalid api_key", "code": 0, "status": 403},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.get_balance()


def test_get_proxies_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/list/{API_KEY}",
        json={
            "success": True,
            "balance": 1.5,
            "list": {
                "error": False,
                "total": 1,
                "page_size": 10,
                "data": [
                    {
                        "id": 1,
                        "ip": "127.0.0.1",
                        "ip_out": "2ad2::1212::23c1::93wq",
                        "http_port": 80,
                        "socks_port": 81,
                        "login": "test_login",
                        "password": "test_password",
                        "comment": "For purchase testing",
                        "country": "ru",
                        "expires_at": "2030-01-01",
                        "is_hidden": 0,
                        "attached_ip": "127.0.0.1",
                        "bought_at": "2021-08-01 20:00:00",
                        "type": "ipv4",
                        "proxy_type": "server",
                        "rotation_settings": None,
                    }
                ],
            },
        },
    )
    res = client.get_proxies(type="ipv4", proxy_type="server", page=1, page_size=10)
    assert res["success"] is True
    assert len(res["list"]["data"]) == 1
    assert res["list"]["data"][0]["id"] == 1


def test_get_proxies_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/list/{API_KEY}",
        status_code=400,
        json={"message": "The limit field is required."},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.get_proxies()


def test_buy_proxies_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/buy-proxy/{API_KEY}",
        match_json={"PurchaseBilling": {"count": 1, "duration": 30, "type": 101, "country": "ru"}},
        json={"success": True, "balance": 10.5, "order_id": 99},
    )
    res = client.buy_proxies(count=1, duration=30, type=101, country="ru")
    assert res["order_id"] == 99
    assert res["balance"] == 10.5


def test_buy_proxies_low_balance(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/buy-proxy/{API_KEY}",
        json={"success": False, "balance": 0.5, "code": "LOW_BALANCE"},
    )
    with pytest.raises(ProxyMarketLowBalanceError) as exc_info:
        client.buy_proxies(count=1, duration=30, type=100)
    assert exc_info.value.balance == 0.5


def test_prolong_proxies_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/prolong/{API_KEY}",
        match_json={"ProlongationForm": {"proxies": "1,2,3", "duration": 30}},
        json={"success": True, "balance": 8.0},
    )
    res = client.prolong_proxies(proxies=[1, 2, 3], duration=30)
    assert res["success"] is True
    assert res["balance"] == 8.0


def test_prolong_proxies_forbidden(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/prolong/{API_KEY}",
        status_code=403,
        json={"name": "Forbidden", "message": "Invalid api_key", "code": 0, "status": 403},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.prolong_proxies(proxies="1")


def test_change_rotation_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/change-rotation/{API_KEY}",
        match_json={"id": 1, "rotate": 15},
        json={
            "success": True,
            "rotation_settings": {
                "rotate": 15,
                "rotate_min": 5,
                "rotate_max": 60,
                "rotate_can_change": True,
                "can_disable": True,
            },
        },
    )
    res = client.change_rotation(id=1, rotate=15)
    assert res["rotation_settings"]["rotate"] == 15


def test_change_rotation_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/change-rotation/{API_KEY}",
        status_code=400,
        json={"message": "Choose another period"},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.change_rotation(id=1, rotate=15)


def test_search_products_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/products/{API_KEY}?country=ru&page=1&perPage=10",
        json={
            "data": [
                {
                    "id": 1,
                    "country": "ru",
                    "hasRotation": False,
                    "rotationPeriod": "",
                    "speed": "100",
                    "totalOver": "",
                    "proxyType": "ipv4",
                    "productType": "server",
                    "prices": [{"productId": 1, "count": 10, "price": 300, "duration": 30}],
                }
            ],
            "metadata": {"page": 1, "perPage": 10, "lastPage": 1, "total": 1},
        },
    )
    res = client.search_products(country="ru", page=1, per_page=10)
    assert len(res["data"]) == 1
    assert res["metadata"]["total"] == 1


def test_search_products_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/products/{API_KEY}",
        status_code=400,
        json={"message": "The limit field is required."},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.search_products()


def test_get_purposes_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/purposes/{API_KEY}",
        json={"data": [{"id": 1, "name": "For all sites", "name_en": "For all sites"}]},
    )
    res = client.get_purposes()
    assert res["data"][0]["id"] == 1


def test_get_purposes_forbidden(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/purposes/{API_KEY}",
        status_code=403,
        json={"message": "Invalid api_key"},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.get_purposes()


def test_buy_proxies_v2_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/buy-proxies/{API_KEY}",
        match_json={"productId": 123, "duration": 30, "count": 1},
        json={"success": True, "balance": 50, "order_id": 202},
    )
    res = client.buy_proxies_v2(product_id=123, duration=30, count=1)
    assert res["order_id"] == 202


def test_buy_proxies_v2_low_balance(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/buy-proxies/{API_KEY}",
        json={"success": False, "balance": 0, "code": "LOW_BALANCE"},
    )
    with pytest.raises(ProxyMarketLowBalanceError):
        client.buy_proxies_v2(product_id=123, duration=30, count=1)


def test_get_traffic_prices_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/traffic-prices/{API_KEY}",
        json={"data": [{"traffic": 1, "price": 300}]},
    )
    res = client.get_traffic_prices()
    assert res["data"][0]["traffic"] == 1


def test_get_traffic_prices_forbidden(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/traffic-prices/{API_KEY}",
        status_code=403,
        json={"message": "Invalid api_key"},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.get_traffic_prices()


def test_buy_traffic_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/buy-traffic/{API_KEY}",
        match_json={"traffic": 5},
        json={"success": True, "balance": 100},
    )
    res = client.buy_traffic(traffic=5)
    assert res["success"] is True


def test_buy_traffic_low_balance(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/buy-traffic/{API_KEY}",
        json={"success": False, "balance": 0, "code": "LOW_BALANCE"},
    )
    with pytest.raises(ProxyMarketLowBalanceError):
        client.buy_traffic(traffic=5)


def test_get_packages_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/packages/{API_KEY}?page=1&perPage=10",
        json={
            "data": [
                {
                    "id": 1,
                    "expires_at": 1710367103,
                    "total": 1073741824,
                    "used": 0,
                    "name": "resident shared",
                    "proxies_count": 1,
                    "is_active": True,
                    "prepaid": True,
                }
            ],
            "metadata": {"page": 1, "perPage": 10, "lastPage": 1, "total": 1},
        },
    )
    res = client.get_packages(page=1, per_page=10)
    assert res["data"][0]["id"] == 1


def test_get_packages_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/packages/{API_KEY}",
        status_code=400,
        json={"message": "The perPage field is required."},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.get_packages()


def test_get_traffic_statistics_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=(
            f"{BASE_URL}/dev-api/v2/traffic-statistics/{API_KEY}"
            "?proxy_type=resident&from=2024-01-01&to=2024-01-31"
        ),
        json={"data": [{"t": 1710367103, "traffic": 1073741824}], "total": 1073741824},
    )
    res = client.get_traffic_statistics(
        proxy_type="resident",
        from_date="2024-01-01",
        to_date="2024-01-31",
    )
    assert res["total"] == 1073741824


def test_get_traffic_statistics_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=(
            f"{BASE_URL}/dev-api/v2/traffic-statistics/{API_KEY}"
            "?proxy_type=resident&from=2024-01-01&to=2024-01-31"
        ),
        status_code=400,
        json={"message": "The proxy type field is required."},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.get_traffic_statistics(
            proxy_type="resident",
            from_date="2024-01-01",
            to_date="2024-01-31",
        )


def test_get_package_countries_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/package/countries/{API_KEY}",
        json={"data": ["af", "ru", "us"]},
    )
    res = client.get_package_countries()
    assert res["data"] == ["af", "ru", "us"]


def test_get_package_countries_forbidden(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/package/countries/{API_KEY}",
        status_code=403,
        json={"message": "Invalid api_key"},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.get_package_countries()


def test_get_package_regions_and_cities_success(
    client: ProxyMarket, httpx_mock: HTTPXMock
) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/package/regions-and-cities/{API_KEY}?country=ru",
        json={
            "data": [
                {
                    "id": 1,
                    "name": "Moscow",
                    "country": "ru",
                    "cities": [{"id": 1, "name": "Moscow"}],
                }
            ]
        },
    )
    res = client.get_package_regions_and_cities(country="ru")
    assert res["data"][0]["cities"][0]["name"] == "Moscow"


def test_get_package_regions_and_cities_forbidden(
    client: ProxyMarket, httpx_mock: HTTPXMock
) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/v2/package/regions-and-cities/{API_KEY}",
        status_code=403,
        json={"message": "Invalid api_key"},
    )
    with pytest.raises(ProxyMarketForbiddenError):
        client.get_package_regions_and_cities()


def test_create_package_proxy_success(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/package/create-proxy/{API_KEY}",
        match_json={"packageId": 1, "country": "af", "rotation": 0},
        status_code=200,
    )
    res = client.create_package_proxy(package_id=1, country="af", rotation=0)
    assert res == {}


def test_create_package_proxy_bad_request(client: ProxyMarket, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/dev-api/v2/package/create-proxy/{API_KEY}",
        status_code=400,
        json={"message": "The packageId field is required."},
    )
    with pytest.raises(ProxyMarketBadRequestError):
        client.create_package_proxy(package_id=0, country="af", rotation=0)


def test_env_var_api_key(monkeypatch: pytest.MonkeyPatch, httpx_mock: HTTPXMock) -> None:
    monkeypatch.setenv("PROXY_MARKET_API_KEY", "env_key")
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/dev-api/balance/env_key",
        json={"balance": 12.0},
    )
    with ProxyMarket() as env_client:
        assert env_client.get_balance()["balance"] == 12.0
    assert os.environ.get("PROXY_MARKET_API_KEY") == "env_key"

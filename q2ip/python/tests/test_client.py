import pytest
from pytest_httpx import HTTPXMock

from q2ip import Q2IP, Q2IPError, Q2IPRateLimitError, Q2IPUnauthorizedError

API_KEY = "Q2-test-token"
BASE_URL = "https://q2ip.com"


@pytest.fixture
def client() -> Q2IP:
    with Q2IP(api_key=API_KEY) as c:
        yield c


def test_missing_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("Q2IP_API_KEY", raising=False)
    with Q2IP() as no_key:
        with pytest.raises(Q2IPError, match="API key is required"):
            no_key.get_me()


def test_bearer_auth_and_rate_limit(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/me",
        match_headers={"Authorization": f"Bearer {API_KEY}"},
        status_code=429,
        headers={"retry-after": "15"},
        json={"ok": False, "error": "Too many requests", "code": "rate_limit"},
    )
    with pytest.raises(Q2IPRateLimitError) as exc_info:
        client.get_me()
    assert exc_info.value.retry_after == 15.0


def test_ok_false_with_200(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/shop/buy",
        json={"ok": False, "error": "Not enough IPs", "code": "not_enough", "available": 2},
    )
    with pytest.raises(Q2IPError) as exc_info:
        client.buy_proxies(country="DE", count=10)
    assert exc_info.value.api_code == "not_enough"


def test_public_and_catalog_endpoints(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/public/countries",
        json={"ok": True, "total": 1, "rows": [{"cc": "US", "count": 100, "price": 0.05}]},
    )
    with Q2IP() as no_key:
        res = no_key.get_public_countries()
        assert res["total"] == 1

    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/public/countries", status_code=500, json={"ok": False}
    )
    with pytest.raises(Q2IPError):
        client.get_public_countries()

    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/catalog/search?q=berlin", json={"ok": True, "rows": []}
    )
    assert client.search_catalog(q="berlin")["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/catalog/search?q=berlin",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.search_catalog(q="berlin")

    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/catalog/options?level=city&country=DE",
        json={"ok": True, "rows": ["Berlin"]},
    )
    assert client.get_catalog_options(level="city", country="DE")["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/catalog/options?level=bad",
        status_code=400,
        json={"ok": False, "error": "Bad level"},
    )
    with pytest.raises(Q2IPError):
        client.get_catalog_options(level="bad")

    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/catalog/ips?country=DE&city=Berlin",
        json={"ok": True, "rows": []},
    )
    assert client.get_catalog_ips(country="DE", city="Berlin")["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/catalog/ips",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_catalog_ips()


def test_shop_endpoints(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(
        method="POST", url=f"{BASE_URL}/api/shop/quote", json={"ok": True, "quote": {}}
    )
    assert client.quote_shop(country="US", count=10)["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/shop/quote",
        status_code=400,
        json={"ok": False, "code": "too_many"},
    )
    with pytest.raises(Q2IPError):
        client.quote_shop(count=999)

    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/shop/buy",
        json={"ok": True, "got": 1, "want": 1, "chargedCents": 5, "rows": []},
    )
    assert client.buy_proxies(country="DE", count=1)["got"] == 1
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/shop/buy",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.buy_proxies(country="DE", count=1)

    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/shop/proxies", json={"ok": True, "rows": []}
    )
    assert client.get_proxies()["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/shop/proxies",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_proxies()

    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/shop/proxies/export?format=csv",
        text="host,port\n1.2.3.4,1080",
    )
    assert "1.2.3.4" in str(client.export_proxies(format="csv"))
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/shop/proxies/export",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.export_proxies()

    httpx_mock.add_response(
        method="POST", url=f"{BASE_URL}/api/shop/proxies/check", json={"ok": True}
    )
    assert client.check_proxies(ids=[1])["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/shop/proxies/check",
        status_code=400,
        json={"ok": False, "error": "Invalid"},
    )
    with pytest.raises(Q2IPError):
        client.check_proxies(ids=[])


def test_traffic_and_ports_endpoints(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/traffic/config", json={"ok": True})
    assert client.get_traffic_config()["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/traffic/config",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_traffic_config()

    httpx_mock.add_response(
        method="POST", url=f"{BASE_URL}/api/traffic/generate", json={"ok": True}
    )
    assert client.generate_traffic_proxies(country="DE")["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/traffic/generate",
        status_code=400,
        json={"ok": False, "error": "Invalid"},
    )
    with pytest.raises(Q2IPError):
        client.generate_traffic_proxies(country="XX")

    httpx_mock.add_response(
        method="POST", url=f"{BASE_URL}/api/traffic/password", json={"ok": True}
    )
    assert client.change_traffic_password()["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/traffic/password",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.change_traffic_password()

    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/traffic/usage?days=7", json={"ok": True}
    )
    assert client.get_traffic_usage(days=7)["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/traffic/usage",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_traffic_usage()

    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/docs/eco-locations.json", json={"countries": []}
    )
    assert client.get_eco_locations() == {"countries": []}
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/docs/eco-locations.json",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_eco_locations()

    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/ports/config", json={"ok": True})
    assert client.get_ports_config()["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/ports/config",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_ports_config()

    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/ports/list", json={"ok": True})
    assert client.list_ports()["ok"] is True
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/ports/list",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.list_ports()

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/create", json={"ok": True})
    assert client.create_ports(count=2, country="DE")["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/create",
        status_code=400,
        json={"ok": False, "error": "Limit"},
    )
    with pytest.raises(Q2IPError):
        client.create_ports(count=999)

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/update", json={"ok": True})
    assert client.update_ports(id=1, name="farm")["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/update",
        status_code=404,
        json={"ok": False, "error": "Not found"},
    )
    with pytest.raises(Q2IPError):
        client.update_ports(id=999)

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/rotate", json={"ok": True})
    assert client.rotate_ports(ids=[1])["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/rotate",
        status_code=400,
        json={"ok": False, "error": "Cooldown"},
    )
    with pytest.raises(Q2IPError):
        client.rotate_ports(ids=[1])

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/delete", json={"ok": True})
    assert client.delete_ports(ids=[1])["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/delete",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.delete_ports(ids=[1])

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/export", json={"ok": True})
    assert client.export_ports(format="antidetect")["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/export",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.export_ports()

    httpx_mock.add_response(method="POST", url=f"{BASE_URL}/api/ports/groups", json={"ok": True})
    assert client.manage_port_groups(action="add", name="g1")["ok"] is True
    httpx_mock.add_response(
        method="POST",
        url=f"{BASE_URL}/api/ports/groups",
        status_code=400,
        json={"ok": False, "error": "Duplicate"},
    )
    with pytest.raises(Q2IPError):
        client.manage_port_groups(action="add", name="g1")

    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/changeIP?LOGIN:PASS", text="OK")
    assert client.change_port_ip("LOGIN:PASS") == "OK"
    httpx_mock.add_response(
        method="GET", url=f"{BASE_URL}/api/changeIP?BAD:CRED", status_code=403, text="Invalid"
    )
    with pytest.raises(Q2IPError):
        client.change_port_ip("BAD:CRED")


def test_gates_account_sub_optimal_regular(client: Q2IP, httpx_mock: HTTPXMock) -> None:
    for path, call in [
        ("/api/gates", lambda: client.get_gates()),
        ("/api/gates/status", lambda: client.get_gates_status()),
        ("/api/me", lambda: client.get_me()),
        ("/api/me/transactions", lambda: client.get_transactions()),
        ("/api/me/invoices", lambda: client.get_invoices()),
        ("/api/me/sessions", lambda: client.get_sessions()),
        ("/api/sub/status", lambda: client.get_sub_status()),
        ("/api/sub/list", lambda: client.list_sub_accounts()),
        ("/api/sub/get?id=rs_1", lambda: client.get_sub_account("rs_1")),
        ("/api/sub/usage?id=rs_1", lambda: client.get_sub_usage(id="rs_1")),
        ("/api/sub/stats", lambda: client.get_sub_stats()),
        ("/api/optimal/config", lambda: client.get_optimal_config()),
        ("/api/optimal/geo/bg", lambda: client.get_optimal_geo("bg")),
        ("/api/optimal/places?q=burgas", lambda: client.search_optimal_places(q="burgas")),
        ("/api/regular/config", lambda: client.get_regular_config()),
        (
            "/api/regular/locations?pool=residential&level=cities",
            lambda: client.get_regular_locations(pool="residential", level="cities"),
        ),
        ("/api/regular/balances", lambda: client.get_regular_balances()),
        ("/api/regular/orders", lambda: client.get_regular_orders()),
    ]:
        httpx_mock.add_response(method="GET", url=f"{BASE_URL}{path}", json={"ok": True})
        assert call()["ok"] is True
        httpx_mock.add_response(
            method="GET",
            url=f"{BASE_URL}{path}",
            status_code=401,
            json={"ok": False, "code": "unauthorized"},
        )
        with pytest.raises(Q2IPUnauthorizedError):
            call()

    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/docs/agent.md", text="# Guide")
    assert client.get_agent_docs() == "# Guide"
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/docs/agent.md",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.get_agent_docs()

    httpx_mock.add_response(method="GET", url=f"{BASE_URL}/api/sub/export?format=csv", text="id")
    assert client.export_sub_accounts(format="csv") == "id"
    httpx_mock.add_response(
        method="GET",
        url=f"{BASE_URL}/api/sub/export",
        status_code=401,
        json={"ok": False, "code": "unauthorized"},
    )
    with pytest.raises(Q2IPUnauthorizedError):
        client.export_sub_accounts()

    for path, call in [
        ("/api/me/topup", lambda: client.topup(amount=10, method="crypto")),
        ("/api/me/token/reveal", lambda: client.reveal_token()),
        ("/api/sub/open", lambda: client.open_sub_access()),
        ("/api/sub/create", lambda: client.create_sub_accounts(count=1, gb=5)),
        ("/api/sub/topup", lambda: client.topup_sub_account(id="rs_1", gb=10)),
        ("/api/sub/generate", lambda: client.generate_sub_proxies(id="rs_1")),
        ("/api/sub/update", lambda: client.update_sub_account(id="rs_1", banned=True)),
        ("/api/sub/password", lambda: client.reset_sub_password(id="rs_1")),
        ("/api/sub/delete", lambda: client.delete_sub_account(id="rs_1", burn=True)),
        ("/api/sub/purge", lambda: client.purge_sub_accounts(scope="empty")),
        ("/api/optimal/generate", lambda: client.generate_optimal_proxies(country="bg")),
        ("/api/regular/buy", lambda: client.buy_regular_traffic(pool="residential", gb=5)),
        ("/api/regular/generate", lambda: client.generate_regular_proxies(pool="residential")),
    ]:
        httpx_mock.add_response(method="POST", url=f"{BASE_URL}{path}", json={"ok": True})
        assert call()["ok"] is True
        httpx_mock.add_response(
            method="POST",
            url=f"{BASE_URL}{path}",
            status_code=400,
            json={"ok": False, "error": "Error"},
        )
        with pytest.raises(Q2IPError):
            call()

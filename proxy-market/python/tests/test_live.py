import os

import pytest

from proxy_market import ProxyMarket

API_KEY = os.environ.get("PROXY_MARKET_API_KEY")
pytestmark = [
    pytest.mark.live,
    pytest.mark.skipif(not API_KEY, reason="PROXY_MARKET_API_KEY is not set"),
]


def test_live_balance_and_catalog() -> None:
    with ProxyMarket(api_key=API_KEY) as client:
        balance = client.get_balance()
        assert isinstance(balance["balance"], (int, float))

        purposes = client.get_purposes()
        assert isinstance(purposes["data"], list)

        prices = client.get_traffic_prices()
        assert isinstance(prices["data"], list)

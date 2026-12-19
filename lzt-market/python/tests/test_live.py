import os

import pytest

from lzt_market import LztMarket


@pytest.mark.live
def test_live_read_balances_and_currencies() -> None:
    token = os.environ.get("LZT_MARKET_TOKEN")
    if not token:
        pytest.skip("LZT_MARKET_TOKEN is not set")

    with LztMarket(token=token) as client:
        balances = client.get_balances()
        assert "balance" in balances["from"]

        currencies = client.get_currencies()
        assert "currencies" in currencies
        assert currencies["visitorCurrency"]

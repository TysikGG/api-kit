import os

import pytest

from xrocket_pay import XRocketPay


@pytest.mark.live
def test_live_read_currencies_and_balances() -> None:
    token = os.environ.get("XROCKET_PAY_TOKEN")
    if not token:
        pytest.skip("XROCKET_PAY_TOKEN is not set")

    testnet = os.environ.get("XROCKET_PAY_TESTNET") == "1"
    with XRocketPay(token=token, testnet=testnet) as client:
        currencies = client.get_currencies()
        assert currencies is not None

        balances = client.get_balances()
        assert balances is not None

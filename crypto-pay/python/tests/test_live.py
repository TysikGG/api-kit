import os

import pytest

from crypto_pay import CryptoPay


@pytest.mark.live
def test_live_read_balance_and_currencies() -> None:
    token = os.environ.get("CRYPTO_PAY_TOKEN")
    if not token:
        pytest.skip("CRYPTO_PAY_TOKEN is not set")

    testnet = os.environ.get("CRYPTO_PAY_TESTNET") == "1"
    with CryptoPay(token=token, testnet=testnet) as client:
        balance = client.get_balance()
        assert isinstance(balance, list)

        currencies = client.get_currencies()
        assert isinstance(currencies, list)
        assert len(currencies) > 0

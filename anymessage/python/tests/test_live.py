"""Live API tests for AnyMessage."""

import os

import pytest

from anymessage import AnyMessage

token = os.environ.get("ANYMESSAGE_TOKEN") or os.environ.get("ANYMESSAGE_API_TOKEN")


@pytest.mark.live
@pytest.mark.skipif(
    not token,
    reason="ANYMESSAGE_TOKEN environment variable not set",
)
def test_live_balance_and_quantity() -> None:
    """Check that balance and long-live stock can be read without spending money."""
    with AnyMessage(token) as client:
        balance = client.get_balance()
        assert isinstance(balance, float)
        assert balance >= 0

        stock = client.get_longlive_quantity("instagram.com")
        assert isinstance(stock, dict)

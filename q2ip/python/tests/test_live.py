import os

import pytest

from q2ip import Q2IP

API_KEY = os.environ.get("Q2IP_API_KEY")


@pytest.mark.live
def test_live_public_countries() -> None:
    with Q2IP() as client:
        res = client.get_public_countries()
        assert res["ok"] is True
        assert res["total"] > 0
        assert isinstance(res["rows"], list)


@pytest.mark.live
@pytest.mark.skipif(not API_KEY, reason="Q2IP_API_KEY is not set")
def test_live_authenticated_me_and_gates() -> None:
    with Q2IP(api_key=API_KEY) as client:
        me = client.get_me()
        assert me["ok"] is True

        gates = client.get_gates_status()
        assert gates["ok"] is True
        assert isinstance(gates["gates"], list)

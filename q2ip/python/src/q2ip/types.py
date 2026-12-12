from typing import Any, Literal, TypedDict

Q2IPPool = Literal[1, 2, 3, "optimal", "regular"]


class PublicCountry(TypedDict, total=False):
    """Country row returned by ``GET /api/public/countries``."""

    cc: str
    name: str
    nameRu: str
    flag: str
    count: int
    priceCents: int
    price: float


class PublicCountriesResponse(TypedDict):
    """Response from ``GET /api/public/countries``."""

    ok: bool
    total: int
    rows: list[PublicCountry]


class GateStatusItem(TypedDict, total=False):
    """Gate server status entry from ``GET /api/gates/status``."""

    name: str
    host: str
    ip: str
    port: int
    country: str
    online: bool


class GatesStatusResponse(TypedDict):
    """Response from ``GET /api/gates/status``."""

    ok: bool
    gates: list[GateStatusItem]


class ProxyRow(TypedDict, total=False):
    """Purchased proxy row returned by ``/api/shop/buy`` and ``/api/shop/proxies``."""

    ref: str
    id: str | int
    host: str
    port: int
    username: str
    password: str
    country: str
    state: str
    city: str
    poolNo: int


class ShopBuyResponse(TypedDict, total=False):
    """Response from ``POST /api/shop/buy``."""

    ok: bool
    got: int
    want: int
    chargedCents: int
    rows: list[ProxyRow]
    notTried: list[Any]

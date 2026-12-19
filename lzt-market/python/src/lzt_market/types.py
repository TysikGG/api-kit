from typing import Any, Literal, TypedDict

LztCurrency = Literal[
    "rub",
    "uah",
    "kzt",
    "byn",
    "usd",
    "eur",
    "gbp",
    "cny",
    "try",
    "jpy",
    "brl",
]

LztInvoiceStatus = Literal["paid", "not_paid"]


class LztRateLimitInfo(TypedDict, total=False):
    limit: int
    remaining: int
    reset: int
    bucket: str


class LztSystemInfo(TypedDict, total=False):
    rate_limit: LztRateLimitInfo
    visitor_id: int
    time: int
    log_id: int


class LztInvoice(TypedDict):
    additional_data: str
    amount: int
    comment: str
    expires_at: int
    invoice_date: int
    invoice_id: int
    is_test: bool
    merchant_id: int
    paid_date: int
    payer_user_id: int
    payment_id: str
    resend_attempts: int
    status: str
    url: str
    url_callback: str
    url_success: str
    user_id: int


class InvoiceResponse(TypedDict):
    invoice: LztInvoice
    system_info: LztSystemInfo


class ListInvoicesResponse(TypedDict):
    invoices: list[LztInvoice]
    count: int
    page: int
    perPage: int
    system_info: LztSystemInfo


class LztBalanceEntry(TypedDict):
    balance: str
    convertedBalance: int
    fullTitle: str
    title: str
    type: str


class BalancesResponse(TypedDict):
    from_: dict[str, Any]
    to: dict[str, Any]
    system_info: LztSystemInfo


class LztCurrencyRate(TypedDict):
    title: str
    rate: float
    formattedRate: str
    symbol: str


class CurrenciesResponse(TypedDict):
    currencies: dict[str, LztCurrencyRate]
    lastUpdate: int
    visitorCurrency: str
    system_info: LztSystemInfo

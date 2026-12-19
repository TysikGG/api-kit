from typing import Any, Literal, TypedDict

CurrencyType = Literal["crypto", "fiat"]
InvoiceStatus = Literal["active", "paid", "expired"]
CheckStatus = Literal["active", "activated"]
PaidBtnName = Literal["viewItem", "openChannel", "openBot", "callback"]


class AppInfo(TypedDict):
    app_id: int
    name: str
    payment_processing_bot_username: str


class Invoice(TypedDict, total=False):
    invoice_id: int
    hash: str
    currency_type: CurrencyType
    asset: str
    fiat: str
    amount: str
    paid_asset: str
    paid_amount: str
    paid_fiat_rate: str
    accepted_assets: list[str]
    fee_asset: str
    fee_amount: float
    fee: str
    pay_url: str
    bot_invoice_url: str
    mini_app_invoice_url: str
    web_app_invoice_url: str
    description: str
    status: InvoiceStatus
    swap_to: str
    swap_excluded_assets: list[str]
    is_swapped: bool
    swapped_uid: str
    swapped_to: str
    swapped_rate: str
    swapped_output: str
    swapped_usd_amount: str
    swapped_usd_rate: str
    created_at: str
    paid_usd_rate: str
    usd_rate: str
    allow_comments: bool
    allow_anonymous: bool
    expiration_date: str
    paid_at: str
    paid_anonymously: bool
    comment: str
    hidden_message: str
    payload: str
    paid_btn_name: PaidBtnName
    paid_btn_url: str


class Check(TypedDict, total=False):
    check_id: int
    hash: str
    asset: str
    amount: str
    bot_check_url: str
    status: CheckStatus
    created_at: str
    activated_at: str


class Transfer(TypedDict, total=False):
    transfer_id: int
    spend_id: str
    user_id: int
    asset: str
    amount: str
    status: str
    completed_at: str
    comment: str


class Swap(TypedDict, total=False):
    swap_id: str
    spend_id: str
    source_asset: str
    source_amount: str
    target_asset: str
    target_amount: str
    rate: str


class Balance(TypedDict):
    currency_code: str
    available: str
    onhold: str


class ExchangeRate(TypedDict):
    is_valid: bool
    is_crypto: bool
    is_fiat: bool
    source: str
    target: str
    rate: str


class Currency(TypedDict, total=False):
    is_blockchain: bool
    is_stablecoin: bool
    is_fiat: bool
    name: str
    code: str
    url: str
    decimals: int


class AppStats(TypedDict):
    volume: float
    conversion: float
    unique_users_count: int
    created_invoice_count: int
    paid_invoice_count: int
    start_at: str
    end_at: str


class ItemsResponse(TypedDict):
    items: list[dict[str, Any]]

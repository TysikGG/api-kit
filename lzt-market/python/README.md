# lzt-market

Python client for the [Lolzteam Market Invoice API](https://lzt-market.readme.io/reference/paymentsinvoicecreate).

## Installation

```bash
pip install lzt-market
```

## Quick Start

```python
import os
from lzt_market import LztMarket

with LztMarket(token=os.environ["LZT_MARKET_TOKEN"]) as client:
    balances = client.get_balances()
    print("Main balance:", balances["from"]["balance"])

    currencies = client.get_currencies()
    print("Visitor currency:", currencies["visitorCurrency"])
```

Run the bundled example:

```bash
LZT_MARKET_TOKEN=your_token uv run python examples/quickstart.py
```

## Features

- `create_invoice(...)` — `POST /invoice` (requires `invoice` scope)
- `get_invoice(invoice_id=..., payment_id=...)` — `GET /invoice` (requires `invoice` scope)
- `list_invoices(...)` — `GET /invoice/list` (requires `invoice` scope)
- `refund_invoice(invoice_id)` — `POST /invoice/refund` (requires `invoice` scope)
- `get_balances()` — `GET /balance/exchange`
- `get_currencies()` — `GET /currency`
- `verify_webhook_secret(header_value, merchant_token)` — constant-time verification of the `x-secret-key` webhook header
- Typed exception subclasses: `LztMarketError`, `LztMarketUnauthorizedError` (401), `LztMarketForbiddenError` (403), `LztMarketNotFoundError` (404), `LztMarketRateLimitError` (429)

## Configuration

```python
client = LztMarket(
    token="your-bearer-token",
    base_url="https://api.lzt.market",  # optional
    timeout=30.0,                       # optional, seconds
    locale="en",                        # optional ISO 639-1 code
)
```

## Webhook Verification

```python
from lzt_market import verify_webhook_secret

if not verify_webhook_secret(headers.get("x-secret-key"), merchant_token):
    raise PermissionError("Invalid webhook secret")
```

## Development

```bash
uv sync
uv run pytest -m "not live"   # Unit tests (mocked HTTP)
uv run ruff check .           # Linter
LZT_MARKET_TOKEN=your_token uv run pytest -m live
```

## Official Documentation

- [Create Invoice](https://lzt-market.readme.io/reference/paymentsinvoicecreate)
- [Get Invoice](https://lzt-market.readme.io/reference/paymentsinvoiceget)
- [Get Invoice List](https://lzt-market.readme.io/reference/paymentsinvoicelist)
- [Refund Invoice](https://lzt-market.readme.io/reference/paymentsinvoicerefund)
- [Invoice Webhook Guide](https://lzt-market.readme.io/reference/guide)

## License

[ISC](LICENSE)

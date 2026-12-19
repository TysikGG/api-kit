# crypto-pay

Python client for the [Crypto Bot Crypto Pay API](https://cr.bot/api/en/crypto-pay).

## Installation

```bash
pip install crypto-pay
```

## Quick Start

```python
import os
from crypto_pay import CryptoPay

with CryptoPay(token=os.environ["CRYPTO_PAY_TOKEN"]) as client:
    balance = client.get_balance()
    print("Balances:", balance)

    currencies = client.get_currencies()
    print("Currencies:", [c["code"] for c in currencies])
```

Run the bundled example:

```bash
CRYPTO_PAY_TOKEN=your_token uv run python examples/quickstart.py
```

## Features

- `get_me()` — `GET /getMe`
- `create_invoice(...)` — `POST /createInvoice` (including `swap_to` & `swap_excluded_assets`)
- `delete_invoice(invoice_id)` — `POST /deleteInvoice`
- `create_check(...)` — `POST /createCheck`
- `delete_check(check_id)` — `POST /deleteCheck`
- `transfer(...)` — `POST /transfer`
- `swap(...)` — `POST /swap` (mainnet only)
- `get_invoices(...)` — `POST /getInvoices`
- `get_checks(...)` — `POST /getChecks`
- `get_transfers(...)` — `POST /getTransfers`
- `get_balance()` — `GET /getBalance`
- `get_exchange_rates()` — `GET /getExchangeRates`
- `get_currencies()` — `GET /getCurrencies`
- `get_stats(...)` — `POST /getStats`
- `verify_webhook_signature(token, body, signature)` — constant-time HMAC-SHA-256 verification of `crypto-pay-api-signature`
- Mainnet (`https://pay.crypt.bot/api`) and testnet (`testnet=True`, `https://testnet-pay.crypt.bot/api`) support

## Configuration

```python
client = CryptoPay(
    token="your-token",
    testnet=False,  # optional
    timeout=30.0,   # optional, seconds
)
```

## Webhook Verification

```python
from crypto_pay import verify_webhook_signature

valid = verify_webhook_signature(
    os.environ["CRYPTO_PAY_TOKEN"],
    raw_body,
    headers.get("crypto-pay-api-signature"),
)
```

## Development

```bash
uv sync
uv run pytest -m "not live"   # Unit tests (mocked HTTP)
uv run ruff check .           # Linter
CRYPTO_PAY_TOKEN=your_token uv run pytest -m live
```

## Official Documentation

- [Crypto Pay API Documentation](https://cr.bot/api/en/crypto-pay)

## License

[ISC](LICENSE)

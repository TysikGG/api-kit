# xrocket-pay

Python client for the [xRocket Pay API v1](https://docs.xrocket.exchange/api/pay/pay-api-overview).

## Installation

```bash
pip install xrocket-pay
```

## Quick Start

```python
import os
from xrocket_pay import XRocketPay

with XRocketPay(token=os.environ["XROCKET_PAY_TOKEN"]) as client:
    currencies = client.get_currencies()
    print("Currencies:", currencies)

    balances = client.get_balances()
    print("Balances:", balances)
```

Run the bundled example:

```bash
XROCKET_PAY_TOKEN=your_token uv run python examples/quickstart.py
```

## Features

- **App & Public:** `health`, `get_app_info`, `get_balances`, `get_currencies`, `get_rates`
- **Invoices:** `create_invoice`, `get_invoices`, `get_invoice`, `delete_invoice`, `get_invoice_payments`, `create_invoice_payment_address`
- **Personal Cheques:** `create_personal_cheque`, `get_personal_cheques`, `get_personal_cheque`, `update_personal_cheque`, `delete_personal_cheque`
- **Multi-Cheques:** `create_multi_cheque`, `get_multi_cheques`, `get_multi_cheque`, `update_multi_cheque`, `delete_multi_cheque`
- **Payouts:** `create_payout`, `get_payouts`, `get_payout`, `create_mass_payouts`
- **Withdrawals:** `create_withdrawal`, `get_withdrawals`, `get_withdrawal`, `get_withdrawal_quotas`, `create_withdrawal_link`
- **Swaps:** `create_swap`, `estimate_swap`, `get_swaps`, `get_swap`, `get_swap_assets_in`, `get_swap_assets_out`, `get_swap_params`
- **Webhooks:** `verify_webhook_signature(webhook_secret, raw_body, headers, tolerance_ms=..., now_ms=...)` (`v1` HMAC-SHA256 over `{timestamp}.{rawBody}` with replay protection)
- Mainnet (`https://pay.api.xrocket.exchange`) and testnet (`testnet=True`, `https://pay.api.testnet.xrocket.exchange`)

## Webhook Verification

```python
from xrocket_pay import verify_webhook_signature

valid = verify_webhook_signature(
    os.environ["XROCKET_WEBHOOK_SECRET"],
    raw_body,
    headers,
)
```

## Development

```bash
uv sync
uv run pytest -m "not live"   # Unit tests (mocked HTTP)
uv run ruff check .           # Linter
XROCKET_PAY_TOKEN=your_token uv run pytest -m live
```

## Official Documentation

- [xRocket Pay API Overview](https://docs.xrocket.exchange/api/pay/pay-api-overview)
- [Webhook Signature Verification](https://docs.xrocket.exchange/api/pay/webhooks/signature)

## License

[ISC](LICENSE)

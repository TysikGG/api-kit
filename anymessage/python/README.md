# anymessage-client

Python client for the [AnyMessage](https://anymessage.shop) email activation API (short-term email activations and long-term IMAP mailboxes).

Official API documentation: <https://anymessage.shop/ru/docs>

## Features

- Synchronous `httpx`-based client with context manager support
- Full `TypedDict` types and `py.typed` marker
- Short-term email activations: balance, domain quantities, ordering (including aggregator domain words), message polling (JSON & raw HTML preview), reordering, canceling, and activation rate management
- Long-term IMAP mailboxes: stock & pricing, single & bulk ordering (up to 1000), history, recent/all messages, and email lookup
- Structured exception hierarchy (`AnyMessageError`, `AnyMessageAuthError`, `AnyMessageBalanceError`, `AnyMessageWaitMessageError`, `AnyMessageNoEmailsError`, `AnyMessageActivationError`, `AnyMessageRatioBlockError`, `AnyMessageValidationError`)

## Installation

```bash
pip install anymessage-client
```

Or with `uv`:

```bash
uv add anymessage-client
```

## Quick Start

```python
import os
from anymessage import AnyMessage

with AnyMessage(os.environ["ANYMESSAGE_TOKEN"]) as client:
    balance = client.get_balance()
    print(f"Balance: {balance}")

    stock = client.get_longlive_quantity("instagram.com")
    print("Available long-term domains:", stock)
```

## Short-Term Email Flow

```python
from anymessage import AnyMessage, AnyMessageWaitMessageError

with AnyMessage("your-api-token") as client:
    order = client.order_email("instagram.com", ["mailcom", "gmx", "hotmail"])
    try:
        msg = client.get_message(order["id"])
        print(msg["message"])
    except AnyMessageWaitMessageError:
        print("Still waiting for email...")
```

## Long-Term Email Flow

```python
from anymessage import AnyMessage

with AnyMessage("your-api-token") as client:
    order = client.order_longlive_email("instagram.com", "hotmail.com", count=2)
    print(order["emails"])  # Includes IMAP credentials
```

## Development

```bash
uv sync
uv run pytest -m "not live"   # Run mocked unit tests
uv run ruff check .           # Run linter
```

To run live tests against the real API (read-only balance and catalog checks):

```bash
ANYMESSAGE_TOKEN=your-token uv run pytest -m live
```

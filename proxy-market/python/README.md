# proxy-market

Python client for the [Proxy Market API](https://api.dashboard.proxy.market/docs?lang=en) ([RU docs](https://api.dashboard.proxy.market/docs?lang=ru)).

## Features

- Full coverage of Proxy Market v1 and v2 API endpoints
- Synchronous `httpx` client with context manager support (`with ProxyMarket() as client:`)
- Typed responses via `TypedDict` and `Literal`
- Dedicated exception hierarchy (`ProxyMarketError`, `ProxyMarketBadRequestError`, `ProxyMarketForbiddenError`, `ProxyMarketLowBalanceError`)
- Works with `PROXY_MARKET_API_KEY` environment variable or explicit `api_key` argument

## Installation

```bash
pip install proxy-market
```

## Quick Start

```python
import os
from proxy_market import ProxyMarket

with ProxyMarket(api_key=os.environ.get("PROXY_MARKET_API_KEY")) as client:
    balance = client.get_balance()
    print("Balance:", balance["balance"])

    products = client.search_products(country="ru", proxy_type="ipv4", page=1, per_page=10)
    print("Products:", products["data"])
```

## Configuration

| Parameter | Default | Description |
| :--- | :--- | :--- |
| `api_key` | `PROXY_MARKET_API_KEY` env var | Proxy Market API key |
| `base_url` | `https://api.dashboard.proxy.market` | API base URL |
| `timeout` | `30.0` | Request timeout in seconds |
| `user_agent` | `proxy-market/0.1.0` | Custom `User-Agent` header |

## Available Methods

- **Account & Proxies (v1)**
  - `get_balance()` — Current account balance
  - `get_proxies(...)` — List purchased proxies with filtering, sorting, and pagination
  - `buy_proxies(...)` — Buy proxies via v1 billing
  - `prolong_proxies(...)` — Prolong existing proxies
  - `change_rotation(...)` — Update automatic IP rotation period
- **Products, Orders & Traffic (v2)**
  - `search_products(...)` — Search available products and price tiers
  - `get_purposes()` — List available proxy purposes
  - `buy_proxies_v2(...)` — Buy proxies by `product_id`
  - `get_traffic_prices()` — List traffic price tiers
  - `buy_traffic(...)` — Buy traffic in GB
  - `get_packages(...)` — List traffic packages
  - `get_traffic_statistics(...)` — Get traffic usage statistics for a date range
  - `get_package_countries()` — List available countries for package proxies
  - `get_package_regions_and_cities(...)` — List regions and cities for package proxies
  - `create_package_proxy(...)` — Create a proxy inside a traffic package

## Development

```bash
uv sync
uv run pytest -m "not live"   # Run mocked unit tests
uv run ruff check .           # Run linter
```

Run live tests (requires `PROXY_MARKET_API_KEY`, does not spend balance):

```bash
PROXY_MARKET_API_KEY=your_key uv run pytest -m live
```

## License

ISC

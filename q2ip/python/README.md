# q2ip

Python client for the [q2ip.com API](https://q2ip.com/api-docs/all).

## Features

- Full coverage of all q2ip.com API sections: Per-IP catalog & shop, Eco per GB, Ports, Sub-accounts, Servers/Gates, Account, Optimal pool, and Regular pool
- Synchronous `httpx` client with context manager support (`with Q2IP() as client:`)
- Bearer token authentication (`Authorization: Bearer Q2-...`) via `api_key` or `Q2IP_API_KEY`
- Dedicated exception hierarchy (`Q2IPError`, `Q2IPUnauthorizedError`, `Q2IPRateLimitError` with `retry_after`)
- Default 120s timeout for batch per-IP orders

## Installation

```bash
pip install q2ip
```

## Quick Start

```python
import os
from q2ip import Q2IP

with Q2IP(api_key=os.environ.get("Q2IP_API_KEY")) as client:
    me = client.get_me()
    print("Profile:", me)

    countries = client.get_public_countries()
    print("Countries:", countries["rows"][:5])
```

## Configuration

| Parameter | Default | Description |
| :--- | :--- | :--- |
| `api_key` | `Q2IP_API_KEY` env var | q2ip.com Bearer token |
| `base_url` | `https://q2ip.com` | API base URL |
| `timeout` | `120.0` | Request timeout in seconds |
| `user_agent` | `q2ip/0.1.0` | Custom `User-Agent` header |
| `accept_language` | `None` | Optional `Accept-Language` header for error localization |

## Development

```bash
uv sync
uv run pytest -m "not live"   # Run mocked unit tests
uv run ruff check .           # Run linter
```

Run live tests (requires `Q2IP_API_KEY`, does not spend balance):

```bash
Q2IP_API_KEY=your_key uv run pytest -m live
```

## License

ISC

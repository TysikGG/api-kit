# proxy-market

TypeScript / JavaScript client for the [Proxy Market API](https://api.dashboard.proxy.market/docs?lang=en) ([RU docs](https://api.dashboard.proxy.market/docs?lang=ru)).

## Features

- Full coverage of Proxy Market v1 and v2 API endpoints
- Strongly typed TypeScript interfaces for all requests, responses, and enums
- Dedicated error hierarchy (`ProxyMarketError`, `ProxyMarketBadRequestError`, `ProxyMarketForbiddenError`, `ProxyMarketLowBalanceError`)
- Works with `PROXY_MARKET_API_KEY` environment variable or explicit `apiKey` option

## Installation

```bash
npm install proxy-market
```

## Quick Start

```typescript
import { ProxyMarket } from "proxy-market";

const client = new ProxyMarket({
  apiKey: process.env.PROXY_MARKET_API_KEY,
});

const { balance } = await client.getBalance();
console.log("Balance:", balance);

const products = await client.searchProducts({
  country: "ru",
  proxyType: "ipv4",
  page: 1,
  perPage: 10,
});
console.log("Products:", products.data);
```

## Configuration

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `apiKey` | `string` | `process.env.PROXY_MARKET_API_KEY` | Proxy Market API key |
| `baseURL` | `string` | `https://api.dashboard.proxy.market` | API base URL |
| `timeoutMs` | `number` | `30000` | Request timeout in milliseconds |
| `userAgent` | `string` | `proxy-market/0.1.0` | Custom `User-Agent` header |

## Available Methods

- **Account & Proxies (v1)**
  - `getBalance()` — Current account balance
  - `getProxies(params?)` — List purchased proxies with filtering, sorting, and pagination
  - `buyProxies(params)` — Buy proxies via v1 billing
  - `prolongProxies(params)` — Prolong existing proxies
  - `changeRotation(params)` — Update automatic IP rotation period
- **Products, Orders & Traffic (v2)**
  - `searchProducts(params?)` — Search available products and price tiers
  - `getPurposes()` — List available proxy purposes
  - `buyProxiesV2(params)` — Buy proxies by `productId`
  - `getTrafficPrices()` — List traffic price tiers
  - `buyTraffic(params)` — Buy traffic in GB
  - `getPackages(params?)` — List traffic packages
  - `getTrafficStatistics(params)` — Get traffic usage statistics for a date range
  - `getPackageCountries()` — List available countries for package proxies
  - `getPackageRegionsAndCities(params?)` — List regions and cities for package proxies
  - `createPackageProxy(params)` — Create a proxy inside a traffic package

## Development

```bash
npm install
npm test        # Run mocked unit tests
npm run build   # Compile TypeScript to dist/
```

Run live tests (requires `PROXY_MARKET_API_KEY`, does not spend balance):

```bash
PROXY_MARKET_API_KEY=your_key npm run test:live
```

## License

ISC

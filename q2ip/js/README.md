# q2ip

TypeScript / JavaScript client for the [q2ip.com API](https://q2ip.com/api-docs/all).

## Features

- Full coverage of all q2ip.com API sections: Per-IP catalog & shop, Eco per GB, Ports, Sub-accounts, Servers/Gates, Account, Optimal pool, and Regular pool
- Bearer token authentication (`Authorization: Bearer Q2-...`) via `apiKey` option or `Q2IP_API_KEY`
- Dedicated error hierarchy (`Q2IPError`, `Q2IPUnauthorizedError`, `Q2IPRateLimitError` with `retryAfter`)
- Default 120s timeout for batch per-IP orders

## Installation

```bash
npm install q2ip
```

## Quick Start

```typescript
import { Q2IP } from "q2ip";

const client = new Q2IP({
  apiKey: process.env.Q2IP_API_KEY,
});

const me = await client.getMe();
console.log("Profile:", me);

const countries = await client.getPublicCountries();
console.log("Countries:", countries.rows.slice(0, 5));
```

## Configuration

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `apiKey` | `string` | `process.env.Q2IP_API_KEY` | q2ip.com Bearer token |
| `baseURL` | `string` | `https://q2ip.com` | API base URL |
| `timeoutMs` | `number` | `120000` | Request timeout in milliseconds |
| `userAgent` | `string` | `q2ip/0.1.0` | Custom `User-Agent` header |
| `acceptLanguage` | `string` | — | Optional `Accept-Language` header for error localization |

## API Coverage

- **Per IP & Catalog**: `getPublicCountries`, `searchCatalog`, `getCatalogOptions`, `getCatalogIps`, `quoteShop`, `buyProxies`, `getProxies`, `exportProxies`, `checkProxies`
- **Eco per GB**: `getTrafficConfig`, `generateTrafficProxies`, `changeTrafficPassword`, `getTrafficUsage`, `getEcoLocations`
- **Ports**: `getPortsConfig`, `listPorts`, `createPorts`, `updatePorts`, `rotatePorts`, `deletePorts`, `exportPorts`, `managePortGroups`, `changePortIp`
- **Servers**: `getGates`, `getGatesStatus`
- **Account**: `getMe`, `getTransactions`, `topup`, `getInvoices`, `getSessions`, `revealToken`, `getAgentDocs`
- **Sub-accounts**: `getSubStatus`, `openSubAccess`, `createSubAccounts`, `topupSubAccount`, `generateSubProxies`, `updateSubAccount`, `resetSubPassword`, `deleteSubAccount`, `purgeSubAccounts`, `listSubAccounts`, `getSubAccount`, `getSubUsage`, `getSubStats`, `exportSubAccounts`
- **Optimal & Regular Pools**: `getOptimalConfig`, `getOptimalGeo`, `searchOptimalPlaces`, `generateOptimalProxies`, `getRegularConfig`, `getRegularLocations`, `buyRegularTraffic`, `generateRegularProxies`, `getRegularBalances`, `getRegularOrders`

## Development

```bash
npm install
npm test        # Run mocked unit tests
npm run build   # Compile TypeScript to dist/
```

Run live tests (requires `Q2IP_API_KEY`, does not spend balance):

```bash
Q2IP_API_KEY=your_key npm run test:live
```

## License

ISC

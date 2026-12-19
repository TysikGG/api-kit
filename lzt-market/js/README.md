# lzt-market

TypeScript client for the [Lolzteam Market Invoice API](https://lzt-market.readme.io/reference/paymentsinvoicecreate).

## Installation

```bash
npm install lzt-market
```

## Quick Start

```ts
import { LztMarket } from "lzt-market";

const client = new LztMarket({ token: process.env.LZT_MARKET_TOKEN! });

const balances = await client.getBalances();
console.log("Main balance:", balances.from.balance);

const currencies = await client.getCurrencies();
console.log("Visitor currency:", currencies.visitorCurrency);
```

Run the bundled example:

```bash
LZT_MARKET_TOKEN=your_token npx ts-node examples/quickstart.ts
```

## Features

- `createInvoice(params)` — `POST /invoice` (requires `invoice` scope)
- `getInvoice({ invoice_id?, payment_id? })` — `GET /invoice` (requires `invoice` scope)
- `listInvoices(params?)` — `GET /invoice/list` (requires `invoice` scope)
- `refundInvoice(invoiceId)` — `POST /invoice/refund` (requires `invoice` scope)
- `getBalances()` — `GET /balance/exchange`
- `getCurrencies()` — `GET /currency`
- `verifyWebhookSecret(headerValue, merchantToken)` — constant-time verification of the `x-secret-key` webhook header
- Typed error subclasses: `LztMarketError`, `LztMarketUnauthorizedError` (401), `LztMarketForbiddenError` (403), `LztMarketNotFoundError` (404), `LztMarketRateLimitError` (429)

## Configuration

```ts
const client = new LztMarket({
  token: "your-bearer-token",
  baseUrl: "https://api.lzt.market", // optional
  timeout: 30_000,                   // optional, milliseconds
  locale: "en",                      // optional ISO 639-1 code
});
```

## Webhook Verification

```ts
import { verifyWebhookSecret } from "lzt-market";

const valid = verifyWebhookSecret(req.headers["x-secret-key"], process.env.MERCHANT_TOKEN!);
if (!valid) {
  res.status(401).send("Invalid webhook secret");
  return;
}
```

## Development

```bash
npm install
npm test       # Unit tests (mocked HTTP)
npm run build  # Compile TypeScript to dist/
LZT_MARKET_TOKEN=your_token npm run test:live
```

## Official Documentation

- [Create Invoice](https://lzt-market.readme.io/reference/paymentsinvoicecreate)
- [Get Invoice](https://lzt-market.readme.io/reference/paymentsinvoiceget)
- [Get Invoice List](https://lzt-market.readme.io/reference/paymentsinvoicelist)
- [Refund Invoice](https://lzt-market.readme.io/reference/paymentsinvoicerefund)
- [Invoice Webhook Guide](https://lzt-market.readme.io/reference/guide)

## License

[ISC](LICENSE)

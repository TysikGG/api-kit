# crypto-pay

TypeScript client for the [Crypto Bot Crypto Pay API](https://cr.bot/api/en/crypto-pay).

## Installation

```bash
npm install crypto-pay
```

## Quick Start

```ts
import { CryptoPay } from "crypto-pay";

const client = new CryptoPay({ token: process.env.CRYPTO_PAY_TOKEN! });

const balance = await client.getBalance();
console.log("Balances:", balance);

const currencies = await client.getCurrencies();
console.log("Currencies:", currencies.map((c) => c.code));
```

Run the bundled example:

```bash
CRYPTO_PAY_TOKEN=your_token npx ts-node examples/quickstart.ts
```

## Features

- `getMe()` — `GET /getMe`
- `createInvoice(params)` — `POST /createInvoice` (including `swap_to` & `swap_excluded_assets`)
- `deleteInvoice(invoiceId)` — `POST /deleteInvoice`
- `createCheck(params)` — `POST /createCheck`
- `deleteCheck(checkId)` — `POST /deleteCheck`
- `transfer(params)` — `POST /transfer`
- `swap(params)` — `POST /swap` (mainnet only)
- `getInvoices(params?)` — `POST /getInvoices`
- `getChecks(params?)` — `POST /getChecks`
- `getTransfers(params?)` — `POST /getTransfers`
- `getBalance()` — `GET /getBalance`
- `getExchangeRates()` — `GET /getExchangeRates`
- `getCurrencies()` — `GET /getCurrencies`
- `getStats(params?)` — `POST /getStats`
- `verifyWebhookSignature(token, body, signature)` — constant-time HMAC-SHA-256 verification of `crypto-pay-api-signature`
- Mainnet (`https://pay.crypt.bot/api`) and testnet (`testnet: true`, `https://testnet-pay.crypt.bot/api`) support

## Configuration

```ts
const client = new CryptoPay({
  token: "your-token",
  testnet: false,   // optional
  timeout: 30_000,  // optional, milliseconds
});
```

## Webhook Verification

```ts
import { verifyWebhookSignature } from "crypto-pay";

const valid = verifyWebhookSignature(
  process.env.CRYPTO_PAY_TOKEN!,
  rawBody,
  req.headers["crypto-pay-api-signature"]
);
```

## Development

```bash
npm install
npm test       # Unit tests (mocked HTTP)
npm run build  # Compile TypeScript to dist/
CRYPTO_PAY_TOKEN=your_token npm run test:live
```

## Official Documentation

- [Crypto Pay API Documentation](https://cr.bot/api/en/crypto-pay)

## License

[ISC](LICENSE)

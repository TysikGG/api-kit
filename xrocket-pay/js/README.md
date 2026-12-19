# xrocket-pay

TypeScript client for the [xRocket Pay API v1](https://docs.xrocket.exchange/api/pay/pay-api-overview).

## Installation

```bash
npm install xrocket-pay
```

## Quick Start

```ts
import { XRocketPay } from "xrocket-pay";

const client = new XRocketPay({ token: process.env.XROCKET_PAY_TOKEN });

const currencies = await client.getCurrencies();
console.log("Currencies:", currencies);

const balances = await client.getBalances();
console.log("Balances:", balances);
```

Run the bundled example:

```bash
XROCKET_PAY_TOKEN=your_token npx ts-node examples/quickstart.ts
```

## Features

- **App & Public:** `health`, `getAppInfo`, `getBalances`, `getCurrencies`, `getRates`
- **Invoices:** `createInvoice`, `getInvoices`, `getInvoice`, `deleteInvoice`, `getInvoicePayments`, `createInvoicePaymentAddress`
- **Personal Cheques:** `createPersonalCheque`, `getPersonalCheques`, `getPersonalCheque`, `updatePersonalCheque`, `deletePersonalCheque`
- **Multi-Cheques:** `createMultiCheque`, `getMultiCheques`, `getMultiCheque`, `updateMultiCheque`, `deleteMultiCheque`
- **Payouts:** `createPayout`, `getPayouts`, `getPayout`, `createMassPayouts`
- **Withdrawals:** `createWithdrawal`, `getWithdrawals`, `getWithdrawal`, `getWithdrawalQuotas`, `createWithdrawalLink`
- **Swaps:** `createSwap`, `estimateSwap`, `getSwaps`, `getSwap`, `getSwapAssetsIn`, `getSwapAssetsOut`, `getSwapParams`
- **Webhooks:** `verifyWebhookSignature(webhookSecret, rawBody, headers, options?)` (`v1` HMAC-SHA256 over `{timestamp}.{rawBody}` with replay protection)
- Mainnet (`https://pay.api.xrocket.exchange`) and testnet (`testnet: true`, `https://pay.api.testnet.xrocket.exchange`)

## Webhook Verification

```ts
import { verifyWebhookSignature } from "xrocket-pay";

const valid = verifyWebhookSignature(
  process.env.XROCKET_WEBHOOK_SECRET!,
  rawBody,
  req.headers
);
```

## Development

```bash
npm install
npm test       # Unit tests (mocked HTTP)
npm run build  # Compile TypeScript to dist/
XROCKET_PAY_TOKEN=your_token npm run test:live
```

## Official Documentation

- [xRocket Pay API Overview](https://docs.xrocket.exchange/api/pay/pay-api-overview)
- [Webhook Signature Verification](https://docs.xrocket.exchange/api/pay/webhooks/signature)

## License

[ISC](LICENSE)

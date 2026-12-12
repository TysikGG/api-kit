# anymessage-client

TypeScript / JavaScript client for the [AnyMessage](https://anymessage.shop) email activation API (short-term email activations and long-term IMAP mailboxes).

Official API documentation: <https://anymessage.shop/ru/docs>

## Features

- Full TypeScript types for all short-term and long-term endpoints
- Short-term email activations: balance, domain quantities, ordering (including aggregator domain words), message polling (JSON & raw HTML preview), reordering, canceling, and activation rate management
- Long-term IMAP mailboxes: stock & pricing, single & bulk ordering (up to 1000), history, recent/all messages, and email lookup
- Structured error hierarchy (`AnyMessageError`, `AnyMessageAuthError`, `AnyMessageBalanceError`, `AnyMessageWaitMessageError`, `AnyMessageNoEmailsError`, `AnyMessageActivationError`, `AnyMessageRatioBlockError`, `AnyMessageValidationError`)

## Installation

```bash
npm install anymessage-client
```

## Quick Start

```typescript
import { AnyMessage } from "anymessage-client";

const client = new AnyMessage({
  token: process.env.ANYMESSAGE_TOKEN,
});

const balance = await client.getBalance();
console.log(`Balance: ${balance}`);

const stock = await client.getLongliveQuantity("instagram.com");
console.log("Available long-term domains:", stock);
```

## Short-Term Email Flow

```typescript
import { AnyMessage, AnyMessageWaitMessageError } from "anymessage-client";

const client = new AnyMessage(process.env.ANYMESSAGE_TOKEN);

// Order a short-term email
const order = await client.orderEmail({
  site: "instagram.com",
  domain: ["mailcom", "gmx", "hotmail"],
});

// Poll for incoming message
try {
  const msg = await client.getMessage({ id: order.id });
  console.log(msg.message);
} catch (err) {
  if (err instanceof AnyMessageWaitMessageError) {
    console.log("Still waiting for email...");
  }
}
```

## Long-Term Email Flow

```typescript
import { AnyMessage } from "anymessage-client";

const client = new AnyMessage(process.env.ANYMESSAGE_TOKEN);

const order = await client.orderLongliveEmail({
  site: "instagram.com",
  domain: "hotmail.com",
  count: 2,
});

console.log(order.emails); // Includes IMAP credentials
```

## Development

```bash
npm install
npm test        # Run mocked unit tests
npm run build   # Compile TypeScript to dist/
```

To run live tests against the real API (read-only balance and catalog checks):

```bash
ANYMESSAGE_TOKEN=your-token npm run test:live
```

import { CryptoPay } from "../src/index.js";

async function main() {
  const token = process.env.CRYPTO_PAY_TOKEN;
  if (!token) {
    console.error("Set CRYPTO_PAY_TOKEN before running this example.");
    process.exit(1);
  }

  const client = new CryptoPay({
    token,
    testnet: process.env.CRYPTO_PAY_TESTNET === "1",
  });

  const balance = await client.getBalance();
  console.log("Balances:", balance);

  const currencies = await client.getCurrencies();
  console.log(
    "Currencies:",
    currencies.map((c) => c.code).join(", ")
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

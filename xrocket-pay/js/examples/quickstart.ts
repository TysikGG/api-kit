import { XRocketPay } from "../src/index.js";

async function main() {
  const token = process.env.XROCKET_PAY_TOKEN;
  const testnet = process.env.XROCKET_PAY_TESTNET === "1";

  const client = new XRocketPay({ token, testnet });

  const currencies = await client.getCurrencies();
  console.log("Currencies:", currencies);

  const rates = await client.getRates({ base: "USD", assets: "TON,USDT" });
  console.log("Rates:", rates);

  if (token) {
    const balances = await client.getBalances();
    console.log("Balances:", balances);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

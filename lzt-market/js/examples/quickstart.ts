import { LztMarket } from "../src/index.js";

async function main() {
  const token = process.env.LZT_MARKET_TOKEN;
  if (!token) {
    console.error("Set LZT_MARKET_TOKEN before running this example.");
    process.exit(1);
  }

  const client = new LztMarket({ token });

  const balances = await client.getBalances();
  console.log("Main balance:", balances.from.balance);

  const currencies = await client.getCurrencies();
  console.log("Visitor currency:", currencies.visitorCurrency);
  console.log("USD rate:", currencies.currencies.USD);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

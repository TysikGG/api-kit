import { AnyMessage } from "../src/index.js";

async function main() {
  const token = process.env.ANYMESSAGE_TOKEN || process.env.ANYMESSAGE_API_TOKEN;
  if (!token) {
    console.error("Please set ANYMESSAGE_TOKEN environment variable");
    process.exit(1);
  }

  const client = new AnyMessage({ token });
  const balance = await client.getBalance();
  console.log(`Current balance: ${balance}`);

  const stock = await client.getLongliveQuantity("instagram.com");
  console.log("Long-term email stock for instagram.com:", stock);
}

main().catch(console.error);

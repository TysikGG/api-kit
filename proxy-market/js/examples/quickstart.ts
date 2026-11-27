import { ProxyMarket } from "../src/index.js";

async function main() {
  const apiKey = process.env.PROXY_MARKET_API_KEY;
  if (!apiKey) {
    console.error("Set PROXY_MARKET_API_KEY before running this example.");
    process.exit(1);
  }

  const client = new ProxyMarket({ apiKey });

  const { balance } = await client.getBalance();
  console.log("Balance:", balance);

  const products = await client.searchProducts({ page: 1, perPage: 5 });
  console.log(`Found ${products.metadata.total} products (showing ${products.data.length}):`);
  for (const product of products.data) {
    console.log(`- #${product.id} ${product.country} (${product.proxyType} / ${product.productType})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

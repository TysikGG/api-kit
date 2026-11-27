import { ProxyMarket } from "../../src/index.js";

const apiKey = process.env.PROXY_MARKET_API_KEY;
const describeLive = apiKey ? describe : describe.skip;

describeLive("ProxyMarket live API", () => {
  const client = new ProxyMarket({ apiKey });

  it("reads current balance", async () => {
    const res = await client.getBalance();
    expect(typeof res.balance).toBe("number");
  });

  it("lists purposes and traffic prices", async () => {
    const purposes = await client.getPurposes();
    expect(Array.isArray(purposes.data)).toBe(true);

    const prices = await client.getTrafficPrices();
    expect(Array.isArray(prices.data)).toBe(true);
  });
});

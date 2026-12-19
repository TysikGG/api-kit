import { LztMarket } from "../../src/index.js";

const token = process.env.LZT_MARKET_TOKEN;
const describeLive = token ? describe : describe.skip;

describeLive("LztMarket live API", () => {
  it("reads balances and currencies without spending money", async () => {
    const client = new LztMarket({ token: token! });
    const balances = await client.getBalances();
    expect(balances.from.balance).toBeDefined();

    const currencies = await client.getCurrencies();
    expect(currencies.currencies).toBeDefined();
    expect(currencies.visitorCurrency).toBeTruthy();
  });
});

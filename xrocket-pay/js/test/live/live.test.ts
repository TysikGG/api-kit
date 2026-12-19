import { XRocketPay } from "../../src/index.js";

const token = process.env.XROCKET_PAY_TOKEN;
const describeLive = token ? describe : describe.skip;

describeLive("XRocketPay live API", () => {
  it("reads balances and currencies without spending money", async () => {
    const client = new XRocketPay({
      token,
      testnet: process.env.XROCKET_PAY_TESTNET === "1",
    });

    const currencies = await client.getCurrencies();
    expect(currencies).toBeDefined();

    const balances = await client.getBalances();
    expect(balances).toBeDefined();
  });
});

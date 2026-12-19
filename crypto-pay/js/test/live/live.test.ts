import { CryptoPay } from "../../src/index.js";

const token = process.env.CRYPTO_PAY_TOKEN;
const describeLive = token ? describe : describe.skip;

describeLive("CryptoPay live API", () => {
  it("reads balance and currencies without spending money", async () => {
    const client = new CryptoPay({
      token: token!,
      testnet: process.env.CRYPTO_PAY_TESTNET === "1",
    });

    const balance = await client.getBalance();
    expect(Array.isArray(balance)).toBe(true);

    const currencies = await client.getCurrencies();
    expect(Array.isArray(currencies)).toBe(true);
    expect(currencies.length).toBeGreaterThan(0);
  });
});

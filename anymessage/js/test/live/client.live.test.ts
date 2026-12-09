import { AnyMessage } from "../../src/index.js";

const token = process.env.ANYMESSAGE_TOKEN || process.env.ANYMESSAGE_API_TOKEN;
const describeIf = token ? describe : describe.skip;

describeIf("AnyMessage live API", () => {
  it("reads account balance and long-live email quantities without spending money", async () => {
    const client = new AnyMessage({ token });

    const balance = await client.getBalance();
    expect(typeof balance).toBe("number");
    expect(balance).toBeGreaterThanOrEqual(0);

    const stock = await client.getLongliveQuantity("instagram.com");
    expect(typeof stock).toBe("object");
  });
});

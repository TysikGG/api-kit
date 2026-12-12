import { Q2IP } from "../../src/index.js";

const apiKey = process.env.Q2IP_API_KEY;
const describeLive = apiKey ? describe : describe.skip;

describe("Q2IP public live API", () => {
  const client = new Q2IP();

  it("lists public countries with live counts and prices", async () => {
    const res = await client.getPublicCountries();
    expect(res.ok).toBe(true);
    expect(Array.isArray(res.rows)).toBe(true);
    expect(res.total).toBeGreaterThan(0);
  });
});

describeLive("Q2IP authenticated live API", () => {
  const client = new Q2IP({ apiKey });

  it("reads account profile and gates status", async () => {
    const me = await client.getMe();
    expect(me.ok).toBe(true);

    const gates = await client.getGatesStatus();
    expect(gates.ok).toBe(true);
    expect(Array.isArray(gates.gates)).toBe(true);
  });
});

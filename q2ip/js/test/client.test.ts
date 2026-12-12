import MockAdapter from "axios-mock-adapter";
import {
  Q2IP,
  Q2IPError,
  Q2IPRateLimitError,
  Q2IPUnauthorizedError,
} from "../src/index.js";

const API_KEY = "Q2-test-token";
const BASE_URL = "https://q2ip.com";

describe("Q2IP client", () => {
  let client: Q2IP;
  let mock: MockAdapter;

  beforeEach(() => {
    client = new Q2IP({ apiKey: API_KEY });
    mock = new MockAdapter((client as unknown as { http: any }).http);
  });

  afterEach(() => {
    mock.restore();
  });

  it("throws Q2IPError when API key is missing for authenticated endpoint", async () => {
    const prev = process.env.Q2IP_API_KEY;
    delete process.env.Q2IP_API_KEY;
    try {
      const noKeyClient = new Q2IP();
      await expect(noKeyClient.getMe()).rejects.toThrow(Q2IPError);
    } finally {
      if (prev !== undefined) {
        process.env.Q2IP_API_KEY = prev;
      }
    }
  });

  it("sends Bearer authorization header and handles 429 Retry-After", async () => {
    mock
      .onGet(`${BASE_URL}/api/me`, {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          Accept: "application/json",
          "Content-Type": "application/json",
          "User-Agent": "q2ip/0.1.0",
        },
      })
      .reply(429, { ok: false, error: "Too many requests", code: "rate_limit" }, { "retry-after": "15" });

    await expect(client.getMe()).rejects.toMatchObject({
      name: "Q2IPRateLimitError",
      statusCode: 429,
      retryAfter: 15,
    });
  });

  it("throws Q2IPError on ok=false with HTTP 200", async () => {
    mock.onPost(`${BASE_URL}/api/shop/buy`).reply(200, {
      ok: false,
      error: "Not enough IPs",
      code: "not_enough",
      available: 2,
    });

    await expect(client.buyProxies({ country: "DE", count: 10 })).rejects.toMatchObject({
      name: "Q2IPError",
      apiCode: "not_enough",
    });
  });

  it("getPublicCountries works without API key and handles errors", async () => {
    const noKeyClient = new Q2IP();
    const noKeyMock = new MockAdapter((noKeyClient as unknown as { http: any }).http);
    noKeyMock.onGet(`${BASE_URL}/api/public/countries`).reply(200, {
      ok: true,
      total: 1,
      rows: [{ cc: "US", name: "United States", count: 100, priceCents: 5, price: 0.05 }],
    });
    const res = await noKeyClient.getPublicCountries();
    expect(res.total).toBe(1);
    expect(res.rows[0].cc).toBe("US");
    noKeyMock.restore();

    mock.onGet(`${BASE_URL}/api/public/countries`).reply(500, { ok: false, error: "Server error" });
    await expect(client.getPublicCountries()).rejects.toThrow(Q2IPError);
  });

  it("searchCatalog", async () => {
    mock.onGet(`${BASE_URL}/api/catalog/search`, { params: { q: "berlin" } }).replyOnce(200, { ok: true, rows: [] });
    await expect(client.searchCatalog({ q: "berlin" })).resolves.toMatchObject({ ok: true });

    mock.onGet(`${BASE_URL}/api/catalog/search`).replyOnce(401, { ok: false, error: "Please sign in", code: "unauthorized" });
    await expect(client.searchCatalog({ q: "berlin" })).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("getCatalogOptions", async () => {
    mock.onGet(`${BASE_URL}/api/catalog/options`, { params: { level: "city", country: "DE" } }).reply(200, { ok: true, rows: ["Berlin"] });
    await expect(client.getCatalogOptions({ level: "city", country: "DE" })).resolves.toMatchObject({ ok: true });

    mock.onGet(`${BASE_URL}/api/catalog/options`).reply(400, { ok: false, error: "Bad level" });
    await expect(client.getCatalogOptions({ level: "bad" })).rejects.toThrow(Q2IPError);
  });

  it("getCatalogIps", async () => {
    mock.onGet(`${BASE_URL}/api/catalog/ips`, { params: { country: "DE", city: "Berlin" } }).reply(200, { ok: true, rows: [] });
    await expect(client.getCatalogIps({ country: "DE", city: "Berlin" })).resolves.toMatchObject({ ok: true });

    mock.onGet(`${BASE_URL}/api/catalog/ips`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getCatalogIps()).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("quoteShop", async () => {
    mock.onPost(`${BASE_URL}/api/shop/quote`, { country: "US", count: 10 }).reply(200, { ok: true, quote: { totalCents: 50 } });
    await expect(client.quoteShop({ country: "US", count: 10 })).resolves.toMatchObject({ ok: true });

    mock.onPost(`${BASE_URL}/api/shop/quote`).reply(400, { ok: false, error: "too_many", code: "too_many" });
    await expect(client.quoteShop({ count: 999 })).rejects.toThrow(Q2IPError);
  });

  it("buyProxies", async () => {
    mock.onPost(`${BASE_URL}/api/shop/buy`, { country: "DE", city: "Berlin", count: 1 }).reply(200, {
      ok: true,
      got: 1,
      want: 1,
      chargedCents: 5,
      rows: [{ host: "1.2.3.4", port: 1080, username: "u", password: "p" }],
    });
    const res = await client.buyProxies({ country: "DE", city: "Berlin", count: 1 });
    expect(res.got).toBe(1);

    mock.onPost(`${BASE_URL}/api/shop/buy`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.buyProxies({ country: "DE", count: 1 })).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("getProxies, exportProxies, checkProxies", async () => {
    mock.onGet(`${BASE_URL}/api/shop/proxies`).reply(200, { ok: true, rows: [] });
    await expect(client.getProxies()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/shop/proxies`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getProxies()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/shop/proxies/export`, { params: { format: "csv" } }).reply(200, "host,port\n1.2.3.4,1080");
    await expect(client.exportProxies({ format: "csv" })).resolves.toContain("1.2.3.4");
    mock.onGet(`${BASE_URL}/api/shop/proxies/export`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.exportProxies()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/shop/proxies/check`, { ids: [1] }).reply(200, { ok: true });
    await expect(client.checkProxies({ ids: [1] })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/shop/proxies/check`).reply(400, { ok: false, error: "Invalid ids" });
    await expect(client.checkProxies({ ids: [] })).rejects.toThrow(Q2IPError);
  });

  it("Eco per GB endpoints: config, generate, password, usage, eco-locations", async () => {
    mock.onGet(`${BASE_URL}/api/traffic/config`).reply(200, { ok: true });
    await expect(client.getTrafficConfig()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/traffic/config`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getTrafficConfig()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/traffic/generate`, { kind: "sticky", country: "DE" }).reply(200, { ok: true, lines: [] });
    await expect(client.generateTrafficProxies({ kind: "sticky", country: "DE" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/traffic/generate`).reply(400, { ok: false, error: "Invalid country" });
    await expect(client.generateTrafficProxies({ country: "XX" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/traffic/password`).reply(200, { ok: true, password: "new" });
    await expect(client.changeTrafficPassword()).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/traffic/password`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.changeTrafficPassword()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/traffic/usage`, { params: { days: 7 } }).reply(200, { ok: true, rows: [] });
    await expect(client.getTrafficUsage({ days: 7 })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/traffic/usage`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getTrafficUsage()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/docs/eco-locations.json`).reply(200, { countries: [] });
    await expect(client.getEcoLocations()).resolves.toEqual({ countries: [] });
    mock.onGet(`${BASE_URL}/api/docs/eco-locations.json`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getEcoLocations()).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("Ports endpoints: config, list, create, update, rotate, delete, export, groups, changePortIp", async () => {
    mock.onGet(`${BASE_URL}/api/ports/config`).reply(200, { ok: true });
    await expect(client.getPortsConfig()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/ports/config`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getPortsConfig()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/ports/list`).reply(200, { ok: true, rows: [] });
    await expect(client.listPorts()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/ports/list`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.listPorts()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/ports/create`, { count: 2, country: "DE", rotate: "link" }).reply(200, { ok: true });
    await expect(client.createPorts({ count: 2, country: "DE", rotate: "link" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/create`).reply(400, { ok: false, error: "Limit exceeded" });
    await expect(client.createPorts({ count: 999 })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/ports/update`, { id: 1, name: "farm" }).reply(200, { ok: true });
    await expect(client.updatePorts({ id: 1, name: "farm" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/update`).reply(404, { ok: false, error: "Not found" });
    await expect(client.updatePorts({ id: 999 })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/ports/rotate`, { ids: [1] }).replyOnce(200, { ok: true });
    await expect(client.rotatePorts({ ids: [1] })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/rotate`).replyOnce(400, { ok: false, error: "Cooldown" });
    await expect(client.rotatePorts({ ids: [1] })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/ports/delete`, { ids: [1] }).replyOnce(200, { ok: true });
    await expect(client.deletePorts({ ids: [1] })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/delete`).replyOnce(401, { ok: false, code: "unauthorized" });
    await expect(client.deletePorts({ ids: [1] })).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/ports/export`, { format: "antidetect", addr: "ip" }).replyOnce(200, { ok: true, text: "..." });
    await expect(client.exportPorts({ format: "antidetect", addr: "ip" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/export`).replyOnce(401, { ok: false, code: "unauthorized" });
    await expect(client.exportPorts()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/ports/groups`, { action: "add", name: "g1" }).replyOnce(200, { ok: true });
    await expect(client.managePortGroups({ action: "add", name: "g1" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/ports/groups`).replyOnce(400, { ok: false, error: "Duplicate" });
    await expect(client.managePortGroups({ action: "add", name: "g1" })).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/changeIP?LOGIN:PASS`).reply(200, "OK");
    await expect(client.changePortIp("LOGIN:PASS")).resolves.toBe("OK");
    mock.onGet(`${BASE_URL}/api/changeIP?BAD:CRED`).reply(403, "Invalid credentials");
    await expect(client.changePortIp("BAD:CRED")).rejects.toThrow(Q2IPError);
  });

  it("Servers & Account endpoints: gates, gates/status, me, transactions, topup, invoices, sessions, reveal, agent.md", async () => {
    mock.onGet(`${BASE_URL}/api/gates`).reply(200, { ok: true, gates: [] });
    await expect(client.getGates()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/gates`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getGates()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/gates/status`).reply(200, { ok: true, gates: [{ name: "DE1", host: "de.q2ip.com", ip: "203.0.113.10", port: 1111, country: "DE", online: true }] });
    const gs = await client.getGatesStatus();
    expect(gs.gates[0].online).toBe(true);
    mock.onGet(`${BASE_URL}/api/gates/status`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getGatesStatus()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/me`).reply(200, { ok: true, balanceCents: 195 });
    await expect(client.getMe()).resolves.toMatchObject({ ok: true, balanceCents: 195 });
    mock.onGet(`${BASE_URL}/api/me`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getMe()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/me/transactions`).reply(200, { ok: true, rows: [] });
    await expect(client.getTransactions()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/me/transactions`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getTransactions()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/me/topup`, { amount: 10, method: "crypto" }).reply(200, { ok: true, id: "inv_1" });
    await expect(client.topup({ amount: 10, method: "crypto" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/me/topup`).reply(400, { ok: false, error: "Min amount" });
    await expect(client.topup({ amount: 0, method: "crypto" })).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/me/invoices`).reply(200, { ok: true, rows: [] });
    await expect(client.getInvoices()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/me/invoices`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getInvoices()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/me/sessions`).reply(200, { ok: true, rows: [] });
    await expect(client.getSessions()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/me/sessions`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getSessions()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/me/token/reveal`).reply(200, { ok: true, token: "Q2-abc" });
    await expect(client.revealToken()).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/me/token/reveal`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.revealToken()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/docs/agent.md`).reply(200, "# q2ip API Guide");
    await expect(client.getAgentDocs()).resolves.toBe("# q2ip API Guide");
    mock.onGet(`${BASE_URL}/api/docs/agent.md`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getAgentDocs()).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("Sub-accounts endpoints", async () => {
    mock.onGet(`${BASE_URL}/api/sub/status`).reply(200, { ok: true, eligible: true });
    await expect(client.getSubStatus()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/sub/status`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getSubStatus()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/sub/open`).reply(200, { ok: true });
    await expect(client.openSubAccess()).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/open`).reply(403, { ok: false, error: "Not eligible" });
    await expect(client.openSubAccess()).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/create`, { count: 1, gb: 5, name: "c1" }).reply(200, { ok: true, subs: [] });
    await expect(client.createSubAccounts({ count: 1, gb: 5, name: "c1" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/create`).reply(400, { ok: false, error: "Insufficient balance" });
    await expect(client.createSubAccounts({ count: 1, gb: 5 })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/topup`, { id: "rs_1", gb: 10 }).reply(200, { ok: true });
    await expect(client.topupSubAccount({ id: "rs_1", gb: 10 })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/topup`).reply(404, { ok: false, error: "Not found" });
    await expect(client.topupSubAccount({ id: "rs_x", gb: 10 })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/generate`, { id: "rs_1", country: "US" }).reply(200, { ok: true, lines: [] });
    await expect(client.generateSubProxies({ id: "rs_1", country: "US" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/generate`).reply(400, { ok: false, error: "Bad params" });
    await expect(client.generateSubProxies({ id: "rs_1" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/update`, { id: "rs_1", banned: true }).reply(200, { ok: true });
    await expect(client.updateSubAccount({ id: "rs_1", banned: true })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/update`).reply(404, { ok: false, error: "Not found" });
    await expect(client.updateSubAccount({ id: "rs_x" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/password`, { id: "rs_1" }).reply(200, { ok: true });
    await expect(client.resetSubPassword({ id: "rs_1" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/password`).reply(404, { ok: false, error: "Not found" });
    await expect(client.resetSubPassword({ id: "rs_x" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/delete`, { id: "rs_1", burn: true }).reply(200, { ok: true });
    await expect(client.deleteSubAccount({ id: "rs_1", burn: true })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/delete`).reply(404, { ok: false, error: "Not found" });
    await expect(client.deleteSubAccount({ id: "rs_x" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/sub/purge`, { scope: "empty" }).reply(200, { ok: true });
    await expect(client.purgeSubAccounts({ scope: "empty" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/sub/purge`).reply(400, { ok: false, error: "Invalid scope" });
    await expect(client.purgeSubAccounts({ scope: "bad" })).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/sub/list`, { params: { status: "active", page: 1 } }).reply(200, { ok: true, rows: [] });
    await expect(client.listSubAccounts({ status: "active", page: 1 })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/sub/list`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.listSubAccounts()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/sub/get`, { params: { id: "rs_1" } }).reply(200, { ok: true, sub: { id: "rs_1" } });
    await expect(client.getSubAccount("rs_1")).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/sub/get`).reply(404, { ok: false, error: "Not found" });
    await expect(client.getSubAccount("rs_x")).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/sub/usage`, { params: { id: "rs_1", days: 30 } }).reply(200, { ok: true, rows: [] });
    await expect(client.getSubUsage({ id: "rs_1", days: 30 })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/sub/usage`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getSubUsage({ id: "rs_1" })).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/sub/stats`, { params: { days: 30 } }).reply(200, { ok: true });
    await expect(client.getSubStats({ days: 30 })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/sub/stats`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getSubStats()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/sub/export`, { params: { format: "csv" } }).reply(200, "id,login\nrs_1,u1");
    await expect(client.exportSubAccounts({ format: "csv" })).resolves.toContain("rs_1");
    mock.onGet(`${BASE_URL}/api/sub/export`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.exportSubAccounts()).rejects.toThrow(Q2IPUnauthorizedError);
  });

  it("Optimal and Regular pool endpoints", async () => {
    mock.onGet(`${BASE_URL}/api/optimal/config`).reply(200, { ok: true });
    await expect(client.getOptimalConfig()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/optimal/config`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getOptimalConfig()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/optimal/geo/bg`).reply(200, { ok: true });
    await expect(client.getOptimalGeo("bg")).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/optimal/geo/xx`).reply(404, { ok: false, error: "Not found" });
    await expect(client.getOptimalGeo("xx")).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/optimal/places`, { params: { q: "burgas" } }).replyOnce(200, { ok: true, rows: [] });
    await expect(client.searchOptimalPlaces({ q: "burgas" })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/optimal/places`).replyOnce(401, { ok: false, code: "unauthorized" });
    await expect(client.searchOptimalPlaces({ q: "burgas" })).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onPost(`${BASE_URL}/api/optimal/generate`, { country: "bg" }).reply(200, { ok: true });
    await expect(client.generateOptimalProxies({ country: "bg" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/optimal/generate`).reply(400, { ok: false, error: "Bad request" });
    await expect(client.generateOptimalProxies({})).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/regular/config`).reply(200, { ok: true });
    await expect(client.getRegularConfig()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/regular/config`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getRegularConfig()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/regular/locations`, { params: { pool: "residential", level: "cities", country: "us" } }).reply(200, { ok: true, rows: [] });
    await expect(client.getRegularLocations({ pool: "residential", level: "cities", country: "us" })).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/regular/locations`).reply(400, { ok: false, error: "Bad params" });
    await expect(client.getRegularLocations({ pool: "bad", level: "cities" })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/regular/buy`, { pool: "residential", gb: 5 }).replyOnce(200, { ok: true });
    await expect(client.buyRegularTraffic({ pool: "residential", gb: 5 })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/regular/buy`).replyOnce(400, { ok: false, error: "Low balance" });
    await expect(client.buyRegularTraffic({ pool: "residential", gb: 5 })).rejects.toThrow(Q2IPError);

    mock.onPost(`${BASE_URL}/api/regular/generate`, { pool: "residential" }).replyOnce(200, { ok: true });
    await expect(client.generateRegularProxies({ pool: "residential" })).resolves.toMatchObject({ ok: true });
    mock.onPost(`${BASE_URL}/api/regular/generate`).replyOnce(400, { ok: false, error: "Bad request" });
    await expect(client.generateRegularProxies({})).rejects.toThrow(Q2IPError);

    mock.onGet(`${BASE_URL}/api/regular/balances`).reply(200, { ok: true });
    await expect(client.getRegularBalances()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/regular/balances`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getRegularBalances()).rejects.toThrow(Q2IPUnauthorizedError);

    mock.onGet(`${BASE_URL}/api/regular/orders`).reply(200, { ok: true, rows: [] });
    await expect(client.getRegularOrders()).resolves.toMatchObject({ ok: true });
    mock.onGet(`${BASE_URL}/api/regular/orders`).reply(401, { ok: false, code: "unauthorized" });
    await expect(client.getRegularOrders()).rejects.toThrow(Q2IPUnauthorizedError);
  });
});

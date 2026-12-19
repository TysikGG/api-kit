import crypto from "crypto";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { CryptoPay, CryptoPayError, verifyWebhookSignature } from "../src/index.js";

const SAMPLE_INVOICE = {
  invoice_id: 1,
  hash: "IVabc",
  currency_type: "crypto",
  asset: "USDT",
  amount: "12.50",
  bot_invoice_url: "https://t.me/CryptoBot?start=IVabc",
  mini_app_invoice_url: "https://t.me/CryptoBot/app?startapp=invoice-IVabc",
  web_app_invoice_url: "https://app.send.tg/invoices/IVabc",
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
  allow_comments: true,
  allow_anonymous: true,
  paid_anonymously: false,
};

describe("CryptoPay", () => {
  let mock: MockAdapter;
  let client: CryptoPay;

  beforeEach(() => {
    const createSpy = axios.create;
    mock = new MockAdapter(axios);
    jest.spyOn(axios, "create").mockImplementation((config) => {
      const instance = createSpy(config);
      mock = new MockAdapter(instance);
      return instance;
    });
    client = new CryptoPay({ token: "12345:TEST_TOKEN" });
  });

  afterEach(() => {
    mock.restore();
    jest.restoreAllMocks();
  });

  it("throws when token is missing", () => {
    expect(() => new CryptoPay({ token: "" })).toThrow("token is required");
  });

  it("uses testnet base URL when testnet is true", () => {
    const createSpy = axios.create as jest.Mock;
    createSpy.mockClear();
    new CryptoPay({ token: "12345:TEST_TOKEN", testnet: true });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: "https://testnet-pay.crypt.bot/api" })
    );
  });

  it("getMe sends GET /getMe with Crypto-Pay-API-Token header", async () => {
    mock.onGet("/getMe").reply((config) => {
      expect(config.headers?.["Crypto-Pay-API-Token"]).toBe("12345:TEST_TOKEN");
      return [
        200,
        {
          ok: true,
          result: { app_id: 1, name: "MyApp", payment_processing_bot_username: "CryptoBot" },
        },
      ];
    });
    const me = await client.getMe();
    expect(me.app_id).toBe(1);
  });

  it("getMe throws CryptoPayError on API error", async () => {
    mock.onGet("/getMe").reply(401, { ok: false, error: { code: 401, name: "UNAUTHORIZED" } });
    await expect(client.getMe()).rejects.toMatchObject({
      name: "CryptoPayError",
      code: 401,
      errorName: "UNAUTHORIZED",
    });
  });

  it("createInvoice and error", async () => {
    mock.onPost("/createInvoice").reply(200, { ok: true, result: SAMPLE_INVOICE });
    const inv = await client.createInvoice({ asset: "USDT", amount: "12.50" });
    expect(inv.invoice_id).toBe(1);

    mock
      .onPost("/createInvoice")
      .reply(400, { ok: false, error: { code: 400, name: "AMOUNT_TOO_SMALL" } });
    await expect(client.createInvoice({ asset: "USDT", amount: "0" })).rejects.toBeInstanceOf(
      CryptoPayError
    );
  });

  it("deleteInvoice and error", async () => {
    mock.onPost("/deleteInvoice").reply(200, { ok: true, result: true });
    expect(await client.deleteInvoice(1)).toBe(true);

    mock
      .onPost("/deleteInvoice")
      .reply(404, { ok: false, error: { code: 404, name: "INVOICE_NOT_FOUND" } });
    await expect(client.deleteInvoice(999)).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("createCheck and error", async () => {
    mock.onPost("/createCheck").reply(200, {
      ok: true,
      result: {
        check_id: 10,
        hash: "CQabc",
        asset: "USDT",
        amount: "5.00",
        bot_check_url: "https://t.me/CryptoBot?start=CQabc",
        status: "active",
        created_at: "2026-01-01T00:00:00Z",
      },
    });
    const check = await client.createCheck({ asset: "USDT", amount: "5.00" });
    expect(check.check_id).toBe(10);

    mock
      .onPost("/createCheck")
      .reply(400, { ok: false, error: { code: 400, name: "INSUFFICIENT_FUNDS" } });
    await expect(client.createCheck({ asset: "USDT", amount: "999999" })).rejects.toBeInstanceOf(
      CryptoPayError
    );
  });

  it("deleteCheck and error", async () => {
    mock.onPost("/deleteCheck").reply(200, { ok: true, result: true });
    expect(await client.deleteCheck(10)).toBe(true);

    mock
      .onPost("/deleteCheck")
      .reply(404, { ok: false, error: { code: 404, name: "CHECK_NOT_FOUND" } });
    await expect(client.deleteCheck(999)).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("transfer and error", async () => {
    mock.onPost("/transfer").reply(200, {
      ok: true,
      result: {
        transfer_id: 7,
        spend_id: "sp-1",
        user_id: 123,
        asset: "USDT",
        amount: "2.00",
        status: "completed",
        completed_at: "2026-01-01T00:00:00Z",
      },
    });
    const tx = await client.transfer({
      user_id: 123,
      asset: "USDT",
      amount: "2.00",
      spend_id: "sp-1",
    });
    expect(tx.transfer_id).toBe(7);

    mock
      .onPost("/transfer")
      .reply(400, { ok: false, error: { code: 400, name: "INSUFFICIENT_FUNDS" } });
    await expect(
      client.transfer({ user_id: 123, asset: "USDT", amount: "9999", spend_id: "sp-2" })
    ).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("swap and error", async () => {
    mock.onPost("/swap").reply(200, {
      ok: true,
      result: {
        swap_id: "k3VqT8mZb1XcR5nWy7LpD",
        spend_id: "order-1",
        source_asset: "TON",
        source_amount: "10",
        target_asset: "USDT",
        target_amount: "24.5",
        rate: "2.45",
      },
    });
    const sw = await client.swap({
      source_asset: "TON",
      target_asset: "USDT",
      amount: "10",
      spend_id: "order-1",
    });
    expect(sw.swap_id).toBe("k3VqT8mZb1XcR5nWy7LpD");

    mock
      .onPost("/swap")
      .reply(400, { ok: false, error: { code: 400, name: "SOURCE_ASSET_INVALID" } });
    await expect(
      client.swap({ source_asset: "BAD", target_asset: "USDT", amount: "10", spend_id: "order-2" })
    ).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("getInvoices, getChecks, getTransfers and errors", async () => {
    mock.onPost("/getInvoices").reply(200, { ok: true, result: { items: [SAMPLE_INVOICE] } });
    expect((await client.getInvoices({ status: "active" })).items).toHaveLength(1);

    mock.onPost("/getChecks").reply(200, { ok: true, result: { items: [] } });
    expect((await client.getChecks()).items).toHaveLength(0);

    mock.onPost("/getTransfers").reply(200, { ok: true, result: { items: [] } });
    expect((await client.getTransfers()).items).toHaveLength(0);

    mock.onPost("/getInvoices").reply(200, { ok: false, error: { code: 400, name: "BAD" } });
    await expect(client.getInvoices()).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("getBalance, getExchangeRates, getCurrencies, getStats and errors", async () => {
    mock
      .onGet("/getBalance")
      .reply(200, { ok: true, result: [{ currency_code: "USDT", available: "100", onhold: "0" }] });
    expect((await client.getBalance())[0].currency_code).toBe("USDT");

    mock.onGet("/getExchangeRates").reply(200, {
      ok: true,
      result: [
        {
          is_valid: true,
          is_crypto: true,
          is_fiat: false,
          source: "TON",
          target: "USD",
          rate: "2.45",
        },
      ],
    });
    expect((await client.getExchangeRates())[0].rate).toBe("2.45");

    mock.onGet("/getCurrencies").reply(200, {
      ok: true,
      result: [
        {
          is_blockchain: true,
          is_stablecoin: true,
          is_fiat: false,
          name: "Tether",
          code: "USDT",
          decimals: 6,
        },
      ],
    });
    expect((await client.getCurrencies())[0].code).toBe("USDT");

    mock.onPost("/getStats").reply(200, {
      ok: true,
      result: {
        volume: 100,
        conversion: 50,
        unique_users_count: 5,
        created_invoice_count: 10,
        paid_invoice_count: 5,
        start_at: "2026-01-01T00:00:00Z",
        end_at: "2026-01-02T00:00:00Z",
      },
    });
    expect((await client.getStats()).paid_invoice_count).toBe(5);

    mock.onGet("/getBalance").reply(401, { ok: false, error: { code: 401, name: "UNAUTHORIZED" } });
    await expect(client.getBalance()).rejects.toBeInstanceOf(CryptoPayError);
  });

  it("verifyWebhookSignature validates HMAC-SHA-256 correctly", () => {
    const token = "12345:SECRET";
    const body = JSON.stringify({ update_id: 1, update_type: "invoice_paid" });
    const secret = crypto.createHash("sha256").update(token).digest();
    const validSig = crypto.createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyWebhookSignature(token, body, validSig)).toBe(true);
    expect(verifyWebhookSignature(token, body, "bad-signature")).toBe(false);
    expect(verifyWebhookSignature(token, body, undefined)).toBe(false);
    expect(verifyWebhookSignature("", body, validSig)).toBe(false);
  });
});

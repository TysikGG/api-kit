import crypto from "crypto";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import {
  XRocketForbiddenError,
  XRocketNotFoundError,
  XRocketPay,
  XRocketPayError,
  XRocketRateLimitError,
  XRocketUnauthorizedError,
  verifyWebhookSignature,
} from "../src/index.js";

describe("XRocketPay", () => {
  let mock: MockAdapter;
  let client: XRocketPay;

  beforeEach(() => {
    const createSpy = axios.create;
    mock = new MockAdapter(axios);
    jest.spyOn(axios, "create").mockImplementation((config) => {
      const instance = createSpy(config);
      mock = new MockAdapter(instance);
      return instance;
    });
    client = new XRocketPay({ token: "jwt-token" });
  });

  afterEach(() => {
    mock.restore();
    jest.restoreAllMocks();
  });

  it("uses testnet base URL when testnet is true", () => {
    const createSpy = axios.create as jest.Mock;
    createSpy.mockClear();
    new XRocketPay({ token: "jwt-token", testnet: true });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: "https://pay.api.testnet.xrocket.exchange" })
    );
  });

  it("app & public endpoints succeed and map errors", async () => {
    mock.onGet("/health").reply(200, { status: "ok" });
    mock.onGet("/api/v1/app-info").reply((config) => {
      expect(config.headers?.Authorization).toBe("Bearer jwt-token");
      return [200, { id: "app_1" }];
    });
    mock.onGet("/api/v1/balances").reply(200, { balances: [] });
    mock.onGet("/api/v1/currencies").reply(200, { currencies: ["TON", "USDT"] });
    mock.onGet("/api/v1/rates").reply(200, { rates: [] });

    expect(await client.health()).toEqual({ status: "ok" });
    expect(await client.getAppInfo()).toEqual({ id: "app_1" });
    expect(await client.getBalances()).toEqual({ balances: [] });
    expect(await client.getCurrencies({ kind: "crypto" })).toEqual({ currencies: ["TON", "USDT"] });
    expect(await client.getRates({ base: "USD", assets: "TON" })).toEqual({ rates: [] });

    mock.onGet("/api/v1/app-info").reply(401, { message: "Unauthorized" });
    await expect(client.getAppInfo()).rejects.toBeInstanceOf(XRocketUnauthorizedError);

    mock.onGet("/api/v1/balances").reply(429, { message: "Rate limit" });
    await expect(client.getBalances()).rejects.toBeInstanceOf(XRocketRateLimitError);
  });

  it("invoice endpoints succeed and map errors", async () => {
    mock.onPost("/api/v1/invoices").reply(200, { id: "inv_1" });
    mock.onGet("/api/v1/invoices").reply(200, { items: [] });
    mock.onGet("/api/v1/invoice").reply(200, { id: "inv_1" });
    mock.onDelete("/api/v1/invoice").reply(200, { deleted: true });
    mock.onGet("/api/v1/invoice/payments").reply(200, { items: [] });
    mock.onPost("/api/v1/invoices/payments/address").reply(201, { address: "UQ..." });

    expect(await client.createInvoice({ priceAmount: "10", priceCurrency: "USDT" })).toEqual({
      id: "inv_1",
    });
    expect(await client.getInvoices()).toEqual({ items: [] });
    expect(await client.getInvoice({ invoiceId: "inv_1" })).toEqual({ id: "inv_1" });
    expect(await client.deleteInvoice({ invoiceId: "inv_1" })).toEqual({ deleted: true });
    expect(await client.getInvoicePayments({ invoiceId: "inv_1" })).toEqual({ items: [] });
    expect(
      await client.createInvoicePaymentAddress({ invoiceId: "inv_1" }, { payNetwork: "TON" })
    ).toEqual({ address: "UQ..." });

    mock.onGet("/api/v1/invoice").reply(404, { message: "Invoice not found" });
    await expect(client.getInvoice({ invoiceId: "missing" })).rejects.toBeInstanceOf(
      XRocketNotFoundError
    );
  });

  it("personal cheque & multi-cheque endpoints succeed and map errors", async () => {
    mock.onPost("/api/v1/personal-cheques").reply(200, { id: "pc_1" });
    mock.onGet("/api/v1/personal-cheques").reply(200, { items: [] });
    mock.onGet("/api/v1/personal-cheque").reply(200, { id: "pc_1" });
    mock.onPut("/api/v1/personal-cheques").reply(200, { id: "pc_1" });
    mock.onDelete("/api/v1/personal-cheques").reply(200, { deleted: true });

    mock.onPost("/api/v1/multi-cheques").reply(201, { id: "mc_1" });
    mock.onGet("/api/v1/multi-cheques").reply(200, { items: [] });
    mock.onGet("/api/v1/multi-cheque").reply(200, { id: "mc_1" });
    mock.onPut("/api/v1/multi-cheques").reply(200, { id: "mc_1" });
    mock.onDelete("/api/v1/multi-cheques").reply(200, { deleted: true });

    expect(await client.createPersonalCheque({ asset: "USDT", amount: "1" })).toEqual({
      id: "pc_1",
    });
    expect(await client.getPersonalCheques()).toEqual({ items: [] });
    expect(await client.getPersonalCheque({ id: "pc_1" })).toEqual({ id: "pc_1" });
    expect(await client.updatePersonalCheque({ id: "pc_1" })).toEqual({ id: "pc_1" });
    expect(await client.deletePersonalCheque({ id: "pc_1" })).toEqual({ deleted: true });

    expect(await client.createMultiCheque({ asset: "USDT", amountPerUser: "1", users: 5 })).toEqual(
      { id: "mc_1" }
    );
    expect(await client.getMultiCheques()).toEqual({ items: [] });
    expect(await client.getMultiCheque({ id: "mc_1" })).toEqual({ id: "mc_1" });
    expect(await client.updateMultiCheque({ id: "mc_1" })).toEqual({ id: "mc_1" });
    expect(await client.deleteMultiCheque({ id: "mc_1" })).toEqual({ deleted: true });

    mock.onPost("/api/v1/personal-cheques").reply(403, { message: "Forbidden" });
    await expect(
      client.createPersonalCheque({ asset: "USDT", amount: "1" })
    ).rejects.toBeInstanceOf(XRocketForbiddenError);
  });

  it("payout, withdrawal, and swap endpoints succeed and map errors", async () => {
    mock.onPost("/api/v1/payouts").reply(200, { id: "po_1" });
    mock.onGet("/api/v1/payouts").reply(200, { items: [] });
    mock.onGet("/api/v1/payout").reply(200, { id: "po_1" });
    mock.onPost("/api/v1/mass-payouts").reply(200, { count: 1 });

    mock.onPost("/api/v1/withdrawals").reply(200, { id: "wd_1" });
    mock.onGet("/api/v1/withdrawals").reply(200, { items: [] });
    mock.onGet("/api/v1/withdrawal").reply(200, { id: "wd_1" });
    mock.onGet("/api/v1/withdrawal-quotas").reply(200, { quotas: [] });
    mock.onPost("/api/v1/withdrawal-link").reply(200, { url: "https://..." });

    mock.onPost("/api/v1/swap").reply(201, { id: "sw_1" });
    mock.onPost("/api/v1/swap/estimate").reply(200, { rate: "1.2" });
    mock.onGet("/api/v1/swaps").reply(200, { items: [] });
    mock.onGet("/api/v1/swap/sw_1").reply(200, { id: "sw_1" });
    mock.onGet("/api/v1/swap/assets-in").reply(200, { assets: ["USDT"] });
    mock.onGet("/api/v1/swap/assets-out").reply(200, { assets: ["TON"] });
    mock.onGet("/api/v1/swap/params").reply(200, { min: "1", max: "1000" });

    expect(
      await client.createPayout({
        target: "123",
        targetType: "telegram_user_id",
        asset: "USDT",
        amount: "1",
      })
    ).toEqual({ id: "po_1" });
    expect(await client.getPayouts()).toEqual({ items: [] });
    expect(await client.getPayout({ id: "po_1" })).toEqual({ id: "po_1" });
    expect(
      await client.createMassPayouts({ asset: "USDT", payouts: [{ target: "123", amount: "1" }] })
    ).toEqual({ count: 1 });

    expect(
      await client.createWithdrawal({ network: "TON", address: "EQ...", asset: "USDT", amount: "1" })
    ).toEqual({ id: "wd_1" });
    expect(await client.getWithdrawals()).toEqual({ items: [] });
    expect(await client.getWithdrawal({ id: "wd_1" })).toEqual({ id: "wd_1" });
    expect(await client.getWithdrawalQuotas()).toEqual({ quotas: [] });
    expect(
      await client.createWithdrawalLink({
        network: "TON",
        address: "EQ...",
        asset: "USDT",
        amount: "1",
      })
    ).toEqual({ url: "https://..." });

    expect(await client.createSwap({ fromAsset: "USDT", toAsset: "TON", amount: "10" })).toEqual({
      id: "sw_1",
    });
    expect(await client.estimateSwap({ fromAsset: "USDT", toAsset: "TON", amount: "10" })).toEqual({
      rate: "1.2",
    });
    expect(await client.getSwaps()).toEqual({ items: [] });
    expect(await client.getSwap("sw_1")).toEqual({ id: "sw_1" });
    expect(await client.getSwapAssetsIn()).toEqual({ assets: ["USDT"] });
    expect(await client.getSwapAssetsOut()).toEqual({ assets: ["TON"] });
    expect(await client.getSwapParams({ assetIn: "USDT", assetOut: "TON" })).toEqual({
      min: "1",
      max: "1000",
    });

    mock.onPost("/api/v1/swap").reply(400, { message: "Invalid pair", code: "BAD_PAIR" });
    await expect(
      client.createSwap({ fromAsset: "A", toAsset: "B", amount: "1" })
    ).rejects.toBeInstanceOf(XRocketPayError);
  });

  it("verifyWebhookSignature validates v1 HMAC-SHA256 and replay window", () => {
    const secret = "whsec_test";
    const body = '{"event":"invoice_paid"}';
    const ts = "1761724800000";
    const sig = crypto.createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");

    const headers = {
      Signature: sig,
      "Signature-Version": "v1",
      "Signature-Timestamp": ts,
    };

    expect(verifyWebhookSignature(secret, body, headers, { nowMs: 1761724801000 })).toBe(true);
    expect(verifyWebhookSignature(secret, body, headers, { nowMs: 1761725800000 })).toBe(false);
    expect(
      verifyWebhookSignature(
        secret,
        body,
        { ...headers, "Signature-Version": "v2" },
        { nowMs: 1761724801000 }
      )
    ).toBe(false);
    expect(
      verifyWebhookSignature(
        secret,
        body,
        { ...headers, Signature: "deadbeef" },
        { nowMs: 1761724801000 }
      )
    ).toBe(false);
  });
});

import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import {
  LztMarket,
  LztMarketError,
  LztMarketForbiddenError,
  LztMarketNotFoundError,
  LztMarketRateLimitError,
  LztMarketUnauthorizedError,
  verifyWebhookSecret,
} from "../src/index.js";

const SAMPLE_SYSTEM_INFO = {
  rate_limit: { limit: 300, remaining: 299, reset: 1735689660 },
  visitor_id: 12345,
  time: 1735689600,
  log_id: 999,
};

const SAMPLE_INVOICE = {
  additional_data: '{"order":1}',
  amount: 500,
  comment: "Order #1",
  expires_at: 1735693200,
  invoice_date: 1735689600,
  invoice_id: 12345,
  is_test: false,
  merchant_id: 77,
  paid_date: 0,
  payer_user_id: 0,
  payment_id: "order-1",
  resend_attempts: 0,
  status: "not_paid",
  url: "https://lzt.market/invoice/12345/",
  url_callback: "https://example.com/callback",
  url_success: "https://example.com/success",
  user_id: 100,
};

describe("LztMarket", () => {
  let mock: MockAdapter;
  let client: LztMarket;

  beforeEach(() => {
    const createSpy = axios.create;
    mock = new MockAdapter(axios);
    jest.spyOn(axios, "create").mockImplementation((config) => {
      const instance = createSpy(config);
      mock = new MockAdapter(instance);
      return instance;
    });
    client = new LztMarket({ token: "test-token", locale: "en" });
  });

  afterEach(() => {
    mock.restore();
    jest.restoreAllMocks();
  });

  it("throws when token is missing", () => {
    expect(() => new LztMarket({ token: "" })).toThrow("token is required");
  });

  describe("createInvoice", () => {
    it("sends POST /invoice with Bearer auth and returns invoice", async () => {
      mock.onPost("/invoice").reply((config) => {
        expect(config.headers?.Authorization).toBe("Bearer test-token");
        expect(config.params?.locale).toBe("en");
        expect(JSON.parse(config.data)).toEqual({
          currency: "rub",
          amount: 500,
          payment_id: "order-1",
          comment: "Order #1",
          url_success: "https://example.com/success",
          url_callback: "https://example.com/callback",
          merchant_id: 77,
        });
        return [200, { invoice: SAMPLE_INVOICE, system_info: SAMPLE_SYSTEM_INFO }];
      });

      const res = await client.createInvoice({
        currency: "rub",
        amount: 500,
        payment_id: "order-1",
        comment: "Order #1",
        url_success: "https://example.com/success",
        url_callback: "https://example.com/callback",
        merchant_id: 77,
      });

      expect(res.invoice.invoice_id).toBe(12345);
      expect(res.invoice.url).toBe("https://lzt.market/invoice/12345/");
    });

    it("throws LztMarketError on 400 API error", async () => {
      mock.onPost("/invoice").reply(400, {
        errors: ["Please enter the invoice amount from 1 to 100000"],
        system_info: SAMPLE_SYSTEM_INFO,
      });

      await expect(
        client.createInvoice({
          currency: "rub",
          amount: 0,
          payment_id: "order-bad",
          comment: "bad",
          url_success: "https://example.com/success",
          merchant_id: 77,
        })
      ).rejects.toMatchObject({
        name: "LztMarketError",
        statusCode: 400,
        errors: ["Please enter the invoice amount from 1 to 100000"],
      });
    });
  });

  describe("getInvoice", () => {
    it("sends GET /invoice with query params", async () => {
      mock.onGet("/invoice").reply((config) => {
        expect(config.params).toEqual({ invoice_id: 12345, locale: "en" });
        return [200, { invoice: SAMPLE_INVOICE, system_info: SAMPLE_SYSTEM_INFO }];
      });

      const res = await client.getInvoice({ invoice_id: 12345 });
      expect(res.invoice.payment_id).toBe("order-1");
    });

    it("throws when neither invoice_id nor payment_id is given", async () => {
      await expect(client.getInvoice({})).rejects.toThrow(
        "Either invoice_id or payment_id must be provided"
      );
    });

    it("throws LztMarketNotFoundError on 404", async () => {
      mock.onGet("/invoice").reply(404, {
        errors: ["Invoice not found"],
        system_info: SAMPLE_SYSTEM_INFO,
      });

      await expect(client.getInvoice({ invoice_id: 999999 })).rejects.toBeInstanceOf(
        LztMarketNotFoundError
      );
    });
  });

  describe("listInvoices", () => {
    it("sends GET /invoice/list with filters", async () => {
      mock.onGet("/invoice/list").reply((config) => {
        expect(config.params).toEqual({ page: 2, status: "paid", currency: "usd", locale: "en" });
        return [
          200,
          {
            invoices: [SAMPLE_INVOICE],
            count: 1,
            page: 2,
            perPage: 20,
            system_info: SAMPLE_SYSTEM_INFO,
          },
        ];
      });

      const res = await client.listInvoices({ page: 2, status: "paid", currency: "usd" });
      expect(res.count).toBe(1);
      expect(res.invoices).toHaveLength(1);
    });

    it("throws LztMarketUnauthorizedError on 401", async () => {
      mock.onGet("/invoice/list").reply(401, {
        errors: ["Invalid or expired access token."],
      });

      await expect(client.listInvoices()).rejects.toBeInstanceOf(LztMarketUnauthorizedError);
    });
  });

  describe("refundInvoice", () => {
    it("sends POST /invoice/refund with invoice_id", async () => {
      mock.onPost("/invoice/refund").reply((config) => {
        expect(JSON.parse(config.data)).toEqual({ invoice_id: 12345 });
        return [200, { invoice: SAMPLE_INVOICE, system_info: SAMPLE_SYSTEM_INFO }];
      });

      const res = await client.refundInvoice(12345);
      expect(res.invoice.invoice_id).toBe(12345);
    });

    it("throws LztMarketForbiddenError on 403", async () => {
      mock.onPost("/invoice/refund").reply(403, {
        errors: ["You do not have permission to view this page or perform this action."],
      });

      await expect(client.refundInvoice(12345)).rejects.toBeInstanceOf(LztMarketForbiddenError);
    });
  });

  describe("getBalances", () => {
    it("sends GET /balance/exchange", async () => {
      mock.onGet("/balance/exchange").reply(200, {
        from: {
          balance: {
            balance: "1000.00",
            convertedBalance: 1000,
            fullTitle: "Main balance",
            title: "Balance",
            type: "balance",
          },
        },
        to: { balance: {} },
        system_info: SAMPLE_SYSTEM_INFO,
      });

      const res = await client.getBalances();
      expect(res.from.balance.balance).toBe("1000.00");
    });

    it("throws LztMarketRateLimitError on 429", async () => {
      mock.onGet("/balance/exchange").reply(
        429,
        { errors: ["Too Many Requests"] },
        { "x-ratelimit-reset": "1735689700" }
      );

      await expect(client.getBalances()).rejects.toMatchObject({
        name: "LztMarketRateLimitError",
        statusCode: 429,
        rateLimitReset: 1735689700,
      });
    });
  });

  describe("getCurrencies", () => {
    it("sends GET /currency", async () => {
      mock.onGet("/currency").reply(200, {
        currencies: {
          USD: { title: "US Dollar", rate: 0.011, formattedRate: "0.011", symbol: "$" },
        },
        lastUpdate: 1735689600,
        visitorCurrency: "USD",
        system_info: SAMPLE_SYSTEM_INFO,
      });

      const res = await client.getCurrencies();
      expect(res.visitorCurrency).toBe("USD");
      expect(res.currencies.USD.symbol).toBe("$");
    });

    it("throws LztMarketError on 200 payload with errors array", async () => {
      mock.onGet("/currency").reply(200, {
        errors: ["Unexpected API error"],
      });

      await expect(client.getCurrencies()).rejects.toBeInstanceOf(LztMarketError);
    });
  });

  describe("verifyWebhookSecret", () => {
    it("returns true for matching secret and false otherwise", () => {
      expect(verifyWebhookSecret("my-merchant-secret", "my-merchant-secret")).toBe(true);
      expect(verifyWebhookSecret("wrong-secret", "my-merchant-secret")).toBe(false);
      expect(verifyWebhookSecret(undefined, "my-merchant-secret")).toBe(false);
      expect(verifyWebhookSecret(["my-merchant-secret"], "my-merchant-secret")).toBe(false);
      expect(verifyWebhookSecret("short", "much-longer-secret")).toBe(false);
    });
  });
});

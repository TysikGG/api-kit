import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import {
  AnyMessage,
  AnyMessageActivationError,
  AnyMessageAuthError,
  AnyMessageBalanceError,
  AnyMessageError,
  AnyMessageNoEmailsError,
  AnyMessageRatioBlockError,
  AnyMessageValidationError,
  AnyMessageWaitMessageError,
} from "../src/index.js";

describe("AnyMessage client", () => {
  let mock: MockAdapter;
  let client: AnyMessage;

  beforeEach(() => {
    const instance = axios.create({ baseURL: "https://api.anymessage.shop" });
    mock = new MockAdapter(instance);
    client = new AnyMessage({ token: "test-token", axios: instance });
  });

  afterEach(() => {
    mock.restore();
    delete process.env.ANYMESSAGE_TOKEN;
    delete process.env.ANYMESSAGE_API_TOKEN;
  });

  describe("constructor", () => {
    it("throws AnyMessageAuthError when token is missing", () => {
      delete process.env.ANYMESSAGE_TOKEN;
      delete process.env.ANYMESSAGE_API_TOKEN;
      expect(() => new AnyMessage()).toThrow(AnyMessageAuthError);
    });

    it("accepts a token string directly", () => {
      const c = new AnyMessage("direct-token");
      expect(c).toBeInstanceOf(AnyMessage);
    });

    it("reads token from ANYMESSAGE_TOKEN env var", () => {
      process.env.ANYMESSAGE_TOKEN = "env-token";
      const c = new AnyMessage();
      expect(c).toBeInstanceOf(AnyMessage);
    });
  });

  describe("getBalance", () => {
    it("returns parsed numeric balance on success", async () => {
      mock.onGet("/user/balance", { params: { token: "test-token" } }).reply(200, {
        status: "success",
        balance: "12.34",
      });

      const balance = await client.getBalance();
      expect(balance).toBe(12.34);
    });

    it("throws AnyMessageAuthError on token error", async () => {
      mock.onGet("/user/balance").reply(200, {
        status: "error",
        value: "token",
      });

      await expect(client.getBalance()).rejects.toThrow(AnyMessageAuthError);
    });
  });

  describe("getEmailQuantity", () => {
    it("returns domain quantities for a site", async () => {
      mock
        .onGet("/email/quantity", { params: { token: "test-token", site: "instagram.com" } })
        .reply(200, {
          status: "success",
          data: { "gmx.com": { count: 10, price: 0.0015 } },
        });

      const data = await client.getEmailQuantity("instagram.com");
      expect(data).toEqual({ "gmx.com": { count: 10, price: 0.0015 } });
    });

    it("throws AnyMessageValidationError on site error", async () => {
      mock.onGet("/email/quantity").reply(200, {
        status: "error",
        value: "site",
      });

      await expect(client.getEmailQuantity("invalid")).rejects.toThrow(AnyMessageValidationError);
    });
  });

  describe("orderEmail", () => {
    it("orders a short-term email with aggregator domains", async () => {
      mock
        .onGet("/email/order", {
          params: {
            token: "test-token",
            site: "instagram.com",
            domain: "mailcom,gmx",
            regex: "\\d{6}",
            subject: "Verify",
          },
        })
        .reply(200, {
          status: "success",
          id: "1001",
          email: "anymessagetest@gmx.com",
        });

      const order = await client.orderEmail({
        site: "instagram.com",
        domain: ["mailcom", "gmx"],
        regex: "\\d{6}",
        subject: "Verify",
      });

      expect(order).toEqual({
        status: "success",
        id: "1001",
        email: "anymessagetest@gmx.com",
      });
    });

    it("throws AnyMessageBalanceError on no balance", async () => {
      mock.onGet("/email/order").reply(200, {
        status: "error",
        value: "no balance",
      });

      await expect(
        client.orderEmail({ site: "instagram.com", domain: "gmx.com" })
      ).rejects.toThrow(AnyMessageBalanceError);
    });

    it("throws AnyMessageNoEmailsError on no emails", async () => {
      mock.onGet("/email/order").reply(200, {
        status: "error",
        value: "no emails",
      });

      await expect(
        client.orderEmail({ site: "instagram.com", domain: "gmx.com" })
      ).rejects.toThrow(AnyMessageNoEmailsError);
    });

    it("throws AnyMessageRatioBlockError on ratio block", async () => {
      mock.onGet("/email/order").reply(200, {
        status: "error",
        value: "ratio block",
      });

      await expect(
        client.orderEmail({ site: "instagram.com", domain: "gmx.com" })
      ).rejects.toThrow(AnyMessageRatioBlockError);
    });
  });

  describe("getMessage", () => {
    it("returns JSON message when preview is omitted", async () => {
      mock
        .onGet("/email/getmessage", { params: { token: "test-token", id: "1001" } })
        .reply(200, {
          status: "success",
          value: null,
          message: "<html><body>Code: 123456</body></html>",
        });

      const msg = await client.getMessage({ id: "1001" });
      expect(msg).toEqual({
        status: "success",
        value: null,
        message: "<html><body>Code: 123456</body></html>",
      });
    });

    it("returns raw HTML string when preview=true", async () => {
      mock
        .onGet("/email/getmessage", { params: { token: "test-token", id: "1001", preview: 1 } })
        .reply(200, "<!DOCTYPE html><html><body>Hello</body></html>");

      const html = await client.getMessage({ id: "1001", preview: true });
      expect(html).toBe("<!DOCTYPE html><html><body>Hello</body></html>");
    });

    it("throws AnyMessageWaitMessageError when waiting for message", async () => {
      mock.onGet("/email/getmessage").reply(200, {
        status: "error",
        value: "wait message",
      });

      await expect(client.getMessage({ id: "1001" })).rejects.toThrow(AnyMessageWaitMessageError);
    });

    it("throws AnyMessageActivationError when activation is canceled", async () => {
      mock.onGet("/email/getmessage").reply(200, {
        status: "error",
        value: "activation canceled",
      });

      await expect(client.getMessage({ id: "1001" })).rejects.toThrow(AnyMessageActivationError);
    });
  });

  describe("reorderEmail", () => {
    it("reorders by id", async () => {
      mock
        .onGet("/email/reorder", { params: { token: "test-token", id: "1001" } })
        .reply(200, {
          status: "success",
          id: "1002",
          email: "anymessagetest@gmx.com",
        });

      const res = await client.reorderEmail({ id: "1001" });
      expect(res.id).toBe("1002");
    });

    it("reorders by email and site", async () => {
      mock
        .onGet("/email/reorder", {
          params: {
            token: "test-token",
            email: "anymessagetest@gmx.com",
            site: "instagram.com",
          },
        })
        .reply(200, {
          status: "success",
          id: "1003",
          email: "anymessagetest@gmx.com",
        });

      const res = await client.reorderEmail({
        email: "anymessagetest@gmx.com",
        site: "instagram.com",
      });
      expect(res.id).toBe("1003");
    });

    it("throws AnyMessageActivationError when email is banned", async () => {
      mock.onGet("/email/reorder").reply(200, {
        status: "error",
        value: "email banned",
      });

      await expect(client.reorderEmail({ id: "1001" })).rejects.toThrow(AnyMessageActivationError);
    });
  });

  describe("cancelEmail", () => {
    it("cancels an activation", async () => {
      mock
        .onGet("/email/cancel", { params: { token: "test-token", id: "1001" } })
        .reply(200, {
          status: "success",
          value: "activation canceled",
        });

      const res = await client.cancelEmail("1001");
      expect(res.value).toBe("activation canceled");
    });

    it("throws AnyMessageActivationError when already canceled", async () => {
      mock.onGet("/email/cancel").reply(200, {
        status: "error",
        value: "activation already canceled",
      });

      await expect(client.cancelEmail("1001")).rejects.toThrow(AnyMessageActivationError);
    });
  });

  describe("ratio endpoints", () => {
    it("fetches activation ratio with full flag", async () => {
      mock
        .onGet("/user/getratio", { params: { token: "test-token", full: "" } })
        .reply(200, {
          status: "success",
          data: [
            {
              site: "instagram",
              domain: "gmx.com",
              success: 10,
              cancels: 2,
              all: 12,
              ratio: 0.833,
              cancel_percent: 0,
            },
          ],
        });

      const ratios = await client.getRatio(true);
      expect(ratios).toHaveLength(1);
      expect(ratios[0].site).toBe("instagram");
    });

    it("throws on getRatio error", async () => {
      mock.onGet("/user/getratio").reply(200, { status: "error", value: "token" });
      await expect(client.getRatio()).rejects.toThrow(AnyMessageAuthError);
    });

    it("enables block ratio", async () => {
      mock
        .onGet("/user/enableBlockRatio", { params: { token: "test-token" } })
        .reply(200, { status: "success" });

      const res = await client.enableBlockRatio();
      expect(res.status).toBe("success");
    });

    it("throws on enableBlockRatio error", async () => {
      mock.onGet("/user/enableBlockRatio").reply(200, { status: "error", value: "token" });
      await expect(client.enableBlockRatio()).rejects.toThrow(AnyMessageAuthError);
    });

    it("disables block ratio", async () => {
      mock
        .onGet("/user/disableBlockRatio", { params: { token: "test-token" } })
        .reply(200, { status: "success" });

      const res = await client.disableBlockRatio();
      expect(res.status).toBe("success");
    });

    it("throws on disableBlockRatio error", async () => {
      mock.onGet("/user/disableBlockRatio").reply(200, { status: "error", value: "token" });
      await expect(client.disableBlockRatio()).rejects.toThrow(AnyMessageAuthError);
    });
  });

  describe("longlive-email endpoints", () => {
    it("fetches long-live email quantities", async () => {
      mock
        .onGet("/longlive-email/quantity", {
          params: { token: "test-token", site: "instagram.com" },
        })
        .reply(200, {
          status: "success",
          data: { "hotmail.com": { count: 93, price: 0.006 } },
        });

      const stock = await client.getLongliveQuantity("instagram.com");
      expect(stock["hotmail.com"]).toEqual({ count: 93, price: 0.006 });
    });

    it("throws on getLongliveQuantity error", async () => {
      mock.onGet("/longlive-email/quantity").reply(200, { status: "error", value: "site" });
      await expect(client.getLongliveQuantity("bad")).rejects.toThrow(AnyMessageValidationError);
    });

    it("orders long-live emails (single or bulk)", async () => {
      mock
        .onGet("/longlive-email/order", {
          params: {
            token: "test-token",
            site: "instagram.com",
            domain: "hotmail.com",
            count: 2,
          },
        })
        .reply(200, {
          status: "success",
          count: 2,
          emails: [
            {
              id: 66,
              email: "a@hotmail.com",
              imap: { password: "p1", link: "stackmind.buzz", port: "993" },
            },
            {
              id: 67,
              email: "b@hotmail.com",
              imap: { password: "p2", link: "stackmind.buzz", port: "993" },
            },
          ],
          total_price: 0.012,
        });

      const order = await client.orderLongliveEmail({
        site: "instagram.com",
        domain: "hotmail.com",
        count: 2,
      });

      expect(order.count).toBe(2);
      expect(order.emails).toHaveLength(2);
      expect(order.total_price).toBe(0.012);
    });

    it("throws on orderLongliveEmail error", async () => {
      mock.onGet("/longlive-email/order").reply(200, { status: "error", value: "no balance" });
      await expect(
        client.orderLongliveEmail({ site: "instagram.com", domain: "hotmail.com" })
      ).rejects.toThrow(AnyMessageBalanceError);
    });

    it("fetches long-live history", async () => {
      mock
        .onGet("/longlive-email/history", {
          params: { token: "test-token", offset: 1, limit: 10 },
        })
        .reply(200, {
          status: "success",
          data: {
            "124": [
              {
                alive: true,
                messages: null,
                id: 124,
                from: "instagram",
                imap: { password: "pw", link: "stackmind.buzz", port: 993 },
                price: 0.006,
                email: "example@outlook.com",
                received_at: 1771879100,
              },
            ],
          },
        });

      const history = await client.getLongliveHistory({ offset: 1, limit: 10 });
      expect(history["124"][0].email).toBe("example@outlook.com");
    });

    it("throws on getLongliveHistory error", async () => {
      mock.onGet("/longlive-email/history").reply(200, { status: "error", value: "token" });
      await expect(client.getLongliveHistory()).rejects.toThrow(AnyMessageAuthError);
    });

    it("fetches long-live last messages", async () => {
      mock
        .onGet("/longlive-email/getlastmessages", {
          params: { token: "test-token", id: 124, subject: "Code" },
        })
        .reply(200, {
          status: "success",
          data: [
            {
              subject: "Code",
              from: "noreply@instagram.com",
              message: "<p>123456</p>",
              created_at: "1771879200",
            },
          ],
        });

      const msgs = await client.getLongliveLastMessages({ id: 124, subject: "Code" });
      expect(msgs[0].subject).toBe("Code");
    });

    it("throws on getLongliveLastMessages error", async () => {
      mock
        .onGet("/longlive-email/getlastmessages")
        .reply(200, { status: "error", value: "no activation" });
      await expect(client.getLongliveLastMessages({ id: 999 })).rejects.toThrow(
        AnyMessageActivationError
      );
    });

    it("fetches long-live all messages", async () => {
      mock
        .onGet("/longlive-email/getmessages", {
          params: { token: "test-token", id: 124, created_at: 1771879000, subject: "Welcome" },
        })
        .reply(200, {
          status: "success",
          data: [
            {
              id: "124",
              email: "example@outlook.com",
              from: "instagram",
              imap: { password: "pw", link: "stackmind.buzz", port: "993" },
              created_at: "1771879100",
            },
          ],
        });

      const msgs = await client.getLongliveMessages({
        id: 124,
        createdAt: 1771879000,
        subject: "Welcome",
      });
      expect(msgs[0].email).toBe("example@outlook.com");
    });

    it("throws on getLongliveMessages error", async () => {
      mock
        .onGet("/longlive-email/getmessages")
        .reply(200, { status: "error", value: "no activation" });
      await expect(client.getLongliveMessages({ id: 999 })).rejects.toThrow(
        AnyMessageActivationError
      );
    });

    it("finds long-live email or returns empty array", async () => {
      mock
        .onGet("/longlive-email/findemail", {
          params: { token: "test-token", email: "example@outlook.com" },
        })
        .reply(200, {
          status: "success",
          data: [
            {
              id: "124",
              email: "example@outlook.com",
              from: "instagram",
              imap: { password: "pw", link: "stackmind.buzz", port: "993" },
              created_at: "1771879100",
            },
          ],
        });

      const found = await client.findLongliveEmail("example@outlook.com");
      expect(found).toHaveLength(1);

      mock
        .onGet("/longlive-email/findemail", {
          params: { token: "test-token", email: "missing@outlook.com" },
        })
        .reply(200, []);

      const notFound = await client.findLongliveEmail("missing@outlook.com");
      expect(notFound).toEqual([]);
    });

    it("throws on findLongliveEmail error", async () => {
      mock.onGet("/longlive-email/findemail").reply(200, { status: "error", value: "token" });
      await expect(client.findLongliveEmail("example@outlook.com")).rejects.toThrow(
        AnyMessageAuthError
      );
    });
  });

  it("wraps HTTP errors into AnyMessageError", async () => {
    mock.onGet("/user/balance").reply(500, { status: "error", value: "internal error" });
    await expect(client.getBalance()).rejects.toThrow(AnyMessageError);
  });
});

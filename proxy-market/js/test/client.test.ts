import MockAdapter from "axios-mock-adapter";
import {
  ProxyMarket,
  ProxyMarketBadRequestError,
  ProxyMarketError,
  ProxyMarketForbiddenError,
  ProxyMarketLowBalanceError,
} from "../src/index.js";

const API_KEY = "test_api_key";
const BASE_URL = "https://api.dashboard.proxy.market";

describe("ProxyMarket client", () => {
  let client: ProxyMarket;
  let mock: MockAdapter;

  beforeEach(() => {
    client = new ProxyMarket({ apiKey: API_KEY });
    // Access internal axios instance for mocking
    mock = new MockAdapter((client as unknown as { http: any }).http);
  });

  afterEach(() => {
    mock.restore();
  });

  it("throws ProxyMarketError when API key is missing", async () => {
    const prev = process.env.PROXY_MARKET_API_KEY;
    delete process.env.PROXY_MARKET_API_KEY;
    try {
      const noKeyClient = new ProxyMarket();
      await expect(noKeyClient.getBalance()).rejects.toThrow(ProxyMarketError);
    } finally {
      if (prev !== undefined) {
        process.env.PROXY_MARKET_API_KEY = prev;
      }
    }
  });

  describe("getBalance", () => {
    it("returns account balance", async () => {
      mock.onGet(`${BASE_URL}/dev-api/balance/${API_KEY}`).reply(200, { balance: 42.5 });
      const res = await client.getBalance();
      expect(res.balance).toBe(42.5);
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onGet(`${BASE_URL}/dev-api/balance/${API_KEY}`).reply(403, {
        name: "Forbidden",
        message: "Invalid api_key",
        code: 0,
        status: 403,
      });
      await expect(client.getBalance()).rejects.toThrow(ProxyMarketForbiddenError);
    });
  });

  describe("getProxies", () => {
    it("returns proxy list with pagination", async () => {
      const payload = {
        success: true,
        balance: 1.5,
        list: {
          error: false,
          total: 1,
          page_size: 10,
          data: [
            {
              id: 1,
              ip: "127.0.0.1",
              ip_out: "2ad2::1212::23c1::93wq",
              http_port: 80,
              socks_port: 81,
              login: "test_login",
              password: "test_password",
              comment: "For purchase testing",
              country: "ru",
              expires_at: "2030-01-01",
              is_hidden: 0,
              attached_ip: "127.0.0.1",
              bought_at: "2021-08-01 20:00:00",
              type: "ipv4",
              proxy_type: "server",
              rotation_settings: null,
            },
          ],
        },
      };

      mock
        .onPost(`${BASE_URL}/dev-api/list/${API_KEY}`, {
          type: "ipv4",
          proxy_type: "server",
          page: 1,
          page_size: 10,
        })
        .reply(200, payload);

      const res = await client.getProxies({
        type: "ipv4",
        proxy_type: "server",
        page: 1,
        page_size: 10,
      });
      expect(res.success).toBe(true);
      expect(res.list.data).toHaveLength(1);
      expect(res.list.data[0].id).toBe(1);
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onPost(`${BASE_URL}/dev-api/list/${API_KEY}`).reply(400, {
        message: "The limit field is required.",
      });
      await expect(client.getProxies()).rejects.toThrow(ProxyMarketBadRequestError);
    });
  });

  describe("buyProxies", () => {
    it("wraps params in PurchaseBilling and returns order_id", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/buy-proxy/${API_KEY}`, {
          PurchaseBilling: { count: 1, duration: 30, type: 101, country: "ru" },
        })
        .reply(200, { success: true, balance: 10.5, order_id: 99 });

      const res = await client.buyProxies({
        count: 1,
        duration: 30,
        type: 101,
        country: "ru",
      });
      expect(res.order_id).toBe(99);
      expect(res.balance).toBe(10.5);
    });

    it("throws ProxyMarketLowBalanceError on LOW_BALANCE", async () => {
      mock.onPost(`${BASE_URL}/dev-api/buy-proxy/${API_KEY}`).reply(200, {
        success: false,
        balance: 0.5,
        code: "LOW_BALANCE",
      });
      await expect(client.buyProxies({ count: 1, duration: 30, type: 100 })).rejects.toThrow(
        ProxyMarketLowBalanceError
      );
    });
  });

  describe("prolongProxies", () => {
    it("joins array of proxy IDs and wraps in ProlongationForm", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/prolong/${API_KEY}`, {
          ProlongationForm: { duration: 30, proxies: "1,2,3" },
        })
        .reply(200, { success: true, balance: 8.0 });

      const res = await client.prolongProxies({ duration: 30, proxies: [1, 2, 3] });
      expect(res.success).toBe(true);
      expect(res.balance).toBe(8.0);
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onPost(`${BASE_URL}/dev-api/prolong/${API_KEY}`).reply(403, {
        name: "Forbidden",
        message: "Invalid api_key",
        code: 0,
        status: 403,
      });
      await expect(client.prolongProxies({ proxies: "1" })).rejects.toThrow(
        ProxyMarketForbiddenError
      );
    });
  });

  describe("changeRotation", () => {
    it("returns updated rotation settings", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/change-rotation/${API_KEY}`, { id: 1, rotate: 15 })
        .reply(200, {
          success: true,
          rotation_settings: {
            rotate: 15,
            rotate_min: 5,
            rotate_max: 60,
            rotate_can_change: true,
            can_disable: true,
          },
        });

      const res = await client.changeRotation({ id: 1, rotate: 15 });
      expect(res.rotation_settings.rotate).toBe(15);
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onPost(`${BASE_URL}/dev-api/change-rotation/${API_KEY}`).reply(400, {
        message: "Choose another period",
      });
      await expect(client.changeRotation({ id: 1, rotate: 15 })).rejects.toThrow(
        ProxyMarketBadRequestError
      );
    });
  });

  describe("searchProducts", () => {
    it("returns paginated products", async () => {
      mock
        .onGet(`${BASE_URL}/dev-api/v2/products/${API_KEY}`, {
          params: { country: "ru", page: 1, perPage: 10 },
        })
        .reply(200, {
          data: [
            {
              id: 1,
              country: "ru",
              hasRotation: false,
              rotationPeriod: "",
              speed: "100",
              totalOver: "",
              proxyType: "ipv4",
              productType: "server",
              prices: [{ productId: 1, count: 10, price: 300, duration: 30 }],
            },
          ],
          metadata: { page: 1, perPage: 10, lastPage: 1, total: 1 },
        });

      const res = await client.searchProducts({ country: "ru", page: 1, perPage: 10 });
      expect(res.data).toHaveLength(1);
      expect(res.metadata.total).toBe(1);
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/products/${API_KEY}`).reply(400, {
        message: "The limit field is required.",
      });
      await expect(client.searchProducts()).rejects.toThrow(ProxyMarketBadRequestError);
    });
  });

  describe("getPurposes", () => {
    it("returns list of purposes", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/purposes/${API_KEY}`).reply(200, {
        data: [{ id: 1, name: "For all sites", name_en: "For all sites" }],
      });

      const res = await client.getPurposes();
      expect(res.data[0].id).toBe(1);
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/purposes/${API_KEY}`).reply(403, {
        message: "Invalid api_key",
      });
      await expect(client.getPurposes()).rejects.toThrow(ProxyMarketForbiddenError);
    });
  });

  describe("buyProxiesV2", () => {
    it("purchases proxies by productId", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/v2/buy-proxies/${API_KEY}`, {
          productId: 123,
          duration: 30,
          count: 1,
        })
        .reply(200, { success: true, balance: 50, order_id: 202 });

      const res = await client.buyProxiesV2({ productId: 123, duration: 30, count: 1 });
      expect(res.order_id).toBe(202);
    });

    it("throws ProxyMarketLowBalanceError on LOW_BALANCE", async () => {
      mock.onPost(`${BASE_URL}/dev-api/v2/buy-proxies/${API_KEY}`).reply(200, {
        success: false,
        balance: 0,
        code: "LOW_BALANCE",
      });
      await expect(
        client.buyProxiesV2({ productId: 123, duration: 30, count: 1 })
      ).rejects.toThrow(ProxyMarketLowBalanceError);
    });
  });

  describe("getTrafficPrices", () => {
    it("returns traffic price tiers", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/traffic-prices/${API_KEY}`).reply(200, {
        data: [{ traffic: 1, price: 300 }],
      });

      const res = await client.getTrafficPrices();
      expect(res.data[0].traffic).toBe(1);
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/traffic-prices/${API_KEY}`).reply(403, {
        message: "Invalid api_key",
      });
      await expect(client.getTrafficPrices()).rejects.toThrow(ProxyMarketForbiddenError);
    });
  });

  describe("buyTraffic", () => {
    it("purchases traffic in GB", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/v2/buy-traffic/${API_KEY}`, { traffic: 5 })
        .reply(200, { success: true, balance: 100 });

      const res = await client.buyTraffic({ traffic: 5 });
      expect(res.success).toBe(true);
    });

    it("throws ProxyMarketLowBalanceError on LOW_BALANCE", async () => {
      mock.onPost(`${BASE_URL}/dev-api/v2/buy-traffic/${API_KEY}`).reply(200, {
        success: false,
        balance: 0,
        code: "LOW_BALANCE",
      });
      await expect(client.buyTraffic({ traffic: 5 })).rejects.toThrow(
        ProxyMarketLowBalanceError
      );
    });
  });

  describe("getPackages", () => {
    it("returns paginated traffic packages", async () => {
      mock
        .onGet(`${BASE_URL}/dev-api/v2/packages/${API_KEY}`, {
          params: { page: 1, perPage: 10 },
        })
        .reply(200, {
          data: [
            {
              id: 1,
              expires_at: 1710367103,
              total: 1073741824,
              used: 0,
              name: "resident shared",
              proxies_count: 1,
              is_active: true,
              prepaid: true,
            },
          ],
          metadata: { page: 1, perPage: 10, lastPage: 1, total: 1 },
        });

      const res = await client.getPackages({ page: 1, perPage: 10 });
      expect(res.data[0].id).toBe(1);
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/packages/${API_KEY}`).reply(400, {
        message: "The perPage field is required.",
      });
      await expect(client.getPackages()).rejects.toThrow(ProxyMarketBadRequestError);
    });
  });

  describe("getTrafficStatistics", () => {
    it("returns traffic usage statistics", async () => {
      mock
        .onGet(`${BASE_URL}/dev-api/v2/traffic-statistics/${API_KEY}`, {
          params: { proxy_type: "resident", from: "2024-01-01", to: "2024-01-31" },
        })
        .reply(200, {
          data: [{ t: 1710367103, traffic: 1073741824 }],
          total: 1073741824,
        });

      const res = await client.getTrafficStatistics({
        proxy_type: "resident",
        from: "2024-01-01",
        to: "2024-01-31",
      });
      expect(res.total).toBe(1073741824);
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/traffic-statistics/${API_KEY}`).reply(400, {
        message: "The proxy type field is required.",
      });
      await expect(
        client.getTrafficStatistics({
          proxy_type: "resident",
          from: "2024-01-01",
          to: "2024-01-31",
        })
      ).rejects.toThrow(ProxyMarketBadRequestError);
    });
  });

  describe("getPackageCountries", () => {
    it("returns available countries", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/package/countries/${API_KEY}`).reply(200, {
        data: ["af", "ru", "us"],
      });

      const res = await client.getPackageCountries();
      expect(res.data).toEqual(["af", "ru", "us"]);
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/package/countries/${API_KEY}`).reply(403, {
        message: "Invalid api_key",
      });
      await expect(client.getPackageCountries()).rejects.toThrow(ProxyMarketForbiddenError);
    });
  });

  describe("getPackageRegionsAndCities", () => {
    it("returns regions with cities", async () => {
      mock
        .onGet(`${BASE_URL}/dev-api/v2/package/regions-and-cities/${API_KEY}`, {
          params: { country: "ru" },
        })
        .reply(200, {
          data: [{ id: 1, name: "Moscow", country: "ru", cities: [{ id: 1, name: "Moscow" }] }],
        });

      const res = await client.getPackageRegionsAndCities({ country: "ru" });
      expect(res.data[0].cities[0].name).toBe("Moscow");
    });

    it("throws ProxyMarketForbiddenError on 403", async () => {
      mock.onGet(`${BASE_URL}/dev-api/v2/package/regions-and-cities/${API_KEY}`).reply(403, {
        message: "Invalid api_key",
      });
      await expect(client.getPackageRegionsAndCities()).rejects.toThrow(
        ProxyMarketForbiddenError
      );
    });
  });

  describe("createPackageProxy", () => {
    it("creates a proxy inside a package", async () => {
      mock
        .onPost(`${BASE_URL}/dev-api/v2/package/create-proxy/${API_KEY}`, {
          packageId: 1,
          country: "af",
          rotation: 0,
        })
        .reply(200, {});

      await expect(
        client.createPackageProxy({ packageId: 1, country: "af", rotation: 0 })
      ).resolves.toEqual({});
    });

    it("throws ProxyMarketBadRequestError on 400", async () => {
      mock.onPost(`${BASE_URL}/dev-api/v2/package/create-proxy/${API_KEY}`).reply(400, {
        message: "The packageId field is required.",
      });
      await expect(
        client.createPackageProxy({ packageId: 0, country: "af", rotation: 0 })
      ).rejects.toThrow(ProxyMarketBadRequestError);
    });
  });
});

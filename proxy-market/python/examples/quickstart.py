import os
import sys

from proxy_market import ProxyMarket


def main() -> None:
    api_key = os.environ.get("PROXY_MARKET_API_KEY")
    if not api_key:
        print("Set PROXY_MARKET_API_KEY before running this example.", file=sys.stderr)
        sys.exit(1)

    with ProxyMarket(api_key=api_key) as client:
        balance = client.get_balance()
        print("Balance:", balance["balance"])

        products = client.search_products(page=1, per_page=5)
        total = products["metadata"]["total"]
        print(f"Found {total} products (showing {len(products['data'])}):")
        for product in products["data"]:
            print(
                f"- #{product['id']} {product['country']} "
                f"({product['proxyType']} / {product['productType']})"
            )


if __name__ == "__main__":
    main()

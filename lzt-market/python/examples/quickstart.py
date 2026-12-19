import os
import sys

from lzt_market import LztMarket


def main() -> None:
    token = os.environ.get("LZT_MARKET_TOKEN")
    if not token:
        print("Set LZT_MARKET_TOKEN before running this example.", file=sys.stderr)
        sys.exit(1)

    with LztMarket(token=token) as client:
        balances = client.get_balances()
        print("Main balance:", balances["from"]["balance"])

        currencies = client.get_currencies()
        print("Visitor currency:", currencies["visitorCurrency"])
        print("USD rate:", currencies["currencies"]["USD"])


if __name__ == "__main__":
    main()

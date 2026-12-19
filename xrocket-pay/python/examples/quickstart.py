import os

from xrocket_pay import XRocketPay


def main() -> None:
    token = os.environ.get("XROCKET_PAY_TOKEN")
    testnet = os.environ.get("XROCKET_PAY_TESTNET") == "1"

    with XRocketPay(token=token, testnet=testnet) as client:
        currencies = client.get_currencies()
        print("Currencies:", currencies)

        rates = client.get_rates(base="USD", assets="TON,USDT")
        print("Rates:", rates)

        if token:
            balances = client.get_balances()
            print("Balances:", balances)


if __name__ == "__main__":
    main()

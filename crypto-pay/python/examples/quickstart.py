import os
import sys

from crypto_pay import CryptoPay


def main() -> None:
    token = os.environ.get("CRYPTO_PAY_TOKEN")
    if not token:
        print("Set CRYPTO_PAY_TOKEN before running this example.", file=sys.stderr)
        sys.exit(1)

    testnet = os.environ.get("CRYPTO_PAY_TESTNET") == "1"
    with CryptoPay(token=token, testnet=testnet) as client:
        balance = client.get_balance()
        print("Balances:", balance)

        currencies = client.get_currencies()
        print("Currencies:", ", ".join(c["code"] for c in currencies))


if __name__ == "__main__":
    main()

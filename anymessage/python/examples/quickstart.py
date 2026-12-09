import os
import sys

from anymessage import AnyMessage


def main() -> None:
    token = os.environ.get("ANYMESSAGE_TOKEN") or os.environ.get("ANYMESSAGE_API_TOKEN")
    if not token:
        print("Please set ANYMESSAGE_TOKEN environment variable", file=sys.stderr)
        sys.exit(1)

    with AnyMessage(token) as client:
        balance = client.get_balance()
        print(f"Current balance: {balance}")

        stock = client.get_longlive_quantity("instagram.com")
        print("Long-term email stock for instagram.com:", stock)


if __name__ == "__main__":
    main()

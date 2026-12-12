import os
import sys

from q2ip import Q2IP


def main() -> None:
    api_key = os.environ.get("Q2IP_API_KEY")
    if not api_key:
        print("Set Q2IP_API_KEY before running this example.", file=sys.stderr)
        sys.exit(1)

    with Q2IP(api_key=api_key) as client:
        me = client.get_me()
        print("Account:", me)

        countries = client.get_public_countries()
        print(f"Available countries ({countries['total']}):")
        for row in countries["rows"][:5]:
            print(f"- {row['cc']} ({row['name']}): {row['count']} IPs from ${row['price']}")


if __name__ == "__main__":
    main()

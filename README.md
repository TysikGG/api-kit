# api-kit

[![CI Tests](https://github.com/TysikGG/api-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/TysikGG/api-kit/actions/workflows/ci.yml)
[![CI publish](https://github.com/TysikGG/api-kit/actions/workflows/publish.yml/badge.svg)](https://github.com/TysikGG/api-kit/actions/workflows/publish.yml)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)

Monorepo of production-ready, fully typed, independent API client libraries for automation, messaging, and fintech platforms in TypeScript and Python.

Each package is independent and self-contained. The primary source of truth for setup, configuration, and usage examples is the README in each package directory.

---

## Services & Packages

| Service | Description | JavaScript / TypeScript | Python |
| :--- | :--- | :--- | :--- |
| **Grizzly SMS** | Disposable numbers, SMS and call OTP, rentals, pricing catalogs, retries, and partner push forwarding | [![npm](https://img.shields.io/npm/v/grizzly-sms.svg?label=npm)](https://www.npmjs.com/package/grizzly-sms)<br>[Documentation & Examples](grizzly-sms/js) | [![PyPI](https://img.shields.io/pypi/v/grizzly-sms-client.svg?label=PyPI)](https://pypi.org/project/grizzly-sms-client/)<br>[Documentation & Examples](grizzly-sms/python) |
| **BitcoinVN** | Vietnam cryptocurrency exchange and instant swaps: full public API, quotes, orders, balances, staking, webhooks, and polling | [![npm](https://img.shields.io/npm/v/bitcoinvn.svg?label=npm)](https://www.npmjs.com/package/bitcoinvn)<br>[Documentation & Examples](bitcoinvn/js) | [![PyPI](https://img.shields.io/pypi/v/bitcoinvn.svg?label=PyPI)](https://pypi.org/project/bitcoinvn/)<br>[Documentation & Examples](bitcoinvn/python) |
| **Peak** | Cloudflare Turnstile, 5-second challenge (WAF), and AWS WAF CAPTCHA solver | [![npm](https://img.shields.io/npm/v/peak-client.svg?label=npm)](https://www.npmjs.com/package/peak-client)<br>[Documentation & Examples](peak/js) | [![PyPI](https://img.shields.io/pypi/v/peak-client.svg?label=PyPI)](https://pypi.org/project/peak-client/)<br>[Documentation & Examples](peak/python) |
| **YesCaptcha** | Multi-CAPTCHA recognition: reCAPTCHA, hCaptcha, Turnstile, FunCaptcha, AWS WAF | [![npm](https://img.shields.io/npm/v/yescaptcha-client.svg?label=npm)](https://www.npmjs.com/package/yescaptcha-client)<br>[Documentation & Examples](yescaptcha/js) | [![PyPI](https://img.shields.io/pypi/v/yescaptcha-client.svg?label=PyPI)](https://pypi.org/project/yescaptcha-client/)<br>[Documentation & Examples](yescaptcha/python) |
| **CapMonster Cloud** | CAPTCHA recognition: reCAPTCHA v2/v3/Enterprise, Turnstile, Challenge, Waiting Room, GeeTest, ImageToText, ComplexImage, DataDome, Amazon WAF, TenDI, Binance, plus balance, user-agent, and bad-token reports | [![npm](https://img.shields.io/npm/v/capmonster-client.svg?label=npm)](https://www.npmjs.com/package/capmonster-client)<br>[Documentation & Examples](capmonster/js) | [![PyPI](https://img.shields.io/pypi/v/capmonster-client.svg?label=PyPI)](https://pypi.org/project/capmonster-client/)<br>[Documentation & Examples](capmonster/python) |
| **NextCaptcha** | CAPTCHA solving: reCAPTCHA v2/v3/Enterprise, mobile reCAPTCHA, Cloudflare Turnstile, hCaptcha, FunCaptcha | [![npm](https://img.shields.io/npm/v/nextcaptcha-client.svg?label=npm)](https://www.npmjs.com/package/nextcaptcha-client)<br>[Documentation & Examples](nextcaptcha/js) | [![PyPI](https://img.shields.io/pypi/v/nextcaptcha.svg?label=PyPI)](https://pypi.org/project/nextcaptcha/)<br>[Documentation & Examples](nextcaptcha/python) |
| **SV Number** | Disposable virtual phone numbers & SMS verification API | [![npm](https://img.shields.io/npm/v/sv-number-client.svg?label=npm)](https://www.npmjs.com/package/sv-number-client)<br>[Documentation & Examples](sv-number/js) | [![PyPI](https://img.shields.io/pypi/v/sv-number.svg?label=PyPI)](https://pypi.org/project/sv-number/)<br>[Documentation & Examples](sv-number/python) |
| **SMSBulk** | Virtual phone numbers, disposable email addresses, and OTP verification API | [![npm](https://img.shields.io/npm/v/smsbulk.svg?label=npm)](https://www.npmjs.com/package/smsbulk)<br>[Documentation & Examples](smsbulk/js) | [![PyPI](https://img.shields.io/pypi/v/smsbulk.svg?label=PyPI)](https://pypi.org/project/smsbulk/)<br>[Documentation & Examples](smsbulk/python) |
| **Chaojiying** | Image, coordinate, plate, and free OCR CAPTCHA recognition API (超级鹰) | [![npm](https://img.shields.io/npm/v/chaojiying-client.svg?label=npm)](https://www.npmjs.com/package/chaojiying-client)<br>[Documentation & Examples](chaojiying/js) | [![PyPI](https://img.shields.io/pypi/v/chaojiying.svg?label=PyPI)](https://pypi.org/project/chaojiying/)<br>[Documentation & Examples](chaojiying/python) |
| **Swapzone** | Instant cryptocurrency exchange & DEX cross-chain aggregator API | [![npm](https://img.shields.io/npm/v/swapzone.svg?label=npm)](https://www.npmjs.com/package/swapzone)<br>[Documentation & Examples](swapzone/js) | [![PyPI](https://img.shields.io/pypi/v/swapzone.svg?label=PyPI)](https://pypi.org/project/swapzone/)<br>[Documentation & Examples](swapzone/python) |
| **SimpleSwap** | Instant cryptocurrency exchange API (v3): currencies, pairs, estimates, ranges, market rates, swaps, and deposit confirmation | [![npm](https://img.shields.io/npm/v/simpleswap-client.svg?label=npm)](https://www.npmjs.com/package/simpleswap-client)<br>[Documentation & Examples](simpleswap/js) | [![PyPI](https://img.shields.io/pypi/v/simpleswap-client.svg?label=PyPI)](https://pypi.org/project/simpleswap-client/)<br>[Documentation & Examples](simpleswap/python) |
| **StealthEX** | Instant non-custodial cryptocurrency exchange API | [![npm](https://img.shields.io/npm/v/stealthex.svg?label=npm)](https://www.npmjs.com/package/stealthex)<br>[Documentation & Examples](stealthex/js) | [![PyPI](https://img.shields.io/pypi/v/stealthex.svg?label=PyPI)](https://pypi.org/project/stealthex/)<br>[Documentation & Examples](stealthex/python) |
| **SMSBower** | Temporary virtual phone numbers & SMS verification API | [![npm](https://img.shields.io/npm/v/smsbower-client.svg?label=npm)](https://www.npmjs.com/package/smsbower-client)<br>[Documentation & Examples](smsbower/js) | [![PyPI](https://img.shields.io/pypi/v/smsbower.svg?label=PyPI)](https://pypi.org/project/smsbower/)<br>[Documentation & Examples](smsbower/python) |
| **VAK-SMS** | Virtual phone numbers and SMS OTP receiving service | [![npm](https://img.shields.io/npm/v/vak-sms.svg?label=npm)](https://www.npmjs.com/package/vak-sms)<br>[Documentation & Examples](vak-sms/js) | [![PyPI](https://img.shields.io/pypi/v/vaksms-client.svg?label=PyPI)](https://pypi.org/project/vaksms-client/)<br>[Documentation & Examples](vak-sms/python) |
| **SolveCaptcha** | Human and AI CAPTCHA recognition API (reCAPTCHA, Turnstile, Image) | [![npm](https://img.shields.io/npm/v/solvecaptcha.svg?label=npm)](https://www.npmjs.com/package/solvecaptcha)<br>[Documentation & Examples](solvecaptcha/js) | [![PyPI](https://img.shields.io/pypi/v/solvecaptcha.svg?label=PyPI)](https://pypi.org/project/solvecaptcha/)<br>[Documentation & Examples](solvecaptcha/python) |
| **Give-SMS** | Temporary and rental virtual numbers, SMS OTP activation, and an SMS-Activate compatible API | [![npm](https://img.shields.io/npm/v/give-sms.svg?label=npm)](https://www.npmjs.com/package/give-sms)<br>[Documentation & Examples](give-sms/js) | [![PyPI](https://img.shields.io/pypi/v/give-sms.svg?label=PyPI)](https://pypi.org/project/give-sms/)<br>[Documentation & Examples](give-sms/python) |
| **SideShift** | Instant cross-chain cryptocurrency exchange & DEX aggregator REST API (v2) | [![npm](https://img.shields.io/npm/v/sideshift.svg?label=npm)](https://www.npmjs.com/package/sideshift)<br>[Documentation & Examples](sideshift/js) | [![PyPI](https://img.shields.io/pypi/v/sideshift.svg?label=PyPI)](https://pypi.org/project/sideshift/)<br>[Documentation & Examples](sideshift/python) |
| **2Captcha** | Human-powered and AI CAPTCHA recognition API (reCAPTCHA, Turnstile, hCaptcha) | [![npm](https://img.shields.io/npm/v/2captcha-client.svg?label=npm)](https://www.npmjs.com/package/2captcha-client)<br>[Documentation & Examples](twocaptcha/js) | [![PyPI](https://img.shields.io/pypi/v/2captcha-client.svg?label=PyPI)](https://pypi.org/project/2captcha-client/)<br>[Documentation & Examples](twocaptcha/python) |
| **OnlineSIM** | Disposable and rental virtual phone numbers for SMS OTP receiving API | [![npm](https://img.shields.io/npm/v/onlinesim-client.svg?label=npm)](https://www.npmjs.com/package/onlinesim-client)<br>[Documentation & Examples](onlinesim/js) | [![PyPI](https://img.shields.io/pypi/v/onlinesim.svg?label=PyPI)](https://pypi.org/project/onlinesim/)<br>[Documentation & Examples](onlinesim/python) |
| **SMS-MAN** | Global virtual phone numbers and SMS OTP verification API | [![npm](https://img.shields.io/npm/v/sms-man.svg?label=npm)](https://www.npmjs.com/package/sms-man)<br>[Documentation & Examples](sms-man/js) | [![PyPI](https://img.shields.io/pypi/v/smsman-client.svg?label=PyPI)](https://pypi.org/project/smsman-client/)<br>[Documentation & Examples](sms-man/python) |
| **CapGuru** | Token, click, and slider CAPTCHA solving: reCAPTCHA, Turnstile, GeeTest, TikTok, Binance, AWS, Temu | [![npm](https://img.shields.io/npm/v/capguru-client.svg?label=npm)](https://www.npmjs.com/package/capguru-client)<br>[Documentation & Examples](capguru/js) | [![PyPI](https://img.shields.io/pypi/v/capguru-client.svg?label=PyPI)](https://pypi.org/project/capguru-client/)<br>[Documentation & Examples](capguru/python) |
| **FixedFloat** | Instant cryptocurrency exchange API v2: currencies, fixed and float quotes, XML rates, orders, QR codes, and emergency actions | [![npm](https://img.shields.io/npm/v/fixedfloat-client.svg?label=npm)](https://www.npmjs.com/package/fixedfloat-client)<br>[Documentation & Examples](fixedfloat/js) | [![PyPI](https://img.shields.io/pypi/v/fixedfloat-client.svg?label=PyPI)](https://pypi.org/project/fixedfloat-client/)<br>[Documentation & Examples](fixedfloat/python) |
| **ChangeNOW** | Instant cryptocurrency exchange: partner API v2, legacy v1, anonymous catalogue and v3 quotes, polling, retries, and exchange links | [![npm](https://img.shields.io/npm/v/changenow-client.svg?label=npm)](https://www.npmjs.com/package/changenow-client)<br>[Documentation & Examples](changenow/js) | [![PyPI](https://img.shields.io/pypi/v/changenow-client.svg?label=PyPI)](https://pypi.org/project/changenow-client/)<br>[Documentation & Examples](changenow/python) |
| **Exolix** | Instant cryptocurrency exchange API (v2): currencies, networks, fixed and floating rates, and transactions | [![npm](https://img.shields.io/npm/v/exolix-client.svg?label=npm)](https://www.npmjs.com/package/exolix-client)<br>[Documentation & Examples](exolix/js) | [![PyPI](https://img.shields.io/pypi/v/exolix-client.svg?label=PyPI)](https://pypi.org/project/exolix-client/)<br>[Documentation & Examples](exolix/python) |
| **XMLStock** | Search engine proxy API: Yandex XML, Yandex Live, Google XML SERP, and Wordstat | [![npm](https://img.shields.io/npm/v/xmlstock.svg?label=npm)](https://www.npmjs.com/package/xmlstock)<br>[Documentation & Examples](xmlstock/js) | [![PyPI](https://img.shields.io/pypi/v/xmlstock.svg?label=PyPI)](https://pypi.org/project/xmlstock/)<br>[Documentation & Examples](xmlstock/python) |
| **NotLetters** | Disposable email mailboxes, message search and retrieval, credentials management, and bulk email purchase API | [![npm](https://img.shields.io/npm/v/notletters.svg?label=npm)](https://www.npmjs.com/package/notletters)<br>[Documentation & Examples](notletters/js) | [![PyPI](https://img.shields.io/pypi/v/notletters-client.svg?label=PyPI)](https://pypi.org/project/notletters-client/)<br>[Documentation & Examples](notletters/python) |
| **Steel Proxy** | Datacenter, residential, and rotating proxy reseller & franchise API: catalog, pricing, instant orders, extensions, and marketplace webhooks | [![npm](https://img.shields.io/npm/v/steelproxy.svg?label=npm)](https://www.npmjs.com/package/steelproxy)<br>[Documentation & Examples](steelproxy/js) | [![PyPI](https://img.shields.io/pypi/v/steelproxy.svg?label=PyPI)](https://pypi.org/project/steelproxy/)<br>[Documentation & Examples](steelproxy/python) |
| **HeroSMS** | Virtual phone numbers, SMS and call verification, long-term rentals, pricing catalogs, and activation lifecycle API | [![npm](https://img.shields.io/npm/v/hero-sms-client.svg?label=npm)](https://www.npmjs.com/package/hero-sms-client)<br>[Documentation & Examples](hero-sms/js) | [![PyPI](https://img.shields.io/pypi/v/hero-sms-client.svg?label=PyPI)](https://pypi.org/project/hero-sms-client/)<br>[Documentation & Examples](hero-sms/python) |
| **Greedy SMS** | Virtual phone numbers for SMS & call OTP, long-term rentals, disposable email verification, and pricing API | [![npm](https://img.shields.io/npm/v/greedy-sms.svg?label=npm)](https://www.npmjs.com/package/greedy-sms)<br>[Documentation & Examples](greedy-sms/js) | [![PyPI](https://img.shields.io/pypi/v/greedy-sms.svg?label=PyPI)](https://pypi.org/project/greedy-sms/)<br>[Documentation & Examples](greedy-sms/python) |
| **Proxy Market** | IPv4, IPv6, residential, and mobile proxies: balance, catalog, purchases, prolongations, rotation, traffic packages, and statistics | [![npm](https://img.shields.io/npm/v/proxy-market.svg?label=npm)](https://www.npmjs.com/package/proxy-market)<br>[Documentation & Examples](proxy-market/js) | [![PyPI](https://img.shields.io/pypi/v/proxy-market.svg?label=PyPI)](https://pypi.org/project/proxy-market/)<br>[Documentation & Examples](proxy-market/python) |
| **q2ip** | Per-IP proxy catalog & shop, Eco per-GB, Ports, Sub-accounts, Optimal/Regular pools, and account billing API | [![npm](https://img.shields.io/npm/v/q2ip.svg?label=npm)](https://www.npmjs.com/package/q2ip)<br>[Documentation & Examples](q2ip/js) | [![PyPI](https://img.shields.io/pypi/v/q2ip.svg?label=PyPI)](https://pypi.org/project/q2ip/)<br>[Documentation & Examples](q2ip/python) |
| **AnyMessage** | Short-term email activations, activation rate management, and long-term IMAP mailboxes API | [![npm](https://img.shields.io/npm/v/anymessage-client.svg?label=npm)](https://www.npmjs.com/package/anymessage-client)<br>[Documentation & Examples](anymessage/js) | [![PyPI](https://img.shields.io/pypi/v/anymessage-client.svg?label=PyPI)](https://pypi.org/project/anymessage-client/)<br>[Documentation & Examples](anymessage/python) |

---

## Development

### JavaScript / TypeScript

```bash
cd <service>/js
npm install
npm test          # Run unit test suite (mocked HTTP)
npm run build     # Compile TypeScript to dist/
```

### Python

```bash
cd <service>/python
uv sync
uv run pytest -m "not live"   # Run unit test suite (mocked HTTP)
uv run ruff check .           # Run linter
```

---

## License

All packages in this repository are licensed under the [ISC License](LICENSE).

# BlueMax Capital app — 8 Dec 2026

Member screens from the website were built in the React Native app with the same logic and the same content.

## Home and portfolio

- **Dashboard** — welcome, wallet snapshot, account summary, rewards chart, active packages, network progress, recent activity, and the referral call to action. A new member sees the prompt to start with a first package.
- **My Wallet** — available, reserved, and total balances. Deposit, Transfer, Withdraw, and Invest. Main wallet uses, and the recent ledger.
- **Explore Packages** — pick a package, set an amount, review the quote, and buy from the wallet. Success state after the package is active.
- **My Packages** — active capital, pending activation, and credited daily ROI. Status filters, package list, and package details.

## Referral

- **My Network** — tree, list, and levels, with search and member detail.
- **Level Overview** — the level journey scrolls horizontally. The numbers sit above the connector line.
- **Rank** — current rank, qualification, and volume by leg.

## Rewards and transactions

- **Reward History** — summary, type filters, list, and reward detail.
- **Transaction History** — deposits, rewards, and withdrawals. Tap a row to open the detail.

## Wallet actions

- **Withdrawals** — status filters, list, and withdrawal detail. Only a pending request can be cancelled. The “Reserved (in progress)” label has space from the divider.
- **Withdraw** — amount, BEP20 address, fee preview, review, confirm, and the reserved-balance success state.
- **Deposit** — personal BEP20 address, QR code, Verify deposit, and deposit history.
- **Internal transfer** — send available balance to another member with no fee. Success shows a reference. Sent and received transfers are listed below.

## Account

- **My Profile** — name, email, phone, referral code, member since, sponsor, and notification preferences.
- Password change stays on the Security page, matching the website.

## Navigation

- Screen import errors were fixed. Withdraw, Deposit, Transfer, and Profile open the real screens.

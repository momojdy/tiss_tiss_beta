# Wantiss wallet-only group purchasing — design preview

Date: 2026-12-07. Repository: tiss_tiss_beta, main. Scope: consumer development preview only; no backend writes, database migrations, deployment, production wallet holds, or payment.

## Owner's rule

A buyer must have sufficient available **Wantiss Wallet funds** before entering a qualifying group offer. **Cards are excluded**, including saved cards or split card/Wallet funding. Regular purchase flows remain unchanged.

## Prototype features

- Six explicit, base-product, PHP-priced offers: Studio wireless headphones, The classic cotton tee, The everyday ceramic mug, Everyday insulated bottle, Cloud-soft cushion insert, and Everyday medium-roast coffee. Separate merchant offers cannot inherit them.
- Product page shows sample discounted group price, savings, two local demonstration groups with counts and countdowns, and a Join with Wallet action. Timers remain stable during a JS runtime session but reset on app restart. Participants are explicitly fictional.
- Wallet-only confirmation sheet loads authenticated Wallet balance and attempts to load an active unexpired USD-to-PHP exchange rate. The PHP amount is conservatively converted into USD cents; no fallback FX quote or invented balance is permitted.
- Eligibility rejects signed-out, wallet missing, rate unavailable, insufficient balance, expiry, duplicates, and unknown quote states. Recheck occurs before session-only participation. It never charges or reserves money.
- Demo participation is held in memory, and simulated commitments reduce the displayed balance usable by later demo joins. Account/market change resets this preview state. No real payment, purchase, group, transfer, or refund happens.
- Standard Buy now/Add to cart remain on their existing separate preview route. Group Join never navigates to card checkout.

## Verified backend facts

Read-only inspection of existing Supabase schema confirmed public wallets (user_id, balance), wallet_transactions, and exchange_rates (from_currency, to_currency, market_rate, expires_at, is_active). Wantiss Wallet displays its balance in USD. **At inspection, no active USD-to-PHP rate rows existed.** Consequently the new group join must fail closed with a no-rate message until an approved quote exists. No data or RLS changes were performed.

Goodies already has server-hosted group-cart coordination; this differs from a per-product discounted group-buy promotion, and should not be silently reused for financial settlement.

## Production requirements, not implemented

1. Source authorized campaigns and stock from eligible vendor/admin listings, including regional filtering and moderation.
2. Use a server-authoritative expiry, price, participant cap and valid signed rate lock. Never trust phone time or client-side group counts.
3. Atomically verify unreserved wallet funds, reserve/debit with idempotency and prevent race conditions or negative balances. Reject all cards, cash, split payments and partial funding.
4. Define success, expiry, refund-to-wallet, cancellations, merchant settlement, abuse, disputes and audit trails.
5. Confirm RLS and server ownership of wallet/group ledger writes and validate simultaneous joins, duplicate retries, concurrent purchases, FX expiry, logout, stale quote, expired promo and zero/exact balance.
6. Perform cross-role iOS/Android acceptance and approve production release independently. Existing demo UI is not proof of a functioning payment system.

## Changed files

- previewWalletGroupPolicy.ts
- PreviewWalletGroupBuy.tsx
- PreviewProductScreen.tsx
- useHomeDesignPreview.ts
- HomePreviewJourney.tsx
- tests/home-design-preview.test.cjs

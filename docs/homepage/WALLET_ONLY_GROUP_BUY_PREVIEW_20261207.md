# Wantiss wallet-only group purchasing — design preview

Date: 2026-12-07. Repository: tiss_tiss_beta, main. Scope: consumer development preview only; no backend writes, database migrations, deployment, production wallet holds, or payment.

## Owner's rule

A buyer must have sufficient available **Wantiss Wallet funds** before entering a qualifying group offer. **Cards are excluded**, including saved cards or split card/Wallet funding. Regular purchase flows remain unchanged.

## Prototype features

- Six explicit, base-product, PHP-priced offers: Studio wireless headphones, The classic cotton tee, The everyday ceramic mug, Everyday insulated bottle, Cloud-soft cushion insert, and Everyday medium-roast coffee. Separate merchant offers cannot inherit them.
- Product detail displays a compact group-price line (16px rather than a second large pricing panel), savings, and six explicitly fictitious group sessions. A two-row-high list advances automatically every 3.9 seconds to show the whole queue, loops continuously, supports manual vertical swipes, pauses for nine seconds after touch, and respects Reduce Motion, app background, and covered preview screens. Each 48dp row shows **two visibly illustrated sample-avatar portraits**, group information, the red countdown and accent-colored Join text **together on one horizontal line**. The countdown must never occupy its own row, and Join has an accessible hit target but no filled button. Expiry times stay stable in the current JS runtime but are not server deadlines and reset after restart.
- Wallet-only confirmation sheet loads authenticated Wallet balance and attempts to load an active unexpired USD-to-PHP exchange rate. The PHP amount is conservatively converted into USD cents; no fallback FX quote or invented balance is permitted.
- Eligibility rejects signed-out, wallet missing, rate unavailable, insufficient balance, expiry, duplicates, and unknown quote states. Recheck occurs before session-only participation. It never charges or reserves money.
- Demo participation is held in memory, and simulated commitments reduce the displayed balance usable by later demo joins. Account/market change resets this preview state. No real payment, purchase, group, transfer, or refund happens.
- Standard Buy now/Add to cart remain on their existing separate preview route. Group Join never navigates to card checkout.

## Visual constraints

- Pinduoduo is the behavioral reference, not a color palette to copy. Preserve Wantiss magenta and existing flat product section design.
- Product-detail price reduced to 21px; variant price reduced to 19px; sample voucher price reduced to 21px. Sample group price reduced to 16px, and wallet confirmation shows a smaller 17px price. Normal cart and checkout prices are unaffected.
- Group entries show two compact rows at a time, with portrait-style sample avatars, concise group status, a live inline countdown and **Join** as colored text only; confirmation is also a text-style action. Wallet-only eligibility remains mandatory and no card fallback exists.
- Group entries and countdowns are simulated; sample participant counts must never be represented as live social proof. Real multi-party purchases require approved backend campaigns and atomic wallet holds before release.


**Copy and density:** the single inline Wallet note reads exactly **“Wantiss wallet funds required”**, retaining the wallet icon; the separate redundant Wallet-only label and extra explanatory footer in the group section were removed. Section padding and row height were reduced without altering the Wallet-only verification modal or eligibility rules. The **Group price** label is removed, leaving the price itself; the compact group section uses an outlined border of at most **0.5dp** (and no bulky container). Avatars are local vector *demo portraits*, not real buyer profile photos or claimed live participants.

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

## 2026-12-07 design correction — photographic avatars and horizontal spacing

- The entire group-buy card now has **16dp horizontal outside margins** so it aligns with the product details above. Existing 12dp internal padding remains; each 48dp group row gains **4dp** of inner horizontal padding without changing row height, countdown, text-only Join or Wallet eligibility.
- Overlapping 30dp avatar circles use **seven bundled photographic sample headshots** instead of vector-drawn faces. The images are stable as rows rotate, work offline, and do **not** represent actual customers or an active group. Photo sources: [MUI Material UI demo avatars](https://github.com/mui/material-ui/tree/master/docs/public/static/images/avatar); use in the design preview only pending image-rights/consent review before public release.
- No UI rework beyond spacing and avatar presentation; pink **#FFF8FC**, tiny outline and all group-buy behavior are preserved.

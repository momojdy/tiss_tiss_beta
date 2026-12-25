# General quantity pricing

Merchants choose the minimum order quantity separately from optional descending retail price tiers, with either product-wide or exact-SKU qualification.

- **Mix any variants:** the customer's selected available pieces of one product in one market count together (4 pink plus 4 blue qualifies for an eight-piece minimum).
- **Same variant only:** each exact SKU independently meets the minimum and price tier; 4 pink plus 4 blue does not qualify for an eight-piece minimum.
- A minimum without discount tiers works with different original SKU prices. Absolute retail price tiers require identical base SKU prices; the first tier must equal those prices and its threshold must equal the minimum.
- Use integer currency minor units and preserve the genuine supplier options and SKU IDs. For supplier imports, verify source thresholds, qualifying scope and source costs before calculating retail prices.
- Merchant draft settings retain the existing authentication, membership, rights and revision checks. Customer product detail, purchase preparation, review and cart display qualifying quantities and prices; server quotes enforce the same rule.
- Existing schedules remain product-wide. The minimum is backfilled from the first tier. Legacy listings without tiers default to one.
- The group-buy preview does not combine with a nontrivial minimum or wholesale tiers; existing voucher/promotion restrictions and publication/payment gates remain unchanged.
- Source costs, URLs and extraction provenance remain private.

Tests cover mixed and individual SKU boundaries, an independent minimum, locale labels, and server checkout safeguards. Physical-device and live checkout acceptance must be verified separately.

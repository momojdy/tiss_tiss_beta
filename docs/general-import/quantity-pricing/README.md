# General quantity pricing

Product-wide retail quantity schedules support a minimum order and descending per-unit prices at increasing thresholds. Confirm that mixed designs and sizes qualify for the same supplier quantity break before permitting customers to combine variants. The customer sees only approved retail prices; original supplier costs and source facts remain private.

- Store thresholds and unit prices in integer currency minor units. Preserve the genuine source options and SKU IDs.
- The first tier must equal all base SKU prices for that listing. Products with different SKU base prices must retain those prices; this version does not invent a common schedule.
- Configure a private draft through the existing merchant permissions and revision checks. The source-based Merchant Manager operation verifies the existing source matrix and exact thresholds before confirming the retail schedule.
- The customer product detail, quantity selector, order preparation and cart display the applicable price. Only selected, available quantities of the same product and market count together. Orders below the minimum are rejected.
- Automatic promotions, vouchers and group pricing cannot stack with quantity tiers. Publication and payment gates remain unchanged.
- Keep supplier URLs and source costs private. Verify authorized publication and customer selection before claiming success.

Tests cover threshold boundaries, a minimum order, locale labels and preservation of checkout gates. Device acceptance and actual production publication must be verified separately.

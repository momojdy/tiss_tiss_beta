# General shop chat acceptance follow-up

## Live seller chat regression follow-up (18 December 2026)

The earlier connected-thread audit did **not** establish full visual or functional parity: the live route stripped the product context and used the Goodies-only product picker. This follow-up restores the preview's product-inquiry card and action flow using authenticated General catalogue and conversation records.

| Preview behavior | Live behavior after correction |
| --- | --- |
| Dismissible product preview and Send product | Explicit authenticated inquiry; opening chat alone sends nothing. |
| Sent product card, benefits, Choose options, Buy now | Shared live card in buyer and merchant threads; current listing cover/price and known service information, with purchase preparation using existing SKU/stock checks. |
| Product picker and conversation shared products | Real market-scoped products from the same merchant; shared inquiry gallery jumps to the persisted card. Inbox reopening supports product and purchase routes. |
| Shop identity, rating, presence, unread/read labels, Rate shop | True shop identity, available verified seller rating, delivered-purchase review shortcut, actual read receipts/unread counts; no fabricated online state. |
| Sample greetings, sample picks and ETA | Not injected in production. Real messages and configured fulfillment only. |

Backend acceptance used rollback-only transactions with a real published listing and authenticated buyer/vendor roles; both migrations are recorded in production. Latest General messages no longer disappear after 300 historical messages. Native device screenshot comparison and keyboard/navigation acceptance remain pending; avoid describing this as pixel-perfect until that check is performed.

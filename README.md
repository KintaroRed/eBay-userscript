# eBay True Total

Tampermonkey userscript that shows eBay's real bottom-line cost — **item price + shipping
+ estimated sales tax** — on item pages, search results, category/store pages, and home
tiles.

- **Deliverable:** [`ebay-true-total.user.js`](ebay-true-total.user.js) (single file, no build step)
- **Default mode:** `replace` — a green box with the total and the math takes the price's place (`badge` mode adds it beside the price)
- **Default tax rate:** 7.75% (San Diego, CA combined), editable in the in-page settings panel
- **Settings:** persisted via `ebayTrueTotal.settings.v2` (with one-time v1 migration)
- **Self-healing:** prices are hidden only by CSS `:has()` guards tied to our box, so eBay re-renders can never leave a price invisible

> Totals are estimates. eBay calculates actual sales tax at checkout from the delivery address.

## Install

Install `ebay-true-total.user.js` in Tampermonkey (or Violentmonkey). Open the settings
panel with the Tampermonkey menu command `⚙ eBay True Total: settings`; `Escape` closes it.

## Development & verification

The test harness lives in [`tests/`](tests/) (jsdom + ESLint). From `tests/`:

```bash
npm install jsdom@24 eslint@9 @eslint/js@9 --no-audit --no-fund
cp ../ebay-true-total.user.js ebtt.js
node --check ebtt.js
./node_modules/.bin/eslint ebtt.js
./node_modules/.bin/eslint --fix-dry-run --format json ebtt.js
node money.test.mjs
node test.mjs
```

Also check for double spaces, trailing whitespace, and tabs in `ebay-true-total.user.js`
(all three counts must be 0). Full background and bug history are in
[`HANDOFF.md`](HANDOFF.md).

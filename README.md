# eBay True Total

**See the real cost of an eBay listing before you get to checkout.**

eBay shows the item price on one line and shipping somewhere else — and sales tax only
appears at checkout. **eBay True Total** is a Tampermonkey userscript that adds up
**item price + shipping + estimated sales tax** and shows one bottom-line number
wherever eBay shows a price: item pages, search results, category and store pages,
home-page deal tiles, and "similar items" carousels.

[📖 Homepage & live demo](docs/index.html) ·
[⬇️ Download .user.js](https://github.com/KintaroRed/eBay-userscript/raw/main/ebay-true-total.user.js) ·
[🔌 Install with Tampermonkey](https://github.com/KintaroRed/eBay-userscript/raw/main/ebay-true-total.user.js) ·
[🧾 Version history & internals](HANDOFF.md)

> **Totals are estimates.** eBay calculates actual sales tax at checkout from your
> delivery address. Set the script's tax rate to the combined rate (state + county +
> city) for that address to get a close estimate.

---

## What you'll see

Every listing gets an obvious green box with the final total and the math underneath.
By default (**Replace** mode) the box takes the price's place:

```
┌──────────────────────────────────────────┐
│  $33.38                                  │  ← bold green true total
│  $24.99 + $5.99 ship + $2.40 tax         │  ← breakdown
└──────────────────────────────────────────┘
```

Item pages get a larger "Total cost" card with the same breakdown, a settings gear
(⚙), and a tooltip explaining the calculation. Switch to **Badge** mode if you'd
rather keep eBay's original price visible and show the total beside it.

Listing totals default to **200% text size** so they are easy to read. Use
**Listing text size %** in the settings panel to choose 100–300%. The boxes
wrap within their own listing instead of overlapping adjacent carousel tiles.

The default theme is green with a solid background and system font. Open the
floating ⚙ to choose **green, blue, purple, orange, pink**, a dedicated
**red/black gradient**, or **Custom**. Custom mode provides color pickers for the
total, background, gradient end, border, and math text. The existing gradient
checkbox, **Dark mode compatibility** toggle (a light outer ring and glow for
dark backgrounds), four font choices, and text sizing still work, and all theme
choices save with the rest of your settings.

Each physical listing gets one card. Within a listing tile, canonical `/itm/123`
links, query variants, and `/itm/123/m.html` links are treated as the same item;
separate physical tiles remain separate even when they reuse an item ID. React
tile replacements and container moves clean up stale cards instead of
leaving duplicate boxes. Price hiding remains protected by the self-healing CSS
guards described below.

The formula:

```
tax     = (price + (shipping if "tax shipping" is on else 0)) × taxRate / 100
total   = price + shipping + tax
```

- **Free shipping** → shipping counted as `$0`. **Local pickup is not treated as a shipping cost**; a displayed tracked-shipping amount is always used, and pickup-only listings use the labeled subtotal behavior when no shipping amount is readable.
- **Shipping not shown on the listing** → the numeric figure is labeled as a
  subtotal. The math line uses only the item price and item-only tax, then says
  `shipping not shown (excluded)`; item pages also warn that shipping and tax on
  shipping are excluded.
- Concrete shipping amounts always win over vague phrases like "See details".

---

## Install (Tampermonkey)

1. **Install Tampermonkey** in your browser:
   - [Chrome / Edge / Brave / Opera — Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
   - [Firefox — Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
   - [Safari — App Store](https://apps.apple.com/app/tampermonkey/id1482490089)
2. **Download or install the script:**
   - [Download `ebay-true-total.user.js`](https://github.com/KintaroRed/eBay-userscript/raw/main/ebay-true-total.user.js)
   - [Open the Tampermonkey install link](https://github.com/KintaroRed/eBay-userscript/raw/main/ebay-true-total.user.js)

   Tampermonkey will open an install confirmation page showing the script name,
   version, permissions, and supported eBay domains. Click **Install**. If your
   browser displays raw text instead, use **Tampermonkey dashboard → Utilities →
   Import from URL** and paste the install link.
3. **Open eBay** — any page with prices works immediately. No account, login, or
   configuration is required to start.
4. **Set your tax rate** (see below) so the estimate matches your delivery address.

<details>
<summary>Prefer to install from inside Tampermonkey manually?</summary>

1. Open the Tampermonkey dashboard → **Utilities** → **Import from URL** (or
   **Add a new script** and paste the contents of `ebay-true-total.user.js`).
2. Paste `https://github.com/KintaroRed/eBay-userscript/raw/main/ebay-true-total.user.js`
   and confirm **Install**.
3. To update later: Tampermonkey → **Utilities** → **Check for userscript updates**,
   or re-import the raw URL.

Violentmonkey works too (the script uses its standard `GM_*` APIs).

</details>

---

## How to use & configure

### Open the settings panel

Three ways, on any eBay page:

- Click the **⚙ floating gear** in the lower-right corner, **or**
- Click the **⚙ gear** on the "Total cost" card on an item page, **or**
- Open the **Tampermonkey menu** (extension icon in the toolbar) →
  **⚙ eBay True Total: settings**.

There's also a **Toggle true total on/off** command in the Tampermonkey menu.
Press **Esc** to close the panel.

### Settings

| Setting | Default | What it does |
|---|---|---|
| Show the true total on listings | On | Master switch; turn off to see eBay untouched |
| Display | **Replace the price with the total** | `replace` puts the green box in the price's place; `badge` keeps the original price and adds the box beside it |
| Listing text size % | **200** (roughly double) | Scales listing totals and math from 100% to 300%; changes save automatically |
| Theme color | **Green** | Green, blue, purple, orange, pink, red/black gradient, or Custom for listing boxes and item-page totals |
| Custom colors | Green defaults | In Custom mode, choose the total, background, gradient end, border, and math text colors |
| Gradient backgrounds | **Off** | Uses a soft two-color gradient instead of a solid background; the red/black preset is always a gradient |
| Dark mode compatibility | **Off** | Adds a light outer ring and glow to listing and item-page theme boxes for dark backgrounds |
| Font | **eBay / system** | System, Arial/Helvetica, Georgia/serif, or Courier/monospace |
| Sales-tax rate % | **7.75** (San Diego, CA combined) | Combined state + county + city rate for your delivery address (0–30) |
| Apply tax to shipping too | On | Most US states tax shipping; turn off if yours doesn't |
| Show the math under the total | On | Shows `price + shipping + tax` on item pages |
| Reset defaults | — | Restores the table above |

**Settings save automatically** and persist across pages, tabs, and visits
(stored by Tampermonkey under `ebayTrueTotal.settings.v2`, with a localStorage
mirror and one-time migration from older versions). Changes redraw all totals
on the current page immediately.

---

## Supported sites

`@match` covers: `ebay.com`, `ebay.co.uk`, `ebay.ca`, `ebay.com.au`, `ebay.ie`,
`ebay.de`, `ebay.fr`, `ebay.it`, `ebay.es`, `ebay.at`, `ebay.ch`, `ebay.nl`,
`ebay.be`, `ebay.pl`. Currency symbols and localized shipping words are detected
from the page; the tax rate is always yours to set.

## Why prices never vanish

In Replace mode, eBay's original price is hidden only by a CSS rule that requires
our green box to be its next sibling:

```css
.ebtt-hide-price:has(+ #ebtt-badge),
.ebtt-hide-price:has(+ .ebtt-card) { display: none !important; }
```

When eBay re-renders a tile and removes our box, the guard stops matching and the
original price **automatically reappears**. The script then detects the change and
repaints the total with a debounced, max-wait observer, so fast re-renders can't
cause flashing or leave a price invisible.

## Privacy

The userscript runs entirely in your browser. It makes **no network requests**,
sends no data anywhere, and stores only your settings. It reads prices and shipping
from the eBay DOM you're already viewing.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Nothing changes on eBay | Make sure Tampermonkey is enabled (not paused) and the script is enabled in its dashboard; check that you're on a supported `ebay.*` domain |
| Totals look slightly off from checkout | Update **Sales-tax rate %** to the combined rate for your delivery address, and check **Apply tax to shipping too** |
| Total uses local pickup | Pickup is not used as a `$0` shipping cost; the calculation uses price + displayed shipping + tax, or a labeled subtotal when shipping is unknown |
| Figure says `subtotal` | eBay didn't display a shipping cost; the numeric figure is an estimated subtotal, and shipping plus tax on shipping are excluded and clearly marked in the math and warning |
| I want to see eBay's original price | Switch Display to **Add the total near the price (keep original)** |
| Totals overlap in a carousel or look too small | The boxes now wrap inside each listing; open the floating ⚙ and adjust **Listing text size %** if you want a different size |
| Settings didn't carry over from v0.0.4 | Your old tax rate is migrated automatically; display mode resets to the new default (`replace`) — change it in the panel if you prefer `badge` |
| Still stuck | Open an issue with the eBay URL and which part of the page (item page, search results, "For you" carousel, …) |

## Development & verification

The deliverable is a single file, [`ebay-true-total.user.js`](ebay-true-total.user.js)
(IIFE, no build step). Tests live in [`tests/`](tests/) and use jsdom + ESLint:

```bash
cd tests
npm install jsdom@24 eslint@9 @eslint/js@9 --no-audit --no-fund
cp ../ebay-true-total.user.js ebtt.js
node --check ebtt.js
./node_modules/.bin/eslint ebtt.js
./node_modules/.bin/eslint --fix-dry-run --format json ebtt.js
node money.test.mjs
node test.mjs
```

Also confirm zero double spaces, trailing whitespace, and tabs in
`ebay-true-total.user.js`. Current status: **218/218** behavioral checks across
**35 sections**, **18/18** money-parser cases, lint clean. See [`HANDOFF.md`](HANDOFF.md) for the
full architecture and bug history.

## License

MIT

# eBay True Total — Full Context Handoff

**Purpose of this document:** everything needed to continue this project in a fresh chat with no loss of context. It contains the goal, every requirement and correction the user stated, the full architecture of the script, the exact history of every bug and its fix, the test harness, and the traps that must not be re-entered.

**Repository note:** the workspace was restored into the GitHub repo `KintaroRed/eBay-userscript`, so all paths below that start with `/home/user/` now resolve relative to the repo root (e.g. `ebay-true-total.user.js`, `HANDOFF.md`, `tests/`). Work on the active branch, commit and push there.

**Current state:** `ebay-true-total.user.js` **v0.0.12** — pickup is excluded as a shipping cost, with explicit unknown-shipping subtotals and dark-mode compatibility.
**Verification:** 218/218 behavioral checks (35 sections), 18/18 money-parser cases, triple lint clean, `node --check` OK.

---

## 1. What this project is

A **Tampermonkey userscript** for eBay that shows the *real bottom-line cost* of a listing — item price **+ shipping + estimated sales tax** — everywhere eBay shows a price.

- **File:** `/home/user/ebay-true-total.user.js` (single file, ~1,240 lines, IIFE, no build step)
- **Default display mode:** `replace` — the total takes the price's place
- **Default tax rate:** 7.75% (San Diego, CA combined) — editable in the in-page panel
- **Domains:** ebay.com, .co.uk, .ca, .com.au, .ie, .de, .fr, .it, .es, .at, .ch, .nl, .be, .pl
- **Totals are estimates** — eBay computes actual tax at checkout from the delivery address. This caveat appears in the tooltip and should always be restated to the user.

### The formula

```
taxBase = price + (taxShipping && shipping is known ? shipping : 0)
tax     = taxBase * (taxRate / 100)
total   = price + (shipping is known ? shipping : 0) + tax
```

- Shipping unknown/not listed → show an estimated **subtotal**, using only the item price and item-only tax. The math, tooltip, and warning explicitly exclude shipping and tax on shipping; the subtotal is not presented as the final total.
- Free shipping → `0`. Local pickup is not treated as a shipping cost; if no shipping amount is readable, the existing labeled-subtotal behavior applies.

---

## 2. Every requirement the user has stated (all still active)

Preserve these; they are the acceptance criteria.

| # | Requirement | Status |
|---|---|---|
| 1 | Combine item price + shipping + estimated sales tax into one final cost on eBay | ✅ |
| 2 | **eBay-wide**: "anytime there is a price and a shipping cost, the script should work to show me the final price with tax" — item pages, search results, category/store pages, home tiles | ✅ |
| 3 | Shipping false-negative fix on `itm/278300000519` — $5.49 shipping visible but script said not shown | ✅ |
| 4 | Replace mode: setting must save **and** the total box must take the old price's exact position on item pages | ✅ |
| 5 | **Default display = replace** ("make the default replace the price instead of near the price") | ✅ |
| 6 | **Settings must persist** across visits ("it doesn't save the settings; I have to manually change it every time") | ✅ |
| 7 | No flashing ("prices ... flash (appear and disappear)") and no vanishing prices on search results; displayed math must be accurate | ✅ |
| 8 | **Home page prices must actually change** (v0.0.6 didn't touch them) | ✅ v0.0.7 |
| 9 | **Obvious visual change**: "making the text green or them being in a box with a green final number plus the math appearing" — and this must appear **everywhere**, not only on single item pages | ✅ v0.0.7 |
| 10 | Similar-items boxes must not overlap; listing text must be readable and adjustable from a floating settings control | ✅ v0.0.8 |
| 11 | Homepage must offer easy download/Tampermonkey installation; themes must support selectable colors, gradients, and several fonts | ✅ v0.0.9; red/black and Custom added in v0.0.10 |
| 12 | Sponsored tiles with multiple item links or URL variants must get exactly one card per physical listing, including after React re-renders/container moves | ✅ v0.0.10 |
| 13 | Unknown shipping must produce an honest subtotal: item price + item-only tax, with shipping and tax on shipping explicitly excluded in the figure, math, tooltip, and warning | ✅ v0.0.11 |
| 14 | A persistent Dark mode compatibility toggle must add light outer edges/rings to theme boxes without changing totals | ✅ v0.0.11 |
| 15 | Pickup must never default to a `$0` shipping cost; always use price + displayed shipping + tax, or a labeled subtotal when shipping is unknown, including across page sections and combined rows | ✅ v0.0.12 |

Two settings/modes must always work: `replace` (default) and `badge` (total added near the price, original still visible).

---

## 3. Standing constraints from the user (explicit, do not violate)

1. **ESLint must be clean, and must be checked three ways.** The user explicitly flagged `/* global GM_getValue, ... */` (no-redeclare) and "double-space ESLint issues" and demanded a *triple check*. Never re-add a `/* global */` header — GM symbols are accessed via `window.GM_*` / `window.GM.*`, and the ESLint config declares them as globals matching Tampermonkey's `@grant`.
2. Must work **eBay-wide**, not just item pages.
3. Default tax rate **7.75%**, editable **in-page** (not just a variable).
4. The `itm/278300000519` shipping false-negative must stay fixed: **a concrete amount always wins** over vague phrases like "See details".
5. Replace mode must genuinely work: setting saves, and the box occupies the old price's position on item pages.
6. Default mode is `replace`.
7. Settings persist without manual re-entry.
8. No flashing, no disappearing prices, accurate math — everywhere.
9. The visual transformation must be **obvious** — green total in a box plus the math — on **every** listing, not just item pages.
10. `@version` has been pinned at `0.0.2` historically; that pin was satisfied by the eBay-wide release, and bugfix bumps 0.0.3 → 0.0.7 shipped without objection. **If the user restates the pin, comply.**

---

## 4. Files in the workspace

```
/home/user/
├── ebay-true-total.user.js     ← THE DELIVERABLE (v0.0.12)
├── HANDOFF.md                  ← this document
├── README.md                   ← public overview, Tampermonkey install & usage guide
├── docs/
│   └── index.html              ← public landing/documentation page (GitHub Pages from /docs)
└── tests/
    ├── test.mjs                ← 35 sections / 218 checks (jsdom, real script loaded)
    ├── money.test.mjs          ← 18 money-parser cases, extracts functions from the shipped file
    ├── eslint.config.mjs       ← recommended + strict stylistic rules
    ├── package.json            ← type:module; script "test" = node test.mjs && node money.test.mjs
    ├── ebtt.js                 ← COPY of the script for linting (not snapshotted)
    └── node_modules/           ← NOT snapshotted; reinstall every session
```

### Running everything

```bash
cd /home/user/tests
npm install jsdom@24 eslint@9 @eslint/js@9 --no-audit --no-fund   # REQUIRED after every sandbox reset
cp /home/user/ebay-true-total.user.js ebtt.js
node --check ebtt.js
./node_modules/.bin/eslint ebtt.js
node money.test.mjs
node test.mjs
```

**Triple lint** (the user's requirement), run as:
1. `./node_modules/.bin/eslint ebtt.js` → must be **0 problems**
2. `./node_modules/.bin/eslint --fix-dry-run --format json ebtt.js` → must be **0 problems, 0 auto-fixable**
3. raw scan + syntax + suites:
   ```bash
   grep -cP '\S {2,}\S' ebay-true-total.user.js   # double spaces  -> must be 0
   grep -cP '[ \t]+$' ebay-true-total.user.js     # trailing ws    -> must be 0
   grep -cP '\t' ebay-true-total.user.js          # tabs           -> must be 0
   node --check ebtt.js && node money.test.mjs && node test.mjs
   ```

**Note:** `node_modules` has been dropped by the sandbox **three times** between messages. Always reinstall before running. `/tmp` is volatile — the harness must live under `/home/user`.

---

## 5. Architecture of the script (v0.0.12)

Everything is inside one IIFE, `'use strict'`, organized in numbered sections. Line numbers below are approximate (they shift on edit); use the section banners as the real anchors.

### 5.1 Constants (top)
- `SK = 'ebayTrueTotal.settings.v2'`, `LEGACY_SK = 'ebayTrueTotal.settings.v1'`
- `MAX_UNITS = 600`
- `DEFAULTS` retains the existing mode/tax/text/font settings and adds `themeColor: 'green'`, `gradient: false`, `darkMode: false`, plus `customColor`, `customBackground`, `customBackgroundEnd`, `customBorder`, and `customMath` color defaults. The storage key remains `ebayTrueTotal.settings.v2`.

### 5.2 Storage layer — order matters, do not reorder
Three environments must work: legacy sync `GM_getValue`/`GM_setValue`, promise-based `GM.getValue`/`GM.setValue`, and bare `localStorage`.

Read precedence in `gmGet`:
1. **sync `window.GM_getValue`** (reject anything thenable)
2. **async `window.GM.getValue`** → passed to `adoptAsyncSettings()`, which applies it *later* and re-renders
3. **`localStorage` mirror** (`readLocal`)
4. `fallback`

- `gmSet` **always writes localStorage synchronously first**, then GM. This is what makes the sync mirror reliable on every later load.
- `adoptAsyncSettings()` is one-shot (`asyncSettingsStarted`), and on a miss falls back once to `GM.getValue(LEGACY_SK)`, forcing `mode: DEFAULTS.mode`.
- `loadSettings()`: if v2 exists → merge over defaults; else if v1 exists → merge, **force `mode: 'replace'`**, write v2, return; else defaults.
- `saveSettings(patch)` merges + persists. Panel shows a green "saved, and kept for next visit" flash via `flashSaved()`.

> **Critical history:** 0.0.4 consulted the promise API first and treated the returned `Promise` as a stored object, so every load silently fell back to defaults. That was the "settings never save" bug. **Never reorder these.**

### 5.3 Parsing layer
- `normalizeNumber(str)` → locale-aware number (`1,234.56`, `1.234,56`, `12,99`), hardened.
- `parseMoney(input)` → number or `null`. **No bare-number fallback** (it once parsed "13" out of "Mon, 13 Oct").
- `detectCurrency(texts)` → currency code via `host default` + `CURRENCY_TESTS`.
- `formatMoney(value, code)` → `Intl.NumberFormat`.

### 5.4 Selectors / regexes
- `PRICE_SELECTORS` — item-page price candidates (`[data-testid="x-price-primary"] .ux-textspans`, `#prcIsum`, `#mm-saleDscPrc`, `.vi-price .notranslate`, `[itemprop="price"]`, classic layouts…)
- `MAIN_PRICE_CONTAINERS` — item-page containers
- `CARD_PRICE_SELECTORS` — `.s-item__price`, `.s-card__price`, `.dne-itemtile-price`, `[data-testid="s-card-price"]`, …
- `CARD_PRICE_ANCHOR_SELECTORS` / `cardPriceAnchor()` — target the whole price container for replacement, including nested current/was-price markup, rather than hiding only an inner span
- `CARD_CONTAINER_SELECTORS` — `li.s-item`, `.s-item`, `li.s-card`, `.s-card`, `.su-card-container`, `[data-testid="x-shopping-card"]`, `.dne-itemtile`, `.firefly-card`
- **`MONEY_ONLY_RE`** — whole-text money match: `^(?:US|C|AU|CA|NZ|MX)?\s*[$£€¥]?\s*\d[\d.,]*\s*(?:[$£€¥]|USD|GBP|…)?$`
- **`ITEM_GUARDS`** — regions the generic scan must never treat as listing tiles: `[data-testid="x-price-primary"]`, `.x-price-primary`, `[data-testid="x-buybox"]`, `.x-buybox`, `.x-item-summary`, `#RightSummaryPanel`
- **`BUYBOX_SELECTORS`** — trimmed to `[data-testid="x-buybox"]`, `.x-buybox`, `#RightSummaryPanel`, `.x-item-summary` (over-broad ones were removed because they could pull shipping from a "similar items" card)
- Text regexes: `SHIP_LABEL_RE`, `SHIP_WORD_RE`, `FREE_RE`, `PICKUP_RE`, `UNKNOWN_RE` (includes `not shown`), `PROMO_CONDITION_RE` (`over|orders?|minimum`), `MONEY_MARKER_RE`, `TRENDY_RE` (`trending|^was\b|was US|sold|best offer`)

### 5.5 Detection
- `textOf(el)` → visible text, skipping `script/style/noscript/template`, `aria-hidden`, hidden nodes.
- `priceTextOf(el)` — **strips our own injected nodes** (`[data-ebtt]`, `.ebtt-card`, `.ebtt-inline`, `.ebtt-compact`) and strikethrough/was-price nodes. **Self-read guard:** if stripping left nothing but our markers (`hadOurs` and empty result), returns `''` — it must *never* fall back to live text that contains our own total. That fallback was the "math is inaccurate at times" bug (our total got re-parsed and re-taxed).
- `isOurs(el)` → `!!el.closest('[data-ebtt], #ebtt-panel')`.
- `findMainPrice()` — item-page price via `MAIN_PRICE_CONTAINERS` then `PRICE_SELECTORS`.
- `findCardPrice(card)` — `CARD_PRICE_SELECTORS` → any `[class*="price"]` that parses (excluding trending/was/shipping/bid/discount/strike/ebtt) → **`findPriceByText(card)`**.
- **`findPriceByText(root)`** — the layout-proof fallback: any leaf-ish node (`span, div, b, strong, p, em`) whose *entire* text matches `MONEY_ONLY_RE` (length ≤ 20, not `TRENDY_RE`). This is what makes the home page work.
- **`genericUnitFor(anchor)` / `collectGenericUnits(limit)`** — walk up from an `a[href*="/itm/"]` for ≤8 levels, stopping when text > 320 chars or a **second distinct item ID** appears. Long duplicate-link tiles keep their single-listing boundary, tile/slide/list-item boundaries prevent merging separate physical tiles with a repeated item ID, and our own injected card text is excluded from the length measurement. Units are cached per anchor in `ANCHOR_UNIT_CACHE` (WeakMap), with both connection and anchor-containment checks. Anchors already inside a known card container or an `ITEM_GUARDS` region are skipped.
- `itemHrefKey(href)` / `distinctItemHrefs(el)` — normalize canonical `/itm/123`, query variants, absolute URLs, and `/itm/123/m.html` to the numeric item ID before counting. This prevents duplicate units without merging adjacent tiles with different item IDs; nested single-listing units are filtered to the outer unit.

### 5.6 Shipping parsing — precedence is deliberate
`parseShippingText(text, requireWord)` evaluates in this order:
1. **Combined pickup/shipping text** — a concrete amount or explicit free shipping is used before an unknown result; promotional thresholds and free pickup alone are rejected as shipping costs
2. **PICKUP_RE** → ignored as a shipping cost; pickup-only rows produce no shipping candidate
3. **requireWord gate** — generic rows must actually mention shipping/delivery/postage/… (this is why `.s-card__attribute-row` carrying "Free Returns" isn't read as free shipping)
4. **FREE_RE** → `0`
5. **money** → concrete amount **always wins** (this fixed `"US $5.49 Economy Shipping. See details"`)
6. **UNKNOWN_RE** → unknown (`null`)

`PROMO_CONDITION_RE` guards against "Free shipping on orders over $150" being read as free shipping or as a $150 fee. `findShippingIn` ranks known shipping above explicit unknown shipping and ignores pickup-only rows; on item pages it checks every buy-box scope and then the document with `skipCards: true` until a known shipping result is found, so pickup in one section cannot hide tracked shipping in another.

### 5.7 Rendering
- **`renderCardBadge(price, state, money, tip, rec, replace, anchor)`** — *every* listing (home tiles, SRP cards, carousels) gets the same green box:
  ```html
  <div class="ebtt-card" data-ebtt title="…breakdown…">
    <span class="ebtt-card-total">$33.38</span>
    <span class="ebtt-card-math">$24.99 + $5.99 ship + $2.40 tax</span>
  </div>
  ```
  Inserted `afterend` of the whole price container. In replace mode that container gets `.ebtt-hide-price`.
  Cards use `display: flex`, `width: fit-content`, `max-width: 100%`, and wrapping text so carousel boxes cannot force adjacent tiles to overlap. `textScale` defaults to `2` (200%); the panel's **Listing text size %** control saves values from 100 to 300 and redraws the cards.
- **`ensureFloatingGear()`** — adds one persistent lower-right ⚙ button on eBay pages. It opens the same settings panel as the item-page gear and Tampermonkey menu, including when listings are disabled.
- **`THEMES` / `FONT_OPTIONS` / `applyTheme()`** — six presets (green, blue, purple, orange, pink, and red/black gradient) plus **Custom**. Custom exposes persistent color pickers for total/accent, background, gradient end, border, and math text; existing optional gradients and system/sans/serif/mono fonts remain intact. CSS variables theme both `.ebtt-card` and `#ebtt-badge`; the default green/solid/system look remains intact. Theme fields are included in `settingsKey()` and persist under the existing v2 settings key. `darkMode` adds a light outer ring and glow to both box types without changing their totals.
- **`computeTotals(priceValue, shipValue)`** — treats only a finite numeric shipping value as known. Unknown shipping contributes `$0` to the numeric subtotal and is excluded from the tax base; the UI labels that value as a subtotal rather than a final total.
- **`cardMath(price, state, money)`** — the math string: `$24.99 + $5.99 ship + $2.40 tax`, or `+ free ship`. With unknown shipping it shows only the known item price and item-only tax, then `= $T subtotal; shipping not shown (excluded)`; tax is omitted at 0%.
- **`renderItemCard(state, rec, hidePrice)`** — item pages get the richer `#ebtt-badge` card at the price position (estimated subtotal when shipping is unknown, breakdown rows including the tax-rate line, and an explicit exclusion warning).
- **`breakdownTip(...)`** — known-shipping tooltip: `Item $X + $Y shipping + $Z tax = $T • estimate only, eBay calculates tax at checkout`. Unknown-shipping tooltips instead identify the subtotal and state that shipping and tax on shipping are excluded.

### 5.8 The self-healing hide mechanism — **the single most important design decision**
Hiding is expressed **in CSS, conditional on our node existing**, never as imperative bookkeeping:

```css
.ebtt-hide-price:has(+ #ebtt-badge),
.ebtt-hide-price:has(+ .ebtt-card) { display: none !important; }
```

The class is applied to the whole price container but only *takes effect* while our box is a following sibling. If eBay's React re-render deletes our box, the guard stops matching and **the original price automatically reappears**. A price can therefore never be left invisible. Browsers without `:has()` degrade to showing the original price (safe).

Records are `{ nodes, classes }`; `addClass(rec, el, cls)` records; `undoRecord(rec)` removes nodes and classes; `recordAlive(rec, root)` verifies nodes are connected and, when a listing root is supplied, still inside that root. Card caching also checks the current price element, so React replacements cannot be mistaken for a live render.

> **Do NOT reintroduce per-node hidden/transparent lists** (`.ebtt-hidden-node`, `.ebtt-transparent-text`). Those were removed in 0.0.6; they desynced under re-renders and caused both the vanishing prices and the flashing.

### 5.9 State, caching, deferral
- `UNIT_CACHE: WeakMap<container, { sig, rec, priceEl, priceValue }>`
- `UNITS: Set` — all touched containers, pruned each run when disconnected or no longer active in the current card pass; stale records are undone so React replacements and container moves do not leave orphan cards
- `DEFERS: Map` — pending first renders, also pruned when their container leaves the active pass
- **`shouldDeferFirstRender(key, shippingUnknown, hasRecord)`** — if shipping is unknown and we have no record yet, wait; allow at most **3 tries / 1200 ms**, then render anyway. This kills the price-paints-before-shipping flash.
- `unitSig(price, ship, currency)` — includes settings key, so changing the rate invalidates every unit.
- `processCard(container)` — if the price can't be found but the cached `priceEl` is still connected and contained, **reuse `cached.priceValue`** instead of re-reading the DOM (prevents re-parsing our own total). A cache hit requires the same price element and a live record inside the container.
- `runItemPage()` — same idea via `UI.priceEl` / `UI.priceValue`; stores them after render and rechecks the price element before reusing a badge.
- `teardownAll()` — undoes every record, clears `UNIT_CACHE`/`UNITS`/`DEFERS`/`UI.priceEl`/`UI.priceValue`.

### 5.10 Lifecycle
- MutationObserver → **`schedule()`**: trailing debounce **150 ms** with a hard **max wait 700 ms** (`OBSERVER_DEBOUNCE` / `OBSERVER_MAX_WAIT`). A plain debounce starved the repair on constantly-mutating pages; the cap guarantees a run.
- `setInterval(1200)` SPA URL watcher → `teardownAll(); run()` on href change.
- `Escape` closes the panel.
- Menu commands: `⚙ eBay True Total: settings` → `openPanel`, and `Toggle true total on/off`.
- Panel (`ensurePanel`): enable toggle, Replace/Badge select, **Theme color** (including Red / Black gradient and Custom), five Custom color inputs, **Gradient backgrounds**, **Dark mode compatibility**, **Font**, **Listing text size %** (100–300, default 200), tax-rate number input, "shipping is taxable" checkbox, breakdown checkbox, save flash, close button; `openPanel` calls `UI.syncPanel()` so it reflects external changes; save → `teardownAll(); run()`.

---

## 6. Version history

| Version | Change |
|---|---|
| 1.0.0 | Initial script (item pages only) |
| 0.0.2 | eBay-wide rewrite: card selectors, compact pills, `MAX_UNITS`, WeakMap diffing, `isOurs()` anti-feedback, strict shipping selectors, buybox-first |
| 0.0.3 | Shipping false-negative fix: `parseShippingText` precedence + `PROMO_CONDITION_RE` |
| 0.0.4 | Replace-mode + settings-refresh bugs: `priceTextOf` strips our nodes, `renderItemCard`, `refresh = teardownAll(); run()`, `UI.syncPanel()` |
| 0.0.5 | **Persistence rewrite** — v2 key + v1 migration, sync-first `gmGet`, `gmSet` mirrors localStorage, `DEFAULTS.mode = 'replace'`, save flash |
| 0.0.6 | **Flash/vanish fix** — `:has()` self-healing guards, class records, cached price reuse, first-render deferral, non-starving scheduler, trimmed buybox selectors |
| 0.0.7 | **Home page + visual treatment** — generic `/itm/` link + money-text detection (`MONEY_ONLY_RE`, `findPriceByText`, `genericUnitFor`, `ITEM_GUARDS`), unified green `.ebtt-card` box with math line on every listing |
| 0.0.8 | **Carousel layout + readable totals** — whole-price-container replacement, wrapping/width-constrained cards, 200% default listing text, persistent 100–300% size setting, floating settings gear |
| 0.0.9 | **Homepage install actions + theming** — direct download/Tampermonkey links and manual import fallback, five color presets, optional gradients, four font choices, saved theme settings |
| 0.0.10 | **Duplicate-listing fix + themes** — canonical item-ID normalization for `/itm/` and `/m.html` variants, nested-unit and stale-record cleanup during React moves/replacements, red/black gradient preset, and persistent Custom color controls |
| 0.0.11 | **Unknown-shipping clarity + dark mode** — known-only subtotal arithmetic and consistent figure/math/tooltip/warning labels, plus a persistent light-outer-edge compatibility toggle for theme boxes |
| 0.0.12 | **Shipping-over-pickup precedence** — tracked shipping wins across item-page sections and combined delivery rows; pickup is not treated as a shipping cost, and pickup-only listings use the labeled-subtotal path |

---

## 7. Bug history — symptom → root cause → fix (do not re-enter these)

1. **Phantom "$100.00 shipping" / inflated totals.**
   *Cause:* scanners re-read our own injected badge text.
   *Fix:* `data-ebtt` markers + `isOurs()` exclusion in every scanner. *Never remove.*

2. **Shipping showed "not shown" when $5.49 was visible** (`itm/278300000519`).
   *Cause:* `UNKNOWN_RE` was tested before money, and the row contained "See details".
   *Fix:* concrete money always wins; promo-condition guard added.

3. **Settings never saved** (0.0.4).
   *Cause:* promise-based `GM.getValue` consulted first; the `Promise` itself was treated as the stored settings object, so every load fell back to defaults.
   *Fix:* sync-first read order, async adoption + re-render, localStorage mirror written on every save. *Never reorder.*

4. **Replace mode: box not in the price position / stale duplicates.**
   *Cause:* `UI.rec = null` orphaned nodes; panel never re-synced.
   *Fix:* `refresh = () => { teardownAll(); run(); }` + `UI.syncPanel()`.

5. **Prices vanished on search results / flashed on home (0.0.5 → 0.0.6).**
   *Cause (a):* per-node hidden/transparent bookkeeping desynced under React re-renders — original stayed hidden after our node was deleted.
   *Cause (b):* 300 ms debounce reset on every mutation, so repair could be postponed indefinitely.
   *Cause (c):* total drawn before the shipping row painted, then redrawn.
   *Fix:* `:has()` guards, cached price, deferral, max-wait scheduler.

6. **Math drifted / inflated over time.**
   *Cause:* `priceTextOf` fell back to live text containing our own total → parsed → re-taxed.
   *Fix:* return `''` when only our markers were stripped; reuse `cached.priceValue` / `UI.priceValue`.

7. **Home page prices not changed at all (0.0.6)** — the bug the user reported most recently.
   *Cause:* every detector matched **class names** (`.s-item`, `.s-card`, `.dne-itemtile`…); home tiles use varied or novel classes, sometimes with no "price" token.
   *Fix:* generic `/itm/` anchor walking + whole-text money matching.

8. **Visual treatment was too subtle off item pages.**
   *Cause:* cards got only an inline `≈ $33.38 incl. tax` pill.
   *Fix:* one unified `.ebtt-card` green box (bold green total + math beneath + tooltip) on every listing.

9. **Similar-items boxes overlapped and search-result totals were too small.**
   *Cause:* `inline-flex` plus `white-space: nowrap` let the green box exceed its listing, and some nested price markup hid only an inner span, leaving original price fragments visible.
   *Fix:* target the whole price container, constrain card width, allow wrapping, default listing text to 200%, and add a persistent size control plus a floating settings gear.

10. **Sponsored tiles showed two identical total boxes per physical listing (v0.0.10).**
    *Cause:* canonical and `/m.html` URLs were counted as different items, so generic discovery created nested units and rendered twice; React replacements could also leave stale records behind.
    *Fix:* normalize item IDs before comparing links, keep one outer single-listing unit, exclude injected text from boundary measurements, and undo records for disconnected or inactive containers while checking root containment.

11. **Unknown shipping was presented as a final total with a non-numeric `+ ship not shown` operand.**
   *Cause:* the numeric calculation intentionally excluded unknown shipping, but the figure, math, and tooltip did not consistently say that the result was only a subtotal.
   *Fix:* calculate tax from the item alone when shipping is unknown, label the result as a subtotal, and state in every relevant view that shipping and tax on shipping are excluded. Never invent a shipping amount.

12. **Dark backgrounds could make theme boxes blend into the page.**
   *Cause:* existing borders and shadows were too subtle without an explicit compatibility option.
   *Fix:* add a persistent Dark mode compatibility setting that applies a light outer ring and glow to listing cards and item-page badges, with reset and persistence coverage.

13. **Local pickup overrode a displayed tracked-shipping cost (v0.0.12 report).**
   *Cause:* the item-page search stopped at a pickup result in the buy box, and the parser gave pickup precedence inside combined delivery rows.
   *Fix:* ignore pickup as a shipping cost, rank known shipping above explicit unknown shipping, search all relevant item-page sections, and handle combined pickup/shipping text without reading promotional thresholds as costs.

### Errors and dead ends — do not retry

- **Raw `curl` to ebay.com returns HTTP 403** ("Error Page | eBay"). Use the `fetch_page` tool to read eBay pages.
- `/tmp` is wiped by sandbox resets — keep the harness in `/home/user`. `node_modules` keeps disappearing; reinstall each session.
- `edit_file` without `path` fails the whole batch. After significant edits, **grep the target text** to confirm the replacement actually applied (one edit applied partially and produced `ReferenceError: hidePrice is not defined`).
- Do not `git`-style "fix" lint by adding `/* global GM_* */`.
- Do not use a bare-number money fallback (parses "13" out of "Mon, 13 Oct").
- Do not hide prices by setting inline `style`/imperative classes per node.
- jsdom quirks: `:has(> child)` matches correctly; `:has(+ sibling)` correctly returns `false` when no sibling matches (fine to assert on). `jsdom@24` + local `eslint@9` + `@eslint/js@9` — **not** the global eslint 10 (missing `@eslint/js` → `ERR_MODULE_NOT_FOUND`).

---

## 8. Test suite map (`tests/test.mjs`, 35 sections / 218 checks)

| § | Covers |
|---|---|
| 1 | Item page $124.99 + $12.55 @7.75% → **$148.20** |
| 2 | Item page free shipping $60 → **$64.65** |
| 3 | Shipping genuinely unknown → $107.75 subtotal, item-only tax, shipping and shipping tax excluded in math/tooltip/warning |
| 4 | Classic item layout `#prcIsum` ($89.99 + $8.00) |
| 5 | Item page replace mode @10%, free shipping: box at the price position |
| 6 | SRP: every card gets a total; $33.38 / $13.47 / $215.50 subtotal with explicit unknown-shipping math |
| 7 | New `s-card` layout, generic price class, home tile: $161.61 / $11.84 / $53.86 |
| 8 | Item page with a "similar items" card — no cross-talk ($10.78) |
| 9 | Replace mode on SRP: box per card, price `.ebtt-hide-price`, guard matches |
| 10 | Live rate change recalculates every card; 0% → **$30.98**, no tax line |
| 11 | Master switch off clears everything |
| 12 | No GM APIs → localStorage fallback, @5% → **$32.53** |
| 13 | **REAL listing** `itm/278300000519`: "US $5.49 Economy Shipping. See details" → **$27.45** |
| 14 | Promo "free shipping on orders over $150" → not free, not $150, **$86.20 subtotal** with shipping excluded |
| 15 | Live mode switching in the panel; no orphaned hide classes |
| 16 | Replace on cards: $32.31, price hidden, no self-read growth |
| 17 | Panel re-syncs when reopened after external change |
| 18 | **Replace is the default**; item card at price position, guard matches, guard releases on removal, card self-heals |
| 19 | Persistence across page loads (legacy GM) — `$2.94 tax` = 9.5% of $30.98; text size, color, gradient, and font persist |
| 20 | Promise-only `GM.*`, @6% → **$26.50** on first and second load |
| 21 | v1→v2 migration: keeps 9%, mode reset to replace → **$27.25** |
| 22 | Re-render: guard active with box, **releases the instant it's removed**, repair restores one $33.38 |
| 23 | Full card innerHTML wipe → recovers, no inflation, one guard class |
| 24 | Late shipping → **exactly one value ever shown** ($33.38) |
| 25 | Mutation every 40 ms → repair still lands, one correct value |
| 26 | **Home page**: unknown classes detected, $574.29, "Trending at" ignored, two carousel slides $13.30 / $9.69 **not merged**, price-less tile skipped, 3 hides, box has total + math + tooltip |
| 27 | Nested similar-item price container: no leftover fragments, guarded replacement, constrained/wrapping card, floating gear, 200% default, saved 150% redraw |
| 28 | Themes: default green/solid/system, blue color, gradient, serif font, reset, item-card purple gradient + monospace, unchanged totals |
| 29 | Long sponsored tiles with canonical, absolute, query, and `/m.html` links: exactly one card per physical tile, correct totals after mutations, and repeated item IDs in separate tiles remain separate |
| 30 | React tile replacement, container moves, moved cards, orphan cleanup, and self-healing price guards |
| 31 | Red/black gradient and five Custom color controls, v2 persistence, re-sync, reset, unchanged totals |
| 32 | Custom colors and gradient on the richer item-page badge |
| 33 | Dark mode compatibility: light outer ring/glow on listing and item boxes, persistence, control re-sync, and reset |
| 34 | Unknown-shipping subtotal arithmetic with shipping tax off and at 0%, plus known shipping with taxShipping off |
| 35 | Pickup cannot override tracked shipping across page sections, explicit unknown shipping, or a combined row; combined free shipping remains `$0`; pickup-only listings use a subtotal; screenshot case computes **$21.05** |

**Arithmetic facts to reuse (previously gotten wrong):**
- 20.00 + 5.00 @7.75% = **$26.94** (not $26.91)
- 24.99 + 5.99 = 30.98; tax 2.40; total **$33.38**
- 24.99 + 5.00 → **$32.31** (shipping *is* taxed)
- 19.99 + 5.49 → **$27.45** (real listing)
- 12.50 free → **$13.47**; 10.00 free → **$10.78**; 8.99 free → **$9.69**; 12.34 free → **$13.30**
- 519.99 + 12.99 → **$574.29**
- 100.00 with shipping unknown or pickup-only → **$107.75 subtotal** (item tax only; shipping and shipping tax excluded)
- 12.00 + 7.54 tracked shipping @7.75%, despite a pickup row → **$21.05** (tax $1.51)
- 30.98 @5% → **$32.53**; 25.00 @6% → **$26.50**; 25.00 @9% → **$27.25**
- The tax pill/tooltip carries the tax **amount** (`$2.94 tax`), not a percentage — assert on the amount.

`money.test.mjs` extracts the real parsing functions from the shipped file (not copies), 18 cases.

---

## 9. External sources used

- **`https://www.ebay.com/itm/278300000519`** — fetched via `fetch_page` (raw curl = 403). "Fire Emblem Warriors: Three Hopes — Nintendo Switch", US $19.99, row text exactly `US $5.49 Economy Shipping. See details for shipping`, Allstate protection plan $2.99, delivery to 20011. Correct total **$27.45**. This is the `REAL_LISTING` fixture.
- **`https://www.galvix.com/sales-tax/california/cities/san-diego/`** — San Diego combined rate **7.75%** (CA 7.25% + 0.5%). LA 9.75–10.25%; SF 8.625%.
- **`https://taxcloud.com/sales-tax/california/`** — CA is destination-based; combined rates 7.25%–10.75%.

---

## 10. Known gaps / sensible next steps

1. **Real-browser validation is still outstanding.** All verification is jsdom-based. The `:has()` guards, home-page generation, and box layout have not been tested in a live Chrome/Firefox with Tampermonkey. If the user reports a miss, ask for the URL **and** which section (e.g. "the 'for you' carousel").
2. **Home-page SSE/interactivity:** eBay home tiles sometimes show no shipping at all until a hover/zip is set. Those render with an explicit subtotal and a shipping-not-shown exclusion; if the user finds that noisy, consider suppressing totals until shipping is known on tiles.
3. **`MAX_UNITS = 600`** — if the user reports missing cards on very long infinite-scroll pages, raise it (the generic scan already stops at `MAX_UNITS`).
4. **Non-US locales** are matched but only lightly tested (currency detection + localized shipping words exist).
5. Possible future: per-site tax presets, "exclude shipping from tax" default by state, price-history/noise, and honoring eBay's own shipping-address zip.

---

## 11. Paste-ready prompt for the new chat

> I'm continuing a Tampermonkey userscript project: `ebay-true-total.user.js` (v0.0.12), which shows eBay's true total = price + shipping + estimated sales tax, on item pages, search results, category/store pages and home tiles. Default mode is `replace` (the total takes the price's place), default tax rate 7.75% editable in an in-page panel, settings persist via `ebayTrueTotal.settings.v2` with a one-time v1 migration. Every physical listing gets one `.ebtt-card` box (bold total + math beneath + tooltip); green is the default, with existing presets, a red/black gradient, persistent Custom colors, and a persistent Dark mode compatibility light-edge toggle. Unknown shipping is labeled as an estimated subtotal with item-only tax and explicit shipping exclusion, never as a final total; local pickup is never treated as a shipping cost; displayed shipping is always used and pickup-only listings use the labeled subtotal. Listings are found generically by walking up from `a[href*="/itm/"]` and matching whole-text money nodes, with canonical item-ID normalization so `/itm/123`, query variants, and `/itm/123/m.html` do not create duplicate cards. Prices are hidden only through self-healing CSS guards (`.ebtt-hide-price:has(+ .ebtt-card)`), so a price can never be left invisible; do not reintroduce per-node hide lists. Pickup-only rows are ignored as shipping costs; displayed shipping amounts and explicit unknown results take precedence across combined rows and separate page sections (concrete amount always wins). The storage read order is sync `GM_getValue` → async `GM.getValue` → localStorage — never reorder.
>
> Hard rules: ESLint must be clean with a triple check (recommended + `--fix-dry-run` + raw grep for double spaces / trailing whitespace / tabs); never add a `/* global */` header; tests must all pass before delivery. Harness is in `/home/user/tests` (`test.mjs` = 35 sections/218 checks, `money.test.mjs` = 18 cases, `eslint.config.mjs`); run `npm install jsdom@24 eslint@9 @eslint/js@9 --no-audit --no-fund`, `cp /home/user/ebay-true-total.user.js tests/ebtt.js`, then `node --check`, `eslint`, `node money.test.mjs`, `node test.mjs`. Full background is in `/home/user/HANDOFF.md` — read it first.
>
> Next task: …

---

*Totals are always estimates — eBay computes actual tax at checkout from the delivery address. Restate this whenever discussing accuracy.*

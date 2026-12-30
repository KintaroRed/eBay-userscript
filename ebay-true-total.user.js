// ==UserScript==
// @name eBay True Total — Price + Shipping + Estimated Tax
// @namespace ebay-true-total
// @version 0.0.12
// @description Shows the real bottom-line cost (item price + shipping + estimated sales tax) everywhere on eBay: item pages, search results, category and store pages, home page tiles. Defaults to replacing the price with the total; can also show it next to the price. Each listing gets a green box with the total and the math beneath it; listings are found generically, so the home page and future layouts work too. Replacement is self-healing, so prices never vanish while eBay re-renders. Settings persist across pages. Tax rate is editable in-page.
// @author you
// @license MIT
// @match *://*.ebay.com/*
// @match *://*.ebay.co.uk/*
// @match *://*.ebay.ca/*
// @match *://*.ebay.com.au/*
// @match *://*.ebay.ie/*
// @match *://*.ebay.de/*
// @match *://*.ebay.fr/*
// @match *://*.ebay.it/*
// @match *://*.ebay.es/*
// @match *://*.ebay.at/*
// @match *://*.ebay.ch/*
// @match *://*.ebay.nl/*
// @match *://*.ebay.be/*
// @match *://*.ebay.pl/*
// @grant GM_getValue
// @grant GM_setValue
// @grant GM_registerMenuCommand
// @run-at document-idle
// @noframes
// ==/UserScript==

/*
 * NOTE ON LINTING
 * The GM_* APIs are reached through window.GM_... rather than as bare
 * identifiers. Tampermonkey's editor (and ESLint configs with builtinGlobals)
 * already knows those names from the @grant lines, so adding a globals-header
 * comment for them produces "no-redeclare / already defined as a built-in
 * global" errors. Property access on window lints clean everywhere and behaves
 * identically at runtime.
 *
 * FORMATTING
 * No double spaces anywhere (the metadata block and comments use a single
 * space after their markers), optional catch bindings instead of unused
 * `catch (e)`, and single quotes for strings.
 */

(() => {
  'use strict';

  /* =====================================================================
   * eBay True Total
   * ---------------------------------------------------------------------
   * Shows one bottom-line number wherever eBay shows a price plus shipping:
   * total = item price + shipping + estimated sales tax
   *
   * Item pages get a detailed card (with a settings gear). Listings inside
   * search results, category pages, store pages, home-page deal tiles and
   * "similar items" carousels get a compact inline total.
   *
   * Sections
   * 1. Settings / storage
   * 2. Money & currency helpers
   * 3. Parsing (prices / shipping, per listing unit)
   * 4. UI (item card, compact total, settings panel)
   * 5. Engine (per-unit diffing, item page, cards page)
   * 6. Lifecycle (observer, retries, menu commands)
   * ===================================================================== */

  /* ------------------------------------------------------------------ *
   * 1. Settings
   * ------------------------------------------------------------------ */
  const SK = 'ebayTrueTotal.settings.v2';
  const LEGACY_SK = 'ebayTrueTotal.settings.v1';
  const MAX_UNITS = 600;

  const DEFAULTS = {
    enabled: true, // master on/off
    mode: 'replace', // 'replace' = total takes the price's place | 'badge' = total added near the price
    taxRate: 7.75, // combined sales-tax rate in % (default ≈ San Diego, CA)
    taxShipping: true, // true = shipping is taxable too (most US states)
    showBreakdown: true, // show the math under the item-page total
    textScale: 2, // listing total text size multiplier (200% = roughly double)
    themeColor: 'green', // green, blue, purple, orange, pink, red, or custom
    gradient: false, // use a soft gradient instead of a solid background
    darkMode: false, // add a light outer ring to theme boxes for dark backgrounds
    customColor: '#0b7a3c', // Custom theme: total text / accent color
    customBackground: '#e8f7ee', // Custom theme: background color
    customBackgroundEnd: '#d9f2e3', // Custom theme: gradient end color
    customBorder: '#b7e2c6', // Custom theme: border color
    customMath: '#4b5563', // Custom theme: math text color
    fontFamily: 'system', // system, sans, serif, or mono
  };

  /* Storage across three environments:
   * 1. legacy sync API: window.GM_getValue / GM_setValue (Tampermonkey, Violentmonkey)
   * 2. promise-based GM.* API: window.GM.getValue / GM.setValue
   * 3. no manager at all: localStorage
   *
   * The 0.0.4 code consulted the promise-based API first and treated the
   * returned Promise as a stored settings object, so every page load silently
   * fell back to defaults and settings looked like they never saved.
   * Order below fixes that: synchronous APIs win, promises are resolved
   * asynchronously and applied when they arrive, and localStorage is always
   * written as a synchronously readable cache.
   */

  function readLocal(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch { /* ignore */ }
    return undefined;
  }

  function writeLocal(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  let asyncSettingsStarted = false;

  function applyAdoptedSettings(stored) {
    settings = Object.assign({}, DEFAULTS, stored);
    writeLocal(SK, settings);
    if (typeof UI.syncPanel === 'function') UI.syncPanel();
    teardownAll();
    run();
  }

  function adoptAsyncSettings(promise) {
    if (asyncSettingsStarted) return;
    asyncSettingsStarted = true;
    Promise.resolve(promise).then((stored) => {
      if (isPlainObject(stored)) { applyAdoptedSettings(stored); return undefined; }
      // Nothing under the current key yet — check the old key once, so an
      // upgrade from 0.0.x does not lose the user's tax rate.
      if (window.GM && typeof window.GM.getValue === 'function') {
        return Promise.resolve(window.GM.getValue(LEGACY_SK)).then((legacy) => {
          if (isPlainObject(legacy)) {
            applyAdoptedSettings(Object.assign({}, legacy, { mode: DEFAULTS.mode }));
          }
          return undefined;
        });
      }
      return undefined;
    }).catch(() => { /* ignore */ });
  }

  function gmGet(key, fallback) {
    try {
      if (typeof window.GM_getValue === 'function') { // legacy sync API, preferred
        const v = window.GM_getValue(key);
        if (v !== undefined && v !== null && typeof v.then !== 'function') return v;
      }
    } catch { /* ignore */ }
    try {
      if (window.GM && typeof window.GM.getValue === 'function') { // promise-based
        adoptAsyncSettings(window.GM.getValue(key));
      }
    } catch { /* ignore */ }
    const local = readLocal(key);
    return local === undefined ? fallback : local;
  }

  function gmSet(key, value) {
    writeLocal(key, value); // synchronous cache, written in every environment
    try {
      if (typeof window.GM_setValue === 'function') { window.GM_setValue(key, value); return; }
    } catch { /* fall through to the promise-based API */ }
    try {
      if (window.GM && typeof window.GM.setValue === 'function') { window.GM.setValue(key, value); }
    } catch { /* ignore */ }
  }

  function loadSettings() {
    const stored = gmGet(SK);
    if (isPlainObject(stored)) return Object.assign({}, DEFAULTS, stored);

    // One-time migration from the 0.0.x key: carry settings over, but reset the
    // display mode to the new default (replace) so the change takes effect.
    const legacy = gmGet(LEGACY_SK);
    if (isPlainObject(legacy)) {
      const migrated = Object.assign({}, DEFAULTS, legacy, { mode: DEFAULTS.mode });
      gmSet(SK, migrated);
      return migrated;
    }
    return Object.assign({}, DEFAULTS);
  }

  let settings = loadSettings();

  function saveSettings(patch) {
    settings = Object.assign({}, settings, patch);
    gmSet(SK, settings);
  }

  function cardTextScale() {
    const value = Number(settings.textScale);
    if (!Number.isFinite(value) || value <= 0) return DEFAULTS.textScale;
    return Math.max(1, Math.min(3, value));
  }

  function settingsKey() {
    return [
      settings.taxRate, settings.taxShipping, settings.mode, settings.showBreakdown,
      cardTextScale(), settings.themeColor, settings.gradient, settings.darkMode, settings.fontFamily,
      settings.customColor, settings.customBackground, settings.customBackgroundEnd,
      settings.customBorder, settings.customMath,
    ].join('|');
  }

  /* ------------------------------------------------------------------ *
   * 2. Money & currency helpers
   * ------------------------------------------------------------------ */

  // "$1,234.56" -> 1234.56 ; "1.234,56 €" -> 1234.56 ; "12,99" -> 12.99
  function normalizeNumber(str) {
    const t = String(str).replace(/\s+/g, '');
    const lastDot = t.lastIndexOf('.');
    const lastComma = t.lastIndexOf(',');
    let dec = -1;
    if (lastDot !== -1 && lastComma !== -1) {
      dec = Math.max(lastDot, lastComma);
    } else if (lastDot !== -1) {
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(t)) dec = lastDot; // "1.234" is thousands, "12.34" is decimals
    } else if (lastComma !== -1) {
      if (!/^\d{1,3}(?:,\d{3})+$/.test(t)) dec = lastComma; // "1,234" is thousands, "12,99" is decimals
    }
    let plain;
    if (dec === -1) plain = t.replace(/[.,]/g, '');
    else plain = t.slice(0, dec).replace(/[.,]/g, '') + '.' + t.slice(dec + 1).replace(/[.,]/g, '');
    const n = parseFloat(plain);
    return Number.isFinite(n) ? n : null;
  }

  // Pulls a single money amount out of a text snippet. Returns null if none.
  function parseMoney(input) {
    if (input === null || input === undefined) return null;
    const s = String(input).replace(/\u00A0/g, ' ');

    // 1) An amount that carries a currency marker, wherever it sits in the string
    // ("4-8 business days US $12.55" -> 12.55, "12,99 €" -> 12.99, "1234,56 EUR").
    let m = s.match(/(?:\b(?:US|C|AU|CA|NZ|HK|MX)\s*)?[$£€¥]\s*(\d[\d.,]*\d|\d)/i)
      || s.match(/(\d[\d.,]*\d|\d)\s*(?:[$£€¥]|\b(?:USD|GBP|EUR|CAD|AUD|CHF|JPY|MXN|PLN|SEK|NOK|DKK|HKD|SGD|NZD)\b)/i);
    if (m) {
      const n = normalizeNumber(m[1]);
      if (n !== null) return n;
    }

    // 2) Space-grouped thousands: "1 234,56" / "1 234.56".
    m = s.match(/\d{1,3}(?:\s\d{3})+(?:[.,]\d{1,2})?/);
    if (m) {
      const n = normalizeNumber(m[0].replace(/\s/g, ''));
      if (n !== null) return n;
    }

    // 3) Fallback: accept a bare number only when the snippet is just a number
    // (keeps "Mon, 13 Oct" and other date-ish text from being read as money).
    if (!/^\s*[\d.,\s]+\s*$/.test(s)) return null;
    m = s.match(/\d[\d.,]*\d|\d/);
    if (!m) return null;
    return normalizeNumber(m[0]);
  }

  const HOST_DEFAULT = {
    'www.ebay.com': 'USD', 'www.ebay.co.uk': 'GBP', 'www.ebay.ca': 'CAD',
    'www.ebay.com.au': 'AUD', 'www.ebay.ie': 'EUR', 'www.ebay.de': 'EUR',
    'www.ebay.fr': 'EUR', 'www.ebay.it': 'EUR', 'www.ebay.es': 'EUR',
    'www.ebay.at': 'EUR', 'www.ebay.nl': 'EUR', 'www.ebay.be': 'EUR',
    'www.ebay.ch': 'CHF', 'www.ebay.pl': 'PLN',
  };

  // Checked in order — explicit "US $"/"C $"/"AU $" prefixes win over a bare "$".
  const CURRENCY_TESTS = [
    { code: 'USD', test: /US\s*\$|\bUSD\b/i },
    { code: 'CAD', test: /CAD\b|C\s*\$|CAN\s*\$/i },
    { code: 'AUD', test: /AUD\b|AU\s*\$|A\s*\$/i },
    { code: 'GBP', test: /£|\bGBP\b/i },
    { code: 'EUR', test: /€|\bEUR\b/i },
    { code: 'CHF', test: /\bCHF\b/i },
    { code: 'JPY', test: /¥|\bJPY\b/i },
    { code: 'MXN', test: /MX\s*\$|\bMXN\b/i },
  ];

  function detectCurrency(texts) {
    const joined = ' ' + texts.filter(Boolean).join(' ') + ' ';
    for (const c of CURRENCY_TESTS) {
      if (c.test.test(joined)) return c.code;
    }
    return HOST_DEFAULT[location.hostname] || 'USD';
  }

  function formatMoney(value, code) {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return '$' + Number(value).toFixed(2);
    }
  }

  /* ------------------------------------------------------------------ *
   * 3. Parsing
   * ------------------------------------------------------------------ */

  // Price selectors, ordered from most specific to least. Used for the main
  // price on item pages and (subset) inside listing cards.
  const PRICE_SELECTORS = [
    '[data-testid="x-price-primary"] .ux-textspans',
    '.x-price-primary .ux-textspans',
    '[data-testid="x-price-primary"]',
    '.x-bin-price .ux-textspans',
    '#prcIsum', // classic layout
    '#mm-saleDscPrc', // classic layout, discounted price
    '.vi-price .notranslate', // classic layout
    '[itemprop="price"]',
    '.x-price-primary',
  ];

  const MAIN_PRICE_CONTAINERS = [
    '[data-testid="x-price-primary"]',
    '.x-price-primary',
    '.x-bin-price',
    '.vi-price',
    '#vi-price',
    '.display-price',
  ].join(', ');

  // Price selectors inside listing cards (search results, carousels, tiles).
  const CARD_PRICE_SELECTORS = [
    '.s-item__price',
    '.s-card__price',
    '.dne-itemtile-price',
    '[data-testid="x-price-primary"]',
    '[data-testid="x-price-primary"] .ux-textspans',
    '[data-testid="s-card-price"]',
  ];

  // Whole price containers used for replacement, including nested card markup.
  const CARD_PRICE_ANCHOR_SELECTORS = [
    '[data-testid="x-price-primary"]',
    '[data-testid="s-card-price"]',
    '.s-item__price',
    '.s-card__price',
    '.dne-itemtile-price',
    '.x-price-primary',
    '.x-bin-price',
    '.vi-price',
  ].join(', ');

  // Containers that represent a single listing/tile anywhere on eBay.
  const CARD_CONTAINER_SELECTORS = [
    'li.s-item',
    '.s-item',
    'li.s-card',
    '.s-card',
    '.su-card-container',
    '[data-testid="x-shopping-card"]',
    '.dne-itemtile',
    '.firefly-card',
  ].join(', ');

  // Elements that indicate a shipping cost, across eBay's layouts and locales.
  // strict: true means the text must actually mention shipping/delivery, which
  // is required for generic rows (e.g. ".s-card__attribute-row" also carries
  // "Free Returns" and other non-shipping text).
  const SHIP_SELECTORS = [
    { sel: '[data-testid="d-shipping-minview"]', strict: false },
    { sel: '[data-testid="ux-labels-values--shipping"]', strict: false },
    { sel: '[data-testid="shipping-cost"]', strict: false },
    { sel: '.ux-labels-values--shipping', strict: false },
    { sel: '.s-item__shipping', strict: false },
    { sel: '.s-item__logisticsCost', strict: false },
    { sel: '.s-card__attribute-row', strict: true },
    { sel: '.s-item__dynamic', strict: true },
    { sel: '.dne-itemtile-delivery', strict: false },
    { sel: '#fshippingCost', strict: false },
    { sel: '.vi-price-shipping', strict: false },
  ];

  // An element that is only a money amount, e.g. "$24.99", "US $1,234.56",
  // "12,99 EUR". Used to find prices on layouts whose class names we do not
  // know (the eBay home page changes far more often than item pages do).
  const MONEY_ONLY_RE = /^(?:US|C|AU|CA|NZ|MX)?\s*[$£€¥]?\s*\d[\d.,]*\s*(?:[$£€¥]|USD|GBP|EUR|CAD|AUD|JPY|CHF|MXN)?$/i;

  // Item-page regions that must never be treated as generic listing tiles.
  const ITEM_GUARDS = [
    '[data-testid="x-price-primary"]',
    '.x-price-primary',
    '[data-testid="x-buybox"]',
    '.x-buybox',
    '.x-item-summary',
    '#RightSummaryPanel',
  ].join(', ');

  // Buy-box regions on item pages; shipping is looked up here first so that a
  // "similar items" card on the same page can never be mistaken for the
  // listing's own shipping cost.
  const BUYBOX_SELECTORS = [
    '[data-testid="x-buybox"]',
    '.x-buybox',
    '#RightSummaryPanel',
    '.x-item-summary',
  ].join(', ');

  const SHIP_LABEL_RE = /^(shipping|postage|delivery|dispatch|versand|livraison|expédition|spedizione|consegna|entrega|envoi|porto|verzending|wysyłka|dostawa)\b/i;
  const SHIP_WORD_RE = /(shipping|postage|delivery|dispatch|versand|livraison|expédition|spedizione|consegna|entrega|envoi|porto|verzending|wysyłka|dostawa)/i;
  const FREE_RE = /\b(free|kostenlos|gratis|gratuit|gratuita|gratuito|kostenloser)\b/i;
  const PICKUP_RE = /\b(local pickup|pickup only|collection in person|nur abholung|retrait|solo ritiro|recogida)\b/i;
  const UNKNOWN_RE = /(not specified|not shown|unavailable|see details|calculate|calculated|varies|checkout|contact the seller|may not ship|cannot ship|does not ship)/i;
  const PROMO_CONDITION_RE = /\bover\b|\borders?\b|\bminimum\b/i;
  const MONEY_MARKER_RE = /[$£€¥]|\b(?:USD|GBP|EUR|CAD|AUD|CHF|JPY|MXN|PLN|SEK|NOK|DKK|HKD|SGD|NZD)\b/i;
  const TRENDY_RE = /trending|^was\b|\bwas\s+US|\bsold\s|\bbest offer\b/i;

  function textOf(el) {
    if (!el) return '';
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) return t;
    if (el.getAttribute) {
      return el.getAttribute('content') || el.getAttribute('data-price') || '';
    }
    return '';
  }

  // Generic unit discovery must not grow when our own total is inserted.
  // Measure the eBay text without our UI so a rerender keeps the same boundary.
  function unitTextLength(el) {
    const length = textOf(el).length;
    try {
      if (!el.querySelector('[data-ebtt], #ebtt-panel')) return length;
      const clone = el.cloneNode(true);
      clone.querySelectorAll('[data-ebtt], #ebtt-panel').forEach((n) => n.remove());
      return textOf(clone).length;
    } catch {
      return length;
    }
  }

  // Text of a price element with struck-through "was" prices removed, and with
  // our own injected totals stripped out, so a rendered badge can never be
  // re-parsed as the underlying price.
  function priceTextOf(el) {
    if (!el) return '';
    let clone;
    try { clone = el.cloneNode(true); } catch { return textOf(el); }
    let hadOurs = false;
    if (clone.querySelectorAll) {
      hadOurs = !!clone.querySelector('[data-ebtt], .ebtt-card');
      clone.querySelectorAll('.ux-textspans--STRIKETHROUGH, s, del, strike, .strikethrough, [data-ebtt], .ebtt-card')
        .forEach((n) => n.remove());
    }
    const t = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) return t;
    // Nothing left once our own total was stripped: this element currently
    // shows the replacement, so there is no original price to read. Falling
    // back to the live text here is what used to re-read our own total and
    // inflate the math. Callers reuse the cached price instead.
    if (hadOurs) return '';
    return textOf(el);
  }

  // Our own injected nodes carry a data-ebtt marker; every scanner skips them
  // so a rendered badge can never be re-read as a price or shipping cost.
  function isOurs(el) {
    try { return !!(el && el.closest && el.closest('[data-ebtt], #ebtt-panel')); } catch { return false; }
  }

  function findMainPrice() {
    for (const sel of PRICE_SELECTORS) {
      let el;
      try { el = document.querySelector(sel); } catch { continue; }
      if (!el || !el.isConnected || isOurs(el)) continue;
      const text = priceTextOf(el);
      const value = parseMoney(text);
      if (value !== null && value > 0) return { el, value, text };
    }
    return null;
  }

  function findCardPrice(card) {
    for (const sel of CARD_PRICE_SELECTORS) {
      let el;
      try { el = card.querySelector(sel); } catch { continue; }
      if (!el || isOurs(el)) continue;
      const text = priceTextOf(el);
      if (TRENDY_RE.test(text)) continue;
      const value = parseMoney(text);
      if (value !== null && value > 0) return { el, value, text };
    }
    // Fallback: any class containing "price" that parses and is not a
    // trending/was/shipping/bid element.
    let candidates;
    try { candidates = card.querySelectorAll('[class*="price"]'); } catch { return null; }
    for (const el of candidates) {
      const cls = String(el.className || '');
      if (/trending|was|orig|shipping|bid|discount|strike|ebtt/i.test(cls)) continue;
      if (isOurs(el)) continue;
      const text = priceTextOf(el);
      if (!text || TRENDY_RE.test(text)) continue;
      const value = parseMoney(text);
      if (value !== null && value > 0) return { el, value, text };
    }
    // Last resort: any leaf element whose whole text is just a money amount.
    // This is what makes unknown layouts (home-page tiles, new card designs)
    // work without knowing their class names.
    return findPriceByText(card);
  }

  // Some eBay cards nest the current price in a span beside was-price or
  // discount text. Replace and hide the whole price container, not just that
  // inner span, so no original price fragments are left around the green box.
  function cardPriceAnchor(price, container) {
    const el = price.el;
    let anchor = null;
    try { anchor = el.closest(CARD_PRICE_ANCHOR_SELECTORS); } catch { anchor = null; }
    if (anchor && anchor !== container && container.contains(anchor)) return anchor;

    let parent = el.parentElement;
    while (parent && parent !== container) {
      if (parent.matches(CARD_CONTAINER_SELECTORS)) break;
      const label = String(parent.className || '') + ' ' + (parent.getAttribute('data-testid') || '');
      if (/price/i.test(label) && !/shipping|delivery|logistics/i.test(label)) return parent;
      parent = parent.parentElement;
    }
    return el;
  }

  function findPriceByText(root) {
    let nodes;
    try { nodes = root.querySelectorAll('span, div, b, strong, p, em'); } catch { return null; }
    for (const el of nodes) {
      if (isOurs(el)) continue;
      if (el.children.length > 0) continue; // leaf-ish nodes only
      const t = textOf(el);
      if (!t || t.length > 20 || TRENDY_RE.test(t)) continue;
      if (!MONEY_MARKER_RE.test(t) || !MONEY_ONLY_RE.test(t)) continue;
      const value = parseMoney(t);
      if (value !== null && value > 0) return { el, value, text: t };
    }
    return null;
  }

  /* Turn a shipping snippet into one of:
   * { value: number, free?, pickup? } -> known cost (0 for free/pickup)
   * { value: null, unknown: true } -> cost not shown on the listing
   * null -> snippet is not about shipping cost
   *
   * Precedence matters: real eBay rows read
   * "US $5.49 Economy Shipping. See details for shipping", so a concrete
   * amount must win over vague words like "See details" / "at checkout".
   * Unknown wording only counts when no amount is present.
   *
   * requireWord: only treat the snippet as shipping if it actually mentions a
   * shipping/delivery word. Set for generic page-text scans so that rows like
   * "Free Returns" are never mistaken for free shipping.
   */
  function parseShippingText(text, requireWord) {
    if (!text) return null;
    const t = String(text).replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return null;

    const hasWord = SHIP_WORD_RE.test(t);
    const hasMoney = MONEY_MARKER_RE.test(t);
    const isFree = FREE_RE.test(t);
    const isPickup = PICKUP_RE.test(t);
    const hasOrderPromo = /\borders?\b|\bminimum\b|\bover\s*(?:[A-Z]{2}\s*)?[$£€¥]/i.test(t);

    // A combined pickup/shipping row can contain shipping information. Use a
    // real amount or an explicit unknown result instead of letting pickup mask
    // it, but never mistake a promotional threshold for the shipping cost.
    if (isPickup && hasWord && (hasMoney || UNKNOWN_RE.test(t))) {
      if (hasOrderPromo) return null;
      if (hasMoney) {
        const shippingValue = parseMoney(t);
        if (shippingValue !== null) return { value: shippingValue, free: shippingValue === 0, raw: t };
      }
      if (UNKNOWN_RE.test(t)) return { value: null, unknown: true, raw: t };
    }
    if (isPickup && hasWord && isFree && !hasOrderPromo) {
      return { value: 0, free: true, raw: t };
    }
    if (isPickup) return { value: 0, pickup: true, raw: t };
    if (requireWord && !hasWord) return null;

    if (isFree) {
      // "Free shipping on orders over $50" is a promo, not this item's cost.
      if (hasMoney && PROMO_CONDITION_RE.test(t)) return null;
      if (hasWord || !requireWord) return { value: 0, free: true, raw: t };
    }

    if (hasMoney) {
      const v = parseMoney(t);
      if (v !== null) return { value: v, free: v === 0, raw: t };
    }

    if (UNKNOWN_RE.test(t)) {
      return hasWord || !requireWord
        ? { value: null, unknown: true, raw: t }
        : null;
    }
    return null;
  }

  // Layout-agnostic fallback: find a "Shipping:" label and read its value cell.
  function scanShippingRows(root, skipCards) {
    const out = [];
    let labels;
    try {
      labels = root.querySelectorAll(
        '.ux-labels-values__labels-content, .ux-labels-values__labels, dt, th'
      );
    } catch { return out; }
    for (const label of labels) {
      if (isOurs(label)) continue;
      if (skipCards && label.closest(CARD_CONTAINER_SELECTORS)) continue;
      const labelText = textOf(label);
      if (!labelText || !SHIP_LABEL_RE.test(labelText)) continue;
      const row = label.closest('.ux-labels-values') || label.closest('dl')
        || label.closest('tr') || label.parentElement;
      if (!row) continue;
      const valueCell = row.querySelector(
        '.ux-labels-values__values-content, .ux-labels-values__values, dd, td'
      );
      const vText = textOf(valueCell);
      if (vText && vText !== labelText) out.push(vText);
    }
    return out;
  }

  // Generic sweep of a container's own text for a shipping hint.
  function scanTextForShipping(root, limit, skipCards) {
    let nodes;
    try { nodes = root.querySelectorAll('span, div, b, strong, p, td'); } catch { return []; }
    const out = [];
    let seen = 0;
    for (const el of nodes) {
      if (seen >= limit) break;
      if (el.children.length > 1) continue; // leaf-ish nodes only
      if (isOurs(el)) continue;
      if (skipCards && el.closest(CARD_CONTAINER_SELECTORS)) continue;
      const t = textOf(el);
      if (!t || t.length > 90) continue;
      if (/return/i.test(t) && !MONEY_MARKER_RE.test(t) && !FREE_RE.test(t)) continue;
      if (!SHIP_WORD_RE.test(t) && !PICKUP_RE.test(t)) continue;
      out.push(t);
      seen += 1;
    }
    return out;
  }

  // Shipping candidates are ranked so a pickup option can never hide a real
  // shipping result. Explicit unknown shipping is also safer than assuming a
  // free pickup when eBay has shipping information but no readable amount.
  function shippingPriority(ship) {
    if (!ship) return -1;
    if (ship.pickup) return 0;
    if (ship.value === null) return 1;
    return 2;
  }

  function preferShipping(candidate, current) {
    return shippingPriority(candidate) > shippingPriority(current) ? candidate : current;
  }

  /* Find the shipping cost within a scope (the whole document for item pages,
   * a single listing card otherwise). Prefers a real number over "unknown".
   * opts.skipCards keeps document-wide scans from reading listing cards. */
  function findShippingIn(root, opts) {
    const options = opts || {};
    const out = [];
    let pickupResult = null;
    let unknown = null;
    const consider = (text, strict) => {
      const parsed = parseShippingText(text, strict);
      if (!parsed) return;
      if (parsed.value !== null) {
        if (parsed.pickup) {
          if (!pickupResult) pickupResult = parsed;
        } else {
          out.push(parsed);
        }
        return;
      }
      if (!unknown) unknown = parsed;
    };

    for (const spec of SHIP_SELECTORS) {
      let els;
      try { els = root.querySelectorAll(spec.sel); } catch { continue; }
      for (const el of els) {
        if (isOurs(el)) continue;
        if (options.skipCards && el.closest(CARD_CONTAINER_SELECTORS)) continue;
        consider(textOf(el), spec.strict);
      }
      if (out.length) break; // a concrete shipping module was found
    }

    if (!out.length) {
      scanShippingRows(root, options.skipCards).forEach((t) => consider(t, false));
    }

    if (!out.length && options.generic !== false) {
      scanTextForShipping(root, 60, options.skipCards).forEach((t) => consider(t, true));
    }

    return out.length ? out[0] : (unknown || pickupResult);
  }

  /* ------------------------------------------------------------------ *
   * 4. UI
   * ------------------------------------------------------------------ */
  const UI = { sig: '', rec: null, panel: null };
  const FONT = '"Market Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  const THEMES = {
    green: {
      accent: '#0b7a3c', background: '#e8f7ee', backgroundEnd: '#d9f2e3',
      border: '#b7e2c6', math: '#4b5563', itemAccent: '#3665f3',
    },
    blue: {
      accent: '#1d4ed8', background: '#eaf1ff', backgroundEnd: '#dbe7ff',
      border: '#b9cdf5', math: '#4b5563',
    },
    purple: {
      accent: '#6d28d9', background: '#f3e8ff', backgroundEnd: '#e9d5ff',
      border: '#d8b4fe', math: '#4b5563',
    },
    orange: {
      accent: '#9a3412', background: '#fff7ed', backgroundEnd: '#ffedd5',
      border: '#fed7aa', math: '#4b5563',
    },
    pink: {
      accent: '#9d174d', background: '#fdf2f8', backgroundEnd: '#fce7f3',
      border: '#f5b7d0', math: '#4b5563',
    },
    red: {
      accent: '#f87171', background: '#7f1d1d', backgroundEnd: '#000000',
      border: '#991b1b', math: '#f3f4f6', itemAccent: '#ef4444',
      forceGradient: true,
    },
  };

  const FONT_OPTIONS = {
    system: FONT,
    sans: 'Arial, Helvetica, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: '"Courier New", Courier, monospace',
  };

  function themeKey() {
    const requested = settings.themeColor === 'redBlack' ? 'red' : settings.themeColor;
    if (requested === 'custom') return 'custom';
    return Object.prototype.hasOwnProperty.call(THEMES, requested) ? requested : 'green';
  }

  function fontKey() {
    return Object.prototype.hasOwnProperty.call(FONT_OPTIONS, settings.fontFamily) ? settings.fontFamily : 'system';
  }

  function colorValue(value, fallback) {
    return typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
      ? value : fallback;
  }

  function customTheme() {
    return {
      accent: colorValue(settings.customColor, DEFAULTS.customColor),
      background: colorValue(settings.customBackground, DEFAULTS.customBackground),
      backgroundEnd: colorValue(settings.customBackgroundEnd, DEFAULTS.customBackgroundEnd),
      border: colorValue(settings.customBorder, DEFAULTS.customBorder),
      math: colorValue(settings.customMath, DEFAULTS.customMath),
    };
  }

  function themeBackground(theme) {
    if (!theme.forceGradient && !settings.gradient) return theme.background;
    return 'linear-gradient(135deg, ' + theme.background + ' 0%, ' + theme.backgroundEnd + ' 100%)';
  }

  function applyTheme(el, item) {
    const key = themeKey();
    const theme = key === 'custom' ? customTheme() : THEMES[key];
    el.style.setProperty('--ebtt-font', FONT_OPTIONS[fontKey()]);
    el.style.setProperty('--ebtt-accent', theme.accent);
    el.style.setProperty('--ebtt-math-color', theme.math);
    el.style.setProperty('--ebtt-border', theme.border);
    el.style.setProperty('--ebtt-background', themeBackground(theme));
    const darkMode = !!settings.darkMode;
    el.classList.toggle('ebtt-dark-compatible', darkMode);
    el.style.setProperty('--ebtt-outer-edge', darkMode ? '#f8fafc' : 'transparent');
    el.style.setProperty('--ebtt-outer-shadow', darkMode
      ? '0 0 0 2px var(--ebtt-outer-edge), 0 0 14px rgba(255,255,255,.42)'
      : 'none');
    if (!item) return;

    // Preserve the original blue item card for the default green/solid theme.
    const originalItem = key === 'green' && !settings.gradient;
    const itemAccent = originalItem ? '#3665f3' : (theme.itemAccent || theme.accent);
    el.style.setProperty('--ebtt-item-accent', itemAccent);
    el.style.setProperty('--ebtt-item-total', theme.accent);
    el.style.setProperty('--ebtt-item-background', originalItem
      ? 'linear-gradient(180deg, #f4f8ff 0%, #eaf1ff 100%)'
      : themeBackground(theme));
    el.style.setProperty('--ebtt-item-border', originalItem ? '#c7d3ea' : theme.border);
  }

  function ensureStyles() {
    if (document.getElementById('ebtt-style')) return;
    const style = document.createElement('style');
    style.id = 'ebtt-style';
    style.textContent = `
      #ebtt-badge {
        all: initial;
        display: block;
        box-sizing: border-box;
        max-width: 100%;
        flex-basis: 100%;
        margin: 12px 0 6px;
        padding: 10px 14px 12px;
        background: var(--ebtt-item-background, linear-gradient(180deg, #f4f8ff 0%, #eaf1ff 100%));
        border: 1px solid var(--ebtt-item-border, #c7d3ea);
        border-left: 4px solid var(--ebtt-item-accent, #3665f3);
        border-radius: 10px;
        font-family: var(--ebtt-font, ${FONT});
        font-size: 14px;
        line-height: 1.35;
        color: #111820;
        text-align: left;
        box-shadow: var(--ebtt-outer-shadow, none);
      }
      #ebtt-badge .ebtt-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; }
      #ebtt-badge .ebtt-caption {
        font-size: 12px; font-weight: 700; color: #3b4754;
        text-transform: uppercase; letter-spacing: .05em;
      }
      #ebtt-badge .ebtt-total { font-size: 24px; font-weight: 800; color: var(--ebtt-item-total, #0b7a3c); letter-spacing: -.02em; }
      #ebtt-badge .ebtt-gear {
        margin-left: auto; width: 26px; height: 26px; padding: 0;
        border: 1px solid #b9c6dd; border-radius: 50%;
        background: #fff; color: #3b4754; font-size: 14px; line-height: 1;
        cursor: pointer;
      }
      #ebtt-badge .ebtt-gear:hover { background: #eef3ff; }
      #ebtt-badge .ebtt-math { margin-top: 4px; font-size: 12.5px; color: var(--ebtt-math-color, #4b5563); }
      #ebtt-badge .ebtt-warn { margin-top: 4px; font-size: 12px; color: #9a5b00; }

      .ebtt-card {
        all: initial;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: fit-content;
        max-width: 100%;
        min-width: 0;
        margin: 4px 0;
        padding: 6px 9px 7px;
        background: var(--ebtt-background, #e8f7ee);
        border: 1px solid var(--ebtt-border, #b7e2c6);
        border-radius: 8px;
        font-family: var(--ebtt-font, ${FONT});
        white-space: normal;
        vertical-align: top;
        overflow-wrap: anywhere;
        box-shadow: var(--ebtt-outer-shadow, none);
      }
      .ebtt-card-total,
      .ebtt-card-math {
        display: block;
        max-width: 100%;
        min-width: 0;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .ebtt-card-total { font-size: var(--ebtt-card-total-size, 26px); font-weight: 800; line-height: 1.2; color: var(--ebtt-accent, #0b7a3c); }
      .ebtt-card-math { font-size: var(--ebtt-card-math-size, 21px); line-height: 1.3; color: var(--ebtt-math-color, #4b5563); }
      /* Replace mode. The :has() guards make hiding conditional on our box
         actually being present, so if eBay re-renders and removes it, the
         original price reappears instead of vanishing. */
      .ebtt-hide-price:has(+ #ebtt-badge),
      .ebtt-hide-price:has(+ .ebtt-card) { display: none !important; }

      #ebtt-floating-gear {
        all: initial;
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483645;
        display: grid;
        place-items: center;
        box-sizing: border-box;
        width: 42px;
        height: 42px;
        padding: 0;
        background: #fff;
        border: 1px solid #b9c6dd;
        border-radius: 50%;
        box-shadow: 0 3px 12px rgba(16, 24, 40, .2);
        color: #3665f3;
        font-family: ${FONT};
        font-size: 22px;
        line-height: 1;
        cursor: pointer;
      }
      #ebtt-floating-gear:hover,
      #ebtt-floating-gear:focus {
        background: #eef3ff;
        outline: 2px solid #3665f3;
        outline-offset: 2px;
      }

      #ebtt-panel {
        all: initial;
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483646;
        display: none;
        width: 312px;
        max-height: calc(100vh - 32px);
        overflow-y: auto;
        box-sizing: border-box;
        padding: 14px 16px 12px;
        background: #fff;
        border: 1px solid #c7d3ea;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(16, 24, 40, .18);
        font-family: ${FONT};
        font-size: 13px;
        line-height: 1.45;
        color: #111820;
        text-align: left;
      }
      #ebtt-panel.ebtt-open { display: block; }
      #ebtt-panel .ebtt-p-head {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 14px; font-weight: 700; margin-bottom: 10px;
      }
      #ebtt-panel .ebtt-p-x {
        border: 0; background: transparent; color: #6b7280;
        font-size: 18px; line-height: 1; padding: 0 2px; cursor: pointer;
      }
      #ebtt-panel .ebtt-p-row { display: flex; align-items: center; gap: 8px; margin: 9px 0; }
      #ebtt-panel .ebtt-p-stack { display: block; margin: 10px 0; }
      #ebtt-panel .ebtt-p-stack select { display: block; width: 100%; margin-top: 4px; }
      #ebtt-panel input[type="number"] { width: 76px; margin-left: auto; }
      #ebtt-panel input[type="color"] {
        width: 42px; height: 28px; padding: 0; margin-left: auto;
        border: 1px solid #b9c6dd; border-radius: 5px; background: #fff; cursor: pointer;
      }
      #ebtt-panel .ebtt-p-custom[hidden] { display: none; }
      #ebtt-panel select, #ebtt-panel input { font: inherit; color: inherit; }
      #ebtt-panel .ebtt-p-note {
        margin: 10px 0 0; padding: 8px 10px;
        background: #f7f9ff; border-radius: 8px;
        font-size: 12px; color: #4b5563;
      }
      #ebtt-panel .ebtt-p-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; }
      #ebtt-panel .ebtt-p-actions button {
        font: inherit; padding: 5px 10px; cursor: pointer;
        border: 1px solid #b9c6dd; border-radius: 999px; background: #fff; color: #3b4754;
      }
      #ebtt-panel .ebtt-p-actions button:hover { background: #eef3ff; }
      #ebtt-panel .ebtt-p-autosave { font-size: 11px; color: #9aa4b2; }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function ensureFloatingGear() {
    const existing = document.getElementById('ebtt-floating-gear');
    if (existing) return existing;

    const button = document.createElement('button');
    button.id = 'ebtt-floating-gear';
    button.dataset.ebtt = '';
    button.type = 'button';
    button.title = 'eBay True Total settings';
    button.setAttribute('aria-label', 'Open eBay True Total settings');
    button.textContent = '\u2699';
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPanel();
    });
    (document.body || document.documentElement).appendChild(button);
    return button;
  }

  // A record of everything a render changed, so it can be undone cleanly.
  function newRecord() {
    return { nodes: [], classes: [] };
  }

  function undoRecord(rec) {
    if (!rec) return;
    rec.nodes.forEach((n) => { if (n.isConnected) n.remove(); });
    rec.classes.forEach((entry) => {
      try { entry.el.classList.remove(entry.cls); } catch { /* ignore */ }
    });
  }

  function addClass(rec, el, cls) {
    el.classList.add(cls);
    rec.classes.push({ el, cls });
  }

  function recordAlive(rec, root) {
    return !!(rec && rec.nodes.length && rec.nodes.every((n) => n.isConnected && (!root || root.contains(n))));
  }

  // Every listing gets the same obvious treatment: a themed box showing the
  // bottom-line total (or a clearly marked subtotal when shipping is unknown)
  // with the math beneath it. Replace mode also hides the original price using
  // a CSS guard, so it can never stay hidden without us.
  function totalLabel(state, money) {
    return money(state.total) + (state.shippingUnknown ? ' subtotal' : '');
  }

  function cardMath(price, state, money) {
    if (state.shippingUnknown) {
      const taxPart = settings.taxRate > 0
        ? ' + ' + money(state.tax) + ' tax (item only)' : '';
      return money(price.value) + taxPart + ' = ' + money(state.total)
        + ' subtotal; shipping not shown (excluded)';
    }
    const parts = [money(price.value)];
    if (state.shipValue === 0) parts.push('+ free ship');
    else parts.push('+ ' + money(state.shipValue) + ' ship');
    if (settings.taxRate > 0) parts.push('+ ' + money(state.tax) + ' tax');
    return parts.join(' ');
  }

  function renderCardBadge(price, state, money, tip, rec, replace, anchor) {
    const box = document.createElement('div');
    box.className = 'ebtt-card';
    box.dataset.ebtt = '';
    box.title = tip;
    applyTheme(box, false);
    const scale = cardTextScale();
    box.style.setProperty('--ebtt-card-total-size', (13 * scale) + 'px');
    box.style.setProperty('--ebtt-card-math-size', (10.5 * scale) + 'px');

    const totalEl = document.createElement('span');
    totalEl.className = 'ebtt-card-total';
    totalEl.textContent = totalLabel(state, money);

    const mathEl = document.createElement('span');
    mathEl.className = 'ebtt-card-math';
    mathEl.textContent = cardMath(price, state, money);

    box.appendChild(totalEl);
    box.appendChild(mathEl);
    const target = anchor || price.el;
    target.insertAdjacentElement('afterend', box);
    rec.nodes.push(box);
    if (replace) addClass(rec, target, 'ebtt-hide-price');
    return rec;
  }

  // Item pages: the detailed card with the settings gear.
  function renderItemCard(state, rec, hidePrice) {
    const money = (v) => formatMoney(v, state.currency);
    const shippingUnknown = state.shipValue === null;

    const parts = [money(state.price.value) + ' item'];
    if (!shippingUnknown) {
      if (state.pickup) parts.push('local pickup');
      else if (state.shipValue === 0) parts.push('free shipping');
      else parts.push(money(state.shipValue) + ' shipping');
    }
    if (settings.taxRate > 0) {
      const baseLabel = (settings.taxShipping && state.shipValue) ? 'item + shipping' : 'item';
      parts.push(money(state.tax) + ' tax (' + settings.taxRate + '% of ' + baseLabel + ')');
    }

    const math = parts.join(' + ');
    const result = shippingUnknown
      ? math + ' = ' + money(state.total) + ' subtotal; shipping not shown (excluded)'
      : math;
    const tip = breakdownTip(state.price, money, state);

    const badge = document.createElement('div');
    badge.id = 'ebtt-badge';
    badge.dataset.ebtt = '';
    applyTheme(badge, true);
    badge.innerHTML = [
      '<div class="ebtt-head">',
      '<span class="ebtt-caption">' + (shippingUnknown ? 'Estimated subtotal' : 'Total cost') + '</span>',
      '<span class="ebtt-total"></span>',
      '<button type="button" class="ebtt-gear" title="True Total settings">\u2699</button>',
      '</div>',
      settings.showBreakdown ? '<div class="ebtt-math"></div>' : '',
      shippingUnknown ? '<div class="ebtt-warn">Shipping cost isn\u2019t shown on this listing \u2014 this subtotal excludes it' + (settings.taxRate > 0 ? '; tax on shipping is also excluded' : '') + '.</div>' : '',
      settings.taxRate <= 0 ? '<div class="ebtt-warn">Sales tax is set to 0% \u2014 open \u2699 to enter your rate.</div>' : '',
    ].join('');
    badge.title = tip;
    badge.querySelector('.ebtt-total').textContent = totalLabel(state, money);
    const mathEl = badge.querySelector('.ebtt-math');
    if (mathEl) mathEl.textContent = result;

    badge.querySelector('.ebtt-gear').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPanel();
    });

    const anchor = state.price.el.closest(MAIN_PRICE_CONTAINERS) || state.price.el;
    // insertAdjacentElement must run first: the CSS guard hides the price only
    // while the badge is its next sibling.
    anchor.insertAdjacentElement('afterend', badge);
    if (hidePrice) addClass(rec, anchor, 'ebtt-hide-price');
    rec.nodes.push(badge);
    return rec;
  }

  function ensurePanel() {
    if (UI.panel && UI.panel.isConnected) return UI.panel;

    const p = document.createElement('div');
    p.id = 'ebtt-panel';
    p.innerHTML = [
      '<div class="ebtt-p-head">eBay True Total <button type="button" class="ebtt-p-x" title="Close">\u00d7</button></div>',
      '<label class="ebtt-p-row"><input type="checkbox" data-role="enabled"> Show the true total on listings</label>',
      '<label class="ebtt-p-stack">Display',
      '<select data-role="mode">',
      '<option value="badge">Add the total near the price (keep original)</option>',
      '<option value="replace">Replace the price with the total</option>',
      '</select>',
      '</label>',
      '<label class="ebtt-p-stack">Theme color',
      '<select data-role="theme">',
      '<option value="green">Green</option>',
      '<option value="blue">Blue</option>',
      '<option value="purple">Purple</option>',
      '<option value="orange">Orange</option>',
      '<option value="pink">Pink</option>',
      '<option value="red">Red / Black gradient</option>',
      '<option value="custom">Custom</option>',
      '</select>',
      '</label>',
      '<div class="ebtt-p-custom" data-role="custom-colors" hidden>',
      '<label class="ebtt-p-row">Custom total color<input type="color" data-role="customColor"></label>',
      '<label class="ebtt-p-row">Custom background<input type="color" data-role="customBackground"></label>',
      '<label class="ebtt-p-row">Custom gradient end<input type="color" data-role="customBackgroundEnd"></label>',
      '<label class="ebtt-p-row">Custom border<input type="color" data-role="customBorder"></label>',
      '<label class="ebtt-p-row">Custom math text<input type="color" data-role="customMath"></label>',
      '</div>',
      '<label class="ebtt-p-row"><input type="checkbox" data-role="gradient"> Use gradient backgrounds</label>',
      '<label class="ebtt-p-row"><input type="checkbox" data-role="darkMode"> Dark mode compatibility (light outer edges)</label>',
      '<label class="ebtt-p-stack">Font',
      '<select data-role="font">',
      '<option value="system">eBay / system</option>',
      '<option value="sans">Arial / Helvetica</option>',
      '<option value="serif">Georgia / serif</option>',
      '<option value="mono">Courier / monospace</option>',
      '</select>',
      '</label>',
      '<label class="ebtt-p-row">Listing text size %<input type="number" data-role="scale" min="100" max="300" step="25"></label>',
      '<label class="ebtt-p-row">Sales-tax rate %<input type="number" data-role="rate" min="0" max="30" step="0.001"></label>',
      '<label class="ebtt-p-row"><input type="checkbox" data-role="taxship"> Apply tax to shipping too</label>',
      '<label class="ebtt-p-row"><input type="checkbox" data-role="breakdown"> Show the math under the total</label>',
      '<div class="ebtt-p-note">eBay charges sales tax at checkout based on your delivery address. Enter the combined rate for that address (state + county + city) \u2014 the total here is an estimate.</div>',
      '<div class="ebtt-p-actions">',
      '<button type="button" data-role="reset">Reset defaults</button>',
      '<span class="ebtt-p-autosave">settings save automatically</span>',
      '</div>',
    ].join('');
    document.body.appendChild(p);

    const q = (role) => p.querySelector('[data-role="' + role + '"]');
    const enabled = q('enabled');
    const mode = q('mode');
    const theme = q('theme');
    const customColors = q('custom-colors');
    const customRoles = ['customColor', 'customBackground', 'customBackgroundEnd', 'customBorder', 'customMath'];
    const gradient = q('gradient');
    const darkMode = q('darkMode');
    const font = q('font');
    const scale = q('scale');
    const rate = q('rate');
    const taxship = q('taxship');
    const breakdown = q('breakdown');
    const autosave = p.querySelector('.ebtt-p-autosave');
    let flashTimer = null;
    const flashSaved = () => {
      autosave.textContent = 'saved, and kept for next visit';
      autosave.style.color = '#0b7a3c';
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        autosave.textContent = 'settings save automatically';
        autosave.style.color = '';
      }, 2000);
    };

    const syncToPanel = () => {
      enabled.checked = !!settings.enabled;
      mode.value = settings.mode;
      theme.value = themeKey();
      customColors.hidden = themeKey() !== 'custom';
      customRoles.forEach((role) => {
        q(role).value = colorValue(settings[role], DEFAULTS[role]);
      });
      gradient.checked = !!settings.gradient;
      darkMode.checked = !!settings.darkMode;
      font.value = fontKey();
      scale.value = String(Math.round(cardTextScale() * 100));
      rate.value = settings.taxRate;
      taxship.checked = !!settings.taxShipping;
      breakdown.checked = !!settings.showBreakdown;
    };
    UI.syncPanel = syncToPanel;

    // Tear down everything we rendered, then redraw with the new settings.
    // (Setting UI.rec = null instead would orphan the existing nodes, leaving
    // a stale total box behind — the old "box doesn't move" bug.)
    const refresh = () => { teardownAll(); run(); };

    enabled.addEventListener('change', () => { saveSettings({ enabled: enabled.checked }); flashSaved(); refresh(); });
    mode.addEventListener('change', () => { saveSettings({ mode: mode.value }); flashSaved(); refresh(); });
    theme.addEventListener('change', () => {
      saveSettings({ themeColor: theme.value });
      syncToPanel();
      flashSaved();
      refresh();
    });
    customRoles.forEach((role) => {
      const input = q(role);
      const saveCustom = () => {
        const value = colorValue(input.value, DEFAULTS[role]);
        input.value = value;
        saveSettings({ [role]: value });
        flashSaved();
        refresh();
      };
      input.addEventListener('input', saveCustom);
      input.addEventListener('change', saveCustom);
    });
    gradient.addEventListener('change', () => { saveSettings({ gradient: gradient.checked }); flashSaved(); refresh(); });
    darkMode.addEventListener('change', () => { saveSettings({ darkMode: darkMode.checked }); flashSaved(); refresh(); });
    font.addEventListener('change', () => { saveSettings({ fontFamily: font.value }); flashSaved(); refresh(); });
    scale.addEventListener('change', () => {
      const entered = parseFloat(scale.value);
      const value = Number.isFinite(entered) ? entered : 200;
      const next = Math.max(100, Math.min(300, value)) / 100;
      scale.value = String(Math.round(next * 100));
      saveSettings({ textScale: next });
      flashSaved();
      refresh();
    });
    rate.addEventListener('change', () => {
      const v = Math.max(0, Math.min(30, parseFloat(rate.value) || 0));
      rate.value = v;
      saveSettings({ taxRate: v });
      flashSaved();
      refresh();
    });
    taxship.addEventListener('change', () => { saveSettings({ taxShipping: taxship.checked }); flashSaved(); refresh(); });
    breakdown.addEventListener('change', () => { saveSettings({ showBreakdown: breakdown.checked }); flashSaved(); refresh(); });
    q('reset').addEventListener('click', () => {
      settings = Object.assign({}, DEFAULTS);
      gmSet(SK, settings);
      syncToPanel();
      flashSaved();
      refresh();
    });
    p.querySelector('.ebtt-p-x').addEventListener('click', closePanel);
    p.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

    syncToPanel();
    UI.panel = p;
    return p;
  }

  function openPanel() {
    ensureStyles();
    ensureFloatingGear();
    const p = ensurePanel();
    // Re-read settings every time the panel opens, so values changed elsewhere
    // (menu toggle, another tab, Reset) are always reflected.
    if (typeof UI.syncPanel === 'function') UI.syncPanel();
    p.classList.add('ebtt-open');
  }

  function closePanel() {
    if (UI.panel) UI.panel.classList.remove('ebtt-open');
  }

  /* ------------------------------------------------------------------ *
   * 5. Engine
   * ------------------------------------------------------------------ */
  const UNIT_CACHE = new WeakMap(); // container -> { sig, rec, priceEl, priceValue }
  const UNITS = new Set(); // every container we have touched (pruned on each run)
  const DEFERS = new Map(); // pending first renders, waiting for shipping info

  // Hold the first render of a unit for a moment while shipping is still
  // unknown: on eBay the price usually paints a beat before the shipping row,
  // and drawing a total then immediately redrawing it is what looked like
  // flashing. Returns true when the caller should wait and try again later.
  function shouldDeferFirstRender(key, shippingUnknown, hasRecord) {
    if (!shippingUnknown || hasRecord) { DEFERS.delete(key); return false; }
    const seen = DEFERS.get(key) || { first: Date.now(), tries: 0 };
    seen.tries += 1;
    DEFERS.set(key, seen);
    if (seen.tries < 3 && Date.now() - seen.first < 1200) return true;
    DEFERS.delete(key);
    return false;
  }

  function unitSig(price, ship, currency) {
    return [
      settingsKey(), currency, price.value,
      ship ? ship.value : null,
      ship ? !!ship.pickup : false,
      ship ? !!ship.unknown : true,
    ].join('|');
  }

  function cleanupUnit(container) {
    const unit = UNIT_CACHE.get(container);
    if (!unit) return;
    undoRecord(unit.rec);
    UNIT_CACHE.delete(container);
  }

  function computeTotals(priceValue, shipValue) {
    const shippingKnown = typeof shipValue === 'number' && Number.isFinite(shipValue);
    const shipping = shippingKnown ? shipValue : 0;
    const taxBase = priceValue + (settings.taxShipping && shippingKnown ? shipping : 0);
    const tax = taxBase * (settings.taxRate / 100);
    const total = priceValue + shipping + tax;
    return { tax, total };
  }

  function breakdownTip(price, money, state) {
    const caveat = ' • estimate only, eBay calculates tax at checkout';
    if (state.shippingUnknown) {
      const taxPart = settings.taxRate > 0
        ? ' + ' + money(state.tax) + ' tax (item only)' : '';
      const shippingNote = settings.taxRate > 0
        ? 'shipping and tax on shipping are excluded because shipping is not shown'
        : 'shipping is excluded because it is not shown';
      return 'Item ' + money(price.value) + taxPart + ' = ' + money(state.total)
        + ' subtotal; ' + shippingNote + caveat;
    }
    return 'Item ' + money(price.value)
      + ' + ' + money(state.shipValue || 0) + ' shipping'
      + ' + ' + money(state.tax) + ' tax'
      + ' = ' + money(state.total) + caveat;
  }

  function runItemPage() {
    if (!/\/itm\//.test(location.pathname)) {
      if (UI.rec) { undoRecord(UI.rec); UI.rec = null; UI.sig = ''; }
      return;
    }

    let price = findMainPrice();
    if (!price && UI.priceValue && UI.priceEl && UI.priceEl.isConnected) {
      // The price is currently showing our replacement; reuse the cached value.
      price = { el: UI.priceEl, value: UI.priceValue, text: '' };
    }
    if (!price) return; // page not ready yet — keep whatever is on screen

    // Look for the listing's own shipping first inside the buy box, then
    // document-wide while ignoring listing cards ("similar items" carousels).
    let ship = null;
    let boxes;
    try { boxes = document.querySelectorAll(BUYBOX_SELECTORS); } catch { boxes = []; }
    for (const box of boxes) {
      ship = preferShipping(findShippingIn(box, { generic: true }), ship);
      if (shippingPriority(ship) >= 2) break;
    }
    // A pickup or unknown row in the buy box must not hide tracked shipping
    // elsewhere on the item page. Search the page until a real cost is found.
    if (shippingPriority(ship) < 2) {
      ship = preferShipping(findShippingIn(document, { generic: true, skipCards: true }), ship);
    }
    const shipValue = ship && typeof ship.value === 'number' ? ship.value : null;
    const pickup = !!(ship && ship.pickup);
    const shippingUnknown = shipValue === null;
    const currency = detectCurrency([price.text, ship ? ship.raw : '', document.title]);

    if (shouldDeferFirstRender('item', shippingUnknown, !!UI.rec)) return;

    const sig = unitSig(price, ship, currency) + '|item';
    if (sig === UI.sig && UI.priceEl === price.el && recordAlive(UI.rec)) return;

    if (UI.rec) undoRecord(UI.rec);
    UI.sig = sig;

    const { tax, total } = computeTotals(price.value, shipValue);
    const state = { price, shipValue, pickup, shippingUnknown, tax, total, currency };
    const rec = newRecord();

    // Both modes place the card in the price's position; replace mode also
    // hides the original price block so the card takes its place.
    renderItemCard(state, rec, settings.mode === 'replace');
    UI.rec = rec;
    UI.priceEl = price.el;
    UI.priceValue = price.value;
  }

  const ANCHOR_UNIT_CACHE = new WeakMap();

  function itemHrefKey(href) {
    const match = String(href || '').match(/\/itm\/(\d+)/i);
    return match ? match[1] : String(href || '').split('?')[0];
  }

  function distinctItemHrefs(el) {
    let anchors;
    try { anchors = el.querySelectorAll('a[href*="/itm/"]'); } catch { return 2; }
    const seen = new Set();
    let scanned = 0;
    for (const a of anchors) {
      const href = itemHrefKey(a.getAttribute('href'));
      if (href) seen.add(href);
      scanned += 1;
      if (seen.size > 1 || scanned > 60) break;
    }
    return seen.size;
  }

  function likelyListingBoundary(el) {
    if (el.tagName === 'A') return false;
    if (el.matches('li')) return true;
    const label = String(el.className || '') + ' ' + (el.getAttribute('data-testid') || '');
    return /(?:^|[\s_-])(?:tile|slide)(?:$|[\s_-])/i.test(label);
  }

  // Walk up from a listing link to the smallest region that is still one
  // listing: stop at a likely tile boundary, before the text gets long, or
  // when a second item ID appears.
  function genericUnitFor(anchor) {
    const cached = ANCHOR_UNIT_CACHE.get(anchor);
    if (cached && cached.isConnected && cached.contains(anchor)) return cached;
    let el = anchor;
    let best = null;
    for (let depth = 0; el && depth < 8; depth += 1) {
      const distinct = distinctItemHrefs(el);
      if (distinct > 1) break;
      if (likelyListingBoundary(el) && findCardPrice(el)) {
        best = el;
        break;
      }
      if (unitTextLength(el) > 320) {
        // Long titles and duplicate image/title links must not split one listing
        // into several units. Never cross into a container with another item ID.
        const links = el.querySelectorAll('a[href*="/itm/"]');
        if (distinct === 1 && links.length > 1) best = el;
        break;
      }
      best = el;
      el = el.parentElement;
    }
    if (best) ANCHOR_UNIT_CACHE.set(anchor, best);
    return best;
  }

  // Every link to an item that is not already covered by a known card
  // container becomes a unit of its own.
  function collectGenericUnits(limit) {
    const units = [];
    let anchors;
    try { anchors = document.querySelectorAll('a[href*="/itm/"]'); } catch { return units; }
    for (const a of anchors) {
      if (isOurs(a)) continue;
      if (a.closest(CARD_CONTAINER_SELECTORS)) continue;
      if (a.closest(ITEM_GUARDS)) continue;
      const unit = genericUnitFor(a);
      if (!unit) continue;
      if (units.indexOf(unit) === -1) units.push(unit);
      if (units.length >= limit) break;
    }
    // A listing can have nested units when its image and title links use
    // different URL forms. Keep the outer single-listing unit so it is rendered
    // once, while leaving genuinely separate carousel items untouched.
    return units.filter((unit, index) => !units.some((other, otherIndex) => {
      if (index === otherIndex || other === unit || !other.contains(unit)) return false;
      return distinctItemHrefs(other) <= 1;
    }));
  }

  function collectCardContainers() {
    let all;
    try { all = document.querySelectorAll(CARD_CONTAINER_SELECTORS); } catch { return []; }
    const out = [];
    for (const el of all) {
      // Skip containers nested inside another matched container (avoid double work).
      const parentMatch = el.parentElement && el.parentElement.closest(CARD_CONTAINER_SELECTORS);
      if (!parentMatch) out.push(el);
      if (out.length >= MAX_UNITS) break;
    }
    return out;
  }

  function processCard(container) {
    const cached = UNIT_CACHE.get(container);
    let price = findCardPrice(container);
    if (!price && cached && cached.priceValue && cached.priceEl
        && cached.priceEl.isConnected && container.contains(cached.priceEl)) {
      // The price element is still in place but its text is our replacement;
      // reuse the last known original price instead of re-reading the DOM.
      price = { el: cached.priceEl, value: cached.priceValue, text: '' };
    }
    if (!price) {
      if (cached) { cleanupUnit(container); UNITS.delete(container); }
      return;
    }

    const ship = findShippingIn(container, { generic: true });
    const shipValue = ship && typeof ship.value === 'number' ? ship.value : null;
    const pickup = !!(ship && ship.pickup);
    const shippingUnknown = shipValue === null;
    const currency = detectCurrency([price.text, ship ? ship.raw : '']);

    if (shouldDeferFirstRender(container, shippingUnknown, !!cached)) return;

    const sig = unitSig(price, ship, currency);
    if (cached && cached.sig === sig && cached.priceEl === price.el && recordAlive(cached.rec, container)) return;

    if (cached) cleanupUnit(container);

    const money = (v) => formatMoney(v, currency);
    const { tax, total } = computeTotals(price.value, shipValue);
    const state = { price, shipValue, pickup, shippingUnknown, tax, total, currency };
    const rec = newRecord();
    const tip = breakdownTip(price, money, state);

    const anchor = cardPriceAnchor(price, container);
    renderCardBadge(price, state, money, tip, rec, settings.mode === 'replace', anchor);

    UNIT_CACHE.set(container, { sig, rec, priceEl: price.el, priceValue: price.value });
    UNITS.add(container);
  }

  function runCardsPage() {
    const containers = collectCardContainers();
    const generic = collectGenericUnits(MAX_UNITS);
    const active = new Set(containers.concat(generic));

    // React can replace a tile, or move only its contents, without disconnecting
    // the old container. Remove records for containers that are no longer part
    // of this pass as well as records whose nodes are no longer in the DOM.
    for (const c of Array.from(UNITS)) {
      if (!c.isConnected || !active.has(c)) {
        cleanupUnit(c);
        UNITS.delete(c);
      }
    }

    for (const container of containers) processCard(container);
    for (const unit of generic) processCard(unit);

    for (const c of Array.from(UNITS)) {
      if (!c.isConnected || !active.has(c)) {
        cleanupUnit(c);
        UNITS.delete(c);
      }
    }
    for (const key of Array.from(DEFERS.keys())) {
      if (key !== 'item' && (!key.isConnected || !active.has(key))) DEFERS.delete(key);
    }
  }

  function teardownAll() {
    for (const c of Array.from(UNITS)) {
      cleanupUnit(c);
      UNITS.delete(c);
    }
    if (UI.rec) { undoRecord(UI.rec); UI.rec = null; }
    UI.sig = '';
    UI.priceEl = null;
    UI.priceValue = null;
    DEFERS.clear();
  }

  function run() {
    ensureStyles();
    ensureFloatingGear();
    if (!settings.enabled) {
      teardownAll();
      return;
    }
    runItemPage();
    runCardsPage();
  }

  /* ------------------------------------------------------------------ *
   * 6. Lifecycle
   * ------------------------------------------------------------------ */
  // Trailing debounce with a maximum wait. A plain debounce resets on every
  // mutation, and pages like search results / the home page mutate constantly
  // (lazy images, carousels), which could postpone repairs indefinitely and
  // leave replaced prices invisible. The cap guarantees a run goes through.
  const OBSERVER_DEBOUNCE = 150;
  const OBSERVER_MAX_WAIT = 700;
  let scheduleTimer = null;
  let firstPendingAt = 0;

  function schedule() {
    const now = Date.now();
    if (!firstPendingAt) firstPendingAt = now;
    if (scheduleTimer) clearTimeout(scheduleTimer);
    const elapsed = now - firstPendingAt;
    const wait = elapsed >= OBSERVER_MAX_WAIT ? 0 : Math.min(OBSERVER_DEBOUNCE, OBSERVER_MAX_WAIT - elapsed);
    scheduleTimer = setTimeout(() => {
      scheduleTimer = null;
      firstPendingAt = 0;
      run();
    }, wait);
  }

  // eBay renders prices/shipping asynchronously — re-run whenever the DOM changes.
  try {
    new MutationObserver(schedule).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  } catch { /* ignore */ }

  // A few timed retries for slow-loading modules.
  setTimeout(run, 250);
  setTimeout(run, 1200);
  setTimeout(run, 3000);
  window.addEventListener('load', () => setTimeout(run, 300));

  // Soft URL changes (eBay paginates some views without a full reload).
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      teardownAll();
      run();
    }
  }, 1200);

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

  try {
    const registerMenu = window.GM_registerMenuCommand
      || (window.GM && window.GM.registerMenuCommand);
    if (typeof registerMenu === 'function') {
      registerMenu('\u2699 eBay True Total: settings', openPanel);
      registerMenu('Toggle true total on/off', () => {
        saveSettings({ enabled: !settings.enabled });
        teardownAll();
        run();
      });
    }
  } catch { /* ignore */ }
})();

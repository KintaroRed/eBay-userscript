import { JSDOM } from 'jsdom';
import fs from 'fs';

const SCRIPT = fs.readFileSync(new URL('../ebay-true-total.user.js', import.meta.url), 'utf8');
const SK = 'ebayTrueTotal.settings.v2';
const LEGACY_SK = 'ebayTrueTotal.settings.v1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
function check(label, cond, extra = '') {
  if (cond) { pass++; console.log(`  PASS  ${label}`); }
  else { fail++; console.log(`  FAIL  ${label} ${extra}`); }
}

function boot(html, url, settings = {}) {
  const store = new Map([[SK, settings]]);
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const menu = [];
  w.GM_getValue = (k, d) => (store.has(k) ? store.get(k) : d);
  w.GM_setValue = (k, v) => store.set(k, v);
  w.GM_registerMenuCommand = (name, fn) => menu.push([name, fn]);
  w.eval(SCRIPT);
  return { dom, w, store, menu };
}

const MODERN = (price, ship) => `<!doctype html><html><head><title>Apple iPhone 15 Pro 256GB Titanium | eBay</title></head><body>
<div class="vim x-buybox">
  <div class="vim x-price-primary" data-testid="x-price-primary">
    <span class="ux-textspans ux-textspans--BOLD">${price}</span>
  </div>
  <div class="vim x-bin-price">
    <div class="ux-labels-values ux-labels-values--shipping">
      <div class="ux-labels-values__labels">
        <div class="ux-labels-values__labels-content"><span class="ux-textspans">Shipping:</span></div>
      </div>
      <div class="ux-labels-values__values">
        <div class="ux-labels-values__values-content"><span class="ux-textspans">${ship}</span></div>
      </div>
    </div>
    <div class="ux-labels-values ux-labels-values--returns">
      <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span>Returns:</span></div></div>
      <div class="ux-labels-values__values"><div class="ux-labels-values__values-content"><span>30 days returns. Buyer pays for return shipping.</span></div></div>
    </div>
  </div>
</div>
</body></html>`;

const SRP = `<!doctype html><html><head><title>iphone for sale | eBay</title></head><body>
<ul class="srp-results srp-list clearfix">
  <li class="s-item" data-viewport="1">
    <div class="s-item__info">
      <span class="s-item__price">US $24.99</span>
      <span class="s-item__trending-price">Trending at US $29.99</span>
      <span class="s-item__shipping s-item__logisticsCost">+US $5.99 shipping</span>
    </div>
  </li>
  <li class="s-item">
    <div class="s-item__info">
      <span class="s-item__price">US $12.50</span>
      <span class="s-item__shipping">Free shipping</span>
    </div>
  </li>
  <li class="s-item">
    <div class="s-item__info">
      <span class="s-item__price">US $200.00</span>
      <span class="s-item__dynamic">Shipping not specified</span>
    </div>
  </li>
</ul>
</body></html>`;

const MIXED = `<!doctype html><html><head><title>eBay</title></head><body>
<ul class="srp-results">
  <li class="s-card">
    <div class="s-card__title">iPhone 14 screen</div>
    <span class="s-card__price">$149.99</span>
    <div class="s-card__attribute-row">Free Returns</div>
    <div class="s-card__attribute-row">Free International Shipping</div>
  </li>
  <li class="s-card">
    <span class="foo-price-tag">US $9.99</span>
    <span class="s-item__shipping">+ US $1.00 shipping</span>
  </li>
</ul>
<div class="dne-itemtile">
  <span class="dne-itemtile-price">$49.99</span>
  <span class="dne-itemtile-delivery">Free delivery</span>
</div>
</body></html>`;

// Reproduced from https://www.ebay.com/itm/278300000519 (Oct 2026 layout):
// the shipping row reads "US $5.49 Economy Shipping. See details for shipping".
const REAL_LISTING = `<!doctype html><html><head><title>Fire Emblem Warriors: Three Hopes - Nintendo Switch | eBay</title></head><body>
<div class="x-item-summary">
  <div class="vim x-price-primary" data-testid="x-price-primary"><span class="ux-textspans ux-textspans--BOLD">US $19.99</span></div>
  <div class="x-additional-service">2-year protection plan from Allstate - $2.99</div>
  <div class="ux-labels-values ux-labels-values--shipping" data-testid="ux-labels-values--shipping">
    <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span class="ux-textspans">Shipping:</span></div></div>
    <div class="ux-labels-values__values"><div class="ux-labels-values__values-content">
      <span class="ux-textspans ux-textspans--BOLD">US $5.49</span><span class="ux-textspans">Economy Shipping. See details</span><span class="ux-textspans">for shipping</span>
    </div></div>
  </div>
  <div class="ux-labels-values ux-labels-values--location">
    <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span>Located in:</span></div></div>
    <div class="ux-labels-values__values"><div class="ux-labels-values__values-content"><span>Lake Zurich, Illinois, United States</span></div></div>
  </div>
  <div class="ux-labels-values ux-labels-values--delivery">
    <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span>Delivery:</span></div></div>
    <div class="ux-labels-values__values"><div class="ux-labels-values__values-content"><span>Estimated between Thu, Oct 15 and Mon, Oct 19 to 20011</span></div></div>
  </div>
  <div class="ux-labels-values ux-labels-values--returns">
    <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span>Returns:</span></div></div>
    <div class="ux-labels-values__values"><div class="ux-labels-values__values-content"><span>30 days returns. Buyer pays for return shipping. See details- for more information about returns</span></div></div>
  </div>
</div>
</body></html>`;

const badge = (w) => w.document.getElementById('ebtt-badge');
const badgeText = (w) => badge(w)?.textContent.replace(/\s+/g, ' ').trim() || '';
const cards = (w) => Array.from(w.document.querySelectorAll('.ebtt-card'));
const compacts = cards; // green total boxes, one per listing
const compactTexts = (w) => cards(w).map((c) => c.querySelector('.ebtt-card-total')?.textContent || '');
const cardMathText = (w, i) => cards(w)[i]?.querySelector('.ebtt-card-math')?.textContent || '';

console.log('\n=== 1. item page: $124.99 + $12.55 shipping @ 7.75% (San Diego) ===');
{
  const { w } = boot(MODERN('US $124.99', 'US $12.55'), 'https://www.ebay.com/itm/123456789', { mode: 'badge' });
  await sleep(900);
  const t = badgeText(w);
  check('badge rendered', !!badge(w));
  check('total is $148.20', t.includes('$148.20'), `-> "${t}"`);
  check('tax is $10.66 (7.75% of item + shipping)', t.includes('$10.66 tax (7.75% of item + shipping)'), `-> "${t}"`);
  check('no misleading warning shown', !t.includes('excludes it'));
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  check('re-render does not read its own badge (stays $148.20)', badgeText(w).includes('$148.20'), `-> "${badgeText(w)}"`);
  check('badge sits directly under the price', badge(w).previousElementSibling === w.document.querySelector('[data-testid="x-price-primary"]'));
  check('returns row left untouched', w.document.querySelector('.ux-labels-values--returns').textContent.includes('30 days returns'));
  await sleep(500);
  check('exactly one badge after mutations', w.document.querySelectorAll('#ebtt-badge').length === 1);
  w.close();
}

console.log('\n=== 2. item page: free shipping, $60.00 @ 7.75% ===');
{
  const { w } = boot(MODERN('US $60.00', 'Free shipping'), 'https://www.ebay.com/itm/987654321', { mode: 'badge' });
  await sleep(900);
  const t = badgeText(w);
  check('total is $64.65', t.includes('$64.65'), `-> "${t}"`);
  check('tax on item only ($4.65)', t.includes('$4.65 tax'), `-> "${t}"`);
  w.close();
}

console.log('\n=== 3. item page: shipping genuinely unknown ("See details" and nothing else) ===');
{
  const { w } = boot(MODERN('US $100.00', 'See details'), 'https://www.ebay.com/itm/555555555', { mode: 'badge' });
  await sleep(900);
  const t = badgeText(w);
  check('figure is labeled as a $107.75 subtotal', t.includes('Estimated subtotal') && t.includes('$107.75 subtotal'), `-> "${t}"`);
  check('warns that shipping and its tax are excluded', t.includes('subtotal excludes it') && t.includes('tax on shipping is also excluded'), `-> "${t}"`);
  check('unknown shipping math uses only the item tax base', t.includes('$100.00 item + $7.75 tax (7.75% of item) = $107.75 subtotal') && t.includes('shipping not shown (excluded)'), `-> "${t}"`);
  check('item tooltip excludes unknown shipping and its tax', badge(w).title.includes('shipping and tax on shipping are excluded') && !badge(w).title.includes('= $107.75 subtotal +'), `-> ${badge(w).title}`);
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  const t2 = badgeText(w);
  check('re-render keeps the marked subtotal (no self-read feedback loop)', t2.includes('$107.75 subtotal') && !t2.includes('$100.00 shipping'), `-> "${t2}"`);
  w.close();
}

console.log('\n=== 4. classic item layout ($89.99 + $8.00) ===');
{
  const html = `<!doctype html><html><head><title>eBay item</title></head><body>
  <div class="vi-price">
    <span id="prcIsum" class="notranslate">US $89.99</span>
    <span class="vi-originalPrice">Was US $129.99</span>
  </div>
  <div id="fshippingCost"><b>US $8.00</b> <span>Standard Shipping</span></div>
  </body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/itm/111111111', { mode: 'badge' });
  await sleep(900);
  const t = badgeText(w);
  check('total is $105.58', t.includes('$105.58'), `-> "${t}"`);
  check('base price is the current price, not the was-price', t.includes('$89.99 item'), `-> "${t}"`);
  w.close();
}

console.log('\n=== 5. item page, replace mode (10% tax, free shipping): card takes the price position ===');
{
  const html = `<!doctype html><html><head><title>eBay item</title></head><body>
  <div class="vim x-buybox">
    <div class="x-price-primary" data-testid="x-price-primary">
      <span class="ux-textspans">US $30.00</span>
      <span class="ux-textspans ux-textspans--STRIKETHROUGH">Was US $45.00</span>
    </div>
  </div>
  <div class="ux-labels-values ux-labels-values--shipping">
    <div class="ux-labels-values__labels"><div class="ux-labels-values__labels-content"><span>Shipping:</span></div></div>
    <div class="ux-labels-values__values"><div class="ux-labels-values__values-content"><span>Free shipping</span></div></div>
  </div></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/itm/222222222', { mode: 'replace', taxRate: 10 });
  await sleep(900);
  const priceBlock = w.document.querySelector('[data-testid="x-price-primary"]');
  check('total box appears in replace mode', !!badge(w));
  check('box shows $33.00', badgeText(w).includes('$33.00'), `-> "${badgeText(w)}"`);
  check('original price block hidden', priceBlock.classList.contains('ebtt-hide-price'));
  check('box sits exactly where the price was', badge(w).previousElementSibling === priceBlock);
  check('settings gear still reachable from the box', !!badge(w).querySelector('.ebtt-gear'));
  check('no leftover inline span', !w.document.querySelector('.ebtt-inline'));
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  check('stable after re-render (one box, still $33.00)', w.document.querySelectorAll('#ebtt-badge').length === 1 && badgeText(w).includes('$33.00'), `-> "${badgeText(w)}"`);
  w.close();
}

console.log('\n=== 6. search results: every card gets a total ===');
{
  const { w } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', { mode: 'badge' });
  await sleep(1000);
  const texts = compactTexts(w);
  check('three cards processed', texts.length === 3, `-> ${JSON.stringify(texts)}`);
  check('no item-page badge on search results', !badge(w));
  check('card 1: $24.99 + $5.99 shipping + tax = $33.38', texts[0] === '$33.38', `-> "${texts[0]}"`);
  check('card 1 shows the math under the total', cardMathText(w, 0).includes('$24.99') && cardMathText(w, 0).includes('$5.99 ship'), `-> "${cardMathText(w, 0)}"`);
  check('card 1 used the real price, not "Trending at $29.99"', !texts[0].includes('29.99') && !texts[0].includes('34.60'));
  check('card 2: free shipping, $12.50 -> $13.47', texts[1] === '$13.47', `-> "${texts[1]}"`);
  check('card 3: unknown shipping produces a marked subtotal', texts[2] === '$215.50 subtotal' && cardMathText(w, 2) === '$200.00 + $15.50 tax (item only) = $215.50 subtotal; shipping not shown (excluded)', `-> "${texts[2]}" / "${cardMathText(w, 2)}"`);
  check('card 3 tooltip excludes unknown shipping and its tax', cards(w)[2].title.includes('shipping and tax on shipping are excluded') && !cards(w)[2].title.includes('= $215.50 subtotal +'), `-> ${cards(w)[2].title}`);
  check('compact total sits right after the price', compacts(w)[0].previousElementSibling === w.document.querySelectorAll('.s-item__price')[0]);
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(700);
  check('no duplicate badges after DOM mutation', compacts(w).length === 3, `-> ${compacts(w).length}`);
  w.close();
}

console.log('\n=== 7. new s-card layout, generic price class, home tile ===');
{
  const { w } = boot(MIXED, 'https://www.ebay.com/', { mode: 'badge' });
  await sleep(1000);
  const texts = compactTexts(w);
  check('three tiles processed', texts.length === 3, `-> ${JSON.stringify(texts)}`);
  check('"Free Returns" not mistaken for free shipping; real row used', texts[0] === '$161.61', `-> "${texts[0]}"`);
  check('generic "...price..." class found ($9.99 + $1.00 + tax)', texts[1] === '$11.84', `-> "${texts[1]}"`);
  check('home-page deal tile: $49.99 free delivery -> $53.86', texts[2] === '$53.86', `-> "${texts[2]}"`);
  w.close();
}

console.log('\n=== 8. item page with a "similar items" card: both layers work, no cross-talk ===');
{
  const html = MODERN('US $124.99', 'US $12.55').replace('</body>', `
  <div class="srp-results">
    <li class="s-item">
      <span class="s-item__price">US $10.00</span>
      <span class="s-item__shipping">Free shipping</span>
    </li>
  </div></body>`);
  const { w } = boot(html, 'https://www.ebay.com/itm/777777777', { mode: 'badge' });
  await sleep(1000);
  check('item-page card uses the listing\'s own $12.55 shipping', badgeText(w).includes('$148.20'), `-> "${badgeText(w)}"`);
  check('similar-items card also totalled', compactTexts(w)[0] === '$10.78', `-> "${compactTexts(w)[0]}"`);
  check('exactly one item badge and one card total', w.document.querySelectorAll('#ebtt-badge').length === 1 && compacts(w).length === 1);
  w.close();
}

console.log('\n=== 9. replace mode on search results ===');
{
  const { w } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', { mode: 'replace', taxRate: 10 });
  await sleep(1000);
  check('every card gets a green total box', cards(w).length === 3, `-> ${cards(w).length}`);
  check('card 1 price replaced with $34.08', compactTexts(w)[0] === '$34.08', `-> ${JSON.stringify(compactTexts(w))}`);
  check('original price hidden via guarded class', w.document.querySelectorAll('.s-item__price')[0].classList.contains('ebtt-hide-price'));
  check('hide guard active while box present', w.document.querySelectorAll('.s-item__price')[0].matches('.ebtt-hide-price:has(+ .ebtt-card)'));
  w.close();
}

console.log('\n=== 10. settings: rate change recalculates every card live ===');
{
  const { w, store, menu } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', { mode: 'badge' });
  await sleep(1000);
  check('menu command registered', menu.length === 2, `-> ${menu.length}`);
  menu[0][1]();
  const panel = w.document.getElementById('ebtt-panel');
  check('panel opens', panel?.classList.contains('ebtt-open'));
  const rate = panel.querySelector('[data-role="rate"]');
  rate.value = '0';
  rate.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  check('rate saved to storage', store.get(SK).taxRate === 0, `-> ${store.get(SK).taxRate}`);
  check('card totals recalculated without tax', compactTexts(w)[0] === '$30.98', `-> "${compactTexts(w)[0]}"`);
  check('no tax line in the math at 0%', !cardMathText(w, 0).includes('tax'), `-> "${cardMathText(w, 0)}"`);
  w.close();
}

console.log('\n=== 11. master switch off clears everything ===');
{
  const { w, menu } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', { mode: 'badge' });
  await sleep(1000);
  check('badges present before toggle', compacts(w).length === 3);
  menu[1][1]();
  await sleep(600);
  check('all badges removed when disabled', compacts(w).length === 0 && !badge(w));
  w.close();
}

console.log('\n=== 12. no userscript-manager APIs (localStorage fallback) ===');
{
  const dom = new JSDOM(SRP, { url: 'https://www.ebay.com/sch/i.html?_nkw=iphone', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.localStorage.setItem(SK, JSON.stringify({ taxRate: 5, mode: 'badge' }));
  w.eval(SCRIPT);
  await sleep(1000);
  check('works without GM_* shims', compactTexts(w)[0] === '$32.53', `-> "${compactTexts(w)[0]}"`);
  w.close();
}

console.log('\n=== 13. REAL listing layout (ebay.com/itm/278300000519): "US $5.49 Economy Shipping. See details" ===');
{
  const { w } = boot(REAL_LISTING, 'https://www.ebay.com/itm/278300000519', { mode: 'badge' });
  await sleep(1000);
  const t = badgeText(w);
  check('shipping $5.49 is detected (was "not shown" in 0.0.2)', t.includes('$5.49 shipping'), `-> "${t}"`);
  check('total is $27.45', t.includes('$27.45'), `-> "${t}"`);
  check('tax is $1.97 on item + shipping', t.includes('$1.97 tax'), `-> "${t}"`);
  check('no false "excludes shipping" warning', !t.includes('excludes it'), `-> "${t}"`);
  check('protection-plan $2.99 not used as shipping', !t.includes('$2.99 shipping'), `-> "${t}"`);
  check('delivery ZIP "20011" not treated as money', !t.includes('$20011') && !t.includes('$20,011'), `-> "${t}"`);
  await sleep(700);
  check('still $27.45 after re-render', badgeText(w).includes('$27.45'), `-> "${badgeText(w)}"`);
  w.close();
}

console.log('\n=== 14. promo "free shipping on orders over $150" must not fake a cost ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item">
    <span class="s-item__price">US $80.00</span>
    <span class="s-item__shipping">Free shipping on orders over $150</span>
  </li></ul></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', { mode: 'badge' });
  await sleep(900);
  const txt = compactTexts(w)[0];
  const math = cardMathText(w, 0);
  check('promo not read as free shipping', !math.includes('free ship'), `-> "${math}"`);
  check('subtotal is $86.20 with shipping marked not shown (no fake $150 charge)', txt === '$86.20 subtotal', `-> "${txt}"`);
  check('falls back to "shipping not shown"', math === '$80.00 + $6.20 tax (item only) = $86.20 subtotal; shipping not shown (excluded)', `-> "${math}"`);
  w.close();
}

console.log('\n=== 15. switching modes live in the panel (old bug: setting not sticking, box not moving) ===');
{
  const { w, store, menu } = boot(MODERN('US $19.99', 'US $5.49'), 'https://www.ebay.com/itm/278300000519', { mode: 'badge' });
  await sleep(900);
  const priceBlock = () => w.document.querySelector('[data-testid="x-price-primary"]');
  check('starts in badge mode with price visible', !!badge(w) && !priceBlock().classList.contains('ebtt-hide-price'));

  menu[0][1]();
  const panel = w.document.getElementById('ebtt-panel');
  const modeSel = panel.querySelector('[data-role="mode"]');
  modeSel.value = 'replace';
  modeSel.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(900);

  check('mode saved to storage', store.get(SK).mode === 'replace', `-> ${store.get(SK).mode}`);
  check('exactly ONE box after switching (stale box removed)', w.document.querySelectorAll('#ebtt-badge').length === 1, `-> ${w.document.querySelectorAll('#ebtt-badge').length}`);
  check('box moved into the price position', badge(w).previousElementSibling === priceBlock());
  check('price block now hidden', priceBlock().classList.contains('ebtt-hide-price'));
  check('total still correct ($27.45)', badgeText(w).includes('$27.45'), `-> "${badgeText(w)}"`);

  modeSel.value = 'badge';
  modeSel.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(900);

  check('mode saved back to badge', store.get(SK).mode === 'badge', `-> ${store.get(SK).mode}`);
  check('price block visible again', !priceBlock().classList.contains('ebtt-hide-price'));
  check('exactly one box, no orphans', w.document.querySelectorAll('#ebtt-badge').length === 1);
  check('no orphaned hide classes left behind', w.document.querySelectorAll('.ebtt-hide-price').length === 0, `-> ${w.document.querySelectorAll('.ebtt-hide-price').length}`);
  check('total still $27.45 after round trip', badgeText(w).includes('$27.45'), `-> "${badgeText(w)}"`);
  w.close();
}

console.log('\n=== 16. replace mode on cards: green box, price hidden, no self-read growth ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item">
    <span class="s-item__price">24.99</span>
    <span class="s-item__shipping">+ $5.00 shipping</span>
  </li></ul></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', {});
  await sleep(1200);
  const first = compactTexts(w)[0];
  check('symbol-less price totalled once ($32.31)', first === '$32.31', `-> "${first}"`);
  check('price hidden behind the guarded class', w.document.querySelector('.s-item__price').classList.contains('ebtt-hide-price'));
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  check('no second box', cards(w).length === 1, `-> ${cards(w).length}`);
  check('value did not grow across re-renders', compactTexts(w)[0] === '$32.31', `-> "${compactTexts(w)[0]}"`);
  w.close();
}

console.log('\n=== 17. panel re-syncs when reopened after an external change ===');
{
  const { w, menu } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', { mode: 'badge' });
  await sleep(1000);
  menu[0][1]();
  const panel = w.document.getElementById('ebtt-panel');
  check('enabled checkbox checked initially', panel.querySelector('[data-role="enabled"]').checked === true);
  panel.querySelector('.ebtt-p-x').click();
  menu[1][1](); // toggle enabled off via menu command
  await sleep(500);
  menu[0][1](); // reopen panel
  check('reopened panel shows the external change', panel.querySelector('[data-role="enabled"]').checked === false);
  w.close();
}

console.log('\n=== 18. new default display mode is REPLACE ===');
{
  const { w } = boot(MODERN('US $20.00', 'US $5.00'), 'https://www.ebay.com/itm/400000001', {});
  await sleep(900);
  check('item page: card rendered', !!badge(w));
  check('item page: price block hidden by default', w.document.querySelector('[data-testid="x-price-primary"]').classList.contains('ebtt-hide-price'));
  const priceEl = w.document.querySelector('[data-testid="x-price-primary"]');
  const guardMatches = () => { try { return priceEl.matches('.ebtt-hide-price:has(+ #ebtt-badge)'); } catch { return 'unsupported'; } };
  check('item page: card sits in the price position', badge(w).previousElementSibling === priceEl);
  check('item page: hide guard matches the price block', guardMatches() === true, `-> ${guardMatches()}`);
  check('item page: total is $26.94', badgeText(w).includes('$26.94'), `-> "${badgeText(w)}"`);

  // If the card is ever removed, the guard must release so the price is not
  // left invisible -- then the repair pass must bring the card back.
  badge(w).remove();
  check('item page: guard releases immediately when card is removed', guardMatches() === false, `-> ${guardMatches()}`);
  await sleep(1100);
  check('item page: card self-heals after removal', !!badge(w) && badgeText(w).includes('$26.94'), `-> "${badgeText(w)}"`);
  check('item page: guard re-armed after self-heal', guardMatches() === true, `-> ${guardMatches()}`);
  w.close();
}
{
  const { w } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=iphone', {});
  await sleep(1000);
  check('search results: a green box per card', cards(w).length === 3, `-> ${cards(w).length}`);
  check('search results: no item-page card', !badge(w));
  check('search results: every price hidden behind its box', w.document.querySelectorAll('.s-item__price.ebtt-hide-price').length === 3, `-> ${w.document.querySelectorAll('.s-item__price.ebtt-hide-price').length}`);
  check('search results: card 1 replaced with $33.38', compactTexts(w)[0] === '$33.38', `-> "${compactTexts(w)[0]}"`);
  check('search results: card 2 replaced with $13.47', compactTexts(w)[1] === '$13.47', `-> "${compactTexts(w)[1]}"`);
  w.close();
}

console.log('\n=== 19. settings persist across page loads (Tampermonkey legacy GM API) ===');
{
  const gmStore = new Map();
  const bootPersist = () => {
    const dom = new JSDOM(SRP, { url: 'https://www.ebay.com/sch/i.html?_nkw=iphone', runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    const menu = [];
    w.GM_getValue = (k, d) => (gmStore.has(k) ? gmStore.get(k) : d);
    w.GM_setValue = (k, v) => { gmStore.set(k, JSON.parse(JSON.stringify(v))); };
    w.GM_registerMenuCommand = (n, f) => menu.push([n, f]);
    w.eval(SCRIPT);
    return { w, menu };
  };

  const first = bootPersist();
  await sleep(1000);
  first.menu[0][1]();
  const panel = first.w.document.getElementById('ebtt-panel');
  const rate = panel.querySelector('[data-role="rate"]');
  rate.value = '9.5';
  rate.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  const modeSel = panel.querySelector('[data-role="mode"]');
  modeSel.value = 'badge';
  modeSel.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  const scaleSel = panel.querySelector('[data-role="scale"]');
  scaleSel.value = '150';
  scaleSel.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  const themeSel = panel.querySelector('[data-role="theme"]');
  themeSel.value = 'purple';
  themeSel.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  const gradientInput = panel.querySelector('[data-role="gradient"]');
  gradientInput.checked = true;
  gradientInput.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  const fontSel = panel.querySelector('[data-role="font"]');
  fontSel.value = 'mono';
  fontSel.dispatchEvent(new first.w.Event('change', { bubbles: true }));
  await sleep(900);
  check('written to GM storage', gmStore.get(SK)?.taxRate === 9.5 && gmStore.get(SK)?.mode === 'badge' && gmStore.get(SK)?.textScale === 1.5 && gmStore.get(SK)?.themeColor === 'purple' && gmStore.get(SK)?.gradient === true && gmStore.get(SK)?.fontFamily === 'mono', `-> ${JSON.stringify(gmStore.get(SK))}`);
  check('also mirrored to localStorage', !!first.w.localStorage.getItem(SK));
  check('save confirmation flashed in panel', panel.querySelector('.ebtt-p-autosave').textContent.includes('saved'), `-> "${panel.querySelector('.ebtt-p-autosave').textContent}"`);
  first.w.close();

  const second = bootPersist();
  await sleep(1000);
  second.menu[0][1]();
  const p2 = second.w.document.getElementById('ebtt-panel');
  check('rate persisted across page load', p2.querySelector('[data-role="rate"]').value === '9.5', `-> ${p2.querySelector('[data-role="rate"]').value}`);
  check('mode persisted across page load', p2.querySelector('[data-role="mode"]').value === 'badge', `-> ${p2.querySelector('[data-role="mode"]').value}`);
  check('text size persisted and applied across page load', p2.querySelector('[data-role="scale"]').value === '150' && second.w.document.querySelector('.ebtt-card')?.style.getPropertyValue('--ebtt-card-total-size') === '19.5px');
  check('theme choices persisted across page load', p2.querySelector('[data-role="theme"]').value === 'purple' && p2.querySelector('[data-role="gradient"]').checked && p2.querySelector('[data-role="font"]').value === 'mono');
  check('persisted theme applied to cards', second.w.document.querySelector('.ebtt-card')?.style.getPropertyValue('--ebtt-accent') === '#6d28d9' && second.w.document.querySelector('.ebtt-card')?.style.getPropertyValue('--ebtt-background').includes('linear-gradient') && second.w.document.querySelector('.ebtt-card')?.style.getPropertyValue('--ebtt-font').includes('Courier New'));
  check('persisted mode applied to the page', compacts(second.w).length === 3, `-> ${compacts(second.w).length}`);
  const pill = second.w.document.querySelector('.ebtt-card');
  check('persisted rate applied ($2.94 tax == 9.5% of $30.98, not 7.75%)', (pill?.title || '').includes('$2.94 tax'), `-> "${pill?.title}"`);
  second.w.close();
}

console.log('\n=== 20. promise-based GM.* API only (no sync variant on window) ===');
{
  const gmStore = new Map();
  let localMirror = null;
  const bootPromise = () => {
    const dom = new JSDOM(MODERN('US $20.00', 'US $5.00'), { url: 'https://www.ebay.com/itm/500000001', runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    const menu = [];
    w.GM = {
      getValue: (k, d) => Promise.resolve(gmStore.has(k) ? gmStore.get(k) : d),
      setValue: (k, v) => { gmStore.set(k, JSON.parse(JSON.stringify(v))); return Promise.resolve(); },
      registerMenuCommand: (n, f) => menu.push([n, f]),
    };
    if (localMirror) w.localStorage.setItem(SK, localMirror);
    w.eval(SCRIPT);
    return { w, menu };
  };

  const a = bootPromise();
  await sleep(1000);
  check('renders immediately with defaults before async resolves', !!badge(a.w) && badgeText(a.w).includes('$26.94'), `-> "${badgeText(a.w)}"`);
  a.menu[0][1]();
  const panel = a.w.document.getElementById('ebtt-panel');
  const rate = panel.querySelector('[data-role="rate"]');
  rate.value = '6';
  rate.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  await sleep(900);
  check('written through promise-based setValue', gmStore.get(SK)?.taxRate === 6, `-> ${JSON.stringify(gmStore.get(SK))}`);
  check('mirrored to localStorage', !!a.w.localStorage.getItem(SK));
  check('recalculated with 6% ($26.50)', badgeText(a.w).includes('$26.50'), `-> "${badgeText(a.w)}"`);
  localMirror = a.w.localStorage.getItem(SK);
  a.w.close();

  const b = bootPromise();
  await sleep(1200);
  check('persisted across page load (sync mirror)', badgeText(b.w).includes('$26.50'), `-> "${badgeText(b.w)}"`);
  b.menu[0][1]();
  check('panel shows the persisted rate', b.w.document.getElementById('ebtt-panel').querySelector('[data-role="rate"]').value === '6');
  b.w.close();
}

console.log('\n=== 21. one-time migration from the old v1 key (keeps rate, switches mode to new default) ===');
{
  const gmStore = new Map([[LEGACY_SK, { taxRate: 9, mode: 'badge', showBreakdown: true }]]);
  const dom = new JSDOM(MODERN('US $20.00', 'US $5.00'), { url: 'https://www.ebay.com/itm/600000001', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.GM_getValue = (k, d) => (gmStore.has(k) ? gmStore.get(k) : d);
  w.GM_setValue = (k, v) => { gmStore.set(k, JSON.parse(JSON.stringify(v))); };
  w.GM_registerMenuCommand = () => {};
  w.eval(SCRIPT);
  await sleep(1000);
  check('old tax rate carried over (9%)', badgeText(w).includes('9%'), `-> "${badgeText(w)}"`);
  check('total uses the old rate ($27.25)', badgeText(w).includes('$27.25'), `-> "${badgeText(w)}"`);
  check('mode reset to the new default (price hidden)', w.document.querySelector('[data-testid="x-price-primary"]').classList.contains('ebtt-hide-price'));
  check('migrated settings written under the v2 key', !!gmStore.get(SK), `-> keys: ${JSON.stringify(Array.from(gmStore.keys()))}`);
  w.close();
}

console.log('\n=== 22. eBay re-render simulation: price can never vanish (the SRP symptom) ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item">
    <span class="s-item__price"><span class="ux-textspans">US $24.99</span></span>
    <span class="s-item__shipping">+US $5.99 shipping</span>
  </li></ul></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', {});
  await sleep(1200);
  const priceEl = w.document.querySelector('.s-item__price');
  const ourBox = priceEl.nextElementSibling;
  check('rendered with a green box after the price', ourBox?.classList.contains('ebtt-card') && ourBox.textContent.includes('$33.38'), `-> "${ourBox?.textContent}"`);

  // CSS guard must be active only while our box exists.
  const guardedBefore = (() => { try { return priceEl.matches('.ebtt-hide-price:has(+ .ebtt-card)'); } catch { return 'unsupported'; } })();
  check('guard matches while box present (original hidden)', guardedBefore === true, `-> ${guardedBefore}`);

  // eBay re-renders the tile and drops our box, leaving the class behind.
  ourBox.remove();
  const guardedAfter = (() => { try { return priceEl.matches('.ebtt-hide-price:has(+ .ebtt-card)'); } catch { return 'unsupported'; } })();
  check('guard stops matching once box is gone (original auto-reappears)', guardedAfter === false, `-> ${guardedAfter}`);
  check('original price text still in the DOM, readable', priceEl.textContent.includes('24.99'), `-> "${priceEl.textContent}"`);

  // Our repair pass must restore a single, correct box.
  await sleep(1200);
  check('exactly one box after repair', cards(w).length === 1, `-> ${cards(w).length}`);
  check('repaired value is $33.38', compactTexts(w)[0] === '$33.38', `-> "${compactTexts(w)[0]}"`);
  w.close();
}

console.log('\n=== 23. full card re-render (React replaces the price element) recovers cleanly ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item" id="card">
    <span class="s-item__price">US $24.99</span>
    <span class="s-item__shipping">+US $5.99 shipping</span>
  </li></ul></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', {});
  await sleep(1200);
  check('initial render $33.38', compactTexts(w)[0] === '$33.38');

  // React-style: wipe the card's children and re-create the original markup.
  const card = w.document.getElementById('card');
  card.innerHTML = '<span class="s-item__price">US $24.99</span><span class="s-item__shipping">+US $5.99 shipping</span>';
  await sleep(1200);
  check('recovered after full re-render', cards(w).length === 1, `-> ${cards(w).length}`);
  check('value unchanged (no inflation from re-reading our own total)', compactTexts(w)[0] === '$33.38', `-> "${compactTexts(w)[0]}"`);
  const priceEl = w.document.querySelector('.s-item__price');
  check('exactly one guard class on the new element', w.document.querySelectorAll('.ebtt-hide-price').length === 1);
  check('box sits right after the new price element', priceEl.nextElementSibling?.classList.contains('ebtt-card'));
  w.close();
}

console.log('\n=== 24. no double render when shipping loads after the price (the flashing symptom) ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item" id="card">
    <span class="s-item__price">US $24.99</span>
    <span class="s-item__dyn">Loading delivery...</span>
  </li></ul></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', {});
  const seen = [];
  const watch = setInterval(() => {
    const t = w.document.querySelector('.ebtt-card-total')?.textContent;
    if (t && seen[seen.length - 1] !== t) seen.push(t);
  }, 60);

  // Shipping row arrives a beat later, as eBay does it.
  await sleep(250);
  check('nothing rendered while shipping was still unknown', seen.length === 0, `-> ${JSON.stringify(seen)}`);
  w.document.querySelector('.s-item__dyn').outerHTML = '<span class="s-item__shipping">+US $5.99 shipping</span>';
  await sleep(1800);
  clearInterval(watch);
  check('exactly one value was ever shown', seen.length === 1, `-> ${JSON.stringify(seen)}`);
  check('that value includes shipping', seen[0] === '$33.38', `-> ${JSON.stringify(seen)}`);
  w.close();
}

console.log('\n=== 25. continuous page mutations cannot starve the repair (max-wait scheduler) ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-item" id="card">
    <span class="s-item__price">US $24.99</span>
    <span class="s-item__shipping">+US $5.99 shipping</span>
  </li></ul>
  <div id="noise"></div></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=x', {});
  await sleep(1200);
  const span = w.document.querySelector('.ebtt-card');
  check('initial render present', span?.textContent.includes('$33.38'), `-> "${span?.textContent}"`);

  // Simulate a busy page: mutate every 40ms, and wipe our box once.
  span.remove();
  const noise = w.document.getElementById('noise');
  const churn = setInterval(() => {
    const d = w.document.createElement('i');
    d.textContent = 'x';
    noise.appendChild(d);
  }, 40);
  await sleep(1500);
  clearInterval(churn);
  check('repair went through despite constant mutations', cards(w).length === 1, `-> ${cards(w).length}`);
  check('still exactly one, correct value', compactTexts(w)[0] === '$33.38', `-> "${compactTexts(w)[0]}"`);
  w.close();
}

console.log('\n=== 26. HOME PAGE: unknown class names found generically, carousel tiles not merged ===');
{
  // Deliberately none of the known card classes, and no "price" in the class
  // names, to prove the anchor + money-text detection works on any layout.
  const html = `<!doctype html><html><head><title>eBay - Electronics, Cars, Fashion, Collectibles</title></head><body>
  <div class="b-tile">
    <a href="/itm/111111111">Dell XPS 13 laptop</a>
    <div class="b-tile-amt">$519.99</div>
    <div class="b-tile-ship">+$12.99 shipping</div>
    <span class="b-tile-dyn">Trending at US $559.00</span>
  </div>
  <ul class="carousel">
    <li class="car-slide"><a href="/itm/222222222"><span class="car-title">Widget</span><span class="car-amt">US $12.34</span><span class="car-ship">Free shipping</span></a></li>
    <li class="car-slide"><a href="/itm/333333333"><span class="car-title">Gizmo</span><span class="car-amt">$8.99</span><span class="car-ship">Free shipping</span></a></li>
  </ul>
  <div class="b-tile">
    <a href="/itm/444444444">No price here tile</a>
    <div class="b-tile-amt">See options</div>
  </div>
  </body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/', {});
  await sleep(1400);
  const totals = compactTexts(w);
  check('tiles with unknown classes are detected', cards(w).length === 3, `-> ${cards(w).length}: ${JSON.stringify(totals)}`);
  check('tile 1 total $574.29 (519.99 + 12.99 + tax)', totals[0] === '$574.29', `-> "${totals[0]}"`);
  check('tile 1 ignored the "Trending at" price', cardMathText(w, 0).includes('$519.99') && !cardMathText(w, 0).includes('559'), `-> "${cardMathText(w, 0)}"`);
  check('carousel item A: $12.34 free ship -> $13.30', totals[1] === '$13.30', `-> "${totals[1]}"`);
  check('carousel item B: $8.99 free ship -> $9.69', totals[2] === '$9.69', `-> "${totals[2]}"`);
  check('carousel items were not merged into one unit', totals[1] !== totals[2]);
  check('price-only tile with no price is skipped', !totals.includes('$0.00'));
  check('replace mode hid the detected prices', w.document.querySelectorAll('.ebtt-hide-price').length === 3, `-> ${w.document.querySelectorAll('.ebtt-hide-price').length}`);
  const box = w.document.querySelector('.ebtt-card');
  check('box shows green total + math', !!box.querySelector('.ebtt-card-total') && !!box.querySelector('.ebtt-card-math'));
  check('tooltip explains the breakdown', (box.title || '').includes('shipping'), `-> "${box.title}"`);
  w.close();
}

console.log('\n=== 27. nested similar-item prices, constrained cards, and adjustable text size ===');
{
  const html = `<!doctype html><html><head><title>x | eBay</title></head><body>
  <ul class="srp-results"><li class="s-card">
    <div data-testid="x-price-primary">
      <span class="ux-textspans ux-textspans--BOLD">US $20.00</span>
      <span class="ux-textspans ux-textspans--STRIKETHROUGH">Was US $25.00</span>
    </div>
    <span class="s-item__shipping">+ US $5.00 shipping</span>
  </li></ul></body></html>`;
  const { w, store } = boot(html, 'https://www.ebay.com/sch/i.html?_nkw=nested', {});
  await sleep(1200);
  const priceBlock = w.document.querySelector('[data-testid="x-price-primary"]');
  const box = cards(w)[0];
  check('nested listing keeps the correct $26.94 total', cards(w).length === 1 && compactTexts(w)[0] === '$26.94', `-> ${JSON.stringify(compactTexts(w))}`);
  check('whole nested price container is hidden', priceBlock.classList.contains('ebtt-hide-price'));
  check('box is inserted after the whole price container', box.previousElementSibling === priceBlock);
  check('self-healing guard still matches the container', priceBlock.matches('.ebtt-hide-price:has(+ .ebtt-card)'));
  const styleText = w.document.getElementById('ebtt-style').textContent;
  check('card width is constrained to its listing', /width:\s*fit-content/.test(styleText) && /max-width:\s*100%/.test(styleText));
  check('card text wraps instead of forcing nowrap', styleText.includes('white-space: normal') && !styleText.includes('white-space: nowrap'));
  check('default listing text is roughly doubled', box.style.getPropertyValue('--ebtt-card-total-size') === '26px' && box.style.getPropertyValue('--ebtt-card-math-size') === '21px');
  const gear = w.document.getElementById('ebtt-floating-gear');
  check('floating settings gear is available on listing pages', !!gear);
  gear.click();
  const panel = w.document.getElementById('ebtt-panel');
  const scale = panel.querySelector('[data-role="scale"]');
  check('floating gear opens the panel at the 200% default', panel.classList.contains('ebtt-open') && scale.value === '200');
  scale.value = '150';
  scale.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(900);
  check('text size saves to settings storage', store.get(SK).textScale === 1.5, `-> ${store.get(SK).textScale}`);
  check('text size redraws the listing at 150%', cards(w)[0].style.getPropertyValue('--ebtt-card-total-size') === '19.5px');
  check('redraw keeps the total accurate', compactTexts(w)[0] === '$26.94', `-> ${compactTexts(w)[0]}`);
  w.close();
}

console.log('\n=== 28. themes: colors, gradients, fonts, reset, and item cards ===');
{
  const { w, store } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=themes', {});
  await sleep(1000);
  const initial = cards(w)[0];
  check('default theme is green, solid, and system', initial.style.getPropertyValue('--ebtt-accent') === '#0b7a3c' && initial.style.getPropertyValue('--ebtt-background') === '#e8f7ee' && initial.style.getPropertyValue('--ebtt-font').includes('Market Sans'));
  w.document.getElementById('ebtt-floating-gear').click();
  const panel = w.document.getElementById('ebtt-panel');
  const theme = panel.querySelector('[data-role="theme"]');
  const gradient = panel.querySelector('[data-role="gradient"]');
  const font = panel.querySelector('[data-role="font"]');
  check('theme controls are available', !!theme && !!gradient && !!font);
  theme.value = 'blue';
  theme.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  check('blue color saves and applies', store.get(SK).themeColor === 'blue' && cards(w)[0].style.getPropertyValue('--ebtt-accent') === '#1d4ed8');
  gradient.checked = true;
  gradient.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  check('gradient saves and applies', store.get(SK).gradient === true && cards(w)[0].style.getPropertyValue('--ebtt-background').includes('linear-gradient'));
  font.value = 'serif';
  font.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  check('font saves and applies', store.get(SK).fontFamily === 'serif' && cards(w)[0].style.getPropertyValue('--ebtt-font').includes('Georgia'));
  check('theme changes do not alter totals', compactTexts(w)[0] === '$33.38', `-> ${compactTexts(w)[0]}`);
  panel.querySelector('[data-role="reset"]').click();
  await sleep(800);
  check('reset restores the default theme', store.get(SK).themeColor === 'green' && store.get(SK).gradient === false && store.get(SK).fontFamily === 'system' && cards(w)[0].style.getPropertyValue('--ebtt-accent') === '#0b7a3c');
  w.close();
}
{
  const { w } = boot(MODERN('US $20.00', 'US $5.00'), 'https://www.ebay.com/itm/909090909', { themeColor: 'purple', gradient: true, fontFamily: 'mono' });
  await sleep(1000);
  const itemBadge = badge(w);
  check('item card uses the selected color and gradient', itemBadge.style.getPropertyValue('--ebtt-item-accent') === '#6d28d9' && itemBadge.style.getPropertyValue('--ebtt-item-background').includes('linear-gradient'));
  check('item card uses the selected font', itemBadge.style.getPropertyValue('--ebtt-font').includes('Courier New'));
  check('item total remains accurate with a theme', badgeText(w).includes('$26.94'), `-> ${badgeText(w)}`);
  w.close();
}

console.log('\n=== 29. duplicate item links and URL variants produce one card per tile ===');
{
  const title = 'Sponsored bag with a long product title '.repeat(4);
  const tile = (id, price) => `<div class="tile" data-id="${id}">
    <a href="/itm/${id}?var=1"><span class="title">${title}</span><span class="amount">$${price}.00</span><span class="ship">Free delivery</span></a>
    <a href="https://www.ebay.com/itm/${id}/m.html?var=1"><span class="title">${title}</span><span class="amount">$${price}.00</span><span class="ship">Free delivery</span></a>
  </div>`;
  const html = `<!doctype html><html><body><div class="sponsored">${tile('111', 50)}${tile('222', 25)}</div></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/', {});
  await sleep(1400);
  const tiles = Array.from(w.document.querySelectorAll('.tile'));
  check('two physical listings produce two cards', cards(w).length === 2, `-> ${cards(w).length}`);
  check('each physical tile contains exactly one card', tiles.every((tileEl) => tileEl.querySelectorAll('.ebtt-card').length === 1));
  check('canonical and mobile URLs do not duplicate totals', compactTexts(w).join('|') === '$53.88|$26.94', `-> ${JSON.stringify(compactTexts(w))}`);
  check('duplicate links retain the correct math', cardMathText(w, 0).includes('$50.00') && cardMathText(w, 1).includes('$25.00'));
  w.document.body.appendChild(w.document.createElement('div'));
  await sleep(800);
  check('DOM mutations do not recreate duplicate cards', cards(w).length === 2 && tiles.every((tileEl) => tileEl.querySelectorAll('.ebtt-card').length === 1));
  check('totals stay accurate after re-render', compactTexts(w).join('|') === '$53.88|$26.94', `-> ${JSON.stringify(compactTexts(w))}`);
  w.close();

  const repeatedTile = (id, price) => `<div class="tile" data-id="${id}"><a href="/itm/111?var=1"><span class="title">Offer ${id}</span><span class="amount">$${price}.00</span><span class="ship">Free delivery</span></a></div>`;
  const repeated = boot(`<!doctype html><html><body><div class="sponsored">${repeatedTile('a', 50)}${repeatedTile('b', 25)}</div></body></html>`, 'https://www.ebay.com/', {});
  await sleep(1200);
  check('separate physical tiles stay separate even with a repeated item ID', cards(repeated.w).length === 2 && Array.from(repeated.w.document.querySelectorAll('.tile')).every((tileEl) => tileEl.querySelectorAll('.ebtt-card').length === 1), `-> ${cards(repeated.w).length}`);
  check('repeated item ID does not merge different physical totals', compactTexts(repeated.w).join('|') === '$53.88|$26.94', `-> ${JSON.stringify(compactTexts(repeated.w))}`);
  repeated.w.close();
}

console.log('\n=== 30. React tile replacement, container moves, and orphan cleanup ===');
{
  const tile = (id, price) => `<div class="tile" data-id="${id}">
    <a href="/itm/${id}?var=1"><span class="title">Bag ${id}</span><span class="amount">$${price}.00</span><span class="ship">Free delivery</span></a>
    <a href="/itm/${id}/m.html?var=1"><span class="title">Bag ${id}</span><span class="amount">$${price}.00</span><span class="ship">Free delivery</span></a>
  </div>`;
  const html = `<!doctype html><html><body><div class="sponsored">${tile('111', 50)}${tile('222', 25)}</div></body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/', {});
  await sleep(1400);
  const oldTile = w.document.querySelector('[data-id="111"]');
  const oldCard = oldTile.querySelector('.ebtt-card');
  oldTile.outerHTML = tile('111', 50);
  const replacement = w.document.querySelector('[data-id="111"]');
  await sleep(1400);
  check('replacing a React tile leaves one card in the new tile', replacement.querySelectorAll('.ebtt-card').length === 1);
  check('replacing a tile does not leave an extra document card', cards(w).length === 2, `-> ${cards(w).length}`);
  check('the old tile card is gone', !oldCard.isConnected);
  check('replacement total remains correct', compactTexts(w).includes('$53.88'), `-> ${JSON.stringify(compactTexts(w))}`);

  const sponsored = w.document.querySelector('.sponsored');
  sponsored.appendChild(replacement);
  await sleep(900);
  check('moving a container does not duplicate its card', cards(w).length === 2 && replacement.querySelectorAll('.ebtt-card').length === 1);

  const movedCard = replacement.querySelector('.ebtt-card');
  w.document.body.appendChild(movedCard);
  await sleep(1200);
  check('a card moved outside its container is repaired in place', cards(w).length === 2 && replacement.querySelectorAll('.ebtt-card').length === 1, `-> ${cards(w).length}`);
  const price = replacement.querySelector('.amount');
  check('self-healing price guard is restored after repair', price.classList.contains('ebtt-hide-price') && price.matches('.ebtt-hide-price:has(+ .ebtt-card)'));
  check('repair does not change the estimated total', compactTexts(w).includes('$53.88'), `-> ${JSON.stringify(compactTexts(w))}`);
  w.close();
}

console.log('\n=== 31. red/black and custom themes persist without changing totals ===');
{
  const { w, store } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=themes', { fontFamily: 'serif' });
  await sleep(1000);
  w.document.getElementById('ebtt-floating-gear').click();
  const panel = w.document.getElementById('ebtt-panel');
  const theme = panel.querySelector('[data-role="theme"]');
  check('red/black and Custom theme choices are available', Array.from(theme.options).some((option) => option.value === 'red') && Array.from(theme.options).some((option) => option.value === 'custom'));
  theme.value = 'red';
  theme.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  const redCard = cards(w)[0];
  check('red/black preset saves', store.get(SK).themeColor === 'red', `-> ${store.get(SK).themeColor}`);
  check('red/black preset applies a red to black gradient', redCard.style.getPropertyValue('--ebtt-background').includes('linear-gradient') && redCard.style.getPropertyValue('--ebtt-background').includes('#7f1d1d') && redCard.style.getPropertyValue('--ebtt-background').includes('#000000'), `-> ${redCard.style.getPropertyValue('--ebtt-background')}`);
  check('red/black preset preserves the selected font', redCard.style.getPropertyValue('--ebtt-font').includes('Georgia'));
  check('red/black preset does not alter the total', compactTexts(w)[0] === '$33.38');

  theme.value = 'custom';
  theme.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  const customColors = panel.querySelector('[data-role="custom-colors"]');
  check('Custom exposes its color controls', customColors.hidden === false && customColors.querySelectorAll('input[type="color"]').length === 5);
  const colors = {
    customColor: '#123456', customBackground: '#abcdef', customBackgroundEnd: '#010203',
    customBorder: '#112233', customMath: '#445566',
  };
  for (const [role, value] of Object.entries(colors)) {
    const input = panel.querySelector(`[data-role="${role}"]`);
    input.value = value;
    input.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  const gradient = panel.querySelector('[data-role="gradient"]');
  gradient.checked = true;
  gradient.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(1000);
  const customCard = cards(w)[0];
  check('all custom colors save to the existing v2 settings', Object.entries(colors).every(([role, value]) => store.get(SK)[role] === value), `-> ${JSON.stringify(store.get(SK))}`);
  check('custom accent and border apply', customCard.style.getPropertyValue('--ebtt-accent') === '#123456' && customCard.style.getPropertyValue('--ebtt-border') === '#112233');
  check('custom background and gradient end apply', customCard.style.getPropertyValue('--ebtt-background').includes('#abcdef') && customCard.style.getPropertyValue('--ebtt-background').includes('#010203'));
  check('custom math color applies', customCard.style.getPropertyValue('--ebtt-math-color') === '#445566');
  check('custom theme does not alter the total', compactTexts(w)[0] === '$33.38');
  const persisted = store.get(SK);
  w.close();

  const second = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=themes', persisted);
  await sleep(1000);
  const persistedCard = cards(second.w)[0];
  check('custom theme survives a new page boot', persistedCard.style.getPropertyValue('--ebtt-accent') === '#123456' && persistedCard.style.getPropertyValue('--ebtt-background').includes('#abcdef'));
  second.w.document.getElementById('ebtt-floating-gear').click();
  const secondPanel = second.w.document.getElementById('ebtt-panel');
  check('custom controls re-sync from persisted settings', secondPanel.querySelector('[data-role="theme"]').value === 'custom' && secondPanel.querySelector('[data-role="customColor"]').value === '#123456');
  secondPanel.querySelector('[data-role="reset"]').click();
  await sleep(800);
  check('reset restores green and default custom colors', second.store.get(SK).themeColor === 'green' && second.store.get(SK).customColor === '#0b7a3c' && second.store.get(SK).gradient === false);
  check('reset redraws a green solid card', cards(second.w)[0].style.getPropertyValue('--ebtt-accent') === '#0b7a3c' && cards(second.w)[0].style.getPropertyValue('--ebtt-background') === '#e8f7ee');
  second.w.close();
}

console.log('\n=== 32. custom theme also styles the item-page badge ===');
{
  const { w } = boot(MODERN('US $20.00', 'US $5.00'), 'https://www.ebay.com/itm/910000001', {
    themeColor: 'custom', customColor: '#123456', customBackground: '#111111',
    customBackgroundEnd: '#000000', customMath: '#eeeeee', gradient: true,
  });
  await sleep(1000);
  check('item badge uses custom colors and gradient', badge(w).style.getPropertyValue('--ebtt-item-total') === '#123456' && badge(w).style.getPropertyValue('--ebtt-item-background').includes('#111111') && badge(w).style.getPropertyValue('--ebtt-item-background').includes('#000000'));
  check('item badge total remains accurate', badgeText(w).includes('$26.94'), `-> ${badgeText(w)}`);
  w.close();
}

console.log('\n=== 33. dark mode compatibility adds a light outer edge and persists ===');
{
  const { w, store } = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=dark-mode', {});
  await sleep(1000);
  const initial = cards(w)[0];
  check('dark mode is off by default', !initial.classList.contains('ebtt-dark-compatible') && initial.style.getPropertyValue('--ebtt-outer-shadow') === 'none');
  w.document.getElementById('ebtt-floating-gear').click();
  const panel = w.document.getElementById('ebtt-panel');
  const toggle = panel.querySelector('[data-role="darkMode"]');
  check('dark mode toggle is available and starts off', !!toggle && toggle.checked === false);
  toggle.checked = true;
  toggle.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(800);
  const darkCard = cards(w)[0];
  check('dark mode toggle saves to v2 settings', store.get(SK).darkMode === true, `-> ${store.get(SK).darkMode}`);
  check('light outer ring and glow apply to listing boxes', darkCard.classList.contains('ebtt-dark-compatible') && darkCard.style.getPropertyValue('--ebtt-outer-edge') === '#f8fafc' && darkCard.style.getPropertyValue('--ebtt-outer-shadow').includes('255,255,255'), `-> ${darkCard.style.getPropertyValue('--ebtt-outer-shadow')}`);
  check('dark mode does not change the calculated total', compactTexts(w)[0] === '$33.38');
  const persisted = store.get(SK);
  w.close();

  const second = boot(SRP, 'https://www.ebay.com/sch/i.html?_nkw=dark-mode', persisted);
  await sleep(1000);
  const persistedCard = cards(second.w)[0];
  check('dark mode persists across a new page boot', persistedCard.classList.contains('ebtt-dark-compatible') && persistedCard.style.getPropertyValue('--ebtt-outer-edge') === '#f8fafc');
  second.w.document.getElementById('ebtt-floating-gear').click();
  const secondPanel = second.w.document.getElementById('ebtt-panel');
  check('dark mode control re-syncs from persisted settings', secondPanel.querySelector('[data-role="darkMode"]').checked === true);
  secondPanel.querySelector('[data-role="reset"]').click();
  await sleep(800);
  check('reset disables dark mode and removes the outer ring', second.store.get(SK).darkMode === false && !cards(second.w)[0].classList.contains('ebtt-dark-compatible') && cards(second.w)[0].style.getPropertyValue('--ebtt-outer-shadow') === 'none');
  second.w.close();

  const item = boot(MODERN('US $20.00', 'US $5.00'), 'https://www.ebay.com/itm/920000001', { darkMode: true });
  await sleep(1000);
  check('item-page badge gets the same light outer edge', badge(item.w).classList.contains('ebtt-dark-compatible') && badge(item.w).style.getPropertyValue('--ebtt-outer-shadow').includes('255,255,255'));
  check('dark mode leaves the item total accurate', badgeText(item.w).includes('$26.94'), `-> ${badgeText(item.w)}`);
  item.w.close();
}

console.log('\n=== 34. unknown shipping calculation remains an explicit subtotal ===');
{
  const noShippingTax = boot(MODERN('US $100.00', 'See details'), 'https://www.ebay.com/itm/930000001', {
    mode: 'badge', taxShipping: false,
  });
  await sleep(1000);
  const noShippingTaxText = badgeText(noShippingTax.w);
  check('unknown shipping with taxable-shipping off keeps item-only tax', noShippingTaxText.includes('$107.75 subtotal') && noShippingTaxText.includes('$7.75 tax (7.75% of item)') && !noShippingTaxText.includes('item + shipping'), `-> ${noShippingTaxText}`);
  check('unknown shipping tooltip does not add an unknown tax operand', noShippingTax.w.document.getElementById('ebtt-badge').title.includes('shipping and tax on shipping are excluded') && !noShippingTax.w.document.getElementById('ebtt-badge').title.includes('= $107.75 subtotal +'));
  noShippingTax.w.close();

  const zeroTax = boot(MODERN('US $100.00', 'Shipping not specified'), 'https://www.ebay.com/itm/930000002', {
    mode: 'badge', taxRate: 0,
  });
  await sleep(1000);
  const zeroTaxBadge = zeroTax.w.document.getElementById('ebtt-badge');
  check('zero tax keeps the exact item subtotal and omits a tax operand', zeroTaxBadge.querySelector('.ebtt-math').textContent === '$100.00 item = $100.00 subtotal; shipping not shown (excluded)' && !zeroTaxBadge.textContent.includes('$0.00 tax'), `-> ${zeroTaxBadge.textContent}`);
  check('zero tax warning does not mention an excluded shipping-tax amount', !zeroTaxBadge.textContent.includes('tax on shipping is also excluded') && zeroTaxBadge.title.includes('shipping is excluded because it is not shown'), `-> ${zeroTaxBadge.title}`);
  zeroTax.w.close();

  const knownShipping = boot(MODERN('US $100.00', 'US $10.00 shipping'), 'https://www.ebay.com/itm/930000003', {
    mode: 'badge', taxShipping: false,
  });
  await sleep(1000);
  const knownShippingText = badgeText(knownShipping.w);
  check('known shipping still adds shipping without taxing it when disabled', knownShippingText.includes('$117.75') && knownShippingText.includes('$7.75 tax (7.75% of item)') && !knownShippingText.includes('item + shipping'), `-> ${knownShippingText}`);
  knownShipping.w.close();
}

console.log('\n=== 35. pickup never overrides tracked shipping ===');
{
  const price = '<div class="x-price-primary" data-testid="x-price-primary"><span class="ux-textspans">US $12.00</span></div>';
  const pickup = '<div class="ux-labels-values ux-labels-values--pickup"><div class="ux-labels-values__labels"><span>Pickup:</span></div><div class="ux-labels-values__values"><span>Free local pickup over 60 mi from 92124-1406. See map</span></div></div>';
  const shipping = '<div class="ux-labels-values ux-labels-values--shipping"><div class="ux-labels-values__labels"><span>Shipping:</span></div><div class="ux-labels-values__values"><span>US $7.54 Standard tracked shipping. See details</span></div></div>';
  const html = `<!doctype html><html><head><title>pickup and shipping</title></head><body><div class="x-item-summary">${price}${pickup}</div>${shipping}</body></html>`;
  const { w } = boot(html, 'https://www.ebay.com/itm/940000001', { mode: 'badge' });
  await sleep(1200);
  const t = badgeText(w);
  check('tracked shipping wins over pickup across buy-box sections', t.includes('$21.05') && t.includes('$7.54 shipping') && !t.includes('local pickup'), `-> ${t}`);
  check('tax includes both the item and tracked shipping', t.includes('$1.51 tax (7.75% of item + shipping)'), `-> ${t}`);
  check('tooltip uses tracked shipping rather than a pickup zero', badge(w).title.includes('$7.54 shipping') && !badge(w).title.includes('local pickup') && !badge(w).title.includes('$0.00 shipping'), `-> ${badge(w).title}`);
  w.close();

  const unknownHtml = MODERN('US $100.00', 'See details').replace(
    '<div class="ux-labels-values ux-labels-values--shipping">',
    '<div class="ux-labels-values ux-labels-values--pickup"><span>Free local pickup over 60 mi from 92124-1406. See map</span></div><div class="ux-labels-values ux-labels-values--shipping">'
  );
  const unknown = boot(unknownHtml, 'https://www.ebay.com/itm/940000002', { mode: 'badge' });
  await sleep(1200);
  const unknownText = badgeText(unknown.w);
  check('pickup does not replace explicit unknown shipping', unknownText.includes('$107.75 subtotal') && unknownText.includes('shipping not shown (excluded)') && !unknownText.includes('local pickup'), `-> ${unknownText}`);
  check('unknown-shipping tooltip keeps the exclusion caveat', badge(unknown.w).title.includes('shipping and tax on shipping are excluded') && !badge(unknown.w).title.includes('local pickup'), `-> ${badge(unknown.w).title}`);
  unknown.w.close();

  const combinedHtml = `<!doctype html><html><head><title>combined delivery row</title></head><body><div class="x-item-summary">${price}<div class="ux-labels-values ux-labels-values--shipping"><span>Free local pickup over 60 mi; US $7.54 Standard tracked shipping. See details</span></div></div></body></html>`;
  const combined = boot(combinedHtml, 'https://www.ebay.com/itm/940000003', { mode: 'badge' });
  await sleep(1200);
  const combinedText = badgeText(combined.w);
  check('combined pickup and shipping row still uses the shipping amount', combinedText.includes('$21.05') && combinedText.includes('$7.54 shipping') && !combinedText.includes('local pickup'), `-> ${combinedText}`);
  combined.w.close();

  const combinedFreeHtml = `<!doctype html><html><head><title>combined free shipping</title></head><body><div class="x-item-summary">${price}<div class="ux-labels-values ux-labels-values--shipping"><span>Free local pickup; Free shipping. See details</span></div></div></body></html>`;
  const combinedFree = boot(combinedFreeHtml, 'https://www.ebay.com/itm/940000004', { mode: 'badge' });
  await sleep(1200);
  const combinedFreeText = badgeText(combinedFree.w);
  check('combined pickup and free shipping row keeps free shipping', combinedFreeText.includes('$12.93') && combinedFreeText.includes('free shipping') && !combinedFreeText.includes('subtotal'), `-> ${combinedFreeText}`);
  combinedFree.w.close();

  const pickupOnly = boot(MODERN('US $100.00', 'Free local pickup over 60 mi from 92124-1406. See map'), 'https://www.ebay.com/itm/940000005', { mode: 'badge' });
  await sleep(1200);
  const pickupOnlyText = badgeText(pickupOnly.w);
  check('pickup-only listing does not default to a pickup cost', pickupOnlyText.includes('$107.75 subtotal') && pickupOnlyText.includes('shipping not shown (excluded)') && !pickupOnlyText.includes('local pickup') && badge(pickupOnly.w).title.includes('shipping and tax on shipping are excluded'), `-> ${pickupOnlyText}`);
  pickupOnly.w.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

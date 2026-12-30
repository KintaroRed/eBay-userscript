import fs from 'fs';

const src = fs.readFileSync(new URL('../ebay-true-total.user.js', import.meta.url), 'utf8');

// Pull the real functions out of the shipped file so we test exactly what ships.
const grab = (name) => {
  const i = src.indexOf(`function ${name}(`);
  if (i < 0) throw new Error('not found: ' + name);
  let depth = 0, started = false;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') { depth++; started = true; }
    else if (src[j] === '}') { depth--; if (started && depth === 0) return src.slice(i, j + 1); }
  }
};

const ctx = new Function(
  grab('normalizeNumber') + '\n' + grab('parseMoney') + '\nreturn { normalizeNumber, parseMoney };'
)();

const cases = [
  ['US $124.99', 124.99],
  ['US $1,234.56', 1234.56],
  ['$0.99', 0.99],
  ['1.234,56 €', 1234.56],
  ['12,99 €', 12.99],
  ['£89.99', 89.99],
  ['1,234', 1234],
  ['1.234', 1234],
  ['1 234,56', 1234.56],
  ['12.55 USD', 12.55],
  ['4-8 business days US $12.55', 12.55],
  ['US $12.55 Expedited Shipping to United States', 12.55],
  ['US $124.99 to US $150.00', 124.99],
  ['US $5.49Economy Shipping. See detailsfor shipping', 5.49],
  ['Free', null],
  ['Mon, 13 Oct', null],
  ['', null],
  [null, null],
];

let bad = 0;
for (const [input, want] of cases) {
  const got = ctx.parseMoney(input);
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  parseMoney(${JSON.stringify(input)}) = ${got}${ok ? '' : ` (wanted ${want})`}`);
}
console.log(bad ? `\n${bad} FAILED` : '\nall money-parser cases pass');
process.exit(bad ? 1 : 0);

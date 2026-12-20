const { test } = require('node:test');
const assert = require('node:assert/strict');
const { defaults, analyze } = require('../lib/analysis');
const home = require('../lib/baltimore.json')[0];
const base = {
  ...defaults(home),
  price: 200000,
  repairs: 20000,
  closing: 5000,
  down: 25,
  interest: 0,
  years: 25,
  rent: 2000,
  expenses: 500,
  arv: 320000,
  ltv: 75,
  fee: 8000,
  rule: 70,
};

test('Wholesale rule accounts for repairs and assignment fee', () => {
  const result = analyze(base);
  assert.equal(result.offer, 196000);
  assert.equal(result.margin, -4000);
});
test('Rental includes upfront costs and handles zero-interest loans', () => {
  const result = analyze(base);
  assert.equal(result.mortgage, 500);
  assert.equal(result.cashFlow, 1000);
  assert.equal(result.invested, 75000);
  assert.equal(result.returnPct, 16);
});
test('Fixed-rate payment and all-cash case', () => {
  assert.equal(analyze({ ...base, interest: 6, years: 30 }).mortgage, 899.33);
  assert.equal(analyze({ ...base, down: 100, interest: 6 }).mortgage, 0);
  assert.equal(analyze({ ...base, down: 0, closing: 0, repairs: 0 }).returnPct, null);
});
test('BRRR shows excess cash out and post-refinance payment', () => {
  const r = analyze(base);
  assert.equal(r.remaining, -15000);
  assert.equal(r.equity, 80000);
  assert.equal(r.proceeds, 240000);
  assert.equal(r.refiFlow, 700);
});
test('Boundary validation rejects missing, nonnumeric and unsafe assumptions', () => {
  for (const patch of [
    { years: 0 },
    { years: 2.5 },
    { expenses: -1 },
    { ltv: 101 },
    { rent: '0' },
    { price: NaN },
    { arv: Infinity },
  ]) {
    assert.throws(
      () => analyze({ ...base, ...patch }),
      (e) => e.status === 400
    );
  }
});

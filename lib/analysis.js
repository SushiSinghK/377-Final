// Every dollar value is in USD. Rates in the form are percentages, not fractions.
const limits = {
  price: [1, 1e9],
  arv: [1, 1e9],
  repairs: [0, 1e8],
  fee: [0, 1e8],
  rule: [1, 100],
  rent: [0, 1e6],
  expenses: [0, 1e6],
  down: [0, 100],
  interest: [0, 50],
  years: [1, 50],
  ltv: [0, 100],
  closing: [0, 1e8],
};
const strategies = ['Rental', 'Wholesale', 'BRRR'];
function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function defaults(home) {
  return {
    price: home.price,
    arv: home.value || home.price,
    repairs: 10000,
    fee: 5000,
    rule: 70,
    rent: home.rent ?? 0,
    expenses: Math.round((home.taxAnnual ?? home.price * 0.015) / 12 + 250),
    down: 25,
    interest: 6.5,
    years: 30,
    ltv: 75,
    closing: Math.round(home.price * 0.02),
  };
}

function payment(loan, rate, years) {
  const monthly = rate / 1200;
  return monthly
    ? (loan * monthly) / -Math.expm1(-years * 12 * Math.log1p(monthly))
    : loan / (12 * years);
}

function analyze(values) {
  for (const [key, [min, max]] of Object.entries(limits)) {
    const value = values?.[key];
    if (
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (key === 'years' && !Number.isInteger(value))
    ) {
      invalid('Check the value for ' + key + '. Range is ' + min + ' to ' + max + '.');
    }
  }
  const { price, arv, repairs, fee, rule, rent, expenses, down, interest, years, ltv, closing } =
    values;
  const loan = price * (1 - down / 100);
  const mortgage = payment(loan, interest, years);
  const invested = price - loan + repairs + closing;
  const cashFlow = rent - expenses - mortgage;
  const offer = (arv * rule) / 100 - repairs - fee;
  const proceeds = (arv * ltv) / 100;
  const total = price + repairs + closing;
  const refiPayment = payment(proceeds, interest, years);
  const result = {
    mortgage,
    invested,
    cashFlow,
    annualFlow: cashFlow * 12,
    returnPct: invested ? (cashFlow * 1200) / invested : null,
    offer,
    margin: offer - price,
    proceeds,
    remaining: total - proceeds,
    equity: arv - proceeds,
    refiPayment,
    refiFlow: rent - expenses - refiPayment,
    total,
    grossYield: (rent * 1200) / price,
    price,
    rent,
    arv,
  };
  for (const key in result) {
    if (result[key] !== null) result[key] = Math.round(result[key] * 100) / 100;
  }
  return result;
}
module.exports = { limits, defaults, analyze, strategies, invalid };

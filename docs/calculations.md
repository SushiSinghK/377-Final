# How DealScope evaluates a property

[Developer manual](../README.md#developer-manual)

The server calculates every strategy in [lib/analysis.js](../lib/analysis.js). Each card starts with the asking price. The analysis page lets the buyer substitute a proposed purchase price. All examples below use US dollars.

## Rental

The monthly principal and interest payment uses a fixed-rate amortizing loan. For principal `P`, monthly interest `i` and `n` monthly payments, the payment is `P × i / (1 − (1 + i)^−n)`. At zero interest, use `P / n`. An all-cash purchase has no loan payment.

- Monthly cash flow equals monthly rent less expenses and the mortgage payment.
- Cash invested equals the down payment plus repairs and closing costs.
- Cash-on-cash return equals twelve months of cash flow divided by cash invested, expressed as a percentage. With no invested cash, the interface shows a dash.
- Gross yield equals annual rent divided by the modeled purchase price. It ignores expenses.

For example, a $200,000 purchase with 25% down, $20,000 of repairs and $5,000 of closing costs needs $75,000 upfront. A $150,000 loan at zero interest over 25 years costs $500 per month. With $2,000 rent and $500 operating costs, monthly cash flow is $1,000 and the annual cash-on-cash return is 16%.

## Wholesale

Maximum offer equals after-repair value (ARV) times the offer percentage, less repairs and the assignment fee. The margin is the maximum offer less the proposed price. With $320,000 ARV, a 70% rule, $20,000 of repairs and an $8,000 fee, the maximum is $196,000. A $200,000 price exceeds that by $4,000.

## BRRR

The example assumes a cash purchase followed by renovation, rental and refinancing. Gross refinance proceeds equal ARV times refinance loan-to-value (LTV). Cash left in the deal equals purchase price plus repairs and closing costs minus those proceeds. Post-refinance cash flow subtracts monthly expenses and the new loan payment from rent.

For $320,000 ARV and 75% LTV, the new loan is $240,000. Against $225,000 total costs, that yields $15,000 above cost. The calculator reports negative $15,000 remaining and $80,000 of property equity. Actual lender constraints and additional fees can change both figures.

## Starting assumptions

The model uses 25% down, 6.5% annual interest, a 30-year term, 2% closing costs, a $10,000 repair allowance, a $5,000 assignment fee, a 70% wholesale rule and 75% refinance LTV. These are editable classroom examples. Each starting estimate for monthly operating expenses uses annual property tax divided by 12 plus $250. Missing annual tax defaults to 1.5% of asking price. Adjust for actual insurance, maintenance, vacancies, management, HOA dues and other costs.

A missing rent estimate starts at zero. The current Zestimate or asking price supplies an initial ARV for editing. Actual post-renovation value needs independent evidence. No appreciation, vacancy schedule, income taxes or lender approval is predicted.

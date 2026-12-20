import { Search, ChartNoAxesCombined, Heart, Scale, ChevronDown } from 'lucide-react';
import { modes } from './shared';

const questions = [
  [
    'How do I find a property?',
    'Start with the Baltimore snapshot. Filters narrow the displayed results immediately. For fresh listings, select a live search area and choose Search live. Price, property type, beds and baths are sent to Zillapi. The address field searches the returned listings only and clears on a live search.',
  ],
  [
    'What does a live search cover?',
    'Each market is a map rectangle and may include nearby towns. Each search requests up to three homes to conserve credits. Expand the area by choosing another market. Open a property to request fresh details and valuation separately.',
  ],
  [
    'How do I compare deals?',
    'Select Compare on two or three properties, then open Compare in the navigation bar. You can also choose properties in the comparison window. Use Saved deals to compare your edited scenarios.',
  ],
  [
    'How is rental income calculated?',
    'Monthly cash flow is rent less operating expenses and mortgage payments. Annual cash flow divided by upfront cash gives cash-on-cash return. Gross yield uses annual rent divided by asking price before costs. A dash means a figure is unavailable or a return has no cash denominator.',
  ],
  [
    'How does the wholesale offer work?',
    'Multiply your after-repair value by the offer rule percentage. Subtract repair costs and the assignment fee to get the maximum offer. Compare that number with your proposed purchase price.',
  ],
  [
    'How does BRRR work?',
    'Buy, rehab, rent and refinance. The new loan equals after-repair value multiplied by the refinance loan-to-value ratio. Subtract it from purchase, renovation and closing costs to estimate cash remaining in the deal. A negative result indicates cash out above cost.',
  ],
  [
    'Which numbers should I change?',
    'All scenarios start with editable examples. Check actual expenses, tax bills, vacancy, closing costs, lender terms, repairs and comparable sales. A Zestimate reflects current value and does not predict renovation results. No appreciation or rent growth is assumed.',
  ],
  [
    'Where are my saved deals?',
    'Use the heart for a quick save, or save assumptions and notes from Analyze. Each browser keeps one scenario per property. Updating replaces that scenario. The anonymous cookie lasts 180 days. Clearing cookies or changing browsers loses access. Remove a deal with its filled heart.',
  ],
  [
    'Why can’t I search live or save?',
    'Live requests need a configured Zillapi key and remaining credits. Identical requests can be cached for 15 minutes. A deployment needs Supabase for saving. If the database is unavailable, you can still explore and calculate.',
  ],
];
export default function Info({ help }) {
  return (
    <main className="wrap info">
      <div className="banner">
        <h1>{help ? 'Using DealScope' : 'About DealScope'}</h1>
        <p>
          {help
            ? 'A guide to searching, comparing and saving homes.'
            : 'One address can tell three different investment stories.'}
        </p>
      </div>
      {help ? (
        <>
          <div className="steps">
            {[
              [Search, 'Find a home'],
              [ChartNoAxesCombined, 'Run the numbers'],
              [Scale, 'Compare offers'],
              [Heart, 'Save a deal'],
            ].map(([Icon, name], i) => (
              <div key={name}>
                <Icon />
                {i + 1}. {name}
              </div>
            ))}
          </div>
          <section className="panel section">
            <h2>Frequently asked questions</h2>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <ChevronDown size={17} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        </>
      ) : (
        <>
          <section className="intro">
            <h2>From asking price to a working budget</h2>
            <p>
              DealScope helps buyers, investors and brokers answer a question a listing alone can’t
              settle. What could this home earn, and what would it cost to get there?
            </p>
            <p>
              Choose a strategy to see the numbers that matter to you. Change the assumptions,
              compare homes and save a scenario with the questions you still need to ask.
            </p>
          </section>
          <div className="about-grid">
            {Object.entries(modes)
              .slice(1)
              .map(([name, Icon], i) => (
                <article key={name} className="panel section">
                  <Icon />
                  <h2>{name}</h2>
                  <p>
                    {
                      [
                        'Estimate a maximum purchase offer after accounting for repairs and an assignment fee.',
                        'Compare monthly rent against operating expenses and debt payments to estimate cash flow.',
                        'Model buying, renovating, renting and refinancing a property to see how much cash stays invested.',
                      ][i]
                    }
                  </p>
                </article>
              ))}
          </div>
          <section className="intro">
            <h2>About the data</h2>
            <p>
              The starting listings come from a Baltimore search on November 25, 2026.{' '}
              <a href="https://zillapi.com/">Zillapi</a>, a third-party provider, supplies Zillow
              listing data and estimates. Availability, prices and photos can change. Check the
              original listing and verify all assumptions before making an offer.
            </p>
            <p>
              Created by Aayushman Singh for INST 377. DealScope is an educational calculator with
              no affiliation to Zillow.
            </p>
          </section>
        </>
      )}
      <a className="primary" href="/">
        Explore properties
      </a>
    </main>
  );
}

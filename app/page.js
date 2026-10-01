const features = [
  {
    icon: '📥',
    title: 'Lead Management',
    description:
      'Capture, organize, and prioritize new opportunities from one shared source of truth.'
  },
  {
    icon: '📊',
    title: 'Sales Pipeline',
    description:
      'Track every deal stage visually and know exactly where deals are getting stuck.'
  },
  {
    icon: '💬',
    title: 'Deal Tracking',
    description:
      'Keep notes, next steps, and client history together so nothing falls through the cracks.'
  },
  {
    icon: '👥',
    title: 'Team Collaboration',
    description:
      'Assign owners, share updates, and keep everyone aligned without messy spreadsheets.'
  },
  {
    icon: '✅',
    title: 'Tasks & Follow-ups',
    description:
      'Never miss a follow-up again with reminders, due dates, and repeatable workflow tracking.'
  },
  {
    icon: '📈',
    title: 'Analytics',
    description:
      'Measure activity, monitor conversion, and identify the signals behind your best deals.'
  }
];

export default function HomePage() {
  return (
    <>
      <header className="topbar">
        <div className="container nav">
          <div className="brand" aria-label="Nova-CRM home">
            <span className="brand-mark">N</span>
            <span>Nova-CRM</span>
          </div>

          <div className="nav-right">
            <nav className="nav-links" aria-label="Main navigation">
              <a href="#features">Features</a>
              <a href="#pricing">Pricing</a>
              <a href="#refunds">Refunds</a>
            </nav>

            <a href="#pricing" className="btn btn-secondary">
              View pricing
            </a>
            <a
              href="https://buy.stripe.com/bJeaEY8B63YB1B1fnE1kA02"
              className="btn btn-primary"
            >
              Start free trial
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div>
              <div className="eyebrow">Built for modern sales teams</div>
              <h1>Manage leads. Close deals. Grow faster.</h1>
              <p className="lead">
                Turn more leads into customers with a powerful, simple CRM built for modern teams.
              </p>

              <div className="hero-cta">
                <a
                  href="https://buy.stripe.com/bJeaEY8B63YB1B1fnE1kA02"
                  className="btn btn-primary"
                >
                  Start Free Trial
                </a>
                <a href="#pricing" className="btn btn-secondary">
                  View Pricing
                </a>
              </div>

              <div className="mini-proof">
                <span>
                  <strong>2,400+</strong> teams onboarded
                </span>
                <span>
                  <strong>41%</strong> faster follow-ups
                </span>
                <span>
                  <strong>99.9%</strong> uptime
                </span>
              </div>
            </div>

            <div className="mockup" aria-label="Nova-CRM dashboard preview">
              <div className="topbar">
                <span className="dot dot-red" />
                <span className="dot dot-yellow" />
                <span className="dot dot-green" />
              </div>

              <div className="mockup-body">
                <div className="panel">
                  <div className="mini">
                    <small>Total leads</small>
                    <b>248</b>
                  </div>
                  <div className="mini">
                    <small>Open deals</small>
                    <b>31</b>
                  </div>
                  <div className="mini">
                    <small>Follow-ups</small>
                    <b>12</b>
                  </div>
                </div>

                <div className="panel">
                  <div className="row">
                    <strong>NovaLabs</strong>
                    <span>Proposal</span>
                    <span className="status">Active</span>
                  </div>
                  <div className="row">
                    <strong>Coral Studio</strong>
                    <span>Discovery</span>
                    <span className="status">New</span>
                  </div>
                  <div className="row">
                    <strong>ByteWorks</strong>
                    <span>Onboarding</span>
                    <span className="status">Ready</span>
                  </div>
                  <div className="row">
                    <strong>BrightPath</strong>
                    <span>Follow-up</span>
                    <span className="status">Due today</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features">
          <div className="container">
            <div className="heading">
              <h2>Everything your team needs to manage sales</h2>
              <p>
                From lead capture to deal closure, Nova-CRM keeps your pipeline organized and your
                team aligned.
              </p>
            </div>

            <div className="grid3">
              {features.map((feature) => (
                <div className="card" key={feature.title}>
                  <div className="icon">{feature.icon}</div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pricing" id="pricing">
          <div className="container">
            <div className="heading">
              <h2>Simple pricing. Powerful CRM.</h2>
              <p>
                Choose the plan that fits your team, then upgrade as your sales pipeline grows.
              </p>
            </div>

            <div className="grid2">
              <div className="price-card">
                <div className="plan-name">Starter</div>
                <div className="price">
                  <strong>€29</strong>
                  <span>/month</span>
                </div>
                <p>For individuals and small teams.</p>

                <ul>
                  <li>Lead and deal tracking</li>
                  <li>Sales pipeline visibility</li>
                  <li>Task management</li>
                  <li>Basic follow-up tools</li>
                </ul>

                <a href="https://buy.stripe.com/bJeaEY8B63YB1B1fnE1kA02" className="btn btn-secondary">
                  Get Starter
                </a>
              </div>

              <div className="price-card popular">
                <div className="plan-badge">Most Popular</div>
                <div className="plan-name">Pro</div>
                <div className="price">
                  <strong>€79</strong>
                  <span>/month</span>
                </div>
                <p>For growing teams that need more power and collaboration.</p>

                <ul>
                  <li>Everything in Starter</li>
                  <li>Advanced team collaboration</li>
                  <li>Automated workflows</li>
                  <li>Reporting and analytics</li>
                  <li>Priority support</li>
                </ul>

                <a href="https://buy.stripe.com/7sY9AU04AeDfcfFb7o1kA03" className="btn btn-primary">
                  Get Pro
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="refund" id="refunds">
          <div className="container">
            <div className="refund-box">
              <h3>Refund Policy</h3>
              <p>
                All digital subscriptions are delivered immediately after purchase. Once access is
                granted, sales are generally final. If you experience a technical issue preventing
                access to the service, contact <a href="mailto:support@nova-crm.com">support@nova-crm.com</a> within 7 days of purchase for review.
              </p>
              <p>
                Recurring subscriptions may be canceled at any time, and access remains active until the
                end of the current billing period. No refunds are issued for change of mind or non-use
                after access has been granted unless required by applicable law or a technical issue is
                substantiated.
              </p>
              <p>
                Need a refund? Email <a href="mailto:support@nova-crm.com">support@nova-crm.com</a>
                with your order details and a description of the issue.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="container footer-wrap">
          <div className="brand">
            <span className="brand-mark">N</span>
            <span>Nova-CRM</span>
          </div>

          <div className="legal-links">
            <span>support@nova-crm.com</span>
            <span>© 2026 Nova-CRM</span>
          </div>
        </div>
      </footer>
    </>
  );
}

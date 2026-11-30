export default function HomeEntryFallback() {
  return (
    <div id="home-entry-fallback" className="fixed inset-0 z-20">
      <div className="plastic-entry-frame">
        <div className="plastic-entry">
          <div className="plastic-entry-center">
            <div className="plastic-entry-name">
              <h1 className="plastic-hero-title">furma.tech</h1>
              <p className="plastic-entry-kind plastic-entry-kind--under-name">
                Digital studio
              </p>
            </div>
          </div>
          <div className="plastic-entry-foot">
            <div className="plastic-entry-actions">
              <a href="/portfolio" className="plastic-cta plastic-cta--primary">
                See projects
              </a>
              <a
                href="mailto:hello@furma.tech"
                className="plastic-cta plastic-cta--inverse plastic-cta--quiet"
              >
                hello@furma.tech
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

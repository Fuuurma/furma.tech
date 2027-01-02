import { HOME_PROJECTS } from "@/lib/home-projects";

export default function HomeEntryFallback() {
  return (
    <div id="home-entry-fallback" className="fixed inset-0 z-20">
      <div className="plastic-entry-frame">
        <div className="plastic-entry">
          <div className="plastic-entry-center">
            <h1 className="plastic-hero-title">furma.tech</h1>
            <noscript>
              <ul className="plastic-entry-list">
                {HOME_PROJECTS.map((project) => (
                  <li key={project.id}>
                    <a href={project.href}>{project.name}</a>
                  </li>
                ))}
              </ul>
            </noscript>
          </div>
          <div className="plastic-entry-foot">
            <div className="plastic-entry-actions">
              <a
                href="#projects"
                data-entry-action="projects"
                className="plastic-cta plastic-cta--primary"
              >
                See projects <span aria-hidden>↓</span>
              </a>
              <a
                href="mailto:hello@furma.tech"
                data-entry-action="contact"
                className="plastic-cta plastic-cta--inverse plastic-cta--quiet"
              >
                Contact
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

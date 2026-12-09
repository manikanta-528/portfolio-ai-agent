// ===== frontend/src/App.jsx =====
// Main portfolio page layout component.
// All actual portfolio content (text, links, projects, etc.) lives in data.js so layout and content stay separate.

import { useEffect, useState } from "react";

// Import SVG icons from the `lucide-react` icon library.
import {
  Mail,          // Envelope icon for email links
  Linkedin,      // LinkedIn logo icon
  Github,        // GitHub logo icon
  Code2,         // Code icon for LeetCode profile link
  Download,      // Download arrow icon for the Resume button
  ExternalLink,  // Arrow-out icon for "View code" buttons
  Phone,         // Phone icon in Contact section
  MapPin,        // Location pin icon in Contact section
  GraduationCap, // Graduation cap icon for Education
  Award,         // Ribbon icon for Experience & Certifications
  Menu,          // Hamburger menu icon on mobile screens
  X,             // Close icon when mobile menu is open
} from "lucide-react";

// Import the floating chat/voice widget component.
import VoiceAgent from "./VoiceAgent.jsx";

// Import portfolio data arrays and objects from data.js.
import {
  LINKS,
  EDUCATION,
  SKILLS,
  EXPERIENCE,
  PROJECTS,
  CERTIFICATIONS,
  ACHIEVEMENTS,
} from "./data.js";

/**
 * Helper function: filters out draft items on the live production site.
 * @param {Array<{ published?: boolean }>} items - List of projects, certifications, or achievements.
 * @returns {Array} Items visible in the current mode (`npm run dev` shows drafts; `npm run build` hides them).
 */
const visible = (items) => items.filter((i) => i.published || import.meta.env.DEV);

// Pre-filter projects, certifications, and achievements once using the `visible` helper.
const projects = visible(PROJECTS);
const certs = visible(CERTIFICATIONS);
const achievements = visible(ACHIEVEMENTS);

/**
 * Small helper component: shows a "Draft" label if an item has `published: false`.
 * @param {{ item: { published?: boolean } }} props
 */
function Draft({ item }) {
  return item.published ? null : <span className="draft-badge">Draft (Only visible to you)</span>;
}

/**
 * Reusable link button component.
 * Returns `null` (hides the link cleanly) if `href` is still empty so no dead/broken buttons appear on the page.
 * @param {object} props
 * @param {string} [props.href] - Target URL (`https://...` or `mailto:...`).
 * @param {React.ComponentType<{ size?: number }>} props.icon - Lucide icon component.
 * @param {React.ReactNode} props.children - Button text label.
 * @param {"solid" | "outline" | "ghost" | "light" | "outline-light"} [props.variant="ghost"] - CSS visual style.
 * @param {object} props.rest - Extra HTML attributes passed through to the `<a>` element.
 */
function LinkButton({ href, icon: Icon, children, variant = "ghost", ...rest }) {
  // Do not render an empty/disabled button if the user hasn't added this link yet.
  if (!href) return null;

  // External websites open in a new tab (`target="_blank"`) with `rel="noreferrer"` for security.
  // Email links (`mailto:`) open directly in the same action.
  const isExternal = href.startsWith("http");
  return (
    <a
      className={`btn btn-${variant}`}
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noreferrer" : undefined}
      {...rest}
    >
      <Icon size={17} /> {children}
    </a>
  );
}

/**
 * Main page component: renders the sticky navbar, hero section, portfolio sections, contact card, footer, and VoiceAgent.
 */
export default function App() {
  // Controls whether the mobile navigation dropdown is expanded on small screens (`<= 760px`).
  const [menuOpen, setMenuOpen] = useState(false);

  /** Closes the mobile menu after tapping any navigation link. */
  const closeMenu = () => setMenuOpen(false);

  // Close the mobile navigation drawer on Escape key or when widening back to desktop view.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 760) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  return (
    // Fragment `<>...</>` groups sibling elements without adding an extra <div> around the page.
    <>
      {/* Sticky translucent navigation bar */}
      <header className={`nav ${menuOpen ? "nav-open" : ""}`}>
        <div className="nav-inner">
          {/* Brand name at top-left; clicking scrolls smoothly to `#top` */}
          <a href="#top" className="brand" onClick={closeMenu}>
            Manikanta Ravanam
          </a>

          {/* Primary jump links to each section on the page */}
          <nav aria-label="Primary">
            <a href="#skills" onClick={closeMenu}>Skills</a>
            <a href="#experience" onClick={closeMenu}>Experience</a>
            <a href="#projects" onClick={closeMenu}>Projects</a>
            <a href="#certifications" onClick={closeMenu}>Certifications</a>
            {/* Only show Achievements in the navbar if at least 1 achievement is visible */}
            {achievements.length > 0 && (
              <a href="#achievements" onClick={closeMenu}>Achievements</a>
            )}
            <a href="#contact" onClick={closeMenu}>Contact</a>
          </nav>

          {/* Resume download button + Mobile hamburger button */}
          <div className="nav-actions">
            {/* `download` prompts the browser to save public/resume.pdf */}
            <a className="btn btn-solid nav-cta" href={LINKS.resume} download>
              <Download size={16} /> Resume
            </a>
            <button
              type="button"
              className="nav-toggle"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main page content area (`id="top"` is the scroll anchor for the navbar brand) */}
      <main id="top">
        {/* HERO SECTION: availability badge, role, name, short bio, buttons, social links, and portrait photo */}
        <section className="hero">
          <div className="hero-text">
            <div className="status-pill">
              <span className="status-dot" aria-hidden="true" />
              Open to All Roles
            </div>

            <p className="hero-role">Electrical &amp; Electronics Engineer</p>
            <h1>Sri Lakshmi Sai Manikanta Ravanam</h1>
            <p className="pitch">
              I build with Python, SQL, and modern LLM tools like RAG and MCP, backed by hands-on
              project work in embedded systems, IoT, and computer vision. I enjoy working across
              software engineering, AI applications, and practical hardware-software systems.
            </p>

            {/* Primary call-to-action buttons */}
            <div className="cta-row">
              <a className="btn btn-solid" href="#projects">View projects</a>
              <a className="btn btn-outline" href="#contact">Contact me</a>
            </div>

            {/* Active profile links (GitHub, LeetCode, Email, plus LinkedIn when added in data.js) */}
            <div className="cta-row social-row">
              <LinkButton href={LINKS.linkedin} icon={Linkedin}>LinkedIn</LinkButton>
              <LinkButton href={LINKS.github} icon={Github}>GitHub</LinkButton>
              <LinkButton href={LINKS.leetcode} icon={Code2}>LeetCode</LinkButton>
              <LinkButton href={`mailto:${LINKS.email}`} icon={Mail}>Email</LinkButton>
            </div>
          </div>

          {/* Clean portrait photo loaded from `public/profile.jpg` without overlay text */}
          <div className="portrait-wrap">
            <div className="portrait-frame">
              {/* `import.meta.env.BASE_URL` ensures `/profile.jpg` works both at `/` and subfolder URLs */}
              <img
                className="portrait"
                src={`${import.meta.env.BASE_URL}profile.jpg`}
                alt="Portrait of Manikanta Ravanam"
                decoding="async"
              />
            </div>
          </div>
        </section>

        {/* SKILLS SECTION: categorized skill cards with pill chips */}
        <section id="skills" className="section">
          <div className="section-head">
            <h2>Skills</h2>
            <p className="section-sub">Languages, frameworks, AI tooling, and platforms I work with.</p>
          </div>
          <div className="skill-grid">
            {SKILLS.map((s) => (
              <div className="skill-group" key={s.group}>
                <h3>{s.group}</h3>
                <ul className="chips">
                  {s.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* EXPERIENCE & EDUCATION SECTION: vertical timeline */}
        <section id="experience" className="section">
          <div className="section-head">
            <h2>Experience &amp; Education</h2>
            <p className="section-sub">Academic background and hands-on industry training.</p>
          </div>
          <div className="timeline">
            {/* Degree card from EDUCATION */}
            <article className="tl-item">
              <span className="tl-node" aria-hidden="true">
                <GraduationCap size={18} />
              </span>
              <div className="tl-card">
                <div className="tl-top">
                  <h3>{EDUCATION.degree}</h3>
                  <span className="period-pill">{EDUCATION.years}</span>
                </div>
                <p className="tl-org">{EDUCATION.school}</p>
                <p className="muted">{EDUCATION.cgpa}</p>
              </div>
            </article>

            {/* Internship entries from EXPERIENCE */}
            {EXPERIENCE.map((e) => (
              <article className="tl-item" key={`${e.role}-${e.period}`}>
                <span className="tl-node tl-node-accent" aria-hidden="true">
                  <Award size={18} />
                </span>
                <div className="tl-card">
                  <div className="tl-top">
                    <h3>{e.role}</h3>
                    {e.period && <span className="period-pill">{e.period}</span>}
                  </div>
                  {e.org && <p className="tl-org">{e.org}</p>}
                  <p className="muted">{e.note}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* PROJECTS SECTION: responsive grid of project cards */}
        <section id="projects" className="section">
          <div className="section-head">
            <h2>Projects</h2>
            <p className="section-sub">Selected hardware, computer vision, IoT, and web projects.</p>
          </div>
          <div className="project-list">
            {projects.map((p, index) => (
              // First project spans full width (`project-featured`); others sit in a 2-column grid.
              <article
                className={`project ${index === 0 ? "project-featured" : ""} ${p.published ? "" : "is-draft"}`}
                key={p.title}
              >
                <div className="project-meta">
                  <span className="tag-pill">{p.tag}</span>
                  <Draft item={p} />
                </div>
                <h3>{p.title}</h3>
                <p className="project-desc">{p.desc}</p>
                <ul className="chips">{p.stack.map((t) => <li key={t}>{t}</li>)}</ul>
                {/* Only renders "View code" once a repository URL is provided in data.js */}
                {p.code && (
                  <LinkButton href={p.code} icon={ExternalLink} variant="outline">
                    View code
                  </LinkButton>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* CERTIFICATIONS SECTION: responsive grid of credential cards */}
        <section id="certifications" className="section">
          <div className="section-head">
            <h2>Certifications</h2>
            <p className="section-sub">Verified courses and technical credentials.</p>
          </div>
          <ul className="cert-grid">
            {certs.map((c) => (
              <li key={c.name} className={`cert-card ${c.published ? "" : "is-draft"}`}>
                <strong>{c.name}</strong>
                {/* `filter(Boolean)` skips empty dates before joining with " · " */}
                <span className="muted">{[c.issuer, c.date].filter(Boolean).join(" · ")}</span>
                {c.id && <span className="cert-id">{c.id}</span>}
                <Draft item={c} />
              </li>
            ))}
          </ul>
        </section>

        {/* ACHIEVEMENTS SECTION: hidden unless at least 1 achievement is visible */}
        {achievements.length > 0 && (
          <section id="achievements" className="section">
            <div className="section-head">
              <h2>Achievements</h2>
            </div>
            <ul className="cert-grid">
              {achievements.map((a) => (
                <li key={a.title} className={`cert-card ${a.published ? "" : "is-draft"}`}>
                  <strong>{a.title}</strong>
                  {a.date && <span className="muted">{a.date}</span>}
                  <span>{a.desc}</span>
                  <Draft item={a} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* CONTACT SECTION: ocean-slate gradient showcase card */}
        <section id="contact" className="section contact">
          <div className="contact-card">
            <div className="contact-copy">
              <h2>Get in touch</h2>
              <p>
                Open to all engineering and software opportunities. Email or phone is the fastest way
                to reach me, and you can browse my code on GitHub and LeetCode below.
              </p>
              <div className="cta-row">
                <a className="btn btn-light" href={`mailto:${LINKS.email}`}>
                  <Mail size={17} /> Email me
                </a>
                <LinkButton href={LINKS.linkedin} icon={Linkedin} variant="outline-light">
                  LinkedIn
                </LinkButton>
                <LinkButton href={LINKS.github} icon={Github} variant="outline-light">
                  GitHub
                </LinkButton>
                <LinkButton href={LINKS.leetcode} icon={Code2} variant="outline-light">
                  LeetCode
                </LinkButton>
              </div>
            </div>

            {/* Direct contact info cards */}
            <ul className="contact-list">
              <li>
                <span className="contact-icon" aria-hidden="true"><Mail size={18} /></span>
                <div>
                  <small>Email</small>
                  <a href={`mailto:${LINKS.email}`}>{LINKS.email}</a>
                </div>
              </li>
              <li>
                <span className="contact-icon" aria-hidden="true"><Phone size={18} /></span>
                <div>
                  <small>Phone</small>
                  {/* `.replace(/\s/g, "")` removes spaces from "+91 6281235413" so `tel:` links dial cleanly */}
                  <a href={`tel:${LINKS.phone.replace(/\s/g, "")}`}>{LINKS.phone}</a>
                </div>
              </li>
              <li>
                <span className="contact-icon" aria-hidden="true"><MapPin size={18} /></span>
                <div>
                  <small>Location</small>
                  <span>Amalapuram, Andhra Pradesh</span>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </main>

      {/* Footer automatically prints the current year */}
      <footer className="footer">© {new Date().getFullYear()} Sri Lakshmi Sai Manikanta Ravanam</footer>

      {/* Floating bottom-right AI chat & voice widget */}
      <VoiceAgent />
    </>
  );
}

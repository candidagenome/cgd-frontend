import React, { useEffect, useRef, useState } from 'react';
import { locusTitle } from './sgdUtils';

/** The (i) icon with a dropdown explanation, like SGD's Foundation f-dropdowns. */
export function InfoDropdown({ children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <span className="sgd-info" ref={ref}>
      <button type="button" className="sgd-info-icon" aria-label="More information" onClick={() => setOpen(!open)}>
        i
      </button>
      {open && <span className="sgd-info-content">{children}</span>}
    </span>
  );
}

/**
 * Page heading prefixed with the organism, so an S. cerevisiae gene is never
 * mistaken for the Candida gene of the same name (e.g. ACT1).
 */
export function ScHeading({ children }) {
  return (
    <>
      <span className="sgd-heading-species"><em>S. cerevisiae</em></span> {children}
    </>
  );
}

/** Count label shown next to section headings ("12 entries for 9 terms"). */
export function CountLabel({ children }) {
  if (children == null || children === '') return null;
  return <span className="round secondary label">{children}</span>;
}

/** A content section: <section id> + heading (+ info) + rule. */
export function SgdSection({
  id, title, level = 2, info = null, label = null, helpLink = null, aside = null, children,
}) {
  const Heading = `h${level}`;
  return (
    <section id={id} className="sgd-section">
      {aside}
      {helpLink && (
        <a target="_blank" rel="noopener noreferrer" href={helpLink.href} className="documentation-link">
          {helpLink.label} <span className="sgd-help-q">?</span>
        </a>
      )}
      <Heading>
        {title}
        {label != null && <> <CountLabel>{label}</CountLabel></>}
        {info && <> <InfoDropdown>{info}</InfoDropdown></>}
      </Heading>
      {level <= 2 && <hr />}
      {children}
    </section>
  );
}

function SgdSideNav({ locus, sections }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const onScroll = () => {
      let current = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 120) current = s.id;
      }
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [sections]);

  const go = (e, id) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  };

  return (
    <nav className="sgd-sidebar">
      <ul className="side-nav">
        <li id="nav-title"><span>{locusTitle(locus)}</span></li>
        {sections.map((s) => (
          <li key={s.id} className={active === s.id ? 'active' : ''}>
            <a href={`#${s.id}`} onClick={(e) => go(e, s.id)}>{s.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Two-column tab layout: sticky section nav on the left, content on the right. */
export function SgdTabLayout({ locus, sections, children }) {
  return (
    <div className="sgd-row">
      <SgdSideNav locus={locus} sections={sections.filter(Boolean)} />
      <div className="sgd-content-column">{children}</div>
    </div>
  );
}

export function Loading({ what = 'data' }) {
  return <p className="sgd-loading">Loading {what} from SGD…</p>;
}

export function LoadError({ error }) {
  if (!error) return null;
  return <p className="sgd-error">Could not load this data from SGD: {error}</p>;
}

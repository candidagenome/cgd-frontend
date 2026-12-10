import React, { useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SC_LOCUS_BASE, resolveSgdLink, rewriteSgdHtml } from './sgdUtils';

/** Anchor for an SGD link; internal gene links use client-side routing. */
export function SgdLink({ link, children, className }) {
  const resolved = resolveSgdLink(link);
  if (!resolved) return <>{children}</>;
  if (resolved.internal) {
    return <Link to={resolved.href} className={className}>{children}</Link>;
  }
  return (
    <a href={resolved.href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/**
 * Render an SGD HTML fragment. Clicks on internal gene links are routed
 * client-side instead of reloading the page.
 */
export function SgdHtml({ html, as = 'span', className }) {
  const navigate = useNavigate();
  const onClick = useCallback((e) => {
    const anchor = e.target.closest('a');
    const href = anchor?.getAttribute('href');
    if (href && href.startsWith(`${SC_LOCUS_BASE}/`) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      navigate(href);
    }
  }, [navigate]);
  return React.createElement(as, {
    className,
    onClick,
    dangerouslySetInnerHTML: { __html: rewriteSgdHtml(html) },
  });
}

/** "Reference <small>PMID:n</small>" as rendered throughout SGD tables. */
export function SgdReference({ reference }) {
  if (!reference) return null;
  const pmid = reference.pubmed_id != null ? String(reference.pubmed_id).trim() : null;
  let pmidText = null;
  if (pmid && pmid !== 'PMID:None' && pmid !== 'None') {
    pmidText = pmid.startsWith('PMID:') || pmid.startsWith('SGD_PWY:') ? pmid : `PMID:${pmid}`;
  }
  return (
    <span>
      <SgdLink link={reference.link}>{reference.display_name}</SgdLink>
      {pmidText && <> <small>{pmidText}</small></>}
    </span>
  );
}


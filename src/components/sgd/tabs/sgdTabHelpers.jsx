import React from 'react';
import { Link } from 'react-router-dom';
import { SgdLink } from '../sgdLinks';
import { SC_LOCUS_BASE } from '../sgdUtils';

// Helpers shared by the Sequence, Protein and Homology tabs.

/** Numbered citation superscripts (SGD biblio_references.jinja2, full_url): link to the Summary references. */
export function BiblioRefs({ locus, references }) {
  if (!references || references.length === 0) return null;
  const mapping = locus.reference_mapping || {};
  return (
    <>
      {references.map((r) => (
        mapping[String(r.id)] ? (
          <Link key={r.id} to={`${SC_LOCUS_BASE}/${locus.sgdid}#reference`} className="sgd-biblio" title={r.display_name}>
            <sup>{mapping[String(r.id)]}</sup>
          </Link>
        ) : null
      ))}
    </>
  );
}

/** "Link | Link | Link" for one locus.urls category; null when empty. */
export function ResourceLinks({ urls, category, filter = () => true }) {
  const items = (urls || []).filter((u) => u.category === category && filter(u));
  if (items.length === 0) return null;
  return (
    <p>
      {items.map((u, i) => (
        <React.Fragment key={`${u.link}-${i}`}>
          {i > 0 && ' | '}
          <SgdLink link={u.link}>{u.display_name}</SgdLink>
        </React.Fragment>
      ))}
    </p>
  );
}

/** A Resources panel listing [category, heading] groups (SGD *_details.jinja2 Resources sections). */
export function ResourcesPanel({ urls, groups }) {
  const present = groups.filter(([cat, , filter]) => (urls || []).some((u) => u.category === cat && (!filter || filter(u))));
  return (
    <div className="panel">
      {present.map(([cat, heading, filter]) => (
        <React.Fragment key={cat}>
          {heading && <h3>{heading}</h3>}
          <ResourceLinks urls={urls} category={cat} filter={filter} />
        </React.Fragment>
      ))}
    </div>
  );
}

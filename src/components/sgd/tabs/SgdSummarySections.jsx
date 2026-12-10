import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSgdData } from '../useSgdData';
import { SgdLink } from '../sgdLinks';
import { SC_LOCUS_BASE } from '../sgdUtils';
import { GoCams, GoSharedNetwork } from './SgdGoTab';
import './SgdSummarySections.css';

// Summary-tab sections that SGD renders client-side (summary_view.jsx,
// locus_literature.js, functional_networks.js, allele_list.jinja2).

/** True once the element has scrolled near the viewport (SGD lazy-loads these). */
function useNearViewport(ref) {
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near, ref]);
  return near;
}

// Alliance "Comparative Info" icons, keyed as SGD's locus.jinja2 maps them
// (SGD's RGD/MGI image file names are swapped; the mapping keeps the right picture).
const ALLIANCE_ICONS = {
  FB: 'alliance_logo_flybase.png',
  SGD: 'alliance_logo_sgd.png',
  RGD: 'alliance_logo_mgd.png',
  MGI: 'alliance_logo_rgd.png',
  WB: 'alliance_logo_wormbase.png',
  ZFIN: 'alliance_logo_zfin.png',
  HGNC: 'alliance_logo_hgnc.png',
};

export function ComparativeIcons({ links }) {
  return (
    <span className="sgd-alliance-icons">
      {links.filter((l) => ALLIANCE_ICONS[l.mod]).map((l) => (
        <a key={l.mod} href={l.icon_url} target="_blank" rel="noopener noreferrer" title={`Alliance: ${l.mod}`}>
          <img src={`/images/sgd/${ALLIANCE_ICONS[l.mod]}`} width="50" height="50" alt={`Alliance ${l.mod}`} />
        </a>
      ))}
    </span>
  );
}

/** First 7 alleles, "... Show all" / "Show fewer", and the SGD search link. */
export function AlleleList({ locus }) {
  const [expanded, setExpanded] = useState(false);
  const alleles = locus.alleles || [];
  const shown = expanded ? alleles : alleles.slice(0, 7);
  return (
    <>
      <div>
        {shown.map((a, i) => (
          <React.Fragment key={a.link_url}>
            {i > 0 && ' | '}
            <SgdLink link={a.link_url.replace('/allele/', '/allele/SGD:')}>{a.display_name}</SgdLink>
          </React.Fragment>
        ))}
        {alleles.length > 7 && (
          <button type="button" className="sgd-link-button" onClick={() => setExpanded(!expanded)}>
            {expanded ? <>&nbsp;&#x2190; Show fewer</> : <> | ... &#x2192; Show all</>}
          </button>
        )}
      </div>
      <p>
        <strong>View all {locus.display_name} alleles in </strong>
        <a
          href={`https://www.yeastgenome.org/search?allele_loci=${encodeURIComponent(locus.display_name)}&category=allele`}
          target="_blank"
          rel="noopener noreferrer"
        >
          SGD search
        </a>
      </p>
    </>
  );
}

const TOP_REFERENCES = 10;

/** Distinct references across all literature_details topics (locus_literature.js). */
function distinctReferences(data) {
  const seen = new Set();
  const refs = [];
  Object.values(data || {}).forEach((list) => {
    (Array.isArray(list) ? list : []).forEach((r) => {
      const key = r.pubmed_id || r.link || r.display_name;
      if (!key || seen.has(key)) return;
      seen.add(key);
      const m = /\((\d{4})\)/.exec(r.display_name || '');
      refs.push({
        year: r.year || (m ? parseInt(m[1], 10) : null),
        display_name: r.display_name || '',
        citation: r.citation || r.display_name || '',
        link: r.link || null,
        pmid: r.pubmed_id || null,
      });
    });
  });
  return refs;
}

/**
 * "All Curated Literature": references-per-year bar chart plus the 10 most
 * recent papers. literature_details can be >1 MB, so it loads only when the
 * section scrolls into view, as on SGD.
 */
export function LiteratureTrend({ locus }) {
  const ref = useRef(null);
  const near = useNearViewport(ref);
  const { data, loading, error } = useSgdData(locus.sgdid, 'literature_details', near);
  const [readout, setReadout] = useState(null);

  let body = <p>Loading literature…</p>;
  if (near && !loading) {
    const refs = error ? null : distinctReferences(data);
    if (!refs) {
      body = <p>Literature data is unavailable right now.</p>;
    } else if (refs.length === 0) {
      body = <p>No literature data available.</p>;
    } else {
      const byYear = {};
      refs.forEach((r) => { if (r.year) byYear[r.year] = (byYear[r.year] || 0) + 1; });
      const years = Object.keys(byYear).map(Number).sort((a, b) => a - b);
      const minY = years[0];
      const maxY = years[years.length - 1];
      const maxCount = Math.max(0, ...Object.values(byYear));
      const cols = [];
      for (let y = minY; years.length && y <= maxY; y += 1) cols.push(y);
      const recent = [...refs]
        .sort((a, b) => (b.year || 0) - (a.year || 0) || a.citation.localeCompare(b.citation))
        .slice(0, TOP_REFERENCES);
      const hint = 'Hover a bar for the yearly count';
      body = (
        <>
          {years.length > 0 && (
            <>
              <div className="lsp-reftrend-summary">
                <b>{refs.length}</b> reference{refs.length === 1 ? '' : 's'}, {minY}&ndash;{maxY}
              </div>
              <div className="lsp-reftrend-readout" aria-live="polite">{readout || hint}</div>
              <div className="lsp-reftrend-chart" onMouseLeave={() => setReadout(null)}>
                {cols.map((y) => {
                  const c = byYear[y] || 0;
                  const label = y === minY || y === maxY || y % 5 === 0;
                  const text = `${y}: ${c} reference${c === 1 ? '' : 's'}`;
                  return (
                    <div key={y} className="lsp-reftrend-col" title={text} onMouseEnter={() => setReadout(text)}>
                      <div className="lsp-reftrend-barwrap">
                        <div className="lsp-reftrend-bar" style={{ height: `${maxCount ? Math.round((100 * c) / maxCount) : 0}%` }} />
                      </div>
                      <div className={`lsp-reftrend-year${label ? '' : ' is-blank'}`}>{label ? y : ' '}</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {refs.length > TOP_REFERENCES && (
            <p className="lsp-ref-note">
              Showing the {TOP_REFERENCES} most recent of {refs.length} references.{' '}
              <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/literature`}>See all {refs.length}</Link>
            </p>
          )}
          <ol className="lsp-ref-list-ol">
            {recent.map((r) => {
              const rest = r.display_name && r.citation.startsWith(r.display_name)
                ? r.citation.slice(r.display_name.length) : r.citation;
              return (
                <li key={r.link || r.citation} className="lsp-ref-item">
                  {r.link && r.display_name
                    ? <><SgdLink link={r.link}>{r.display_name}</SgdLink><span dangerouslySetInnerHTML={{ __html: rest }} /></>
                    : <span dangerouslySetInnerHTML={{ __html: r.citation }} />}
                  {r.pmid && (
                    <span className="lsp-ref-pmid">
                      {' '}PMID:{' '}
                      <a href={`https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}`} target="_blank" rel="noopener noreferrer">{r.pmid}</a>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      );
    }
  }
  return <div ref={ref} id="lsp-reftrend">{body}</div>;
}

/**
 * Functional Networks (functional_networks.js): the GO shared-annotation
 * network and GO-CAMs. Reports through onAvailable whether there is anything
 * to show, since SGD hides the whole section otherwise.
 */
export function FunctionalNetworks({ locus, onAvailable }) {
  const graph = useSgdData(locus.sgdid, 'go_graph');
  const gocams = useSgdData(locus.sgdid, 'go_cams');
  const hasGraph = graph.data?.nodes?.length > 1;
  const hasGocams = Array.isArray(gocams.data) && gocams.data.length > 0;
  const done = !graph.loading && !gocams.loading;
  useEffect(() => {
    if (done) onAvailable(hasGraph || hasGocams);
  }, [done, hasGraph, hasGocams, onAvailable]);
  return (
    <>
      {hasGraph && (
        <div id="fn_shared_annotations">
          <h3>Shared Annotations</h3>
          <GoSharedNetwork graph={graph.data} />
        </div>
      )}
      {hasGocams && (
        <div id="fn_gocams">
          <h3>GO-CAMs</h3>
          <GoCams models={gocams.data} />
        </div>
      )}
    </>
  );
}

/** "References Cited on this Page" (SGD reference_list.jsx). */
export function CitedReferences({ references }) {
  return (
    <ol className="sgd-reference-list">
      {references.map((r) => (
        <li key={r.id} className="sgd-reference-list-item">
          <SgdLink link={r.link}>{r.display_name}</SgdLink>{' '}
          {(r.citation || '').replace(r.display_name, '').trim()}
          {r.pubmed_id && <> <small>PMID: {r.pubmed_id}</small></>}
          <ul className="sgd-ref-links">
            <li><SgdLink link={r.link}>SGD Paper</SgdLink></li>
            {(r.urls || []).map((u) => <li key={u.link}><SgdLink link={u.link}>{u.display_name}</SgdLink></li>)}
          </ul>
        </li>
      ))}
    </ol>
  );
}
